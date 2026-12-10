import type { ValidatedAnalysis } from './types.ts';
import { PROMPT_VERSION } from './validation.ts';

const STORAGE_KEY_PREFIX = `briefready_session_cache:${PROMPT_VERSION}:`;
const memoryCache = new Map<string, ValidatedAnalysis>();

function makeCacheKey(requestText: string): string {
  // Normalize line endings only; preserve exact character content for verbatim span integrity
  const canonical = requestText.replace(/\r\n/g, '\n');
  let hash = 2166136261;
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${STORAGE_KEY_PREFIX}${canonical.length}:${(hash >>> 0).toString(16)}`;
}

function getSessionStorageSafe(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    // Ignore restricted storage contexts
  }
  return null;
}

/**
 * Retrieves a previously validated live Gemini analysis for the exact same request
 * within the current browser session, tagging it explicitly as `session_cache`.
 */
export function getCachedAnalysis(requestText: string): ValidatedAnalysis | null {
  const key = makeCacheKey(requestText);
  let cached = memoryCache.get(key) ?? null;

  if (!cached) {
    const storage = getSessionStorageSafe();
    if (storage) {
      try {
        const raw = storage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw) as ValidatedAnalysis;
          if (parsed && parsed.source?.originalText === requestText && parsed.mode === 'live_gemini') {
            cached = parsed;
            memoryCache.set(key, parsed);
          }
        }
      } catch {
        // Ignore malformed sessionStorage item
      }
    }
  }

  if (!cached || cached.source?.originalText !== requestText || cached.mode !== 'live_gemini') {
    return null;
  }

  return {
    ...cached,
    analysisSource: 'session_cache',
    cachedAt: cached.cachedAt ?? cached.source.analyzedAt,
  };
}

/**
 * Caches a validated live Gemini analysis for identical repeat requests during the current session.
 * Synthetic demo outputs and failed requests are never cached here.
 */
export function setCachedAnalysis(requestText: string, analysis: ValidatedAnalysis): void {
  if (analysis.mode !== 'live_gemini') return;
  const key = makeCacheKey(requestText);
  const stored: ValidatedAnalysis = {
    ...analysis,
    cachedAt: new Date().toISOString(),
  };
  memoryCache.set(key, stored);

  const storage = getSessionStorageSafe();
  if (storage) {
    try {
      storage.setItem(key, JSON.stringify(stored));
    } catch {
      // Ignore quota exceeded on sessionStorage; in-memory session cache still works
    }
  }
}

export function clearSessionAnalysisCache(): void {
  memoryCache.clear();
  const storage = getSessionStorageSafe();
  if (storage) {
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (k && k.startsWith('briefready_session_cache:')) {
          toRemove.push(k);
        }
      }
      for (const k of toRemove) {
        storage.removeItem(k);
      }
    } catch {
      // Ignore storage errors
    }
  }
}
