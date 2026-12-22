# Google Sheets & Calendar Starter Templates

Use these starter CSVs to set up your own spreadsheets matching the exact column layout SIRtracker reads.

## 1. Learning Efficiency Sheet (`Data` tab)

1. Create a new Google Sheet and rename its first tab to **`Data`**.
2. Import [`learning-efficiency-template.csv`](learning-efficiency-template.csv) (**File > Import > Upload > Replace current sheet**).
3. Column layout:
   - **`A:G` (Study log table):** `Subject`, `Topic`, `Date`, `Mastery 1`, `Mastery 2`, `Mastery 3`, `Mastery 4` (rows `3+`).
   - **`I:M` (Required targets table):** `Subject` and target ratings for `Mastery 1` through `Mastery 4`.
   - You can enter plain numbers (`1`–`5`) **or** Google Sheets Star Rating chips (`★★★☆☆`); SIRtracker parses both.
   - Zero/blank mastery ratings are automatically forward-filled from earlier sessions within the same `(Subject, Topic)` pair.
4. Copy the Spreadsheet ID from the URL (`https://docs.google.com/spreadsheets/d/<ID>/edit`) into SIRtracker's **Settings** modal.

## 2. Prioritizer Sheet (`Sheet1` tab)

1. Create a second Google Sheet (keeping the tab named **`Sheet1`**).
2. Import [`sir-prioritizer-template.csv`](sir-prioritizer-template.csv).
3. Column layout:
   - **Col A:** `Topic` (matched case-insensitively with whitespace trimmed)
   - **Col B:** `Studied Date` *(updated by **Sync to Sheet** from the latest studied Google Calendar event)*
   - **Col C:** `Due Date`
   - **Col D:** `Low knowledge mastery` *(1–5 or star chip; updated by **Sync to Sheet** using `clamp(5 - floor(efficiency / 25), 1, 5)`)*
   - **Col J:** `Importance` (percentage computed by your own sheet formula, e.g. weighted sum / AHP)
   - **Col O (`Ignored Topics`):** topic names to hide when **Hide Ignored** is checked
4. Copy the Spreadsheet ID into SIRtracker's **Settings** modal.

> Keep all formulas (such as Col H time-since-studied and Col J `Importance %`) inside Google Sheets. SIRtracker only reads Col J and only writes Col B and Col D when you explicitly confirm inside **Sync to Sheet**.

## 3. Google Calendar Convention

Create a dedicated Google Calendar for your SIR sessions and copy its **Calendar ID** (`Settings > Integrate calendar`) into SIRtracker.

- **Event title format:** `<SUBJECT> <TOPIC> [review number]`
  - Example: `AI Search Algorithms 2` -> Subject `AI`, Topic `Search Algorithms` (pure integer tokens are stripped).
- **Event colors (`colorId`):**

| Google Calendar Color | `colorId` | SIRtracker Status |
|---|---|---|
| Default | `0` | `Future` |
| Flamingo | `6` | `Future` |
| Tomato | `11` | `Studied` |
| Banana | `5` | `Studied` |
| Basil | `10` | `Studied` |
| Any other color | — | Ignored |
