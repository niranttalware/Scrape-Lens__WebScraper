import React, { useState, useEffect } from 'react';
import { loginUser, registerUser } from '../api/auth';
import { Loader2, ArrowLeft, Check, AlertCircle, Mail, Lock, User, Eye, EyeOff, CheckCircle2, Activity } from 'lucide-react';
import { Logo, ThemeToggle } from './Brand';
import { BRAND } from '../brand';

export default function AuthScreen({ onLoginSuccess, onBack, theme, toggleTheme, initialMode = 'login' }) {
  const [isLogin, setIsLogin] = useState(initialMode === 'login');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Always open this screen at the top, even if the landing page was scrolled down.
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      let userData;
      if (isLogin) {
        userData = await loginUser(email, password, rememberMe);
      } else {
        if (password !== confirmPassword) {
          throw new Error("Passwords do not match");
        }
        userData = await registerUser(email, fullName, password, rememberMe);
      }
      onLoginSuccess(userData);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const setMode = (login) => {
    if (login === isLogin) return;
    setIsLogin(login);
    setError('');
  };

  const iconInput = 'field-input pl-10';

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.05fr_1fr] bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 font-sans">
      {/* Brand panel */}
      <aside className="hidden lg:flex flex-col justify-between bg-zinc-950 text-white p-12 relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.18] pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgb(255 255 255 / 0.1) 1px, transparent 1px), linear-gradient(to bottom, rgb(255 255 255 / 0.1) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
            maskImage: 'radial-gradient(ellipse 80% 70% at 30% 40%, black 30%, transparent 100%)',
            WebkitMaskImage: 'radial-gradient(ellipse 80% 70% at 30% 40%, black 30%, transparent 100%)',
          }}
          aria-hidden="true"
        />
        <div className="absolute -top-32 -left-24 w-[520px] h-[520px] rounded-full bg-indigo-600/30 blur-[120px] pointer-events-none" aria-hidden="true" />
        <div className="absolute -bottom-40 right-[-120px] w-[460px] h-[460px] rounded-full bg-violet-600/20 blur-[120px] pointer-events-none" aria-hidden="true" />

        <div className="relative">
          <button onClick={onBack} className="cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400" aria-label="Back to home">
            <Logo light />
          </button>
        </div>

        <div className="relative max-w-md">
          <h2 className="text-[2rem] font-bold tracking-tight leading-[1.15]">
            Capture entire websites as{' '}
            <span className="bg-gradient-to-r from-indigo-300 to-violet-300 bg-clip-text text-transparent">clean, structured content.</span>
          </h2>
          <ul className="mt-8 space-y-3.5 text-zinc-300">
            {[
              'Discover every internal page automatically',
              'Render JavaScript-heavy pages in a real browser',
              'Export Markdown, HTML, JSON, images and Excel reports',
              'Keep every job in your private history',
            ].map(t => (
              <li key={t} className="flex items-start gap-3 text-sm">
                <span className="mt-0.5 w-5 h-5 rounded-full bg-indigo-500/20 ring-1 ring-inset ring-indigo-400/30 flex items-center justify-center shrink-0">
                  <Check className="w-3 h-3 text-indigo-300" aria-hidden="true" />
                </span>
                {t}
              </li>
            ))}
          </ul>

          {/* Floating preview cards */}
          <div className="relative mt-12 h-36" aria-hidden="true">
            <div className="absolute left-0 top-0 w-[300px] rounded-xl border border-white/10 bg-zinc-900/80 backdrop-blur p-4 shadow-2xl float-slow">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-medium text-zinc-300">
                  <Activity className="w-3.5 h-3.5 text-indigo-300" /> Scraping pages
                </span>
                <span className="text-[11px] text-zinc-500 tabular-nums">36 / 48</span>
              </div>
              <div className="mt-3 h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                <div className="h-full w-3/4 rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" />
              </div>
            </div>
            <div className="absolute left-24 top-[76px] w-[280px] rounded-xl border border-white/10 bg-zinc-900/90 backdrop-blur p-4 shadow-2xl float-slow" style={{ animationDelay: '1.5s' }}>
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-full bg-emerald-500/15 ring-1 ring-inset ring-emerald-400/30 flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-white">Scraping complete</p>
                  <p className="text-[11px] text-zinc-400">example-site.zip is ready</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <p className="relative text-xs text-zinc-500">© {new Date().getFullYear()} {BRAND.name}. All rights reserved.</p>
      </aside>

      {/* Form panel */}
      <div className="flex flex-col min-h-screen relative">
        <header className="h-16 px-4 sm:px-8 flex items-center justify-between border-b border-zinc-200/70 dark:border-zinc-800/70 lg:border-transparent">
          {/* Mobile/tablet: brand on the left, like the desktop panel. Desktop: back link. */}
          <button onClick={onBack} className="lg:hidden rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500" aria-label="Back to home">
            <Logo />
          </button>
          {onBack ? (
            <button onClick={onBack} className="btn btn-ghost -ml-2 hidden lg:inline-flex">
              <ArrowLeft className="w-4 h-4" />
              Back to home
            </button>
          ) : <span className="hidden lg:block" />}
          <ThemeToggle theme={theme} toggleTheme={toggleTheme} />
        </header>

        <main className="flex-1 flex items-start lg:items-center justify-center px-4 sm:px-8 pt-6 pb-10 sm:pt-12 lg:py-10">
          <div className="w-full max-w-[400px]">
            {/* Mode switch */}
            <div className="grid grid-cols-2 p-1 bg-zinc-100 dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 mb-8" role="tablist" aria-label="Account">
              {[[true, 'Sign in'], [false, 'Create account']].map(([login, label]) => (
                <button
                  key={label}
                  type="button"
                  role="tab"
                  aria-selected={isLogin === login}
                  onClick={() => setMode(login)}
                  className={`h-9 rounded-md text-sm font-semibold transition-all cursor-pointer ${isLogin === login
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'}`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div key={isLogin ? 'login' : 'signup'} className="animate-[lineIn_0.35s_ease-out]">
              <h1 className="text-[1.75rem] font-bold tracking-tight text-zinc-900 dark:text-white">
                {isLogin ? 'Welcome back' : 'Create your account'}
              </h1>
              <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
                {isLogin ? 'Sign in to continue to your dashboard.' : 'Start capturing websites in less than a minute.'}
              </p>

              <form onSubmit={handleSubmit} className="mt-8 space-y-5">
                {!isLogin && (
                  <div>
                    <label htmlFor="auth-name" className="field-label">Full name</label>
                    <div className="relative">
                      <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" aria-hidden="true" />
                      <input
                        id="auth-name"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className={iconInput}
                        placeholder="Jane Smith"
                        required
                        autoComplete="name"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="auth-email" className="field-label">Email address</label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" aria-hidden="true" />
                    <input
                      id="auth-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={iconInput}
                      placeholder="you@company.com"
                      required
                      autoComplete="email"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="auth-password" className="field-label">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" aria-hidden="true" />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className={`${iconInput} pr-11`}
                      placeholder={isLogin ? 'Enter your password' : 'Create a password'}
                      required
                      autoComplete={isLogin ? "current-password" : "new-password"}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(v => !v)}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {!isLogin && (
                  <div>
                    <label htmlFor="auth-confirm" className="field-label">Confirm password</label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" aria-hidden="true" />
                      <input
                        id="auth-confirm"
                        type={showPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className={iconInput}
                        placeholder="Re-enter your password"
                        required
                        autoComplete="new-password"
                      />
                    </div>
                    {confirmPassword && password !== confirmPassword && (
                      <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">Passwords don’t match yet.</p>
                    )}
                  </div>
                )}

                <label htmlFor="remember-me" className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400 cursor-pointer w-fit">
                  <input
                    id="remember-me"
                    name="remember-me"
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-300 dark:border-zinc-700 accent-indigo-600 cursor-pointer"
                  />
                  Remember me
                </label>

                {error && (
                  <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading || !email || !password || (!isLogin && (!fullName || !confirmPassword))}
                  className="btn btn-primary w-full h-11 shadow-md shadow-indigo-600/20"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{isLogin ? 'Signing in...' : 'Creating account...'}</span>
                    </>
                  ) : (
                    <span>{isLogin ? 'Sign in' : 'Create account'}</span>
                  )}
                </button>
              </form>

              <p className="mt-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
                {isLogin ? "Don't have an account? " : "Already have an account? "}
                <button
                  type="button"
                  onClick={() => setMode(!isLogin)}
                  className="font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300 cursor-pointer focus-visible:outline-none focus-visible:underline"
                >
                  {isLogin ? 'Create one' : 'Sign in'}
                </button>
              </p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
