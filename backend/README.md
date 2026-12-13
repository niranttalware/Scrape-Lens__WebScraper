# ScrapeLens: Backend

Flask API that powers ScrapeLens: accounts, scraping jobs, job history, downloads and the admin dashboard.
It crawls and scrapes pages with Playwright (headless Chromium) and stores users and results in PostgreSQL.

See the [main README](../README.md) for the full project overview.

## Deployment

The backend runs on **Render** as a Docker **Web Service** (root directory `backend`), connected to a **Neon** PostgreSQL
database. Health check path: `/api/health`.

Set these environment variables in the Render dashboard:

| Variable | Purpose |
|---|---|
| `PG_DSN` | PostgreSQL connection string |
| `SECRET_KEY` | Long random value (32+ characters). The server refuses to start on Render without a strong one. |
| `FRONTEND_ORIGINS` | Frontend address(es) allowed to call the API, comma-separated |
| `ZIP_TTL_HOURS` | Hours before finished ZIP files are deleted (default `24`) |

## Run locally

```bash
python -m venv venv
venv\Scripts\activate          # macOS / Linux: source venv/bin/activate
pip install -r requirements.txt
playwright install chromium
python app.py                  # http://localhost:5000
```

Copy `.env.example` to `.env` first and fill in your database details and a `SECRET_KEY`.

## API overview

| Area | Endpoints |
|---|---|
| Accounts | `POST /api/register`, `POST /api/login`, `GET /api/auth/me` |
| Scraping | `POST /api/scrape`, `GET /api/status/<id>`, `POST /api/stop/<id>`, `POST /api/continue_scrape/<id>` |
| History | `GET /api/history`, `GET /api/history/<id>/preview`, `GET /api/history/<id>/file`, `DELETE /api/history/<id>` |
| Downloads | `GET /api/download/<id>` (ZIP), `GET /api/download_urls/<id>` (Excel) |
| Admin (admin accounts only) | `GET /api/admin/overview`, `/users`, `/activity`, `/jobs`, `/websites` |
| Health | `GET /api/health` |

## Admin accounts

```bash
python scripts/make_admin.py admin@example.com
```

Run it with `--help` for the revoke and delete options.
