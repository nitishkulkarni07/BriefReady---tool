import { Cpu, Database, FlaskConical, Info, RefreshCw } from 'lucide-react';
import type { AnalysisOverviewStats, ValidatedAnalysis } from '../shared/types.ts';

interface AnalysisOverviewProps {
  analysis: ValidatedAnalysis;
  stats: AnalysisOverviewStats;
  onRefreshFreshAnalysis?: () => void;
  isAnalyzing?: boolean;
}

export function AnalysisOverview({
  analysis,
  stats,
  onRefreshFreshAnalysis,
  isAnalyzing = false,
}: AnalysisOverviewProps) {
  const total = Math.max(1, stats.totalExtracted);
  const confirmedPct = (stats.confirmedCount / total) * 100;
  const unclearPct = (stats.unclearCount / total) * 100;
  const missingPct = (stats.missingCount / total) * 100;

  const isOfflineDemo = analysis.mode === 'demo_synthetic';
  const isCached = !isOfflineDemo && analysis.analysisSource === 'session_cache';

  return (
    <section
      aria-label="Requirement analysis overview"
      className="aurora-glass rounded-2xl border border-slate-200 p-4 dark:border-indigo-500/25 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Requirement Overview · {analysis.draftTitleSuggestion}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Evidence checked: {analysis.validationReport.validQuoteCount}/{analysis.validationReport.totalQuoteCount}{' '}
            verbatim quotes verified
            {analysis.validationReport.repairedAttempted ? ' · 1 repair pass executed' : ''}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
            {isOfflineDemo ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/35 bg-violet-500/10 px-2 py-0.5 font-medium text-violet-800 dark:text-violet-300">
                <FlaskConical className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Offline Demo · Synthetic Dataset ({analysis.modelIdentifier})</span>
              </span>
            ) : isCached ? (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-medium text-amber-800 dark:text-amber-300">
                  <Database className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Session Cache · Model: {analysis.modelIdentifier}</span>
                </span>
                {onRefreshFreshAnalysis && (
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={onRefreshFreshAnalysis}
                    className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline disabled:opacity-50 dark:text-cyan-300 cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    <span>Run Fresh AI Analysis</span>
                  </button>
                )}
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2 py-0.5 font-medium text-indigo-800 dark:text-cyan-300">
                <Cpu className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>
                  Live AI · Model: {analysis.modelIdentifier}
                  {analysis.fallbackFromModel ? ` (fallback from ${analysis.fallbackFromModel})` : ''}
                </span>
              </span>
            )}
          </div>
        </div>
        <div className="text-xs font-medium text-slate-600 dark:text-cyan-300 tabular-nums">
          Core brief fields confirmed: {stats.briefFieldsPopulatedCount} / {stats.briefFieldsTotalCount}
        </div>
      </div>

      {/* Real Metric Grid */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-3 py-2.5">
          <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">Confirmed</div>
          <div className="mt-0.5 font-mono text-xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {stats.confirmedCount}
          </div>
        </div>
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 px-3 py-2.5">
          <div className="text-[11px] font-medium text-amber-700 dark:text-amber-400">Unclear</div>
          <div className="mt-0.5 font-mono text-xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {stats.unclearCount}
          </div>
        </div>
        <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 px-3 py-2.5">
          <div className="text-[11px] font-medium text-rose-700 dark:text-rose-400">Missing</div>
          <div className="mt-0.5 font-mono text-xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {stats.missingCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 px-3 py-2.5 dark:border-indigo-500/20 dark:bg-[#050812]/70">
          <div className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Contradictions</div>
          <div className="mt-0.5 font-mono text-xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {stats.contradictionCount}
          </div>
        </div>
        <div className="col-span-2 sm:col-span-1 rounded-xl border border-violet-500/25 bg-violet-500/5 px-3 py-2.5">
          <div className="text-[11px] font-medium text-violet-700 dark:text-violet-400">High-Priority Qs</div>
          <div className="mt-0.5 font-mono text-xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {stats.unresolvedHighPriorityCount}
          </div>
        </div>
      </div>

      {/* Requirement Coverage Bar */}
      <div className="mt-3.5">
        <div
          aria-label="Requirement classification breakdown bar"
          className="flex h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#050812]"
        >
          {confirmedPct > 0 && (
            <div
              style={{ width: `${confirmedPct}%` }}
              className="bg-emerald-600 dark:bg-emerald-500 transition-all"
              title={`Confirmed: ${stats.confirmedCount}`}
            />
          )}
          {unclearPct > 0 && (
            <div
              style={{ width: `${unclearPct}%` }}
              className="bg-amber-500 transition-all"
              title={`Unclear: ${stats.unclearCount}`}
            />
          )}
          {missingPct > 0 && (
            <div
              style={{ width: `${missingPct}%` }}
              className="bg-rose-600 dark:bg-rose-500 transition-all"
              title={`Missing: ${stats.missingCount}`}
            />
          )}
        </div>
      </div>

      {/* Honest Completeness & Meaning Disclosure */}
      <div className="mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Confirmed means explicitly stated in the supplied request—not formal client approval, feasibility, or full
          specification. Core field count checks 8 key dimensions (objective, audience, deliverables, functional, design,
          budget, timeline, acceptance criteria).
        </span>
      </div>
    </section>
  );
}
