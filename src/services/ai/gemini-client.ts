const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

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
    const response = await fetch(GEMINI_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': opts.apiKey.trim()
      },
      body: JSON.stringify(body),
      signal
    });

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
          `API Key ditolak atau permintaan tidak valid (${response.status})${detail ? `: ${detail}` : ''}`
        );
      }
      if (response.status === 429) {
        throw new GeminiRequestError('Batas kuota Gemini API tercapai (429). Coba lagi beberapa saat.');
      }
      throw new GeminiRequestError(`Gagal menghubungi Gemini API (HTTP ${response.status}).`);
    }

    const data = await response.json();
    const rawText: string | undefined = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new GeminiRequestError('Respons Gemini kosong atau tidak dapat dibaca.');
    }
    return JSON.parse(rawText) as T;
  } catch (err) {
    if (err instanceof GeminiRequestError) throw err;
    if (err instanceof DOMException && err.name === 'TimeoutError') {
      throw new GeminiRequestError(
        `Permintaan ke Gemini melewati batas waktu (${Math.round(timeoutMs / 1000)} detik).`,
        { cause: err }
      );
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new GeminiRequestError('Permintaan AI dibatalkan.', { cause: err });
    }
    throw new GeminiRequestError(
      `Koneksi ke Gemini gagal: ${err instanceof Error ? err.message : 'Periksa internet Anda.'}`,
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
    timeoutMs: 12_000
  });
  return Boolean(res?.status);
}
