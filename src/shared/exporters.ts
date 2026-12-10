import type {
  BriefEditableEntry,
  BriefSectionField,
  ClarificationQuestion,
  ProjectBrief,
  SourceSnapshot,
  ValidatedAnalysis,
} from './types.ts';
import { TO_BE_CONFIRMED } from './briefBuilder.ts';

function formatField(field: BriefSectionField): string {
  const statusTag = field.needsConfirmation
    ? ' [Proposed change — needs confirmation]'
    : field.isConfirmedFromSource
      ? ''
      : '';
  const quoteNote =
    !field.needsConfirmation && field.evidenceQuotes.length > 0
      ? `\n  Evidence: ${field.evidenceQuotes.map((q) => `"${q}"`).join(', ')}`
      : '';
  return `- **${field.label}:** ${field.currentValue}${statusTag}${quoteNote}`;
}

function formatEntryList(title: string, entries: BriefEditableEntry[]): string {
  if (entries.length === 0) {
    return `### ${title}\n- ${TO_BE_CONFIRMED}\n`;
  }
  const lines = entries.map((e) => {
    if (e.needsConfirmation) {
      return `- [Proposed change — needs confirmation] ${e.currentValue} (Original: "${e.originalValue || 'User-added'}")`;
    }
    if (e.statusLabel === 'Explicit exclusion') {
      const q = e.evidenceQuotes.length > 0 ? ` — Source: "${e.evidenceQuotes[0]}"` : '';
      return `- [Explicit Exclusion] ${e.currentValue}${q}`;
    }
    if (e.statusLabel === 'To be confirmed') {
      return `- [To be confirmed] ${e.currentValue}`;
    }
    const q = e.evidenceQuotes.length > 0 ? ` — Source: "${e.evidenceQuotes[0]}"` : '';
    return `- [Confirmed in request] ${e.currentValue}${q}`;
  });
  return `### ${title}\n${lines.join('\n')}\n`;
}

function formatProvenanceLine(analysis: ValidatedAnalysis): string {
  if (analysis.mode === 'demo_synthetic') {
    return 'Offline Demonstration Mode (Predefined Synthetic Example — Not Live AI)';
  }
  if (analysis.analysisSource === 'session_cache') {
    return `Session-Cached Gemini Analysis (${analysis.modelIdentifier})`;
  }
  return `Live Gemini Analysis (${analysis.modelIdentifier})`;
}

export function exportCompleteBriefMarkdown(
  brief: ProjectBrief,
  analysis: ValidatedAnalysis,
  source: SourceSnapshot
): string {
  const confirmedDeliverablesOnly = brief.confirmedChecklist.filter((t) => !t.needsConfirmation);
  const pendingChecklistAdditions = brief.confirmedChecklist.filter((t) => t.needsConfirmation);

  const checklistLines =
    confirmedDeliverablesOnly.length > 0
      ? confirmedDeliverablesOnly
          .map(
            (t) =>
              `- [${t.reviewed ? 'x' : ' '}] ${t.currentText} (Source: "${t.evidenceQuotes[0] ?? ''}")`
          )
          .join('\n')
      : `- No confirmed deliverables available yet.`;

  const pendingChecklistBlock =
    pendingChecklistAdditions.length > 0
      ? `\n### Proposed Checklist Changes (Needs Client Confirmation — Excluded from Confirmed Scope)\n${pendingChecklistAdditions
          .map((t) => `- [Proposed change — needs confirmation] ${t.currentText}`)
          .join('\n')}\n`
      : '';

  return `# Project Brief: ${brief.draftTitle.currentValue}
> Draft title is a working suggestion unless confirmed by the client.
> Source snapshot version: v${source.version} | Mode: ${formatProvenanceLine(analysis)}
> Notice: "Confirmed in request" reflects statements in the supplied client message, not formal contract approval or technical feasibility.

## Summary & Core Parameters
${formatField(brief.draftTitle)}
${formatField(brief.projectOverview)}
${formatField(brief.projectObjective)}
${formatField(brief.targetAudience)}
${formatField(brief.budget)}
${formatField(brief.timeline)}

${formatEntryList('Confirmed Scope', brief.confirmedScope)}
${formatEntryList('Deliverables', brief.deliverables)}
${formatEntryList('Functional Requirements', brief.functionalRequirements)}
${formatEntryList('Design Requirements', brief.designRequirements)}
${formatEntryList('Explicit Exclusions', brief.explicitExclusions)}
${formatEntryList('Responsibilities & Content Ownership', brief.responsibilities)}
${formatEntryList('Dependencies & Technical Constraints', brief.dependencies)}
${formatEntryList('Acceptance Criteria', brief.acceptanceCriteria)}
${formatEntryList('Open Decisions (To be confirmed)', brief.openDecisions)}

## Confirmed Deliverables Checklist
> Review checkboxes indicate internal review status only, not formal client sign-off.
${checklistLines}
${pendingChecklistBlock}
## Original Client Request (Immutable Snapshot v${source.version})
\`\`\`
${source.originalText}
\`\`\`
`;
}

export function exportConfirmedChecklistText(brief: ProjectBrief): string {
  const confirmed = brief.confirmedChecklist.filter((t) => !t.needsConfirmation);
  const pending = brief.confirmedChecklist.filter((t) => t.needsConfirmation);

  const lines: string[] = [
    'CONFIRMED DELIVERABLES CHECKLIST',
    '(Only explicitly supported items from the client request; review checks do not imply formal approval)',
    '',
  ];

  if (confirmed.length === 0) {
    lines.push('- No confirmed deliverables in the current request.');
  } else {
    confirmed.forEach((t, idx) => {
      lines.push(
        `${idx + 1}. [${t.reviewed ? 'Reviewed' : 'Pending Review'}] ${t.currentText} (Quote: "${t.evidenceQuotes[0] ?? ''}")`
      );
    });
  }

  if (pending.length > 0) {
    lines.push('');
    lines.push('PROPOSED CHANGES — NEEDS CLIENT CONFIRMATION (Excluded from Confirmed Scope)');
    pending.forEach((t, idx) => {
      lines.push(`${idx + 1}. [Proposed change — needs confirmation] ${t.currentText}`);
    });
  }

  if (brief.explicitExclusions.length > 0) {
    lines.push('');
    lines.push('EXPLICIT EXCLUSIONS (Do not implement)');
    brief.explicitExclusions.forEach((ex) => {
      lines.push(`- ${ex.currentValue}`);
    });
  }

  return lines.join('\n');
}

export function exportClarificationQuestionsText(
  questions: ClarificationQuestion[],
  format: 'whatsapp' | 'email' | 'plain'
): string {
  const texts = questions.map((q) => (q.editedQuestion?.trim() ? q.editedQuestion.trim() : q.question));

  if (format === 'whatsapp') {
    const lines = [
      'Hi! Thanks for sharing your project details. Before we finalize the scope and timeline, could you please confirm a few quick points?',
      '',
      ...texts.map((q, idx) => `${idx + 1}. ${q}`),
      '',
      'Once you share these details, I can send over the confirmed plan and timeline.',
    ];
    return lines.join('\n');
  }

  if (format === 'email') {
    const lines = [
      'Subject: Quick clarification questions to finalize your project brief',
      '',
      'Hi,',
      '',
      'Thank you for sending over your project request. To make sure we align on exact scope, timing, and responsibilities before starting work, could you clarify the following points?',
      '',
      ...questions.map((q, idx) => {
        const text = q.editedQuestion?.trim() ? q.editedQuestion.trim() : q.question;
        return `${idx + 1}. ${text}\n   Why this matters: ${q.reason}`;
      }),
      '',
      'Best regards,',
    ];
    return lines.join('\n');
  }

  return questions
    .map((q, idx) => {
      const text = q.editedQuestion?.trim() ? q.editedQuestion.trim() : q.question;
      return `${idx + 1}. [${q.priority}] ${text}\n   Reason: ${q.reason} (Links: ${q.linkedRequirementIds.join(', ')})`;
    })
    .join('\n\n');
}

export function exportRequirementAnalysisMarkdown(
  analysis: ValidatedAnalysis,
  source: SourceSnapshot
): string {
  const lines: string[] = [
    `# Requirement Analysis (${analysis.draftTitleSuggestion})`,
    `Source Snapshot: v${source.version} | Mode: ${formatProvenanceLine(analysis)}`,
    '',
    '## Extracted Requirements',
  ];

  for (const r of analysis.requirements) {
    const quotes =
      r.classification === 'MISSING'
        ? 'Not stated in the request.'
        : r.evidenceQuotes.length > 0
          ? r.evidenceQuotes.map((q) => `"${q}"`).join('; ')
          : 'Unverified quote blocked';
    lines.push(
      `- **${r.id} [${r.classification}] (${r.category})**: ${r.statement}\n  - Evidence: ${quotes}\n  - Notes: ${r.explanation}${r.reviewNote ? ` | Review Flag: ${r.reviewNote}` : ''}`
    );
  }

  return lines.join('\n');
}
