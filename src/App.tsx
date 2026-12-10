import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { AuroraBackdrop } from './components/AuroraBackdrop.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { MagneticButton } from './components/MagneticButton.tsx';
import { Workspace } from './components/Workspace.tsx';

export default function App() {
  const [view, setView] = useState<'landing' | 'workspace'>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1' || params.get('view') === 'workspace') {
        return 'workspace';
      }
    }
    return 'landing';
  });

  const [triggerExampleOnOpen, setTriggerExampleOnOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('autostart') === '1';
    }
    return false;
  });

  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const openWorkspace = (withExample: boolean) => {
    setTriggerExampleOnOpen(withExample);
    setView('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToSection = (sectionId: string) => {
    if (view !== 'landing') {
      setView('landing');
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="relative isolate min-h-screen text-slate-900 dark:text-slate-100">
      <AuroraBackdrop variant={view} />

      {/* Floating Frosted-Glass 3-Zone Navigation Bar */}
      <div className="sticky top-0 z-40 px-3 pt-2.5 sm:px-6 lg:px-8 no-print">
        <header className="aurora-glass mx-auto flex max-w-7xl items-center justify-between gap-8 rounded-2xl border border-slate-200/90 px-4 py-2.5 shadow-sm dark:border-indigo-500/25 dark:shadow-lg dark:shadow-black/30 sm:px-5">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setView('landing')}
            className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <defs>
                <linearGradient id="briefready-prism" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#22D3EE" />
                  <stop offset="0.55" stopColor="#6366F1" />
                  <stop offset="1" stopColor="#8B5CF6" />
                </linearGradient>
              </defs>
              <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" stroke="url(#briefready-prism)" strokeWidth="2" />
              <path
                d="M8 9.5H16M8 14.5H13.5"
                stroke="url(#briefready-prism)"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <span>BriefReady</span>
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <button
              type="button"
              onClick={() => {
                setView('landing');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'landing' ? 'text-slate-900 dark:text-cyan-300 font-semibold' : ''
              }`}
            >
              Overview
            </button>
            <a
              href="#workflow"
              onClick={(e) => {
                e.preventDefault();
                navigateToSection('workflow');
              }}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Workflow
            </a>
            <a
              href="#capabilities"
              onClick={(e) => {
                e.preventDefault();
                navigateToSection('capabilities');
              }}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#safeguards"
              onClick={(e) => {
                e.preventDefault();
                navigateToSection('safeguards');
              }}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Safeguards
            </a>
            <button
              type="button"
              onClick={() => openWorkspace(false)}
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'workspace' ? 'text-slate-900 dark:text-cyan-300 font-semibold' : ''
              }`}
            >
              Workspace
            </button>
          </nav>

          {/* Zone 3: Theme Toggle + Single Primary Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="rounded-xl border border-slate-300/90 bg-white/80 p-2 text-slate-700 transition-colors hover:bg-slate-100 dark:border-indigo-500/25 dark:bg-[#0B1124] dark:text-slate-200 dark:hover:border-cyan-400/50 dark:hover:bg-[#111936] cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {view === 'landing' ? (
              <MagneticButton
                type="button"
                strength={4}
                onClick={() => openWorkspace(false)}
                className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-indigo-600/25 hover:from-indigo-500 hover:to-cyan-500 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Analyse Request
              </MagneticButton>
            ) : (
              <button
                type="button"
                onClick={() => setView('landing')}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-indigo-500/30 dark:bg-[#0B1124] dark:text-slate-100 dark:hover:border-cyan-400/50 dark:hover:bg-[#111936] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Product Overview
              </button>
            )}
          </div>
        </header>
      </div>

      <main className="relative z-10">
        {view === 'landing' ? (
          <LandingPage
            onStartAnalyze={() => openWorkspace(false)}
            onTryExample={() => openWorkspace(true)}
          />
        ) : (
          <Workspace
            initialLoadExample={triggerExampleOnOpen}
            onConsumeInitialExample={() => setTriggerExampleOnOpen(false)}
          />
        )}
      </main>

      <footer className="relative z-10 border-t border-slate-200/80 py-6 text-xs text-slate-500 dark:border-indigo-500/15 dark:text-slate-400 no-print">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <span>BriefReady · From Chaos to Clarity</span>
          <span>Evidence-grounded requirement intelligence · Browser-memory session</span>
        </div>
      </footer>
    </div>
  );
}
