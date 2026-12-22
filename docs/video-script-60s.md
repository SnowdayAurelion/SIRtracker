# Study Session Tracker — 60-Second Demo Script

## Overview

- **Title (working):** Study Session Tracker: How the Workflow Fits Together
- **Format:** `60 s`, landscape (`1920x1080`, `30 fps`), **no voiceover** — short, plain-English guiding words on screen paired with real footage of your Google Sheets and the app.
- **Goal:** Show the full study workflow clearly from start to finish:
  1. Quick 3-step overview.
  2. Walk through Google Sheets and marking a study session in Google Calendar.
  3. Show data flowing into the local app, then demo the dashboard views.
- **Repo:** `https://github.com/SnowdayAurelion/SIRtracker`
- **Off-limits:** Credentials, tokens, config files, browser URL bars, personal avatars, or modifying live Google Sheets.

---

## Beat Sheet

| # | Timecode | Visual | On-screen guiding text | What happens | Est. s |
|---|---|---|---|---|---|
| 1 | `00:00–00:07` | **Workflow Overview** over a subtle dimmed dashboard backdrop | **Study Session Tracker** · *How the workflow fits together* · `1. Log & Prioritize` → `2. Mark Sessions` → `3. Review Progress` | Three simple numbered cards animate left-to-right so viewers grasp the whole system right away. | 7.6 |
| 2 | `00:07–00:15` | **Mastery Sheet** (cropped Google Sheet footage) | **Step 1 · Mastery Sheet:** *Rate each study session with stars* → **Step 1 · Subject Goals:** *Compare against your target goals* | Soft box highlights the study session log first, then shifts to the subject target goals. | 8.0 |
| 3 | `00:15–00:22` | **Priority Sheet** (cropped Google Sheet footage) | **Step 2 · Priority Sheet:** *Rank topics by deadlines & importance* | Soft box highlights the Importance ranking column. | 7.6 |
| 4 | `00:22–00:30` | **Google Calendar** create-event UI over a weekly grid | **Step 3 · Google Calendar:** *Mark when you studied in Google Calendar* | Types **`CAD Pipelines`** into a Google Calendar event dialog, clicks **Save**, and places the completed session block (`Studied ✓`) on `Tue, Mar 24`. | 8.0 |
| 5 | `00:30–00:35` | **Sync animation** (Google Sheets + Google Calendar → Local App) | **Automatic Sync:** *Google Sheets and Calendar flow into the local app* | Animated pulses carry **Mastery Sheet** (Google Sheets), **Priority Sheet** (Google Sheets), and **Google Calendar** into the local app card, which lights up `Connected · Synced`. | 5.6 |
| 6 | `00:35–00:46` | **Live Study Timeline** footage | **Step 4 · Study Timeline:** *Switch between urgency and mastery* → *Zoom smoothly* | Real dashboard flips between urgency and mastery coloring, then zooms smoothly across the timeline. | 10.8 |
| 7 | `00:46–00:54` | **Live Mastery View → Priority List** footage | **Step 5 · Mastery View:** *Spot weak topics at a glance* → **Step 5 · Priority List:** *See what to study next* | Switches from the per-subject mastery grid to the ranked list of topics to study next. | 9.2 |
| 8 | `00:54–01:00` | **Light & Dark preview + Casual Outro** | **Study Session Tracker** · *Check it out on GitHub* · `github.com/SnowdayAurelion/SIRtracker` | Shows the light-mode preview card beside a clean, understated GitHub link. | 6.0 |

> Total with `12`-frame (`0.4 s`) transitions overlapping between each scene: **`60.0 s`** (`1800` frames at `30 fps`).

---

## Chapters

```text
00:00 How the workflow fits together
00:07 Log & prioritize in Google Sheets
00:22 Mark sessions in Google Calendar
00:30 Sync to local app & explore the dashboard
```

---

## Notes Before Exporting

- No voiceover, no jargon, no column letters, no pixel stats, no color code names.
- All footage is already captured in `demo-video/public/` and stays read-only against live Google Sheets.
- `README.md` and `docs/screenshots/` are left untouched.
- Optional: add a subtle royalty-free background music track before running `npx remotion render SIRtrackerDemo out/sirtracker-demo.mp4`.
