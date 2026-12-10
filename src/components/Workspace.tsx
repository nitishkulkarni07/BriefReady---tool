import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Database, FlaskConical, RefreshCw, RotateCcw } from 'lucide-react';
import { getCachedAnalysis, setCachedAnalysis } from '../shared/analysisCache.ts';
import {
  addProposedChecklistTask,
  buildBriefFromAnalysis,
  computeOverviewStats,
  restoreBriefField,
  updateBriefEntryWithScopeProtection,
  updateBriefFieldWithScopeProtection,
  updateChecklistTaskWithScopeProtection,
} from '../shared/briefBuilder.ts';
import { BAKERY_SAMPLE_REQUEST, findSyntheticPresetByTextOrId } from '../shared/sampleData.ts';
import type {
  ProjectBrief,
  QuotaFailureDetails,
  SourceSnapshot,
  ValidatedAnalysis,
} from '../shared/types.ts';
import { MAX_INPUT_CHARS, PROMPT_VERSION, validateAndGroundAnalysis } from '../shared/validation.ts';
import { AnalysisOverview } from './AnalysisOverview.tsx';
import { BriefEditorPanel } from './BriefEditorPanel.tsx';
import { ClarificationPanel } from './ClarificationPanel.tsx';
import { ExportPanel } from './ExportPanel.tsx';
import { RequirementList } from './RequirementList.tsx';
import { SourcePanel, type ActiveHighlight, type AnalysisPhase } from './SourcePanel.tsx';

interface WorkspaceProps {
  initialLoadExample?: boolean;
  onConsumeInitialExample?: () => void;
}

type RightTab = 'requirements' | 'questions' | 'brief' | 'export';

interface ErrorBannerState {
  code: string;
  message: string;
  retryAfterSeconds?: number;
  quotaDetails?: QuotaFailureDetails;
}

interface PreDemoBackup {
  text: string;
  analysis: ValidatedAnalysis | null;
  brief: ProjectBrief | null;
}

export function Workspace({ initialLoadExample = false, onConsumeInitialExample }: WorkspaceProps) {
  const [requestText, setRequestText] = useState<string>('');
  const [versionCounter, setVersionCounter] = useState<number>(0);
  const [analysis, setAnalysis] = useState<ValidatedAnalysis | null>(null);
  const [brief, setBrief] = useState<ProjectBrief | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisPhase, setAnalysisPhase] = useState<AnalysisPhase>('idle');
  const [errorState, setErrorState] = useState<ErrorBannerState | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [activeRightTab, setActiveRightTab] = useState<RightTab>('requirements');
  const [mobilePane, setMobilePane] = useState<'source' | 'results'>('source');
  const [activeHighlight, setActiveHighlight] = useState<ActiveHighlight | null>(null);
  const [activeReqId, setActiveReqId] = useState<string | null>(null);
  const [highlightedQuestionId, setHighlightedQuestionId] = useState<string | null>(null);
  const [preDemoBackup, setPreDemoBackup] = useState<PreDemoBackup | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const isAnalyzingRef = useRef<boolean>(false);
  const initialHandledRef = useRef<boolean>(false);

  const isStale = Boolean(analysis && requestText !== analysis.source.originalText);

  const runSyntheticDemo = useCallback(
    (presetId?: string) => {
      if (isAnalyzingRef.current) return;
      const preset = presetId
        ? findSyntheticPresetByTextOrId(undefined, presetId)
        : findSyntheticPresetByTextOrId(requestText);

      if (requestText.trim() && requestText.trim() !== preset.text.trim()) {
        setPreDemoBackup({
          text: requestText,
          analysis,
          brief,
        });
      }

      const nextVersion = versionCounter + 1;
      setVersionCounter(nextVersion);
      setRequestText(preset.text);
      const snapshot: SourceSnapshot = {
        sourceId: `offline-demo-${preset.id}-${nextVersion}`,
        originalText: preset.text,
        version: nextVersion,
        analyzedAt: new Date().toISOString(),
      };
      const outcome = validateAndGroundAnalysis({
        rawInput: preset.raw,
        source: snapshot,
        mode: 'demo_synthetic',
        modelIdentifier: 'offline-synthetic-demo',
        promptVersion: PROMPT_VERSION,
      });
      const demoAnalysis: ValidatedAnalysis = {
        ...outcome.validated,
        analysisSource: 'offline_demo',
      };
      setAnalysis(demoAnalysis);
      setBrief(buildBriefFromAnalysis(demoAnalysis));
      setErrorState(null);
      setValidationError(null);
      setActiveRightTab('requirements');
      setMobilePane('results');
      setActiveHighlight(null);
      setActiveReqId(null);
    },
    [analysis, brief, requestText, versionCounter]
  );

  const handleRestoreFromDemo = useCallback(() => {
    if (!preDemoBackup) return;
    setRequestText(preDemoBackup.text);
    setAnalysis(preDemoBackup.analysis);
    setBrief(preDemoBackup.brief);
    setPreDemoBackup(null);
    setErrorState(null);
    setActiveHighlight(null);
    setActiveReqId(null);
  }, [preDemoBackup]);

  const handleAnalyze = useCallback(
    async (overrideText?: string, options?: { forceFresh?: boolean }) => {
      // Prevent duplicate concurrent API requests
      if (isAnalyzingRef.current) {
        return;
      }

      const targetText = typeof overrideText === 'string' ? overrideText : requestText;
      if (!targetText.trim()) {
        setValidationError('Please paste a client project request before running analysis.');
        return;
      }
      if (targetText.length > MAX_INPUT_CHARS) {
        setValidationError(
          `Request exceeds the ${MAX_INPUT_CHARS.toLocaleString()}-character limit. Shorten the message before analysing.`
        );
        return;
      }
      setValidationError(null);
      setErrorState(null);
      setPreDemoBackup(null);

      // Session cache lookup for identical analysed requests (avoids unnecessary Gemini API calls)
      if (!options?.forceFresh) {
        const cached = getCachedAnalysis(targetText);
        if (cached) {
          const builtBrief = buildBriefFromAnalysis(cached);
          setAnalysis(cached);
          setBrief(builtBrief);
          setActiveHighlight(null);
          setActiveReqId(null);
          setActiveRightTab('requirements');
          setMobilePane('results');
          return;
        }
      }

      const controller = new AbortController();
      abortRef.current = controller;
      isAnalyzingRef.current = true;

      const nextVersion = versionCounter + 1;
      setIsAnalyzing(true);
      setAnalysisPhase('preparing');

      try {
        setAnalysisPhase('awaiting_model');
        const response = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ requestText: targetText, version: nextVersion }),
          signal: controller.signal,
        });

        const rawBody = await response.text();
        let payload: {
          code?: string;
          message?: string;
          retryAfterSeconds?: number;
          quotaDetails?: QuotaFailureDetails;
          analysis?: ValidatedAnalysis;
        } | null = null;
        try {
          payload = rawBody
            ? (JSON.parse(rawBody) as {
                code?: string;
                message?: string;
                retryAfterSeconds?: number;
                quotaDetails?: QuotaFailureDetails;
                analysis?: ValidatedAnalysis;
              })
            : null;
        } catch {
          payload = null;
        }

        if (!response.ok) {
          // Preserve existing requestText, analysis, and draft edits on failure
          const fallbackMsg =
            response.status === 401 || response.status === 403
              ? 'Authentication error communicating with the analysis service.'
              : response.status === 429
                ? 'Gemini quota or rate limit reached. Your request and draft edits remain safe — wait before retrying or switch to Offline Demonstration Mode.'
                : response.status === 409
                  ? 'An identical analysis request is already running. Please wait for it to complete.'
                  : response.status >= 500
                    ? `Analysis server returned HTTP ${response.status}. Your input and edits remain safe; please retry.`
                    : `Request could not be processed (HTTP ${response.status}).`;
          setErrorState({
            code: payload?.code || (response.status >= 500 ? 'UPSTREAM_ERROR' : 'INVALID_INPUT'),
            message: payload?.message || fallbackMsg,
            retryAfterSeconds: payload?.retryAfterSeconds,
            quotaDetails: payload?.quotaDetails,
          });
          return;
        }

        if (!payload?.analysis) {
          setErrorState({
            code: 'INVALID_MODEL_RESPONSE',
            message: 'Server returned an unexpected empty response. Your input and edits remain safe; please retry.',
          });
          return;
        }

        setAnalysisPhase('building_brief');
        const validated: ValidatedAnalysis = {
          ...payload.analysis,
          analysisSource: payload.analysis.analysisSource ?? 'live_fresh',
        };
        setCachedAnalysis(targetText, validated);
        const builtBrief = buildBriefFromAnalysis(validated);
        setVersionCounter(nextVersion);
        setAnalysis(validated);
        setBrief(builtBrief);
        setActiveHighlight(null);
        setActiveReqId(null);
        setActiveRightTab('requirements');
        setMobilePane('results');
      } catch (err) {
        // Preserve original request and draft whenever analysis fails
        if (err instanceof DOMException && err.name === 'AbortError') {
          setErrorState({
            code: 'CANCELLED',
            message: 'Analysis was cancelled. Your original request text and draft edits have been preserved.',
          });
        } else {
          setErrorState({
            code: 'NETWORK_ERROR',
            message:
              'Network error communicating with the analysis server. Check your connection and retry; your input and edits remain safe.',
          });
        }
      } finally {
        isAnalyzingRef.current = false;
        abortRef.current = null;
        setIsAnalyzing(false);
        setAnalysisPhase('idle');
      }
    },
    [requestText, versionCounter]
  );

  // Trigger initial bakery demo if user clicked "Try an Example" from Landing Page
  useEffect(() => {
    if (initialLoadExample && !initialHandledRef.current) {
      initialHandledRef.current = true;
      setRequestText(BAKERY_SAMPLE_REQUEST);
      onConsumeInitialExample?.();
      void handleAnalyze(BAKERY_SAMPLE_REQUEST);
    }
  }, [initialLoadExample, onConsumeInitialExample, handleAnalyze]);

  const handleLoadExample = (text: string) => {
    setRequestText(text);
    setValidationError(null);
    setErrorState(null);
    setPreDemoBackup(null);
  };

  const handleClearWorkspace = () => {
    if (abortRef.current) abortRef.current.abort();
    isAnalyzingRef.current = false;
    setRequestText('');
    setAnalysis(null);
    setBrief(null);
    setErrorState(null);
    setValidationError(null);
    setPreDemoBackup(null);
    setActiveHighlight(null);
    setActiveReqId(null);
    setHighlightedQuestionId(null);
    setMobilePane('source');
  };

  const handleSelectEvidence = (reqId: string, quote: string, occurrenceIndex: number) => {
    if (!analysis) return;
    const req = analysis.requirements.find((r) => r.id === reqId);
    if (!req) return;
    const match = req.evidenceMatches.find((m) => m.quote === quote);
    setActiveReqId(reqId);
    setActiveHighlight({
      requirementId: reqId,
      classification: req.classification,
      quote,
      spans: match?.matches ?? [],
      selectedOccurrence: occurrenceIndex,
    });
    setMobilePane('source');
  };

  const handleSelectRequirementFromSource = (reqId: string) => {
    setActiveReqId(reqId);
    setActiveRightTab('requirements');
    setMobilePane('results');
    const req = analysis?.requirements.find((r) => r.id === reqId);
    if (req && req.evidenceQuotes.length > 0) {
      const firstQuote = req.evidenceQuotes[0];
      const match = req.evidenceMatches.find((m) => m.quote === firstQuote);
      setActiveHighlight({
        requirementId: req.id,
        classification: req.classification,
        quote: firstQuote,
        spans: match?.matches ?? [],
        selectedOccurrence: 0,
      });
    }
    setTimeout(() => {
      document.getElementById(`req-card-${reqId}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  const handleJumpToQuestion = (questionId: string) => {
    setHighlightedQuestionId(questionId);
    setActiveRightTab('questions');
    setMobilePane('results');
    setTimeout(() => {
      document.getElementById(`question-card-${questionId}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  const handleJumpToRequirement = (reqId: string) => {
    setActiveReqId(reqId);
    setActiveRightTab('requirements');
    setMobilePane('results');
    setTimeout(() => {
      document.getElementById(`req-card-${reqId}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  const stats = useMemo(() => {
    if (!analysis || !brief) return null;
    return computeOverviewStats(analysis, brief);
  }, [analysis, brief]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Mobile Pane Switcher */}
      <div className="mb-4 flex lg:hidden rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-indigo-500/20 dark:bg-[#0A1022] no-print">
        <button
          type="button"
          onClick={() => setMobilePane('source')}
          className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            mobilePane === 'source'
              ? 'bg-white text-slate-900 shadow-sm dark:bg-indigo-600 dark:text-white'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          1. Client Request &amp; Evidence
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('results')}
          className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            mobilePane === 'results'
              ? 'bg-white text-slate-900 shadow-sm dark:bg-indigo-600 dark:text-white'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          2. Analysis, Questions &amp; Brief
        </button>
      </div>

      {/* Two-Column Intelligence Command Centre */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Left Column: Immutable Request & Evidence Intelligence */}
        <div
          className={`min-w-0 lg:col-span-5 lg:sticky lg:top-20 no-print ${
            mobilePane === 'source' ? 'block' : 'hidden lg:block'
          }`}
        >
          <SourcePanel
            requestText={requestText}
            onChangeRequestText={(val) => {
              setRequestText(val);
              if (validationError) setValidationError(null);
            }}
            analyzedSource={analysis?.source ?? null}
            isStale={isStale}
            isAnalyzing={isAnalyzing}
            analysisPhase={analysisPhase}
            onAnalyze={() => void handleAnalyze()}
            onCancelAnalyze={() => abortRef.current?.abort()}
            onLoadExample={handleLoadExample}
            onOpenOfflineDemo={(presetId) => runSyntheticDemo(presetId)}
            onClearWorkspace={handleClearWorkspace}
            activeHighlight={activeHighlight}
            onChangeHighlightOccurrence={(idx) =>
              setActiveHighlight((prev) => (prev ? { ...prev, selectedOccurrence: idx } : null))
            }
            allAnalyzedRequirements={analysis?.requirements ?? []}
            onSelectRequirementFromSource={handleSelectRequirementFromSource}
            validationError={validationError}
          />
        </div>

        {/* Right Column: Overview, Requirements, Questions, Brief & Export */}
        <div className={`min-w-0 lg:col-span-7 space-y-4 ${mobilePane === 'results' ? 'block' : 'hidden lg:block'}`}>
          {/* Error Banner */}
          {errorState && (
            <div
              role="alert"
              className="aurora-glass rounded-2xl border border-rose-500/45 bg-rose-50/90 p-4 text-xs text-rose-900 dark:bg-rose-950/35 dark:text-rose-200 no-print"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                <div className="flex-1 space-y-2">
                  <div className="font-semibold">{errorState.message}</div>
                  {errorState.quotaDetails && (
                    <div className="rounded-lg border border-rose-500/25 bg-white/60 px-2.5 py-1.5 text-[11px] text-rose-900 dark:bg-black/25 dark:text-rose-200">
                      <span>
                        <strong>Limit:</strong>{' '}
                        {errorState.quotaDetails.limitType === 'daily_quota'
                          ? 'Daily quota exhausted (not retried repeatedly)'
                          : errorState.quotaDetails.limitType === 'local_rate_limit'
                            ? 'Local request rate limit'
                            : 'Provider rate limit'}
                      </span>
                      {errorState.quotaDetails.affectedModels.length > 0 && (
                        <span>
                          {' · '}
                          <strong>Model(s):</strong> {errorState.quotaDetails.affectedModels.join(', ')}
                        </span>
                      )}
                      {typeof errorState.quotaDetails.retryAfterSeconds === 'number' && (
                        <span>
                          {' · '}
                          <strong>Provider retry delay:</strong> {errorState.quotaDetails.retryAfterSeconds}s
                        </span>
                      )}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isAnalyzing}
                      onClick={() => void handleAnalyze()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-3 py-1.5 font-semibold text-white hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Retry Analysis</span>
                    </button>

                    <button
                      type="button"
                      disabled={isAnalyzing}
                      onClick={() => runSyntheticDemo()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/60 bg-white px-3 py-1.5 font-semibold text-violet-900 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-violet-500/50 dark:bg-[#0B1124] dark:text-violet-200 dark:hover:bg-violet-950/50 cursor-pointer"
                    >
                      <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open Offline Demonstration Mode (Synthetic Example)</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Clearly Labelled Offline Demonstration Banner */}
          {analysis?.mode === 'demo_synthetic' && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-violet-500/40 bg-violet-50 px-4 py-2.5 text-xs text-violet-950 dark:bg-violet-950/30 dark:text-violet-200 no-print"
            >
              <div className="flex items-center gap-2">
                <FlaskConical className="h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" aria-hidden="true" />
                <span>
                  <strong>Offline Demonstration Mode (Predefined Synthetic Example — Not Live AI):</strong> Displaying
                  synthetic preset output. All evidence checks, scope protection, and exports remain fully functional
                  offline.
                </span>
              </div>
              {preDemoBackup && (
                <button
                  type="button"
                  onClick={handleRestoreFromDemo}
                  className="inline-flex items-center gap-1 rounded-lg border border-violet-400/50 bg-white/80 px-2.5 py-1 font-semibold text-violet-900 hover:bg-white dark:border-violet-500/40 dark:bg-[#0B1124] dark:text-violet-100 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Restore Previous Request</span>
                </button>
              )}
            </div>
          )}

          {/* Clearly Labelled Session Cache Banner */}
          {analysis?.mode === 'live_gemini' && analysis.analysisSource === 'session_cache' && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/40 bg-amber-50/90 px-4 py-2.5 text-xs text-amber-950 dark:bg-amber-950/25 dark:text-amber-200 no-print"
            >
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <span>
                  <strong>Session Cache:</strong> Reusing validated analysis previously generated by{' '}
                  <strong>{analysis.modelIdentifier}</strong> — no duplicate Gemini API call was made.
                </span>
              </div>
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => void handleAnalyze(requestText, { forceFresh: true })}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-white/80 px-2.5 py-1 font-semibold text-amber-900 hover:bg-white disabled:opacity-50 dark:border-amber-500/40 dark:bg-[#0B1124] dark:text-amber-100 cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>Run Fresh AI Analysis</span>
              </button>
            </div>
          )}

          {!analysis || !brief || !stats ? (
            <div className="aurora-glass rounded-2xl border border-slate-200 p-8 text-center dark:border-indigo-500/25">
              <p className="text-xs font-medium text-indigo-600 dark:text-cyan-400">Requirement Command Centre</p>
              <h2 className="mt-2 font-display text-xl font-semibold text-slate-900 dark:text-white">
                Ready to analyse a project request
              </h2>
              <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Paste a client email or chat message on the left, or load an example preset, then click{' '}
                <strong>Analyse Request</strong> to extract verified requirements, flag uncertainty, and build an
                editable brief.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => {
                    setRequestText(BAKERY_SAMPLE_REQUEST);
                    void handleAnalyze(BAKERY_SAMPLE_REQUEST);
                  }}
                  className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-600/20 hover:from-indigo-500 hover:to-cyan-500 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  Load &amp; Analyse Bakery Example
                </button>
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => runSyntheticDemo('bakery-demo')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/50 bg-violet-50 px-4 py-2.5 text-xs font-semibold text-violet-900 hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-violet-500/40 dark:bg-violet-950/35 dark:text-violet-200 cursor-pointer"
                >
                  <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Preview Offline Demo</span>
                </button>
              </div>
            </div>
          ) : !analysis.isProjectRequest ? (
            <div className="aurora-glass rounded-2xl border border-amber-500/40 bg-amber-50/90 p-6 dark:bg-amber-950/20">
              <h2 className="font-display text-base font-semibold text-amber-900 dark:text-amber-200">
                No Project Request Identified
              </h2>
              <p className="mt-2 text-sm text-amber-800 dark:text-amber-300">{analysis.nonProjectMessage}</p>
              <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
                Confirmed deliverables returned: 0. Paste a message describing a website, app, or design project to
                generate a brief.
              </p>
            </div>
          ) : (
            <>
              <div className="no-print">
                <AnalysisOverview
                  analysis={analysis}
                  stats={stats}
                  isAnalyzing={isAnalyzing}
                  onRefreshFreshAnalysis={() => void handleAnalyze(requestText, { forceFresh: true })}
                />
              </div>

              {/* Workspace Sub-Navigation Tabs */}
              <div
                role="tablist"
                aria-label="Analysis workspace sections"
                className="aurora-glass flex flex-wrap items-center gap-1 rounded-2xl border border-slate-200 p-1.5 dark:border-indigo-500/25 no-print"
              >
                {(
                  [
                    { id: 'requirements', label: `Requirements (${analysis.requirements.length})` },
                    { id: 'questions', label: `Questions (${analysis.questions.length})` },
                    {
                      id: 'brief',
                      label:
                        stats.proposedEditsCount > 0
                          ? `Brief & Checklist (${stats.proposedEditsCount} proposed)`
                          : 'Brief & Checklist',
                    },
                    { id: 'export', label: 'Export & Print' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeRightTab === tab.id}
                    onClick={() => setActiveRightTab(tab.id)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      activeRightTab === tab.id
                        ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-600/25'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-indigo-500/15 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {activeRightTab === 'requirements' && (
                <RequirementList
                  requirements={analysis.requirements}
                  activeRequirementId={activeReqId}
                  onSelectEvidence={handleSelectEvidence}
                  onJumpToQuestion={handleJumpToQuestion}
                />
              )}

              {activeRightTab === 'questions' && (
                <ClarificationPanel
                  questions={analysis.questions}
                  onEditQuestion={(qId, nextText) => {
                    setAnalysis((prev) =>
                      prev
                        ? {
                            ...prev,
                            questions: prev.questions.map((q) =>
                              q.id === qId ? { ...q, editedQuestion: nextText } : q
                            ),
                          }
                        : null
                    );
                  }}
                  onRestoreQuestion={(qId) => {
                    setAnalysis((prev) =>
                      prev
                        ? {
                            ...prev,
                            questions: prev.questions.map((q) =>
                              q.id === qId ? { ...q, editedQuestion: undefined } : q
                            ),
                          }
                        : null
                    );
                  }}
                  onJumpToRequirement={handleJumpToRequirement}
                  highlightedQuestionId={highlightedQuestionId}
                />
              )}

              {activeRightTab === 'brief' && (
                <BriefEditorPanel
                  brief={brief}
                  requirements={analysis.requirements}
                  onUpdateField={(key, val) =>
                    setBrief((prev) =>
                      prev ? { ...prev, [key]: updateBriefFieldWithScopeProtection(prev[key], val) } : null
                    )
                  }
                  onRestoreField={(key) =>
                    setBrief((prev) => (prev ? { ...prev, [key]: restoreBriefField(prev[key]) } : null))
                  }
                  onUpdateEntry={(sectionKey, entryId, val) => {
                    setBrief((prev) => {
                      if (!prev) return null;
                      const list = prev[sectionKey];
                      if (!Array.isArray(list)) return prev;
                      return {
                        ...prev,
                        [sectionKey]: list.map((entry) => {
                          if (!('currentValue' in entry) || entry.id !== entryId) return entry;
                          const origQuotes =
                            analysis.requirements.find((r) => r.id === entry.sourceRequirementId)?.evidenceQuotes ??
                            [];
                          return updateBriefEntryWithScopeProtection(entry, val, origQuotes);
                        }),
                      };
                    });
                  }}
                  onRestoreEntry={(sectionKey, entryId) => {
                    setBrief((prev) => {
                      if (!prev) return null;
                      const list = prev[sectionKey];
                      if (!Array.isArray(list)) return prev;
                      return {
                        ...prev,
                        [sectionKey]: list.map((entry) => {
                          if (!('currentValue' in entry) || entry.id !== entryId) return entry;
                          const origQuotes =
                            analysis.requirements.find((r) => r.id === entry.sourceRequirementId)?.evidenceQuotes ??
                            [];
                          return updateBriefEntryWithScopeProtection(entry, entry.originalValue, origQuotes);
                        }),
                      };
                    });
                  }}
                  onToggleChecklistReviewed={(taskId) => {
                    setBrief((prev) =>
                      prev
                        ? {
                            ...prev,
                            confirmedChecklist: prev.confirmedChecklist.map((t) =>
                              t.id === taskId ? { ...t, reviewed: !t.reviewed } : t
                            ),
                          }
                        : null
                    );
                  }}
                  onUpdateChecklistText={(taskId, newText) => {
                    setBrief((prev) =>
                      prev
                        ? {
                            ...prev,
                            confirmedChecklist: prev.confirmedChecklist.map((t) => {
                              if (t.id !== taskId) return t;
                              const origQuotes =
                                analysis.requirements.find((r) => r.id === t.sourceRequirementId)?.evidenceQuotes ??
                                [];
                              return updateChecklistTaskWithScopeProtection(t, newText, origQuotes);
                            }),
                          }
                        : null
                    );
                  }}
                  onRestoreChecklistTask={(taskId) => {
                    setBrief((prev) =>
                      prev
                        ? {
                            ...prev,
                            confirmedChecklist: prev.confirmedChecklist.map((t) => {
                              if (t.id !== taskId) return t;
                              const origQuotes =
                                analysis.requirements.find((r) => r.id === t.sourceRequirementId)?.evidenceQuotes ??
                                [];
                              return updateChecklistTaskWithScopeProtection(t, t.originalText, origQuotes);
                            }),
                          }
                        : null
                    );
                  }}
                  onAddProposedChecklistTask={(text) => {
                    setBrief((prev) =>
                      prev
                        ? {
                            ...prev,
                            confirmedChecklist: [...prev.confirmedChecklist, addProposedChecklistTask(text)],
                          }
                        : null
                    );
                  }}
                />
              )}

              {activeRightTab === 'export' && (
                <ExportPanel brief={brief} analysis={analysis} source={analysis.source} />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
