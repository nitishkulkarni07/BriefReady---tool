import { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, HelpCircle, Quote, ShieldAlert } from 'lucide-react';
import { CATEGORY_LABELS } from '../shared/briefBuilder.ts';
import type { Classification, RequirementCategory, RequirementItem } from '../shared/types.ts';

interface RequirementListProps {
  requirements: RequirementItem[];
  activeRequirementId: string | null;
  onSelectEvidence: (reqId: string, quote: string, occurrenceIndex: number) => void;
  onJumpToQuestion: (questionId: string) => void;
}

const AMBIGUITY_LABELS: Record<RequirementItem['ambiguityType'], string> = {
  none: '',
  vague_term: 'Vague wording',
  unspecified_deadline: 'Unspecified deadline',
  conditional: 'Conditional scope',
  contradiction: 'Contradiction',
  unclear_quantity: 'Unclear quantity/structure',
  approximate_budget: 'Approximate budget',
  unspecified_responsibility: 'Unspecified ownership',
  missing_acceptance: 'Missing acceptance criteria',
  negation: 'Explicit exclusion / negation',
  undecided_dependency: 'Undecided dependency',
};

export function RequirementList({
  requirements,
  activeRequirementId,
  onSelectEvidence,
  onJumpToQuestion,
}: RequirementListProps) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | Classification>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | RequirementCategory>('ALL');

  const availableCategories = useMemo(() => {
    const set = new Set<RequirementCategory>();
    requirements.forEach((r) => set.add(r.category));
    return Array.from(set);
  }, [requirements]);

  const filtered = useMemo(() => {
    return requirements.filter((r) => {
      if (statusFilter !== 'ALL' && r.classification !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && r.category !== categoryFilter) return false;
      return true;
    });
  }, [requirements, statusFilter, categoryFilter]);

  const counts = useMemo(
    () => ({
      ALL: requirements.length,
      CONFIRMED: requirements.filter((r) => r.classification === 'CONFIRMED').length,
      UNCLEAR: requirements.filter((r) => r.classification === 'UNCLEAR').length,
      MISSING: requirements.filter((r) => r.classification === 'MISSING').length,
    }),
    [requirements]
  );

  return (
    <div className="space-y-4">
      {/* Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter requirements by classification"
          className="aurora-glass flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 p-1 dark:border-indigo-500/20"
        >
          {(['ALL', 'CONFIRMED', 'UNCLEAR', 'MISSING'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              aria-pressed={statusFilter === status}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
                statusFilter === status
                  ? 'bg-slate-900 text-white shadow-sm dark:bg-indigo-600 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {status === 'ALL'
                ? `All (${counts.ALL})`
                : status === 'CONFIRMED'
                  ? `Confirmed (${counts.CONFIRMED})`
                  : status === 'UNCLEAR'
                    ? `Unclear (${counts.UNCLEAR})`
                    : `Missing (${counts.MISSING})`}
            </button>
          ))}
        </div>

        <div>
          <label htmlFor="req-category-filter" className="sr-only">
            Filter by category
          </label>
          <select
            id="req-category-filter"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | RequirementCategory)}
            className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-indigo-500/25 dark:bg-[#090F22] dark:text-slate-200"
          >
            <option value="ALL">All Categories</option>
            {availableCategories.map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Requirement Cards */}
      {filtered.length === 0 ? (
        <div className="aurora-glass rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-indigo-500/20 dark:text-slate-400">
          No requirements match the selected status and category filters.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((req) => {
            const isActive = activeRequirementId === req.id;
            const statusTextColor =
              req.classification === 'CONFIRMED'
                ? 'text-emerald-700 dark:text-emerald-400'
                : req.classification === 'UNCLEAR'
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-rose-700 dark:text-rose-400';

            const StatusIcon =
              req.classification === 'CONFIRMED'
                ? CheckCircle2
                : req.classification === 'UNCLEAR'
                  ? AlertCircle
                  : HelpCircle;

            return (
              <article
                key={req.id}
                id={`req-card-${req.id}`}
                className={`aurora-glass rounded-2xl border p-4 transition-all duration-200 ${
                  isActive
                    ? 'border-cyan-400/80 ring-1 ring-cyan-400/50 shadow-lg shadow-cyan-500/10'
                    : 'border-slate-200 hover:border-slate-300 dark:border-indigo-500/20 dark:hover:border-indigo-400/45'
                }`}
              >
                {/* Unboxed metadata header with explicit text status */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2 text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{req.id}</span>
                    <span aria-hidden="true">·</span>
                    <span>{CATEGORY_LABELS[req.category]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{req.itemType}</span>
                    {req.ambiguityType !== 'none' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-amber-700 dark:text-amber-400">
                          {AMBIGUITY_LABELS[req.ambiguityType]}
                        </span>
                      </>
                    )}
                  </div>

                  <div className={`inline-flex items-center gap-1.5 font-semibold ${statusTextColor}`}>
                    <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{req.classification}</span>
                  </div>
                </div>

                {/* Animated active evidence trace bar */}
                {isActive && (
                  <div className="mt-2.5 flex items-center gap-2" aria-hidden="true">
                    <div className="h-0.5 flex-1 rounded-full aurora-beam-line" />
                    <span className="font-mono text-[10px] text-cyan-600 dark:text-cyan-300">
                      Active Source Trace
                    </span>
                  </div>
                )}

                {/* Statement */}
                <h3 className="mt-2 font-display text-sm font-semibold leading-snug text-slate-900 dark:text-white">
                  {req.statement}
                </h3>

                {/* Review Flag Warning */}
                {req.reviewState === 'flagged_for_review' && req.reviewNote && (
                  <div className="mt-2 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                    <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{req.reviewNote}</span>
                  </div>
                )}

                {/* Evidence Quotations or Explicit Absence */}
                <div className="mt-2.5">
                  {req.classification === 'MISSING' ? (
                    <div className="text-xs italic text-rose-700 dark:text-rose-300">
                      Not stated in the request.
                    </div>
                  ) : req.evidenceQuotes.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {req.evidenceQuotes.map((quote, qIdx) => {
                        const matchInfo = req.evidenceMatches.find((m) => m.quote === quote);
                        const occCount = matchInfo?.matches.length ?? 1;
                        return (
                          <button
                            key={qIdx}
                            type="button"
                            onClick={() => onSelectEvidence(req.id, quote, 0)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-xs text-slate-800 transition-colors hover:border-cyan-400 hover:bg-cyan-50/60 dark:border-indigo-500/25 dark:bg-[#050812] dark:text-slate-200 dark:hover:border-cyan-400/60 dark:hover:bg-indigo-950/40 cursor-pointer"
                          >
                            <Quote className="h-3 w-3 shrink-0 text-indigo-600 dark:text-cyan-400" aria-hidden="true" />
                            <span>“{quote}”</span>
                            {occCount > 1 && (
                              <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                                ({occCount} matches)
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-xs text-amber-700 dark:text-amber-300">
                      No verified source quotation matched verbatim.
                    </div>
                  )}
                </div>

                {/* Explanation */}
                <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{req.explanation}</p>

                {/* Linked Clarification Questions */}
                {req.clarificationQuestionIds.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2 text-xs dark:border-indigo-500/15">
                    <span className="text-slate-500 dark:text-slate-400">Linked questions:</span>
                    {req.clarificationQuestionIds.map((qId) => (
                      <button
                        key={qId}
                        type="button"
                        onClick={() => onJumpToQuestion(qId)}
                        className="font-mono font-medium text-indigo-600 hover:underline dark:text-cyan-300 cursor-pointer"
                      >
                        {qId}
                      </button>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Evidence note: An exact quotation proves where the words appear in the client request, not that the AI’s
        interpretation is guaranteed accurate. Review flagged and unclear items directly against the source.
      </p>
    </div>
  );
}
