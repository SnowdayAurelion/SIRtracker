from __future__ import annotations

from datetime import date, datetime, timezone
from pathlib import Path
from typing import Callable

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from sirtracker.auth import AuthStatus, GoogleAuthManager
from sirtracker.config import AppSettings, SettingsStore
from sirtracker.domain import (
    DashboardResponse,
    SyncApplyResponse,
    SyncPreviewResponse,
    build_dashboard,
    compute_sync_plan,
)
from sirtracker.gateways import (
    CalendarGateway,
    GoogleCalendarGateway,
    GoogleSheetsGateway,
    SheetsGateway,
)
from sirtracker.obsidian import (
    LocalObsidianGateway,
    ObsidianGateway,
    ObsidianNoteDetail,
)


def create_app(
    config_path: Path = Path("config.json"),
    credentials_path: Path = Path("credentials.json"),
    token_path: Path = Path("token.json"),
    auth_manager: GoogleAuthManager | None = None,
    calendar_gateway: CalendarGateway | None = None,
    sheets_gateway: SheetsGateway | None = None,
    obsidian_gateway: ObsidianGateway | None = None,
    today_provider: Callable[[], date] | None = None,
) -> FastAPI:
    app = FastAPI(title="SIRtracker")
    store = SettingsStore(config_path)
    auth = auth_manager or GoogleAuthManager(credentials_path, token_path)
    cal_gw = calendar_gateway or GoogleCalendarGateway(auth)
    sheets_gw = sheets_gateway or GoogleSheetsGateway(auth)
    obs_gw = obsidian_gateway or LocalObsidianGateway()
    get_today = today_provider or date.today
    static_dir = Path(__file__).parent / "static"

    app.mount("/static", StaticFiles(directory=str(static_dir)), name="static")

    @app.get("/")
    def index() -> FileResponse:
        return FileResponse(static_dir / "index.html")

    @app.get("/api/settings", response_model=AppSettings)
    def get_settings() -> AppSettings:
        return store.load()

    @app.put("/api/settings", response_model=AppSettings)
    def update_settings(payload: AppSettings) -> AppSettings:
        return store.save(payload)

    @app.get("/api/auth/status", response_model=AuthStatus)
    def get_auth_status() -> AuthStatus:
        return auth.get_status()

    @app.post("/api/auth/login", response_model=AuthStatus)
    def auth_login() -> AuthStatus:
        try:
            return auth.login()
        except FileNotFoundError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        except Exception as exc:
            raise HTTPException(status_code=500, detail=str(exc)) from exc

    @app.get("/api/dashboard", response_model=DashboardResponse)
    def get_dashboard() -> DashboardResponse:
        settings = store.load()
        try:
            events = cal_gw.list_events(settings.calendarId)
            le_rows = sheets_gw.read_range(
                settings.learningEfficiencySheetId, "Data!A2:M"
            )
            prioritizer_rows = sheets_gw.read_range(
                settings.prioritizerSheetId, "Sheet1!A2:O"
            )
        except PermissionError as exc:
            raise HTTPException(status_code=401, detail=str(exc)) from exc
        except Exception as exc:
            raise HTTPException(
                status_code=502, detail=f"Google API error: {exc}"
            ) from exc

        obs_index = obs_gw.load_index(
            settings.obsidianVaultPath,
            settings.obsidianStudySessionsSubpath,
            settings.startDate,
        )

        return build_dashboard(
            calendar_events=events,
            le_sheet_rows=le_rows,
            prioritizer_sheet_rows=prioritizer_rows,
            settings=settings,
            today=get_today(),
            fetched_at=datetime.now(timezone.utc).isoformat(),
            obsidian_index=obs_index,
        )

    @app.get("/api/obsidian/note", response_model=ObsidianNoteDetail)
    def get_obsidian_note(path: str = Query(..., min_length=1)) -> ObsidianNoteDetail:
        settings = store.load()
        if not settings.obsidianVaultPath:
            raise HTTPException(
                status_code=404, detail="Obsidian vault is not configured."
            )
        try:
            return obs_gw.read_note(
                settings.obsidianVaultPath,
                settings.obsidianStudySessionsSubpath,
                path,
            )
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        except FileNotFoundError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

    @app.post("/api/sync/preview", response_model=SyncPreviewResponse)
    def sync_preview() -> SyncPreviewResponse:
        settings = store.load()
        try:
            events = cal_gw.list_events(settings.calendarId)
            le_rows = sheets_gw.read_range(
                settings.learningEfficiencySheetId, "Data!A2:M"
            )
            prioritizer_rows = sheets_gw.read_range(
                settings.prioritizerSheetId, "Sheet1!A2:O"
            )
        except PermissionError as exc:
            raise HTTPException(status_code=401, detail=str(exc)) from exc
        except Exception as exc:
            raise HTTPException(
                status_code=502, detail=f"Google API error: {exc}"
            ) from exc

        preview, _ = compute_sync_plan(
            events, le_rows, prioritizer_rows, today=get_today()
        )
        return preview

    @app.post("/api/sync/apply", response_model=SyncApplyResponse)
    def sync_apply() -> SyncApplyResponse:
        settings = store.load()
        today = get_today()
        try:
            events = cal_gw.list_events(settings.calendarId)
            le_rows = sheets_gw.read_range(
                settings.learningEfficiencySheetId, "Data!A2:M"
            )
            prioritizer_rows = sheets_gw.read_range(
                settings.prioritizerSheetId, "Sheet1!A2:O"
            )
            preview, updates = compute_sync_plan(
                events, le_rows, prioritizer_rows, today=today
            )
            if updates:
                sheets_gw.batch_update(settings.prioritizerSheetId, updates)
                prioritizer_rows = sheets_gw.read_range(
                    settings.prioritizerSheetId, "Sheet1!A2:O"
                )
        except PermissionError as exc:
            raise HTTPException(status_code=401, detail=str(exc)) from exc
        except Exception as exc:
            raise HTTPException(
                status_code=502, detail=f"Google API error: {exc}"
            ) from exc

        obs_index = obs_gw.load_index(
            settings.obsidianVaultPath,
            settings.obsidianStudySessionsSubpath,
            settings.startDate,
        )

        dashboard = build_dashboard(
            calendar_events=events,
            le_sheet_rows=le_rows,
            prioritizer_sheet_rows=prioritizer_rows,
            settings=settings,
            today=today,
            fetched_at=datetime.now(timezone.utc).isoformat(),
            obsidian_index=obs_index,
        )
        return SyncApplyResponse(
            updatedRows=len(preview.changes),
            updatedCells=len(updates),
            dashboard=dashboard,
        )

    return app


app = create_app()
