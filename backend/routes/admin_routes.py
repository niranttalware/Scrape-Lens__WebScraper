"""
admin_routes.py — Read-only admin API: who uses the app and what they scrape.

Every route is protected by @admin_required, which checks the user's is_admin flag in the database
on every call (the frontend hiding the Admin link is only a convenience, never the protection).

Only activity metadata is exposed (who, when, which website, counts). Passwords and the content of
scraped pages are never returned.
"""

import datetime
import decimal

import psycopg2.extras
from flask import Blueprint, jsonify, request

from db import get_db
from middleware import admin_required

admin_bp = Blueprint('admin', __name__, url_prefix='/api/admin')

AUTH_EVENTS = ('register', 'login', 'login_failed')
JOB_EVENTS = ('job_started', 'discovery_completed', 'job_continued', 'job_completed', 'job_failed', 'job_stopped')
EVENT_GROUPS = {
    'auth': AUTH_EVENTS,
    'jobs': JOB_EVENTS,
    'problems': ('login_failed', 'job_failed'),
}

# One row per scrape job, built from the activity log.
JOBS_CTE = """
WITH j AS (
  SELECT job_id,
    MIN(created_at) AS started_at,
    (array_agg(user_id ORDER BY created_at) FILTER (WHERE user_id IS NOT NULL))[1] AS user_id,
    (array_agg(target  ORDER BY created_at) FILTER (WHERE target  IS NOT NULL))[1] AS target,
    (array_agg(domain  ORDER BY created_at) FILTER (WHERE domain  IS NOT NULL))[1] AS domain,
    (array_agg(details->>'mode' ORDER BY created_at) FILTER (WHERE details->>'mode' IS NOT NULL))[1] AS mode,
    (array_agg(details->>'name' ORDER BY created_at) FILTER (WHERE details->>'name' IS NOT NULL))[1] AS name,
    BOOL_OR(event = 'job_completed')       AS completed,
    BOOL_OR(event = 'job_failed')          AS failed,
    BOOL_OR(event = 'job_stopped')         AS stopped,
    BOOL_OR(event = 'discovery_completed') AS discovered,
    MAX(created_at) FILTER (WHERE event IN ('job_completed','job_failed','job_stopped','discovery_completed')) AS ended_at,
    MAX((details->>'pages')::int)       FILTER (WHERE event = 'job_completed') AS pages,
    MAX((details->>'images')::int)      FILTER (WHERE event = 'job_completed') AS images,
    MAX((details->>'duration_s')::int)  FILTER (WHERE event IN ('job_completed','job_failed')) AS duration_s,
    MAX(details->>'error')              FILTER (WHERE event = 'job_failed') AS error
  FROM activity_log
  WHERE job_id IS NOT NULL
  GROUP BY job_id
), jobs AS (
  SELECT j.*,
    CASE WHEN completed  THEN 'completed'
         WHEN failed     THEN 'failed'
         WHEN stopped    THEN 'stopped'
         WHEN discovered THEN 'discovered'
         WHEN started_at > now() - interval '2 hours' THEN 'running'
         ELSE 'interrupted' END AS status
  FROM j
)
"""


# ── helpers ─────────────────────────────────────────────────────────────────

def _clean(value):
    """Make database values JSON-friendly (datetimes as ISO strings, decimals as numbers)."""
    if isinstance(value, (datetime.datetime, datetime.date)):
        return value.isoformat()
    if isinstance(value, decimal.Decimal):
        return float(value)
    if isinstance(value, dict):
        return {k: _clean(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_clean(v) for v in value]
    return value


def _rows(sql, params=None):
    conn = get_db()
    if conn is None:
        raise RuntimeError('Database not available')
    with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
        cur.execute(sql, params or {})
        return [_clean(dict(r)) for r in cur.fetchall()]


def _one(sql, params=None):
    rows = _rows(sql, params)
    return rows[0] if rows else {}


def _int_arg(name, default, low, high):
    try:
        value = int(request.args.get(name, default))
    except (TypeError, ValueError):
        value = default
    return max(low, min(high, value))


def _paging(default_limit=25, max_limit=100):
    limit = _int_arg('limit', default_limit, 1, max_limit)
    page = _int_arg('page', 1, 1, 100000)
    return limit, (page - 1) * limit, page


def _like(text):
    return f"%{text.strip()}%"


def _error(message, status=500):
    return jsonify({'error': message}), status


ACTIVITY_SELECT = """
SELECT a.id, a.created_at, a.event, a.user_id,
       COALESCE(u.email, a.email) AS email, u.full_name, COALESCE(u.is_admin, false) AS is_admin,
       a.job_id, a.target, a.domain, a.details, a.ip, a.user_agent
FROM activity_log a
LEFT JOIN users u ON u.id = a.user_id
"""


# ── overview ────────────────────────────────────────────────────────────────

@admin_bp.route('/overview', methods=['GET'])
@admin_required
def overview(current_user):
    try:
        users = _one("""
            SELECT COUNT(*) FILTER (WHERE NOT is_admin)                                              AS users_total,
                   COUNT(*) FILTER (WHERE NOT is_admin AND created_at >= now() - interval '7 days')  AS users_new_7d,
                   COUNT(*) FILTER (WHERE NOT is_admin AND created_at >= now() - interval '30 days') AS users_new_30d
            FROM users
        """)
        active = _one("""
            SELECT COUNT(DISTINCT a.user_id) FILTER (WHERE a.created_at >= now() - interval '24 hours') AS active_24h,
                   COUNT(DISTINCT a.user_id) FILTER (WHERE a.created_at >= now() - interval '7 days')   AS active_7d
            FROM activity_log a JOIN users u ON u.id = a.user_id
            WHERE NOT u.is_admin AND a.event IN ('login', 'job_started')
        """)
        logins = _one("""
            SELECT COUNT(*) FILTER (WHERE event = 'login')        AS logins_24h,
                   COUNT(*) FILTER (WHERE event = 'login_failed') AS failed_logins_24h
            FROM activity_log WHERE created_at >= now() - interval '24 hours'
        """)
        jobs = _one(JOBS_CTE + """
            SELECT COUNT(*) AS jobs_total,
                   COUNT(*) FILTER (WHERE status = 'completed') AS jobs_completed,
                   COUNT(*) FILTER (WHERE status = 'failed')    AS jobs_failed,
                   COUNT(*) FILTER (WHERE status = 'running')   AS jobs_running,
                   COALESCE(SUM(pages), 0)                       AS pages_scraped,
                   COUNT(DISTINCT domain)                        AS websites_total
            FROM jobs
        """)
        signups = _rows("""
            SELECT d::date AS day, COUNT(u.id) AS count
            FROM generate_series(current_date - 13, current_date, interval '1 day') d
            LEFT JOIN users u ON u.created_at::date = d::date AND NOT u.is_admin
            GROUP BY d ORDER BY d
        """)
        jobs_series = _rows(JOBS_CTE + """
            SELECT d::date AS day, COUNT(j.job_id) AS count
            FROM generate_series(current_date - 13, current_date, interval '1 day') d
            LEFT JOIN jobs j ON j.started_at::date = d::date
            GROUP BY d ORDER BY d
        """)
        top_sites = _rows(JOBS_CTE + """
            SELECT domain, COUNT(*) AS jobs, COUNT(DISTINCT user_id) AS users
            FROM jobs WHERE domain IS NOT NULL AND started_at >= now() - interval '30 days'
            GROUP BY domain ORDER BY jobs DESC, domain LIMIT 5
        """)
        recent = _rows(ACTIVITY_SELECT + " ORDER BY a.created_at DESC, a.id DESC LIMIT 8")
        return jsonify({**users, **active, **logins, **jobs,
                        'signups_series': signups, 'jobs_series': jobs_series,
                        'top_sites': top_sites, 'recent': recent})
    except Exception as e:  # noqa: BLE001
        return _error(f'Could not load the overview: {e}')


# ── users ───────────────────────────────────────────────────────────────────

USER_SELECT = """
SELECT u.id, u.full_name, u.email, u.created_at, u.is_admin,
       (SELECT MAX(created_at) FROM activity_log a WHERE a.user_id = u.id AND a.event = 'login') AS last_login,
       (SELECT MAX(created_at) FROM activity_log a WHERE a.user_id = u.id)                        AS last_activity,
       (SELECT COUNT(*) FROM activity_log a WHERE a.user_id = u.id AND a.event = 'login')         AS logins,
       (SELECT COUNT(DISTINCT job_id) FROM activity_log a WHERE a.user_id = u.id AND a.job_id IS NOT NULL) AS jobs
FROM users u
"""


@admin_bp.route('/users', methods=['GET'])
@admin_required
def users(current_user):
    q = request.args.get('search', '').strip()
    limit, offset, page = _paging(25)
    params = {'q': q, 'like': _like(q), 'limit': limit, 'offset': offset}
    where = "WHERE (%(q)s = '' OR u.email ILIKE %(like)s OR u.full_name ILIKE %(like)s)"
    try:
        total = _one(f"SELECT COUNT(*) AS n FROM users u {where}", params)['n']
        rows = _rows(f"{USER_SELECT} {where} ORDER BY u.created_at DESC, u.id DESC LIMIT %(limit)s OFFSET %(offset)s", params)
        return jsonify({'items': rows, 'total': total, 'page': page, 'limit': limit})
    except Exception as e:  # noqa: BLE001
        return _error(f'Could not load users: {e}')


@admin_bp.route('/users/<int:user_id>', methods=['GET'])
@admin_required
def user_detail(current_user, user_id):
    try:
        user = _one(f"{USER_SELECT} WHERE u.id = %(id)s", {'id': user_id})
        if not user:
            return _error('User not found', 404)
        sites = _rows(JOBS_CTE + """
            SELECT domain, COUNT(*) AS jobs, MAX(started_at) AS last_at
            FROM jobs WHERE user_id = %(id)s AND domain IS NOT NULL
            GROUP BY domain ORDER BY jobs DESC, last_at DESC LIMIT 8
        """, {'id': user_id})
        recent_jobs = _rows(JOBS_CTE + """
            SELECT job_id, started_at, ended_at, domain, target, name, mode, status, pages, images, duration_s
            FROM jobs WHERE user_id = %(id)s ORDER BY started_at DESC LIMIT 15
        """, {'id': user_id})
        events = _rows(ACTIVITY_SELECT + " WHERE a.user_id = %(id)s ORDER BY a.created_at DESC, a.id DESC LIMIT 40", {'id': user_id})
        ips = _rows("""
            SELECT ip, COUNT(*) AS times, MAX(created_at) AS last_seen
            FROM activity_log WHERE user_id = %(id)s AND ip IS NOT NULL
            GROUP BY ip ORDER BY last_seen DESC LIMIT 5
        """, {'id': user_id})
        return jsonify({'user': user, 'sites': sites, 'jobs': recent_jobs, 'events': events, 'ips': ips})
    except Exception as e:  # noqa: BLE001
        return _error(f'Could not load this user: {e}')


# ── activity ────────────────────────────────────────────────────────────────

@admin_bp.route('/activity', methods=['GET'])
@admin_required
def activity(current_user):
    group = request.args.get('group', 'all')
    q = request.args.get('search', '').strip()
    limit, offset, page = _paging(50)
    params = {'q': q, 'like': _like(q), 'limit': limit, 'offset': offset}
    clauses = ["(%(q)s = '' OR COALESCE(u.email, a.email, '') ILIKE %(like)s OR COALESCE(a.domain, '') ILIKE %(like)s OR COALESCE(a.target, '') ILIKE %(like)s)"]
    if group in EVENT_GROUPS:
        clauses.append("a.event = ANY(%(events)s)")
        params['events'] = list(EVENT_GROUPS[group])
    where = "WHERE " + " AND ".join(clauses)
    try:
        total = _one(f"SELECT COUNT(*) AS n FROM activity_log a LEFT JOIN users u ON u.id = a.user_id {where}", params)['n']
        rows = _rows(f"{ACTIVITY_SELECT} {where} ORDER BY a.created_at DESC, a.id DESC LIMIT %(limit)s OFFSET %(offset)s", params)
        return jsonify({'items': rows, 'total': total, 'page': page, 'limit': limit})
    except Exception as e:  # noqa: BLE001
        return _error(f'Could not load activity: {e}')


# ── jobs ────────────────────────────────────────────────────────────────────

@admin_bp.route('/jobs', methods=['GET'])
@admin_required
def jobs_list(current_user):
    status = request.args.get('status', 'all')
    q = request.args.get('search', '').strip()
    limit, offset, page = _paging(25)
    params = {'q': q, 'like': _like(q), 'status': status, 'limit': limit, 'offset': offset}
    where = """WHERE (%(status)s = 'all' OR j.status = %(status)s)
               AND (%(q)s = '' OR COALESCE(u.email, '') ILIKE %(like)s OR COALESCE(j.domain, '') ILIKE %(like)s
                    OR COALESCE(j.target, '') ILIKE %(like)s OR COALESCE(j.name, '') ILIKE %(like)s)"""
    try:
        total = _one(JOBS_CTE + f"SELECT COUNT(*) AS n FROM jobs j LEFT JOIN users u ON u.id = j.user_id {where}", params)['n']
        rows = _rows(JOBS_CTE + f"""
            SELECT j.job_id, j.started_at, j.ended_at, j.user_id, u.email, u.full_name, j.domain, j.target, j.name,
                   j.mode, j.status, j.pages, j.images, j.duration_s, j.error
            FROM jobs j LEFT JOIN users u ON u.id = j.user_id
            {where} ORDER BY j.started_at DESC LIMIT %(limit)s OFFSET %(offset)s""", params)
        return jsonify({'items': rows, 'total': total, 'page': page, 'limit': limit})
    except Exception as e:  # noqa: BLE001
        return _error(f'Could not load jobs: {e}')


# ── websites ────────────────────────────────────────────────────────────────

@admin_bp.route('/websites', methods=['GET'])
@admin_required
def websites(current_user):
    days = _int_arg('days', 30, 0, 3650)  # 0 = all time
    try:
        rows = _rows(JOBS_CTE + """
            SELECT domain,
                   COUNT(*)                                       AS jobs,
                   COUNT(DISTINCT user_id)                        AS users,
                   COUNT(*) FILTER (WHERE status = 'completed')   AS completed,
                   COUNT(*) FILTER (WHERE status = 'failed')      AS failed,
                   COALESCE(SUM(pages), 0)                        AS pages,
                   MAX(started_at)                                AS last_at
            FROM jobs
            WHERE domain IS NOT NULL AND (%(days)s = 0 OR started_at >= now() - make_interval(days => %(days)s))
            GROUP BY domain ORDER BY jobs DESC, last_at DESC LIMIT 200
        """, {'days': days})
        return jsonify({'items': rows, 'days': days})
    except Exception as e:  # noqa: BLE001
        return _error(f'Could not load websites: {e}')
