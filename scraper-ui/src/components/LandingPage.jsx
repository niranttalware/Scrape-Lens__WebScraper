import React, { useEffect, useState } from 'react';
import {
  ArrowRight, Globe, ListChecks, Network, FileText, Image, Archive, FileSpreadsheet,
  History, ShieldCheck, Activity, Check, Folder, FileCode, FileBraces, Play, Menu, X,
  Bot, Search, ArrowRightLeft, BookMarked, ChevronDown, Sparkles,
} from 'lucide-react';
import { Logo, ThemeToggle } from './Brand';
import Reveal from './Reveal';
import { BRAND } from '../brand';

const NAV = [
  { id: 'features', label: 'Features' },
  { id: 'how-it-works', label: 'How it works' },
  { id: 'output', label: 'Output' },
  { id: 'faq', label: 'FAQ' },
];

const FEATURES = [
  { icon: Network, title: 'Full-site URL discovery', description: 'Start from a single URL. The crawler maps every internal page, skips external domains and file downloads, and flags broken links.' },
  { icon: ListChecks, title: 'Targeted scraping', description: 'Already know the pages you need? Paste a list of URLs and skip discovery entirely.' },
  { icon: Globe, title: 'JavaScript rendering', description: 'Pages are rendered in a real headless Chromium browser, so content loaded by JavaScript is captured too.' },
  { icon: Activity, title: 'Live progress', description: 'Follow every job in a live console with page counts, image counts and color-coded status.' },
  { icon: History, title: 'Job history', description: 'Every run is saved. Preview results in the browser, download them again, or re-run with one click.' },
  { icon: ShieldCheck, title: 'Private by account', description: 'Sign in to keep your jobs and results separate from everyone else’s.' },
];

const STEPS = [
  { n: '01', icon: Globe, title: 'Enter a website', text: 'Give the job a name and paste the site’s base URL, or a list of specific pages.' },
  { n: '02', icon: ListChecks, title: 'Review discovered URLs', text: 'See which pages work and which are broken before you commit to a full scrape.' },
  { n: '03', icon: Archive, title: 'Download the results', text: 'Get a ZIP of clean, organized content, or an Excel report of every URL found.' },
];

const OUTPUTS = [
  { icon: FileText, label: 'Markdown', detail: 'Readable text with headings, lists and links' },
  { icon: FileCode, label: 'HTML', detail: 'The full rendered page' },
  { icon: FileBraces, label: 'JSON', detail: 'Page title, metadata and sections' },
  { icon: Image, label: 'Images', detail: 'Every image found on the page' },
  { icon: Archive, label: 'ZIP archive', detail: 'The whole site, organized by page' },
  { icon: FileSpreadsheet, label: 'Excel report', detail: 'Working and broken URLs' },
];

const USE_CASES = [
  { icon: Bot, title: 'AI & LLM datasets', text: 'Clean Markdown is ready to feed into retrieval pipelines, chatbots and fine-tuning datasets.' },
  { icon: ArrowRightLeft, title: 'Website migrations', text: 'Export every page of an old site before rebuilding it on a new platform.' },
  { icon: Search, title: 'Content & SEO audits', text: 'Find broken links and review page titles and descriptions across a whole site.' },
  { icon: BookMarked, title: 'Archiving', text: 'Keep an offline copy of a website’s content and images at a point in time.' },
];

const FAQS = [
  { q: 'Is it free to use?', a: 'Yes. Create an account and start scraping. There is nothing to install.' },
  { q: 'Can it scrape websites built with JavaScript?', a: 'Yes. Every page is rendered in a headless Chromium browser before its content is extracted, so content loaded by JavaScript is included.' },
  { q: 'What do I get when a job finishes?', a: 'A ZIP file with one folder per page containing content.md, content.html, structure.json and the page’s images. URL discovery jobs also give you an Excel report of working and broken URLs.' },
  { q: 'Can I scrape only some pages of a site?', a: 'Yes. Use Targeted URLs mode and paste the pages you want, one per line. You can also run discovery first and review the list before scraping.' },
  { q: 'Who can see my jobs?', a: 'Only you. Jobs and results are tied to your account and aren’t shown to other users.' },
  { q: 'How long does a scrape take?', a: 'It depends on the size of the site. A handful of pages takes seconds; large sites can take several minutes. You can follow progress live and stop a job at any time.' },
];

const SAMPLE_LOGS = [
  { t: '--- Starting: Finding URLs ---', c: 'text-indigo-300 font-semibold' },
  { t: '[1] (depth=0) https://example.com/', c: 'text-sky-300/80' },
  { t: 'Found -> https://example.com/about', c: 'text-emerald-300' },
  { t: 'Found -> https://example.com/pricing', c: 'text-emerald-300' },
  { t: '[SKIP] https://example.com/old-page (404)', c: 'text-red-400/80' },
  { t: '--- Starting: Scraping Pages ---', c: 'text-indigo-300 font-semibold' },
  { t: '[12/48] https://example.com/blog (images: 6)', c: 'text-sky-300/80' },
  { t: 'Saved -> pages/blog/content.md', c: 'text-emerald-300' },
  { t: 'ZIP file created successfully.', c: 'text-emerald-300 font-semibold' },
];

const TECH = ['Playwright', 'Headless Chromium', 'BeautifulSoup', 'PostgreSQL', 'React', 'Flask'];

function scrollToSection(e, id) {
  const el = document.getElementById(id);
  if (!el) return;
  e.preventDefault();
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export default function LandingPage({ onGetStarted, onLogin, theme, toggleTheme }) {
  const [active, setActive] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Highlight the nav link of the section currently in view.
  useEffect(() => {
    const sections = NAV.map(n => document.getElementById(n.id)).filter(Boolean);
    if (typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      entries => entries.forEach(e => { if (e.isIntersecting) setActive(e.target.id); }),
      { rootMargin: '-45% 0px -50% 0px' }
    );
    sections.forEach(s => io.observe(s));
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 8);
      if (window.scrollY < 200) setActive('');
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="min-h-screen overflow-x-clip bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 font-sans">
      {/* Navigation */}
      <header className={`sticky top-0 z-30 transition-[background-color,border-color,box-shadow] duration-300 border-b ${scrolled
        ? 'bg-white/85 dark:bg-zinc-950/85 backdrop-blur-md border-zinc-200/80 dark:border-zinc-800/80 shadow-[0_1px_12px_-6px_rgb(0_0_0/0.15)]'
        : 'bg-transparent border-transparent'}`}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <a href="#top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }} aria-label={`${BRAND.name} home`}>
            <Logo />
          </a>
          <nav className="hidden md:flex items-center gap-1 text-sm font-medium" aria-label="Main">
            {NAV.map(n => (
              <a
                key={n.id}
                href={`#${n.id}`}
                onClick={(e) => scrollToSection(e, n.id)}
                aria-current={active === n.id ? 'true' : undefined}
                className={`px-3 py-1.5 rounded-md transition-colors ${active === n.id
                  ? 'text-zinc-900 dark:text-white bg-zinc-100 dark:bg-zinc-800/80'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'}`}
              >
                {n.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle theme={theme} toggleTheme={toggleTheme} />
            <button onClick={onLogin} className="btn btn-ghost hidden sm:inline-flex">Sign in</button>
            <button onClick={onGetStarted} className="btn btn-primary hidden sm:inline-flex">Get started</button>
            <button
              onClick={() => setMenuOpen(o => !o)}
              className="btn btn-ghost btn-icon md:hidden"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
        {menuOpen && (
          <div className="md:hidden border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-4 py-3 space-y-1">
            {NAV.map(n => (
              <a key={n.id} href={`#${n.id}`} onClick={(e) => { scrollToSection(e, n.id); setMenuOpen(false); }}
                className="block px-3 py-2 rounded-md text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800">
                {n.label}
              </a>
            ))}
            <div className="grid grid-cols-2 gap-2 pt-2">
              <button onClick={onLogin} className="btn btn-secondary">Sign in</button>
              <button onClick={onGetStarted} className="btn btn-primary">Get started</button>
            </div>
          </div>
        )}
      </header>

      <main id="top" className="-mt-16">
        {/* Hero */}
        <section className="relative overflow-hidden pt-16">
          {/* Background: grid + glow */}
          <div
            className="absolute inset-0 pointer-events-none opacity-[0.5] dark:opacity-[0.35]"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgb(161 161 170 / 0.18) 1px, transparent 1px), linear-gradient(to bottom, rgb(161 161 170 / 0.18) 1px, transparent 1px)',
              backgroundSize: '56px 56px',
              maskImage: 'radial-gradient(ellipse 75% 60% at 50% 0%, black 30%, transparent 100%)',
              WebkitMaskImage: 'radial-gradient(ellipse 75% 60% at 50% 0%, black 30%, transparent 100%)',
            }}
            aria-hidden="true"
          />
          <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[600px] rounded-full bg-indigo-500/15 dark:bg-indigo-500/20 blur-[120px] pointer-events-none" aria-hidden="true" />

          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-10 text-center">
            <Reveal>
              <button
                onClick={onGetStarted}
                className="group inline-flex items-center gap-2 rounded-full border border-zinc-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/80 backdrop-blur pl-1.5 pr-3 py-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 shadow-sm mb-8 cursor-pointer hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
              >
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600 text-white px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap shrink-0">
                  <Sparkles className="w-3 h-3" aria-hidden="true" /> AI-ready
                </span>
                <span className="text-left leading-tight">Export clean Markdown for AI pipelines</span>
                <ArrowRight className="w-3 h-3 shrink-0 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
              </button>
            </Reveal>

            <Reveal delay={80}>
              <h1 className="text-balance text-[2.4rem] sm:text-6xl lg:text-7xl font-bold tracking-[-0.035em] text-zinc-900 dark:text-white max-w-4xl mx-auto leading-[1.05]">
                Turn any website into
                <span className="block bg-gradient-to-r from-indigo-600 via-violet-600 to-sky-500 dark:from-indigo-400 dark:via-violet-400 dark:to-sky-400 bg-clip-text text-transparent pb-1">
                  clean, structured data
                </span>
              </h1>
            </Reveal>

            <Reveal delay={160}>
              <p className="mt-6 text-lg sm:text-xl text-zinc-600 dark:text-zinc-400 max-w-2xl mx-auto leading-relaxed">
                Discover every page on a site, render it in a real browser, and export Markdown, HTML,
                JSON and images in one organized download.
              </p>
            </Reveal>

            <Reveal delay={240}>
              <div className="mt-10 flex flex-col sm:flex-row gap-3 justify-center">
                <button onClick={onGetStarted} className="btn btn-primary btn-lg group shadow-lg shadow-indigo-600/25">
                  Start scraping for free
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </button>
                <a href="#how-it-works" onClick={(e) => scrollToSection(e, 'how-it-works')} className="btn btn-secondary btn-lg">
                  <Play className="w-4 h-4" /> See how it works
                </a>
              </div>
              <p className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-zinc-500 dark:text-zinc-400">
                {['Free to use', 'Nothing to install', 'Works on JavaScript sites'].map(t => (
                  <span key={t} className="inline-flex items-center gap-1.5">
                    <Check className="w-4 h-4 text-emerald-500" aria-hidden="true" /> {t}
                  </span>
                ))}
              </p>
            </Reveal>
          </div>

          {/* Product preview */}
          <Reveal delay={320} className="relative max-w-5xl mx-auto px-4 sm:px-6 pb-20">
            <ProductPreview />
          </Reveal>
        </section>

        {/* Tech strip */}
        <section className="border-y border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/30">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col md:flex-row items-center gap-5 md:gap-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 shrink-0">Built on proven technology</p>
            <ul className="flex flex-wrap justify-center md:justify-start gap-x-8 gap-y-3">
              {TECH.map(t => (
                <li key={t} className="text-sm font-semibold text-zinc-400 dark:text-zinc-500 tracking-tight">{t}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="py-24 sm:py-28 scroll-mt-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <SectionHeading
              eyebrow="Features"
              title="Everything you need to capture a website"
              text="From mapping a site’s structure to downloading every page, the whole workflow lives in one place."
            />
            <div className="mt-14 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {FEATURES.map(({ icon: Icon, title, description }, i) => (
                <Reveal
                  key={title}
                  delay={(i % 3) * 90}
                  className="group relative card p-7 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-zinc-900/5 hover:border-zinc-300 dark:hover:border-zinc-700 transition-[transform,box-shadow,border-color] duration-300"
                >
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-50 to-violet-50 dark:from-indigo-500/15 dark:to-violet-500/10 ring-1 ring-inset ring-indigo-100 dark:ring-indigo-500/20 flex items-center justify-center mb-5 group-hover:scale-105 transition-transform duration-300">
                    <Icon className="w-5 h-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-semibold text-zinc-900 dark:text-white">{title}</h3>
                  <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">{description}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="py-24 sm:py-28 bg-zinc-50 dark:bg-zinc-900/40 border-y border-zinc-200 dark:border-zinc-800 scroll-mt-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <SectionHeading eyebrow="How it works" title="From URL to download in three steps" center />
            <ol className="relative mt-16 grid md:grid-cols-3 gap-6">
              {/* Connector line */}
              <div className="hidden md:block absolute top-7 left-[16.6%] right-[16.6%] h-px bg-gradient-to-r from-transparent via-indigo-300 dark:via-indigo-500/40 to-transparent" aria-hidden="true" />
              {STEPS.map((s, i) => (
                <Reveal as="li" key={s.n} delay={i * 120} className="relative text-center px-4">
                  <div className="relative mx-auto w-14 h-14 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm flex items-center justify-center">
                    <s.icon className="w-6 h-6 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                    <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-indigo-600 text-white text-[11px] font-bold flex items-center justify-center ring-4 ring-zinc-50 dark:ring-zinc-950">
                      {i + 1}
                    </span>
                  </div>
                  <h3 className="mt-6 text-lg font-semibold text-zinc-900 dark:text-white">{s.title}</h3>
                  <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-xs mx-auto">{s.text}</p>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        {/* Output */}
        <section id="output" className="py-24 sm:py-28 scroll-mt-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 grid lg:grid-cols-2 gap-14 items-center">
            <div>
              <Reveal>
                <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">Output</p>
                <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-zinc-900 dark:text-white">
                  Clean files, organized the way you’d expect
                </h2>
                <p className="mt-4 text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  Every page gets its own folder with readable text, the original HTML, structured JSON and its images,
                  ready for archiving, analysis or feeding into AI pipelines.
                </p>
              </Reveal>
              <ul className="mt-8 grid sm:grid-cols-2 gap-3">
                {OUTPUTS.map(({ icon: Icon, label, detail }, i) => (
                  <Reveal as="li" key={label} delay={i * 60} className="flex gap-3 rounded-xl border border-zinc-200 dark:border-zinc-800 p-3.5 hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors">
                    <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-500/10 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-zinc-900 dark:text-white">{label}</p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-snug mt-0.5">{detail}</p>
                    </div>
                  </Reveal>
                ))}
              </ul>
            </div>

            <Reveal delay={150} className="relative">
              <div className="absolute -inset-3 sm:-inset-6 bg-indigo-500/10 dark:bg-indigo-500/15 blur-3xl rounded-full pointer-events-none" aria-hidden="true" />
              <div className="console relative shadow-2xl shadow-zinc-900/20">
                <div className="console-header">
                  <span className="text-xs font-medium text-zinc-400 flex items-center gap-2">
                    <Archive className="w-3.5 h-3.5" aria-hidden="true" /> example-site.zip
                  </span>
                  <span className="text-[11px] text-zinc-500 font-mono">48 pages</span>
                </div>
                <div className="p-5 font-mono text-[13px] leading-7 text-zinc-300">
                  <TreeRow depth={0} folder name="Example Site/" />
                  <TreeRow depth={1} folder name="pages/" />
                  <TreeRow depth={2} folder name="about/" />
                  <TreeRow depth={3} name="content.md" accent />
                  <TreeRow depth={3} name="content.html" />
                  <TreeRow depth={3} name="structure.json" />
                  <TreeRow depth={3} folder name="images/" />
                  <TreeRow depth={2} folder name="pricing/" />
                  <TreeRow depth={2} folder name="blog/" />
                  <TreeRow depth={1} name="site_index.json" />
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Use cases */}
        <section className="py-24 sm:py-28 bg-zinc-50 dark:bg-zinc-900/40 border-y border-zinc-200 dark:border-zinc-800">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <SectionHeading eyebrow="Use cases" title="Built for the work you actually do" />
            <div className="mt-14 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {USE_CASES.map(({ icon: Icon, title, text }, i) => (
                <Reveal key={title} delay={i * 90} className="card p-6">
                  <Icon className="w-6 h-6 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  <h3 className="mt-4 text-base font-semibold text-zinc-900 dark:text-white">{title}</h3>
                  <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">{text}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="py-24 sm:py-28 scroll-mt-16">
          <div className="max-w-3xl mx-auto px-4 sm:px-6">
            <SectionHeading eyebrow="FAQ" title="Frequently asked questions" center />
            <Reveal className="mt-12 divide-y divide-zinc-200 dark:divide-zinc-800 border-y border-zinc-200 dark:border-zinc-800">
              <FaqList />
            </Reveal>
          </div>
        </section>

        {/* CTA */}
        <section className="px-4 sm:px-6 pb-24">
          <Reveal className="relative max-w-6xl mx-auto overflow-hidden rounded-3xl bg-zinc-900 dark:bg-zinc-900 border border-zinc-800 px-8 py-16 sm:px-16 text-center">
            <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[700px] h-[400px] rounded-full bg-indigo-500/30 blur-[100px] pointer-events-none" aria-hidden="true" />
            <div
              className="absolute inset-0 opacity-[0.12] pointer-events-none"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgb(255 255 255 / 0.15) 1px, transparent 1px), linear-gradient(to bottom, rgb(255 255 255 / 0.15) 1px, transparent 1px)',
                backgroundSize: '40px 40px',
              }}
              aria-hidden="true"
            />
            <div className="relative">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">Ready to capture your first website?</h2>
              <p className="mt-4 text-zinc-400 max-w-xl mx-auto">Create a free account and run your first scrape in under a minute.</p>
              <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
                <button onClick={onGetStarted} className="btn btn-lg bg-white text-zinc-900 hover:bg-zinc-100 group">
                  Create a free account
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </button>
                <button onClick={onLogin} className="btn btn-lg border border-zinc-700 text-zinc-200 hover:bg-zinc-800 hover:text-white">
                  Sign in
                </button>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="border-t border-zinc-200 dark:border-zinc-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid gap-10 md:grid-cols-[2fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 text-sm text-zinc-500 dark:text-zinc-400 max-w-xs leading-relaxed">
              Discover, render and export website content as clean, structured files.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-zinc-900 dark:text-white">Product</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {NAV.map(n => (
                <li key={n.id}>
                  <a href={`#${n.id}`} onClick={(e) => scrollToSection(e, n.id)} className="text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors">{n.label}</a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-zinc-900 dark:text-white">Account</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><button onClick={onLogin} className="text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer">Sign in</button></li>
              <li><button onClick={onGetStarted} className="text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer">Create account</button></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-zinc-200 dark:border-zinc-800">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 text-sm text-zinc-500">
            © {new Date().getFullYear()} {BRAND.name}. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}

/* ── Hero product preview: a mock of the dashboard with an animated console ── */
function ProductPreview() {
  const [cycle, setCycle] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setCycle(c => c + 1), 6000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="relative">
      <div className="absolute inset-x-10 -bottom-6 h-24 bg-indigo-500/20 blur-3xl rounded-full pointer-events-none" aria-hidden="true" />
      <div className="relative rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/70 backdrop-blur p-2 shadow-2xl shadow-zinc-900/10 dark:shadow-black/40">
        <div className="rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-left">
          {/* Window chrome */}
          <div className="h-10 flex items-center gap-3 px-4 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <div className="flex gap-1.5" aria-hidden="true">
              <span className="w-2.5 h-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
              <span className="w-2.5 h-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
              <span className="w-2.5 h-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
            </div>
            <div className="flex-1 max-w-xs mx-auto h-6 rounded-md bg-zinc-100 dark:bg-zinc-800 text-[11px] text-zinc-500 flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-3 h-3" aria-hidden="true" /> {BRAND.name} · Dashboard
            </div>
            <div className="w-12" />
          </div>

          <div className="grid md:grid-cols-[260px_1fr] gap-3 p-3" aria-hidden="true">
            {/* Mini form */}
            <div className="hidden md:block rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
              <p className="text-xs font-semibold text-zinc-900 dark:text-white">New scrape job</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="rounded-md border border-indigo-500 ring-1 ring-indigo-500 bg-indigo-50/60 dark:bg-indigo-500/10 p-2">
                  <Network className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
                  <p className="mt-1 text-[10px] font-semibold text-zinc-900 dark:text-white">Full crawl</p>
                </div>
                <div className="rounded-md border border-zinc-200 dark:border-zinc-800 p-2">
                  <ListChecks className="w-3 h-3 text-zinc-400" />
                  <p className="mt-1 text-[10px] font-semibold text-zinc-900 dark:text-white">Targeted</p>
                </div>
              </div>
              <p className="mt-3 text-[10px] font-medium text-zinc-500">Website name</p>
              <div className="mt-1 h-7 rounded-md border border-zinc-200 dark:border-zinc-700 px-2 flex items-center text-[11px] text-zinc-700 dark:text-zinc-300">Example Co</div>
              <p className="mt-2.5 text-[10px] font-medium text-zinc-500">Website base URL</p>
              <div className="mt-1 h-7 rounded-md border border-indigo-500 ring-2 ring-indigo-500/15 px-2 flex items-center text-[11px] text-zinc-700 dark:text-zinc-300">
                https://example.com<span className="ml-px w-px h-3.5 bg-zinc-700 dark:bg-zinc-300 cursor-blink" />
              </div>
              <div className="mt-4 h-8 rounded-md bg-indigo-600 text-white text-[11px] font-semibold flex items-center justify-center gap-1.5">
                <Play className="w-3 h-3" /> Start scraping
              </div>
            </div>

            {/* Console */}
            <div className="console min-h-[300px] flex flex-col">
              <div className="console-header h-10">
                <div className="flex items-center gap-2 text-xs font-medium text-zinc-300">
                  <Activity className="w-3.5 h-3.5 text-zinc-500" /> Scraping Pages
                </div>
                <span className="badge bg-indigo-500/10 text-indigo-300 ring-indigo-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" /> Running
                </span>
              </div>
              <div className="px-4 py-2.5 border-b border-zinc-800">
                <div className="flex justify-between text-[10.5px] text-zinc-500 mb-1.5"><span>Scraping progress</span><span>Images 74</span></div>
                <div className="h-1 rounded-full bg-zinc-800 overflow-hidden">
                  <div key={cycle} className="h-full bg-indigo-500 rounded-full progress-anim" />
                </div>
              </div>
              <div key={cycle} className="flex-1 p-4 font-mono text-[11.5px] sm:text-[12px] leading-[1.9]">
                {SAMPLE_LOGS.map((l, i) => (
                  <div key={i} className={`${l.c} truncate console-line`} style={{ animationDelay: `${i * 0.5}s` }}>{l.t}</div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SectionHeading({ eyebrow, title, text, center }) {
  return (
    <Reveal className={`max-w-2xl ${center ? 'mx-auto text-center' : ''}`}>
      <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">{eyebrow}</p>
      <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-zinc-900 dark:text-white">{title}</h2>
      {text && <p className="mt-4 text-zinc-600 dark:text-zinc-400 leading-relaxed">{text}</p>}
    </Reveal>
  );
}

// Accordion: only one answer is open at a time.
function FaqList() {
  const [openIndex, setOpenIndex] = useState(null);
  return FAQS.map((f, i) => (
    <FaqItem
      key={f.q}
      q={f.q}
      a={f.a}
      open={openIndex === i}
      onToggle={() => setOpenIndex(openIndex === i ? null : i)}
    />
  ));
}

function FaqItem({ q, a, open, onToggle }) {
  return (
    <div>
      <button
        onClick={onToggle}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-6 py-5 text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-md"
      >
        <span className="text-base font-medium text-zinc-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">{q}</span>
        <ChevronDown className={`w-5 h-5 text-zinc-400 shrink-0 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      <div className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
        <div className="overflow-hidden">
          <p className="pb-5 pr-10 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">{a}</p>
        </div>
      </div>
    </div>
  );
}

function TreeRow({ depth, name, folder, accent }) {
  const Icon = folder ? Folder : FileText;
  return (
    <div className="flex items-center gap-2" style={{ paddingLeft: depth * 20 }}>
      <Icon className={`w-4 h-4 shrink-0 ${folder ? 'text-indigo-400' : 'text-zinc-500'}`} aria-hidden="true" />
      <span className={accent ? 'text-emerald-300' : folder ? 'text-zinc-200' : 'text-zinc-400'}>{name}</span>
    </div>
  );
}
