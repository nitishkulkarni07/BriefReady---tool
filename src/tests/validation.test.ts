import test from 'node:test';
import assert from 'node:assert/strict';
import { FALLBACK_MODEL, resolveConfiguredModel } from '../server/geminiAnalyzer.ts';
import { BAKERY_SAMPLE_REQUEST, BAKERY_SYNTHETIC_DEMO_RAW } from '../shared/sampleData.ts';
import type { RawAnalysisPayload, SourceSnapshot } from '../shared/types.ts';
import { findExactQuoteSpans, validateAndGroundAnalysis } from '../shared/validation.ts';

function makeSource(text: string, version = 1): SourceSnapshot {
  return {
    sourceId: `src-${version}`,
    originalText: text,
    version,
    analyzedAt: '2026-12-08T10:00:00.000Z',
  };
}

test('Case 1 & Demo: Bakery sample validates all verbatim quotes and preserves approximate budget & conditional payments', () => {
  const outcome = validateAndGroundAnalysis({
    rawInput: BAKERY_SYNTHETIC_DEMO_RAW,
    source: makeSource(BAKERY_SAMPLE_REQUEST),
    mode: 'demo_synthetic',
    modelIdentifier: 'synthetic-demo',
  });

  assert.equal(outcome.needsRepair, false);
  assert.equal(outcome.validated.validationReport.passed, true);
  assert.equal(
    outcome.validated.validationReport.validQuoteCount,
    outcome.validated.validationReport.totalQuoteCount
  );

  const budgetReq = outcome.validated.requirements.find((r) => r.category === 'budget');
  assert.ok(budgetReq);
  assert.equal(budgetReq.ambiguityType, 'approximate_budget');
  assert.match(budgetReq.statement, /approximate/i);

  const paymentReq = outcome.validated.requirements.find((r) => r.id === 'REQ-08');
  assert.ok(paymentReq);
  assert.equal(paymentReq.classification, 'UNCLEAR');
  assert.equal(paymentReq.ambiguityType, 'conditional');

  const missingItems = outcome.validated.requirements.filter((r) => r.classification === 'MISSING');
  assert.ok(missingItems.length >= 3);
  for (const m of missingItems) {
    assert.deepEqual(m.evidenceQuotes, []);
  }
});

test('Case 2: Conditional feature mistakenly marked CONFIRMED by AI is demoted to UNCLEAR', () => {
  const sourceText = 'Build a portfolio site. Add a blog if possible.';
  const raw: RawAnalysisPayload = {
    isProjectRequest: true,
    draftTitleSuggestion: 'Portfolio Site',
    projectSummary: 'Portfolio request.',
    requirements: [
      {
        id: 'REQ-01',
        category: 'functional',
        itemType: 'deliverable',
        classification: 'CONFIRMED',
        statement: 'Add a blog section.',
        evidenceQuotes: ['Add a blog if possible'],
        explanation: 'Requested.',
        ambiguityType: 'none',
        relatedRequirementIds: [],
        clarificationQuestionIds: [],
      },
    ],
    questions: [],
  };

  const outcome = validateAndGroundAnalysis({
    rawInput: raw,
    source: makeSource(sourceText),
    mode: 'live_gemini',
    modelIdentifier: 'gemini-4-hydrogen',
  });

  assert.equal(outcome.needsRepair, true);
  assert.equal(outcome.validated.requirements[0].classification, 'UNCLEAR');
  assert.equal(outcome.validated.requirements[0].ambiguityType, 'conditional');
  assert.equal(outcome.validated.requirements[0].reviewState, 'flagged_for_review');
});

test('Case 3: Negated requirement ("We do not need online payments") is blocked from confirmed deliverables', () => {
  const sourceText = 'Build a clinic website. We do not need online payments.';
  const raw: RawAnalysisPayload = {
    isProjectRequest: true,
    draftTitleSuggestion: 'Clinic Site',
    projectSummary: 'Clinic site.',
    requirements: [
      {
        id: 'REQ-01',
        category: 'functional',
        itemType: 'deliverable',
        classification: 'CONFIRMED',
        statement: 'Implement online payment checkout.',
        evidenceQuotes: ['We do not need online payments'],
        explanation: 'Mentions payments.',
        ambiguityType: 'none',
        relatedRequirementIds: [],
        clarificationQuestionIds: [],
      },
    ],
    questions: [],
  };

  const outcome = validateAndGroundAnalysis({
    rawInput: raw,
    source: makeSource(sourceText),
    mode: 'live_gemini',
    modelIdentifier: 'gemini-4-hydrogen',
  });

  assert.equal(outcome.validated.requirements[0].classification, 'UNCLEAR');
  assert.equal(outcome.validated.requirements[0].ambiguityType, 'negation');
  assert.equal(outcome.validated.requirements[0].reviewState, 'flagged_for_review');
});

test('Case 4: Relative deadline ("ASAP") without calendar date cannot be CONFIRMED', () => {
  const sourceText = 'Build a landing page ASAP.';
  const raw: RawAnalysisPayload = {
    isProjectRequest: true,
    draftTitleSuggestion: 'Landing Page',
    projectSummary: 'Landing page.',
    requirements: [
      {
        id: 'REQ-01',
        category: 'timeline',
        itemType: 'constraint',
        classification: 'CONFIRMED',
        statement: 'Deliver immediately.',
        evidenceQuotes: ['ASAP'],
        explanation: 'Urgent.',
        ambiguityType: 'none',
        relatedRequirementIds: [],
        clarificationQuestionIds: [],
      },
    ],
    questions: [],
  };

  const outcome = validateAndGroundAnalysis({
    rawInput: raw,
    source: makeSource(sourceText),
    mode: 'live_gemini',
    modelIdentifier: 'gemini-4-hydrogen',
  });

  assert.equal(outcome.validated.requirements[0].classification, 'UNCLEAR');
  assert.equal(outcome.validated.requirements[0].ambiguityType, 'unspecified_deadline');
});

test('Case 5: Nonexistent AI quotation triggers repair and blocks confirmed scope after repair', () => {
  const sourceText = 'Create a booking site for my salon.';
  const raw: RawAnalysisPayload = {
    isProjectRequest: true,
    draftTitleSuggestion: 'Salon Site',
    projectSummary: 'Salon site.',
    requirements: [
      {
        id: 'REQ-01',
        category: 'deliverable',
        itemType: 'deliverable',
        classification: 'CONFIRMED',
        statement: 'Build an e-commerce store with 50 products.',
        evidenceQuotes: ['sell 50 products online'],
        explanation: 'Hallucinated quote.',
        ambiguityType: 'none',
        relatedRequirementIds: [],
        clarificationQuestionIds: [],
      },
    ],
    questions: [],
  };

  const first = validateAndGroundAnalysis({
    rawInput: raw,
    source: makeSource(sourceText),
    mode: 'live_gemini',
    modelIdentifier: 'gemini-4-hydrogen',
    repairedAttempted: false,
  });

  assert.equal(first.needsRepair, true);
  assert.equal(first.validated.requirements[0].classification, 'UNCLEAR');
  assert.deepEqual(first.validated.requirements[0].evidenceQuotes, []);
  assert.equal(first.validated.requirements[0].reviewState, 'flagged_for_review');
});

test('Case 6: Fabricated quotes on MISSING items are stripped', () => {
  const sourceText = 'Build a website.';
  const raw: RawAnalysisPayload = {
    isProjectRequest: true,
    draftTitleSuggestion: 'Website',
    projectSummary: 'Website.',
    requirements: [
      {
        id: 'REQ-01',
        category: 'acceptance',
        itemType: 'decision',
        classification: 'MISSING',
        statement: 'Acceptance criteria not provided.',
        evidenceQuotes: ['Build a website'],
        explanation: 'Missing.',
        ambiguityType: 'missing_acceptance',
        relatedRequirementIds: [],
        clarificationQuestionIds: [],
      },
    ],
    questions: [],
  };

  const outcome = validateAndGroundAnalysis({
    rawInput: raw,
    source: makeSource(sourceText),
    mode: 'live_gemini',
    modelIdentifier: 'gemini-4-hydrogen',
  });

  assert.deepEqual(outcome.validated.requirements[0].evidenceQuotes, []);
  assert.equal(outcome.needsRepair, true);
});

test('Case 7: Repeated source quotations return all programmatic exact spans', () => {
  const source = 'Show menu on home page. Also show menu in footer.';
  const spans = findExactQuoteSpans(source, 'menu');
  assert.equal(spans.length, 2);
  assert.equal(source.slice(spans[0].start, spans[0].end), 'menu');
  assert.equal(source.slice(spans[1].start, spans[1].end), 'menu');
});

test('Case 8: Duplicate IDs, invalid question links, duplicate questions, and already-answered questions are handled', () => {
  const source = 'Build a bakery site. I will provide the logo.';
  const raw: RawAnalysisPayload = {
    isProjectRequest: true,
    draftTitleSuggestion: 'Bakery Site',
    projectSummary: 'Summary.',
    requirements: [
      {
        id: 'REQ-01',
        category: 'responsibility',
        itemType: 'responsibility',
        classification: 'CONFIRMED',
        statement: 'Client will provide the logo.',
        evidenceQuotes: ['I will provide the logo'],
        explanation: 'Settled.',
        ambiguityType: 'none',
        relatedRequirementIds: [],
        clarificationQuestionIds: ['Q-01'],
      },
      {
        id: 'REQ-01', // intentional duplicate ID
        category: 'timeline',
        itemType: 'decision',
        classification: 'MISSING',
        statement: 'Target launch date is not stated.',
        evidenceQuotes: [],
        explanation: 'Missing date.',
        ambiguityType: 'unspecified_deadline',
        relatedRequirementIds: [],
        clarificationQuestionIds: ['Q-02', 'Q-03'],
      },
    ],
    questions: [
      {
        id: 'Q-01',
        question: 'Who will provide the logo?',
        linkedRequirementIds: ['REQ-01'], // linked solely to settled CONFIRMED item
        priority: 'Low',
        category: 'responsibility',
        reason: 'Already answered.',
      },
      {
        id: 'Q-02',
        question: 'What exact calendar date must the website launch?',
        linkedRequirementIds: ['REQ-01-DUP-2'],
        priority: 'High',
        category: 'timeline',
        reason: 'Needed for scheduling.',
      },
      {
        id: 'Q-03',
        question: 'What exact calendar date should the website launch?',
        linkedRequirementIds: ['REQ-01-DUP-2'],
        priority: 'High',
        category: 'timeline',
        reason: 'Duplicate.',
      },
      {
        id: 'Q-04',
        question: 'What color palette do you want?',
        linkedRequirementIds: ['REQ-NONEXISTENT'],
        priority: 'Low',
        category: 'design',
        reason: 'Broken link.',
      },
    ],
  };

  const outcome = validateAndGroundAnalysis({
    rawInput: raw,
    source: makeSource(source),
    mode: 'live_gemini',
    modelIdentifier: 'gemini-4-hydrogen',
  });

  assert.equal(outcome.validated.requirements[1].id, 'REQ-01-DUP-2');
  assert.equal(outcome.validated.questions.length, 1);
  assert.equal(outcome.validated.questions[0].id, 'Q-02');
  assert.ok(outcome.validated.validationReport.suppressedAnsweredQuestionIds.includes('Q-01'));
  assert.ok(outcome.validated.validationReport.droppedDuplicateQuestionIds.includes('Q-03'));
});

test('Case 9: Non-project input returns zero confirmed deliverables and prompts for project details', () => {
  const raw: RawAnalysisPayload = {
    isProjectRequest: false,
    nonProjectMessage: 'This text is a pasta recipe, not a project request.',
    draftTitleSuggestion: 'N/A',
    projectSummary: 'N/A',
    requirements: [],
    questions: [],
  };

  const outcome = validateAndGroundAnalysis({
    rawInput: raw,
    source: makeSource('Boil water and add spaghetti.'),
    mode: 'live_gemini',
    modelIdentifier: 'gemini-4-hydrogen',
  });

  assert.equal(outcome.validated.isProjectRequest, false);
  assert.equal(outcome.validated.requirements.length, 0);
});

test('Case 10: Malformed JSON / invalid schema fails gracefully without throwing', () => {
  const outcome = validateAndGroundAnalysis({
    rawInput: { invalid: 'structure' },
    source: makeSource('Build a website.'),
    mode: 'live_gemini',
    modelIdentifier: 'gemini-4-hydrogen',
  });

  assert.equal(outcome.needsRepair, true);
  assert.equal(outcome.validated.validationReport.passed, false);
  assert.equal(outcome.validated.requirements.length, 0);
});

test('Case 11: resolveConfiguredModel rejects invalid or deprecated GEMINI_MODEL overrides and falls back safely', () => {
  const original = process.env.GEMINI_MODEL;
  try {
    process.env.GEMINI_MODEL = 'nitish';
    assert.deepEqual(resolveConfiguredModel(), {
      model: FALLBACK_MODEL,
      overriddenInvalidEnv: true,
    });

    process.env.GEMINI_MODEL = 'gemini-1.5-flash';
    assert.deepEqual(resolveConfiguredModel(), {
      model: FALLBACK_MODEL,
      overriddenInvalidEnv: true,
    });

    process.env.GEMINI_MODEL = 'models/gemini-4-neon';
    assert.deepEqual(resolveConfiguredModel(), {
      model: 'gemini-4-neon',
      overriddenInvalidEnv: false,
    });

    delete process.env.GEMINI_MODEL;
    assert.deepEqual(resolveConfiguredModel(), {
      model: FALLBACK_MODEL,
      overriddenInvalidEnv: false,
    });
  } finally {
    if (original === undefined) {
      delete process.env.GEMINI_MODEL;
    } else {
      process.env.GEMINI_MODEL = original;
    }
  }
});
