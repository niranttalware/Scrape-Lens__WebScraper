import { useEffect, useState } from 'react';
import {
  ShieldCheck, RefreshCw, Users, Activity, Layers, Globe, LogIn, FileText, X, Mail, Calendar,
  Clock, Monitor,
} from 'lucide-react';
import { getAdminOverview, getAdminUsers, getAdminUser, getAdminActivity, getAdminJobs, getAdminWebsites } from '../../api/client';
import {
  EventBadge, StatusBadge, Badge, Avatar, StatCard, BarChart, SearchBox, FilterPills,
  Pager, SkeletonRows, ErrorBox, EmptyState, Time,
} from './AdminUI';
import { useResource, useDebounced } from './adminHooks';
import { fmtNumber, fmtDateTime, fmtDuration, eventDetail, parseAgent, userLabel, plural, th, td } from './adminUtils';

import { ADMIN_TABS } from './adminTabs';
import { BRAND } from '../../brand';

const ADMIN_BADGE = { label: 'Admin', tone: 'amber', icon: ShieldCheck };

/** Shows a user's name (clickable when we know who they are). */
function UserCell({ row, onOpenUser }) {
  const name = userLabel(row);
  const inner = (
    <>
      <Avatar name={name} size="sm" admin={row.is_admin} />
      <span className="min-w-0 text-left">
        <span className="block text-sm font-medium text-zinc-900 dark:text-white truncate">{name}</span>
        {row.email && row.full_name && <span className="block text-xs text-zinc-500 dark:text-zinc-400 truncate">{row.email}</span>}
      </span>
    </>
  );
  return row.user_id || row.id ? (
    <button onClick={() => onOpenUser(row.user_id || row.id)} className="flex items-center gap-2.5 min-w-0 max-w-[210px] cursor-pointer hover:opacity-80 transition-opacity">{inner}</button>
  ) : (
    <div className="flex items-center gap-2.5 min-w-0 max-w-[210px]">{inner}</div>
  );
}

function TableCard({ children }) {
  return <div className="card overflow-hidden">{children}</div>;
}

function Table({ head, children, minWidth = 760 }) {
  return (
    <div className="overflow-x-auto scroll-thin">
      <table className="w-full text-sm" style={{ minWidth }}>
        <thead className="bg-zinc-50 dark:bg-zinc-900/60">
          <tr>{head.map(h => <th key={h} className={th}>{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">{children}</tbody>
      </table>
    </div>
  );
}

const rowCls = 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors';

// ── Overview ────────────────────────────────────────────────────────────────

function OverviewTab({ refreshKey, onOpenUser, onGoTab }) {
  const { data, loading, error, reload } = useResource(getAdminOverview, `overview-${refreshKey}`);
  const d = data || {};
  const topMax = Math.max(1, ...(d.top_sites || []).map(s => Number(s.jobs)));

  if (error) return <TableCard><ErrorBox message={error} onRetry={reload} /></TableCard>;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
        <StatCard loading={loading} icon={Users} label="Users" value={fmtNumber(d.users_total)}
          hint={`${fmtNumber(d.users_new_7d)} new this week`} hintTone={d.users_new_7d ? 'good' : undefined} />
        <StatCard loading={loading} icon={Activity} label="Active (24h)" value={fmtNumber(d.active_24h)}
          hint={`${fmtNumber(d.active_7d)} in 7 days`} />
        <StatCard loading={loading} icon={LogIn} label="Sign-ins (24h)" value={fmtNumber(d.logins_24h)}
          hint={`${fmtNumber(d.failed_logins_24h)} failed`} hintTone={d.failed_logins_24h ? 'bad' : undefined} />
        <StatCard loading={loading} icon={Layers} label="Scrape jobs" value={fmtNumber(d.jobs_total)}
          hint={`${fmtNumber(d.jobs_completed)} done · ${fmtNumber(d.jobs_failed)} failed`} hintTone={d.jobs_failed ? 'bad' : undefined} />
        <StatCard loading={loading} icon={FileText} label="Pages scraped" value={fmtNumber(d.pages_scraped)} hint="All time" />
        <StatCard loading={loading} icon={Globe} label="Websites" value={fmtNumber(d.websites_total)} hint="Different sites scraped" />
      </div>

      <div className="grid lg:grid-cols-2 gap-4 sm:gap-5">
        <BarChart label="New users" series={d.signups_series || []} />
        <BarChart label="Scrape jobs" series={d.jobs_series || []} />
      </div>

      <div className="grid lg:grid-cols-5 gap-4 sm:gap-5">
        <div className="card lg:col-span-2 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">Top websites <span className="font-normal text-zinc-500">· 30 days</span></h3>
            <button onClick={() => onGoTab('websites')} className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer">View all</button>
          </div>
          {loading ? <SkeletonRows rows={4} /> : !(d.top_sites || []).length ? (
            <EmptyState title="No scraping yet" text="Websites will appear here once users run jobs." />
          ) : (
            <ul className="p-5 space-y-4">
              {d.top_sites.map(s => (
                <li key={s.domain}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-medium text-zinc-900 dark:text-white truncate">{s.domain}</span>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap tabular-nums">{plural(s.jobs, 'job')} · {plural(s.users, 'user')}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                    <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" style={{ width: `${(Number(s.jobs) / topMax) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card lg:col-span-3 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">Recent activity</h3>
            <button onClick={() => onGoTab('activity')} className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer">View all</button>
          </div>
          {loading ? <SkeletonRows rows={5} /> : !(d.recent || []).length ? (
            <EmptyState title="No activity yet" />
          ) : (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {d.recent.map(e => (
                <li key={e.id} className="px-5 py-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <EventBadge event={e.event} />
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="text-sm text-zinc-900 dark:text-white truncate">
                      {e.user_id ? (
                        <button onClick={() => onOpenUser(e.user_id)} className="font-medium hover:underline cursor-pointer">{userLabel(e)}</button>
                      ) : <span className="font-medium">{e.email || 'Unknown'}</span>}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">{eventDetail(e)}</p>
                  </div>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400"><Time iso={e.created_at} /></span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Users ───────────────────────────────────────────────────────────────────

function UsersTab({ refreshKey, onOpenUser }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const { data, loading, error, reload } = useResource(() => getAdminUsers({ search: q, page, limit: 25 }), `users-${refreshKey}-${q}-${page}`);
  const items = data?.items || [];

  return (
    <div className="space-y-4">
      <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search name or email" />
      <TableCard>
        {error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? <SkeletonRows /> : !items.length ? (
          <EmptyState title="No users found" text={q ? 'Try a different search.' : 'Users will appear here once they sign up.'} />
        ) : (
          <>
            <div className="hidden md:block">
              <Table head={['User', 'Registered', 'Last sign-in', 'Sign-ins', 'Jobs', 'Last active']}>
                {items.map(u => (
                  <tr key={u.id} className={`${rowCls} cursor-pointer`} onClick={() => onOpenUser(u.id)}>
                    <td className={td}>
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={userLabel(u)} admin={u.is_admin} />
                        <div className="min-w-0">
                          <p className="font-medium text-zinc-900 dark:text-white truncate flex items-center gap-2">{userLabel(u)} {u.is_admin && <Badge meta={ADMIN_BADGE} />}</p>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className={`${td} whitespace-nowrap text-zinc-600 dark:text-zinc-300`}>{fmtDateTime(u.created_at)}</td>
                    <td className={`${td} text-zinc-600 dark:text-zinc-300`}><Time iso={u.last_login} /></td>
                    <td className={`${td} tabular-nums`}>{fmtNumber(u.logins)}</td>
                    <td className={`${td} tabular-nums font-medium text-zinc-900 dark:text-white`}>{fmtNumber(u.jobs)}</td>
                    <td className={`${td} text-zinc-600 dark:text-zinc-300`}><Time iso={u.last_activity} /></td>
                  </tr>
                ))}
              </Table>
            </div>
            <ul className="md:hidden divide-y divide-zinc-200 dark:divide-zinc-800">
              {items.map(u => (
                <li key={u.id}>
                  <button onClick={() => onOpenUser(u.id)} className="w-full text-left px-4 py-3.5 flex items-center gap-3 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                    <Avatar name={userLabel(u)} admin={u.is_admin} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-zinc-900 dark:text-white truncate">{userLabel(u)}</p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">{u.email}</p>
                      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{plural(u.jobs, 'job')} · {plural(u.logins, 'sign-in')} · active <Time iso={u.last_activity} /></p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
            <Pager page={page} limit={data.limit} total={data.total} onPage={setPage} />
          </>
        )}
      </TableCard>
    </div>
  );
}

// ── Activity ────────────────────────────────────────────────────────────────

function ActivityTab({ refreshKey, onOpenUser }) {
  const [group, setGroup] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const { data, loading, error, reload } = useResource(() => getAdminActivity({ group, search: q, page, limit: 50 }), `activity-${refreshKey}-${group}-${q}-${page}`);
  const items = data?.items || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
        <FilterPills label="Activity type" value={group} onChange={(v) => { setGroup(v); setPage(1); }}
          options={[['all', 'All'], ['auth', 'Sign-ups & sign-ins'], ['jobs', 'Scraping'], ['problems', 'Problems']]} />
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search user or website" />
      </div>
      <TableCard>
        {error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? <SkeletonRows rows={8} /> : !items.length ? (
          <EmptyState title="No activity found" text="Try another filter or search." />
        ) : (
          <>
            <div className="hidden md:block">
              <Table head={['When', 'Event', 'User', 'Details', 'Source']} minWidth={900}>
                {items.map(e => (
                  <tr key={e.id} className={rowCls}>
                    <td className={`${td} text-zinc-600 dark:text-zinc-300`}><Time iso={e.created_at} /></td>
                    <td className={td}><EventBadge event={e.event} /></td>
                    <td className={td}><UserCell row={e} onOpenUser={onOpenUser} /></td>
                    <td className={`${td} text-zinc-600 dark:text-zinc-300 max-w-[320px]`}><span className="block truncate" title={eventDetail(e, false)}>{eventDetail(e, false) || '—'}</span></td>
                    <td className={`${td} text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap`}>
                      {e.ip ? <span className="font-mono">{e.ip}</span> : '—'}
                      {e.user_agent && <span className="block">{parseAgent(e.user_agent)}</span>}
                    </td>
                  </tr>
                ))}
              </Table>
            </div>
            <ul className="md:hidden divide-y divide-zinc-200 dark:divide-zinc-800">
              {items.map(e => (
                <li key={e.id} className="px-4 py-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2"><EventBadge event={e.event} /><span className="text-xs text-zinc-500"><Time iso={e.created_at} /></span></div>
                  <p className="text-sm font-medium text-zinc-900 dark:text-white truncate">{userLabel(e)}</p>
                  {eventDetail(e) && <p className="text-xs text-zinc-500 dark:text-zinc-400 break-words">{eventDetail(e)}</p>}
                </li>
              ))}
            </ul>
            <Pager page={page} limit={data.limit} total={data.total} onPage={setPage} />
          </>
        )}
      </TableCard>
    </div>
  );
}

// ── Jobs ────────────────────────────────────────────────────────────────────

function JobsTab({ refreshKey, onOpenUser }) {
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const { data, loading, error, reload } = useResource(() => getAdminJobs({ status, search: q, page, limit: 25 }), `jobs-${refreshKey}-${status}-${q}-${page}`);
  const items = data?.items || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center gap-3 lg:justify-between">
        <FilterPills label="Job status" value={status} onChange={(v) => { setStatus(v); setPage(1); }}
          options={[['all', 'All'], ['completed', 'Completed'], ['failed', 'Failed'], ['running', 'Running'], ['discovered', 'URLs found'], ['stopped', 'Stopped']]} />
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search website, user or name" />
      </div>
      <TableCard>
        {error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? <SkeletonRows rows={8} /> : !items.length ? (
          <EmptyState title="No jobs found" text="Try another filter or search." />
        ) : (
          <>
            <div className="hidden md:block">
              <Table head={['Started', 'User', 'Website', 'Status', 'Pages', 'Images', 'Duration']} minWidth={860}>
                {items.map(j => (
                  <tr key={j.job_id} className={rowCls}>
                    <td className={`${td} text-zinc-600 dark:text-zinc-300`}><Time iso={j.started_at} /></td>
                    <td className={td}><UserCell row={j} onOpenUser={onOpenUser} /></td>
                    <td className={`${td} max-w-[230px]`}>
                      <p className="font-medium text-zinc-900 dark:text-white truncate" title={j.target || ''}>{j.domain || '—'}</p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">{[j.name, j.mode === 'targeted' ? 'Targeted URLs' : j.mode === 'full' ? 'Full crawl' : null].filter(Boolean).join(' · ')}</p>
                    </td>
                    <td className={td}>
                      <StatusBadge status={j.status} />
                      {j.error && <p className="mt-1 text-[11px] text-red-600 dark:text-red-400 max-w-[200px] truncate" title={j.error}>{j.error}</p>}
                    </td>
                    <td className={`${td} tabular-nums`}>{j.pages ?? '—'}</td>
                    <td className={`${td} tabular-nums`}>{j.images ?? '—'}</td>
                    <td className={`${td} tabular-nums text-zinc-600 dark:text-zinc-300 whitespace-nowrap`}>{fmtDuration(j.duration_s)}</td>
                  </tr>
                ))}
              </Table>
            </div>
            <ul className="md:hidden divide-y divide-zinc-200 dark:divide-zinc-800">
              {items.map(j => (
                <li key={j.job_id} className="px-4 py-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2"><StatusBadge status={j.status} /><span className="text-xs text-zinc-500"><Time iso={j.started_at} /></span></div>
                  <p className="text-sm font-medium text-zinc-900 dark:text-white truncate">{j.domain || '—'}</p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">{j.email || 'Unknown user'} · {j.pages ?? 0} pages · {j.images ?? 0} images</p>
                </li>
              ))}
            </ul>
            <Pager page={page} limit={data.limit} total={data.total} onPage={setPage} />
          </>
        )}
      </TableCard>
    </div>
  );
}

// ── Websites ────────────────────────────────────────────────────────────────

function WebsitesTab({ refreshKey }) {
  const [days, setDays] = useState('30');
  const { data, loading, error, reload } = useResource(() => getAdminWebsites({ days }), `sites-${refreshKey}-${days}`);
  const items = data?.items || [];
  const max = Math.max(1, ...items.map(s => Number(s.jobs)));

  return (
    <div className="space-y-4">
      <FilterPills label="Time range" value={days} onChange={setDays} options={[['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['0', 'All time']]} />
      <TableCard>
        {error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? <SkeletonRows rows={6} /> : !items.length ? (
          <EmptyState title="No websites scraped" text="Nothing was scraped in this time range." />
        ) : (
          <Table head={['Website', 'Jobs', 'Users', 'Completed', 'Failed', 'Pages', 'Last scraped']} minWidth={820}>
            {items.map(s => (
              <tr key={s.domain} className={rowCls}>
                <td className={`${td} min-w-[220px]`}>
                  <p className="font-medium text-zinc-900 dark:text-white">{s.domain}</p>
                  <div className="mt-1.5 h-1 w-40 max-w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                    <div className="h-full rounded-full bg-indigo-500" style={{ width: `${(Number(s.jobs) / max) * 100}%` }} />
                  </div>
                </td>
                <td className={`${td} tabular-nums font-medium text-zinc-900 dark:text-white`}>{fmtNumber(s.jobs)}</td>
                <td className={`${td} tabular-nums`}>{fmtNumber(s.users)}</td>
                <td className={`${td} tabular-nums text-emerald-600 dark:text-emerald-400`}>{fmtNumber(s.completed)}</td>
                <td className={`${td} tabular-nums ${Number(s.failed) ? 'text-red-600 dark:text-red-400' : 'text-zinc-400'}`}>{fmtNumber(s.failed)}</td>
                <td className={`${td} tabular-nums`}>{fmtNumber(s.pages)}</td>
                <td className={`${td} text-zinc-600 dark:text-zinc-300`}><Time iso={s.last_at} /></td>
              </tr>
            ))}
          </Table>
        )}
      </TableCard>
    </div>
  );
}

// ── One user ────────────────────────────────────────────────────────────────

function UserDrawer({ userId, onClose }) {
  const { data, loading, error, reload } = useResource(() => getAdminUser(userId), `user-${userId}`);
  const [closing, setClosing] = useState(false);

  const close = () => { setClosing(true); setTimeout(onClose, 220); };
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { setClosing(true); setTimeout(onClose, 220); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const u = data?.user;
  return (
    <>
      <div className={`fixed inset-0 bg-zinc-950/50 backdrop-blur-[2px] z-[200] ${closing ? 'animate-fade-out' : 'animate-fade-in'}`} onClick={close} />
      <aside
        role="dialog" aria-modal="true" aria-label="User details"
        className={`fixed top-0 right-0 h-full w-full max-w-[560px] bg-zinc-50 dark:bg-zinc-950 border-l border-zinc-200 dark:border-zinc-800 z-[210] flex flex-col shadow-2xl ${closing ? 'animate-slide-out-right' : 'animate-slide-in-right'}`}
      >
        <div className="bg-white dark:bg-zinc-900 px-6 py-5 border-b border-zinc-200 dark:border-zinc-800 flex items-start justify-between gap-4 shrink-0">
          {u ? (
            <div className="flex items-center gap-3.5 min-w-0">
              <Avatar name={userLabel(u)} size="lg" admin={u.is_admin} />
              <div className="min-w-0">
                <h2 className="text-lg font-semibold text-zinc-900 dark:text-white truncate flex items-center gap-2">{userLabel(u)} {u.is_admin && <Badge meta={ADMIN_BADGE} />}</h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5 truncate"><Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> {u.email}</p>
              </div>
            </div>
          ) : <h2 className="text-lg font-semibold text-zinc-900 dark:text-white">User details</h2>}
          <button onClick={close} className="btn btn-ghost btn-icon shrink-0" aria-label="Close"><X className="w-5 h-5" /></button>
        </div>

        <div className="flex-1 overflow-y-auto scroll-thin p-5 space-y-5">
          {error ? <ErrorBox message={error} onRetry={reload} /> : loading || !u ? <SkeletonRows rows={5} /> : (
            <>
              <div className="grid grid-cols-2 gap-3">
                {[
                  [Calendar, 'Registered', fmtDateTime(u.created_at)],
                  [Clock, 'Last sign-in', u.last_login ? fmtDateTime(u.last_login) : 'Never'],
                  [LogIn, 'Sign-ins', fmtNumber(u.logins)],
                  [Layers, 'Jobs', fmtNumber(u.jobs)],
                ].map(([Icon, label, value]) => (
                  <div key={label} className="card p-3.5">
                    <p className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400"><Icon className="w-3.5 h-3.5" aria-hidden="true" /> {label}</p>
                    <p className="mt-1 text-sm font-semibold text-zinc-900 dark:text-white">{value}</p>
                  </div>
                ))}
              </div>

              <section className="card overflow-hidden">
                <h3 className="px-5 py-3.5 text-sm font-semibold text-zinc-900 dark:text-white border-b border-zinc-200 dark:border-zinc-800">Websites scraped</h3>
                {!data.sites.length ? <p className="px-5 py-5 text-sm text-zinc-500">Nothing scraped yet.</p> : (
                  <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {data.sites.map(s => (
                      <li key={s.domain} className="px-5 py-2.5 flex items-center justify-between gap-3 text-sm">
                        <span className="font-medium text-zinc-900 dark:text-white truncate">{s.domain}</span>
                        <span className="text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap">{plural(s.jobs, 'job')} · <Time iso={s.last_at} /></span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="card overflow-hidden">
                <h3 className="px-5 py-3.5 text-sm font-semibold text-zinc-900 dark:text-white border-b border-zinc-200 dark:border-zinc-800">Recent jobs</h3>
                {!data.jobs.length ? <p className="px-5 py-5 text-sm text-zinc-500">No jobs yet.</p> : (
                  <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {data.jobs.map(j => (
                      <li key={j.job_id} className="px-5 py-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <StatusBadge status={j.status} />
                        <div className="min-w-0 flex-1 basis-40">
                          <p className="text-sm font-medium text-zinc-900 dark:text-white truncate">{j.domain || '—'}</p>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">{j.pages ?? 0} pages · {j.images ?? 0} images{j.duration_s !== null && j.duration_s !== undefined ? ` · ${fmtDuration(j.duration_s)}` : ''}</p>
                        </div>
                        <span className="text-xs text-zinc-500"><Time iso={j.started_at} /></span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="card overflow-hidden">
                <h3 className="px-5 py-3.5 text-sm font-semibold text-zinc-900 dark:text-white border-b border-zinc-200 dark:border-zinc-800">Recent activity</h3>
                <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {data.events.map(e => (
                    <li key={e.id} className="px-5 py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <EventBadge event={e.event} />
                      <span className="min-w-0 flex-1 basis-40 text-xs text-zinc-500 dark:text-zinc-400 truncate">{eventDetail(e)}</span>
                      <span className="text-xs text-zinc-500"><Time iso={e.created_at} /></span>
                    </li>
                  ))}
                </ul>
              </section>

              {!!data.ips.length && (
                <section className="card overflow-hidden">
                  <h3 className="px-5 py-3.5 text-sm font-semibold text-zinc-900 dark:text-white border-b border-zinc-200 dark:border-zinc-800">Seen from</h3>
                  <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {data.ips.map(p => (
                      <li key={p.ip} className="px-5 py-2.5 flex items-center justify-between gap-3 text-sm">
                        <span className="flex items-center gap-2 font-mono text-zinc-700 dark:text-zinc-200"><Monitor className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" /> {p.ip}</span>
                        <span className="text-xs text-zinc-500 dark:text-zinc-400">{fmtNumber(p.times)}× · <Time iso={p.last_seen} /></span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
      </aside>
    </>
  );
}

// ── Panel ───────────────────────────────────────────────────────────────────

export default function AdminPanel({ tab, onTabChange }) {
  const setTab = onTabChange;
  const [refreshKey, setRefreshKey] = useState(0);
  const [updatedAt, setUpdatedAt] = useState(() => new Date());
  const [openUserId, setOpenUserId] = useState(null);

  const refresh = () => { setRefreshKey(k => k + 1); setUpdatedAt(new Date()); };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto scroll-thin">
      <div className="max-w-[1400px] mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-white">Admin</h2>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">See who uses {BRAND.name} and which websites they scrape.</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:block text-xs text-zinc-500 dark:text-zinc-400">Updated {updatedAt.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</span>
            <button onClick={refresh} className="btn btn-secondary"><RefreshCw className="w-4 h-4" /> Refresh</button>
          </div>
        </div>

        <div className="border-b border-zinc-200 dark:border-zinc-800 -mb-2 lg:hidden">
          <div className="flex gap-1 sm:gap-6 overflow-x-auto scroll-thin" role="tablist" aria-label="Admin sections">
            {ADMIN_TABS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`flex items-center gap-2 px-3 sm:px-0 pb-3 pt-1 text-sm font-medium border-b-2 -mb-px transition-colors cursor-pointer whitespace-nowrap ${tab === key
                  ? 'border-indigo-600 dark:border-indigo-400 text-zinc-900 dark:text-white'
                  : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'}`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
        </div>

        <div>
          {tab === 'overview' && <OverviewTab refreshKey={refreshKey} onOpenUser={setOpenUserId} onGoTab={setTab} />}
          {tab === 'users' && <UsersTab refreshKey={refreshKey} onOpenUser={setOpenUserId} />}
          {tab === 'activity' && <ActivityTab refreshKey={refreshKey} onOpenUser={setOpenUserId} />}
          {tab === 'jobs' && <JobsTab refreshKey={refreshKey} onOpenUser={setOpenUserId} />}
          {tab === 'websites' && <WebsitesTab refreshKey={refreshKey} />}
        </div>
      </div>

      {openUserId && <UserDrawer key={openUserId} userId={openUserId} onClose={() => setOpenUserId(null)} />}
    </div>
  );
}
