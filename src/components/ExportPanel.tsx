import { useState } from 'react';
import { Check, Copy, Download, Printer } from 'lucide-react';
import {
  exportClarificationQuestionsText,
  exportCompleteBriefMarkdown,
  exportConfirmedChecklistText,
  exportRequirementAnalysisMarkdown,
} from '../shared/exporters.ts';
import type { ProjectBrief, SourceSnapshot, ValidatedAnalysis } from '../shared/types.ts';

interface ExportPanelProps {
  brief: ProjectBrief;
  analysis: ValidatedAnalysis;
  source: SourceSnapshot;
}

export function ExportPanel({ brief, analysis, source }: ExportPanelProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const briefMarkdown = exportCompleteBriefMarkdown(brief, analysis, source);
  const checklistText = exportConfirmedChecklistText(brief);
  const questionsText = exportClarificationQuestionsText(analysis.questions, 'whatsapp');
  const analysisMarkdown = exportRequirementAnalysisMarkdown(analysis, source);

  const copyPayload = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // Ignore if clipboard blocked
    }
  };

  const downloadFile = (filename: string, content: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const slug =
    brief.draftTitle.currentValue
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'project-brief';

  const confirmedChecklist = brief.confirmedChecklist.filter((t) => !t.needsConfirmation);
  const proposedChecklist = brief.confirmedChecklist.filter((t) => t.needsConfirmation);

  return (
    <div className="space-y-4">
      <div className="aurora-glass rounded-2xl border border-slate-200 p-4 dark:border-indigo-500/25 no-print">
        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
          Copy &amp; Export Current Reviewed Output
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          All exports reflect your latest edits, preserve <strong>To be confirmed</strong> markers and{' '}
          <strong>Proposed change — needs confirmation</strong> labels, and never export unconfirmed user edits as
          client-approved scope.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => copyPayload('brief', briefMarkdown)}
            className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-900 transition-colors hover:border-cyan-400 hover:bg-cyan-50/50 dark:border-indigo-500/20 dark:bg-[#050812] dark:text-white dark:hover:border-cyan-400/60 cursor-pointer"
          >
            <span>Copy Complete Project Brief</span>
            {copiedId === 'brief' ? (
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 shrink-0">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Copied
              </span>
            ) : (
              <Copy className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => copyPayload('checklist', checklistText)}
            className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-900 transition-colors hover:border-cyan-400 hover:bg-cyan-50/50 dark:border-indigo-500/20 dark:bg-[#050812] dark:text-white dark:hover:border-cyan-400/60 cursor-pointer"
          >
            <span>Copy Confirmed Deliverables Checklist</span>
            {copiedId === 'checklist' ? (
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 shrink-0">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Copied
              </span>
            ) : (
              <Copy className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => copyPayload('questions', questionsText)}
            className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-900 transition-colors hover:border-cyan-400 hover:bg-cyan-50/50 dark:border-indigo-500/20 dark:bg-[#050812] dark:text-white dark:hover:border-cyan-400/60 cursor-pointer"
          >
            <span>Copy Client Clarification Questions</span>
            {copiedId === 'questions' ? (
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 shrink-0">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Copied
              </span>
            ) : (
              <Copy className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => copyPayload('analysis', analysisMarkdown)}
            className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-900 transition-colors hover:border-cyan-400 hover:bg-cyan-50/50 dark:border-indigo-500/20 dark:bg-[#050812] dark:text-white dark:hover:border-cyan-400/60 cursor-pointer"
          >
            <span>Copy Requirement Analysis</span>
            {copiedId === 'analysis' ? (
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 shrink-0">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Copied
              </span>
            ) : (
              <Copy className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-slate-200 pt-4 dark:border-indigo-500/20">
          <button
            type="button"
            onClick={() => downloadFile(`${slug}.md`, briefMarkdown, 'text/markdown;charset=utf-8')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:from-indigo-500 hover:to-cyan-500 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download Markdown (.md)</span>
          </button>

          <button
            type="button"
            onClick={() => downloadFile(`${slug}.txt`, `${briefMarkdown}\n\n${questionsText}`, 'text/plain;charset=utf-8')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-indigo-500/25 dark:bg-[#0B1124] dark:text-slate-100 dark:hover:border-cyan-400/50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download Plain Text (.txt)</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-indigo-500/25 dark:bg-[#0B1124] dark:text-slate-100 dark:hover:border-cyan-400/50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Print / Save as PDF</span>
          </button>
        </div>
      </div>

      {/* Screen Markdown Preview */}
      <div className="aurora-glass rounded-2xl border border-slate-200 p-4 dark:border-indigo-500/25 no-print">
        <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          Document Export Preview (Markdown)
        </div>
        <pre
          data-testid="export-markdown-preview"
          className="mt-2.5 max-h-[380px] overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-[11px] leading-relaxed text-slate-800 dark:border-indigo-500/20 dark:bg-[#050812] dark:text-slate-200"
        >
          {briefMarkdown}
        </pre>
      </div>

      {/* Print-Ready Structured Layout */}
      <article className="hidden print:block space-y-5 text-slate-900">
        <header className="border-b border-slate-300 pb-3">
          <p className="text-xs text-slate-500">BriefReady Project Brief · Snapshot v{source.version}</p>
          <h1 className="text-2xl font-bold">{brief.draftTitle.currentValue}</h1>
          <p className="mt-1 text-xs text-slate-600">
            Note: “Confirmed in request” reflects statements in the supplied client message, not formal contract
            approval or technical feasibility.
          </p>
        </header>

        <section className="space-y-2 text-sm">
          <h2 className="text-base font-bold">Core Project Parameters</h2>
          <p>
            <strong>Objective:</strong> {brief.projectObjective.currentValue}
            {brief.projectObjective.needsConfirmation ? ' [Proposed change — needs confirmation]' : ''}
          </p>
          <p>
            <strong>Target Audience:</strong> {brief.targetAudience.currentValue}
            {brief.targetAudience.needsConfirmation ? ' [Proposed change — needs confirmation]' : ''}
          </p>
          <p>
            <strong>Budget:</strong> {brief.budget.currentValue}
            {brief.budget.needsConfirmation ? ' [Proposed change — needs confirmation]' : ''}
          </p>
          <p>
            <strong>Timeline:</strong> {brief.timeline.currentValue}
            {brief.timeline.needsConfirmation ? ' [Proposed change — needs confirmation]' : ''}
          </p>
        </section>

        <section className="space-y-2 text-sm">
          <h2 className="text-base font-bold">Confirmed Deliverables Checklist</h2>
          <ul className="list-disc pl-5 space-y-1">
            {confirmedChecklist.length > 0 ? (
              confirmedChecklist.map((t) => (
                <li key={t.id}>
                  [{t.reviewed ? 'Reviewed' : 'Pending Review'}] {t.currentText} (Quote: “{t.evidenceQuotes[0] ?? ''}”)
                </li>
              ))
            ) : (
              <li>No confirmed deliverables.</li>
            )}
          </ul>
          {proposedChecklist.length > 0 && (
            <div className="pt-2">
              <h3 className="text-sm font-semibold">Proposed Changes (Needs Confirmation)</h3>
              <ul className="list-disc pl-5 space-y-1">
                {proposedChecklist.map((t) => (
                  <li key={t.id}>[Proposed change — needs confirmation] {t.currentText}</li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="space-y-2 text-sm">
          <h2 className="text-base font-bold">Open Decisions (To be confirmed)</h2>
          <ul className="list-disc pl-5 space-y-1">
            {brief.openDecisions.map((d) => (
              <li key={d.id}>{d.currentValue}</li>
            ))}
          </ul>
        </section>

        <section className="space-y-2 text-sm">
          <h2 className="text-base font-bold">Original Client Request</h2>
          <blockquote className="border border-slate-300 p-3 text-xs whitespace-pre-wrap">
            {source.originalText}
          </blockquote>
        </section>
      </article>
    </div>
  );
}
