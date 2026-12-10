export type Classification = 'CONFIRMED' | 'UNCLEAR' | 'MISSING';

export type RequirementCategory =
  | 'objective'
  | 'deliverable'
  | 'functional'
  | 'design'
  | 'technical'
  | 'budget'
  | 'timeline'
  | 'audience'
  | 'content'
  | 'responsibility'
  | 'dependency'
  | 'exclusion'
  | 'acceptance';

export type ItemType =
  | 'objective'
  | 'deliverable'
  | 'constraint'
  | 'responsibility'
  | 'exclusion'
  | 'decision'
  | 'context';

export type AmbiguityType =
  | 'none'
  | 'vague_term'
  | 'unspecified_deadline'
  | 'conditional'
  | 'contradiction'
  | 'unclear_quantity'
  | 'approximate_budget'
  | 'unspecified_responsibility'
  | 'missing_acceptance'
  | 'negation'
  | 'undecided_dependency';

export type QuestionPriority = 'High' | 'Medium' | 'Low';

export type ReviewState = 'validated' | 'flagged_for_review';

export interface SourceSnapshot {
  sourceId: string;
  originalText: string;
  version: number;
  analyzedAt: string;
}

export interface TextSpan {
  start: number;
  end: number;
}

export interface EvidenceMatch {
  quote: string;
  matches: TextSpan[];
  selectedOccurrence: number;
}

export interface RequirementItem {
  id: string;
  category: RequirementCategory;
  itemType: ItemType;
  classification: Classification;
  statement: string;
  evidenceQuotes: string[];
  evidenceMatches: EvidenceMatch[];
  explanation: string;
  ambiguityType: AmbiguityType;
  relatedRequirementIds: string[];
  clarificationQuestionIds: string[];
  reviewState: ReviewState;
  reviewNote?: string;
}

export interface ClarificationQuestion {
  id: string;
  question: string;
  editedQuestion?: string;
  linkedRequirementIds: string[];
  priority: QuestionPriority;
  impactTier: 1 | 2 | 3 | 4 | 5;
  category: RequirementCategory;
  reason: string;
}

export interface RawAnalysisPayload {
  isProjectRequest: boolean;
  nonProjectMessage?: string;
  draftTitleSuggestion: string;
  projectSummary: string;
  requirements: Array<{
    id: string;
    category: RequirementCategory;
    itemType: ItemType;
    classification: Classification;
    statement: string;
    evidenceQuotes: string[];
    explanation: string;
    ambiguityType: AmbiguityType;
    relatedRequirementIds: string[];
    clarificationQuestionIds: string[];
  }>;
  questions: Array<{
    id: string;
    question: string;
    linkedRequirementIds: string[];
    priority: QuestionPriority;
    category: RequirementCategory;
    reason: string;
  }>;
}

export interface ValidationReport {
  passed: boolean;
  repairedAttempted: boolean;
  validQuoteCount: number;
  totalQuoteCount: number;
  flaggedItemIds: string[];
  demotedItemIds: string[];
  droppedDuplicateQuestionIds: string[];
  suppressedAnsweredQuestionIds: string[];
  issues: string[];
}

export interface QuotaFailureDetails {
  limitType: 'daily_quota' | 'rate_limit' | 'local_rate_limit';
  retryAfterSeconds?: number;
  retryDelayRaw?: string;
  quotaMetric?: string;
  quotaId?: string;
  affectedModels: string[];
  fallbackAttempted?: boolean;
}

export interface ValidatedAnalysis {
  source: SourceSnapshot;
  isProjectRequest: boolean;
  nonProjectMessage?: string;
  draftTitleSuggestion: string;
  projectSummary: string;
  requirements: RequirementItem[];
  questions: ClarificationQuestion[];
  validationReport: ValidationReport;
  mode: 'live_gemini' | 'demo_synthetic';
  modelIdentifier: string;
  promptVersion: string;
  fallbackFromModel?: string;
  fallbackReason?: string;
  analysisSource?: 'live_fresh' | 'session_cache' | 'offline_demo';
  cachedAt?: string;
}

export interface BriefEditableEntry {
  id: string;
  sourceRequirementId?: string;
  category: RequirementCategory;
  originalValue: string;
  currentValue: string;
  evidenceQuotes: string[];
  needsConfirmation: boolean;
  isUserAdded?: boolean;
  statusLabel: 'Confirmed in request' | 'To be confirmed' | 'Proposed change — needs confirmation' | 'Explicit exclusion';
}

export interface ChecklistTask {
  id: string;
  sourceRequirementId: string;
  originalText: string;
  currentText: string;
  evidenceQuotes: string[];
  reviewed: boolean;
  needsConfirmation: boolean;
}

export interface BriefSectionField {
  key: string;
  label: string;
  originalValue: string;
  currentValue: string;
  isConfirmedFromSource: boolean;
  evidenceQuotes: string[];
  needsConfirmation: boolean;
}

export interface ProjectBrief {
  sourceVersion: number;
  draftTitle: BriefSectionField;
  projectOverview: BriefSectionField;
  projectObjective: BriefSectionField;
  targetAudience: BriefSectionField;
  budget: BriefSectionField;
  timeline: BriefSectionField;
  confirmedScope: BriefEditableEntry[];
  functionalRequirements: BriefEditableEntry[];
  designRequirements: BriefEditableEntry[];
  deliverables: BriefEditableEntry[];
  explicitExclusions: BriefEditableEntry[];
  responsibilities: BriefEditableEntry[];
  dependencies: BriefEditableEntry[];
  acceptanceCriteria: BriefEditableEntry[];
  openDecisions: BriefEditableEntry[];
  confirmedChecklist: ChecklistTask[];
}

export interface AnalysisOverviewStats {
  confirmedCount: number;
  unclearCount: number;
  missingCount: number;
  contradictionCount: number;
  unresolvedHighPriorityCount: number;
  totalExtracted: number;
  briefFieldsPopulatedCount: number;
  briefFieldsTotalCount: number;
  proposedEditsCount: number;
}
