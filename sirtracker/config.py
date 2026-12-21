from __future__ import annotations

from datetime import date
import json
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, field_validator

DEFAULT_CALENDAR_ID = (
    "a60ec6d8d810da584c97f4a34cfc1940a6400f792ea22aaa15bff8b2b5292400@group.calendar.google.com"
)
DEFAULT_LEARNING_EFFICIENCY_SHEET_ID = "18q-rvNs0U3IQVqq76N7KIh18ajeF7i7zp90HvDIpSBg"
DEFAULT_PRIORITIZER_SHEET_ID = "1-U7aG6WgW9P5Hq9CeY5Bv_ZHlOsRQMjohiVdFhPVY_4"
DEFAULT_START_DATE = date(2026, 1, 12)


class AppSettings(BaseModel):
    startDate: date = DEFAULT_START_DATE
    calendarId: str = DEFAULT_CALENDAR_ID
    learningEfficiencySheetId: str = DEFAULT_LEARNING_EFFICIENCY_SHEET_ID
    prioritizerSheetId: str = DEFAULT_PRIORITIZER_SHEET_ID
    defaultColorMode: Literal["importance", "efficiency"] = "importance"
    defaultHideIgnored: bool = True

    @field_validator("calendarId", "learningEfficiencySheetId", "prioritizerSheetId")
    @classmethod
    def require_non_empty(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Value must not be empty.")
        return stripped


class SettingsStore:
    def __init__(self, path: Path) -> None:
        self.path = path

    def load(self) -> AppSettings:
        if not self.path.exists():
            return AppSettings()
        raw = json.loads(self.path.read_text(encoding="utf-8"))
        return AppSettings.model_validate(raw)

    def save(self, settings: AppSettings) -> AppSettings:
        self.path.write_text(settings.model_dump_json(indent=2), encoding="utf-8")
        return settings
