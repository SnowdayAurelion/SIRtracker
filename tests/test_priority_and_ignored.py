from __future__ import annotations

from datetime import date
from pathlib import Path
from typing import Any

from fastapi.testclient import TestClient

from sirtracker.app import create_app
from sirtracker.domain import compute_bar_color


class FakeCalendarGateway:
    def __init__(self, events: list[dict[str, Any]]) -> None:
        self._events = events

    def list_events(self, calendar_id: str) -> list[dict[str, Any]]:
        return list(self._events)


class FakeSheetsGateway:
    def __init__(
        self,
        le_rows: list[list[str]],
        prioritizer_rows: list[list[str]],
    ) -> None:
        self._le_rows = le_rows
        self._prioritizer_rows = prioritizer_rows

    def read_range(self, spreadsheet_id: str, range_name: str) -> list[list[str]]:
        if range_name == "Data!A2:M":
            return list(self._le_rows)
        if range_name == "Sheet1!A2:O":
            return list(self._prioritizer_rows)
        return []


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


def _le_header() -> list[str]:
    return [
        "Subject", "Topic", "Date", "Mastery 1", "Mastery 2", "Mastery 3", "Mastery 4",
        "", "Subject", "Mastery 1", "Mastery 2", "Mastery 3", "Mastery 4",
    ]


def _prio_header() -> list[str]:
    return [
        "Topic", "Studied Date", "Due Date", "D", "E", "F", "G", "H", "I",
        "Importance", "", "Top Priority", "Subject", "", "Ignored Topics",
    ]


def _make_client(
    tmp_path: Path,
    events: list[dict[str, Any]],
    le_rows: list[list[str]],
    prio_rows: list[list[str]],
    today: date = date(2026, 4, 30),
) -> TestClient:
    app = create_app(
        config_path=tmp_path / "config.json",
        credentials_path=tmp_path / "credentials.json",
        token_path=tmp_path / "token.json",
        calendar_gateway=FakeCalendarGateway(events),
        sheets_gateway=FakeSheetsGateway(le_rows, prio_rows),
        today_provider=lambda: today,
    )
    return TestClient(app)


def test_prioritizer_join_ignored_flags_and_priority_sorting(tmp_path: Path) -> None:
    le_rows = [
        _le_header(),
        ["AI", "Search Algorithms", "2026-03-11", "4", "4", "4", "4", "", "AI", "4", "4", "4", "4"],
        ["AI", "Optimization", "2026-04-27", "2", "1", "1", "2"],
        ["AI", "No Prioritizer", "2026-04-28", "3", "3", "3", "3"],
    ]
    prio_rows = [
        _prio_header(),
        # Case/whitespace difference + percent string format
        ["  search algorithms  ", "3/11/2026", "4/11/2026", "2", "4", "4", "4", "5", "5", "81.9%", "", "", "", "", "Search Algorithms"],
        # Decimal fraction format (0.931 -> 93.1%)
        ["Optimization", "4/27/2026", "4/29/2026", "5", "5", "5", "1", "5", "5", "0.931", "", "", "", "", ""],
        # Topic only in Prioritizer (no calendar/LE entries)
        ["Future Only Topic", "", "2026-05-10", "3", "4", "3", "3", "1", "1", "50%", "", "", "", "", ""],
    ]
    events = [
        {"id": "e1", "summary": "AI Search Algorithms 1", "colorId": "11", "start": {"date": "2026-03-11"}},
        {"id": "e2", "summary": "AI Optimization 1", "colorId": "11", "start": {"date": "2026-04-27"}},
        {"id": "e3", "summary": "AI Optimization 2", "colorId": "6", "start": {"date": "2026-05-02"}},
    ]

    client = _make_client(tmp_path, events, le_rows, prio_rows, today=date(2026, 4, 30))
    res = client.get("/api/dashboard")
    assert res.status_code == 200
    body = res.json()

    # Gantt enrichment
    gantt_by_key = {t["key"]: t for t in body["gantt"]["tasks"]}
    assert gantt_by_key["ai::search algorithms"]["ignored"] is True
    assert gantt_by_key["ai::search algorithms"]["importancePct"] == 81.9
    opt = gantt_by_key["ai::optimization"]
    assert opt["ignored"] is False
    assert opt["importancePct"] == 93.1
    assert opt["events"][0]["importancePct"] == 93.1
    assert opt["events"][1]["status"] == "Future"
    assert opt["events"][1]["importanceBgColor"] == "#E67C73"

    # Heatmap enrichment
    hm_rows = {r["key"]: r for r in body["heatmap"]["subjects"][0]["rows"]}
    assert hm_rows["ai::search algorithms"]["ignored"] is True
    assert hm_rows["ai::optimization"]["ignored"] is False

    # Priority Table sorted descending by importancePct (None last)
    prio = body["priority"]["rows"]
    assert [(r["topic"], r["importancePct"], r["ignored"]) for r in prio] == [
        ("Optimization", 93.1, False),
        ("Search Algorithms", 81.9, True),
        ("Future Only Topic", 50.0, False),
        ("No Prioritizer", None, False),
    ]
    assert prio[0]["learningEfficiency"] == 38
    assert prio[0]["daysSinceLastStudied"] == 3
    assert prio[0]["dueDate"] == "2026-04-29"
    assert prio[3]["importanceBgColor"] == "#616161"


def test_importance_color_scale_is_inverted_and_wcag_aa() -> None:
    bg0, _ = compute_bar_color(0, "Studied", mode="importance")
    bg50, _ = compute_bar_color(50, "Studied", mode="importance")
    bg100, _ = compute_bar_color(100, "Studied", mode="importance")
    bg_fut, txt_fut = compute_bar_color(100, "Future", mode="importance")
    bg_none, txt_none = compute_bar_color(None, "Studied", mode="importance")

    assert bg0 == "rgb(11,128,67)"
    assert bg50 == "rgb(246,191,38)"
    assert bg100 == "rgb(213,0,0)"
    assert (bg_fut, txt_fut) == ("#E67C73", "#000000")
    assert (bg_none, txt_none) == ("#616161", "#FFFFFF")

    for pct in range(0, 101):
        bg, txt = compute_bar_color(pct, "Studied", mode="importance")
        ratio = _contrast_ratio(_hex_or_rgb_to_tuple(bg), _hex_or_rgb_to_tuple(txt))
        assert ratio >= 4.5


def test_empty_prioritizer_sheet_degrades_gracefully(tmp_path: Path) -> None:
    events = [
        {"id": "e1", "summary": "AI Topic One", "colorId": "11", "start": {"date": "2026-04-01"}},
    ]
    client = _make_client(tmp_path, events, [], [])
    res = client.get("/api/dashboard")
    assert res.status_code == 200
    task = res.json()["gantt"]["tasks"][0]
    assert task["ignored"] is False
    assert task["importancePct"] is None
    assert task["events"][0]["importanceBgColor"] == "#616161"


def test_index_omits_color_names_column_letters_and_hover_detail_bar(tmp_path: Path) -> None:
    client = _make_client(tmp_path, [], [], [])
    res = client.get("/")
    assert res.status_code == 200
    html = res.text
    for color_name in ("Tomato", "Banana", "Basil", "Flamingo", "Graphite"):
        assert color_name not in html
    assert "detail-bar" not in html
    assert "(Col " not in html

    app_js = Path("sirtracker/static/app.js").read_text(encoding="utf-8")
    assert "(Col " not in app_js
