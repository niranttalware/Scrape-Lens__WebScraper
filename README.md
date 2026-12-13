# ScrapeLens

**Turn any website into clean, structured data.**

ScrapeLens is a full-stack web scraping platform. Give it a website address and it discovers every page, renders
each one in a real browser, and gives you the content as readable text, Markdown, JSON, HTML and images, in one
organized download. A live console shows progress while it works, and every job is saved to your history.

## Features

- **Two ways to scrape.** Crawl a whole site from one URL, or paste a list of specific pages.
- **Review before you scrape.** URL discovery shows which pages work and which are broken before you start.
- **Handles JavaScript sites.** Pages are rendered in headless Chromium (Playwright), so content loaded by JavaScript is captured.
- **Live console.** Real-time, color-coded progress with page and image counts.
- **Readable preview.** Read each scraped page as a clean document, with repeated menus and footers hidden. Markdown, JSON and HTML are available too.
- **Exports.** Download a ZIP of the whole site (Markdown, HTML, JSON, images) or an Excel report of every URL found.
- **Job history.** Re-open, re-run or download past jobs. Readable text and the Excel report stay available; ZIP files are kept temporarily.
- **Accounts.** Sign up and sign in with email and password (JWT). Each user only sees their own jobs.
- **Admin dashboard.** Admin accounts get a separate admin-only view: users, sign-ins, activity, scrape jobs and the websites being scraped.
- **Responsive design.** Works on phones, tablets and desktops, with light and dark themes.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS 4, Lucide icons |
| Backend | Python, Flask, Gunicorn, Playwright, BeautifulSoup4, PyJWT, bcrypt, openpyxl |
| Database | PostgreSQL (Neon in production) |
| Hosting | Render (backend and frontend) |

## Architecture

```
  Browser
     │
     ▼
 ┌─────────────────────┐   REST API    ┌──────────────────────────┐   SQL    ┌──────────────┐
 │  Frontend           │ ────────────► │  Backend                 │ ───────► │  PostgreSQL  │
 │  Render Static Site │               │  Render Web Service      │          │  (Neon)      │
 │  React + Vite       │               │  Flask + Playwright      │          └──────────────┘
 └─────────────────────┘               │  (Docker)                │
                                       └──────────────────────────┘
```

## Deployment

ScrapeLens runs entirely on **Render**, with its database on **Neon**:

| Part | Where | Notes |
|---|---|---|
| Backend | Render **Web Service** (Docker) | Root directory `backend`. Runs Flask with Gunicorn and a headless Chromium. |
| Frontend | Render **Static Site** | Root directory `scraper-ui`. Build: `npm ci && npm run build`. Publish directory: `dist`. |
| Database | **Neon** PostgreSQL | Connected to the backend with the `PG_DSN` setting. |

Configuration is done with environment variables in the Render dashboard (never committed to the repository):

**Backend (Web Service)**

| Variable | Purpose |
|---|---|
| `PG_DSN` | PostgreSQL connection string |
| `SECRET_KEY` | Long random value (32+ characters) used to sign logins. The backend refuses to start on Render without a strong one. |
| `FRONTEND_ORIGINS` | Address(es) of the frontend allowed to call the API (comma-separated) |
| `ZIP_TTL_HOURS` | How long finished ZIP files are kept (default `24`) |

**Frontend (Static Site)**

| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | Address of the backend API (no trailing slash). It is read when the site is built. |
| `NODE_VERSION` | Node version used for the build (`22.12.0`) |

The backend exposes `GET /api/health` for health checks. On Render's free plan the backend sleeps when idle, so the first
request after a quiet period can take a short while to wake up.

## Run it locally

### Prerequisites
- [Node.js](https://nodejs.org/) 20.19+ or 22.12+
- [Python](https://www.python.org/downloads/) 3.11+
- [PostgreSQL](https://www.postgresql.org/download/) 14+

### 1. Database
Create an empty PostgreSQL database named `scrape_lens`. The tables are created automatically on first start.

### 2. Backend
```bash
cd backend
python -m venv venv
venv\Scripts\activate          # macOS / Linux: source venv/bin/activate
pip install -r requirements.txt
playwright install chromium
```

Copy `.env.example` to `.env` and fill in your database details and a `SECRET_KEY`, then start the server:
```bash
python app.py
```
The API runs at `http://localhost:5000`.

### 3. Frontend
```bash
cd scraper-ui
npm install
npm run dev
```
The app runs at `http://localhost:5173`.

### 4. First use
Open the app and create an account from the sign-up screen. There are no default credentials.

### Admin account (optional)
To use the admin dashboard, create an admin account from the `backend` folder:
```bash
python scripts/make_admin.py admin@example.com
```
It asks for a password. Admin accounts see only the admin side of the app. Run the script with `--help` to see how to
revoke admin access or delete an account.

## Configuration reference

| Variable | Where | Default | Description |
|---|---|---|---|
| `PG_HOST`, `PG_PORT`, `PG_DB`, `PG_USER`, `PG_PASSWORD` | backend | `localhost`, `5432`, `scrape_lens`, … | PostgreSQL connection |
| `PG_DSN` | backend | none | Full connection string. Overrides the values above (used in production). |
| `SECRET_KEY` | backend | none | Secret used to sign logins (32+ characters) |
| `FRONTEND_ORIGINS` | backend | allow all | Websites allowed to call the API |
| `ZIP_TTL_HOURS` | backend | `24` | Hours before ZIP files are deleted |
| `VITE_API_BASE_URL` | frontend | `http://localhost:5000` | Backend address |

## Project structure

```
ScrapeLens/
├── backend/
│   ├── app.py                 # Flask app (routes, CORS, health check)
│   ├── config.py              # Settings from environment variables
│   ├── middleware.py          # Login and admin protection
│   ├── Dockerfile             # Production image (Python + Chromium)
│   ├── db/                    # Database schema and data access
│   ├── routes/                # API endpoints: auth, scrape, history, download, admin
│   ├── services/              # Background jobs, Excel export
│   ├── script/                # Crawler (URL discovery) and scraper (Playwright)
│   └── scripts/make_admin.py  # Create / manage admin accounts
│
└── scraper-ui/
    ├── public/                # Icons and web manifest
    └── src/
        ├── App.jsx            # Dashboard, console, history, data inspector
        ├── brand.js           # Product name
        ├── api/               # API client and auth helpers
        ├── utils/             # Preview helpers
        └── components/        # Landing page, sign-in, logo, readable view, admin/
```

## Security notes

- Logins use signed JWTs; passwords are stored as bcrypt hashes.
- Each user can only access their own jobs and results.
- The admin API is checked on the server for every request, not just hidden in the interface.
- Set `FRONTEND_ORIGINS` in production so only your own frontend can call the API.
- Never commit `.env` files or connection strings.

## Responsible use

Only scrape websites you have permission to scrape, and respect each site's terms of service and `robots.txt`.
