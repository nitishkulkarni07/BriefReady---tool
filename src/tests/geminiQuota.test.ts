import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AnalysisServiceError,
  clearModelCooldowns,
  computeBackoffMs,
  executeModelChainWithFallback,
  formatRetryDelay,
  getActiveModelCooldown,
  parseDurationToSeconds,
  parseGeminiQuotaError,
  PRIMARY_FLASH_MODEL,
  RESILIENCE_FALLBACK_MODEL,
} from '../server/geminiAnalyzer.ts';
import {
  clearSessionAnalysisCache,
  getCachedAnalysis,
  setCachedAnalysis,
} from '../shared/analysisCache.ts';
import { buildBriefFromAnalysis } from '../shared/briefBuilder.ts';
import { exportCompleteBriefMarkdown } from '../shared/exporters.ts';
import { SYNTHETIC_DEMO_PRESETS } from '../shared/sampleData.ts';
import type { SourceSnapshot, ValidatedAnalysis } from '../shared/types.ts';
import { validateAndGroundAnalysis } from '../shared/validation.ts';

const REAL_HYDROGEN_DAILY_QUOTA_ERROR = Object.assign(
  new Error(
    JSON.stringify({
      error: {
        code: 429,
        message:
          'You exceeded your current quota, please check your plan and billing details.\n* Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_requests, limit: 20, model: gemini-4-hydrogen, description: Generate content requests per day limit exceeded on Free Tier.\nPlease retry in 19h1m44.572560386s.',
        status: 'RESOURCE_EXHAUSTED',
        details: [
          {
            '@type': 'type.googleapis.com/google.rpc.QuotaFailure',
            violations: [
              {
                description: 'Generate content requests per day limit exceeded on Free Tier.',
                quotaMetric: 'generativelanguage.googleapis.com/generate_content_free_tier_requests',
                quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier',
                quotaDimensions: { location: 'global', model: 'gemini-4-hydrogen' },
                quotaValue: '20',
              },
            ],
          },
          {
            '@type': 'type.googleapis.com/google.rpc.RetryInfo',
            retryDelay: '68504s',
          },
        ],
      },
    })
  ),
  { name: 'ApiError', status: 429 }
);

const PER_MINUTE_RATE_LIMIT_ERROR = Object.assign(
  new Error(
    JSON.stringify({
      error: {
        code: 429,
        message: 'Rate limit exceeded per minute. Please retry in 2.4s.',
        status: 'RESOURCE_EXHAUSTED',
        details: [
          {
            '@type': 'type.googleapis.com/google.rpc.QuotaFailure',
            violations: [
              {
                quotaMetric: 'generativelanguage.googleapis.com/generate_content_requests',
                quotaId: 'GenerateRequestsPerMinutePerProjectPerModel-FreeTier',
                quotaDimensions: { model: 'gemini-3.5-flash-lite' },
              },
            ],
          },
          {
            '@type': 'type.googleapis.com/google.rpc.RetryInfo',
            retryDelay: '2.4s',
          },
        ],
      },
    })
  ),
  { name: 'ApiError', status: 429 }
);

test('Duration and retry-delay formatting parses RPC durations cleanly', () => {
  assert.equal(parseDurationToSeconds('68504s'), 68504);
  assert.equal(parseDurationToSeconds('2.4s'), 3);
  assert.equal(parseDurationToSeconds('19h1m44.572s'), 68505);
  assert.equal(formatRetryDelay(68504), '~19h 2m');
  assert.equal(formatRetryDelay(45), '45s');
});

test('parseGeminiQuotaError identifies exact daily quota vs per-minute rate limit', () => {
  const daily = parseGeminiQuotaError(REAL_HYDROGEN_DAILY_QUOTA_ERROR, PRIMARY_FLASH_MODEL);
  assert.equal(daily.isQuotaOrRateError, true);
  assert.equal(daily.isDailyQuotaExhausted, true);
  assert.equal(daily.retryAfterSeconds, 68504);
  assert.equal(daily.quotaId, 'GenerateRequestsPerDayPerProjectPerModel-FreeTier');

  const rpm = parseGeminiQuotaError(PER_MINUTE_RATE_LIMIT_ERROR, RESILIENCE_FALLBACK_MODEL);
  assert.equal(rpm.isQuotaOrRateError, true);
  assert.equal(rpm.isDailyQuotaExhausted, false);
  assert.equal(rpm.retryAfterSeconds, 3);
  assert.equal(rpm.quotaId, 'GenerateRequestsPerMinutePerProjectPerModel-FreeTier');
});

test('Daily quota exhaustion switches immediately to Flash-Lite fallback without retrying exhausted model', async () => {
  clearModelCooldowns();
  const calls: string[] = [];
  const sleeps: number[] = [];
  const controller = new AbortController();

  const firstRun = await executeModelChainWithFallback({
    primaryModel: PRIMARY_FLASH_MODEL,
    signal: controller.signal,
    deadlineMs: Date.now() + 45_000,
    invokeModel: async (modelName) => {
      calls.push(modelName);
      if (modelName === PRIMARY_FLASH_MODEL) {
        throw REAL_HYDROGEN_DAILY_QUOTA_ERROR;
      }
      return { ok: true };
    },
    sleepFn: async (ms) => {
      sleeps.push(ms);
    },
  });

  // Never retries exhausted daily quota on primary; falls back immediately to Flash-Lite
  assert.deepEqual(calls, [PRIMARY_FLASH_MODEL, RESILIENCE_FALLBACK_MODEL]);
  assert.deepEqual(sleeps, []);
  assert.equal(firstRun.usedModel, RESILIENCE_FALLBACK_MODEL);
  assert.equal(firstRun.fallbackFromModel, PRIMARY_FLASH_MODEL);
  assert.ok(getActiveModelCooldown(PRIMARY_FLASH_MODEL));

  // Second request skips primary while cooldown is active and calls Flash-Lite directly
  calls.length = 0;
  const secondRun = await executeModelChainWithFallback({
    primaryModel: PRIMARY_FLASH_MODEL,
    signal: controller.signal,
    deadlineMs: Date.now() + 45_000,
    invokeModel: async (modelName) => {
      calls.push(modelName);
      return { ok: true };
    },
  });

  assert.deepEqual(calls, [RESILIENCE_FALLBACK_MODEL]);
  assert.equal(secondRun.usedModel, RESILIENCE_FALLBACK_MODEL);
  assert.equal(secondRun.fallbackFromModel, PRIMARY_FLASH_MODEL);
  clearModelCooldowns();
});

test('Exhausting daily quotas on both Flash and Flash-Lite short-circuits subsequent calls with zero upstream retries', async () => {
  clearModelCooldowns();
  const calls: string[] = [];
  const controller = new AbortController();

  await assert.rejects(
    () =>
      executeModelChainWithFallback({
        primaryModel: PRIMARY_FLASH_MODEL,
        signal: controller.signal,
        deadlineMs: Date.now() + 45_000,
        invokeModel: async (modelName) => {
          calls.push(modelName);
          throw REAL_HYDROGEN_DAILY_QUOTA_ERROR;
        },
      }),
    (err: unknown) => {
      assert.ok(err instanceof AnalysisServiceError);
      assert.equal(err.code, 'QUOTA_EXCEEDED');
      assert.equal(err.statusCode, 429);
      assert.equal(err.quotaDetails?.limitType, 'daily_quota');
      assert.deepEqual(err.quotaDetails?.affectedModels, [
        PRIMARY_FLASH_MODEL,
        RESILIENCE_FALLBACK_MODEL,
      ]);
      return true;
    }
  );
  assert.deepEqual(calls, [PRIMARY_FLASH_MODEL, RESILIENCE_FALLBACK_MODEL]);

  // Next call must make ZERO upstream calls while both daily quotas are in cooldown
  calls.length = 0;
  await assert.rejects(
    () =>
      executeModelChainWithFallback({
        primaryModel: PRIMARY_FLASH_MODEL,
        signal: controller.signal,
        deadlineMs: Date.now() + 45_000,
        invokeModel: async (modelName) => {
          calls.push(modelName);
          return { ok: true };
        },
      }),
    (err: unknown) => err instanceof AnalysisServiceError && err.code === 'QUOTA_EXCEEDED'
  );
  assert.deepEqual(calls, []);
  clearModelCooldowns();
});

test('Transient per-minute rate limit uses bounded exponential backoff respecting provider retryDelay', async () => {
  clearModelCooldowns();
  assert.ok(computeBackoffMs(0, 3) >= 3000);
  assert.equal(computeBackoffMs(4, 25, 8000), 8000);

  let attempts = 0;
  const sleeps: number[] = [];
  const controller = new AbortController();

  const res = await executeModelChainWithFallback({
    primaryModel: RESILIENCE_FALLBACK_MODEL,
    signal: controller.signal,
    deadlineMs: Date.now() + 45_000,
    invokeModel: async () => {
      attempts += 1;
      if (attempts === 1) {
        throw PER_MINUTE_RATE_LIMIT_ERROR;
      }
      return { recovered: true };
    },
    sleepFn: async (ms) => {
      sleeps.push(ms);
    },
  });

  assert.equal(attempts, 2);
  assert.equal(sleeps.length, 1);
  assert.ok(sleeps[0] >= 3000 && sleeps[0] <= 8000);
  assert.deepEqual(res.result, { recovered: true });
  clearModelCooldowns();
});

test('Session cache returns cached live analysis tagged as session_cache and never caches demo mode', () => {
  clearSessionAnalysisCache();
  const preset = SYNTHETIC_DEMO_PRESETS[0];
  const source: SourceSnapshot = {
    sourceId: 'src-live-1',
    originalText: preset.text,
    version: 1,
    analyzedAt: '2026-12-10T10:00:00.000Z',
  };

  const liveOutcome = validateAndGroundAnalysis({
    rawInput: preset.raw,
    source,
    mode: 'live_gemini',
    modelIdentifier: RESILIENCE_FALLBACK_MODEL,
  });

  const freshLive: ValidatedAnalysis = {
    ...liveOutcome.validated,
    analysisSource: 'live_fresh',
  };

  setCachedAnalysis(preset.text, freshLive);
  const hit = getCachedAnalysis(preset.text);
  assert.ok(hit);
  assert.equal(hit.analysisSource, 'session_cache');
  assert.equal(hit.modelIdentifier, RESILIENCE_FALLBACK_MODEL);

  // Export clearly marks cached vs fresh vs demo
  const brief = buildBriefFromAnalysis(hit);
  const cachedMd = exportCompleteBriefMarkdown(brief, hit, source);
  assert.match(cachedMd, /Session-Cached Gemini Analysis \(gemini-3\.5-flash-lite\)/);

  // Different text misses cache
  assert.equal(getCachedAnalysis(`${preset.text} `), null);

  // Synthetic demo is never stored in live session cache
  clearSessionAnalysisCache();
  setCachedAnalysis(preset.text, { ...freshLive, mode: 'demo_synthetic', analysisSource: 'offline_demo' });
  assert.equal(getCachedAnalysis(preset.text), null);
});

test('All offline demonstration presets validate with 100% verbatim quotes and build valid briefs', () => {
  for (const preset of SYNTHETIC_DEMO_PRESETS) {
    const source: SourceSnapshot = {
      sourceId: `offline-${preset.id}`,
      originalText: preset.text,
      version: 1,
      analyzedAt: '2026-12-10T10:00:00.000Z',
    };
    const outcome = validateAndGroundAnalysis({
      rawInput: preset.raw,
      source,
      mode: 'demo_synthetic',
      modelIdentifier: 'offline-synthetic-demo',
    });
    assert.equal(outcome.needsRepair, false, `${preset.id} should not need repair`);
    assert.equal(
      outcome.validated.validationReport.validQuoteCount,
      outcome.validated.validationReport.totalQuoteCount,
      `${preset.id} quotes must match verbatim`
    );
    const brief = buildBriefFromAnalysis(outcome.validated);
    const md = exportCompleteBriefMarkdown(brief, outcome.validated, source);
    assert.match(md, /Offline Demonstration Mode \(Predefined Synthetic Example/);
  }
});
