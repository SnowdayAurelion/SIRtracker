from __future__ import annotations

from datetime import date
from pathlib import Path
from typing import Any

from fastapi.testclient import TestClient

from sirtracker.app import create_app


class FakeCalendarGateway:
    def __init__(self, events: list[dict[str, Any]]) -> None:
        self._events = events

    def list_events(self, calendar_id: str) -> list[dict[str, Any]]:
        return list(self._events)


class FakeSheetsGateway:
    def __init__(self, rows: list[list[str]]) -> None:
        self._rows = rows

    def read_range(self, spreadsheet_id: str, range_name: str) -> list[list[str]]:
        if range_name == "Data!A2:M":
            return list(self._rows)
        return []


def _header_row() -> list[str]:
    return [
        "Subject", "Topic", "Date", "Mastery 1", "Mastery 2", "Mastery 3", "Mastery 4",
        "", "Subject", "Mastery 1", "Mastery 2", "Mastery 3", "Mastery 4",
    ]


def _hex_or_rgb_to_tuple(color: str) -> tuple[int, int, int]:
    if color.startswith("#"):
        c = color.lstrip("#")
        return int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16)
    inner = color.removeprefix("rgb(").removesuffix(")")
    r, g, b = (int(part.strip()) for part in inner.split(","))
    return r, g, b


def _contrast_ratio(c1: tuple[int, int, int], c2: tuple[int, int, int]) -> float:
    def lum(rgb: tuple[int, int, int]) -> float:
        vals = []
        for ch in rgb:
            s = ch / 255.0
            vals.append(s / 12.92 if s <= 0.03928 else ((s + 0.055) / 1.055) ** 2.4)
        return 0.2126 * vals[0] + 0.7152 * vals[1] + 0.0722 * vals[2]

    l1, l2 = lum(c1), lum(c2)
    return (max(l1, l2) + 0.05) / (min(l1, l2) + 0.05)


def _make_client(
    tmp_path: Path,
    events: list[dict[str, Any]],
    sheet_rows: list[list[str]],
    today: date = date(2026, 4, 30),
) -> TestClient:
    app = create_app(
        config_path=tmp_path / "config.json",
        credentials_path=tmp_path / "credentials.json",
        token_path=tmp_path / "token.json",
        calendar_gateway=FakeCalendarGateway(events),
        sheets_gateway=FakeSheetsGateway(sheet_rows),
        today_provider=lambda: today,
    )
    return TestClient(app)


def test_heatmap_groups_by_subject_picks_latest_and_averages(tmp_path: Path) -> None:
    sheet_rows = [
        _header_row(),
        # Targets: AI 4/4/4/4, CAD 4/4/4/4, SP 4/4/4/4
        ["SP", "Instructions", "2026-02-10", "1", "1", "1", "1", "", "AI", "4", "4", "4", "4"],
        ["CAD", "Instructions", "2026-02-01", "2", "4", "2", "4", "", "CAD", "4", "4", "4", "4"],
        # Forward-fill zero Mastery 1 & Mastery 3 within CAD Instructions, cap 5/4 at 100%
        ["CAD", "Instructions", "2026-03-01", "0", "4", "0", "5", "", "SP", "4", "4", "4", "4"],
        # Future row dated after today (2026-04-30) -> must be ignored for heatmap
        ["CAD", "Instructions", "2026-05-10", "4", "4", "4", "4"],
        # AI topic (no calendar events -> AI must still appear in dashboard subjects)
        ["AI", "Search Algorithms", "2026-03-11", "4", "4", "4", "4"],
        ["AI", "Adversarial Search", "2026-03-12", "2", "2", "2", "2"],
    ]

    client = _make_client(tmp_path, events=[], sheet_rows=sheet_rows, today=date(2026, 4, 30))
    res = client.get("/api/dashboard")
    assert res.status_code == 200
    body = res.json()

    assert body["subjects"] == ["AI", "CAD", "SP"]
    heatmap = body["heatmap"]
    assert heatmap["asOfDate"] == "2026-04-30"
    assert [g["subject"] for g in heatmap["subjects"]] == ["AI", "CAD", "SP"]

    ai_group = heatmap["subjects"][0]
    assert [r["topic"] for r in ai_group["rows"]] == ["Adversarial Search", "Search Algorithms"]
    assert ai_group["averageEfficiency"] == 75

    cad_row = heatmap["subjects"][1]["rows"][0]
    assert cad_row["topic"] == "Instructions"
    assert cad_row["latestDate"] == "2026-03-01"
    assert [c["partialPct"] for c in cad_row["cells"]] == [50, 100, 50, 100]
    assert [c["current"] for c in cad_row["cells"]] == [2.0, 4.0, 2.0, 5.0]
    assert [c["required"] for c in cad_row["cells"]] == [4.0, 4.0, 4.0, 4.0]
    assert cad_row["learningEfficiency"] == 75

    # SP Instructions must stay isolated from CAD forward-fill
    sp_row = heatmap["subjects"][2]["rows"][0]
    assert sp_row["topic"] == "Instructions"
    assert [c["partialPct"] for c in sp_row["cells"]] == [25, 25, 25, 25]
    assert sp_row["learningEfficiency"] == 25

    # Verify WCAG AA contrast on all returned heatmap cells and efficiency badges
    for group in heatmap["subjects"]:
        for row in group["rows"]:
            eff_cr = _contrast_ratio(
                _hex_or_rgb_to_tuple(row["efficiencyBgColor"]),
                _hex_or_rgb_to_tuple(row["efficiencyTextColor"]),
            )
            assert eff_cr >= 4.5
            for cell in row["cells"]:
                cell_cr = _contrast_ratio(
                    _hex_or_rgb_to_tuple(cell["bgColor"]),
                    _hex_or_rgb_to_tuple(cell["textColor"]),
                )
                assert cell_cr >= 4.5


def test_heatmap_handles_zero_targets_and_missing_ratings(tmp_path: Path) -> None:
    sheet_rows = [
        _header_row(),
        ["ITS", "Zero Targets", "2026-03-01", "3", "3", "3", "3", "", "ITS", "0", "0", "0", "0"],
    ]
    client = _make_client(tmp_path, events=[], sheet_rows=sheet_rows)
    res = client.get("/api/dashboard")
    assert res.status_code == 200
    group = res.json()["heatmap"]["subjects"][0]
    assert group["averageEfficiency"] is None
    row = group["rows"][0]
    assert row["learningEfficiency"] is None
    assert row["efficiencyBgColor"] == "#616161"
    for cell in row["cells"]:
        assert cell["partialPct"] is None
        assert cell["bgColor"] == "#616161"
        assert cell["textColor"] == "#FFFFFF"


def test_heatmap_empty_when_no_sheet_rows(tmp_path: Path) -> None:
    client = _make_client(tmp_path, events=[], sheet_rows=[])
    res = client.get("/api/dashboard")
    assert res.status_code == 200
    assert res.json()["heatmap"]["subjects"] == []
