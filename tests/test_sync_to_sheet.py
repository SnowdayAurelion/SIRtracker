from __future__ import annotations

from datetime import date
from pathlib import Path
from typing import Any

from fastapi.testclient import TestClient

from sirtracker.app import create_app
from sirtracker.domain import efficiency_to_low_mastery


class FakeCalendarGateway:
    def __init__(self, events: list[dict[str, Any]] | Exception) -> None:
        self._events = events

    def list_events(self, calendar_id: str) -> list[dict[str, Any]]:
        if isinstance(self._events, Exception):
            raise self._events
        return list(self._events)


class FakeSheetsGateway:
    def __init__(
        self,
        le_rows: list[list[str]],
        prioritizer_rows: list[list[str]],
        updated_prioritizer_rows: list[list[str]] | None = None,
    ) -> None:
        self._le_rows = le_rows
        self._prioritizer_rows = prioritizer_rows
        self._updated_prioritizer_rows = updated_prioritizer_rows
        self.batch_calls: list[tuple[str, list[dict[str, Any]]]] = []
        self.prioritizer_reads = 0

    def read_range(self, spreadsheet_id: str, range_name: str) -> list[list[str]]:
        if range_name == "Data!A2:M":
            return list(self._le_rows)
        if range_name == "Sheet1!A2:O":
            self.prioritizer_reads += 1
            if self.batch_calls and self._updated_prioritizer_rows is not None:
                return list(self._updated_prioritizer_rows)
            return list(self._prioritizer_rows)
        return []

    def batch_update(
        self, spreadsheet_id: str, updates: list[dict[str, Any]]
    ) -> None:
        self.batch_calls.append((spreadsheet_id, list(updates)))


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
    events: list[dict[str, Any]] | Exception,
    sheets: FakeSheetsGateway,
    today: date = date(2026, 4, 30),
) -> TestClient:
    app = create_app(
        config_path=tmp_path / "config.json",
        credentials_path=tmp_path / "credentials.json",
        token_path=tmp_path / "token.json",
        calendar_gateway=FakeCalendarGateway(events),
        sheets_gateway=sheets,
        today_provider=lambda: today,
    )
    return TestClient(app)


def test_efficiency_to_low_mastery_boundaries() -> None:
    expected = {
        0: 5,
        24: 5,
        25: 4,
        49: 4,
        50: 3,
        74: 3,
        75: 2,
        99: 2,
        100: 1,
    }
    for eff, stars in expected.items():
        assert efficiency_to_low_mastery(eff) == stars


def test_dashboard_and_preview_never_write_to_sheet(tmp_path: Path) -> None:
    le_rows = [
        _le_header(),
        ["AI", "Optimization", "2026-04-27", "2", "1", "1", "2", "", "AI", "4", "4", "4", "4"],
        ["AI", "Search Algorithms", "2026-03-11", "4", "4", "4", "4"],
        ["AI", "Unscored In LE", "2026-03-12", "0", "0", "0", "0"],
    ]
    prio_rows = [
        _prio_header(),
        # Row 3: Both B (2026-04-20 -> 2026-04-27) and D (5 -> 4) change (eff = 38%)
        ["Optimization", "4/20/2026", "4/29/2026", "5", "5", "5", "1", "5", "5", "90.0%"],
        # Row 4: Already up to date (B = 2026-03-11, D = 1 for eff = 100%)
        ["Search Algorithms", "3/11/2026", "4/11/2026", "1", "4", "4", "4", "5", "5", "70.0%"],
        # Row 5: Unscored in LE and no past studied event -> unchanged
        ["Unscored In LE", "4/01/2026", "4/15/2026", "3", "3", "3", "3", "2", "1", "50.0%"],
        # Row 6: Only calendar Studied date changes (no LE score)
        ["Calendar Only", "4/01/2026", "5/01/2026", "2", "3", "3", "3", "2", "1", "60.0%"],
    ]
    events = [
        {"id": "e1", "summary": "AI Optimization 1", "colorId": "11", "start": {"date": "2026-04-27"}},
        # Future studied event (> today 2026-04-30) must be ignored
        {"id": "e2", "summary": "AI Optimization 2", "colorId": "11", "start": {"date": "2026-05-05"}},
        {"id": "e3", "summary": "AI Search Algorithms 1", "colorId": "10", "start": {"date": "2026-03-11"}},
        {"id": "e4", "summary": "AI Calendar Only 1", "colorId": "5", "start": {"date": "2026-04-25"}},
        # Future event (colorId 6) must not update Studied Date
        {"id": "e5", "summary": "AI Calendar Only 2", "colorId": "6", "start": {"date": "2026-04-29"}},
    ]

    sheets = FakeSheetsGateway(le_rows, prio_rows)
    client = _make_client(tmp_path, events, sheets, today=date(2026, 4, 30))

    dash_res = client.get("/api/dashboard")
    assert dash_res.status_code == 200
    assert sheets.batch_calls == []

    prev_res = client.post("/api/sync/preview")
    assert prev_res.status_code == 200
    assert sheets.batch_calls == []

    preview = prev_res.json()
    assert preview["unchangedCount"] == 2
    assert len(preview["changes"]) == 2

    opt_change = preview["changes"][0]
    assert opt_change == {
        "rowNumber": 3,
        "topic": "Optimization",
        "oldStudiedDate": "2026-04-20",
        "newStudiedDate": "2026-04-27",
        "oldLowMastery": 5,
        "newLowMastery": 4,
        "studiedDateChanged": True,
        "lowMasteryChanged": True,
    }

    cal_change = preview["changes"][1]
    assert cal_change == {
        "rowNumber": 6,
        "topic": "Calendar Only",
        "oldStudiedDate": "2026-04-01",
        "newStudiedDate": "2026-04-25",
        "oldLowMastery": 2,
        "newLowMastery": 2,
        "studiedDateChanged": True,
        "lowMasteryChanged": False,
    }


def test_sync_apply_writes_exact_cells_and_rereads_sheet(tmp_path: Path) -> None:
    le_rows = [
        _le_header(),
        ["AI", "Optimization", "2026-04-27", "2", "1", "1", "2", "", "AI", "4", "4", "4", "4"],
    ]
    prio_rows = [
        _prio_header(),
        ["Optimization", "4/20/2026", "4/29/2026", "5", "5", "5", "1", "5", "5", "90.0%"],
    ]
    updated_prio_rows = [
        _prio_header(),
        ["Optimization", "4/27/2026", "4/29/2026", "4", "5", "5", "1", "5", "5", "87.2%"],
    ]
    events = [
        {"id": "e1", "summary": "AI Optimization 1", "colorId": "11", "start": {"date": "2026-04-27"}},
    ]

    sheets = FakeSheetsGateway(le_rows, prio_rows, updated_prioritizer_rows=updated_prio_rows)
    client = _make_client(tmp_path, events, sheets, today=date(2026, 4, 30))

    res = client.post("/api/sync/apply")
    assert res.status_code == 200
    body = res.json()

    assert body["updatedRows"] == 1
    assert body["updatedCells"] == 2
    assert sheets.prioritizer_reads == 2
    assert len(sheets.batch_calls) == 1
    _, updates = sheets.batch_calls[0]
    assert updates == [
        {"range": "Sheet1!B3", "values": [["4/27/2026"]]},
        {"range": "Sheet1!D3", "values": [[4]]},
    ]
    assert body["dashboard"]["gantt"]["tasks"][0]["importancePct"] == 87.2


def test_sync_apply_noop_when_already_up_to_date(tmp_path: Path) -> None:
    le_rows = [
        _le_header(),
        ["AI", "Search Algorithms", "2026-03-11", "4", "4", "4", "4", "", "AI", "4", "4", "4", "4"],
    ]
    prio_rows = [
        _prio_header(),
        ["Search Algorithms", "3/11/2026", "4/11/2026", "1", "4", "4", "4", "5", "5", "70.0%"],
    ]
    events = [
        {"id": "e1", "summary": "AI Search Algorithms 1", "colorId": "11", "start": {"date": "2026-03-11"}},
    ]

    sheets = FakeSheetsGateway(le_rows, prio_rows)
    client = _make_client(tmp_path, events, sheets, today=date(2026, 4, 30))

    res = client.post("/api/sync/apply")
    assert res.status_code == 200
    body = res.json()
    assert body["updatedRows"] == 0
    assert body["updatedCells"] == 0
    assert sheets.batch_calls == []


def test_sync_preview_returns_401_when_unauthenticated(tmp_path: Path) -> None:
    sheets = FakeSheetsGateway([], [])
    client = _make_client(tmp_path, PermissionError("Not signed in"), sheets)
    res = client.post("/api/sync/preview")
    assert res.status_code == 401


def test_star_rating_chips_parse_in_prioritizer_and_le_sheets(tmp_path: Path) -> None:
    le_rows = [
        _le_header(),
        # Search Algorithms: 3/5, 3/5, 3/5, 3/5 -> 60% eff -> derived D = 3
        ["AI", "Search Algorithms", "2026-03-11", "★★★☆☆", "★★★☆☆", "★★★☆☆", "★★★☆☆", "", "AI", "★★★★★", "★★★★★", "★★★★★", "★★★★★"],
        # Agile: 4/5, 4/5, 4/5, 4/5 -> 80% eff -> derived D = 2
        ["SP", "Agile", "2026-03-12", "★★★★☆", "★★★★☆", "★★★★☆", "★★★★☆", "", "SP", "★★★★★", "★★★★★", "★★★★★", "★★★★★"],
        # Zero stars row must be skipped cleanly
        ["AI", "Blank Stars", "2026-03-15", "☆☆☆☆☆", "☆☆☆☆☆", "☆☆☆☆☆", "☆☆☆☆☆"],
    ]
    prio_rows = [
        _prio_header(),
        # Row 3: star rating chip = 2, derived D = 3 -> oldLowMastery must be 2, not None
        ["Search Algorithms", "3/11/2026", "4/11/2026", "★★☆☆☆", "4", "4", "4", "5", "5", "80.0%"],
        # Row 4: star rating chip = 2, derived D = 2 -> unchanged
        ["Agile", "3/12/2026", "4/12/2026", "★★☆☆☆", "4", "4", "4", "5", "5", "70.0%"],
    ]
    events = [
        {"id": "e1", "summary": "AI Search Algorithms 1", "colorId": "11", "start": {"date": "2026-03-11"}},
        {"id": "e2", "summary": "SP Agile 1", "colorId": "11", "start": {"date": "2026-03-12"}},
    ]

    sheets = FakeSheetsGateway(le_rows, prio_rows)
    client = _make_client(tmp_path, events, sheets, today=date(2026, 4, 30))

    res = client.post("/api/sync/preview")
    assert res.status_code == 200
    body = res.json()
    assert body["unchangedCount"] == 1
    assert len(body["changes"]) == 1
    assert body["changes"][0] == {
        "rowNumber": 3,
        "topic": "Search Algorithms",
        "oldStudiedDate": "2026-03-11",
        "newStudiedDate": "2026-03-11",
        "oldLowMastery": 2,
        "newLowMastery": 3,
        "studiedDateChanged": False,
        "lowMasteryChanged": True,
    }
