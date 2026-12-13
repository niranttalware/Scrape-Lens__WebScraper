"""
make_admin.py — Manage admin accounts. Run it yourself; nothing is stored in the code.

Run from the backend folder, with the virtual environment active.

  Create / promote an admin (asks for the password, so it never appears on screen or in history):
      python scripts/make_admin.py admin@example.com

  Create the new admin AND remove admin access from the old one in one step:
      python scripts/make_admin.py admin@example.com --revoke old-admin@example.com

  Only remove admin access from an account (it stays a normal user):
      python scripts/make_admin.py --revoke old-admin@example.com

  Delete an account completely (and its history). Asks you to type the email to confirm:
      python scripts/make_admin.py --delete someone@example.com

  Change an existing account's password while promoting it:
      python scripts/make_admin.py admin@example.com --password "NewPassword"

To work on your LIVE database, set PG_DSN to the live connection string first:
      set "PG_DSN=postgresql://user:password@host/dbname?sslmode=require"      (Windows cmd, keep the quotes)
      $env:PG_DSN="postgresql://user:password@host/dbname?sslmode=require"     (PowerShell)
      export PG_DSN=postgresql://user:password@host/dbname?sslmode=require     (macOS / Linux)

Safety: the script never leaves the app without an admin, and refuses to delete the last admin.
"""

import argparse
import getpass
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from urllib.parse import urlparse  # noqa: E402

import bcrypt  # noqa: E402
from config import Config  # noqa: E402
from db import get_db  # noqa: E402  (connecting also creates/updates the tables)


def fail(message):
    print(message)
    sys.exit(1)


def hash_password(password):
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')


def find_user(cur, email):
    cur.execute('SELECT id, is_admin FROM users WHERE email = %s', (email,))
    return cur.fetchone()


def admin_count(cur):
    cur.execute('SELECT COUNT(*) FROM users WHERE is_admin')
    return cur.fetchone()[0]


def promote(conn, email, password):
    with conn.cursor() as cur:
        row = find_user(cur, email)
        if row is None:
            if not password:
                password = getpass.getpass(f'Password for the new admin {email}: ')
            if len(password) < 8:
                fail('Please use a password of at least 8 characters.')
            cur.execute(
                'INSERT INTO users (email, full_name, password_hash, is_admin) VALUES (%s, %s, %s, TRUE)',
                (email, 'Admin', hash_password(password)),
            )
            print(f'Created admin account: {email}')
        elif password:
            if len(password) < 8:
                fail('Please use a password of at least 8 characters.')
            cur.execute('UPDATE users SET is_admin = TRUE, password_hash = %s WHERE id = %s', (hash_password(password), row[0]))
            print(f'{email} is now an admin (password updated).')
        else:
            cur.execute('UPDATE users SET is_admin = TRUE WHERE id = %s', (row[0],))
            print(f'{email} is now an admin.')


def revoke(conn, email):
    with conn.cursor() as cur:
        row = find_user(cur, email)
        if row is None:
            fail(f'No account found for {email}.')
        if row[1] and admin_count(cur) <= 1:
            fail(f'{email} is the only admin. Create another admin first, then revoke this one.')
        cur.execute('UPDATE users SET is_admin = FALSE WHERE id = %s', (row[0],))
        print(f'{email} is no longer an admin (the account still exists as a normal user).')


def delete(conn, email, assume_yes):
    with conn.cursor() as cur:
        row = find_user(cur, email)
        if row is None:
            fail(f'No account found for {email}.')
        if row[1] and admin_count(cur) <= 1:
            fail(f'{email} is the only admin and cannot be deleted.')
        if not assume_yes:
            typed = input(f'This permanently deletes {email} and all of their job history. Type the email to confirm: ').strip()
            if typed != email:
                fail('Cancelled. Nothing was deleted.')
        cur.execute('DELETE FROM scrape_history WHERE user_id = %s', (row[0],))
        cur.execute('DELETE FROM users WHERE id = %s', (row[0],))
        print(f'Deleted {email} and their job history. (Their past activity stays in the admin log, without a user attached.)')


def main():
    parser = argparse.ArgumentParser(description='Manage admin accounts.', add_help=True)
    parser.add_argument('email', nargs='?', help='Account to create or promote to admin')
    parser.add_argument('password', nargs='?', help='Optional password (if omitted you are asked for it)')
    parser.add_argument('--password', dest='password_opt', help='Password to set (alternative to the positional one)')
    parser.add_argument('--revoke', metavar='EMAIL', help='Remove admin access from this account')
    parser.add_argument('--delete', metavar='EMAIL', help='Permanently delete this account and its history')
    parser.add_argument('--yes', action='store_true', help='Skip the confirmation prompt for --delete')
    args = parser.parse_args()

    password = args.password_opt or args.password
    if not (args.email or args.revoke or args.delete):
        print(__doc__)
        sys.exit(1)
    if args.delete and (args.email or args.revoke):
        fail('Use --delete on its own.')

    # Say clearly WHICH database we are about to change (host and name only, never the password).
    if Config.PG_DSN:
        parsed = urlparse(Config.PG_DSN)
        target = f"{parsed.hostname} / {parsed.path.lstrip('/')}  (PG_DSN is set: this is your live/remote database)"
    else:
        target = f"{Config.PG_HOST} / {Config.PG_DB}  (PG_DSN is NOT set: this is your LOCAL database)"
    print(f'Target database: {target}')

    conn = get_db()
    if conn is None:
        fail('Could not connect to the database. Check your .env / PG_DSN.')

    if args.delete:
        delete(conn, args.delete.strip(), args.yes)
        return
    if args.email:
        promote(conn, args.email.strip(), password)   # create the new admin first...
    if args.revoke:
        revoke(conn, args.revoke.strip())              # ...then remove the old one


if __name__ == '__main__':
    main()
