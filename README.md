# SIRtracker

A local web app for tracking **Spaced Interleaved Retrieval (SIR)** study sessions across Google Calendar and two Google Sheets.

SIRtracker brings your study calendar, mastery ratings, and priority scores into one fast, accessible dashboard with three synchronized views, cursor-anchored timeline zooming, and an explicit preview-before-write sync back to your Prioritizer sheet.

## Screenshots

### SIR Gantt Timeline (Dark, Importance %)
![SIR Gantt Timeline in dark mode colored by Importance %](docs/screenshots/timeline-dark.png)

### SIR Gantt Timeline (Light, Learning Efficiency %)
![SIR Gantt Timeline in light mode colored by Learning Efficiency %](docs/screenshots/timeline-light.png)

### Mastery Heatmap
![Mastery Heatmap grouped by subject with Partial Mastery 1-4](docs/screenshots/heatmap-dark.png)

### Priority Table
![Priority Table ranked by Importance % alongside Learning Efficiency %](docs/screenshots/priority-dark.png)

## Live Google Sheets Examples

You can inspect the live spreadsheets that SIRtracker connects to (view-only) to see the star-rating chips, target mastery table, and AHP-weighted priority formulas in action:

### Learning Efficiency Sheet ([Open live sheet](https://docs.google.com/spreadsheets/d/18q-rvNs0U3IQVqq76N7KIh18ajeF7i7zp90HvDIpSBg/edit?usp=sharing))
![Learning Efficiency Google Sheet with session mastery logs and required target ratings](docs/screenshots/sheet-learning-efficiency.jpg)

### SIR Prioritizer Sheet ([Open live sheet](https://docs.google.com/spreadsheets/d/1-U7aG6WgW9P5Hq9CeY5Bv_ZHlOsRQMjohiVdFhPVY_4/edit?usp=sharing))
![SIR Prioritizer Google Sheet with star-rating criteria, Importance %, and ranked Top Priority](docs/screenshots/sheet-prioritizer.jpg)

## Features

- **SIR Gantt Timeline:** Plots every SIR event from your semester start date through `today + 7 days`, keyed by `(Subject, Topic)` so shared topic names across courses never collide.
- **One-click color toggle:** Switch bars instantly between **`Importance %`** (urgency scale) and historical **`Learning Efficiency %`** (mastery scale) without losing your scroll position.
- **Cursor-anchored `Ctrl` + scroll zoom:** Smoothly zoom from `6px` to `72px` per day with 5 progressive collapsing tiers (full 2-line bars -> `%` only -> clean color blocks -> macro month overview). Keyboard shortcuts (`Ctrl + +`, `Ctrl + -`, `Ctrl + 0`) and header zoom buttons included.
- **Mastery Heatmap:** Shows each topic's latest `Partial Mastery 1–4` ratings (`current/required`, capped at `100%`) and per-subject average efficiency.
- **Priority Table:** Ranks topics by `Importance %` alongside `Learning Efficiency %`, days since last studied, due date, and ignored status.
- **Hide Ignored & Subject filters:** Shared toolbar filters across all three views, plus in-place **Refresh** and **Jump to latest**.
- **Manual Sync to Sheet:** Explicit **Sync to Sheet** button previews pending changes to `Studied Date` and `Low Mastery` before batch-updating your Prioritizer sheet, then re-reads Google Sheets' recalculated `Importance %`. Never writes on page load or refresh.
- **Dark & Light themes + Accessibility:** WCAG AA contrast (`>= 4.5:1` text, `>= 4.6:1` across the dynamic bar gradient), full keyboard navigation, `Escape` modal dismissal, themed scrollbars, and `prefers-reduced-motion` support.
- **Local-first & private:** Runs on `127.0.0.1:8000` with zero frontend build step. Credentials, tokens, and local config stay gitignored.

## Quick Start

### 1. Install dependencies

Requires **Python 3.13+**.

```bash
git clone https://github.com/SnowdayAurelion/SIRtracker.git
cd SIRtracker
pip install -r requirements.txt
```

### 2. Set up Google OAuth credentials

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create a project.
2. Enable both **Google Calendar API** and **Google Sheets API** under **APIs & Services > Library**.
3. Configure **Google Auth Platform / OAuth consent screen**:
   - Audience: **External** (Testing mode is fine for personal use).
   - Scopes:
     - `https://www.googleapis.com/auth/calendar.readonly`
     - `https://www.googleapis.com/auth/spreadsheets`
   - Add your Google email under **Test users**.
4. Create an OAuth Client ID (**APIs & Services > Credentials > Create Credentials > OAuth client ID**):
   - Application type: **Desktop app**.
   - Download the JSON and save it as `credentials.json` in the repo root.

### 3. Set up your Google Sheets & Calendar

Starter CSV templates and full column instructions live in [`templates/`](templates/README.md):

- [`templates/learning-efficiency-template.csv`](templates/learning-efficiency-template.csv) -> import into the `Data` tab of your Learning Efficiency sheet.
- [`templates/sir-prioritizer-template.csv`](templates/sir-prioritizer-template.csv) -> import into `Sheet1` of your Prioritizer sheet.

Both plain numeric ratings (`1`–`5`) and Google Sheets **Star Rating chips** (`★★★☆☆`) are supported automatically.

### 4. Configure and run

Optionally copy `config.example.json` to `config.json`, or just launch the app and fill in your IDs inside the in-app **Settings** modal:

```bash
python -m sirtracker
```

Open `http://127.0.0.1:8000`, click **Settings** to paste your Calendar ID and both Spreadsheet IDs, then click **Sign in with Google**.

## Google Calendar Convention

| Title / `colorId` | Behavior |
|---|---|
| `AI Search Algorithms 2` | Parsed as Subject `AI`, Topic `Search Algorithms` (pure integer tokens are stripped) |
| `0` (Default) / `6` (Flamingo) | Mapped to `Future` |
| `11` (Tomato) / `5` (Banana) / `10` (Basil) | Mapped to `Studied` |
| Any other color | Skipped |

## Testing

The test suite runs offline using fake Calendar and Sheets gateways (no Google credentials required):

```bash
python -m pytest -v
node --check sirtracker/static/app.js
```

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md). Bug reports and feature requests use the templates under `.github/ISSUE_TEMPLATE/`.

## License

[MIT](LICENSE)
