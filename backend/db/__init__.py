"""
db/__init__.py — PostgreSQL connection singleton.

Connects using psycopg2. On first connect it automatically creates the
scrape_history table if it does not already exist.

Falls back gracefully — if PostgreSQL is unreachable, get_db() returns None
and history_repo.py will use the local history.json file instead.
"""

import os
import psycopg2
import psycopg2.extras
from config import Config

_conn = None


# ── Schema ─────────────────────────────────────────────────────────────────

CREATE_TABLE_USERS_SQL = """
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
"""

CREATE_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS scrape_history (
    id           SERIAL PRIMARY KEY,
    job_id       TEXT UNIQUE NOT NULL,
    user_id      INTEGER REFERENCES users(id),
    name         TEXT,
    safe_name    TEXT,
    mode         TEXT,
    job_type     TEXT DEFAULT 'full_scrape',
    urls         JSONB,
    scraped_at   TEXT,
    stats        JSONB,
    zip_path     TEXT,
    preview_data JSONB,
    saved_at     TEXT
);
"""

# Append-only log of what users do (sign-ups, sign-ins, scrape jobs). Users cannot edit or delete it,
# so the admin panel stays accurate even when users delete their own history.
CREATE_TABLE_ACTIVITY_SQL = """
CREATE TABLE IF NOT EXISTS activity_log (
    id          BIGSERIAL PRIMARY KEY,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
    email       TEXT,
    event       TEXT NOT NULL,
    job_id      TEXT,
    target      TEXT,
    domain      TEXT,
    details     JSONB,
    ip          TEXT,
    user_agent  TEXT
);
CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_log (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_user    ON activity_log (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_event   ON activity_log (event, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_job     ON activity_log (job_id);
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE;
"""

# Fills the log from data that existed before tracking was added (safe to run on every start).
BACKFILL_ACTIVITY_SQL = """
INSERT INTO activity_log (created_at, user_id, email, event, details)
SELECT COALESCE(u.created_at, now()), u.id, u.email, 'register', '{"backfilled": true}'::jsonb
FROM users u
WHERE NOT EXISTS (SELECT 1 FROM activity_log a WHERE a.event = 'register' AND a.user_id = u.id);

INSERT INTO activity_log (created_at, user_id, event, job_id, target, domain, details)
SELECT COALESCE(NULLIF(h.saved_at, '')::timestamptz, now()),
       h.user_id,
       CASE WHEN h.job_type = 'url_only' THEN 'discovery_completed' ELSE 'job_completed' END,
       h.job_id,
       h.urls->>0,
       NULLIF(regexp_replace(lower(COALESCE(h.urls->>0, '')), '^[a-z]+://(www\\.)?([^/:?#]+).*$', '\\2'), ''),
       jsonb_build_object(
           'backfilled', true,
           'name', h.name,
           'mode', h.mode,
           'pages', COALESCE((h.stats->>'scraped')::int, 0),
           'images', COALESCE((h.stats->>'images')::int, 0)
       )
FROM scrape_history h
WHERE h.user_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM activity_log a WHERE a.job_id = h.job_id);
"""

ALTER_TABLE_SQL = """
ALTER TABLE scrape_history 
ADD COLUMN IF NOT EXISTS job_type TEXT DEFAULT 'full_scrape';
ALTER TABLE scrape_history
ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id);
"""


def _build_dsn():
    """Return a psycopg2 DSN string from config values."""
    if Config.PG_DSN:
        return Config.PG_DSN
    return (
        f"host={Config.PG_HOST} "
        f"port={Config.PG_PORT} "
        f"dbname={Config.PG_DB} "
        f"user={Config.PG_USER} "
        f"password={Config.PG_PASSWORD}"
    )


def _seed_default_users(conn):
    """Seed a default test user, only when SEED_TEST_USER=true (never on a live site)."""
    if os.getenv('SEED_TEST_USER', '').strip().lower() not in ('1', 'true', 'yes'):
        return
    import bcrypt
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM users WHERE email = %s LIMIT 1;", ("Test@gmail.com",))
            if not cur.fetchone():
                pw_hash = bcrypt.hashpw(b"Test@123", bcrypt.gensalt()).decode('utf-8')
                cur.execute(
                    "INSERT INTO users (email, full_name, password_hash) VALUES (%s, %s, %s);",
                    ("Test@gmail.com", "Test User", pw_hash)
                )
                print("[PostgreSQL] Seeded default user: Test@gmail.com (Password: Test@123)")
    except Exception as e:
        print(f"[PostgreSQL] Warning seeding default user: {e}")


def _backfill_activity(conn):
    """One-time fill of the activity log from existing users and jobs. Never blocks startup."""
    try:
        with conn.cursor() as cur:
            cur.execute(BACKFILL_ACTIVITY_SQL)
    except Exception as e:
        print(f"[PostgreSQL] Warning backfilling activity log: {e}")


def get_db():
    """
    Return a live psycopg2 connection (singleton).
    Automatically creates the scrape_history table on first connect.
    Returns None if PostgreSQL is not available.
    """
    global _conn

    # If we already have a live connection, reuse it.
    if _conn is not None:
        try:
            # Quick ping to detect dropped connections.
            _conn.cursor().execute("SELECT 1")
            return _conn
        except Exception:
            _conn = None  # Connection was dropped — reconnect below.

    try:
        dsn = _build_dsn()
        _conn = psycopg2.connect(dsn, connect_timeout=5)
        _conn.autocommit = True  # No need to call commit() after every write.

        # Ensure the table exists and schema is up to date.
        with _conn.cursor() as cur:
            cur.execute(CREATE_TABLE_USERS_SQL)
            cur.execute(CREATE_TABLE_SQL)
            cur.execute(ALTER_TABLE_SQL)
            cur.execute(CREATE_TABLE_ACTIVITY_SQL)
            cur.execute("SELECT current_database();")
            connected_db_name = cur.fetchone()[0]

        _seed_default_users(_conn)
        _backfill_activity(_conn)

        print(f"[PostgreSQL] Connected to '{connected_db_name}' successfully.")
        return _conn

    except Exception as e:
        print(f"[PostgreSQL] WARNING: Could not connect: {e}")
        print("[PostgreSQL] Falling back to history.json file storage.")
        _conn = None
        return None
