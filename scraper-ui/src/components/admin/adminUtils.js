import {
  UserPlus, LogIn, ShieldAlert, Play, Network, CheckCircle2, XCircle, StopCircle, Hourglass, CircleDashed,
} from 'lucide-react';

/** Colour tones for badges (static strings so Tailwind can see them). */
export const TONES = {
  indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/30',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30',
  red: 'bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/30',
  amber: 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30',
  sky: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/30',
  violet: 'bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-500/30',
  zinc: 'bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-zinc-500/10 dark:text-zinc-300 dark:ring-zinc-500/30',
};

export const EVENT_META = {
  register: { label: 'Signed up', tone: 'indigo', icon: UserPlus },
  login: { label: 'Signed in', tone: 'emerald', icon: LogIn },
  login_failed: { label: 'Failed sign-in', tone: 'red', icon: ShieldAlert },
  job_started: { label: 'Job started', tone: 'sky', icon: Play },
  discovery_completed: { label: 'URLs discovered', tone: 'violet', icon: Network },
  job_continued: { label: 'Scrape started', tone: 'sky', icon: Play },
  job_completed: { label: 'Job completed', tone: 'emerald', icon: CheckCircle2 },
  job_failed: { label: 'Job failed', tone: 'red', icon: XCircle },
  job_stopped: { label: 'Job stopped', tone: 'amber', icon: StopCircle },
};

export const STATUS_META = {
  completed: { label: 'Completed', tone: 'emerald', icon: CheckCircle2 },
  failed: { label: 'Failed', tone: 'red', icon: XCircle },
  running: { label: 'Running', tone: 'indigo', icon: Play },
  discovered: { label: 'URLs found', tone: 'violet', icon: Network },
  stopped: { label: 'Stopped', tone: 'amber', icon: StopCircle },
  interrupted: { label: 'Interrupted', tone: 'zinc', icon: Hourglass },
};

export const UNKNOWN_META = { label: 'Other', tone: 'zinc', icon: CircleDashed };

export function fmtNumber(n) {
  return Number(n || 0).toLocaleString();
}

export function fmtDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function fmtDay(iso) {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function timeAgo(iso) {
  if (!iso) return 'Never';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '—';
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (s < 45) return 'Just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.round(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString(undefined, { dateStyle: 'medium' });
}

export function fmtDuration(seconds) {
  if (seconds === null || seconds === undefined) return '—';
  const s = Number(seconds);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}m ${s % 60}s` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

/** "Chrome · Windows" from a User-Agent string. */
export function parseAgent(ua = '') {
  if (!ua) return '';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : /python|requests|curl/i.test(ua) ? 'Script' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad|iOS/.test(ua) ? 'iOS'
    : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${browser} · ${os}` : browser;
}

/** One-line description of what an event was about. */
export function eventDetail(e, includeIp = true) {
  const d = e.details || {};
  const site = e.domain || e.target || '';
  switch (e.event) {
    case 'job_completed':
      return [site, `${fmtNumber(d.pages)} pages`, d.images ? `${fmtNumber(d.images)} images` : null, d.duration_s !== undefined ? fmtDuration(d.duration_s) : null]
        .filter(Boolean).join(' · ');
    case 'discovery_completed':
      return [site, `${fmtNumber(d.total_discovered)} URLs found`].filter(Boolean).join(' · ');
    case 'job_failed':
      return [site, d.error].filter(Boolean).join(' · ');
    case 'job_started':
    case 'job_continued':
    case 'job_stopped':
      return [site, d.mode === 'targeted' ? 'Targeted URLs' : d.mode === 'full' ? 'Full crawl' : null].filter(Boolean).join(' · ');
    case 'login_failed':
      return e.email ? `Tried: ${e.email}` : '';
    default:
      return includeIp ? (e.ip || '') : '';
  }
}

export function userLabel(row) {
  return row.full_name || row.email || 'Unknown user';
}

export const th = 'px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 whitespace-nowrap';
export const td = 'px-4 py-3 align-middle';

export const plural = (n, word) => `${fmtNumber(n)} ${Number(n) === 1 ? word : `${word}s`}`;
