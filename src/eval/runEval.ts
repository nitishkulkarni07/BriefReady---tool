import { buildBriefFromAnalysis } from '../shared/briefBuilder.ts';
import { exportCompleteBriefMarkdown } from '../shared/exporters.ts';
import type { SourceSnapshot } from '../shared/types.ts';
import { validateAndGroundAnalysis } from '../shared/validation.ts';
import { EVAL_CASES } from './cases.ts';

function runEvaluation() {
  const splits = ['dev', 'held_out'] as const;

  for (const split of splits) {
    const subset = EVAL_CASES.filter((c) => c.split === split);
    let validQuotes = 0;
    let totalQuotes = 0;
    let confirmedCorrect = 0;
    let totalConfirmed = 0;
    let materialUnsupportedCount = 0;
    let explicitRecallHits = 0;
    let explicitRecallTotal = 0;
    let topPriorityHits = 0;
    let topPriorityTotal = 0;
    let duplicateQuestionsTotal = 0;
    let answeredQuestionsSuppressed = 0;
    let exportChecksPassed = 0;

    for (const evalCase of subset) {
      const source: SourceSnapshot = {
        sourceId: evalCase.id,
        originalText: evalCase.requestText,
        version: 1,
        analyzedAt: new Date().toISOString(),
      };

      const outcome = validateAndGroundAnalysis({
        rawInput: evalCase.syntheticModelOutput,
        source,
        mode: 'demo_synthetic',
        modelIdentifier: 'deterministic-eval-harness',
      });

      const v = outcome.validated;
      validQuotes += v.validationReport.validQuoteCount;
      totalQuotes += v.validationReport.totalQuoteCount;
      duplicateQuestionsTotal += v.validationReport.droppedDuplicateQuestionIds.length;
      answeredQuestionsSuppressed += v.validationReport.suppressedAnsweredQuestionIds.length;

      const confirmedItems = v.requirements.filter((r) => r.classification === 'CONFIRMED');
      totalConfirmed += confirmedItems.length;

      for (const item of confirmedItems) {
        const hasValidQuote = item.evidenceQuotes.length > 0;
        const violatesExclusion = evalCase.mustNotConfirmPhrases.some(
          (banned) =>
            item.itemType !== 'exclusion' &&
            item.statement.toLowerCase().includes(banned.toLowerCase())
        );
        if (hasValidQuote && !violatesExclusion) {
          confirmedCorrect += 1;
        } else {
          materialUnsupportedCount += 1;
        }
      }

      const allConfirmedText = confirmedItems.map((r) => `${r.statement} ${r.evidenceQuotes.join(' ')}`).join(' ').toLowerCase();
      for (const phrase of evalCase.expectedExplicitPhrases) {
        explicitRecallTotal += 1;
        if (allConfirmedText.includes(phrase.toLowerCase())) {
          explicitRecallHits += 1;
        }
      }

      const top5Text = v.questions
        .slice(0, 5)
        .map((q) => q.question.toLowerCase())
        .join(' ');
      for (const topic of evalCase.expectedHighPriorityTopics) {
        topPriorityTotal += 1;
        if (top5Text.includes(topic.toLowerCase())) {
          topPriorityHits += 1;
        }
      }

      const brief = buildBriefFromAnalysis(v);
      const md = exportCompleteBriefMarkdown(brief, v, source);
      if (md.includes(source.originalText)) {
        exportChecksPassed += 1;
      }
    }

    console.info(`\n=== BriefReady Evaluation Report (${split.toUpperCase()}, n=${subset.length}) ===`);
    console.info(
      `Evidence Integrity (exact verbatim quotes): ${validQuotes}/${totalQuotes} (${
        totalQuotes > 0 ? ((validQuotes / totalQuotes) * 100).toFixed(1) : 'N/A'
      }%)`
    );
    console.info(
      `Confirmed Requirement Precision: ${confirmedCorrect}/${totalConfirmed} (${
        totalConfirmed > 0 ? ((confirmedCorrect / totalConfirmed) * 100).toFixed(1) : 'N/A'
      }%)`
    );
    console.info(`Material Unsupported Confirmations: ${materialUnsupportedCount}/${subset.length}`);
    console.info(
      `Explicit Detail Recall: ${explicitRecallHits}/${explicitRecallTotal} (${
        explicitRecallTotal > 0 ? ((explicitRecallHits / explicitRecallTotal) * 100).toFixed(1) : 'N/A'
      }%)`
    );
    console.info(
      `Top-5 Priority Question Coverage: ${topPriorityHits}/${topPriorityTotal} (${
        topPriorityTotal > 0 ? ((topPriorityHits / topPriorityTotal) * 100).toFixed(1) : 'N/A'
      }%)`
    );
    console.info(`Duplicate Questions Filtered: ${duplicateQuestionsTotal}`);
    console.info(`Already-Answered Questions Suppressed: ${answeredQuestionsSuppressed}`);
    console.info(`Export Consistency Checks Passed: ${exportChecksPassed}/${subset.length}`);
  }
}

runEvaluation();
