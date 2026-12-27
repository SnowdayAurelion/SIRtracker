from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime
from pathlib import Path
import re
from typing import Literal, Protocol
from urllib.parse import quote

from pydantic import BaseModel, Field

_FRONTMATTER_KEY_RE = re.compile(r"^([A-Za-z0-9_-]+):[ \t]*(.*)$")
_FRONTMATTER_LIST_ITEM_RE = re.compile(r"^[ \t]+-[ \t]+(.*)$")
_WIKILINK_RE = re.compile(r"\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]")
_EMBED_RE = re.compile(r"!\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]")
_PREFIX_RE = re.compile(r"^([A-Za-z][A-Za-z0-9]*)\b")
_TRAILING_NUM_RE = re.compile(r"(\d+)\s*$")
_WORD_NUM_SPACE_RE = re.compile(r"([a-z])[ ]+(\d+)\b")
_ISO_PREFIX_RE = re.compile(r"^(\d{4}-\d{2}-\d{2})")


class ObsidianNoteLink(BaseModel):
    noteName: str
    relativePath: str
    obsidianUri: str


class ObsidianNoteSummary(BaseModel):
    noteName: str
    relativePath: str
    obsidianUri: str
    date: str | None = None
    startTime: str | None = None
    endTime: str | None = None
    durationMinutes: int | None = None
    difficulty: str | None = None
    stage: Literal["Prestudy", "Encoded"] | None = None
    subjectPrefix: str
    subjectFull: str | None = None
    topic: str | None = None
    matchSource: Literal["list_of_topics", "frontmatter"]


class ObsidianNoteDetail(ObsidianNoteSummary):
    bodyMarkdown: str
    embeddedNotes: list[ObsidianNoteLink] = Field(default_factory=list)


class ObsidianStatus(BaseModel):
    configured: bool = False
    available: bool = False
    vaultName: str | None = None
    indexedNotes: int = 0
    matchedEvents: int = 0
    error: str | None = None


@dataclass(frozen=True)
class _ListOfTopicsEntry:
    topic: str
    stage: Literal["Prestudy", "Encoded"]
    order_index: int


@dataclass(frozen=True)
class _ParsedNote:
    frontmatter: dict[str, str | list[str]]
    body: str
    date: str | None
    start_time: str | None
    end_time: str | None
    duration_minutes: int | None
    difficulty: str | None
    subject_full: str | None
    frontmatter_topics: tuple[str, ...]
    embeds: tuple[str, ...]


def build_obsidian_uri(vault_name: str, relative_path: str) -> str:
    rel_posix = relative_path.replace("\\", "/")
    if rel_posix.lower().endswith(".md"):
        rel_posix = rel_posix[:-3]
    return (
        f"obsidian://open?vault={quote(vault_name, safe='')}"
        f"&file={quote(rel_posix, safe='')}"
    )


def _strip_quotes(raw: str) -> str:
    text = raw.strip()
    if len(text) >= 2 and text[0] == text[-1] and text[0] in ('"', "'"):
        return text[1:-1].strip()
    return text


def _parse_note_date(raw: str | None) -> str | None:
    if not raw:
        return None
    text = _strip_quotes(raw)
    if not text:
        return None
    iso_match = _ISO_PREFIX_RE.match(text)
    if iso_match:
        try:
            return date.fromisoformat(iso_match.group(1)).isoformat()
        except ValueError:
            return None
    for fmt in ("%m/%d/%Y", "%m/%d/%y"):
        try:
            return datetime.strptime(text, fmt).date().isoformat()
        except ValueError:
            continue
    return None


def _parse_clock_minutes(raw: str | None) -> int | None:
    if not raw:
        return None
    text = _strip_quotes(raw).upper()
    if not text:
        return None
    for fmt in ("%I:%M %p", "%I:%M%p", "%H:%M"):
        try:
            dt = datetime.strptime(text, fmt)
            return dt.hour * 60 + dt.minute
        except ValueError:
            continue
    return None


def _compute_duration_minutes(start_time: str | None, end_time: str | None) -> int | None:
    start_min = _parse_clock_minutes(start_time)
    end_min = _parse_clock_minutes(end_time)
    if start_min is None or end_min is None:
        return None
    diff = end_min - start_min
    if 0 < diff <= 16 * 60:
        return diff
    return None


def _extract_subject_prefix(note_name: str) -> str:
    match = _PREFIX_RE.match(note_name.strip())
    return match.group(1) if match else ""


def _normalize_topic(text: str) -> str:
    return " ".join((text or "").strip().lower().split())


def _singularize_word(word: str) -> str:
    if len(word) > 3 and word.endswith("s") and not word.endswith("ss"):
        return word[:-1]
    return word


def _topic_match_key(text: str) -> str:
    norm = _normalize_topic(text)
    if not norm:
        return ""
    collapsed = _WORD_NUM_SPACE_RE.sub(r"\1\2", norm)
    return " ".join(_singularize_word(word) for word in collapsed.split())


def _note_sort_key(note: ObsidianNoteSummary) -> tuple[str, int, str]:
    num_match = _TRAILING_NUM_RE.search(note.noteName)
    num_val = int(num_match.group(1)) if num_match else 999999
    return (note.date or "9999-99-99", num_val, note.noteName.lower())


def parse_note_markdown(text: str) -> _ParsedNote:
    frontmatter: dict[str, str | list[str]] = {}
    body = text

    if text.startswith("---\n") or text.startswith("---\r\n"):
        after_open = text[4:] if text.startswith("---\n") else text[5:]
        close_match = re.search(r"(?m)^---[ \t]*(?:\r?\n|$)", after_open)
        if close_match:
            fm_text = after_open[: close_match.start()]
            body = after_open[close_match.end() :]
            current_list_key: str | None = None
            for line in fm_text.splitlines():
                key_match = _FRONTMATTER_KEY_RE.match(line)
                if key_match:
                    key = key_match.group(1).strip().lower()
                    val = _strip_quotes(key_match.group(2))
                    if val:
                        frontmatter[key] = val
                        current_list_key = None
                    else:
                        frontmatter[key] = ""
                        current_list_key = key
                    continue
                if current_list_key is not None:
                    item_match = _FRONTMATTER_LIST_ITEM_RE.match(line)
                    if item_match:
                        item_val = _strip_quotes(item_match.group(1))
                        if item_val:
                            existing = frontmatter.get(current_list_key)
                            if isinstance(existing, list):
                                existing.append(item_val)
                            else:
                                frontmatter[current_list_key] = [item_val]
                    elif line.strip():
                        current_list_key = None

    def _scalar(key: str) -> str | None:
        val = frontmatter.get(key)
        if isinstance(val, str) and val.strip():
            return val.strip()
        return None

    raw_topics = frontmatter.get("topic")
    topics_list: list[str] = []
    if isinstance(raw_topics, list):
        topics_list = [t for t in raw_topics if t]
    elif isinstance(raw_topics, str) and raw_topics.strip():
        topics_list = [raw_topics.strip()]

    note_date = _parse_note_date(_scalar("date")) or _parse_note_date(_scalar("date-created"))
    start_time = _scalar("start_time")
    end_time = _scalar("end_time")
    duration_minutes = _compute_duration_minutes(start_time, end_time)
    difficulty = _scalar("difficulty")
    subject_full = _scalar("subject")
    embeds = tuple(dict.fromkeys(m.group(1).strip() for m in _EMBED_RE.finditer(body) if m.group(1).strip()))

    return _ParsedNote(
        frontmatter=frontmatter,
        body=body.lstrip("\r\n"),
        date=note_date,
        start_time=start_time,
        end_time=end_time,
        duration_minutes=duration_minutes,
        difficulty=difficulty,
        subject_full=subject_full,
        frontmatter_topics=tuple(topics_list),
        embeds=embeds,
    )


_TABLE_CELL_SPLIT_RE = re.compile(r"(?<!\\)\|(?![^\[]*\]\])")


def _split_markdown_table_row(line: str) -> list[str]:
    stripped = line.strip()
    if stripped.startswith("|"):
        stripped = stripped[1:]
    if stripped.endswith("|") and not stripped.endswith("\\|"):
        stripped = stripped[:-1]
    return [cell.strip() for cell in _TABLE_CELL_SPLIT_RE.split(stripped)]


def parse_list_of_topics(text: str) -> dict[str, _ListOfTopicsEntry]:
    mapping: dict[str, _ListOfTopicsEntry] = {}
    order = 0
    for line in text.splitlines():
        stripped = line.strip()
        if not stripped.startswith("|"):
            continue
        cells = _split_markdown_table_row(stripped)
        if not cells:
            continue
        topic = cells[0]
        if not topic or topic.lower() == "topic" or set(topic) <= {"-", ":", " "}:
            continue
        for col_idx, cell in enumerate(cells[1:], start=1):
            stage: Literal["Prestudy", "Encoded"] = "Prestudy" if col_idx == 1 else "Encoded"
            for match in _WIKILINK_RE.finditer(cell):
                note_name = match.group(1).strip()
                if not note_name:
                    continue
                key = note_name.lower()
                if key not in mapping:
                    mapping[key] = _ListOfTopicsEntry(
                        topic=topic,
                        stage=stage,
                        order_index=order,
                    )
                    order += 1
    return mapping


class ObsidianVaultIndex:
    def __init__(self, status: ObsidianStatus, notes: list[ObsidianNoteSummary] | None = None) -> None:
        self.status = status
        self._notes = list(notes or [])
        self._by_exact: dict[tuple[str, str], list[ObsidianNoteSummary]] = {}
        self._by_fuzzy: dict[tuple[str, str], list[ObsidianNoteSummary]] = {}

        for note in self._notes:
            if not note.subjectPrefix or not note.topic:
                continue
            subj_key = note.subjectPrefix.lower()
            exact_key = (subj_key, _normalize_topic(note.topic))
            fuzzy_key = (subj_key, _topic_match_key(note.topic))
            self._by_exact.setdefault(exact_key, []).append(note)
            self._by_fuzzy.setdefault(fuzzy_key, []).append(note)

        for bucket in self._by_exact.values():
            bucket.sort(key=_note_sort_key)
        for bucket in self._by_fuzzy.values():
            bucket.sort(key=_note_sort_key)

    def notes_for_topic(self, subject: str, topic: str) -> list[ObsidianNoteSummary]:
        subj_key = (subject or "").strip().lower()
        exact = self._by_exact.get((subj_key, _normalize_topic(topic)))
        if exact:
            return list(exact)
        fuzzy = self._by_fuzzy.get((subj_key, _topic_match_key(topic)))
        if fuzzy:
            return list(fuzzy)
        return []

    def notes_for_event(self, subject: str, topic: str, event_date: str) -> list[ObsidianNoteSummary]:
        return [
            note for note in self.notes_for_topic(subject, topic) if note.date == event_date
        ]


class ObsidianGateway(Protocol):
    def load_index(
        self,
        vault_path: str,
        study_sessions_subpath: str,
        start_date: date,
    ) -> ObsidianVaultIndex: ...

    def read_note(
        self,
        vault_path: str,
        study_sessions_subpath: str,
        relative_path: str,
    ) -> ObsidianNoteDetail: ...


class LocalObsidianGateway:
    """Strictly read-only Obsidian vault indexer and note reader."""

    def __init__(self) -> None:
        self._file_cache: dict[tuple[str, int, int], _ParsedNote] = {}
        self._lot_cache: dict[tuple[str, int, int], dict[str, _ListOfTopicsEntry]] = {}

    def _resolve_sessions_dir(self, vault_root: Path, subpath: str) -> Path:
        cleaned = (subpath or "").strip()
        if not cleaned:
            return vault_root
        candidate = (vault_root / cleaned).resolve()
        if not candidate.is_relative_to(vault_root):
            raise ValueError("Study sessions subfolder must stay inside the vault folder.")
        return candidate

    def _read_parsed_note(self, path: Path) -> _ParsedNote:
        st = path.stat()
        cache_key = (str(path), st.st_mtime_ns, st.st_size)
        cached = self._file_cache.get(cache_key)
        if cached is not None:
            return cached
        text = path.read_text(encoding="utf-8", errors="replace")
        parsed = parse_note_markdown(text)
        self._file_cache[cache_key] = parsed
        return parsed

    def _read_list_of_topics(self, sessions_dir: Path) -> dict[str, _ListOfTopicsEntry]:
        lot_path = sessions_dir / "List of Topics.md"
        if not lot_path.is_file():
            return {}
        st = lot_path.stat()
        cache_key = (str(lot_path), st.st_mtime_ns, st.st_size)
        cached = self._lot_cache.get(cache_key)
        if cached is not None:
            return cached
        text = lot_path.read_text(encoding="utf-8", errors="replace")
        parsed = parse_list_of_topics(text)
        self._lot_cache[cache_key] = parsed
        return parsed

    def _to_summary(
        self,
        *,
        vault_name: str,
        note_name: str,
        relative_path: str,
        parsed: _ParsedNote,
        lot_entry: _ListOfTopicsEntry | None,
    ) -> ObsidianNoteSummary | None:
        if lot_entry is not None:
            topic = lot_entry.topic
            stage = lot_entry.stage
            match_source: Literal["list_of_topics", "frontmatter"] = "list_of_topics"
        elif parsed.frontmatter_topics:
            topic = parsed.frontmatter_topics[0]
            stage = None
            match_source = "frontmatter"
        else:
            topic = None
            stage = None
            match_source = "frontmatter"

        prefix = _extract_subject_prefix(note_name)
        return ObsidianNoteSummary(
            noteName=note_name,
            relativePath=relative_path,
            obsidianUri=build_obsidian_uri(vault_name, relative_path),
            date=parsed.date,
            startTime=parsed.start_time,
            endTime=parsed.end_time,
            durationMinutes=parsed.duration_minutes,
            difficulty=parsed.difficulty,
            stage=stage,
            subjectPrefix=prefix,
            subjectFull=parsed.subject_full,
            topic=topic,
            matchSource=match_source,
        )

    def load_index(
        self,
        vault_path: str,
        study_sessions_subpath: str,
        start_date: date,
    ) -> ObsidianVaultIndex:
        cleaned_vault = (vault_path or "").strip()
        if not cleaned_vault:
            return ObsidianVaultIndex(
                ObsidianStatus(configured=False, available=False)
            )

        vault_root = Path(cleaned_vault).resolve()
        if not vault_root.is_dir():
            return ObsidianVaultIndex(
                ObsidianStatus(
                    configured=True,
                    available=False,
                    vaultName=vault_root.name or None,
                    error=f"Obsidian vault folder not found: {cleaned_vault}",
                )
            )

        try:
            sessions_dir = self._resolve_sessions_dir(vault_root, study_sessions_subpath)
        except ValueError as exc:
            return ObsidianVaultIndex(
                ObsidianStatus(
                    configured=True,
                    available=False,
                    vaultName=vault_root.name,
                    error=str(exc),
                )
            )

        if not sessions_dir.is_dir():
            return ObsidianVaultIndex(
                ObsidianStatus(
                    configured=True,
                    available=False,
                    vaultName=vault_root.name,
                    error=f"Study sessions folder not found: {sessions_dir}",
                )
            )

        vault_name = vault_root.name
        start_iso = start_date.isoformat()
        lot_map = self._read_list_of_topics(sessions_dir)
        indexed: list[ObsidianNoteSummary] = []

        for path in sorted(sessions_dir.glob("*.md")):
            note_name = path.stem
            if note_name.lower().startswith("list of topics"):
                continue
            try:
                parsed = self._read_parsed_note(path)
            except OSError:
                continue

            lot_entry = lot_map.get(note_name.lower())
            if lot_entry is None and (not parsed.date or parsed.date < start_iso):
                continue

            rel_path = path.relative_to(vault_root).as_posix()
            summary = self._to_summary(
                vault_name=vault_name,
                note_name=note_name,
                relative_path=rel_path,
                parsed=parsed,
                lot_entry=lot_entry,
            )
            if summary is not None and summary.topic:
                indexed.append(summary)

        return ObsidianVaultIndex(
            status=ObsidianStatus(
                configured=True,
                available=True,
                vaultName=vault_name,
                indexedNotes=len(indexed),
                matchedEvents=0,
            ),
            notes=indexed,
        )

    def _resolve_embed_link(
        self,
        *,
        embed_name: str,
        vault_root: Path,
        sessions_dir: Path,
        vault_name: str,
    ) -> ObsidianNoteLink | None:
        cleaned = embed_name.strip().replace("\\", "/")
        if not cleaned or Path(cleaned).is_absolute():
            return None
        candidates = [
            sessions_dir / f"{cleaned}.md",
            vault_root / f"{cleaned}.md",
        ]
        for candidate in candidates:
            resolved = candidate.resolve()
            if not resolved.is_relative_to(vault_root):
                continue
            if resolved.is_file():
                rel_path = resolved.relative_to(vault_root).as_posix()
                return ObsidianNoteLink(
                    noteName=resolved.stem,
                    relativePath=rel_path,
                    obsidianUri=build_obsidian_uri(vault_name, rel_path),
                )
        return None

    def read_note(
        self,
        vault_path: str,
        study_sessions_subpath: str,
        relative_path: str,
    ) -> ObsidianNoteDetail:
        cleaned_vault = (vault_path or "").strip()
        if not cleaned_vault:
            raise FileNotFoundError("Obsidian vault is not configured.")

        cleaned_rel = (relative_path or "").strip().replace("\\", "/")
        if not cleaned_rel:
            raise ValueError("Note path must not be empty.")
        rel_obj = Path(cleaned_rel)
        if rel_obj.is_absolute() or cleaned_rel.startswith("/") or ":" in cleaned_rel.split("/")[0]:
            raise ValueError("Note path must be relative to the Obsidian vault.")
        if rel_obj.suffix.lower() != ".md":
            raise ValueError("Only Markdown (.md) notes can be previewed.")

        vault_root = Path(cleaned_vault).resolve()
        if not vault_root.is_dir():
            raise FileNotFoundError("Obsidian vault folder not found.")

        target = (vault_root / rel_obj).resolve()
        if not target.is_relative_to(vault_root):
            raise ValueError("Note path escapes the Obsidian vault folder.")
        if not target.is_file():
            raise FileNotFoundError(f"Obsidian note not found: {cleaned_rel}")

        sessions_dir = self._resolve_sessions_dir(vault_root, study_sessions_subpath)
        lot_map = self._read_list_of_topics(sessions_dir) if sessions_dir.is_dir() else {}
        parsed = self._read_parsed_note(target)
        vault_name = vault_root.name
        canonical_rel = target.relative_to(vault_root).as_posix()
        summary = self._to_summary(
            vault_name=vault_name,
            note_name=target.stem,
            relative_path=canonical_rel,
            parsed=parsed,
            lot_entry=lot_map.get(target.stem.lower()),
        )
        assert summary is not None

        embedded_links: list[ObsidianNoteLink] = []
        seen_paths: set[str] = set()
        for embed_name in parsed.embeds:
            link = self._resolve_embed_link(
                embed_name=embed_name,
                vault_root=vault_root,
                sessions_dir=sessions_dir,
                vault_name=vault_name,
            )
            if link is not None and link.relativePath not in seen_paths:
                seen_paths.add(link.relativePath)
                embedded_links.append(link)

        return ObsidianNoteDetail(
            **summary.model_dump(),
            bodyMarkdown=parsed.body,
            embeddedNotes=embedded_links,
        )
