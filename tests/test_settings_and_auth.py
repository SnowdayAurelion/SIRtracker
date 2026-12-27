from __future__ import annotations

from datetime import datetime, timedelta, timezone
import json
from pathlib import Path

from fastapi.testclient import TestClient
from google.oauth2.credentials import Credentials

from sirtracker.app import create_app
from sirtracker.auth import GoogleAuthManager, SCOPES
from sirtracker.config import (
    DEFAULT_CALENDAR_ID,
    DEFAULT_LEARNING_EFFICIENCY_SHEET_ID,
    DEFAULT_OBSIDIAN_STUDY_SESSIONS_SUBPATH,
    DEFAULT_OBSIDIAN_VAULT_PATH,
    DEFAULT_PRIORITIZER_SHEET_ID,
)


def _make_fake_creds(*, expired: bool = False, scopes: list[str] | None = None) -> Credentials:
    expiry = (
        datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(hours=1)
        if expired
        else datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(hours=1)
    )
    return Credentials(
        token="fake-access-token",
        refresh_token="fake-refresh-token",
        token_uri="https://oauth2.googleapis.com/token",
        client_id="fake-client-id",
        client_secret="fake-client-secret",
        scopes=scopes if scopes is not None else list(SCOPES),
        expiry=expiry,
    )


def _write_fake_credentials_file(path: Path) -> None:
    path.write_text(
        json.dumps({"installed": {"client_id": "fake-client-id"}}),
        encoding="utf-8",
    )


def _make_client(
    tmp_path: Path,
    *,
    flow_runner=None,
    refresh_runner=None,
) -> tuple[TestClient, Path, Path, Path]:
    config_path = tmp_path / "config.json"
    credentials_path = tmp_path / "credentials.json"
    token_path = tmp_path / "token.json"
    auth = GoogleAuthManager(
        credentials_path=credentials_path,
        token_path=token_path,
        flow_runner=flow_runner,
        refresh_runner=refresh_runner,
    )
    app = create_app(
        config_path=config_path,
        credentials_path=credentials_path,
        token_path=token_path,
        auth_manager=auth,
    )
    return TestClient(app), config_path, credentials_path, token_path


def test_get_settings_returns_defaults_when_config_missing(tmp_path: Path) -> None:
    client, _, _, _ = _make_client(tmp_path)
    res = client.get("/api/settings")
    assert res.status_code == 200
    assert res.json() == {
        "startDate": "2026-01-12",
        "calendarId": DEFAULT_CALENDAR_ID,
        "learningEfficiencySheetId": DEFAULT_LEARNING_EFFICIENCY_SHEET_ID,
        "prioritizerSheetId": DEFAULT_PRIORITIZER_SHEET_ID,
        "defaultColorMode": "importance",
        "defaultHideIgnored": True,
        "obsidianVaultPath": DEFAULT_OBSIDIAN_VAULT_PATH,
        "obsidianStudySessionsSubpath": DEFAULT_OBSIDIAN_STUDY_SESSIONS_SUBPATH,
    }


def test_put_settings_persists_valid_updates(tmp_path: Path) -> None:
    client, config_path, _, _ = _make_client(tmp_path)
    payload = {
        "startDate": "2026-09-01",
        "calendarId": "  cal-id-123@group.calendar.google.com  ",
        "learningEfficiencySheetId": "sheet-le-123",
        "prioritizerSheetId": "sheet-prio-456",
        "defaultColorMode": "efficiency",
        "defaultHideIgnored": False,
        "obsidianVaultPath": "  C:\\Vaults\\Alex's Vault  ",
        "obsidianStudySessionsSubpath": "  Concordia/Study Sessions  ",
    }
    put_res = client.put("/api/settings", json=payload)
    assert put_res.status_code == 200
    assert config_path.exists()

    get_res = client.get("/api/settings")
    assert get_res.status_code == 200
    assert get_res.json() == {
        "startDate": "2026-09-01",
        "calendarId": "cal-id-123@group.calendar.google.com",
        "learningEfficiencySheetId": "sheet-le-123",
        "prioritizerSheetId": "sheet-prio-456",
        "defaultColorMode": "efficiency",
        "defaultHideIgnored": False,
        "obsidianVaultPath": "C:\\Vaults\\Alex's Vault",
        "obsidianStudySessionsSubpath": "Concordia/Study Sessions",
    }


def test_put_settings_rejects_invalid_payloads(tmp_path: Path) -> None:
    client, _, _, _ = _make_client(tmp_path)

    bad_date = {
        "startDate": "not-a-date",
        "calendarId": "cal",
        "learningEfficiencySheetId": "le",
        "prioritizerSheetId": "prio",
        "defaultColorMode": "importance",
        "defaultHideIgnored": True,
    }
    assert client.put("/api/settings", json=bad_date).status_code == 422

    bad_mode = {**bad_date, "startDate": "2026-01-12", "defaultColorMode": "rainbow"}
    assert client.put("/api/settings", json=bad_mode).status_code == 422

    blank_cal = {**bad_date, "startDate": "2026-01-12", "calendarId": "   "}
    assert client.put("/api/settings", json=blank_cal).status_code == 422


def test_auth_status_missing_credentials(tmp_path: Path) -> None:
    client, _, _, _ = _make_client(tmp_path)
    res = client.get("/api/auth/status")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "missing_credentials"
    assert body["credentialsPresent"] is False
    assert body["tokenPresent"] is False


def test_auth_status_needs_login_when_token_missing(tmp_path: Path) -> None:
    client, _, credentials_path, _ = _make_client(tmp_path)
    _write_fake_credentials_file(credentials_path)

    res = client.get("/api/auth/status")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "needs_login"
    assert body["credentialsPresent"] is True
    assert body["tokenPresent"] is False


def test_auth_status_authenticated_with_valid_token(tmp_path: Path) -> None:
    client, _, credentials_path, token_path = _make_client(tmp_path)
    _write_fake_credentials_file(credentials_path)
    token_path.write_text(_make_fake_creds(expired=False).to_json(), encoding="utf-8")

    res = client.get("/api/auth/status")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "authenticated"
    assert body["tokenPresent"] is True


def test_auth_status_expired_when_token_expired(tmp_path: Path) -> None:
    client, _, credentials_path, token_path = _make_client(tmp_path)
    _write_fake_credentials_file(credentials_path)
    token_path.write_text(_make_fake_creds(expired=True).to_json(), encoding="utf-8")

    res = client.get("/api/auth/status")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "expired"
    assert body["tokenPresent"] is True


def test_auth_login_returns_400_when_credentials_missing(tmp_path: Path) -> None:
    client, _, _, _ = _make_client(tmp_path)
    res = client.post("/api/auth/login")
    assert res.status_code == 400


def test_auth_login_runs_flow_and_writes_token(tmp_path: Path) -> None:
    called: list[tuple[Path, list[str]]] = []

    def fake_flow_runner(creds_path: Path, scopes: list[str]) -> Credentials:
        called.append((creds_path, list(scopes)))
        return _make_fake_creds(expired=False, scopes=scopes)

    client, _, credentials_path, token_path = _make_client(
        tmp_path,
        flow_runner=fake_flow_runner,
    )
    _write_fake_credentials_file(credentials_path)

    res = client.post("/api/auth/login")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "authenticated"
    assert token_path.exists()
    assert len(called) == 1
    assert called[0][1] == SCOPES


def test_index_serves_html_shell(tmp_path: Path) -> None:
    client, _, _, _ = _make_client(tmp_path)
    res = client.get("/")
    assert res.status_code == 200
    assert "text/html" in res.headers["content-type"]
    assert 'lang="en"' in res.text
    assert "SIRtracker" in res.text
