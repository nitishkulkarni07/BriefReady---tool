import { useState } from 'react';
import { CheckSquare, Plus, RotateCcw, ShieldAlert, Square } from 'lucide-react';
import type {
  BriefEditableEntry,
  BriefSectionField,
  ChecklistTask,
  ProjectBrief,
  RequirementItem,
} from '../shared/types.ts';
import { TO_BE_CONFIRMED } from '../shared/briefBuilder.ts';

interface BriefEditorPanelProps {
  brief: ProjectBrief;
  requirements: RequirementItem[];
  onUpdateField: (
    fieldKey: 'draftTitle' | 'projectOverview' | 'projectObjective' | 'targetAudience' | 'budget' | 'timeline',
    value: string
  ) => void;
  onRestoreField: (
    fieldKey: 'draftTitle' | 'projectOverview' | 'projectObjective' | 'targetAudience' | 'budget' | 'timeline'
  ) => void;
  onUpdateEntry: (sectionKey: keyof ProjectBrief, entryId: string, value: string) => void;
  onRestoreEntry: (sectionKey: keyof ProjectBrief, entryId: string) => void;
  onToggleChecklistReviewed: (taskId: string) => void;
  onUpdateChecklistText: (taskId: string, newText: string) => void;
  onRestoreChecklistTask: (taskId: string) => void;
  onAddProposedChecklistTask: (text: string) => void;
}

export function BriefEditorPanel({
  brief,
  onUpdateField,
  onRestoreField,
  onUpdateEntry,
  onRestoreEntry,
  onToggleChecklistReviewed,
  onUpdateChecklistText,
  onRestoreChecklistTask,
  onAddProposedChecklistTask,
}: BriefEditorPanelProps) {
  const [newTaskInput, setNewTaskInput] = useState('');
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);

  const coreFields: Array<{
    key: 'draftTitle' | 'projectOverview' | 'projectObjective' | 'targetAudience' | 'budget' | 'timeline';
    field: BriefSectionField;
  }> = [
    { key: 'draftTitle', field: brief.draftTitle },
    { key: 'projectOverview', field: brief.projectOverview },
    { key: 'projectObjective', field: brief.projectObjective },
    { key: 'targetAudience', field: brief.targetAudience },
    { key: 'budget', field: brief.budget },
    { key: 'timeline', field: brief.timeline },
  ];

  const listSections: Array<{
    key:
      | 'confirmedScope'
      | 'deliverables'
      | 'functionalRequirements'
      | 'designRequirements'
      | 'explicitExclusions'
      | 'responsibilities'
      | 'dependencies'
      | 'acceptanceCriteria'
      | 'openDecisions';
    title: string;
    entries: BriefEditableEntry[];
  }> = [
    { key: 'confirmedScope', title: 'Confirmed Scope', entries: brief.confirmedScope },
    { key: 'deliverables', title: 'Deliverables', entries: brief.deliverables },
    { key: 'functionalRequirements', title: 'Functional Requirements', entries: brief.functionalRequirements },
    { key: 'designRequirements', title: 'Design Requirements', entries: brief.designRequirements },
    { key: 'explicitExclusions', title: 'Explicit Exclusions (Do not build)', entries: brief.explicitExclusions },
    { key: 'responsibilities', title: 'Responsibilities & Content Ownership', entries: brief.responsibilities },
    { key: 'dependencies', title: 'Dependencies & Technical Constraints', entries: brief.dependencies },
    { key: 'acceptanceCriteria', title: 'Acceptance Criteria', entries: brief.acceptanceCriteria },
    { key: 'openDecisions', title: 'Open Decisions (Unresolved)', entries: brief.openDecisions },
  ];

  const confirmedTasks = brief.confirmedChecklist.filter((t) => !t.needsConfirmation);
  const proposedTasks = brief.confirmedChecklist.filter((t) => t.needsConfirmation);

  return (
    <div className="space-y-5">
      {/* Scope Protection Notice */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-indigo-500/30 bg-indigo-50/80 p-3.5 text-xs leading-relaxed text-indigo-950 dark:bg-indigo-950/30 dark:text-indigo-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-cyan-400" aria-hidden="true" />
        <div>
          <strong>Scope Protection Engine active:</strong> Editing the wording of any confirmed requirement clears its
          inherited client quote, marks it <strong>Proposed change — needs confirmation</strong>, and excludes it from
          the confirmed deliverables checklist until approved by the client.
        </div>
      </div>

      {/* Core Brief Fields */}
      <div className="aurora-glass rounded-2xl border border-slate-200 p-4 dark:border-indigo-500/25">
        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
          Core Project Brief Fields
        </h3>
        <div className="mt-3 space-y-3.5">
          {coreFields.map(({ key, field }) => {
            const isUnconfirmed = !field.isConfirmedFromSource && !field.needsConfirmation;
            return (
              <div key={key} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <label htmlFor={`brief-field-${key}`} className="font-semibold text-slate-700 dark:text-slate-200">
                    {field.label}
                  </label>
                  <div className="flex items-center gap-2">
                    {field.needsConfirmation ? (
                      <span className="font-semibold text-amber-700 dark:text-amber-400">
                        Proposed change — needs confirmation
                      </span>
                    ) : field.isConfirmedFromSource ? (
                      <span className="font-medium text-emerald-700 dark:text-emerald-400">Confirmed in request</span>
                    ) : key === 'draftTitle' ? (
                      <span className="text-slate-500 dark:text-slate-400">Draft suggestion</span>
                    ) : (
                      <span className="font-medium text-rose-700 dark:text-rose-400">{TO_BE_CONFIRMED}</span>
                    )}

                    {field.needsConfirmation && (
                      <button
                        type="button"
                        onClick={() => onRestoreField(key)}
                        className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline dark:text-cyan-300 cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        <span>Restore original</span>
                      </button>
                    )}
                  </div>
                </div>

                <textarea
                  id={`brief-field-${key}`}
                  rows={key === 'projectOverview' ? 3 : 2}
                  value={field.currentValue}
                  onChange={(e) => onUpdateField(key, e.target.value)}
                  className={`w-full rounded-xl border px-3 py-2 text-sm leading-relaxed focus:border-cyan-400 focus:outline-none ${
                    field.needsConfirmation
                      ? 'border-amber-500/60 bg-amber-50/40 text-slate-900 dark:bg-amber-950/15 dark:text-white'
                      : isUnconfirmed
                        ? 'border-slate-200 bg-slate-50 text-slate-700 dark:border-indigo-500/20 dark:bg-[#050812] dark:text-slate-300'
                        : 'border-slate-300 bg-white text-slate-900 dark:border-indigo-500/25 dark:bg-[#050812] dark:text-slate-100'
                  }`}
                />

                {!field.needsConfirmation && field.evidenceQuotes.length > 0 && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Evidence: {field.evidenceQuotes.map((q) => `“${q}”`).join(', ')}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Confirmed Deliverables Checklist */}
      <div className="aurora-glass rounded-2xl border border-slate-200 p-4 dark:border-indigo-500/25">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Confirmed Deliverables Checklist ({confirmedTasks.length})
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Only explicitly supported implementation tasks appear here. Checking a box marks internal review only—not
              formal client contract approval.
            </p>
          </div>
        </div>

        <div className="mt-3 space-y-2">
          {confirmedTasks.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-indigo-500/20 dark:bg-[#050812] dark:text-slate-400">
              No confirmed deliverables remain in this checklist (either none were explicitly confirmed or edited items
              moved to proposed changes below).
            </div>
          ) : (
            confirmedTasks.map((task: ChecklistTask) => (
              <div
                key={task.id}
                className="rounded-xl border border-slate-200 p-3 dark:border-indigo-500/20 dark:bg-[#050812]/60"
              >
                <div className="flex items-start gap-2.5">
                  <button
                    type="button"
                    aria-label={
                      task.reviewed ? `Unmark reviewed: ${task.currentText}` : `Mark reviewed: ${task.currentText}`
                    }
                    onClick={() => onToggleChecklistReviewed(task.id)}
                    className="mt-0.5 text-slate-600 hover:text-cyan-500 dark:text-slate-400 dark:hover:text-cyan-400 cursor-pointer"
                  >
                    {task.reviewed ? (
                      <CheckSquare className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    ) : (
                      <Square className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>

                  <div className="flex-1 min-w-0">
                    {editingTaskId === task.id ? (
                      <div className="space-y-2">
                        <label htmlFor={`chk-edit-${task.id}`} className="sr-only">
                          Edit deliverable task
                        </label>
                        <input
                          id={`chk-edit-${task.id}`}
                          type="text"
                          value={task.currentText}
                          onChange={(e) => onUpdateChecklistText(task.id, e.target.value)}
                          className="w-full rounded-lg border border-cyan-400 bg-slate-50 px-2.5 py-1.5 text-sm text-slate-900 dark:bg-[#050812] dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => setEditingTaskId(null)}
                          className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                        >
                          Done
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`text-sm font-medium ${
                              task.reviewed
                                ? 'text-slate-500 line-through dark:text-slate-400'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {task.currentText}
                          </span>
                          <button
                            type="button"
                            onClick={() => setEditingTaskId(task.id)}
                            className="text-xs font-medium text-indigo-600 hover:underline dark:text-cyan-300 cursor-pointer"
                          >
                            Edit task
                          </button>
                        </div>
                        {task.evidenceQuotes.length > 0 && (
                          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                            Confirmed by: “{task.evidenceQuotes[0]}”
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Proposed Checklist Changes */}
        {proposedTasks.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-slate-200 pt-3 dark:border-indigo-500/20">
            <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">
              Proposed Checklist Additions / Edits — Needs Confirmation (Excluded from Confirmed Scope)
            </div>
            {proposedTasks.map((task) => (
              <div
                key={task.id}
                className="rounded-xl border border-amber-500/40 bg-amber-50/50 p-3 dark:bg-amber-950/20"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-amber-800 dark:text-amber-300">
                    Proposed change — needs confirmation
                  </span>
                  {task.originalText && (
                    <button
                      type="button"
                      onClick={() => {
                        onRestoreChecklistTask(task.id);
                        setEditingTaskId(null);
                      }}
                      className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline dark:text-cyan-300 cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>Restore original</span>
                    </button>
                  )}
                </div>

                {editingTaskId === task.id ? (
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      type="text"
                      aria-label="Edit proposed checklist task"
                      value={task.currentText}
                      onChange={(e) => onUpdateChecklistText(task.id, e.target.value)}
                      className="flex-1 rounded-lg border border-cyan-400 bg-white px-2.5 py-1.5 text-sm text-slate-900 dark:bg-[#050812] dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setEditingTaskId(null)}
                      className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                ) : (
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-900 dark:text-white">{task.currentText}</span>
                    <button
                      type="button"
                      onClick={() => setEditingTaskId(task.id)}
                      className="text-xs font-medium text-indigo-600 hover:underline dark:text-cyan-300 cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>
                )}

                {task.originalText && (
                  <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Original confirmed wording: “{task.originalText}” (inherited quote removed)
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Add Proposed Task Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newTaskInput.trim()) return;
            onAddProposedChecklistTask(newTaskInput);
            setNewTaskInput('');
          }}
          className="mt-3 flex flex-wrap items-center gap-2"
        >
          <label htmlFor="add-proposed-task" className="sr-only">
            Add proposed deliverable for client confirmation
          </label>
          <input
            id="add-proposed-task"
            type="text"
            value={newTaskInput}
            onChange={(e) => setNewTaskInput(e.target.value)}
            placeholder="Add a proposed task (marked as needs confirmation)..."
            className="flex-1 min-w-[200px] rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 dark:border-indigo-500/25 dark:bg-[#050812] dark:text-white"
          />
          <button
            type="submit"
            disabled={!newTaskInput.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50 dark:border-indigo-500/25 dark:bg-[#0B1124] dark:text-slate-100 dark:hover:border-cyan-400/50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Proposed Task</span>
          </button>
        </form>
      </div>

      {/* Detailed Structured Sections */}
      <div className="grid gap-4 md:grid-cols-2">
        {listSections.map((section) => (
          <div
            key={section.key}
            className="aurora-glass rounded-2xl border border-slate-200 p-4 dark:border-indigo-500/25"
          >
            <h4 className="font-display text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300">
              {section.title}
            </h4>
            {section.entries.length === 0 ? (
              <p className="mt-2 text-xs italic text-slate-500 dark:text-slate-400">{TO_BE_CONFIRMED}</p>
            ) : (
              <div className="mt-2.5 space-y-2.5">
                {section.entries.map((entry) => (
                  <div
                    key={entry.id}
                    className={`rounded-xl border p-2.5 text-xs ${
                      entry.needsConfirmation
                        ? 'border-amber-500/50 bg-amber-50/40 dark:bg-amber-950/15'
                        : 'border-slate-200 dark:border-indigo-500/20 dark:bg-[#050812]/60'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span
                        className={`font-semibold ${
                          entry.needsConfirmation
                            ? 'text-amber-700 dark:text-amber-400'
                            : entry.statusLabel === 'Confirmed in request'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : entry.statusLabel === 'Explicit exclusion'
                                ? 'text-violet-700 dark:text-violet-400'
                                : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {entry.statusLabel}
                      </span>

                      <div className="flex items-center gap-2">
                        {entry.needsConfirmation && (
                          <button
                            type="button"
                            onClick={() => {
                              onRestoreEntry(section.key, entry.id);
                              setEditingEntryId(null);
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline dark:text-cyan-300 cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" aria-hidden="true" />
                            <span>Restore</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingEntryId(editingEntryId === entry.id ? null : entry.id)}
                          className="text-[11px] font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                        >
                          {editingEntryId === entry.id ? 'Done' : 'Edit'}
                        </button>
                      </div>
                    </div>

                    {editingEntryId === entry.id ? (
                      <textarea
                        rows={2}
                        aria-label={`Edit ${section.title} item`}
                        value={entry.currentValue}
                        onChange={(e) => onUpdateEntry(section.key, entry.id, e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-cyan-400 bg-white p-2 text-xs text-slate-900 dark:bg-[#050812] dark:text-white"
                      />
                    ) : (
                      <p className="mt-1 text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                        {entry.currentValue}
                      </p>
                    )}

                    {!entry.needsConfirmation && entry.evidenceQuotes.length > 0 && (
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        Quote: “{entry.evidenceQuotes[0]}”
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
