from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, timedelta
import math
from typing import Any, Literal

from pydantic import BaseModel, Field

from sirtracker.config import AppSettings
from sirtracker.obsidian import (
    ObsidianNoteSummary,
    ObsidianStatus,
    ObsidianVaultIndex,
)

COLOR_ID_STATUS: dict[str, Literal["Future", "Studied"]] = {
    "0": "Future",
    "6": "Future",
    "11": "Studied",
    "10": "Studied",
    "5": "Studied",
}

MAX_TIMELINE_DAYS = 366


class GanttEvent(BaseModel):
    id: str
    subject: str
    topic: str
    date: str
    status: Literal["Future", "Studied"]
    learningEfficiency: int | None
    importancePct: float | None = None
    interval: int | None
    bgColor: str
    textColor: str
    importanceBgColor: str = "#616161"
    importanceTextColor: str = "#FFFFFF"
    colorId: str
    obsidianNotes: list[ObsidianNoteSummary] = Field(default_factory=list)


class GanttTask(BaseModel):
    key: str
    subject: str
    topic: str
    taskLabel: str
    daysSinceLastStudied: int | None
    ignored: bool = False
    importancePct: float | None = None
    events: list[GanttEvent]
    obsidianNotes: list[ObsidianNoteSummary] = Field(default_factory=list)


class GanttViewModel(BaseModel):
    startDate: str
    endDate: str
    today: str
    days: list[str]
    tasks: list[GanttTask]


class HeatmapCell(BaseModel):
    masteryLevel: int
    current: float | None
    required: float | None
    partialPct: int | None
    bgColor: str
    textColor: str


class HeatmapTopicRow(BaseModel):
    key: str
    subject: str
    topic: str
    latestDate: str
    cells: list[HeatmapCell]
    learningEfficiency: int | None
    efficiencyBgColor: str
    efficiencyTextColor: str
    ignored: bool = False


class HeatmapSubjectGroup(BaseModel):
    subject: str
    averageEfficiency: int | None
    rows: list[HeatmapTopicRow]


class HeatmapViewModel(BaseModel):
    asOfDate: str
    subjects: list[HeatmapSubjectGroup]


class PriorityRow(BaseModel):
    key: str
    subject: str
    topic: str
    importancePct: float | None
    importanceBgColor: str
    importanceTextColor: str
    learningEfficiency: int | None
    efficiencyBgColor: str
    efficiencyTextColor: str
    daysSinceLastStudied: int | None
    dueDate: str | None
    ignored: bool


class PriorityViewModel(BaseModel):
    rows: list[PriorityRow]


class DashboardResponse(BaseModel):
    gantt: GanttViewModel
    heatmap: HeatmapViewModel
    priority: PriorityViewModel
    subjects: list[str]
    config: AppSettings
    fetchedAt: str
    obsidian: ObsidianStatus = Field(default_factory=ObsidianStatus)


class SyncRowChange(BaseModel):
    rowNumber: int
    topic: str
    oldStudiedDate: str | None
    newStudiedDate: str | None
    oldLowMastery: int | None
    newLowMastery: int | None
    studiedDateChanged: bool
    lowMasteryChanged: bool


class SyncPreviewResponse(BaseModel):
    changes: list[SyncRowChange]
    unchangedCount: int


class SyncApplyResponse(BaseModel):
    updatedRows: int
    updatedCells: int
    dashboard: DashboardResponse


@dataclass(frozen=True)
class PrioritizerRecord:
    row_number: int
    topic: str
    studied_date: date | None
    due_date: date | None
    low_mastery: int | None
    importance_pct: float | None


@dataclass(frozen=True)
class EfficiencyRecord:
    subject: str
    topic: str
    date: date
    filled_mastery: list[float | None]
    required_mastery: list[float | None]
    partials: list[float | None]
    efficiency: int | None


def parse_event_title(summary: str) -> tuple[str, str] | None:
    stripped = (summary or "").strip()
    if not stripped:
        return None
    tokens = stripped.split()
    subject = tokens[0]
    topic_tokens = [tok for tok in tokens[1:] if not tok.isdigit()]
    topic = " ".join(topic_tokens) if topic_tokens else "Unknown"
    return subject, topic


def parse_event_date(event: dict[str, Any]) -> date | None:
    start = event.get("start") or {}
    raw_dt = start.get("dateTime")
    if raw_dt:
        try:
            normalized = str(raw_dt).replace("Z", "+00:00")
            return datetime.fromisoformat(normalized).date()
        except ValueError:
            return None
    raw_date = start.get("date")
    if raw_date:
        try:
            return date.fromisoformat(str(raw_date))
        except ValueError:
            return None
    return None


def parse_sheet_date(raw: str) -> date | None:
    text = (raw or "").strip()
    if not text:
        return None
    for fmt in ("%m/%d/%Y", "%Y-%m-%d", "%m/%d/%y"):
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            continue
    return None


def _parse_float(raw: str) -> float | None:
    text = (raw or "").strip()
    if not text:
        return None
    if "\u2605" in text or "\u2606" in text:
        return float(text.count("\u2605"))
    try:
        return float(text)
    except ValueError:
        return None


def _parse_int(raw: str) -> int | None:
    val = _parse_float(raw)
    if val is None:
        return None
    return int(round(val))


def _parse_percent(raw: str) -> float | None:
    text = (raw or "").strip()
    if not text or text.startswith("#") or text.startswith("Err:"):
        return None
    if text.endswith("%"):
        val = _parse_float(text[:-1])
        return round(val, 1) if val is not None else None
    val = _parse_float(text)
    if val is None:
        return None
    if 0 < val <= 1.0:
        val *= 100.0
    return round(val, 1)


def parse_prioritizer_sheet(
    rows: list[list[str]],
) -> tuple[dict[str, PrioritizerRecord], set[str]]:
    if not rows or len(rows) < 2:
        return {}, set()

    records: dict[str, PrioritizerRecord] = {}
    ignored_topics: set[str] = set()

    for row_number, raw_row in enumerate(rows[1:], start=3):
        padded = list(raw_row) + [""] * max(0, 15 - len(raw_row))

        ignored_name = padded[14].strip()
        if ignored_name:
            ignored_topics.add(ignored_name.lower())

        topic = padded[0].strip()
        if not topic or topic.startswith("#") or topic.startswith("Err:"):
            continue

        records[topic.lower()] = PrioritizerRecord(
            row_number=row_number,
            topic=topic,
            studied_date=parse_sheet_date(padded[1]),
            due_date=parse_sheet_date(padded[2]),
            low_mastery=_parse_int(padded[3]),
            importance_pct=_parse_percent(padded[9]),
        )

    return records, ignored_topics


def parse_learning_efficiency_sheet(
    rows: list[list[str]],
) -> dict[tuple[str, str], list[EfficiencyRecord]]:
    if not rows or len(rows) < 2:
        return {}

    required_by_subject: dict[str, list[float | None]] = {}
    grouped_raw: dict[tuple[str, str], list[tuple[str, str, date, list[float | None]]]] = {}

    for raw_row in rows[1:]:
        padded = list(raw_row) + [""] * max(0, 13 - len(raw_row))

        # Table 2 (I:M -> indices 8:13): per-subject required mastery targets
        req_subject = padded[8].strip()
        if req_subject:
            req_vals = [_parse_float(padded[i]) for i in range(9, 13)]
            if any(v is not None and v != 0 for v in req_vals):
                required_by_subject[req_subject.lower()] = req_vals

        # Table 1 (A:G -> indices 0:7): study log entries
        subject = padded[0].strip()
        topic = padded[1].strip()
        dt = parse_sheet_date(padded[2])
        if not subject or not topic or dt is None:
            continue
        mastery_vals = [_parse_float(padded[i]) for i in range(3, 7)]
        if not any(v is not None and v != 0 for v in mastery_vals):
            continue

        key = (subject.lower(), topic.lower())
        grouped_raw.setdefault(key, []).append((subject, topic, dt, mastery_vals))

    records_by_key: dict[tuple[str, str], list[EfficiencyRecord]] = {}
    for key, entries in grouped_raw.items():
        # Python's Timsort is stable, preserving sheet order for same-day entries.
        entries.sort(key=lambda item: item[2])
        last_known: list[float | None] = [None, None, None, None]
        req = required_by_subject.get(key[0]) or [None, None, None, None]

        records: list[EfficiencyRecord] = []
        for subject, topic, dt, mastery_vals in entries:
            filled: list[float | None] = []
            for idx in range(4):
                val = mastery_vals[idx]
                if val is not None and val != 0:
                    last_known[idx] = val
                filled.append(last_known[idx])

            partials: list[float | None] = []
            for idx in range(4):
                cur = filled[idx]
                target = req[idx]
                if cur is not None and target is not None and target > 0:
                    partials.append(min((cur / target) * 100.0, 100.0))
                else:
                    partials.append(None)

            valid = [p for p in partials if p is not None]
            efficiency = round(sum(valid) / len(valid)) if valid else None

            records.append(
                EfficiencyRecord(
                    subject=subject,
                    topic=topic,
                    date=dt,
                    filled_mastery=filled,
                    required_mastery=list(req),
                    partials=partials,
                    efficiency=efficiency,
                )
            )
        records_by_key[key] = records

    return records_by_key


def lookup_efficiency(
    records_by_key: dict[tuple[str, str], list[EfficiencyRecord]],
    subject: str,
    topic: str,
    on_date: date,
) -> int | None:
    key = (subject.strip().lower(), topic.strip().lower())
    records = records_by_key.get(key)
    if not records:
        return None
    latest: EfficiencyRecord | None = None
    for rec in records:
        if rec.date <= on_date:
            latest = rec
        else:
            break
    return latest.efficiency if latest is not None else None


def _relative_luminance(rgb: tuple[int, int, int]) -> float:
    channels: list[float] = []
    for channel in rgb:
        s = channel / 255.0
        channels.append(s / 12.92 if s <= 0.03928 else ((s + 0.055) / 1.055) ** 2.4)
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]


def _pick_readable_text(rgb: tuple[int, int, int]) -> str:
    bg_l = _relative_luminance(rgb)
    white_cr = (1.0 + 0.05) / (bg_l + 0.05)
    black_cr = (bg_l + 0.05) / (0.0 + 0.05)
    return "#FFFFFF" if white_cr >= black_cr else "#000000"


def compute_bar_color(
    efficiency: float | int | None,
    status: str,
    mode: Literal["efficiency", "importance"] = "efficiency",
) -> tuple[str, str]:
    if status == "Future":
        return "#E67C73", "#000000"
    if efficiency is None:
        return "#616161", "#FFFFFF"

    clamped = max(0.0, min(100.0, float(efficiency)))
    if mode == "importance":
        c0 = (11, 128, 67)
        c50 = (246, 191, 38)
        c100 = (213, 0, 0)
    else:
        c0 = (213, 0, 0)
        c50 = (246, 191, 38)
        c100 = (11, 128, 67)

    if clamped <= 50.0:
        ratio = clamped / 50.0
        start, end = c0, c50
    else:
        ratio = (clamped - 50.0) / 50.0
        start, end = c50, c100

    r = int(round(start[0] + (end[0] - start[0]) * ratio))
    g = int(round(start[1] + (end[1] - start[1]) * ratio))
    b = int(round(start[2] + (end[2] - start[2]) * ratio))
    return f"rgb({r},{g},{b})", _pick_readable_text((r, g, b))


def build_heatmap(
    records_by_key: dict[tuple[str, str], list[EfficiencyRecord]],
    today: date,
    ignored_topics: set[str] | None = None,
) -> HeatmapViewModel:
    ignored_set = ignored_topics or set()
    groups: dict[str, tuple[str, list[HeatmapTopicRow]]] = {}

    for key, records in records_by_key.items():
        latest: EfficiencyRecord | None = None
        for rec in records:
            if rec.date <= today:
                latest = rec
            else:
                break
        if latest is None:
            continue

        cells: list[HeatmapCell] = []
        for idx in range(4):
            raw_partial = latest.partials[idx]
            partial_pct = round(raw_partial) if raw_partial is not None else None
            bg, txt = compute_bar_color(partial_pct, "Studied", mode="efficiency")
            cells.append(
                HeatmapCell(
                    masteryLevel=idx + 1,
                    current=latest.filled_mastery[idx],
                    required=latest.required_mastery[idx],
                    partialPct=partial_pct,
                    bgColor=bg,
                    textColor=txt,
                )
            )

        eff_bg, eff_txt = compute_bar_color(latest.efficiency, "Studied", mode="efficiency")
        row = HeatmapTopicRow(
            key=f"{key[0]}::{key[1]}",
            subject=latest.subject,
            topic=latest.topic,
            latestDate=latest.date.isoformat(),
            cells=cells,
            learningEfficiency=latest.efficiency,
            efficiencyBgColor=eff_bg,
            efficiencyTextColor=eff_txt,
            ignored=(key[1] in ignored_set),
        )
        subj_key = key[0]
        if subj_key not in groups:
            groups[subj_key] = (latest.subject, [])
        groups[subj_key][1].append(row)

    subject_groups: list[HeatmapSubjectGroup] = []
    for subj_key in sorted(groups.keys()):
        display_subject, rows = groups[subj_key]
        rows.sort(key=lambda r: r.topic.lower())
        valid_eff = [r.learningEfficiency for r in rows if r.learningEfficiency is not None]
        avg_eff = round(sum(valid_eff) / len(valid_eff)) if valid_eff else None
        subject_groups.append(
            HeatmapSubjectGroup(
                subject=display_subject,
                averageEfficiency=avg_eff,
                rows=rows,
            )
        )

    return HeatmapViewModel(asOfDate=today.isoformat(), subjects=subject_groups)


def build_priority(
    gantt_tasks: list[GanttTask],
    heatmap: HeatmapViewModel,
    prioritizer_by_topic: dict[str, PrioritizerRecord],
    ignored_topics: set[str],
) -> PriorityViewModel:
    entries: dict[str, dict[str, Any]] = {}
    matched_topics: set[str] = set()

    for task in gantt_tasks:
        entries[task.key] = {
            "key": task.key,
            "subject": task.subject,
            "topic": task.topic,
            "learningEfficiency": None,
            "daysSinceLastStudied": task.daysSinceLastStudied,
        }
        matched_topics.add(task.topic.strip().lower())

    for group in heatmap.subjects:
        for row in group.rows:
            if row.key not in entries:
                entries[row.key] = {
                    "key": row.key,
                    "subject": row.subject,
                    "topic": row.topic,
                    "learningEfficiency": row.learningEfficiency,
                    "daysSinceLastStudied": None,
                }
            else:
                entries[row.key]["learningEfficiency"] = row.learningEfficiency
            matched_topics.add(row.topic.strip().lower())

    for topic_l, prio in prioritizer_by_topic.items():
        if topic_l not in matched_topics:
            key = f"::{topic_l}"
            entries[key] = {
                "key": key,
                "subject": "",
                "topic": prio.topic,
                "learningEfficiency": None,
                "daysSinceLastStudied": None,
            }

    priority_rows: list[PriorityRow] = []
    for item in entries.values():
        topic_l = item["topic"].strip().lower()
        prio = prioritizer_by_topic.get(topic_l)
        imp_pct = prio.importance_pct if prio is not None else None
        due_date = prio.due_date.isoformat() if (prio is not None and prio.due_date is not None) else None
        imp_bg, imp_txt = compute_bar_color(imp_pct, "Studied", mode="importance")
        eff_bg, eff_txt = compute_bar_color(item["learningEfficiency"], "Studied", mode="efficiency")
        priority_rows.append(
            PriorityRow(
                key=item["key"],
                subject=item["subject"],
                topic=item["topic"],
                importancePct=imp_pct,
                importanceBgColor=imp_bg,
                importanceTextColor=imp_txt,
                learningEfficiency=item["learningEfficiency"],
                efficiencyBgColor=eff_bg,
                efficiencyTextColor=eff_txt,
                daysSinceLastStudied=item["daysSinceLastStudied"],
                dueDate=due_date,
                ignored=(topic_l in ignored_topics),
            )
        )

    priority_rows.sort(
        key=lambda r: (
            r.importancePct is None,
            -(r.importancePct if r.importancePct is not None else 0.0),
            r.subject.lower(),
            r.topic.lower(),
        )
    )
    return PriorityViewModel(rows=priority_rows)


def efficiency_to_low_mastery(efficiency: int) -> int:
    return max(1, min(5, 5 - math.floor(efficiency / 25)))


def compute_sync_plan(
    calendar_events: list[dict[str, Any]],
    le_sheet_rows: list[list[str]],
    prioritizer_sheet_rows: list[list[str]],
    today: date,
) -> tuple[SyncPreviewResponse, list[dict[str, Any]]]:
    records_by_key = parse_learning_efficiency_sheet(le_sheet_rows)
    prioritizer_by_topic, _ = parse_prioritizer_sheet(prioritizer_sheet_rows)

    latest_eff_by_topic: dict[str, tuple[date, int]] = {}
    for (_, topic_l), records in records_by_key.items():
        for rec in records:
            if rec.date <= today and rec.efficiency is not None:
                prev = latest_eff_by_topic.get(topic_l)
                if prev is None or rec.date >= prev[0]:
                    latest_eff_by_topic[topic_l] = (rec.date, rec.efficiency)

    latest_studied_by_topic: dict[str, date] = {}
    for event in calendar_events:
        parsed_title = parse_event_title(str(event.get("summary") or ""))
        if parsed_title is None:
            continue
        ev_date = parse_event_date(event)
        if ev_date is None or ev_date > today:
            continue
        color_id = str(event.get("colorId") or "0")
        if COLOR_ID_STATUS.get(color_id) != "Studied":
            continue
        _, topic = parsed_title
        topic_l = topic.lower()
        prev_date = latest_studied_by_topic.get(topic_l)
        if prev_date is None or ev_date > prev_date:
            latest_studied_by_topic[topic_l] = ev_date

    changes: list[SyncRowChange] = []
    updates: list[dict[str, Any]] = []
    unchanged_count = 0

    for prio in sorted(prioritizer_by_topic.values(), key=lambda r: r.row_number):
        topic_l = prio.topic.strip().lower()

        latest_studied = latest_studied_by_topic.get(topic_l)
        studied_changed = (
            latest_studied is not None and latest_studied != prio.studied_date
        )

        eff_entry = latest_eff_by_topic.get(topic_l)
        derived_d = efficiency_to_low_mastery(eff_entry[1]) if eff_entry is not None else None
        mastery_changed = derived_d is not None and derived_d != prio.low_mastery

        if not studied_changed and not mastery_changed:
            unchanged_count += 1
            continue

        old_date_iso = prio.studied_date.isoformat() if prio.studied_date is not None else None
        new_date_iso = (
            latest_studied.isoformat()
            if studied_changed and latest_studied is not None
            else old_date_iso
        )
        old_mastery = prio.low_mastery
        new_mastery = derived_d if mastery_changed else old_mastery

        changes.append(
            SyncRowChange(
                rowNumber=prio.row_number,
                topic=prio.topic,
                oldStudiedDate=old_date_iso,
                newStudiedDate=new_date_iso,
                oldLowMastery=old_mastery,
                newLowMastery=new_mastery,
                studiedDateChanged=studied_changed,
                lowMasteryChanged=mastery_changed,
            )
        )

        if studied_changed and latest_studied is not None:
            updates.append(
                {
                    "range": f"Sheet1!B{prio.row_number}",
                    "values": [
                        [f"{latest_studied.month}/{latest_studied.day}/{latest_studied.year}"]
                    ],
                }
            )
        if mastery_changed and derived_d is not None:
            updates.append(
                {
                    "range": f"Sheet1!D{prio.row_number}",
                    "values": [[derived_d]],
                }
            )

    return SyncPreviewResponse(changes=changes, unchangedCount=unchanged_count), updates


def build_dashboard(
    calendar_events: list[dict[str, Any]],
    le_sheet_rows: list[list[str]],
    settings: AppSettings,
    today: date,
    fetched_at: str,
    prioritizer_sheet_rows: list[list[str]] | None = None,
    obsidian_index: ObsidianVaultIndex | None = None,
) -> DashboardResponse:
    records_by_key = parse_learning_efficiency_sheet(le_sheet_rows)
    prioritizer_by_topic, ignored_topics = parse_prioritizer_sheet(
        prioritizer_sheet_rows or []
    )
    heatmap = build_heatmap(records_by_key, today, ignored_topics=ignored_topics)

    grouped_events: dict[
        tuple[str, str],
        tuple[str, str, list[tuple[str, date, Literal["Future", "Studied"], str]]],
    ] = {}

    for idx, event in enumerate(calendar_events):
        parsed_title = parse_event_title(str(event.get("summary") or ""))
        if parsed_title is None:
            continue
        start_date = parse_event_date(event)
        if start_date is None or start_date < settings.startDate:
            continue

        color_id = str(event.get("colorId") or "0")
        status = COLOR_ID_STATUS.get(color_id)
        if status is None:
            continue

        subject, topic = parsed_title
        key = (subject.lower(), topic.lower())
        event_id = str(event.get("id") or f"{key[0]}-{key[1]}-{start_date.isoformat()}-{idx}")

        if key not in grouped_events:
            grouped_events[key] = (subject, topic, [])
        grouped_events[key][2].append((event_id, start_date, status, color_id))

    tasks: list[GanttTask] = []
    subjects_set: dict[str, str] = {}
    obs_available = obsidian_index is not None and obsidian_index.status.available
    matched_events = 0

    for key, (display_subject, display_topic, raw_items) in grouped_events.items():
        raw_items.sort(key=lambda item: item[1])
        subjects_set.setdefault(key[0], display_subject)

        studied_dates = [
            ev_date for _, ev_date, status, _ in raw_items if status == "Studied" and ev_date <= today
        ]
        days_since = (today - studied_dates[-1]).days if studied_dates else None
        task_label = (
            f"{display_subject} {display_topic} [{days_since} days]"
            if days_since is not None
            else f"{display_subject} {display_topic} [N/A]"
        )

        prio = prioritizer_by_topic.get(key[1])
        topic_importance = prio.importance_pct if prio is not None else None
        topic_ignored = key[1] in ignored_topics
        topic_notes = (
            obsidian_index.notes_for_topic(display_subject, display_topic)
            if obs_available and obsidian_index is not None
            else []
        )

        gantt_events: list[GanttEvent] = []
        prev_date: date | None = None
        for event_id, ev_date, status, color_id in raw_items:
            interval = None if prev_date is None else (ev_date - prev_date).days
            prev_date = ev_date
            eff = lookup_efficiency(records_by_key, display_subject, display_topic, ev_date)
            bg_color, text_color = compute_bar_color(eff, status, mode="efficiency")
            imp_bg, imp_txt = compute_bar_color(topic_importance, status, mode="importance")
            ev_date_iso = ev_date.isoformat()
            ev_notes = (
                [note for note in topic_notes if note.date == ev_date_iso]
                if obs_available
                else []
            )
            if ev_notes:
                matched_events += 1
            gantt_events.append(
                GanttEvent(
                    id=event_id,
                    subject=display_subject,
                    topic=display_topic,
                    date=ev_date_iso,
                    status=status,
                    learningEfficiency=eff,
                    importancePct=topic_importance,
                    interval=interval,
                    bgColor=bg_color,
                    textColor=text_color,
                    importanceBgColor=imp_bg,
                    importanceTextColor=imp_txt,
                    colorId=color_id,
                    obsidianNotes=ev_notes,
                )
            )

        tasks.append(
            GanttTask(
                key=f"{key[0]}::{key[1]}",
                subject=display_subject,
                topic=display_topic,
                taskLabel=task_label,
                daysSinceLastStudied=days_since,
                ignored=topic_ignored,
                importancePct=topic_importance,
                events=gantt_events,
                obsidianNotes=topic_notes,
            )
        )

    tasks.sort(key=lambda t: (t.subject.lower(), t.topic.lower()))

    end_date = today + timedelta(days=7)
    if end_date < settings.startDate:
        end_date = settings.startDate
    days: list[str] = []
    cursor = settings.startDate
    while cursor <= end_date and len(days) < MAX_TIMELINE_DAYS:
        days.append(cursor.isoformat())
        cursor += timedelta(days=1)

    for group in heatmap.subjects:
        subjects_set.setdefault(group.subject.lower(), group.subject)

    subjects = [subjects_set[k] for k in sorted(subjects_set.keys())]
    priority = build_priority(tasks, heatmap, prioritizer_by_topic, ignored_topics)

    if obsidian_index is None:
        obs_status = ObsidianStatus()
    elif obs_available:
        obs_status = obsidian_index.status.model_copy(update={"matchedEvents": matched_events})
    else:
        obs_status = obsidian_index.status

    return DashboardResponse(
        gantt=GanttViewModel(
            startDate=settings.startDate.isoformat(),
            endDate=end_date.isoformat(),
            today=today.isoformat(),
            days=days,
            tasks=tasks,
        ),
        heatmap=heatmap,
        priority=priority,
        subjects=subjects,
        config=settings,
        fetchedAt=fetched_at,
        obsidian=obs_status,
    )
