const GEMINI_MODELS_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const CACHED_MODEL_STORAGE_KEY = 'coretuang_gemini_model_id';

const DEFAULT_FALLBACK_CHAIN = [
  'gemini-flash-lite-latest',
  'gemini-flash-latest'
];

export class GeminiRequestError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'GeminiRequestError';
  }
}

export interface GeminiPart {
  text?: string;
  inlineData?: {
    mimeType: string;
    data: string;
  };
}

export interface GeminiStructuredOptions {
  apiKey: string;
  parts: GeminiPart[];
  responseSchema: Record<string, unknown>;
  systemInstruction?: string;
  userSignal?: AbortSignal;
  timeoutMs?: number;
}

function getPreferredModelId(): string | null {
  if (typeof localStorage === 'undefined') return null;
  return localStorage.getItem(CACHED_MODEL_STORAGE_KEY);
}

function savePreferredModelId(modelId: string): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(CACHED_MODEL_STORAGE_KEY, modelId);
  }
}

/** Queries /v1beta/models to validate the API key and list active generateContent models */
async function listCapableGeminiModels(apiKey: string, signal: AbortSignal): Promise<string[]> {
  const res = await fetch(GEMINI_MODELS_BASE, {
    method: 'GET',
    headers: { 'x-goog-api-key': apiKey.trim() },
    signal
  });

  if (res.status === 400 || res.status === 403) {
    let detail = '';
    try {
      const errJson = await res.json();
      detail = errJson?.error?.message || '';
    } catch {
      // ignore
    }
    throw new GeminiRequestError(`API Key tidak valid (${res.status})${detail ? `: ${detail}` : ''}`);
  }

  if (!res.ok) return [];

  const data = (await res.json()) as {
    models?: Array<{
      name?: string;
      supportedGenerationMethods?: string[];
    }>;
  };

  const rawIds = (data.models ?? [])
    .filter((m) => m.name && m.supportedGenerationMethods?.includes('generateContent'))
    .map((m) => m.name!.replace(/^models\//, ''))
    .filter((id) => /^gemini-/i.test(id) && !/embedding|tts|imagen|veo|aqa|robotics|computer-use|audio|live/i.test(id));

  // Prioritize fast, high-availability flash-lite & flash models first
  const flashLite = rawIds.filter((id) => /flash-lite/i.test(id)).toSorted().toReversed();
  const flashStandard = rawIds.filter((id) => /flash/i.test(id) && !/flash-lite/i.test(id)).toSorted().toReversed();
  const others = rawIds.filter((id) => !/flash/i.test(id)).toSorted().toReversed();

  return [...new Set([...flashLite, ...flashStandard, ...others])];
}

async function sendGenerateContent(
  modelId: string,
  apiKey: string,
  body: Record<string, unknown>,
  signal: AbortSignal
): Promise<Response> {
  return fetch(`${GEMINI_MODELS_BASE}/${encodeURIComponent(modelId)}:generateContent`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey.trim()
    },
    body: JSON.stringify(body),
    signal
  });
}

function isRetryableModelStatus(status: number): boolean {
  // 404 = model retired/unavailable, 429 = per-model rate limit, 500/502/503/504 = temporary high demand spike
  return status === 404 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

export async function callGeminiStructured<T>(opts: GeminiStructuredOptions): Promise<T> {
  const timeoutMs = opts.timeoutMs ?? 28_000;
  const signal = opts.userSignal
    ? AbortSignal.any([opts.userSignal, AbortSignal.timeout(timeoutMs)])
    : AbortSignal.timeout(timeoutMs);

  const body: Record<string, unknown> = {
    contents: [{ role: 'user', parts: opts.parts }],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema: opts.responseSchema
    }
  };

  if (opts.systemInstruction) {
    body.systemInstruction = {
      parts: [{ text: opts.systemInstruction }]
    };
  }

  try {
    const preferred = getPreferredModelId();
    const initialQueue = [...new Set([preferred, ...DEFAULT_FALLBACK_CHAIN].filter(Boolean) as string[])];
    const tried = new Set<string>();
    let lastStatus = 0;
    let lastDetail = '';

    const tryCandidate = async (modelId: string): Promise<T | null> => {
      tried.add(modelId);
      const response = await sendGenerateContent(modelId, opts.apiKey, body, signal);

      if (response.ok) {
        const data = await response.json();
        const rawText: string | undefined = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawText) {
          savePreferredModelId(modelId);
          return JSON.parse(rawText) as T;
        }
      }

      lastStatus = response.status;
      try {
        const errJson = await response.json();
        lastDetail = errJson?.error?.message || '';
      } catch {
        // ignore
      }

      // Invalid API key (400 API_KEY_INVALID / 403): fail fast, don't waste calls
      if ((response.status === 400 && /api_key|key not valid/i.test(lastDetail)) || response.status === 403) {
        throw new GeminiRequestError(`API Key ditolak (${response.status})${lastDetail ? `: ${lastDetail}` : ''}`);
      }

      if (!isRetryableModelStatus(response.status)) {
        throw new GeminiRequestError(`Gemini API gagal (${response.status})${lastDetail ? `: ${lastDetail}` : ''}`);
      }

      return null;
    };

    // 1. Try fast initial chain (cached -> flash-lite-latest -> flash-latest)
    for (const candidate of initialQueue) {
      const okResult = await tryCandidate(candidate);
      if (okResult !== null) return okResult;
    }

    // 2. If initial aliases are busy (503/429) or 404, dynamically discover other active models on the key
    const discovered = await listCapableGeminiModels(opts.apiKey, signal);
    for (const candidate of discovered.slice(0, 4)) {
      if (tried.has(candidate)) continue;
      const okResult = await tryCandidate(candidate);
      if (okResult !== null) return okResult;
    }

    if (lastStatus === 503) {
      throw new GeminiRequestError('Server Google Gemini sedang padat (503). Coba lagi dalam beberapa detik.');
    }
    if (lastStatus === 429) {
      throw new GeminiRequestError('Batas kuota gratis Gemini tercapai (429). Coba sesaat lagi.');
    }
    throw new GeminiRequestError(`Gemini API gagal (${lastStatus})${lastDetail ? `: ${lastDetail}` : ''}`);
  } catch (err) {
    if (err instanceof GeminiRequestError) throw err;
    if (err instanceof DOMException && err.name === 'TimeoutError') {
      throw new GeminiRequestError(
        `Waktu tunggu habis (${Math.round(timeoutMs / 1000)} dtk).`,
        { cause: err }
      );
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new GeminiRequestError('Permintaan dibatalkan.', { cause: err });
    }
    throw new GeminiRequestError(
      `Koneksi gagal: ${err instanceof Error ? err.message : 'Periksa jaringan.'}`,
      { cause: err }
    );
  }
}

export async function testGeminiApiKey(apiKey: string): Promise<boolean> {
  const signal = AbortSignal.timeout(18_000);
  // 1. Validate key directly against /v1beta/models (never suffers from GPU 503 congestion)
  const models = await listCapableGeminiModels(apiKey, signal);
  if (models.length === 0) {
    throw new GeminiRequestError('API Key tidak memiliki akses ke model Gemini.');
  }
  savePreferredModelId(models[0]);
  return true;
}
