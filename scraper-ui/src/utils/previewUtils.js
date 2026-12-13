/**
 * Helpers that turn the scraper's stored preview text into a reader-friendly structure.
 * Pure functions only: no React, no DOM.
 */

export const TRUNCATION_MARK = '\n\n... (truncated for preview)';

/** Split a stored preview string into its body and whether it was cut short. */
export function splitPreview(text = '') {
  const idx = text.indexOf(TRUNCATION_MARK);
  if (idx < 0) return { body: text, truncated: false };
  const body = text.slice(0, idx);
  // Older saved previews always carried the marker, so only call it truncated if the preview is full length.
  return { body, truncated: body.split('\n').length >= 40 };
}

/** Older saved JSON previews contain \uXXXX escapes for non-English text; show the real characters. */
export function unescapeUnicode(text = '') {
  return text.replace(/\\u([0-9a-fA-F]{4})/g, (m, hex) => {
    const code = parseInt(hex, 16);
    return code >= 0x80 ? String.fromCharCode(code) : m;
  });
}

const META_RE = /^# (URL|Title|Meta Description|Keywords): ?(.*)$/;
const HEADING_RE = /^(#{1,6})\s+(.*\S)\s*$/;
const IMAGE_RE = /^!\[([^\]]*)\]\(([^)]*)\)\s*$/;
const LINK_LINE_RE = /^\[([^\]]+)\]\(([^)]*)\)\s*$/;
const TABLE_RE = /^\|(.*)\|\s*$/;

/** Turn the Markdown into simple blocks. */
export function parseReadable(markdown = '') {
  const meta = {};
  const blocks = [];
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  let i = 0;

  // Metadata header written by the scraper: "# URL: ...", "# Title: ..." etc.
  while (i < lines.length) {
    const m = lines[i].match(META_RE);
    if (m) { meta[m[1]] = m[2].trim(); i++; continue; }
    if (lines[i].trim() === '' && Object.keys(meta).length && i < 8) { i++; continue; }
    break;
  }

  let list = null;
  let listRaw = null;
  let table = null;
  let tableRaw = null;
  const flush = () => {
    if (list) { blocks.push({ type: 'list', items: list, raws: listRaw }); list = null; listRaw = null; }
    if (table) { blocks.push({ type: 'table', rows: table, raws: tableRaw }); table = null; tableRaw = null; }
  };

  for (; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trim();
    if (!line) { flush(); continue; }
    if (line === '[Inline SVG Icon]') continue;

    const li = line.match(/^[-*]\s+(.*)$/);
    if (li) {
      if (table) flush();
      (list = list || []).push(li[1]);
      (listRaw = listRaw || []).push(line);
      continue;
    }
    const tr = line.match(TABLE_RE);
    if (tr) {
      if (list) flush();
      (table = table || []).push(tr[1].split('|').map(c => c.trim()));
      (tableRaw = tableRaw || []).push(line);
      continue;
    }
    flush();

    const h = line.match(HEADING_RE);
    if (h) { blocks.push({ type: 'heading', level: h[1].length, text: h[2], raw: line }); continue; }
    const img = line.match(IMAGE_RE);
    if (img) { blocks.push({ type: 'image', alt: img[1] && img[1] !== '(Image)' ? img[1] : '', src: img[2], raw: line }); continue; }
    const lk = line.match(LINK_LINE_RE);
    if (lk) { blocks.push({ type: 'link', text: lk[1], href: lk[2], raw: line }); continue; }
    blocks.push({ type: 'paragraph', text: line, raw: line });
  }
  flush();
  return { meta, blocks };
}

/** Plain text version of a parsed page (used by the Copy button). */
export function readableToPlainText({ meta, blocks }) {
  const out = [];
  if (meta.Title) out.push(meta.Title);
  if (meta.URL) out.push(meta.URL);
  if (meta['Meta Description']) out.push(meta['Meta Description']);
  for (const b of blocks) {
    if (b.type === 'heading') out.push(b.text);
    else if (b.type === 'paragraph') out.push(b.text);
    else if (b.type === 'link') out.push(b.text);
    else if (b.type === 'list') out.push(b.items.map(t => `• ${t}`).join('\n'));
    else if (b.type === 'table') out.push(b.rows.map(r => r.join('\t')).join('\n'));
    else if (b.type === 'image' && b.alt) out.push(`[Image: ${b.alt}]`);
  }
  return out.join('\n\n');
}

export function safeHref(href, base) {
  try {
    const u = new URL(href, base || undefined);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}

// ── Page-level helpers: hide repeated site chrome and name pages sensibly ───

const SPECIAL_KEYS = ['urls.txt', 'working_urls', 'failed_urls'];
export const isPageKey = (key) => !SPECIAL_KEYS.includes(key);

const META_LINE_RE = /^# (URL|Title|Meta Description|Keywords):/;

function isNoiseLine(line) {
  return line === '[Inline SVG Icon]';
}

/**
 * Lines (menus, footers, cookie banners...) that repeat on most pages of a job.
 * Returned as a Set of trimmed lines. Needs at least 3 pages to be meaningful.
 */
export function computeBoilerplate(previewData) {
  if (!previewData) return new Set();
  const keys = Object.keys(previewData).filter(k => isPageKey(k) && typeof previewData[k]?.md === 'string');
  if (keys.length < 3) return new Set();
  // Older saved previews only kept the first lines of each page (mostly the shared menu): skip.
  if (keys.some(k => splitPreview(previewData[k].md).truncated)) return new Set();

  const counts = new Map();
  for (const k of keys) {
    const seen = new Set();
    for (const raw of previewData[k].md.split('\n')) {
      const line = raw.trim();
      if (!line || META_LINE_RE.test(line) || isNoiseLine(line)) continue;
      seen.add(line);
    }
    for (const line of seen) counts.set(line, (counts.get(line) || 0) + 1);
  }
  const threshold = Math.max(3, Math.ceil(keys.length * 0.6));
  const boiler = new Set();
  for (const [line, n] of counts) if (n >= threshold) boiler.add(line);
  return boiler;
}

/** Remove the repeated lines from a page's markdown. Returns the cleaned text and how many lines were hidden. */
export function stripBoilerplate(md = '', boiler) {
  if (!boiler || boiler.size === 0) return { text: md, hidden: 0 };
  let hidden = 0;
  const out = [];
  for (const raw of md.split('\n')) {
    const line = raw.trim();
    if (line && !META_LINE_RE.test(line) && boiler.has(line)) { hidden++; continue; }
    out.push(raw);
  }
  return { text: out.join('\n').replace(/\n{3,}/g, '\n\n'), hidden };
}

function metaValue(md, name) {
  const m = md.match(new RegExp('^# ' + name + ': ?(.*)$', 'm'));
  return m ? m[1].trim() : '';
}

/** "/category/Laptops" for a page, from its URL (falls back to the stored path). */
export function urlPathOf(md = '', key = '') {
  const url = metaValue(md, 'URL');
  if (url) {
    try {
      const u = new URL(url);
      return (u.pathname || '/') + (u.search || '');
    } catch { /* fall through */ }
  }
  return '/' + key.split('/').slice(-1)[0];
}

function cleanInline(text) {
  return text.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^[-*]\s+/, '').trim();
}

/** A readable name for a page: its first heading, else its first line of text, else its URL path. */
export function pageLabel(md = '', boiler, key = '') {
  const { text } = stripBoilerplate(md, boiler);
  const lines = text.split('\n').map(l => l.trim()).filter(l => l && !META_LINE_RE.test(l) && !isNoiseLine(l));

  for (const line of lines) {
    const h = line.match(/^#{1,6}\s+(.*\S)/);
    if (h) return h[1].slice(0, 70);
  }
  for (const line of lines) {
    if (/^!\[/.test(line) || /^\|/.test(line)) continue;
    const t = cleanInline(line);
    if (/[\p{L}\p{N}]/u.test(t)) return t.slice(0, 70);
  }
  const path = urlPathOf(md, key);
  if (path === '/') return 'Home';
  const last = decodeURIComponent(path.split('?')[0].split('/').filter(Boolean).pop() || '');
  return last || path;
}
