import { useId } from 'react';
import { Sun, Moon } from 'lucide-react';
import { BRAND } from '../brand';

/**
 * The ScrapeLens mark: a globe (the web) caught in scan brackets, with a bright scan beam across it.
 * Same artwork as /favicon.svg.
 */
export function LogoMark({ className = 'w-8 h-8' }) {
  const uid = useId().replace(/:/g, '');
  const bg = `ws-bg-${uid}`;
  const hi = `ws-hi-${uid}`;
  const beam = `ws-beam-${uid}`;
  return (
    <svg viewBox="0 0 32 32" fill="none" className={`${className} shrink-0`} aria-hidden="true">
      <defs>
        <linearGradient id={bg} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4F46E5" />
          <stop offset="0.55" stopColor="#6D4AF0" />
          <stop offset="1" stopColor="#8B3FF0" />
        </linearGradient>
        <radialGradient id={hi} cx="0.22" cy="0.12" r="0.85">
          <stop stopColor="#fff" stopOpacity="0.38" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={beam} x1="6" y1="0" x2="26" y2="0" gradientUnits="userSpaceOnUse">
          <stop stopColor="#67E8F9" stopOpacity="0" />
          <stop offset="0.2" stopColor="#67E8F9" />
          <stop offset="0.8" stopColor="#A5F3FC" />
          <stop offset="1" stopColor="#A5F3FC" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill={`url(#${bg})`} />
      <rect width="32" height="32" rx="9" fill={`url(#${hi})`} />
      <rect x="0.5" y="0.5" width="31" height="31" rx="8.5" stroke="#fff" strokeOpacity="0.2" />
      {/* scan brackets */}
      <g stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 11.5V9a2 2 0 0 1 2-2h2.5" />
        <path d="M20.5 7H23a2 2 0 0 1 2 2v2.5" />
        <path d="M25 20.5V23a2 2 0 0 1-2 2h-2.5" />
        <path d="M11.5 25H9a2 2 0 0 1-2-2v-2.5" />
      </g>
      {/* globe */}
      <g stroke="#fff" strokeWidth="1.5" strokeLinecap="round" opacity="0.95">
        <circle cx="16" cy="16" r="5.6" />
        <ellipse cx="16" cy="16" rx="2.5" ry="5.6" />
      </g>
      {/* scan beam */}
      <path d="M6.5 16h19" stroke={`url(#${beam})`} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ size = 'md', light = false }) {
  const mark = size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';
  const text = size === 'lg' ? 'text-[1.45rem]' : 'text-[1.15rem]';
  return (
    <div className="flex items-center gap-2.5 select-none">
      <LogoMark className={`${mark} drop-shadow-[0_3px_8px_rgba(99,102,241,0.45)]`} />
      <span className={`${text} font-brand font-bold leading-none tracking-[-0.025em] ${light ? 'text-white' : 'text-zinc-900 dark:text-white'}`}>
        {BRAND.first}
        <span className={`bg-gradient-to-r bg-clip-text text-transparent ${light ? 'from-indigo-300 to-violet-300' : 'from-indigo-600 to-violet-600 dark:from-indigo-400 dark:to-violet-400'}`}>
          {BRAND.second}
        </span>
      </span>
    </div>
  );
}

export function ThemeToggle({ theme, toggleTheme }) {
  const label = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="btn btn-ghost btn-icon"
      title={label}
      aria-label={label}
    >
      {theme === 'dark' ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
    </button>
  );
}
