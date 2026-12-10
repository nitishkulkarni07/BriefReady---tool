import { z } from 'zod';
import type {
  AmbiguityType,
  Classification,
  ClarificationQuestion,
  EvidenceMatch,
  ItemType,
  RawAnalysisPayload,
  RequirementCategory,
  RequirementItem,
  SourceSnapshot,
  TextSpan,
  ValidatedAnalysis,
  ValidationReport,
} from './types.ts';
import { processAndRankQuestions } from './questions.ts';

export const MAX_INPUT_CHARS = 6000;
export const PROMPT_VERSION = 'briefready-prompt-v1.2';

export const ClassificationSchema = z.enum(['CONFIRMED', 'UNCLEAR', 'MISSING']);

export const RequirementCategorySchema = z.enum([
  'objective',
  'deliverable',
  'functional',
  'design',
  'technical',
  'budget',
  'timeline',
  'audience',
  'content',
  'responsibility',
  'dependency',
  'exclusion',
  'acceptance',
]);

export const ItemTypeSchema = z.enum([
  'objective',
  'deliverable',
  'constraint',
  'responsibility',
  'exclusion',
  'decision',
  'context',
]);

export const AmbiguityTypeSchema = z.enum([
  'none',
  'vague_term',
  'unspecified_deadline',
  'conditional',
  'contradiction',
  'unclear_quantity',
  'approximate_budget',
  'unspecified_responsibility',
  'missing_acceptance',
  'negation',
  'undecided_dependency',
]);

export const QuestionPrioritySchema = z.enum(['High', 'Medium', 'Low']);

export const RawRequirementSchema = z.object({
  id: z.string().min(1).max(32),
  category: RequirementCategorySchema,
  itemType: ItemTypeSchema,
  classification: ClassificationSchema,
  statement: z.string().min(3).max(500),
  evidenceQuotes: z.array(z.string().min(1).max(600)).max(6),
  explanation: z.string().min(3).max(600),
  ambiguityType: AmbiguityTypeSchema,
  relatedRequirementIds: z.array(z.string().max(32)).max(12),
  clarificationQuestionIds: z.array(z.string().max(32)).max(8),
});

export const RawQuestionSchema = z.object({
  id: z.string().min(1).max(32),
  question: z.string().min(5).max(400),
  linkedRequirementIds: z.array(z.string().min(1).max(32)).min(1).max(8),
  priority: QuestionPrioritySchema,
  category: RequirementCategorySchema,
  reason: z.string().min(5).max(400),
});

export const RawAnalysisSchema = z.object({
  isProjectRequest: z.boolean(),
  nonProjectMessage: z.string().max(400).optional(),
  draftTitleSuggestion: z.string().min(1).max(160),
  projectSummary: z.string().min(1).max(1200),
  requirements: z.array(RawRequirementSchema).max(45),
  questions: z.array(RawQuestionSchema).max(25),
});

/**
 * Programmatically locates every exact occurrence of a quote in the immutable source text.
 * Never trusts character offsets produced by an LLM.
 */
export function findExactQuoteSpans(sourceText: string, quote: string): TextSpan[] {
  if (!quote || !sourceText) return [];
  const spans: TextSpan[] = [];
  let cursor = 0;
  while (cursor <= sourceText.length - quote.length) {
    const idx = sourceText.indexOf(quote, cursor);
    if (idx === -1) break;
    spans.push({ start: idx, end: idx + quote.length });
    cursor = idx + Math.max(1, quote.length);
  }
  return spans;
}

const NEGATION_PATTERN = /\b(do not|don't|dont|no need|not required|without|exclude|excluded|skip|never|no online)\b/i;
const STATEMENT_EXCLUSION_PATTERN = /\b(exclude|excluded|not needed|not required|do not|don't|no |without|omit)\b/i;
const CONDITIONAL_PATTERN = /\b(if it is easy|if easy|if possible|maybe|might|optional|nice to have|depending on|if time permits|if budget allows|if feasible)\b/i;
const RELATIVE_TIMELINE_PATTERN = /\b(asap|soon|quickly|before the festival|next week|this month|urgent|right away|at the earliest)\b/i;
const EXPLICIT_DATE_PATTERN = /\b(\d{1,2}[\/-]\d{1,2}(?:[\/-]\d{2,4})?|\d{4}|january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)\b/i;
const APPROX_BUDGET_PATTERN = /\b(around|approx|approximately|roughly|about|~)\b/i;
const STRICT_CEILING_PATTERN = /\b(firm maximum|strict maximum|hard cap|exact budget|fixed price)\b/i;

export interface ValidationOutcome {
  validated: ValidatedAnalysis;
  needsRepair: boolean;
  repairReasons: string[];
}

export function validateAndGroundAnalysis(params: {
  rawInput: unknown;
  source: SourceSnapshot;
  mode: 'live_gemini' | 'demo_synthetic';
  modelIdentifier: string;
  promptVersion?: string;
  repairedAttempted?: boolean;
}): ValidationOutcome {
  const {
    rawInput,
    source,
    mode,
    modelIdentifier,
    promptVersion = PROMPT_VERSION,
    repairedAttempted = false,
  } = params;

  const parsed = RawAnalysisSchema.safeParse(rawInput);
  if (!parsed.success) {
    const issueMsgs = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
    const emptyReport: ValidationReport = {
      passed: false,
      repairedAttempted,
      validQuoteCount: 0,
      totalQuoteCount: 0,
      flaggedItemIds: [],
      demotedItemIds: [],
      droppedDuplicateQuestionIds: [],
      suppressedAnsweredQuestionIds: [],
      issues: issueMsgs,
    };
    return {
      needsRepair: !repairedAttempted,
      repairReasons: issueMsgs,
      validated: {
        source,
        isProjectRequest: false,
        nonProjectMessage: 'Structured analysis output failed schema validation.',
        draftTitleSuggestion: 'Unvalidated Draft',
        projectSummary: 'Analysis output could not be validated against the BriefReady schema.',
        requirements: [],
        questions: [],
        validationReport: emptyReport,
        mode,
        modelIdentifier,
        promptVersion,
      },
    };
  }

  const data: RawAnalysisPayload = parsed.data;
  const repairReasons: string[] = [];
  const issues: string[] = [];
  const flaggedItemIds: string[] = [];
  const demotedItemIds: string[] = [];

  if (!data.isProjectRequest) {
    const report: ValidationReport = {
      passed: true,
      repairedAttempted,
      validQuoteCount: 0,
      totalQuoteCount: 0,
      flaggedItemIds: [],
      demotedItemIds: [],
      droppedDuplicateQuestionIds: [],
      suppressedAnsweredQuestionIds: [],
      issues: [],
    };
    return {
      needsRepair: false,
      repairReasons: [],
      validated: {
        source,
        isProjectRequest: false,
        nonProjectMessage:
          data.nonProjectMessage ||
          'The supplied text does not appear to describe a software, design, or website project request. Please paste a client project request to extract requirements.',
        draftTitleSuggestion: 'No Project Request Detected',
        projectSummary: 'No confirmed project requirements were extracted because the input is not a project request.',
        requirements: [],
        questions: [],
        validationReport: report,
        mode,
        modelIdentifier,
        promptVersion,
      },
    };
  }

  // Ensure unique requirement IDs
  const seenReqIds = new Set<string>();
  const dedupedRawReqs: RawAnalysisPayload['requirements'] = [];
  for (let i = 0; i < data.requirements.length; i++) {
    const req = data.requirements[i];
    if (seenReqIds.has(req.id)) {
      const uniqueId = `${req.id}-DUP-${i + 1}`;
      repairReasons.push(`Duplicate requirement ID "${req.id}" found.`);
      issues.push(`Duplicate requirement ID "${req.id}" reassigned to "${uniqueId}".`);
      dedupedRawReqs.push({ ...req, id: uniqueId });
      seenReqIds.add(uniqueId);
    } else {
      seenReqIds.add(req.id);
      dedupedRawReqs.push(req);
    }
  }

  let validQuoteCount = 0;
  let totalQuoteCount = 0;

  const validatedRequirements: RequirementItem[] = dedupedRawReqs.map((req) => {
    let classification: Classification = req.classification;
    let ambiguityType: AmbiguityType = req.ambiguityType;
    let itemType: ItemType = req.itemType;
    let category: RequirementCategory = req.category;
    let reviewState: 'validated' | 'flagged_for_review' = 'validated';
    let reviewNote: string | undefined;
    let statement = req.statement.trim();
    let explanation = req.explanation.trim();

    // Rule A: MISSING items must NEVER contain fabricated quotations
    if (classification === 'MISSING') {
      if (req.evidenceQuotes.length > 0) {
        repairReasons.push(`Missing item ${req.id} included non-empty evidenceQuotes.`);
        issues.push(`Stripped fabricated quotations from MISSING item ${req.id}.`);
      }
      return {
        id: req.id,
        category,
        itemType,
        classification: 'MISSING',
        statement,
        evidenceQuotes: [],
        evidenceMatches: [],
        explanation,
        ambiguityType,
        relatedRequirementIds: req.relatedRequirementIds.filter((id) => seenReqIds.has(id) && id !== req.id),
        clarificationQuestionIds: req.clarificationQuestionIds,
        reviewState: 'validated',
      };
    }

    // Rule B: CONFIRMED and UNCLEAR must have >= 1 verbatim quote in source.originalText
    const verifiedQuotes: string[] = [];
    const verifiedMatches: EvidenceMatch[] = [];
    const failedQuotes: string[] = [];

    for (const q of req.evidenceQuotes) {
      const trimmedQ = q.trim();
      if (!trimmedQ) continue;
      totalQuoteCount += 1;
      const spans = findExactQuoteSpans(source.originalText, trimmedQ);
      if (spans.length > 0) {
        validQuoteCount += 1;
        verifiedQuotes.push(trimmedQ);
        verifiedMatches.push({
          quote: trimmedQ,
          matches: spans,
          selectedOccurrence: 0,
        });
      } else {
        failedQuotes.push(trimmedQ);
      }
    }

    if (verifiedQuotes.length === 0) {
      const reason =
        failedQuotes.length > 0
          ? `Evidence quotation(s) for ${req.id} did not match source text verbatim: "${failedQuotes[0]}".`
          : `Item ${req.id} (${classification}) is missing supporting source quotations.`;
      repairReasons.push(reason);
      issues.push(reason);
      flaggedItemIds.push(req.id);
      reviewState = 'flagged_for_review';
      reviewNote = 'Unverified evidence: quotation did not match the original source verbatim and was blocked from confirmed scope.';

      if (classification === 'CONFIRMED') {
        classification = 'UNCLEAR';
        demotedItemIds.push(req.id);
      }
    } else if (failedQuotes.length > 0) {
      repairReasons.push(`Partial invalid quote(s) removed from ${req.id}.`);
      issues.push(`Removed unverified quote "${failedQuotes[0]}" from ${req.id}.`);
    }

    // Improvement 1: Semantic Meaning Checks on verified quotes
    const combinedQuotes = verifiedQuotes.join(' ');

    // 1) Negation guard: never turn an excluded feature into a confirmed deliverable
    if (
      NEGATION_PATTERN.test(combinedQuotes) &&
      itemType !== 'exclusion' &&
      category !== 'exclusion'
    ) {
      if (!STATEMENT_EXCLUSION_PATTERN.test(statement)) {
        repairReasons.push(
          `Negation mismatch on ${req.id}: quote "${combinedQuotes}" contains negation but statement was classified as ${itemType}/${classification}.`
        );
        issues.push(`Meaning guard blocked negated phrase on ${req.id} from becoming a confirmed deliverable.`);
        classification = 'UNCLEAR';
        ambiguityType = 'negation';
        reviewState = 'flagged_for_review';
        reviewNote = 'Meaning check: source phrase contains negation; verify whether this is an explicit exclusion.';
        if (!flaggedItemIds.includes(req.id)) flaggedItemIds.push(req.id);
        if (!demotedItemIds.includes(req.id)) demotedItemIds.push(req.id);
      } else {
        itemType = 'exclusion';
        category = 'exclusion';
        ambiguityType = 'negation';
      }
    }

    // 2) Conditional guard: conditional phrasing must remain UNCLEAR, never CONFIRMED
    if (CONDITIONAL_PATTERN.test(combinedQuotes) && classification === 'CONFIRMED') {
      repairReasons.push(`Conditional phrase on ${req.id} ("${combinedQuotes}") was marked CONFIRMED.`);
      issues.push(`Meaning guard demoted conditional requirement ${req.id} from CONFIRMED to UNCLEAR.`);
      classification = 'UNCLEAR';
      ambiguityType = 'conditional';
      reviewState = 'flagged_for_review';
      reviewNote = 'Conditional phrasing ("if easy" / "if possible") cannot enter confirmed launch scope.';
      if (!flaggedItemIds.includes(req.id)) flaggedItemIds.push(req.id);
      if (!demotedItemIds.includes(req.id)) demotedItemIds.push(req.id);
    }

    // 3) Relative timeline guard: relative date without concrete calendar date must remain UNCLEAR
    if (
      category === 'timeline' &&
      RELATIVE_TIMELINE_PATTERN.test(combinedQuotes) &&
      !EXPLICIT_DATE_PATTERN.test(combinedQuotes) &&
      classification === 'CONFIRMED'
    ) {
      repairReasons.push(`Relative timeline on ${req.id} ("${combinedQuotes}") was marked CONFIRMED.`);
      issues.push(`Meaning guard demoted relative deadline ${req.id} to UNCLEAR.`);
      classification = 'UNCLEAR';
      ambiguityType = 'unspecified_deadline';
      reviewState = 'flagged_for_review';
      reviewNote = 'Relative timing cannot be scheduled without an exact calendar date.';
      if (!flaggedItemIds.includes(req.id)) flaggedItemIds.push(req.id);
      if (!demotedItemIds.includes(req.id)) demotedItemIds.push(req.id);
    }

    // 4) Approximate budget guard: preserve approximation and block firm ceiling distortion
    if (category === 'budget' && APPROX_BUDGET_PATTERN.test(combinedQuotes)) {
      ambiguityType = 'approximate_budget';
      if (STRICT_CEILING_PATTERN.test(statement) && !/not a firm maximum|approximate/i.test(statement)) {
        statement = `${statement} (Source states approximate budget; firm limit unconfirmed)`;
        issues.push(`Preserved approximate budget qualifier on ${req.id}.`);
      }
    }

    return {
      id: req.id,
      category,
      itemType,
      classification,
      statement,
      evidenceQuotes: verifiedQuotes,
      evidenceMatches: verifiedMatches,
      explanation,
      ambiguityType,
      relatedRequirementIds: req.relatedRequirementIds.filter((id) => seenReqIds.has(id) && id !== req.id),
      clarificationQuestionIds: req.clarificationQuestionIds,
      reviewState,
      reviewNote,
    };
  });

  // Rule C: Validate question links & deduplicate/rank questions (Improvement 2)
  const validReqIds = new Set(validatedRequirements.map((r) => r.id));
  const rawValidQuestions = data.questions.filter((q) => {
    const validLinks = q.linkedRequirementIds.filter((rid) => validReqIds.has(rid));
    if (validLinks.length === 0) {
      repairReasons.push(`Question ${q.id} references no valid requirement IDs.`);
      issues.push(`Dropped question ${q.id} with invalid requirement links.`);
      return false;
    }
    return true;
  });

  const {
    rankedQuestions,
    droppedDuplicateIds,
    suppressedAnsweredIds,
  } = processAndRankQuestions(rawValidQuestions, validatedRequirements);

  // Sync clarificationQuestionIds back onto requirements cleanly
  const questionIdsByReq = new Map<string, string[]>();
  for (const q of rankedQuestions) {
    for (const rid of q.linkedRequirementIds) {
      const existing = questionIdsByReq.get(rid) ?? [];
      if (!existing.includes(q.id)) existing.push(q.id);
      questionIdsByReq.set(rid, existing);
    }
  }

  const syncedRequirements = validatedRequirements.map((req) => ({
    ...req,
    clarificationQuestionIds: questionIdsByReq.get(req.id) ?? [],
  }));

  const report: ValidationReport = {
    passed: repairReasons.length === 0,
    repairedAttempted,
    validQuoteCount,
    totalQuoteCount,
    flaggedItemIds,
    demotedItemIds,
    droppedDuplicateQuestionIds: droppedDuplicateIds,
    suppressedAnsweredQuestionIds: suppressedAnsweredIds,
    issues,
  };

  return {
    needsRepair: !repairedAttempted && repairReasons.length > 0,
    repairReasons,
    validated: {
      source,
      isProjectRequest: true,
      draftTitleSuggestion: data.draftTitleSuggestion.trim(),
      projectSummary: data.projectSummary.trim(),
      requirements: syncedRequirements,
      questions: rankedQuestions,
      validationReport: report,
      mode,
      modelIdentifier,
      promptVersion,
    },
  };
}
