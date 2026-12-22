# Contributing to SIRtracker

Thanks for contributing to SIRtracker!

## Local Setup

1. Install Python `3.13+`.
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Copy `config.example.json` to `config.json` (or configure your IDs in the in-app **Settings** modal).
4. Place your Google Cloud Desktop app OAuth file as `credentials.json` in the repo root.
5. Run the app:
   ```bash
   python -m sirtracker
   ```
   Open `http://127.0.0.1:8000`.

## Running Tests

Tests run completely offline using fake Google Calendar and Sheets gateways:

```bash
python -m pytest -v
```

## Guidelines

- Keep all secrets and local files (`credentials.json`, `client_secret*.json`, `token.json`, `config.json`) untracked.
- Never hardcode personal Calendar IDs or Spreadsheet IDs in source files or tests.
- Keep core calculation logic in `sirtracker/domain.py` pure (zero network/file I/O).
- Add or update `pytest` tests for any behavioral changes, and check JavaScript syntax with `node --check sirtracker/static/app.js` when editing the frontend.
- Maintain WCAG AA contrast (`>= 4.5:1` for text, `>= 3:1` for UI controls/focus rings) in both Dark and Light themes.
