import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Mail, MessageSquare, RotateCcw } from 'lucide-react';
import { CATEGORY_LABELS } from '../shared/briefBuilder.ts';
import { exportClarificationQuestionsText } from '../shared/exporters.ts';
import { IMPACT_TIER_LABELS } from '../shared/questions.ts';
import type { ClarificationQuestion } from '../shared/types.ts';

interface ClarificationPanelProps {
  questions: ClarificationQuestion[];
  onEditQuestion: (questionId: string, nextText: string) => void;
  onRestoreQuestion: (questionId: string) => void;
  onJumpToRequirement: (reqId: string) => void;
  highlightedQuestionId: string | null;
}

export function ClarificationPanel({
  questions,
  onEditQuestion,
  onRestoreQuestion,
  onJumpToRequirement,
  highlightedQuestionId,
}: ClarificationPanelProps) {
  const [showAll, setShowAll] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [messageFormat, setMessageFormat] = useState<'whatsapp' | 'email'>('whatsapp');

  const topFive = questions.slice(0, 5);
  const remainingCount = Math.max(0, questions.length - 5);
  const visibleQuestions =
    showAll || (highlightedQuestionId && !topFive.some((q) => q.id === highlightedQuestionId))
      ? questions
      : topFive;

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  if (questions.length === 0) {
    return (
      <div className="aurora-glass rounded-2xl border border-slate-200 p-6 text-sm text-slate-600 dark:border-indigo-500/20 dark:text-slate-300">
        No unresolved clarification questions were generated for this request.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Transparent Ranking Header & Batch Copy */}
      <div className="aurora-glass rounded-2xl border border-slate-200 p-4 dark:border-indigo-500/25">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Prioritised Client Clarification Questions
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Ordered transparently by impact: 1. Project scope, 2. Feasible deadlines, 3. Budget &amp; dependencies,
              4. Responsibilities &amp; acceptance, 5. Preferences. Showing the first {Math.min(5, questions.length)}{' '}
              of {questions.length}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                copyText('all-whatsapp', exportClarificationQuestionsText(visibleQuestions, 'whatsapp'))
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-1.5 text-xs font-semibold text-white transition-all hover:from-indigo-500 hover:to-cyan-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedKey === 'all-whatsapp' ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copiedKey === 'all-whatsapp' ? 'Copied WhatsApp Draft' : 'Copy for WhatsApp'}</span>
            </button>
            <button
              type="button"
              onClick={() => copyText('all-email', exportClarificationQuestionsText(visibleQuestions, 'email'))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-indigo-500/25 dark:bg-[#090F22] dark:text-slate-100 dark:hover:border-cyan-400/50 cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedKey === 'all-email' ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              ) : (
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copiedKey === 'all-email' ? 'Copied Email Draft' : 'Copy for Email'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Question Cards */}
      <div className="space-y-3">
        {visibleQuestions.map((q, index) => {
          const activeText = q.editedQuestion ?? q.question;
          const isEdited = Boolean(q.editedQuestion && q.editedQuestion.trim() !== q.question.trim());
          const isHighlighted = highlightedQuestionId === q.id;
          const priorityColor =
            q.priority === 'High'
              ? 'text-rose-700 dark:text-rose-400'
              : q.priority === 'Medium'
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-slate-600 dark:text-slate-400';

          return (
            <article
              key={q.id}
              id={`question-card-${q.id}`}
              className={`aurora-glass rounded-2xl border p-4 transition-colors ${
                isHighlighted
                  ? 'border-cyan-400/80 ring-1 ring-cyan-400/50'
                  : 'border-slate-200 dark:border-indigo-500/20'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2 text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                    #{index + 1} · {q.id}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{IMPACT_TIER_LABELS[q.impactTier]}</span>
                  <span aria-hidden="true">·</span>
                  <span>{CATEGORY_LABELS[q.category]}</span>
                </div>
                <span className={`font-semibold ${priorityColor}`}>{q.priority} Priority</span>
              </div>

              {editingId === q.id ? (
                <div className="mt-2.5 space-y-2">
                  <label htmlFor={`edit-q-${q.id}`} className="sr-only">
                    Edit clarification question {q.id}
                  </label>
                  <textarea
                    id={`edit-q-${q.id}`}
                    rows={2}
                    value={activeText}
                    onChange={(e) => onEditQuestion(q.id, e.target.value)}
                    className="w-full rounded-xl border border-cyan-400 bg-slate-50 p-2.5 text-sm text-slate-900 focus:outline-none dark:bg-[#050812] dark:text-white"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                    >
                      Done
                    </button>
                    {isEdited && (
                      <button
                        type="button"
                        onClick={() => {
                          onRestoreQuestion(q.id);
                          setEditingId(null);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        <span>Restore original</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <p className="mt-2 font-display text-sm font-semibold leading-snug text-slate-900 dark:text-white">
                  {activeText}
                </p>
              )}

              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                <span className="font-medium text-slate-800 dark:text-slate-200">Why this matters:</span> {q.reason}
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs dark:border-indigo-500/15">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Resolves:</span>
                  {q.linkedRequirementIds.map((rid) => (
                    <button
                      key={rid}
                      type="button"
                      onClick={() => onJumpToRequirement(rid)}
                      className="font-mono font-medium text-indigo-600 hover:underline dark:text-cyan-300 cursor-pointer"
                    >
                      {rid}
                    </button>
                  ))}
                  {isEdited && <span className="font-medium text-amber-700 dark:text-amber-400">· Edited</span>}
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setEditingId(editingId === q.id ? null : q.id)}
                    className="font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                  >
                    {editingId === q.id ? 'Close' : 'Edit'}
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText(`q-${q.id}`, activeText)}
                    className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:text-indigo-700 dark:text-cyan-300 cursor-pointer"
                  >
                    {copiedKey === `q-${q.id}` ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Expand Remaining Questions */}
      {remainingCount > 0 && (
        <button
          type="button"
          onClick={() => setShowAll((prev) => !prev)}
          aria-expanded={showAll}
          className="aurora-glass flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-indigo-500/25 dark:text-slate-200 dark:hover:border-cyan-400/40 cursor-pointer"
        >
          {showAll ? (
            <>
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
              <span>Show only top 5 priority questions</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
              <span>View all remaining questions ({remainingCount} more)</span>
            </>
          )}
        </button>
      )}

      {/* Client-Friendly Message Preview */}
      <div className="aurora-glass rounded-2xl border border-slate-200 p-4 dark:border-indigo-500/25">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-slate-900 dark:text-white">
            Client Message Preview (Ready to paste — BriefReady never sends messages automatically)
          </div>
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#050812]">
            <button
              type="button"
              onClick={() => setMessageFormat('whatsapp')}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer ${
                messageFormat === 'whatsapp'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-indigo-600 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              WhatsApp
            </button>
            <button
              type="button"
              onClick={() => setMessageFormat('email')}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer ${
                messageFormat === 'email'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-indigo-600 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Email
            </button>
          </div>
        </div>
        <pre className="mt-3 whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 font-sans text-xs leading-relaxed text-slate-700 dark:border-indigo-500/20 dark:bg-[#050812] dark:text-slate-300">
          {exportClarificationQuestionsText(visibleQuestions, messageFormat)}
        </pre>
      </div>
    </div>
  );
}
