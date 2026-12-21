from __future__ import annotations

from datetime import date
from pathlib import Path
from typing import Any

from fastapi.testclient import TestClient

from sirtracker.app import create_app
from sirtracker.domain import compute_bar_color, parse_event_title


class FakeCalendarGateway:
    def __init__(self, events: list[dict[str, Any]] | Exception) -> None:
        self._events = events

    def list_events(self, calendar_id: str) -> list[dict[str, Any]]:
        if isinstance(self._events, Exception):
            raise self._events
        return list(self._events)


class FakeSheetsGateway:
    def __init__(self, rows_by_range: dict[str, list[list[str]]] | Exception) -> None:
        self._rows_by_range = rows_by_range

    def read_range(self, spreadsheet_id: str, range_name: str) -> list[list[str]]:
        if isinstance(self._rows_by_range, Exception):
            raise self._rows_by_range
        return self._rows_by_range.get(range_name, [])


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
    events: list[dict[str, Any]] | Exception,
    sheet_rows: list[list[str]] | Exception,
    today: date = date(2026, 4, 30),
) -> TestClient:
    rows_arg: dict[str, list[list[str]]] | Exception = (
        sheet_rows if isinstance(sheet_rows, Exception) else {"Data!A2:M": sheet_rows}
    )
    app = create_app(
        config_path=tmp_path / "config.json",
        credentials_path=tmp_path / "credentials.json",
        token_path=tmp_path / "token.json",
        calendar_gateway=FakeCalendarGateway(events),
        sheets_gateway=FakeSheetsGateway(rows_arg),
        today_provider=lambda: today,
    )
    return TestClient(app)


def _header_row() -> list[str]:
    return [
        "Subject", "Topic", "Date", "Mastery 1", "Mastery 2", "Mastery 3", "Mastery 4",
        "", "Subject", "Mastery 1", "Mastery 2", "Mastery 3", "Mastery 4",
    ]


def test_parse_event_title_strips_numeric_tokens() -> None:
    assert parse_event_title("AI Search Algorithms 2") == ("AI", "Search Algorithms")
    assert parse_event_title("  CAD   Instructions 1 3 ") == ("CAD", "Instructions")
    assert parse_event_title("SP") == ("SP", "Unknown")
    assert parse_event_title("   ") is None


def test_dashboard_filters_colors_dates_and_scopes_collisions(tmp_path: Path) -> None:
    sheet_rows = [
        _header_row(),
        # Targets in I:M: CAD 4/4/4/4, SP 4/4/4/4
        ["CAD", "Instructions", "2026-01-10", "4", "4", "4", "4", "", "CAD", "4", "4", "4", "4"],
        # Trailing empty cells trimmed by Sheets API (shorter row)
        ["SP", "Instructions", "2/10/2026", "1", "1", "1", "1"],
        # Zero values should forward-fill strictly within CAD Instructions, NOT bleed into SP
        ["CAD", "Instructions", "2/20/2026", "0", "4", "0", "5"],
        # Add SP target row
        ["", "", "", "", "", "", "", "", "SP", "4", "4", "4", "4"],
    ]
    events = [
        # Before default startDate (2026-01-12) -> skipped
        {"id": "old", "summary": "CAD Instructions 0", "colorId": "11", "start": {"date": "2026-01-05"}},
        # Unmapped colorId (3 = Grape) -> skipped
        {"id": "skip-color", "summary": "AI Skipped 1", "colorId": "3", "start": {"date": "2026-02-01"}},
        # Empty title -> skipped
        {"id": "empty", "summary": "   ", "colorId": "11", "start": {"date": "2026-02-01"}},
        # CAD studied events
        {"id": "c1", "summary": "CAD Instructions 1", "colorId": "11", "start": {"dateTime": "2026-02-01T10:00:00Z"}},
        {"id": "c2", "summary": "CAD Instructions 2", "colorId": "10", "start": {"date": "2026-02-22"}},
        # CAD future event (default colorId missing -> '0' -> Future)
        {"id": "c3", "summary": "CAD Instructions 3", "start": {"date": "2026-05-03"}},
        # SP studied event sharing topic name "Instructions"
        {"id": "s1", "summary": "SP Instructions 1", "colorId": "5", "start": {"date": "2026-02-21"}},
        # Topic with no sheet score -> Graphite #616161
        {"id": "u1", "summary": "AI Unscored Topic", "colorId": "11", "start": {"date": "2026-04-20"}},
    ]

    client = _make_client(tmp_path, events, sheet_rows, today=date(2026, 4, 30))
    res = client.get("/api/dashboard")
    assert res.status_code == 200
    body = res.json()

    assert body["subjects"] == ["AI", "CAD", "SP"]
    assert body["gantt"]["startDate"] == "2026-01-12"
    assert body["gantt"]["endDate"] == "2026-05-07"
    assert body["gantt"]["days"][0] == "2026-01-12"
    assert body["gantt"]["days"][-1] == "2026-05-07"

    tasks_by_key = {t["key"]: t for t in body["gantt"]["tasks"]}
    assert list(tasks_by_key.keys()) == [
        "ai::unscored topic",
        "cad::instructions",
        "sp::instructions",
    ]

    # CAD Instructions: c1 (2026-02-01) uses 2026-01-10 -> 100%, c2 (2026-02-22) ffills 4/4/4/5 capped at 100%
    cad = tasks_by_key["cad::instructions"]
    assert cad["daysSinceLastStudied"] == 67
    assert cad["taskLabel"] == "CAD Instructions [67 days]"
    assert [e["interval"] for e in cad["events"]] == [None, 21, 70]
    assert cad["events"][0]["learningEfficiency"] == 100
    assert cad["events"][1]["learningEfficiency"] == 100
    assert cad["events"][2]["status"] == "Future"
    assert cad["events"][2]["bgColor"] == "#E67C73"

    # SP Instructions must stay at 25% (1/4), NOT affected by CAD forward-fill
    sp = tasks_by_key["sp::instructions"]
    assert sp["events"][0]["learningEfficiency"] == 25
    assert sp["daysSinceLastStudied"] == 68

    # Unscored topic uses Graphite
    ai = tasks_by_key["ai::unscored topic"]
    assert ai["events"][0]["learningEfficiency"] is None
    assert ai["events"][0]["bgColor"] == "#616161"
    assert ai["events"][0]["textColor"] == "#FFFFFF"


def test_bar_color_interpolation_and_wcag_contrast() -> None:
    bg0, txt0 = compute_bar_color(0, "Studied")
    bg50, txt50 = compute_bar_color(50, "Studied")
    bg100, txt100 = compute_bar_color(100, "Studied")
    bg_fut, txt_fut = compute_bar_color(100, "Future")
    bg_none, txt_none = compute_bar_color(None, "Studied")

    assert bg0 == "rgb(213,0,0)"
    assert bg50 == "rgb(246,191,38)"
    assert bg100 == "rgb(11,128,67)"
    assert (bg_fut, txt_fut) == ("#E67C73", "#000000")
    assert (bg_none, txt_none) == ("#616161", "#FFFFFF")

    for pct in range(0, 101):
        bg, txt = compute_bar_color(pct, "Studied")
        ratio = _contrast_ratio(_hex_or_rgb_to_tuple(bg), _hex_or_rgb_to_tuple(txt))
        assert ratio >= 4.5, f"Contrast {ratio:.2f} failed AA at {pct}% ({txt} on {bg})"


def test_zero_target_does_not_crash_efficiency_lookup(tmp_path: Path) -> None:
    sheet_rows = [
        _header_row(),
        ["AI", "Zero Target Topic", "2026-03-01", "3", "3", "3", "3", "", "AI", "0", "0", "0", "0"],
    ]
    events = [
        {"id": "e1", "summary": "AI Zero Target Topic", "colorId": "11", "start": {"date": "2026-03-02"}},
    ]
    client = _make_client(tmp_path, events, sheet_rows)
    res = client.get("/api/dashboard")
    assert res.status_code == 200
    ev = res.json()["gantt"]["tasks"][0]["events"][0]
    assert ev["learningEfficiency"] is None
    assert ev["bgColor"] == "#616161"


def test_future_only_topic_has_na_days_since_studied(tmp_path: Path) -> None:
    events = [
        {"id": "f1", "summary": "AI Upcoming Topic", "colorId": "6", "start": {"date": "2026-05-05"}},
    ]
    client = _make_client(tmp_path, events, [], today=date(2026, 4, 30))
    res = client.get("/api/dashboard")
    assert res.status_code == 200
    task = res.json()["gantt"]["tasks"][0]
    assert task["daysSinceLastStudied"] is None
    assert task["taskLabel"] == "AI Upcoming Topic [N/A]"


def test_empty_calendar_and_sheet_return_empty_tasks(tmp_path: Path) -> None:
    client = _make_client(tmp_path, [], [])
    res = client.get("/api/dashboard")
    assert res.status_code == 200
    body = res.json()
    assert body["gantt"]["tasks"] == []
    assert body["subjects"] == []


def test_dashboard_returns_401_when_unauthenticated(tmp_path: Path) -> None:
    client = _make_client(tmp_path, PermissionError("Not signed in"), [])
    res = client.get("/api/dashboard")
    assert res.status_code == 401
