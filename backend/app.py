"""
app.py — Flask application entry point.

Responsibilities:
  - Create the Flask app
  - Register blueprints (route modules)
  - Start the server

All business logic lives in routes/, services/, and db/.
"""

import sys
import os

# Make sure the backend directory is on the Python path so sub-packages resolve.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from flask import Flask
from flask_cors import CORS

from routes.scrape_routes import scrape_bp
from routes.history_routes import history_bp
from routes.download_routes import download_bp


def _check_secret_key():
    """The JWT secret protects every login (including the admin panel), so it must be strong."""
    from config import Config
    weak = (
        Config.SECRET_KEY in ('dev-secret-key', 'change-this-to-a-random-secret-key-in-production')
        or len(Config.SECRET_KEY) < 32
    )
    if not weak:
        return
    message = ('SECRET_KEY is missing or too weak. Set SECRET_KEY to a long random value (32+ characters). '
               'Anyone who knows it could forge login tokens.')
    if os.getenv('RENDER'):
        # Render sets RENDER=true. Refuse to run an insecure live deployment.
        raise RuntimeError(message)
    print(f'[Security] WARNING: {message}')


def create_app():
    _check_secret_key()
    app = Flask(__name__)

    # Which websites may call this API. Set FRONTEND_ORIGINS on Render to your frontend address(es),
    # comma-separated, e.g. https://scrapelens.vercel.app,https://app.yourdomain.com
    # When it is not set (local development) every origin is allowed, as before.
    origins = [o.strip().rstrip('/') for o in os.getenv('FRONTEND_ORIGINS', '').split(',') if o.strip()]
    CORS(app, resources={r"/api/*": {"origins": origins}}) if origins else CORS(app)

    # Register all route blueprints
    app.register_blueprint(scrape_bp)
    app.register_blueprint(history_bp)
    app.register_blueprint(download_bp)
    
    from routes.auth_routes import auth_bp
    app.register_blueprint(auth_bp)

    from routes.admin_routes import admin_bp
    app.register_blueprint(admin_bp)

    @app.route('/api/health')
    def health():
        # Used by Render's health check and by uptime monitors. Does not touch the database.
        return {'status': 'ok', 'service': 'scrapelens-api'}

    from db import get_db
    get_db()

    return app


app = create_app()

if __name__ == '__main__':
    print('Starting ScrapeLens Backend...')
    print('PostgreSQL integration active — history is now persistent.')
    app.run(port=5000, debug=True)
