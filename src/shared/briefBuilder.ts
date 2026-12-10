import type {
  AnalysisOverviewStats,
  BriefEditableEntry,
  BriefSectionField,
  ChecklistTask,
  ProjectBrief,
  RequirementCategory,
  RequirementItem,
  ValidatedAnalysis,
} from './types.ts';

export const TO_BE_CONFIRMED = 'To be confirmed';

function normalizeForEditCheck(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Conservatively treats any substantive text edit (beyond whitespace/formatting)
 * as a proposed change requiring client confirmation.
 */
export function isSubstantiveEdit(originalText: string, editedText: string): boolean {
  return normalizeForEditCheck(originalText) !== normalizeForEditCheck(editedText);
}

function makeField(
  key: string,
  label: string,
  reqs: RequirementItem[],
  fallbackText: string = TO_BE_CONFIRMED
): BriefSectionField {
  const confirmed = reqs.filter((r) => r.classification === 'CONFIRMED' && r.reviewState === 'validated');
  if (confirmed.length > 0) {
    const value = confirmed.map((r) => r.statement).join(' ');
    const quotes = confirmed.flatMap((r) => r.evidenceQuotes);
    return {
      key,
      label,
      originalValue: value,
      currentValue: value,
      isConfirmedFromSource: true,
      evidenceQuotes: quotes,
      needsConfirmation: false,
    };
  }

  return {
    key,
    label,
    originalValue: fallbackText,
    currentValue: fallbackText,
    isConfirmedFromSource: false,
    evidenceQuotes: [],
    needsConfirmation: false,
  };
}

function toBriefEntry(req: RequirementItem): BriefEditableEntry {
  if (req.itemType === 'exclusion' || req.category === 'exclusion') {
    return {
      id: `entry-${req.id}`,
      sourceRequirementId: req.id,
      category: req.category,
      originalValue: req.statement,
      currentValue: req.statement,
      evidenceQuotes: req.evidenceQuotes,
      needsConfirmation: false,
      statusLabel: req.classification === 'CONFIRMED' ? 'Explicit exclusion' : 'To be confirmed',
    };
  }

  const isConfirmed = req.classification === 'CONFIRMED' && req.reviewState === 'validated';
  return {
    id: `entry-${req.id}`,
    sourceRequirementId: req.id,
    category: req.category,
    originalValue: req.statement,
    currentValue: req.statement,
    evidenceQuotes: isConfirmed ? req.evidenceQuotes : req.evidenceQuotes,
    needsConfirmation: false,
    statusLabel: isConfirmed ? 'Confirmed in request' : 'To be confirmed',
  };
}

/**
 * Programmatically builds the structured ProjectBrief strictly from validated requirement records.
 * Never performs a second unrestricted AI call and never promotes UNCLEAR/MISSING/EXCLUSION items into confirmed scope.
 */
export function buildBriefFromAnalysis(analysis: ValidatedAnalysis): ProjectBrief {
  const reqs = analysis.requirements;

  const objectiveReqs = reqs.filter((r) => r.category === 'objective' || r.itemType === 'objective');
  const audienceReqs = reqs.filter((r) => r.category === 'audience');
  const budgetReqs = reqs.filter((r) => r.category === 'budget');
  const timelineReqs = reqs.filter((r) => r.category === 'timeline');

  const confirmedScope = reqs
    .filter(
      (r) =>
        r.classification === 'CONFIRMED' &&
        r.reviewState === 'validated' &&
        r.itemType !== 'exclusion' &&
        r.category !== 'exclusion'
    )
    .map(toBriefEntry);

  const functionalRequirements = reqs
    .filter((r) => r.category === 'functional' && r.itemType !== 'exclusion')
    .map(toBriefEntry);

  const designRequirements = reqs
    .filter((r) => r.category === 'design' && r.itemType !== 'exclusion')
    .map(toBriefEntry);

  const deliverables = reqs
    .filter(
      (r) =>
        (r.category === 'deliverable' || r.itemType === 'deliverable') &&
        r.itemType !== 'exclusion' &&
        r.category !== 'exclusion'
    )
    .map(toBriefEntry);

  const explicitExclusions = reqs
    .filter((r) => r.itemType === 'exclusion' || r.category === 'exclusion')
    .map(toBriefEntry);

  const responsibilities = reqs
    .filter((r) => r.category === 'responsibility' || r.category === 'content' || r.itemType === 'responsibility')
    .map(toBriefEntry);

  const dependencies = reqs
    .filter((r) => r.category === 'dependency' || r.category === 'technical')
    .map(toBriefEntry);

  const acceptanceCriteria = reqs
    .filter((r) => r.category === 'acceptance')
    .map(toBriefEntry);

  const openDecisions = reqs
    .filter((r) => r.classification === 'UNCLEAR' || r.classification === 'MISSING' || r.reviewState === 'flagged_for_review')
    .map(toBriefEntry);

  // Confirmed Deliverables Checklist: ONLY validated CONFIRMED non-exclusion deliverables/functional/objective work items
  const confirmedChecklist: ChecklistTask[] = reqs
    .filter(
      (r) =>
        r.classification === 'CONFIRMED' &&
        r.reviewState === 'validated' &&
        r.itemType !== 'exclusion' &&
        r.category !== 'exclusion' &&
        (r.itemType === 'deliverable' || r.itemType === 'objective' || r.category === 'deliverable' || r.category === 'functional')
    )
    .map((r) => ({
      id: `chk-${r.id}`,
      sourceRequirementId: r.id,
      originalText: r.statement,
      currentText: r.statement,
      evidenceQuotes: r.evidenceQuotes,
      reviewed: false,
      needsConfirmation: false,
    }));

  // Draft title is explicitly treated as an unconfirmed suggestion
  const draftTitle: BriefSectionField = {
    key: 'draftTitle',
    label: 'Draft Project Title (Suggested — not client-confirmed)',
    originalValue: analysis.draftTitleSuggestion,
    currentValue: analysis.draftTitleSuggestion,
    isConfirmedFromSource: false,
    evidenceQuotes: [],
    needsConfirmation: false,
  };

  // Overview derived purely from confirmed items + explicit count of open decisions
  const confirmedSummaryLines = confirmedScope.map((c) => c.currentValue);
  const overviewText =
    confirmedSummaryLines.length > 0
      ? `${confirmedSummaryLines.join(' ')} (${openDecisions.length} open ${openDecisions.length === 1 ? 'decision remains' : 'decisions remain'} to be confirmed.)`
      : TO_BE_CONFIRMED;

  const projectOverview: BriefSectionField = {
    key: 'projectOverview',
    label: 'Project Overview',
    originalValue: overviewText,
    currentValue: overviewText,
    isConfirmedFromSource: confirmedSummaryLines.length > 0,
    evidenceQuotes: [],
    needsConfirmation: false,
  };

  // Budget & timeline preserve confirmed qualifiers or show To be confirmed (+ unclear note if mentioned vaguely)
  const budgetField = makeField('budget', 'Budget', budgetReqs);
  if (!budgetField.isConfirmedFromSource && budgetReqs.length > 0) {
    const vagueNote = `${TO_BE_CONFIRMED} — ${budgetReqs.map((b) => b.statement).join(' ')}`;
    budgetField.originalValue = vagueNote;
    budgetField.currentValue = vagueNote;
  }

  const timelineField = makeField('timeline', 'Timeline & Launch Date', timelineReqs);
  if (!timelineField.isConfirmedFromSource && timelineReqs.length > 0) {
    const vagueNote = `${TO_BE_CONFIRMED} — ${timelineReqs.map((t) => t.statement).join(' ')}`;
    timelineField.originalValue = vagueNote;
    timelineField.currentValue = vagueNote;
  }

  return {
    sourceVersion: analysis.source.version,
    draftTitle,
    projectOverview,
    projectObjective: makeField('projectObjective', 'Project Objective', objectiveReqs),
    targetAudience: makeField('targetAudience', 'Target Audience', audienceReqs),
    budget: budgetField,
    timeline: timelineField,
    confirmedScope,
    functionalRequirements,
    designRequirements,
    deliverables,
    explicitExclusions,
    responsibilities,
    dependencies,
    acceptanceCriteria,
    openDecisions,
    confirmedChecklist,
  };
}

/**
 * Scope Protection Engine:
 * Editing a brief field's substantive content marks it "Proposed change — needs confirmation"
 * and removes inherited client evidence quotes.
 */
export function updateBriefFieldWithScopeProtection(
  field: BriefSectionField,
  newValue: string
): BriefSectionField {
  const changed = isSubstantiveEdit(field.originalValue, newValue);
  return {
    ...field,
    currentValue: newValue,
    needsConfirmation: changed,
    evidenceQuotes: changed ? [] : field.evidenceQuotes,
  };
}

export function restoreBriefField(field: BriefSectionField): BriefSectionField {
  return {
    ...field,
    currentValue: field.originalValue,
    needsConfirmation: false,
  };
}

/**
 * Scope Protection Engine for list entries (e.g. confirmed scope, deliverables, etc.)
 * If edited, removes inherited evidence quotes and marks "Proposed change — needs confirmation".
 */
export function updateBriefEntryWithScopeProtection(
  entry: BriefEditableEntry,
  newValue: string,
  originalReqEvidence: string[] = []
): BriefEditableEntry {
  const changed = isSubstantiveEdit(entry.originalValue, newValue);
  if (changed) {
    return {
      ...entry,
      currentValue: newValue,
      needsConfirmation: true,
      evidenceQuotes: [],
      statusLabel: 'Proposed change — needs confirmation',
    };
  }
  return {
    ...entry,
    currentValue: newValue,
    needsConfirmation: false,
    evidenceQuotes: originalReqEvidence.length > 0 ? originalReqEvidence : entry.evidenceQuotes,
    statusLabel:
      entry.statusLabel === 'Explicit exclusion'
        ? 'Explicit exclusion'
        : entry.sourceRequirementId && originalReqEvidence.length > 0
          ? 'Confirmed in request'
          : 'To be confirmed',
  };
}

export function updateChecklistTaskWithScopeProtection(
  task: ChecklistTask,
  newText: string,
  originalReqEvidence: string[] = []
): ChecklistTask {
  const changed = isSubstantiveEdit(task.originalText, newText);
  return {
    ...task,
    currentText: newText,
    needsConfirmation: changed,
    evidenceQuotes: changed ? [] : originalReqEvidence,
  };
}

export function addProposedChecklistTask(text: string): ChecklistTask {
  const trimmed = text.trim();
  return {
    id: `chk-user-${Date.now()}`,
    sourceRequirementId: 'USER_ADDED',
    originalText: '',
    currentText: trimmed,
    evidenceQuotes: [],
    reviewed: false,
    needsConfirmation: true,
  };
}

export function computeOverviewStats(
  analysis: ValidatedAnalysis,
  brief: ProjectBrief
): AnalysisOverviewStats {
  const reqs = analysis.requirements;
  const confirmedCount = reqs.filter((r) => r.classification === 'CONFIRMED').length;
  const unclearCount = reqs.filter((r) => r.classification === 'UNCLEAR').length;
  const missingCount = reqs.filter((r) => r.classification === 'MISSING').length;
  const contradictionCount = reqs.filter((r) => r.ambiguityType === 'contradiction').length;

  const unresolvedReqIds = new Set(
    reqs
      .filter((r) => r.classification === 'UNCLEAR' || r.classification === 'MISSING')
      .map((r) => r.id)
  );
  const unresolvedHighPriorityCount = analysis.questions.filter(
    (q) => q.priority === 'High' && q.linkedRequirementIds.some((id) => unresolvedReqIds.has(id))
  ).length;

  // Brief fields populated count (transparently measured over the 8 core brief dimensions)
  const coreFieldChecks = [
    brief.projectObjective.isConfirmedFromSource,
    brief.targetAudience.isConfirmedFromSource,
    brief.deliverables.some((d) => d.statusLabel === 'Confirmed in request'),
    brief.functionalRequirements.some((f) => f.statusLabel === 'Confirmed in request'),
    brief.designRequirements.some((d) => d.statusLabel === 'Confirmed in request'),
    brief.budget.isConfirmedFromSource,
    brief.timeline.isConfirmedFromSource,
    brief.acceptanceCriteria.some((a) => a.statusLabel === 'Confirmed in request'),
  ];
  const briefFieldsPopulatedCount = coreFieldChecks.filter(Boolean).length;

  const proposedFieldEdits = [
    brief.draftTitle,
    brief.projectOverview,
    brief.projectObjective,
    brief.targetAudience,
    brief.budget,
    brief.timeline,
  ].filter((f) => f.needsConfirmation).length;

  const proposedListEdits = [
    ...brief.confirmedScope,
    ...brief.functionalRequirements,
    ...brief.designRequirements,
    ...brief.deliverables,
    ...brief.explicitExclusions,
    ...brief.responsibilities,
    ...brief.dependencies,
    ...brief.acceptanceCriteria,
  ].filter((e) => e.needsConfirmation).length;

  const proposedChecklistEdits = brief.confirmedChecklist.filter((c) => c.needsConfirmation).length;

  return {
    confirmedCount,
    unclearCount,
    missingCount,
    contradictionCount,
    unresolvedHighPriorityCount,
    totalExtracted: reqs.length,
    briefFieldsPopulatedCount,
    briefFieldsTotalCount: coreFieldChecks.length,
    proposedEditsCount: proposedFieldEdits + proposedListEdits + proposedChecklistEdits,
  };
}

export const CATEGORY_LABELS: Record<RequirementCategory, string> = {
  objective: 'Objective',
  deliverable: 'Deliverable',
  functional: 'Functional',
  design: 'Design',
  technical: 'Technical',
  budget: 'Budget',
  timeline: 'Timeline',
  audience: 'Audience',
  content: 'Content',
  responsibility: 'Responsibility',
  dependency: 'Dependency',
  exclusion: 'Exclusion',
  acceptance: 'Acceptance',
};
