import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  FlaskConical,
  Loader2,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { EXAMPLE_PRESETS } from '../shared/sampleData.ts';
import type {
  Classification,
  RequirementItem,
  SourceSnapshot,
  TextSpan,
} from '../shared/types.ts';
import { MAX_INPUT_CHARS } from '../shared/validation.ts';

export type AnalysisPhase = 'idle' | 'preparing' | 'awaiting_model' | 'building_brief';

export interface ActiveHighlight {
  requirementId: string;
  classification: Classification;
  quote: string;
  spans: TextSpan[];
  selectedOccurrence: number;
}

interface SourcePanelProps {
  requestText: string;
  onChangeRequestText: (value: string) => void;
  analyzedSource: SourceSnapshot | null;
  isStale: boolean;
  isAnalyzing: boolean;
  analysisPhase: AnalysisPhase;
  onAnalyze: () => void;
  onCancelAnalyze: () => void;
  onLoadExample: (text: string, autoAnalyze?: boolean) => void;
  onOpenOfflineDemo?: (presetId: string) => void;
  onClearWorkspace: () => void;
  activeHighlight: ActiveHighlight | null;
  onChangeHighlightOccurrence: (nextIndex: number) => void;
  allAnalyzedRequirements: RequirementItem[];
  onSelectRequirementFromSource: (reqId: string) => void;
  validationError: string | null;
}

const LOADING_STAGE_COPY: Array<{
  key: Exclude<AnalysisPhase, 'idle'>;
  label: string;
}> = [
  { key: 'preparing', label: 'Locking immutable source snapshot' },
  { key: 'awaiting_model', label: 'Running Gemini structured extraction' },
  { key: 'building_brief', label: 'Validating evidence spans & building brief' },
];

export function SourcePanel({
  requestText,
  onChangeRequestText,
  analyzedSource,
  isStale,
  isAnalyzing,
  analysisPhase,
  onAnalyze,
  onCancelAnalyze,
  onLoadExample,
  onOpenOfflineDemo,
  onClearWorkspace,
  activeHighlight,
  onChangeHighlightOccurrence,
  allAnalyzedRequirements,
  onSelectRequirementFromSource,
  validationError,
}: SourcePanelProps) {
  const [viewMode, setViewMode] = useState<'edit' | 'inspect'>('edit');
  const [selectedPreset, setSelectedPreset] = useState<string>('bakery-demo');
  const activeMarkRef = useRef<HTMLElement | null>(null);

  // Switch automatically to inspect view when a quote highlight is triggered
  useEffect(() => {
    if (activeHighlight && analyzedSource && !isStale) {
      setViewMode('inspect');
    }
  }, [activeHighlight, analyzedSource, isStale]);

  // Switch to inspect when fresh analysis arrives, or back to edit when cleared
  useEffect(() => {
    if (analyzedSource && !isStale) {
      setViewMode('inspect');
    } else if (!analyzedSource) {
      setViewMode('edit');
    }
  }, [analyzedSource, isStale]);

  // Scroll active highlighted quotation smoothly into view
  useEffect(() => {
    if (viewMode === 'inspect' && activeMarkRef.current) {
      activeMarkRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeHighlight, viewMode]);

  const charCount = requestText.length;
  const isOverLimit = charCount > MAX_INPUT_CHARS;
  const isEmpty = requestText.trim().length === 0;

  const renderHighlightedSource = () => {
    if (!analyzedSource) return null;
    const text = analyzedSource.originalText;

    if (activeHighlight && activeHighlight.spans.length > 0) {
      const targetSpans = activeHighlight.spans;
      const segments: Array<{ text: string; isTarget: boolean; occurrenceIndex?: number }> = [];
      let cursor = 0;

      const sorted = [...targetSpans].sort((a, b) => a.start - b.start);
      sorted.forEach((span, occIdx) => {
        if (span.start > cursor) {
          segments.push({ text: text.slice(cursor, span.start), isTarget: false });
        }
        segments.push({
          text: text.slice(span.start, span.end),
          isTarget: true,
          occurrenceIndex: occIdx,
        });
        cursor = span.end;
      });
      if (cursor < text.length) {
        segments.push({ text: text.slice(cursor), isTarget: false });
      }

      const highlightColor =
        activeHighlight.classification === 'CONFIRMED'
          ? 'bg-emerald-500/25 text-emerald-950 ring-2 ring-emerald-500/75 dark:bg-emerald-500/30 dark:text-emerald-100'
          : 'bg-amber-500/25 text-amber-950 ring-2 ring-amber-500/75 dark:bg-amber-500/30 dark:text-amber-100';

      const secondaryColor =
        activeHighlight.classification === 'CONFIRMED'
          ? 'bg-emerald-500/15 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200'
          : 'bg-amber-500/15 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200';

      return (
        <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-200">
          {segments.map((seg, i) => {
            if (!seg.isTarget) return <span key={i}>{seg.text}</span>;
            const isSelectedOccurrence = seg.occurrenceIndex === activeHighlight.selectedOccurrence;
            return (
              <mark
                key={i}
                ref={isSelectedOccurrence ? activeMarkRef : undefined}
                onClick={() => {
                  if (typeof seg.occurrenceIndex === 'number') {
                    onChangeHighlightOccurrence(seg.occurrenceIndex);
                  }
                }}
                className={`rounded px-1 py-0.5 transition-all cursor-pointer ${
                  isSelectedOccurrence ? `${highlightColor} evidence-focus-ring font-medium` : secondaryColor
                }`}
              >
                {seg.text}
              </mark>
            );
          })}
        </div>
      );
    }

    const allSpans: Array<{ start: number; end: number; reqId: string; classification: Classification }> = [];
    for (const req of allAnalyzedRequirements) {
      if (req.classification === 'MISSING') continue;
      for (const em of req.evidenceMatches) {
        for (const sp of em.matches) {
          allSpans.push({
            start: sp.start,
            end: sp.end,
            reqId: req.id,
            classification: req.classification,
          });
        }
      }
    }
    allSpans.sort((a, b) => a.start - b.start || b.end - b.start - (a.end - a.start));

    const nonOverlapping: typeof allSpans = [];
    let lastEnd = 0;
    for (const sp of allSpans) {
      if (sp.start >= lastEnd) {
        nonOverlapping.push(sp);
        lastEnd = sp.end;
      }
    }

    const parts: Array<{ text: string; span?: (typeof nonOverlapping)[number] }> = [];
    let pos = 0;
    for (const sp of nonOverlapping) {
      if (sp.start > pos) parts.push({ text: text.slice(pos, sp.start) });
      parts.push({ text: text.slice(sp.start, sp.end), span: sp });
      pos = sp.end;
    }
    if (pos < text.length) parts.push({ text: text.slice(pos) });

    return (
      <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-200">
        {parts.map((part, i) => {
          if (!part.span) return <span key={i}>{part.text}</span>;
          const sp = part.span;
          const cls =
            sp.classification === 'CONFIRMED'
              ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-950 dark:text-emerald-200 border-b border-emerald-500/55'
              : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-950 dark:text-amber-200 border-b border-amber-500/55';
          return (
            <button
              key={i}
              type="button"
              onClick={() => onSelectRequirementFromSource(sp.reqId)}
              title={`Inspect ${sp.reqId} (${sp.classification})`}
              className={`inline text-left rounded-t px-0.5 transition-colors cursor-pointer ${cls}`}
            >
              {part.text}
            </button>
          );
        })}
      </div>
    );
  };

  const activePhaseIndex = LOADING_STAGE_COPY.findIndex((s) => s.key === analysisPhase);

  return (
    <section
      aria-label="Original project request and evidence inspector"
      className="aurora-glass min-w-0 flex flex-col rounded-2xl border border-slate-200 dark:border-indigo-500/25"
    >
      {/* Header & Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-indigo-500/20">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Original Client Request
          </h2>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>English-language scope</span>
            <span aria-hidden="true">·</span>
            {analyzedSource ? (
              <span className="font-mono tabular-nums text-indigo-600 dark:text-cyan-300">
                Snapshot v{analyzedSource.version}
              </span>
            ) : (
              <span>Not yet analysed</span>
            )}
          </div>
        </div>

        {analyzedSource && (
          <div
            role="tablist"
            aria-label="Source panel mode"
            className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#050812]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'inspect'}
              onClick={() => setViewMode('inspect')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'inspect'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-indigo-600 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Evidence View</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'edit'}
              onClick={() => setViewMode('edit')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'edit'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-indigo-600 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit Source</span>
            </button>
          </div>
        )}
      </div>

      {/* Stale Analysis Banner */}
      {isStale && analyzedSource && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>
              <strong>Analysis outdated:</strong> source text changed since Snapshot v{analyzedSource.version}.
              Reanalyse to refresh requirements and evidence links.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onChangeRequestText(analyzedSource.originalText)}
            className="inline-flex items-center gap-1 font-semibold underline hover:no-underline cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Revert to v{analyzedSource.version}</span>
          </button>
        </div>
      )}

      {/* Animated Active Evidence Connection Bar */}
      {viewMode === 'inspect' && activeHighlight && !isStale && (
        <div className="border-b border-cyan-500/25 bg-cyan-50/70 px-4 py-2.5 text-xs text-slate-900 dark:bg-indigo-950/40 dark:text-cyan-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Search className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-cyan-400" aria-hidden="true" />
              <span className="truncate">
                Tracing <strong>{activeHighlight.requirementId}</strong>: “{activeHighlight.quote}”
              </span>
            </div>
            {activeHighlight.spans.length > 1 && (
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-mono tabular-nums text-[11px]">
                  Occurrence {activeHighlight.selectedOccurrence + 1} / {activeHighlight.spans.length}
                </span>
                <button
                  type="button"
                  aria-label="Previous matching occurrence"
                  onClick={() =>
                    onChangeHighlightOccurrence(
                      (activeHighlight.selectedOccurrence - 1 + activeHighlight.spans.length) %
                        activeHighlight.spans.length
                    )
                  }
                  className="rounded border border-cyan-400/50 p-0.5 hover:bg-cyan-500/15 dark:border-cyan-500/40 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Next matching occurrence"
                  onClick={() =>
                    onChangeHighlightOccurrence(
                      (activeHighlight.selectedOccurrence + 1) % activeHighlight.spans.length
                    )
                  }
                  className="rounded border border-cyan-400/50 p-0.5 hover:bg-cyan-500/15 dark:border-cyan-500/40 cursor-pointer"
                >
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
          <div aria-hidden="true" className="mt-2 h-0.5 w-full rounded-full aurora-beam-line" />
        </div>
      )}

      {/* Editor or Evidence Highlighter Body */}
      <div className="p-4">
        {viewMode === 'inspect' && analyzedSource && !isStale ? (
          <div
            data-testid="evidence-source-view"
            className="min-h-[240px] max-h-[420px] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/90 p-4 dark:border-indigo-500/20 dark:bg-[#050812]"
          >
            {renderHighlightedSource()}
          </div>
        ) : (
          <div>
            <label htmlFor="client-request-input" className="sr-only">
              Paste client project request
            </label>
            <textarea
              id="client-request-input"
              value={requestText}
              onChange={(e) => onChangeRequestText(e.target.value)}
              rows={10}
              placeholder="Paste one client email, WhatsApp message, or project request here..."
              aria-describedby="request-char-counter privacy-disclosure"
              className="w-full resize-y rounded-xl border border-slate-300 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-indigo-500/25 dark:bg-[#050812] dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>
        )}

        {/* Character Counter & Helper Text */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div id="request-char-counter" className="font-mono text-xs tabular-nums">
            <span
              className={
                isOverLimit
                  ? 'font-semibold text-rose-600 dark:text-rose-400'
                  : 'text-slate-500 dark:text-slate-400'
              }
            >
              {charCount.toLocaleString()} / {MAX_INPUT_CHARS.toLocaleString()} characters
            </span>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {viewMode === 'inspect' && analyzedSource && !isStale
              ? 'Click any underlined phrase or requirement card to trace evidence'
              : 'Original text is preserved as an immutable reference'}
          </div>
        </div>

        {validationError && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-rose-500/40 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:bg-rose-950/30 dark:text-rose-200"
          >
            {validationError}
          </div>
        )}

        {/* Primary & Secondary Workspace Controls */}
        <div className="mt-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onAnalyze}
                disabled={isAnalyzing || isEmpty || isOverLimit}
                aria-busy={isAnalyzing}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/25 transition-all hover:from-indigo-500 hover:to-cyan-500 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isAnalyzing ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {isAnalyzing
                    ? 'Analysing…'
                    : isStale
                      ? 'Reanalyse Request'
                      : 'Analyse Request'}
                </span>
              </button>

              {isAnalyzing && (
                <button
                  type="button"
                  onClick={onCancelAnalyze}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-600/10 px-3 py-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-600/20 dark:text-rose-300 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cancel</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onClearWorkspace}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-indigo-500/25 dark:bg-[#0B1124] dark:text-slate-300 dark:hover:border-indigo-400/50 dark:hover:bg-[#111936] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear Workspace</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full">
            <label htmlFor="example-preset-select" className="sr-only">
              Select example project request
            </label>
            <select
              id="example-preset-select"
              value={selectedPreset}
              onChange={(e) => setSelectedPreset(e.target.value)}
              disabled={isAnalyzing}
              className="min-w-0 flex-1 truncate rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 disabled:opacity-50 dark:border-indigo-500/25 dark:bg-[#050812] dark:text-slate-200"
            >
              {EXAMPLE_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => {
                const preset = EXAMPLE_PRESETS.find((p) => p.id === selectedPreset) ?? EXAMPLE_PRESETS[0];
                onLoadExample(preset.text, false);
              }}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-indigo-500/25 dark:bg-[#0B1124] dark:text-slate-100 dark:hover:border-cyan-400/50 dark:hover:bg-[#111936] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Load Example
            </button>
            {onOpenOfflineDemo && (
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => onOpenOfflineDemo(selectedPreset)}
                title="Open Offline Demonstration Mode using predefined synthetic data (no live AI call)"
                className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/50 bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-900 transition-colors hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-violet-500/40 dark:bg-violet-950/35 dark:text-violet-200 dark:hover:border-violet-400 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Offline Demo</span>
              </button>
            )}
          </div>
        </div>

        {/* Real Event-Driven Analysis Loading Stages */}
        {isAnalyzing && (
          <div
            role="status"
            aria-live="polite"
            className="mt-4 space-y-2.5 rounded-xl border border-indigo-500/30 bg-indigo-50/80 p-3.5 text-xs text-indigo-950 dark:bg-[#090F22] dark:text-indigo-100"
          >
            <div className="h-1 w-full overflow-hidden rounded-full bg-indigo-500/20">
              <div className="h-full w-full aurora-beam-line" />
            </div>
            <div className="space-y-1.5">
              {LOADING_STAGE_COPY.map((stage, idx) => {
                const isDone = activePhaseIndex > idx;
                const isCurrent = activePhaseIndex === idx;
                return (
                  <div
                    key={stage.key}
                    className={`flex items-center gap-2 ${
                      isCurrent
                        ? 'font-semibold text-indigo-700 dark:text-cyan-300'
                        : isDone
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-500'
                    }`}
                  >
                    {isCurrent ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                    ) : isDone ? (
                      <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <span className="inline-block h-3.5 w-3.5 text-center font-mono text-[10px]">·</span>
                    )}
                    <span>{stage.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Privacy Disclosure */}
        <p id="privacy-disclosure" className="mt-4 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Privacy notice: Submitted text is sent to Google Gemini for structured extraction. Remove confidential client
          details before submitting. State stays in browser memory only; provider data-handling policies apply
          separately.
        </p>
      </div>
    </section>
  );
}
