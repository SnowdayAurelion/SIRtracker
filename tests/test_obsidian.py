from __future__ import annotations

from datetime import date
import json
from pathlib import Path
from typing import Any

from fastapi.testclient import TestClient

from sirtracker.app import create_app
from sirtracker.obsidian import (
    LocalObsidianGateway,
    build_obsidian_uri,
    parse_list_of_topics,
    parse_note_markdown,
)


class FakeCalendarGateway:
    def __init__(self, events: list[dict[str, Any]]) -> None:
        self._events = events

    def list_events(self, calendar_id: str) -> list[dict[str, Any]]:
        return list(self._events)


class FakeSheetsGateway:
    def __init__(self, rows_by_range: dict[str, list[list[str]]] | None = None) -> None:
        self._rows = rows_by_range or {}

    def read_range(self, spreadsheet_id: str, range_name: str) -> list[list[str]]:
        return list(self._rows.get(range_name, []))


def _build_fixture_vault(root: Path) -> Path:
    vault = root / "Alex's Vault"
    sessions = vault / "Concordia" / "Study Sessions"
    sessions.mkdir(parents=True)

    (sessions / "List of Topics.md").write_text(
        "\n".join(
            [
                "| Topic | Prestudy | Encoded | |",
                "| --- | --- | --- | --- |",
                "| Search Algorithms | [[AI 1]] | [[AI 2]] | |",
                "| Decision Trees | | [[AI 15]] | [[AI 16]] |",
                "| Introduction | | [[CAD 5]] | [[CAD 10]] |",
                "| Class Diagrams | | [[SP 16]] | |",
                "| Reading1 | | [[ITS 1]] | |",
            ]
        ),
        encoding="utf-8",
    )

    (sessions / "AI 1.md").write_text(
        """---
subject: Artificial Intelligence
topic:
  - Search Algorithms
date: 2026-01-23
start_time: 10:19 AM
end_time:
difficulty:
tags:
---
- [ ] Windows Clock
- [ ] Prepare Phone
- [ ] [[Teacher-Based Problems]]
- [ ] Consolidate mind map
---
- [x] State Space
- [ ] Informed search
""",
        encoding="utf-8",
    )

    (sessions / "AI 2.md").write_text(
        """---
subject: Artificial Intelligence
topic:
date: "2026-01-26"
start_time: "9:27 AM"
end_time: "11:30 AM"
difficulty: 1
tags:
---
- [ ] Windows Clock
- [ ] Prepare Phone
- [ ] [[Teacher-Based Problems]]
- [ ] Consolidate mind map
---
**Monday, Jan 26th**
- [x] Done item
- [x] Second done
- [ ] Remaining
""",
        encoding="utf-8",
    )

    (sessions / "AI 15.md").write_text(
        """---
subject: Artificial Intelligence
topic:
  - Decision Trees
date: 2026-03-11
start_time: 12:34 PM
end_time:
difficulty:
---
First decision trees session.
""",
        encoding="utf-8",
    )

    (sessions / "AI 16.md").write_text(
        """---
subject: Artificial Intelligence
topic:
  - Decision Trees
date: 2026-03-11
start_time: 4:11 PM
end_time: 6:46 PM
difficulty: 2
---
![[AI 15]]

Second decision trees session.
""",
        encoding="utf-8",
    )

    # Frontmatter typo: topic says Instructions, List of Topics overrides to Introduction
    (sessions / "CAD 5.md").write_text(
        """---
subject: Computer Architecture and Design
topic:
  - Introduction
date: 2026-02-05
start_time: 9:00 AM
end_time: 10:00 AM
---
Base CAD intro note.
""",
        encoding="utf-8",
    )

    (sessions / "CAD 10.md").write_text(
        """---
subject: Computer Architecture and Design
topic:
  - Instructions
date: 2026-02-19
start_time: 6:48 PM
end_time: 7:21 PM
difficulty: 2
---
![[CAD 5]]

Follow-up note.
""",
        encoding="utf-8",
    )

    # Singular vs plural normalization
    (sessions / "SP 16.md").write_text(
        """---
subject: Software Process
topic:
  - Class Diagram
date: 2026-03-23
start_time: 11:38 AM
---
UML note.
""",
        encoding="utf-8",
    )

    # Space before number normalization (Calendar: "ITS Reading 1")
    (sessions / "ITS 1.md").write_text(
        """---
subject:
topic:
date: "2026-03-06"
start_time: "2:00 PM"
---
Reading 1 notes.
""",
        encoding="utf-8",
    )

    # Old note before startDate and not in List of Topics -> excluded
    (sessions / "AI 999.md").write_text(
        """---
subject: Artificial Intelligence
topic:
  - Old Topic
date: 2024-05-01
---
Ancient note.
""",
        encoding="utf-8",
    )

    # Frontmatter-only 2026 note (not in List of Topics) -> included
    (sessions / "AI 40.md").write_text(
        """---
subject: Artificial Intelligence
topic:
  - Optimization
date: 2026-04-20
start_time: 1:00 PM
end_time: 2:30 PM
difficulty: 3
---
Frontmatter fallback note.
""",
        encoding="utf-8",
    )

    # Outside-vault file for traversal tests
    (root / "secret.md").write_text("TOP SECRET", encoding="utf-8")
    return vault


def test_parse_list_of_topics_tracks_stage_and_order() -> None:
    lot = parse_list_of_topics(
        """
| Topic | Prestudy | Encoded | |
| --- | --- | --- | --- |
| Search Algorithms | [[AI 1]] | [[AI 2]] | [[AI 4|Alias]] |
| Intro | | [[CAD 1]] | |
"""
    )
    assert lot["ai 1"].topic == "Search Algorithms"
    assert lot["ai 1"].stage == "Prestudy"
    assert lot["ai 2"].stage == "Encoded"
    assert lot["ai 4"].stage == "Encoded"
    assert lot["cad 1"].topic == "Intro"
    assert lot["cad 1"].stage == "Encoded"


def test_parse_note_markdown_handles_empty_keys_quotes_and_duration() -> None:
    raw = """---
subject:
topic:
date: "2026-03-06"
start_time: "9:27 AM"
end_time: "11:30 AM"
difficulty: 1
tags:
---
- [ ] Windows Clock
- [ ] Prepare Phone
- [ ] [[Teacher-Based Problems]]
- [ ] Consolidate mind map
---
![[AI 24]]
- [x] Done
- [ ] Todo
"""
    parsed = parse_note_markdown(raw)
    assert parsed.subject_full is None
    assert parsed.frontmatter_topics == ()
    assert parsed.date == "2026-03-06"
    assert parsed.start_time == "9:27 AM"
    assert parsed.end_time == "11:30 AM"
    assert parsed.duration_minutes == 123
    assert parsed.difficulty == "1"
    assert parsed.embeds == ("AI 24",)


def test_build_obsidian_uri_encodes_spaces_and_apostrophes() -> None:
    uri = build_obsidian_uri("Alex's Vault", "Concordia/Study Sessions/AI 2.md")
    assert uri == (
        "obsidian://open?vault=Alex%27s%20Vault"
        "&file=Concordia%2FStudy%20Sessions%2FAI%202"
    )


def test_dashboard_links_notes_handles_overrides_multisession_and_is_readonly(
    tmp_path: Path,
) -> None:
    vault = _build_fixture_vault(tmp_path)
    sessions_dir = vault / "Concordia" / "Study Sessions"
    before_snapshot = {
        p.name: (p.read_text(encoding="utf-8"), p.stat().st_mtime_ns)
        for p in sorted(sessions_dir.glob("*.md"))
    }

    config_path = tmp_path / "config.json"
    config_path.write_text(
        json.dumps(
            {
                "startDate": "2026-01-12",
                "calendarId": "cal-id",
                "learningEfficiencySheetId": "le-id",
                "prioritizerSheetId": "prio-id",
                "defaultColorMode": "importance",
                "defaultHideIgnored": True,
                "obsidianVaultPath": str(vault),
                "obsidianStudySessionsSubpath": "Concordia/Study Sessions",
            }
        ),
        encoding="utf-8",
    )

    events = [
        {"id": "e1", "summary": "AI Search Algorithms 1", "colorId": "11", "start": {"date": "2026-01-23"}},
        {"id": "e2", "summary": "AI Search Algorithms 2", "colorId": "11", "start": {"date": "2026-01-26"}},
        {"id": "e3", "summary": "AI Decision Trees 1", "colorId": "11", "start": {"date": "2026-03-11"}},
        {"id": "e4", "summary": "CAD Introduction 2", "colorId": "11", "start": {"date": "2026-02-19"}},
        {"id": "e5", "summary": "SP Class Diagram 1", "colorId": "11", "start": {"date": "2026-03-23"}},
        {"id": "e6", "summary": "ITS Reading1", "colorId": "11", "start": {"date": "2026-03-06"}},
        {"id": "e7", "summary": "AI Optimization 1", "colorId": "11", "start": {"date": "2026-04-20"}},
    ]

    app = create_app(
        config_path=config_path,
        credentials_path=tmp_path / "credentials.json",
        token_path=tmp_path / "token.json",
        calendar_gateway=FakeCalendarGateway(events),
        sheets_gateway=FakeSheetsGateway(),
        obsidian_gateway=LocalObsidianGateway(),
        today_provider=lambda: date(2026, 4, 30),
    )
    client = TestClient(app)

    dash = client.get("/api/dashboard")
    assert dash.status_code == 200
    body = dash.json()
    assert body["obsidian"]["configured"] is True
    assert body["obsidian"]["available"] is True
    assert body["obsidian"]["vaultName"] == "Alex's Vault"
    assert body["obsidian"]["indexedNotes"] == 9
    assert body["obsidian"]["matchedEvents"] == 7

    tasks_by_key = {t["key"]: t for t in body["gantt"]["tasks"]}

    # Search Algorithms: 2 topic notes, AI 1 on Jan 23 (Prestudy), AI 2 on Jan 26 (Encoded)
    sa = tasks_by_key["ai::search algorithms"]
    assert [n["noteName"] for n in sa["obsidianNotes"]] == ["AI 1", "AI 2"]
    assert sa["events"][0]["obsidianNotes"][0]["stage"] == "Prestudy"
    assert sa["events"][1]["obsidianNotes"][0]["noteName"] == "AI 2"
    assert sa["events"][1]["obsidianNotes"][0]["durationMinutes"] == 123

    # Multi-session day: AI 15 and AI 16 both linked to Decision Trees on 2026-03-11
    dt = tasks_by_key["ai::decision trees"]
    assert [n["noteName"] for n in dt["events"][0]["obsidianNotes"]] == ["AI 15", "AI 16"]

    # List of Topics overrides CAD 10's wrong frontmatter ("Instructions" -> "Introduction")
    cad = tasks_by_key["cad::introduction"]
    assert [n["noteName"] for n in cad["events"][0]["obsidianNotes"]] == ["CAD 10"]
    assert cad["events"][0]["obsidianNotes"][0]["matchSource"] == "list_of_topics"

    # Singular/plural & direct normalization
    assert [n["noteName"] for n in tasks_by_key["sp::class diagram"]["events"][0]["obsidianNotes"]] == ["SP 16"]
    assert [n["noteName"] for n in tasks_by_key["its::reading1"]["events"][0]["obsidianNotes"]] == ["ITS 1"]

    # Frontmatter fallback for Optimization
    assert [n["noteName"] for n in tasks_by_key["ai::optimization"]["events"][0]["obsidianNotes"]] == ["AI 40"]

    # Read full note detail with embedded link
    detail_res = client.get("/api/obsidian/note", params={"path": "Concordia/Study Sessions/CAD 10.md"})
    assert detail_res.status_code == 200
    detail = detail_res.json()
    assert detail["noteName"] == "CAD 10"
    assert detail["topic"] == "Introduction"
    assert "Follow-up note." in detail["bodyMarkdown"]
    assert [e["noteName"] for e in detail["embeddedNotes"]] == ["CAD 5"]

    # Verify vault files were never modified
    after_snapshot = {
        p.name: (p.read_text(encoding="utf-8"), p.stat().st_mtime_ns)
        for p in sorted(sessions_dir.glob("*.md"))
    }
    assert after_snapshot == before_snapshot


def test_obsidian_index_fuzzy_matches_spacing_and_plurals(tmp_path: Path) -> None:
    vault = _build_fixture_vault(tmp_path)
    gw = LocalObsidianGateway()
    idx = gw.load_index(str(vault), "Concordia/Study Sessions", date(2026, 1, 12))
    assert [n.noteName for n in idx.notes_for_topic("ITS", "Reading 1")] == ["ITS 1"]
    assert [n.noteName for n in idx.notes_for_topic("SP", "Class Diagram")] == ["SP 16"]
    assert [n.noteName for n in idx.notes_for_topic("AI", "Search Algorithm")] == ["AI 1", "AI 2"]


def test_obsidian_note_endpoint_rejects_traversal_and_unconfigured_vault(tmp_path: Path) -> None:
    vault = _build_fixture_vault(tmp_path)
    config_path = tmp_path / "config.json"

    app = create_app(
        config_path=config_path,
        credentials_path=tmp_path / "credentials.json",
        token_path=tmp_path / "token.json",
        calendar_gateway=FakeCalendarGateway([]),
        sheets_gateway=FakeSheetsGateway(),
        obsidian_gateway=LocalObsidianGateway(),
    )
    client = TestClient(app)

    # Unconfigured vault
    assert client.get("/api/obsidian/note", params={"path": "Concordia/Study Sessions/AI 1.md"}).status_code == 404

    dash = client.get("/api/dashboard")
    assert dash.status_code == 200
    assert dash.json()["obsidian"]["configured"] is False
    assert dash.json()["obsidian"]["available"] is False

    # Configure vault
    config_path.write_text(
        json.dumps(
            {
                "startDate": "2026-01-12",
                "calendarId": "cal-id",
                "learningEfficiencySheetId": "le-id",
                "prioritizerSheetId": "prio-id",
                "obsidianVaultPath": str(vault),
                "obsidianStudySessionsSubpath": "Concordia/Study Sessions",
            }
        ),
        encoding="utf-8",
    )

    assert client.get("/api/obsidian/note", params={"path": "../secret.md"}).status_code == 400
    assert client.get("/api/obsidian/note", params={"path": str(tmp_path / "secret.md")}).status_code == 400
    assert client.get("/api/obsidian/note", params={"path": "Concordia/Study Sessions/AI 1.txt"}).status_code == 400
    assert client.get("/api/obsidian/note", params={"path": "Concordia/Study Sessions/Missing.md"}).status_code == 404


def test_missing_obsidian_vault_degrades_gracefully(tmp_path: Path) -> None:
    config_path = tmp_path / "config.json"
    config_path.write_text(
        json.dumps(
            {
                "startDate": "2026-01-12",
                "calendarId": "cal-id",
                "learningEfficiencySheetId": "le-id",
                "prioritizerSheetId": "prio-id",
                "obsidianVaultPath": str(tmp_path / "does-not-exist"),
                "obsidianStudySessionsSubpath": "Concordia/Study Sessions",
            }
        ),
        encoding="utf-8",
    )
    app = create_app(
        config_path=config_path,
        credentials_path=tmp_path / "credentials.json",
        token_path=tmp_path / "token.json",
        calendar_gateway=FakeCalendarGateway(
            [{"id": "e1", "summary": "AI Search Algorithms 1", "colorId": "11", "start": {"date": "2026-01-23"}}]
        ),
        sheets_gateway=FakeSheetsGateway(),
        obsidian_gateway=LocalObsidianGateway(),
    )
    client = TestClient(app)
    res = client.get("/api/dashboard")
    assert res.status_code == 200
    body = res.json()
    assert body["obsidian"]["configured"] is True
    assert body["obsidian"]["available"] is False
    assert body["obsidian"]["error"]
    assert body["gantt"]["tasks"][0]["events"][0]["obsidianNotes"] == []
