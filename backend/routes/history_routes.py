"""
history_routes.py — Routes for reading, deleting, and previewing scrape history.
Uses history_repo which reads from MongoDB (or falls back to history.json).
"""

import os
import json
import zipfile
from flask import Blueprint, jsonify, request
from db.history_repo import load_history, find_by_job_id, delete_by_job_id
from services.job_manager import jobs
from middleware import token_required

history_bp = Blueprint('history', __name__)


@history_bp.route('/api/history', methods=['GET'])
@token_required
def get_history(current_user):
    history = load_history(current_user['id'])
    for entry in history:
        # The list never needs the (large) page text; it is loaded on demand by the preview endpoint.
        entry.pop('preview_data', None)
        entry['zip_available'] = os.path.exists(entry.get('zip_path') or '')
    return jsonify(history)


@history_bp.route('/api/history/<job_id>', methods=['DELETE'])
@token_required
def delete_history_entry(current_user, job_id):
    deleted = delete_by_job_id(job_id, current_user['id'])
    if not deleted:
        return jsonify({'error': 'Entry not found'}), 404
    return jsonify({'message': 'Deleted successfully'}), 200


@history_bp.route('/api/history/<job_id>/preview', methods=['GET'])
@token_required
def get_history_preview(current_user, job_id):
    entry = find_by_job_id(job_id, current_user['id'])
    if not entry:
        return jsonify({'error': 'Job not found'}), 404

    # If the database has preview data, return it directly!
    if 'preview_data' in entry and entry['preview_data']:
        return jsonify(entry['preview_data'])

    # No stored text (very old jobs): rebuild the full page text from the ZIP if it still exists.
    zip_path = entry.get('zip_path')
    if not zip_path or not os.path.exists(zip_path):
        return jsonify({'error': 'ZIP file not found.'}), 404

    preview_data = {}
    try:
        with zipfile.ZipFile(zip_path, 'r') as z:
            names = z.namelist()
            if 'urls.txt' in names:
                content = z.read('urls.txt').decode('utf-8')
                preview_data['urls.txt'] = {'json': content, 'md': content, 'html': content}
            elif entry.get('urls'):
                content = '\n'.join(entry['urls'])
                preview_data['urls.txt'] = {'json': content, 'md': content, 'html': content}

            for n in names:
                if n.startswith('pages/') and n.endswith('/content.md'):
                    rel = n[len('pages/'):-len('/content.md')]
                    preview_data[rel] = {'md': z.read(n).decode('utf-8')[:200_000]}
        return jsonify(preview_data)
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# Developer formats are not stored in the database. They are read from the ZIP only when asked for.
_PAGE_FILES = {'json': 'structure.json', 'html': 'content.html', 'md': 'content.md'}
_MAX_FILE_BYTES = 3 * 1024 * 1024


@history_bp.route('/api/history/<job_id>/file', methods=['GET'])
@token_required
def get_page_file(current_user, job_id):
    fmt = request.args.get('format', '')
    page = request.args.get('path', '')
    if fmt not in _PAGE_FILES or not page or '..' in page.split('/') or page.startswith('/'):
        return jsonify({'error': 'Invalid request'}), 400

    zip_path = None
    if job_id in jobs:
        if jobs[job_id].get('user_id') != current_user['id']:
            return jsonify({'error': 'Job not found'}), 404
        zip_path = jobs[job_id].get('zip_path')
    else:
        entry = find_by_job_id(job_id, current_user['id'])
        if not entry:
            return jsonify({'error': 'Job not found'}), 404
        zip_path = entry.get('zip_path')

    if not zip_path or not os.path.exists(zip_path):
        return jsonify({'error': 'The ZIP for this job has expired.', 'code': 'zip_expired'}), 410

    member = f'pages/{page}/{_PAGE_FILES[fmt]}'
    try:
        with zipfile.ZipFile(zip_path, 'r') as z:
            info = next((i for i in z.infolist() if i.filename == member), None)  # exact match only
            if info is None:
                return jsonify({'error': 'File not found in ZIP'}), 404
            if info.file_size > _MAX_FILE_BYTES:
                return jsonify({'error': 'File is too large to preview. Download the ZIP instead.', 'code': 'too_large'}), 413
            data = z.read(info).decode('utf-8', errors='replace')
        return jsonify({'format': fmt, 'path': page, 'content': data})
    except zipfile.BadZipFile:
        return jsonify({'error': 'The ZIP for this job has expired.', 'code': 'zip_expired'}), 410
    except Exception as e:
        return jsonify({'error': str(e)}), 500
