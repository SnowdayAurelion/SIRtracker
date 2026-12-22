from __future__ import annotations

from typing import Any, Protocol

from googleapiclient.discovery import build

from sirtracker.auth import GoogleAuthManager


class CalendarGateway(Protocol):
    def list_events(self, calendar_id: str) -> list[dict[str, Any]]: ...


class SheetsGateway(Protocol):
    def read_range(self, spreadsheet_id: str, range_name: str) -> list[list[str]]: ...

    def batch_update(
        self, spreadsheet_id: str, updates: list[dict[str, Any]]
    ) -> None: ...


class GoogleCalendarGateway:
    def __init__(self, auth_manager: GoogleAuthManager) -> None:
        self.auth_manager = auth_manager

    def list_events(self, calendar_id: str) -> list[dict[str, Any]]:
        creds = self.auth_manager.get_credentials()
        service = build("calendar", "v3", credentials=creds, cache_discovery=False)
        events: list[dict[str, Any]] = []
        page_token: str | None = None
        while True:
            result = (
                service.events()
                .list(
                    calendarId=calendar_id,
                    maxResults=2500,
                    singleEvents=True,
                    orderBy="startTime",
                    pageToken=page_token,
                )
                .execute()
            )
            events.extend(result.get("items", []))
            page_token = result.get("nextPageToken")
            if not page_token:
                break
        return events


class GoogleSheetsGateway:
    def __init__(self, auth_manager: GoogleAuthManager) -> None:
        self.auth_manager = auth_manager

    def read_range(self, spreadsheet_id: str, range_name: str) -> list[list[str]]:
        creds = self.auth_manager.get_credentials()
        service = build("sheets", "v4", credentials=creds, cache_discovery=False)
        result = (
            service.spreadsheets()
            .values()
            .get(spreadsheetId=spreadsheet_id, range=range_name)
            .execute()
        )
        return result.get("values", [])

    def batch_update(
        self, spreadsheet_id: str, updates: list[dict[str, Any]]
    ) -> None:
        if not updates:
            return
        creds = self.auth_manager.get_credentials()
        service = build("sheets", "v4", credentials=creds, cache_discovery=False)
        (
            service.spreadsheets()
            .values()
            .batchUpdate(
                spreadsheetId=spreadsheet_id,
                body={"valueInputOption": "USER_ENTERED", "data": updates},
            )
            .execute()
        )
