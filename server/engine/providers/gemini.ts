import type {
  AIProviderAdapter,
  ProviderCallParams,
  ProviderTestParams,
  ProviderTestResult,
} from './types.ts';

const DEFAULT_GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

function resolveGeminiBaseUrl(baseUrl?: string | null): string {
  const trimmed = baseUrl?.trim();
  if (!trimmed) return DEFAULT_GEMINI_BASE_URL;
  if (trimmed.includes('aiplatform.googleapis.com')) {
    throw new Error(
      'Vertex AI endpoints are not supported with Gemini Developer API keys. Leave Base URL blank to use the official Gemini API.',
    );
  }
  return trimmed.replace(/\/+$/, '');
}

function sanitizeGoogleError(rawBody: string, apiKey: string): string {
  let msg = rawBody;
  try {
    const parsed = JSON.parse(rawBody) as { error?: { message?: string } };
    if (parsed.error?.message) {
      msg = parsed.error.message;
    }
  } catch {
    // keep rawBody slice
  }
  // Never leak API key in logs or responses
  if (apiKey) {
    msg = msg.split(apiKey).join('[REDACTED]');
  }
  return msg.replace(/\s+/g, ' ').trim().slice(0, 260);
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  maxRetries = 1,
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(timeoutMs),
      });
      // Retry only on transient 5xx errors
      if (res.status >= 500 && attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
        continue;
      }
      return res;
    } catch (err) {
      lastError = err;
      const isTimeout =
        err instanceof Error &&
        (err.name === 'TimeoutError' ||
          err.name === 'AbortError' ||
          err.message.toLowerCase().includes('timeout'));
      // Retry transient network errors, not explicit timeouts
      if (!isTimeout && attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

export const geminiAdapter: AIProviderAdapter = {
  async generateJson({
    apiKey,
    model,
    baseUrl,
    systemPrompt,
    userPrompt,
    timeoutMs = 120000,
  }: ProviderCallParams): Promise<string> {
    const cleanModel = model.replace(/^models\//, '');
    const base = resolveGeminiBaseUrl(baseUrl);
    const url = `${base}/models/${encodeURIComponent(cleanModel)}:generateContent`;

    const startedAt = Date.now();
    const res = await fetchWithRetry(
      url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt }],
          },
          contents: [
            {
              role: 'user',
              parts: [{ text: userPrompt }],
            },
          ],
          generationConfig: {
            temperature: 0.35,
            maxOutputTokens: 32768,
            responseMimeType: 'application/json',
          },
        }),
      },
      timeoutMs,
      1,
    );

    const durationMs = Date.now() - startedAt;

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      const cleanErr = sanitizeGoogleError(errText, apiKey);
      console.warn(
        `[gemini:generateJson] status=${res.status} model=${cleanModel} duration=${durationMs}ms error="${cleanErr}"`,
      );

      if (
        res.status === 401 ||
        res.status === 403 ||
        (res.status === 400 && cleanErr.toLowerCase().includes('api key'))
      ) {
        throw new Error(`INVALID_API_KEY: ${cleanErr}`);
      }
      if (res.status === 404) {
        throw new Error(`MODEL_UNAVAILABLE: ${cleanErr}`);
      }
      if (res.status === 429) {
        throw new Error(`RATE_LIMIT: ${cleanErr}`);
      }
      throw new Error(`PROVIDER_ERROR (${res.status}): ${cleanErr}`);
    }

    console.info(
      `[gemini:generateJson] status=${res.status} model=${cleanModel} duration=${durationMs}ms`,
    );

    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error('EMPTY_RESPONSE: Gemini returned an empty response.');
    }
    return text;
  },

  async testConnection({
    apiKey,
    model,
    baseUrl,
  }: ProviderTestParams): Promise<ProviderTestResult> {
    const cleanModel = model.replace(/^models\//, '');
    const startedAt = Date.now();

    try {
      const base = resolveGeminiBaseUrl(baseUrl);
      const url = `${base}/models/${encodeURIComponent(cleanModel)}:generateContent`;

      // Minimal test prompt with x-goog-api-key header (never query string)
      const res = await fetchWithRetry(
        url,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: 'Ping' }] }],
            generationConfig: { maxOutputTokens: 8 },
          }),
        },
        20000,
        1,
      );

      const durationMs = Date.now() - startedAt;

      if (!res.ok) {
        const rawErr = await res.text().catch(() => '');
        const cleanErr = sanitizeGoogleError(rawErr, apiKey);
        console.warn(
          `[gemini:testConnection] provider=gemini model=${cleanModel} status=${res.status} duration=${durationMs}ms error="${cleanErr}"`,
        );

        // 401/403 or 400 API key invalid
        if (
          res.status === 401 ||
          res.status === 403 ||
          (res.status === 400 &&
            (cleanErr.toLowerCase().includes('api key') ||
              rawErr.includes('API_KEY_INVALID')))
        ) {
          return {
            ok: false,
            status: 'Invalid API Key',
            message: cleanErr || 'Google Gemini rejected this API key.',
          };
        }

        // 404 Unsupported model -> fetch live available models for this key
        if (res.status === 404) {
          let availableModels: string[] | undefined;
          try {
            const listRes = await fetch(`${base}/models`, {
              headers: { 'x-goog-api-key': apiKey },
              signal: AbortSignal.timeout(10000),
            });
            if (listRes.ok) {
              const listData = (await listRes.json()) as {
                models?: { name: string; supportedGenerationMethods?: string[] }[];
              };
              availableModels = (listData.models || [])
                .filter((m) =>
                  m.supportedGenerationMethods?.includes('generateContent'),
                )
                .map((m) => m.name.replace(/^models\//, ''))
                .filter((id) => id.startsWith('gemini-'));
            }
          } catch {
            // ignore list failure
          }

          return {
            ok: false,
            status: 'Connection Failed',
            message: `Model "${cleanModel}" is not supported by your Gemini API (${cleanErr}).`,
            availableModels,
          };
        }

        // 429 Quota / rate limit
        if (res.status === 429) {
          return {
            ok: false,
            status: 'Connection Failed',
            message: `Quota or rate limit exceeded (429): ${cleanErr}`,
          };
        }

        // 5xx or other HTTP errors
        return {
          ok: false,
          status: 'Connection Failed',
          message: `Google Gemini error (${res.status}): ${cleanErr}`,
        };
      }

      // Optionally fetch supported models list so UI can filter accurately
      let availableModels: string[] | undefined;
      try {
        const listRes = await fetch(`${base}/models`, {
          headers: { 'x-goog-api-key': apiKey },
          signal: AbortSignal.timeout(8000),
        });
        if (listRes.ok) {
          const listData = (await listRes.json()) as {
            models?: { name: string; supportedGenerationMethods?: string[] }[];
          };
          availableModels = (listData.models || [])
            .filter((m) =>
              m.supportedGenerationMethods?.includes('generateContent'),
            )
            .map((m) => m.name.replace(/^models\//, ''))
            .filter((id) => id.startsWith('gemini-'));
        }
      } catch {
        // non-fatal
      }

      console.info(
        `[gemini:testConnection] provider=gemini model=${cleanModel} status=${res.status} duration=${durationMs}ms ok=true`,
      );

      return {
        ok: true,
        status: 'Connected',
        message: `Connected to Google Gemini (${cleanModel}) in ${durationMs} ms.`,
        availableModels,
      };
    } catch (err) {
      const durationMs = Date.now() - startedAt;
      const rawMsg = err instanceof Error ? err.message : 'Network error';
      const cleanMsg = sanitizeGoogleError(rawMsg, apiKey);
      const isTimeout =
        err instanceof Error &&
        (err.name === 'TimeoutError' ||
          err.name === 'AbortError' ||
          rawMsg.toLowerCase().includes('timeout') ||
          rawMsg.toLowerCase().includes('abort'));

      console.warn(
        `[gemini:testConnection] provider=gemini model=${cleanModel} status=NETWORK_ERROR duration=${durationMs}ms timeout=${isTimeout} error="${cleanMsg}"`,
      );

      return {
        ok: false,
        status: 'Connection Failed',
        message: isTimeout
          ? `Connection timed out after ${Math.round(durationMs / 1000)}s reaching Google Gemini API.`
          : `Network error: ${cleanMsg}`,
      };
    }
  },
};
