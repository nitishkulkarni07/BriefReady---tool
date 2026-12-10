import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  FileSearch,
  HelpCircle,
  Layers,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { BAKERY_SAMPLE_REQUEST } from '../shared/sampleData.ts';
import { AuroraPipeline3D, type PipelineStageId } from './AuroraPipeline3D.tsx';
import { MagneticButton } from './MagneticButton.tsx';

interface LandingPageProps {
  onStartAnalyze: () => void;
  onTryExample: () => void;
}

type TraceChoice = 'menu' | 'budget' | 'payment';
type GuardrailDemo = 'negation' | 'timeline' | 'contradiction' | 'missing';

export function LandingPage({ onStartAnalyze, onTryExample }: LandingPageProps) {
  const prefersReducedMotion = useReducedMotion();
  const [active3DStage, setActive3DStage] = useState<PipelineStageId>('raw');
  const [selectedQuoteId, setSelectedQuoteId] = useState<TraceChoice>('budget');
  const [scopeSimulatedEdited, setScopeSimulatedEdited] = useState<boolean>(false);
  const [activeGuardrail, setActiveGuardrail] = useState<GuardrailDemo>('negation');
  const [activeTierFilter, setActiveTierFilter] = useState<'top' | 'filtered'>('top');

  const revealProps = prefersReducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 18 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.18 },
        transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] as const },
      };

  return (
    <div className="min-h-screen">
      {/* Cinematic Aurora + Holographic AI Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/80 dark:border-indigo-500/20">
        {/* Subtle hero edge horizon glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-cyan-400/45 to-transparent"
        />

        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Hero Copy & Primary Magnetic Action (protected quiet reading zone) */}
            <div className="relative z-10 flex flex-col justify-center lg:col-span-6">
              <div
                aria-hidden="true"
                className="pointer-events-none hidden dark:block absolute -inset-6 -z-10 rounded-3xl"
                style={{
                  background:
                    'radial-gradient(ellipse 95% 85% at 38% 45%, rgba(3, 6, 15, 0.72) 0%, rgba(3, 6, 15, 0.35) 68%, transparent 100%)',
                }}
              />
              <p className="mb-3 text-xs font-medium tracking-wide text-indigo-600 dark:text-cyan-300">
                BriefReady · Evidence-Grounded Requirement Intelligence
              </p>
              <h1
                className="font-display text-4xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-5xl lg:text-[3.75rem] lg:leading-[1.06]"
                style={{ textWrap: 'balance' }}
              >
                From Chaos to Clarity.
              </h1>
              <p className="mt-4 font-display text-lg font-medium text-slate-700 dark:text-indigo-200 sm:text-xl">
                Intelligence that understands your requirements.
              </p>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
                Transform unstructured client emails and messages into editable, evidence-grounded project briefs—anchor
                every requirement to exact source wording, surface high-impact questions, and protect scope before
                development begins.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <MagneticButton
                  type="button"
                  onClick={onStartAnalyze}
                  className="inline-flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 ring-1 ring-white/15 hover:from-indigo-500 hover:via-violet-500 hover:to-cyan-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Analyse a Request</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </MagneticButton>
                <button
                  type="button"
                  onClick={onTryExample}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white/85 px-5 py-3.5 text-sm font-semibold text-slate-800 transition-all hover:border-indigo-400 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 dark:border-indigo-500/35 dark:bg-[#0B1124]/85 dark:text-slate-100 dark:hover:border-cyan-400/60 dark:hover:bg-[#111936] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Try an Example</span>
                </button>
              </div>

              <div className="mt-10 grid grid-cols-1 gap-5 border-t border-slate-200/80 pt-7 text-sm text-slate-600 dark:border-indigo-500/20 dark:text-slate-400 sm:grid-cols-3">
                <div>
                  <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    Exact Verbatim Quotes
                  </span>
                  <p className="mt-1 text-xs leading-relaxed">
                    Every confirmed and unclear item links directly to its verified source span.
                  </p>
                </div>
                <div>
                  <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    Zero Silent Assumptions
                  </span>
                  <p className="mt-1 text-xs leading-relaxed">
                    Missing decisions stay marked To be confirmed rather than invented.
                  </p>
                </div>
                <div>
                  <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    Scope Protection
                  </span>
                  <p className="mt-1 text-xs leading-relaxed">
                    Edited requirements lose inherited quotes and flag as needing confirmation.
                  </p>
                </div>
              </div>
            </div>

            {/* Right-Side Interactive 3D & Holographic AI Transformation Stage */}
            <div className="relative flex flex-col justify-center lg:col-span-6">
              {/* Diffused aurora + holographic energy aura behind the 3D pipeline */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-6 -z-10 rounded-3xl opacity-65 dark:opacity-100"
                style={{
                  background:
                    'radial-gradient(circle at 55% 40%, rgba(34, 211, 238, 0.16), rgba(99, 102, 241, 0.18) 42%, rgba(139, 92, 246, 0.1) 66%, transparent 80%)',
                }}
              />
              {/* Translucent holographic outer frame */}
              <div
                aria-hidden="true"
                className="pointer-events-none hidden sm:block absolute -inset-2.5 -z-10 rounded-[22px] border border-indigo-400/20 bg-indigo-500/[0.04] dark:border-cyan-400/20 dark:bg-[#080F24]/45"
              />
              <AuroraPipeline3D activeStage={active3DStage} onSelectStage={setActive3DStage} />
            </div>
          </div>
        </div>
      </section>

      {/* Connected 3-Node Workflow Pipeline */}
      <section id="workflow" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <motion.div {...revealProps} className="max-w-2xl">
          <p className="text-xs font-medium text-indigo-600 dark:text-cyan-400">Workflow Architecture</p>
          <h2
            className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl"
            style={{ textWrap: 'balance' }}
          >
            Three deterministic stages from raw message to accountable brief
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400 sm:text-base">
            Built for freelancers, small agencies, and engineering teams reviewing client emails and chat threads.
          </p>
        </motion.div>

        <motion.div {...revealProps} className="relative mt-10">
          {/* Glowing horizontal connector line on desktop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-11 left-12 right-12 hidden h-px md:block aurora-beam-line"
          />
          <div className="grid gap-6 md:grid-cols-3">
            <div className="aurora-glass relative rounded-2xl border border-slate-200 p-6 transition-transform duration-200 hover:-translate-y-0.5 dark:border-indigo-500/25">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-semibold text-cyan-600 dark:text-cyan-400">01. Intake</span>
                <span className="text-slate-500 dark:text-slate-400">Immutable Snapshot</span>
              </div>
              <h3 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">
                Paste a project request
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Drop in an email or chat message up to 6,000 characters. BriefReady freezes an immutable source snapshot
                so every downstream claim anchors to exact wording.
              </p>
            </div>

            <div className="aurora-glass relative rounded-2xl border border-slate-200 p-6 transition-transform duration-200 hover:-translate-y-0.5 dark:border-violet-500/25">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-semibold text-violet-600 dark:text-violet-400">02. Intelligence</span>
                <span className="text-slate-500 dark:text-slate-400">Schema + Meaning Guards</span>
              </div>
              <h3 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">
                Extract &amp; verify requirements
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Gemini structured output separates Confirmed scope, Unclear phrasing, and Missing decisions—audited by
                verbatim substring matching, negation guards, and conditional checks.
              </p>
            </div>

            <div className="aurora-glass relative rounded-2xl border border-slate-200 p-6 transition-transform duration-200 hover:-translate-y-0.5 dark:border-indigo-500/25">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">03. Resolution</span>
                <span className="text-slate-500 dark:text-slate-400">Clarify &amp; Export</span>
              </div>
              <h3 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">
                Clarify, edit safely &amp; export
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Inspect highlighted evidence, copy prioritized questions for WhatsApp or email, edit draft sections with
                automatic scope protection, and export Markdown or PDF.
              </p>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Asymmetric Bento-Grid Interactive Feature Demonstrations */}
      <section
        id="capabilities"
        className="border-t border-slate-200/80 bg-slate-100/70 dark:border-indigo-500/15 dark:bg-[#070B16]/80"
      >
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <motion.div {...revealProps} className="max-w-2xl">
            <p className="text-xs font-medium text-indigo-600 dark:text-cyan-400">Interactive Architecture</p>
            <h2
              className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl"
              style={{ textWrap: 'balance' }}
            >
              Engineered against silent AI assumptions
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400 sm:text-base">
              An exact quotation proves where the words came from, not that an AI interpretation is infallible. Explore
              how BriefReady enforces deterministic checks across every layer.
            </p>
          </motion.div>

          <div className="mt-10 grid gap-6 lg:grid-cols-12">
            {/* Bento Card 1 (Wide - 7 cols): Evidence Intelligence Animated Trace */}
            <motion.div
              {...revealProps}
              className="aurora-glass lg:col-span-7 flex flex-col justify-between rounded-2xl border border-slate-200 p-6 dark:border-indigo-500/25"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-900 dark:text-white">
                    <FileSearch className="h-4 w-4 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
                    <span className="font-display">Evidence Intelligence · Programmatic Quote Tracing</span>
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">Bakery Sample · {BAKERY_SAMPLE_REQUEST.length} chars</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Character spans are computed deterministically from the immutable client message. Click any extracted
                  item below to animate its verbatim trace inside the original request:
                </p>

                {/* Source Message Display */}
                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/90 p-4 text-sm leading-relaxed text-slate-700 dark:border-indigo-500/20 dark:bg-[#050812] dark:text-slate-300">
                  “Build a modern website for my bakery.{' '}
                  <mark
                    className={
                      selectedQuoteId === 'menu'
                        ? 'rounded bg-emerald-500/25 px-1 py-0.5 font-medium text-emerald-900 ring-1 ring-emerald-500/60 transition-all dark:text-emerald-200'
                        : 'bg-transparent text-inherit transition-all'
                    }
                  >
                    Show our menu
                  </mark>{' '}
                  and let customers send cake enquiries on WhatsApp.{' '}
                  <mark
                    className={
                      selectedQuoteId === 'budget'
                        ? 'rounded bg-emerald-500/25 px-1 py-0.5 font-medium text-emerald-900 ring-1 ring-cyan-400/70 transition-all dark:text-emerald-200'
                        : 'bg-transparent text-inherit transition-all'
                    }
                  >
                    My budget is around ₹15,000
                  </mark>
                  . I will provide the logo. Launch it before the festival.{' '}
                  <mark
                    className={
                      selectedQuoteId === 'payment'
                        ? 'rounded bg-amber-500/25 px-1 py-0.5 font-medium text-amber-900 ring-1 ring-amber-400/70 transition-all dark:text-amber-200'
                        : 'bg-transparent text-inherit transition-all'
                    }
                  >
                    Add online payments if it is easy
                  </mark>
                  .”
                </div>

                {/* Animated Connector Indicator */}
                <div className="my-3 flex items-center gap-3 px-2" aria-hidden="true">
                  <div className="h-px flex-1 aurora-beam-line" />
                  <span className="font-mono text-[10px] text-cyan-600 dark:text-cyan-300">
                    Exact Offset Match · {selectedQuoteId === 'menu' ? '37..50' : selectedQuoteId === 'budget' ? '103..131' : '189..221'}
                  </span>
                  <div className="h-px flex-1 aurora-beam-line" />
                </div>

                {/* Clickable Trace Cards */}
                <div className="grid gap-2.5 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => setSelectedQuoteId('menu')}
                    className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                      selectedQuoteId === 'menu'
                        ? 'border-emerald-500/70 bg-emerald-500/10 dark:border-emerald-400/60'
                        : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-indigo-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5 text-[10.5px] whitespace-nowrap">
                      <span className="font-mono text-slate-500 dark:text-slate-400">REQ-02</span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">CONFIRMED</span>
                    </div>
                    <div className="mt-1.5 text-xs font-medium text-slate-900 dark:text-slate-100">
                      Display the bakery menu on the website.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedQuoteId('budget')}
                    className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                      selectedQuoteId === 'budget'
                        ? 'border-cyan-500/70 bg-cyan-500/10 dark:border-cyan-400/60'
                        : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-indigo-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5 text-[10.5px] whitespace-nowrap">
                      <span className="font-mono text-slate-500 dark:text-slate-400">REQ-04 · Approx</span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">CONFIRMED</span>
                    </div>
                    <div className="mt-1.5 text-xs font-medium text-slate-900 dark:text-slate-100">
                      Budget ~₹15,000 (not converted to firm cap).
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedQuoteId('payment')}
                    className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                      selectedQuoteId === 'payment'
                        ? 'border-amber-500/70 bg-amber-500/10 dark:border-amber-400/60'
                        : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-indigo-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5 text-[10.5px] whitespace-nowrap">
                      <span className="font-mono text-slate-500 dark:text-slate-400">REQ-08 · Conditional</span>
                      <span className="font-semibold text-amber-700 dark:text-amber-400">UNCLEAR</span>
                    </div>
                    <div className="mt-1.5 text-xs font-medium text-slate-900 dark:text-slate-100">
                      Online payments blocked from launch scope.
                    </div>
                  </button>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-end border-t border-slate-200 pt-3 dark:border-indigo-500/15">
                <button
                  type="button"
                  onClick={onTryExample}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-cyan-300 dark:hover:text-cyan-200 cursor-pointer"
                >
                  Run live Gemini trace on Bakery Demo →
                </button>
              </div>
            </motion.div>

            {/* Bento Card 2 (Narrow - 5 cols): Smart Clarification Engine */}
            <motion.div
              {...revealProps}
              className="aurora-glass lg:col-span-5 flex flex-col justify-between rounded-2xl border border-slate-200 p-6 dark:border-indigo-500/25"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <HelpCircle className="h-4 w-4 text-violet-600 dark:text-violet-400" aria-hidden="true" />
                    <span className="font-display">Smart Clarification Engine</span>
                  </div>

                  <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-0.5 dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => setActiveTierFilter('top')}
                      className={`rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer ${
                        activeTierFilter === 'top'
                          ? 'bg-white text-slate-900 shadow-sm dark:bg-indigo-600 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Ranked Top Qs
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTierFilter('filtered')}
                      className={`rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer ${
                        activeTierFilter === 'filtered'
                          ? 'bg-white text-slate-900 shadow-sm dark:bg-indigo-600 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Suppressed
                    </button>
                  </div>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Five-tier ranking brings scope-changing and scheduling questions to the top while removing redundant
                  or already-answered questions.
                </p>

                {activeTierFilter === 'top' ? (
                  <div className="mt-4 space-y-2.5">
                    <div className="rounded-xl border border-slate-200 bg-white/70 p-3 dark:border-indigo-500/20 dark:bg-[#050812]">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono text-violet-600 dark:text-violet-300">1. Tier 1 · Scope</span>
                        <span className="font-semibold text-rose-600 dark:text-rose-400">High Priority</span>
                      </div>
                      <p className="mt-1 text-xs font-medium text-slate-900 dark:text-slate-100">
                        Must online payments be included at launch, or stay out of initial scope?
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white/70 p-3 dark:border-indigo-500/20 dark:bg-[#050812]">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono text-cyan-600 dark:text-cyan-300">2. Tier 2 · Deadline</span>
                        <span className="font-semibold text-rose-600 dark:text-rose-400">High Priority</span>
                      </div>
                      <p className="mt-1 text-xs font-medium text-slate-900 dark:text-slate-100">
                        What exact calendar date is the festival launch target?
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white/70 p-3 dark:border-indigo-500/20 dark:bg-[#050812]">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono text-indigo-600 dark:text-indigo-300">3. Tier 3 · Budget Cap</span>
                        <span className="font-semibold text-amber-600 dark:text-amber-400">Medium Priority</span>
                      </div>
                      <p className="mt-1 text-xs font-medium text-slate-900 dark:text-slate-100">
                        Is ₹15,000 a firm ceiling or flexible target excluding hosting?
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-[#050812]">
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        Suppressed · Already Answered in Request
                      </div>
                      <p className="mt-1 text-xs text-slate-500 line-through dark:text-slate-400">
                        Who will supply the bakery logo?
                      </p>
                      <p className="mt-1 text-[11px] text-emerald-700 dark:text-emerald-400">
                        Already stated verbatim: “I will provide the logo.”
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-[#050812]">
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        Deduplicated · Jaccard Similarity Guard
                      </div>
                      <p className="mt-1 text-xs text-slate-500 line-through dark:text-slate-400">
                        When should the website go live before the festival?
                      </p>
                      <p className="mt-1 text-[11px] text-indigo-600 dark:text-indigo-300">
                        Merged into Tier 2 launch date question to keep client messages concise.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>

            {/* Bento Card 3 (Narrow - 5 cols): Scope Protection Engine Interactive Demo */}
            <motion.div
              {...revealProps}
              className="aurora-glass lg:col-span-5 flex flex-col justify-between rounded-2xl border border-slate-200 p-6 dark:border-indigo-500/25"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <span className="font-display">Scope Protection Engine</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setScopeSimulatedEdited((prev) => !prev)}
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-500/20 dark:text-cyan-300 cursor-pointer"
                  >
                    {scopeSimulatedEdited ? (
                      <>
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        <span>Restore Verified</span>
                      </>
                    ) : (
                      <span>Simulate Edit</span>
                    )}
                  </button>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Editing confirmed wording in the brief never preserves stale client support. Toggle above to watch
                  scope protection trigger:
                </p>

                <div
                  className={`mt-4 rounded-xl border p-4 transition-all ${
                    scopeSimulatedEdited
                      ? 'border-amber-500/60 bg-amber-500/10'
                      : 'border-emerald-500/40 bg-emerald-500/5'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono text-slate-500 dark:text-slate-400">Deliverable Field</span>
                    <span
                      className={`font-semibold ${
                        scopeSimulatedEdited
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {scopeSimulatedEdited ? 'Proposed change — needs confirmation' : 'Confirmed in request'}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-medium text-slate-900 dark:text-white">
                    {scopeSimulatedEdited
                      ? 'Build an admin dashboard with live inventory sync.'
                      : 'Display the bakery menu on the website.'}
                  </p>
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                    {scopeSimulatedEdited
                      ? 'Inherited quote “Show our menu” stripped automatically. Excluded from Confirmed Deliverables Checklist until client approves.'
                      : 'Verified verbatim quote: “Show our menu” · Eligible for Confirmed Deliverables Checklist.'}
                  </p>
                </div>
              </div>
            </motion.div>

            {/* Bento Card 4 (Wide - 7 cols): Ambiguity, Negation & Contradiction Guardrails */}
            <motion.div
              {...revealProps}
              className="aurora-glass lg:col-span-7 flex flex-col justify-between rounded-2xl border border-slate-200 p-6 dark:border-indigo-500/25"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    <span className="font-display">Ambiguity, Negation &amp; Contradiction Guardrails</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-0.5 dark:bg-slate-900">
                    {(
                      [
                        { id: 'negation', label: 'Negation' },
                        { id: 'timeline', label: 'Relative Date' },
                        { id: 'contradiction', label: 'Conflict' },
                        { id: 'missing', label: 'Missing Info' },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveGuardrail(item.id)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                          activeGuardrail === item.id
                            ? 'bg-white text-slate-900 shadow-sm dark:bg-indigo-600 dark:text-white'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-4 dark:border-indigo-500/20 dark:bg-[#050812]">
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">Client Input Phrase</div>
                    <p className="mt-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                      {activeGuardrail === 'negation' && '“We do not need online payments or a customer portal.”'}
                      {activeGuardrail === 'timeline' && '“Launch the redesigned dental site next month ASAP.”'}
                      {activeGuardrail === 'contradiction' &&
                        '“Build five core pages. Actually, keep it to three pages only.”'}
                      {activeGuardrail === 'missing' && '“Build an architect portfolio with project gallery.”'}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white/75 p-4 dark:border-indigo-500/20 dark:bg-[#090F22]">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono text-slate-500 dark:text-slate-400">Deterministic Outcome</span>
                      <span
                        className={`font-semibold ${
                          activeGuardrail === 'negation'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : activeGuardrail === 'missing'
                              ? 'text-rose-700 dark:text-rose-400'
                              : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {activeGuardrail === 'negation' && 'CONFIRMED · Exclusion'}
                        {activeGuardrail === 'timeline' && 'UNCLEAR · Unschedulable'}
                        {activeGuardrail === 'contradiction' && 'UNCLEAR · Contradiction'}
                        {activeGuardrail === 'missing' && 'MISSING · To be confirmed'}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {activeGuardrail === 'negation' &&
                        'Placed in Explicit Exclusions (Do not build) and blocked from the Confirmed Deliverables Checklist even if an LLM tries to emit it as a feature.'}
                      {activeGuardrail === 'timeline' &&
                        'Relative timelines without calendar dates are automatically demoted from CONFIRMED and never resolved silently against today’s date.'}
                      {activeGuardrail === 'contradiction' &&
                        'Both conflicting quotes (“five core pages” and “three pages only”) remain attached so you clarify page count before estimating.'}
                      {activeGuardrail === 'missing' &&
                        'Missing acceptance criteria and hosting ownership emit zero fabricated quotes and appear explicitly as To be confirmed in the brief and exports.'}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Operational Safeguards & Honest Disclosures */}
      <section id="safeguards" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <motion.div {...revealProps} className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Layers className="h-4 w-4 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
              <span className="font-display">Privacy, Security &amp; Honest Boundaries</span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Submitted project requests are sent from the server endpoint to Google Gemini for structured JSON
              extraction. Application state stays in browser memory with a one-click Clear Workspace control. We do not
              log raw client text or generated briefs on the server, and pasted client text is isolated as untrusted data
              against prompt injection.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Note: Avoid pasting confidential client credentials or personal data. Having no local database does not
              imply zero provider retention; provider caching and abuse-monitoring policies apply separately.
            </p>
          </div>

          <div className="aurora-glass lg:col-span-6 rounded-2xl border border-slate-200 p-6 dark:border-indigo-500/25">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span className="font-display">Operational Boundaries &amp; Quality Gates</span>
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Every request passes deterministic verification before reaching your draft brief:
            </p>
            <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-3 dark:border-indigo-500/20 dark:bg-[#050812]/80">
                <dt className="font-semibold text-slate-900 dark:text-white">Schema &amp; Quote Gate</dt>
                <dd className="mt-1 text-slate-600 dark:text-slate-400">
                  Zod schema checks and verbatim source matching block unverified claims.
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200 p-3 dark:border-indigo-500/20 dark:bg-[#050812]/80">
                <dt className="font-semibold text-slate-900 dark:text-white">Bounded Recovery</dt>
                <dd className="mt-1 text-slate-600 dark:text-slate-400">
                  At most one bounded repair pass; failed quotes are flagged rather than confirmed.
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200 p-3 dark:border-indigo-500/20 dark:bg-[#050812]/80">
                <dt className="font-semibold text-slate-900 dark:text-white">No Silent Additions</dt>
                <dd className="mt-1 text-slate-600 dark:text-slate-400">
                  Unresolved items stay marked To be confirmed across briefs and exports.
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200 p-3 dark:border-indigo-500/20 dark:bg-[#050812]/80">
                <dt className="font-semibold text-slate-900 dark:text-white">Focused Scope</dt>
                <dd className="mt-1 text-slate-600 dark:text-slate-400">
                  Designed for English-language website and digital-design requests up to 6,000 chars.
                </dd>
              </div>
            </dl>
            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={onStartAnalyze}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700 dark:text-cyan-300 dark:hover:text-cyan-200 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Launch Analysis Workspace</span>
              </button>
            </div>
          </div>
        </motion.div>
      </section>
    </div>
  );
}
