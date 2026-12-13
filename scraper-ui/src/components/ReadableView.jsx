import { Image as ImageIcon, ExternalLink } from 'lucide-react';
import { parseReadable, safeHref } from '../utils/previewUtils';

/**
 * Renders the scraper's Markdown as a reader-friendly page.
 * Renders React elements only (no dangerouslySetInnerHTML), and only links to http(s) URLs.
 */

const HEADING_CLASS = {
  1: 'text-2xl font-bold tracking-tight mt-8 mb-3',
  2: 'text-xl font-semibold tracking-tight mt-7 mb-2.5',
  3: 'text-lg font-semibold mt-6 mb-2',
  4: 'text-base font-semibold mt-5 mb-1.5',
  5: 'text-sm font-semibold uppercase tracking-wide mt-5 mb-1.5 text-zinc-500',
  6: 'text-sm font-semibold uppercase tracking-wide mt-4 mb-1 text-zinc-500',
};

export default function ReadableView({ markdown, truncated, emptyMessage, fadeLines }) {
  const { meta, blocks } = parseReadable(markdown);
  const base = meta.URL;
  const faded = (raw) => (fadeLines && raw && fadeLines.has(raw.trim()) ? 'opacity-35' : '');
  const hasContent = blocks.length > 0 || meta.Title;

  if (!hasContent) {
    return <p className="text-center text-sm text-zinc-500 py-10">{emptyMessage || 'There is no readable text for this page.'}</p>;
  }

  return (
    <article className="mx-auto w-full max-w-3xl rounded-xl bg-white text-zinc-800 shadow-xl shadow-black/30 ring-1 ring-black/5 font-sans">
      {(meta.Title || meta.URL || meta['Meta Description']) && (
        <header className="px-6 sm:px-10 pt-8 pb-6 border-b border-zinc-200">
          {meta.Title && <h1 className="text-[1.65rem] leading-tight font-bold tracking-tight text-zinc-900">{meta.Title}</h1>}
          {meta.URL && (
            safeHref(meta.URL) ? (
              <a href={safeHref(meta.URL)} target="_blank" rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1.5 text-sm text-indigo-600 hover:text-indigo-500 break-all">
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> {meta.URL}
              </a>
            ) : <p className="mt-2 text-sm text-zinc-500 break-all">{meta.URL}</p>
          )}
          {meta['Meta Description'] && meta['Meta Description'] !== 'None' && (
            <p className="mt-3 text-[15px] leading-relaxed text-zinc-600">{meta['Meta Description']}</p>
          )}
        </header>
      )}

      <div className="px-6 sm:px-10 py-6 pb-10 text-[15px] leading-7 space-y-3.5 text-zinc-700">
        {blocks.length === 0 && (
          <p className="text-sm text-zinc-500">{emptyMessage || 'There is no readable text for this page.'}</p>
        )}
        {blocks.map((b, idx) => {
          if (b.type === 'heading') {
            const Tag = `h${Math.min(6, b.level + 1)}`; // page title is already the top heading
            return <Tag key={idx} className={`${HEADING_CLASS[Math.min(6, b.level)]} text-zinc-900 ${faded(b.raw)}`}>{b.text}</Tag>;
          }
          if (b.type === 'paragraph') return <p key={idx} className={faded(b.raw)}>{b.text}</p>;
          if (b.type === 'list') {
            return (
              <ul key={idx} className="list-disc pl-6 space-y-1 marker:text-zinc-400">
                {b.items.map((t, j) => <li key={j} className={faded(b.raws?.[j])}>{t}</li>)}
              </ul>
            );
          }
          if (b.type === 'link') {
            const href = safeHref(b.href, base);
            return href ? (
              <p key={idx} className={faded(b.raw)}>
                <a href={href} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:text-indigo-500 underline decoration-indigo-300 underline-offset-2 break-words">{b.text}</a>
              </p>
            ) : <p key={idx} className={faded(b.raw)}>{b.text}</p>;
          }
          if (b.type === 'image') {
            return (
              <div key={idx} className={`flex items-center gap-2.5 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-500 ${faded(b.raw)}`}>
                <ImageIcon className="w-4 h-4 shrink-0 text-zinc-400" aria-hidden="true" />
                <span className="min-w-0 truncate">{b.alt ? `Image: ${b.alt}` : 'Image'}</span>
                <span className="ml-auto shrink-0 text-xs text-zinc-400">in the ZIP</span>
              </div>
            );
          }
          if (b.type === 'table') {
            return (
              <div key={idx} className="overflow-x-auto rounded-lg border border-zinc-200">
                <table className="w-full text-sm">
                  <tbody>
                    {b.rows.map((r, ri) => (
                      <tr key={ri} className={`${ri % 2 ? 'bg-zinc-50' : ''} ${faded(b.raws?.[ri])}`}>
                        {r.map((c, ci) => <td key={ci} className="px-3 py-2 border-b border-zinc-100 align-top">{c}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }
          return null;
        })}
      </div>

      {truncated && (
        <footer className="px-6 sm:px-10 py-3.5 border-t border-zinc-200 bg-amber-50 rounded-b-xl text-[13px] text-amber-800">
          This is an older job that only saved the start of each page. Re-run it to see the full content.
        </footer>
      )}
    </article>
  );
}
