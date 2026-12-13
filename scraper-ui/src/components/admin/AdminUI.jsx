import { Search, AlertCircle, RefreshCw, ChevronLeft, ChevronRight, Inbox } from 'lucide-react';
import { TONES, EVENT_META, STATUS_META, UNKNOWN_META, fmtDay, fmtNumber, fmtDateTime, timeAgo } from './adminUtils';

export function Badge({ meta, className = '' }) {
  const m = meta || UNKNOWN_META;
  const Icon = m.icon;
  return (
    <span className={`badge ${TONES[m.tone] || TONES.zinc} ${className}`}>
      <Icon className="w-3 h-3" aria-hidden="true" /> {m.label}
    </span>
  );
}
export const EventBadge = ({ event }) => <Badge meta={EVENT_META[event]} />;
export const StatusBadge = ({ status }) => <Badge meta={STATUS_META[status]} />;

export function Avatar({ name = '?', size = 'md', admin = false }) {
  const dims = size === 'lg' ? 'w-12 h-12 text-base' : size === 'sm' ? 'w-7 h-7 text-xs' : 'w-9 h-9 text-sm';
  return (
    <div className={`${dims} rounded-full bg-gradient-to-br ${admin ? 'from-amber-500 to-orange-600' : 'from-indigo-500 to-violet-600'} text-white font-semibold flex items-center justify-center shrink-0`} aria-hidden="true">
      {(name || '?').trim().charAt(0).toUpperCase()}
    </div>
  );
}

export function StatCard({ icon: Icon, label, value, hint, hintTone, loading }) {
  return (
    <div className="card p-4 min-w-0">
      <div className="flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-md bg-indigo-50 dark:bg-indigo-500/10 ring-1 ring-inset ring-indigo-100 dark:ring-indigo-500/20 flex items-center justify-center shrink-0">
          <Icon className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
        </div>
        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 truncate">{label}</p>
      </div>
      {loading ? (
        <div className="mt-3 h-8 w-16 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
      ) : (
        <p className="mt-3 text-[1.75rem] leading-none font-semibold tracking-tight text-zinc-900 dark:text-white tabular-nums">{value}</p>
      )}
      <p className={`mt-1.5 text-xs min-h-[1rem] ${hintTone === 'bad' ? 'text-red-600 dark:text-red-400' : hintTone === 'good' ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-500 dark:text-zinc-400'}`}>{loading ? '' : hint}</p>
    </div>
  );
}

/** Simple bar chart for a series of { day, count }. */
export function BarChart({ series = [], label }) {
  const max = Math.max(1, ...series.map(p => Number(p.count) || 0));
  const total = series.reduce((sum, p) => sum + (Number(p.count) || 0), 0);
  return (
    <div className="card p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">{label}</h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400"><span className="font-semibold text-zinc-900 dark:text-white tabular-nums">{fmtNumber(total)}</span> in 14 days</p>
      </div>
      <div className="mt-4 flex items-end gap-1.5 h-28" role="img" aria-label={`${label}: ${total} in the last 14 days`}>
        {series.map(p => {
          const n = Number(p.count) || 0;
          return (
            <div key={p.day} className="group relative flex-1 h-full flex items-end" title={`${fmtDay(p.day)}: ${n}`}>
              <div
                className={`w-full rounded-t ${n ? 'bg-indigo-500 group-hover:bg-indigo-400' : 'bg-zinc-200 dark:bg-zinc-800'} transition-colors`}
                style={{ height: n ? `${Math.max(8, (n / max) * 100)}%` : '3px' }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-zinc-400 dark:text-zinc-500">
        <span>{fmtDay(series[0]?.day)}</span>
        <span>{fmtDay(series[series.length - 1]?.day)}</span>
      </div>
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder }) {
  return (
    <div className="relative w-full sm:max-w-xs">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="field-input !py-2 pl-9"
      />
    </div>
  );
}

export function FilterPills({ options, value, onChange, label }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button
          key={key}
          onClick={() => onChange(key)}
          aria-pressed={value === key}
          className={`h-8 px-3 rounded-full text-xs font-medium border transition-colors cursor-pointer ${value === key
            ? 'bg-indigo-600 border-indigo-600 text-white'
            : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700'}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function Pager({ page, limit, total, onPage }) {
  if (!total) return null;
  const from = (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);
  const last = Math.max(1, Math.ceil(total / limit));
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400">
      <span className="tabular-nums">{fmtNumber(from)}–{fmtNumber(to)} of {fmtNumber(total)}</span>
      <div className="flex items-center gap-1.5">
        <button className="btn btn-secondary btn-sm !px-2" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft className="w-4 h-4" /></button>
        <span className="px-1 tabular-nums">Page {page} / {last}</span>
        <button className="btn btn-secondary btn-sm !px-2" disabled={page >= last} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight className="w-4 h-4" /></button>
      </div>
    </div>
  );
}

export function SkeletonRows({ rows = 6 }) {
  return (
    <div className="divide-y divide-zinc-200 dark:divide-zinc-800" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="px-4 py-3.5 flex items-center gap-4 animate-pulse">
          <div className="w-9 h-9 rounded-full bg-zinc-200 dark:bg-zinc-800 shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-1/3 rounded bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-3 w-1/2 rounded bg-zinc-100 dark:bg-zinc-800/60" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ErrorBox({ message, onRetry }) {
  return (
    <div role="alert" className="m-4 flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
      <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span className="flex-1">{message}</span>
      {onRetry && <button onClick={onRetry} className="btn btn-secondary btn-sm"><RefreshCw className="w-3.5 h-3.5" /> Retry</button>}
    </div>
  );
}

export function EmptyState({ title, text }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6">
      <div className="w-12 h-12 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center mb-3">
        <Inbox className="w-5 h-5 text-zinc-400" aria-hidden="true" />
      </div>
      <p className="text-sm font-semibold text-zinc-900 dark:text-white">{title}</p>
      {text && <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{text}</p>}
    </div>
  );
}

export function Time({ iso }) {
  return <time dateTime={iso} title={fmtDateTime(iso)} className="whitespace-nowrap">{timeAgo(iso)}</time>;
}
