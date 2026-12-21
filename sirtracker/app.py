from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from sirtracker.auth import AuthStatus, GoogleAuthManager
from sirtracker.config import AppSettings, SettingsStore


def create_app(
    config_path: Path = Path("config.json"),
    credentials_path: Path = Path("credentials.json"),
    token_path: Path = Path("token.json"),
    auth_manager: GoogleAuthManager | None = None,
) -> FastAPI:
    app = FastAPI(title="SIRtracker")
    store = SettingsStore(config_path)
    auth = auth_manager or GoogleAuthManager(credentials_path, token_path)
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

    return app


app = create_app()
