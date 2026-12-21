from __future__ import annotations

from pathlib import Path
from typing import Callable, Literal

from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import InstalledAppFlow
from pydantic import BaseModel

SCOPES = [
    "https://www.googleapis.com/auth/calendar.readonly",
    "https://www.googleapis.com/auth/spreadsheets",
]


class AuthStatus(BaseModel):
    status: Literal[
        "authenticated",
        "needs_login",
        "expired",
        "missing_credentials",
        "error",
    ]
    credentialsPresent: bool
    tokenPresent: bool
    scopes: list[str]
    message: str


def _default_flow_runner(credentials_path: Path, scopes: list[str]) -> Credentials:
    flow = InstalledAppFlow.from_client_secrets_file(str(credentials_path), scopes)
    return flow.run_local_server(port=0)


def _default_refresh_runner(creds: Credentials) -> None:
    creds.refresh(Request())


class GoogleAuthManager:
    def __init__(
        self,
        credentials_path: Path,
        token_path: Path,
        scopes: list[str] | None = None,
        flow_runner: Callable[[Path, list[str]], Credentials] | None = None,
        refresh_runner: Callable[[Credentials], None] | None = None,
    ) -> None:
        self.credentials_path = credentials_path
        self.token_path = token_path
        self.scopes = list(scopes) if scopes is not None else list(SCOPES)
        self._flow_runner = flow_runner or _default_flow_runner
        self._refresh_runner = refresh_runner or _default_refresh_runner

    def _has_required_scopes(self, creds: Credentials) -> bool:
        if not creds.scopes:
            return True
        return set(self.scopes).issubset(set(creds.scopes))

    def get_status(self) -> AuthStatus:
        credentials_present = self.credentials_path.exists()
        token_present = self.token_path.exists()

        if not credentials_present:
            return AuthStatus(
                status="missing_credentials",
                credentialsPresent=False,
                tokenPresent=token_present,
                scopes=list(self.scopes),
                message=(
                    "credentials.json is missing. Place your Google Cloud Desktop app "
                    "OAuth credentials file as credentials.json in the repo root."
                ),
            )

        if not token_present:
            return AuthStatus(
                status="needs_login",
                credentialsPresent=True,
                tokenPresent=False,
                scopes=list(self.scopes),
                message="Click Sign in with Google to authorize Calendar and Sheets access.",
            )

        try:
            creds = Credentials.from_authorized_user_file(
                str(self.token_path), self.scopes
            )
        except Exception as exc:
            return AuthStatus(
                status="error",
                credentialsPresent=True,
                tokenPresent=True,
                scopes=list(self.scopes),
                message=f"Could not read token.json: {exc}. Click Sign in with Google to re-authenticate.",
            )

        if not self._has_required_scopes(creds):
            return AuthStatus(
                status="needs_login",
                credentialsPresent=True,
                tokenPresent=True,
                scopes=list(self.scopes),
                message="Stored token is missing updated scopes. Click Sign in with Google to re-authorize.",
            )

        if creds.valid:
            return AuthStatus(
                status="authenticated",
                credentialsPresent=True,
                tokenPresent=True,
                scopes=list(self.scopes),
                message="Connected to Google Calendar and Sheets.",
            )

        if creds.expired:
            return AuthStatus(
                status="expired",
                credentialsPresent=True,
                tokenPresent=True,
                scopes=list(self.scopes),
                message="Google session expired. Click Sign in with Google to refresh.",
            )

        return AuthStatus(
            status="needs_login",
            credentialsPresent=True,
            tokenPresent=True,
            scopes=list(self.scopes),
            message="Click Sign in with Google to authorize Calendar and Sheets access.",
        )

    def login(self) -> AuthStatus:
        if not self.credentials_path.exists():
            raise FileNotFoundError(
                "credentials.json is missing. Place your Desktop app OAuth JSON file in the repo root."
            )

        if self.token_path.exists():
            try:
                existing = Credentials.from_authorized_user_file(
                    str(self.token_path), self.scopes
                )
            except Exception:
                existing = None

            if (
                existing is not None
                and existing.expired
                and existing.refresh_token
                and self._has_required_scopes(existing)
            ):
                try:
                    self._refresh_runner(existing)
                    self.token_path.write_text(existing.to_json(), encoding="utf-8")
                    return self.get_status()
                except Exception:
                    pass

        creds = self._flow_runner(self.credentials_path, self.scopes)
        self.token_path.write_text(creds.to_json(), encoding="utf-8")
        return self.get_status()

    def get_credentials(self) -> Credentials:
        if not self.token_path.exists():
            raise PermissionError(
                "Not signed in to Google. Click Sign in with Google first."
            )

        creds = Credentials.from_authorized_user_file(
            str(self.token_path), self.scopes
        )
        if not self._has_required_scopes(creds):
            raise PermissionError(
                "Stored token is missing required scopes. Please sign in again."
            )

        if creds.expired and creds.refresh_token:
            self._refresh_runner(creds)
            self.token_path.write_text(creds.to_json(), encoding="utf-8")

        if not creds.valid:
            raise PermissionError("Google session expired. Please sign in again.")

        return creds
