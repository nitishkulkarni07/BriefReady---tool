import type {
  ClarificationQuestion,
  QuestionPriority,
  RawAnalysisPayload,
  RequirementCategory,
  RequirementItem,
} from './types.ts';

/**
 * Transparent 5-tier impact ordering defined in BriefReady specification:
 * 1. Project scope (deliverables, functional, exclusions, conditionals, contradictions)
 * 2. Feasible deadlines (timeline, unspecified deadlines)
 * 3. Budget and implementation dependencies (budget, technical, dependencies)
 * 4. Responsibilities and acceptance criteria (content, responsibility, acceptance)
 * 5. Lower-impact preferences (design, audience, objective)
 */
export function computeImpactTier(
  category: RequirementCategory,
  linkedReqs: RequirementItem[]
): 1 | 2 | 3 | 4 | 5 {
  const hasScopeConflict = linkedReqs.some(
    (r) =>
      r.ambiguityType === 'conditional' ||
      r.ambiguityType === 'contradiction' ||
      r.ambiguityType === 'unclear_quantity' ||
      r.ambiguityType === 'negation'
  );
  if (hasScopeConflict || category === 'deliverable' || category === 'functional' || category === 'exclusion') {
    return 1;
  }
  if (
    category === 'timeline' ||
    linkedReqs.some((r) => r.ambiguityType === 'unspecified_deadline')
  ) {
    return 2;
  }
  if (
    category === 'budget' ||
    category === 'dependency' ||
    category === 'technical' ||
    linkedReqs.some((r) => r.ambiguityType === 'approximate_budget' || r.ambiguityType === 'undecided_dependency')
  ) {
    return 3;
  }
  if (
    category === 'content' ||
    category === 'responsibility' ||
    category === 'acceptance' ||
    linkedReqs.some((r) => r.ambiguityType === 'unspecified_responsibility' || r.ambiguityType === 'missing_acceptance')
  ) {
    return 4;
  }
  return 5;
}

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'will', 'be', 'to', 'for', 'of', 'and', 'or',
  'in', 'on', 'with', 'that', 'this', 'what', 'which', 'who', 'when', 'how',
  'should', 'must', 'would', 'could', 'do', 'you', 'your', 'we', 'our', 'can',
]);

function tokenize(text: string): Set<string> {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOP_WORDS.has(t));
  return new Set(tokens);
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

const PRIORITY_SCORE: Record<QuestionPriority, number> = {
  High: 3,
  Medium: 2,
  Low: 1,
};

export function processAndRankQuestions(
  rawQuestions: RawAnalysisPayload['questions'],
  requirements: RequirementItem[]
): {
  rankedQuestions: ClarificationQuestion[];
  droppedDuplicateIds: string[];
  suppressedAnsweredIds: string[];
} {
  const reqMap = new Map(requirements.map((r) => [r.id, r]));
  const seenIds = new Set<string>();
  const droppedDuplicateIds: string[] = [];
  const suppressedAnsweredIds: string[] = [];
  const candidates: ClarificationQuestion[] = [];

  for (let i = 0; i < rawQuestions.length; i++) {
    const q = rawQuestions[i];
    const validLinks = q.linkedRequirementIds.filter((id) => reqMap.has(id));
    if (validLinks.length === 0) continue;

    const linkedReqs = validLinks.map((id) => reqMap.get(id)!);

    // Suppress questions if EVERY linked requirement is strictly CONFIRMED with ambiguityType === 'none'
    // (unless it explicitly clarifies ownership/boundaries of a partial responsibility/budget)
    const allSettled = linkedReqs.every(
      (r) => r.classification === 'CONFIRMED' && r.ambiguityType === 'none' && r.reviewState === 'validated'
    );
    if (allSettled) {
      suppressedAnsweredIds.push(q.id);
      continue;
    }

    // Check near-duplicate questions
    const qTokens = tokenize(q.question);
    const isDuplicate = candidates.some((existing) => {
      const sim = jaccardSimilarity(qTokens, tokenize(existing.question));
      return sim >= 0.62;
    });
    if (isDuplicate) {
      droppedDuplicateIds.push(q.id);
      continue;
    }

    let id = q.id;
    if (seenIds.has(id)) {
      id = `${id}-${i + 1}`;
    }
    seenIds.add(id);

    const impactTier = computeImpactTier(q.category, linkedReqs);

    // Align priority transparently with impactTier if a Tier 1/2 unresolved item was under-ranked
    let priority: QuestionPriority = q.priority;
    if (impactTier === 1 && priority === 'Low') priority = 'Medium';

    candidates.push({
      id,
      question: q.question.trim(),
      linkedRequirementIds: validLinks,
      priority,
      impactTier,
      category: q.category,
      reason: q.reason.trim(),
    });
  }

  // Transparent deterministic sort:
  // 1. Impact tier ascending (1 = Scope, 2 = Deadlines, 3 = Budget/Deps, 4 = Responsibilities/Acceptance, 5 = Preferences)
  // 2. Priority descending (High -> Medium -> Low)
  // 3. Preserves original order on ties
  candidates.sort((a, b) => {
    if (a.impactTier !== b.impactTier) return a.impactTier - b.impactTier;
    return PRIORITY_SCORE[b.priority] - PRIORITY_SCORE[a.priority];
  });

  return {
    rankedQuestions: candidates,
    droppedDuplicateIds,
    suppressedAnsweredIds,
  };
}

export const IMPACT_TIER_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: 'Tier 1 · Project Scope & Boundaries',
  2: 'Tier 2 · Feasible Deadlines',
  3: 'Tier 3 · Budget & Dependencies',
  4: 'Tier 4 · Responsibilities & Acceptance',
  5: 'Tier 5 · Design & Preferences',
};
