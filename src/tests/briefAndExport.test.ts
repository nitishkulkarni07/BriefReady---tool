import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addProposedChecklistTask,
  buildBriefFromAnalysis,
  computeOverviewStats,
  updateBriefEntryWithScopeProtection,
  updateChecklistTaskWithScopeProtection,
} from '../shared/briefBuilder.ts';
import {
  exportClarificationQuestionsText,
  exportCompleteBriefMarkdown,
  exportConfirmedChecklistText,
} from '../shared/exporters.ts';
import { BAKERY_SAMPLE_REQUEST, BAKERY_SYNTHETIC_DEMO_RAW } from '../shared/sampleData.ts';
import type { RawAnalysisPayload, SourceSnapshot } from '../shared/types.ts';
import { validateAndGroundAnalysis } from '../shared/validation.ts';

function getBakeryValidated() {
  const source: SourceSnapshot = {
    sourceId: 'src-bakery',
    originalText: BAKERY_SAMPLE_REQUEST,
    version: 1,
    analyzedAt: '2026-12-08T10:00:00.000Z',
  };
  return validateAndGroundAnalysis({
    rawInput: BAKERY_SYNTHETIC_DEMO_RAW,
    source,
    mode: 'demo_synthetic',
    modelIdentifier: 'synthetic-demo',
  }).validated;
}

test('Brief builder keeps unresolved fields as To be confirmed and excludes conditional payments from checklist', () => {
  const analysis = getBakeryValidated();
  const brief = buildBriefFromAnalysis(analysis);

  assert.equal(brief.targetAudience.currentValue, 'To be confirmed');
  assert.equal(brief.targetAudience.isConfirmedFromSource, false);
  assert.match(brief.timeline.currentValue, /^To be confirmed/);
  assert.equal(brief.timeline.isConfirmedFromSource, false);

  const checklistTexts = brief.confirmedChecklist.map((t) => t.currentText.toLowerCase());
  assert.ok(checklistTexts.some((t) => t.includes('menu')));
  assert.ok(checklistTexts.some((t) => t.includes('whatsapp')));
  assert.equal(
    checklistTexts.some((t) => t.includes('payment')),
    false,
    'Conditional payments must not appear in confirmed deliverables checklist'
  );
});

test('Explicit exclusions appear in explicitExclusions and NEVER in confirmedChecklist', () => {
  const sourceText = 'Build a booking website. We do not need online payments.';
  const raw: RawAnalysisPayload = {
    isProjectRequest: true,
    draftTitleSuggestion: 'Booking Website',
    projectSummary: 'Booking website excluding payments.',
    requirements: [
      {
        id: 'REQ-01',
        category: 'deliverable',
        itemType: 'deliverable',
        classification: 'CONFIRMED',
        statement: 'Build a booking website.',
        evidenceQuotes: ['Build a booking website'],
        explanation: 'Confirmed deliverable.',
        ambiguityType: 'none',
        relatedRequirementIds: [],
        clarificationQuestionIds: [],
      },
      {
        id: 'REQ-02',
        category: 'exclusion',
        itemType: 'exclusion',
        classification: 'CONFIRMED',
        statement: 'Exclude online payments.',
        evidenceQuotes: ['We do not need online payments'],
        explanation: 'Explicit exclusion.',
        ambiguityType: 'negation',
        relatedRequirementIds: [],
        clarificationQuestionIds: [],
      },
    ],
    questions: [],
  };

  const source: SourceSnapshot = {
    sourceId: 's-ex',
    originalText: sourceText,
    version: 1,
    analyzedAt: '2026-12-08T10:00:00.000Z',
  };
  const validated = validateAndGroundAnalysis({
    rawInput: raw,
    source,
    mode: 'live_gemini',
    modelIdentifier: 'gemini-4-hydrogen',
  }).validated;

  const brief = buildBriefFromAnalysis(validated);
  assert.equal(brief.explicitExclusions.length, 1);
  assert.equal(brief.confirmedChecklist.length, 1);
  assert.equal(brief.confirmedChecklist[0].currentText, 'Build a booking website.');
});

test('Scope Protection Engine: editing "menu display" into "admin dashboard" strips evidence, marks Proposed change, and excludes from confirmed export', () => {
  const analysis = getBakeryValidated();
  const brief = buildBriefFromAnalysis(analysis);

  const menuTask = brief.confirmedChecklist.find((t) => t.currentText.toLowerCase().includes('menu'));
  assert.ok(menuTask);
  assert.ok(menuTask.evidenceQuotes.length > 0);

  const origQuotes = analysis.requirements.find((r) => r.id === menuTask.sourceRequirementId)?.evidenceQuotes ?? [];

  // Substantive edit
  const editedTask = updateChecklistTaskWithScopeProtection(
    menuTask,
    'Build an advanced administration dashboard',
    origQuotes
  );

  assert.equal(editedTask.needsConfirmation, true);
  assert.deepEqual(editedTask.evidenceQuotes, []);

  // Also test entry edit
  const scopeEntry = brief.confirmedScope.find((e) => e.currentValue.toLowerCase().includes('menu'));
  assert.ok(scopeEntry);
  const editedEntry = updateBriefEntryWithScopeProtection(
    scopeEntry,
    'Build an advanced administration dashboard',
    origQuotes
  );
  assert.equal(editedEntry.needsConfirmation, true);
  assert.equal(editedEntry.statusLabel, 'Proposed change — needs confirmation');
  assert.deepEqual(editedEntry.evidenceQuotes, []);

  // Proposed addition also enters pending confirmation
  const userTask = addProposedChecklistTask('Add multi-language SEO blog');
  assert.equal(userTask.needsConfirmation, true);

  // Update brief & verify exports preserve pending status and exclude from Confirmed Scope
  const modifiedBrief = {
    ...brief,
    confirmedScope: brief.confirmedScope.map((e) => (e.id === scopeEntry.id ? editedEntry : e)),
    confirmedChecklist: [
      ...brief.confirmedChecklist.map((t) => (t.id === menuTask.id ? editedTask : t)),
      userTask,
    ],
  };

  const exportedBriefMd = exportCompleteBriefMarkdown(modifiedBrief, analysis, analysis.source);
  const exportedChecklistTxt = exportConfirmedChecklistText(modifiedBrief);

  assert.match(exportedBriefMd, /Proposed change — needs confirmation/);
  assert.match(exportedChecklistTxt, /PROPOSED CHANGES — NEEDS CLIENT CONFIRMATION/);
  assert.doesNotMatch(
    exportedChecklistTxt.split('PROPOSED CHANGES')[0],
    /administration dashboard/,
    'Edited task must not appear in the confirmed deliverables section'
  );

  // Restore original wording restores evidence & confirmed status
  const restoredTask = updateChecklistTaskWithScopeProtection(editedTask, menuTask.originalText, origQuotes);
  assert.equal(restoredTask.needsConfirmation, false);
  assert.deepEqual(restoredTask.evidenceQuotes, origQuotes);
});

test('Formatting-only whitespace edit does not falsely trigger scope protection warning', () => {
  const analysis = getBakeryValidated();
  const brief = buildBriefFromAnalysis(analysis);
  const entry = brief.confirmedScope[0];
  const edited = updateBriefEntryWithScopeProtection(entry, `  ${entry.originalValue}  `, entry.evidenceQuotes);
  assert.equal(edited.needsConfirmation, false);
});

test('Overview counts & Question export consistency match live state', () => {
  const analysis = getBakeryValidated();
  const brief = buildBriefFromAnalysis(analysis);
  const stats = computeOverviewStats(analysis, brief);

  assert.equal(stats.confirmedCount, 5);
  assert.equal(stats.unclearCount, 3);
  assert.equal(stats.missingCount, 4);
  assert.equal(stats.totalExtracted, 12);

  const whatsappText = exportClarificationQuestionsText(analysis.questions.slice(0, 5), 'whatsapp');
  assert.match(whatsappText, /online payments/i);
  assert.match(whatsappText, /calendar date/i);
});
