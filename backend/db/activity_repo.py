"""
activity_repo.py — Writes to the append-only activity log used by the admin panel.

log_event() never raises: tracking must never break sign-in or scraping.
"""

import json
import re
from urllib.parse import urlparse

import psycopg2.extras
from db import get_db


def domain_of(url):
    """'https://www.example.com/a/b' -> 'example.com' (None if it can't be read)."""
    if not url or not isinstance(url, str):
        return None
    try:
        host = urlparse(url if '://' in url else f'https://{url}').hostname or ''
    except ValueError:
        return None
    host = re.sub(r'^www\.', '', host.lower())
    return host or None


def client_ip(req):
    """The caller's IP. Behind a proxy (Render/Cloudflare) the real one is the first X-Forwarded-For entry."""
    forwarded = req.headers.get('X-Forwarded-For', '')
    if forwarded:
        return forwarded.split(',')[0].strip()[:64]
    return (req.remote_addr or '')[:64]


def log_event(event, user_id=None, email=None, job_id=None, target=None, details=None, req=None):
    """Record one event. `req` (the Flask request) adds the caller's IP and browser."""
    try:
        conn = get_db()
        if conn is None:
            return
        ip = client_ip(req) if req is not None else None
        agent = (req.headers.get('User-Agent', '')[:300] if req is not None else None) or None
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO activity_log (user_id, email, event, job_id, target, domain, details, ip, user_agent)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    user_id,
                    (email or None),
                    event,
                    job_id,
                    (target or None) and str(target)[:500],
                    domain_of(target),
                    psycopg2.extras.Json(details) if details else None,
                    ip,
                    agent,
                ),
            )
    except Exception as e:  # noqa: BLE001 - tracking must never break the app
        print(f"[Activity] Could not log '{event}': {e}")
