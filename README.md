# BriefReady

**Tagline:** From vague requests to validated project briefs.

BriefReady turns a single pasted client project request into an editable, evidence-grounded project brief. It separates **Confirmed** requirements supported by exact source quotations from **Unclear** wording and **Missing** decisions, surfaces the highest-impact clarification questions first, and prevents unverified user edits from masquerading as confirmed client scope.

---

## 1. Problem Statement

Freelancers, small agencies, and student project teams routinely receive incomplete project requests over email or chat (for example: *"Build a modern website quickly"*). These messages rarely settle page structure, content ownership, exact calendar dates, budget ceilings, or acceptance criteria. Standard AI brief generators often fill in those gaps silently with assumptions, creating mismatched expectations before development begins.

BriefReady ensures that **never** happens:
- **Confirmed** means explicitly stated in the supplied client message (not formal contract approval or technical feasibility).
- **Unclear** preserves vague, conditional, relative, or contradictory statements with exact quotes.
- **Missing** surfaces relevant open decisions marked **To be confirmed** with zero fabricated quotations.

---

## 2. Product Workflow

1. **Paste a project request:** Enter up to 6,000 characters of an email or chat message. The original text is locked as an immutable source snapshot (`v1`, `v2`, ...).
2. **Analyse requirements & detect ambiguity:** A server-side Gemini endpoint extracts atomic items, validates schemas with Zod, locates verbatim quotes programmatically, runs meaning guards, and ranks clarification questions.
3. **Inspect Evidence Intelligence:** Click any confirmed or unclear requirement card (or quotation) to highlight and scroll to its exact phrase in the original message, including cycling through repeated occurrences.
4. **Resolve first questions:** Review the top 5 highest-impact questions (ordered across 5 transparent impact tiers), edit them if desired, and copy formatted drafts for WhatsApp or email.
5. **Edit safely & export:** Edit brief fields or checklist items under the **Scope Protection Engine**, then copy or download Markdown, plain text, or print-ready documents.

---

## 3. Architecture

```text
+-----------------------------------+
|        Browser (React + TS)       |
|  - SourcePanel (Evidence Trace)   |
|  - RequirementList & Overview     |
|  - ClarificationPanel (Top 5)     |
|  - BriefEditor + Scope Protection |
|  - Exporters (MD / TXT / Print)   |
+-----------------+-----------------+
                  | POST /api/analyze (<= 6,000 chars)
                  v
+-----------------------------------+
|     Node.js + Express Server      |
|  - Per-IP Rate Limit & Dedup      |
|  - Prompt-Injection Delimiters    |
|  - GEMINI_API_KEY (Server-only)   |
+-----------------+-----------------+
                  | Structured JSON (responseSchema)
                  v
+-----------------------------------+
|    Google Gemini API              |
|  - Model: gemini-4-hydrogen       |
|  - Single extraction call (+1     |
|    bounded repair if needed)      |
+-----------------+-----------------+
                  |
                  v
+-----------------------------------+
|  Deterministic Validation Layer   |
|  - Zod runtime schema validation  |
|  - Exact substring span matching  |
|  - Negation / Conditional /       |
|    Relative-date meaning guards   |
|  - Question ranking & dedup       |
+-----------------------------------+
```

---

## 4. Three Named Hackathon Improvements

1. **Better Evidence and Meaning Checks** (`src/shared/validation.ts`)
   - Character positions are computed strictly in application code (`findExactQuoteSpans`), never trusted from LLM offsets.
   - Meaning guards block negated phrases (`"We do not need online payments"`), conditional requests (`"if it is easy"`), and relative deadlines (`"before the festival"`, `"ASAP"`) from entering confirmed deliverables.
   - Approximate budgets (`"around ₹15,000"`) preserve approximation qualifiers.
2. **More Useful First Questions** (`src/shared/questions.ts`)
   - Transparent 5-tier impact ranking: (1) Project scope & boundaries, (2) Feasible deadlines, (3) Budget & dependencies, (4) Responsibilities & acceptance criteria, (5) Design & preferences.
   - Near-duplicate questions are filtered via token similarity, and questions targeting already-settled `CONFIRMED` items are suppressed.
3. **Safer Editing and Recovery** (`src/shared/briefBuilder.ts`, `src/components/BriefEditorPanel.tsx`)
   - Substantive edits to any brief field or checklist task strip inherited client quotations, apply **`Proposed change — needs confirmation`**, remove edited items from the confirmed deliverables checklist, and provide one-click **Restore original**.
   - Editing the source request flags existing analysis as **Outdated** while keeping user edits recoverable.

---

## 5. Technology Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Backend:** Node.js, Express (`server.ts`)
- **AI & Validation:** `@google/genai` SDK (`gemini-4-hydrogen`, replaceable via `GEMINI_MODEL`), Zod v4
- **Testing & Evaluation:** `node:test` via `tsx --test`, deterministic evaluation runner (`src/eval/runEval.ts`)

---

## 6. Installation & Environment Variables

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Environment Variables (`.env.example`)
- `GEMINI_API_KEY`: Server-side API key for Google Gemini. Never exposed to browser bundles.
- `GEMINI_MODEL`: Optional override for the Gemini model identifier (defaults to `gemini-4-hydrogen`).
- `APP_URL`: Hosted application URL.

If `GEMINI_API_KEY` is not configured, BriefReady never fakes an AI response; it surfaces a configuration notice and lets you test the full validation, highlighting, and editing pipeline using a clearly labelled **Demonstration Mode (Synthetic Example)** on the bakery sample.

---

## 7. Testing & Evaluation

Run automated unit tests (covering validation, evidence spans, negations, conditionals, prompt injection schema safety, scope protection, and export consistency):

```bash
npm test
```

Run the reproducible evaluation harness across development and held-out synthetic cases (reporting numerators and denominators):

```bash
npm run eval
```

---

## 8. Deployment (Google Cloud Run Compatible)

```bash
npm run build
NODE_ENV=production npm start
```

Set `GEMINI_API_KEY` and `PORT` (defaults to `3000`) in the Cloud Run service environment.

---

## 9. Privacy, Security & Known Limitations

- **Privacy:** Submitted client text is sent from `/api/analyze` to Google Gemini. Application state resides strictly in browser memory with a one-click **Clear Workspace** reset. The server does not log raw client text or generated briefs. Do not paste confidential client credentials or personal data. Provider retention and abuse-monitoring policies apply separately.
- **Prompt Injection Defense:** Client text is wrapped inside `<untrusted_client_request>` tags with explicit system instructions treating it strictly as untrusted data, reinforced by server-side Zod and deterministic meaning validation.
- **Limitations:** Designed for English-language website and digital-design project requests. An exact source quotation confirms where words appear in the request, not that an AI interpretation is guaranteed semantically accurate—human review remains essential.

---

## 10. Future Roadmap

- Client-reply reconciliation (paste client answers and inspect structured before/after brief diffs).
- Domain-specific question templates and evaluated multilingual / Hinglish support.
- Optional authenticated workspace history once single-request validation gates remain green.
