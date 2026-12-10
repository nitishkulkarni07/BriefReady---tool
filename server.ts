import 'dotenv/config';
import crypto from 'node:crypto';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  analyzeProjectRequest,
  AnalysisServiceError,
  getActiveModelCooldown,
  getCandidateModels,
  getModelCooldownSnapshot,
  RESILIENCE_FALLBACK_MODEL,
  resolveConfiguredModel,
} from './src/server/geminiAnalyzer.ts';
import { MAX_INPUT_CHARS, PROMPT_VERSION } from './src/shared/validation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

// Basic per-IP sliding-window rate limiter & in-flight duplicate guard
const rateWindowMs = 60_000;
const maxRequestsPerWindow = 15;
const ipHits = new Map<string, number[]>();
const inFlightHashes = new Set<string>();

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSeconds?: number } {
  const now = Date.now();
  const timestamps = (ipHits.get(ip) ?? []).filter((ts) => now - ts < rateWindowMs);
  if (timestamps.length >= maxRequestsPerWindow) {
    ipHits.set(ip, timestamps);
    const oldest = timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + rateWindowMs - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }
  timestamps.push(now);
  ipHits.set(ip, timestamps);
  return { allowed: true };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '64kb' }));

  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err) {
      const errType = (err as { type?: string }).type;
      if (errType === 'entity.too.large') {
        res.status(413).json({
          code: 'INVALID_INPUT',
          message: 'Request payload is too large. Keep your pasted project request under 6,000 characters.',
        });
        return;
      }
      if (errType === 'entity.parse.failed') {
        res.status(400).json({
          code: 'INVALID_INPUT',
          message: 'Malformed JSON request body.',
        });
        return;
      }
    }
    next(err);
  });

  app.get('/api/health', (_req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    const apiConfigured = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
    const { model: primaryModel, overriddenInvalidEnv } = resolveConfiguredModel();
    const candidates = getCandidateModels(primaryModel);
    const activeModel =
      candidates.find((candidate) => getActiveModelCooldown(candidate) === null) ?? primaryModel;

    res.json({
      status: 'ok',
      apiConfigured,
      model: activeModel,
      primaryModel,
      fallbackModel: RESILIENCE_FALLBACK_MODEL,
      modelCooldowns: getModelCooldownSnapshot(),
      modelOverrideFallbackActive: overriddenInvalidEnv,
      promptVersion: PROMPT_VERSION,
      maxInputChars: MAX_INPUT_CHARS,
    });
  });

  app.post('/api/analyze', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    const rateCheck = checkRateLimit(clientIp);
    if (!rateCheck.allowed) {
      if (rateCheck.retryAfterSeconds) {
        res.setHeader('Retry-After', String(rateCheck.retryAfterSeconds));
      }
      res.status(429).json({
        code: 'RATE_LIMITED',
        message: `Local request rate limit reached (${maxRequestsPerWindow} requests/minute). Please wait ${rateCheck.retryAfterSeconds ?? 15}s and retry; your input and edits remain safe.`,
        retryAfterSeconds: rateCheck.retryAfterSeconds,
        quotaDetails: {
          limitType: 'local_rate_limit',
          retryAfterSeconds: rateCheck.retryAfterSeconds,
          affectedModels: [],
        },
      });
      return;
    }

    const requestText = typeof req.body?.requestText === 'string' ? req.body.requestText : '';
    const version =
      typeof req.body?.version === 'number' && Number.isFinite(req.body.version) && req.body.version > 0
        ? Math.floor(req.body.version)
        : 1;

    if (!requestText.trim()) {
      res.status(400).json({
        code: 'INVALID_INPUT',
        message: 'Please paste a client project request before analysing.',
      });
      return;
    }

    if (requestText.length > MAX_INPUT_CHARS) {
      res.status(400).json({
        code: 'INVALID_INPUT',
        message: `Request exceeds the ${MAX_INPUT_CHARS.toLocaleString()}-character limit.`,
      });
      return;
    }

    // Hash only for duplicate in-flight check — never log raw client text
    const requestHash = crypto.createHash('sha256').update(`${clientIp}:${requestText}`).digest('hex');
    if (inFlightHashes.has(requestHash)) {
      res.status(409).json({
        code: 'DUPLICATE_REQUEST',
        message: 'An identical analysis request is already running. Please wait for it to finish.',
      });
      return;
    }

    inFlightHashes.add(requestHash);
    const abortController = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    });

    try {
      const { analysis, latencyMs } = await analyzeProjectRequest({
        requestText,
        version,
        externalAbortSignal: abortController.signal,
      });

      // Log only non-sensitive telemetry (never raw client text or briefs)
      console.info(
        JSON.stringify({
          event: 'analysis_completed',
          mode: analysis.mode,
          model: analysis.modelIdentifier,
          fallbackFromModel: analysis.fallbackFromModel ?? null,
          latencyMs,
          itemCount: analysis.requirements.length,
          validationPassed: analysis.validationReport.passed,
          repaired: analysis.validationReport.repairedAttempted,
        })
      );

      res.json({ analysis, latencyMs });
    } catch (err) {
      if (err instanceof AnalysisServiceError) {
        console.warn(
          JSON.stringify({
            event: 'analysis_error',
            code: err.code,
            statusCode: err.statusCode,
            retryAfterSeconds: err.retryAfterSeconds ?? null,
            affectedModels: err.quotaDetails?.affectedModels ?? [],
          })
        );
        if (err.statusCode === 429 && err.retryAfterSeconds) {
          res.setHeader('Retry-After', String(err.retryAfterSeconds));
        }
        res.status(err.statusCode).json({
          code: err.code,
          message: err.message,
          retryAfterSeconds: err.retryAfterSeconds,
          quotaDetails: err.quotaDetails,
        });
        return;
      }

      console.error(JSON.stringify({ event: 'analysis_unexpected_error' }));
      res.status(500).json({
        code: 'UPSTREAM_ERROR',
        message: 'Unexpected server error while processing your request. Your input has been preserved.',
      });
    } finally {
      inFlightHashes.delete(requestHash);
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.info(`BriefReady server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BriefReady server:', err);
  process.exit(1);
});
