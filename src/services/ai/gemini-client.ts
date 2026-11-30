const GEMINI_MODELS_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_MODEL_ID = 'gemini-flash-latest';
const CACHED_MODEL_STORAGE_KEY = 'coretuang_gemini_model_id';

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

function getPreferredModelId(): string {
  if (typeof localStorage === 'undefined') return DEFAULT_MODEL_ID;
  return localStorage.getItem(CACHED_MODEL_STORAGE_KEY) || DEFAULT_MODEL_ID;
}

function savePreferredModelId(modelId: string): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(CACHED_MODEL_STORAGE_KEY, modelId);
  }
}

/** Queries /v1beta/models on HTTP 404 to discover the active Flash generateContent model for this API key */
async function discoverAvailableFlashModel(apiKey: string, signal: AbortSignal): Promise<string | null> {
  const res = await fetch(GEMINI_MODELS_BASE, {
    method: 'GET',
    headers: { 'x-goog-api-key': apiKey.trim() },
    signal
  });
  if (!res.ok) return null;

  const data = (await res.json()) as {
    models?: Array<{
      name?: string;
      supportedGenerationMethods?: string[];
    }>;
  };

  const candidates = (data.models ?? [])
    .filter((m) => m.name && m.supportedGenerationMethods?.includes('generateContent'))
    .map((m) => m.name!.replace(/^models\//, ''))
    .filter((id) => !/embedding|tts|imagen|veo|aqa|robotics|computer-use/i.test(id));

  if (candidates.length === 0) return null;

  const flashLatest = candidates.find((id) => id === 'gemini-flash-latest');
  if (flashLatest) return flashLatest;

  const anyFlash = candidates
    .filter((id) => /gemini-.*flash/i.test(id) && !/lite/i.test(id))
    .toSorted()
    .at(-1);

  return anyFlash ?? candidates[0];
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

export async function callGeminiStructured<T>(opts: GeminiStructuredOptions): Promise<T> {
  const timeoutMs = opts.timeoutMs ?? 25_000;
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
    let modelId = getPreferredModelId();
    let response = await sendGenerateContent(modelId, opts.apiKey, body, signal);

    // Auto-discover available model if the cached/default model ID returns 404
    if (response.status === 404) {
      const discovered = await discoverAvailableFlashModel(opts.apiKey, signal);
      if (discovered && discovered !== modelId) {
        savePreferredModelId(discovered);
        modelId = discovered;
        response = await sendGenerateContent(modelId, opts.apiKey, body, signal);
      }
    }

    if (!response.ok) {
      let detail = '';
      try {
        const errJson = await response.json();
        detail = errJson?.error?.message || '';
      } catch {
        // ignore JSON parse failure on error body
      }
      if (response.status === 400 || response.status === 403) {
        throw new GeminiRequestError(
          `API Key ditolak (${response.status})${detail ? `: ${detail}` : ''}`
        );
      }
      if (response.status === 429) {
        throw new GeminiRequestError('Kuota Gemini penuh (429). Coba sesaat lagi.');
      }
      throw new GeminiRequestError(
        `Gemini API gagal (${response.status})${detail ? `: ${detail}` : ''}`
      );
    }

    const data = await response.json();
    const rawText: string | undefined = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new GeminiRequestError('Respons Gemini kosong.');
    }
    return JSON.parse(rawText) as T;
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
  const res = await callGeminiStructured<{ status: string }>({
    apiKey,
    parts: [{ text: 'Balas status ok.' }],
    responseSchema: {
      type: 'OBJECT',
      properties: {
        status: { type: 'STRING' }
      },
      required: ['status']
    },
    timeoutMs: 15_000
  });
  return Boolean(res?.status);
}
