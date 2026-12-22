from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Any, Literal

from pydantic import BaseModel

from sirtracker.config import AppSettings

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
    interval: int | None
    bgColor: str
    textColor: str
    colorId: str


class GanttTask(BaseModel):
    key: str
    subject: str
    topic: str
    taskLabel: str
    daysSinceLastStudied: int | None
    events: list[GanttEvent]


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


class HeatmapSubjectGroup(BaseModel):
    subject: str
    averageEfficiency: int | None
    rows: list[HeatmapTopicRow]


class HeatmapViewModel(BaseModel):
    asOfDate: str
    subjects: list[HeatmapSubjectGroup]


class DashboardResponse(BaseModel):
    gantt: GanttViewModel
    heatmap: HeatmapViewModel
    subjects: list[str]
    config: AppSettings
    fetchedAt: str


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
    try:
        return float(text)
    except ValueError:
        return None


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


def compute_bar_color(efficiency: int | None, status: str) -> tuple[str, str]:
    if status == "Future":
        return "#E67C73", "#000000"
    if efficiency is None:
        return "#616161", "#FFFFFF"

    clamped = max(0, min(100, efficiency))
    c0 = (213, 0, 0)      # Tomato
    c50 = (246, 191, 38)  # Banana
    c100 = (11, 128, 67)  # Basil

    if clamped <= 50:
        ratio = clamped / 50.0
        start, end = c0, c50
    else:
        ratio = (clamped - 50) / 50.0
        start, end = c50, c100

    r = int(round(start[0] + (end[0] - start[0]) * ratio))
    g = int(round(start[1] + (end[1] - start[1]) * ratio))
    b = int(round(start[2] + (end[2] - start[2]) * ratio))
    return f"rgb({r},{g},{b})", _pick_readable_text((r, g, b))


def build_heatmap(
    records_by_key: dict[tuple[str, str], list[EfficiencyRecord]],
    today: date,
) -> HeatmapViewModel:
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
            bg, txt = compute_bar_color(partial_pct, "Studied")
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

        eff_bg, eff_txt = compute_bar_color(latest.efficiency, "Studied")
        row = HeatmapTopicRow(
            key=f"{key[0]}::{key[1]}",
            subject=latest.subject,
            topic=latest.topic,
            latestDate=latest.date.isoformat(),
            cells=cells,
            learningEfficiency=latest.efficiency,
            efficiencyBgColor=eff_bg,
            efficiencyTextColor=eff_txt,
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


def build_dashboard(
    calendar_events: list[dict[str, Any]],
    le_sheet_rows: list[list[str]],
    settings: AppSettings,
    today: date,
    fetched_at: str,
) -> DashboardResponse:
    records_by_key = parse_learning_efficiency_sheet(le_sheet_rows)
    heatmap = build_heatmap(records_by_key, today)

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

        gantt_events: list[GanttEvent] = []
        prev_date: date | None = None
        for event_id, ev_date, status, color_id in raw_items:
            interval = None if prev_date is None else (ev_date - prev_date).days
            prev_date = ev_date
            eff = lookup_efficiency(records_by_key, display_subject, display_topic, ev_date)
            bg_color, text_color = compute_bar_color(eff, status)
            gantt_events.append(
                GanttEvent(
                    id=event_id,
                    subject=display_subject,
                    topic=display_topic,
                    date=ev_date.isoformat(),
                    status=status,
                    learningEfficiency=eff,
                    interval=interval,
                    bgColor=bg_color,
                    textColor=text_color,
                    colorId=color_id,
                )
            )

        tasks.append(
            GanttTask(
                key=f"{key[0]}::{key[1]}",
                subject=display_subject,
                topic=display_topic,
                taskLabel=task_label,
                daysSinceLastStudied=days_since,
                events=gantt_events,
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

    return DashboardResponse(
        gantt=GanttViewModel(
            startDate=settings.startDate.isoformat(),
            endDate=end_date.isoformat(),
            today=today.isoformat(),
            days=days,
            tasks=tasks,
        ),
        heatmap=heatmap,
        subjects=subjects,
        config=settings,
        fetchedAt=fetched_at,
    )
