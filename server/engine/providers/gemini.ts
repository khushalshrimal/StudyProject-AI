import https from 'node:https';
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
  if (apiKey) {
    msg = msg.split(apiKey).join('[REDACTED]');
  }
  return msg.replace(/\s+/g, ' ').trim().slice(0, 260);
}

interface HttpResponseResult {
  status: number;
  body: string;
  timings: {
    dnsMs: number;
    tlsMs: number;
    sentMs: number;
    ttfbMs: number;
    totalMs: number;
  };
}

function httpsRequestWithLifecycle(
  urlStr: string,
  options: {
    method: 'GET' | 'POST';
    headers: Record<string, string>;
    body?: string;
    connectTimeoutMs: number;
    responseTimeoutMs: number;
    label: string;
    modelId: string;
  },
): Promise<HttpResponseResult> {
  return new Promise((resolve, reject) => {
    const url = new URL(urlStr);
    const tStart = Date.now();
    let tDns = 0;
    let tTls = 0;
    let tSent = 0;
    let tTtfb = 0;
    let phase: 'dns' | 'tls' | 'sending' | 'waiting_response' = 'dns';
    let settled = false;

    console.info(
      `[${options.label}] Request started | provider=gemini | model=${options.modelId} | endpoint=${url.origin}${url.pathname}`,
    );

    const req = https.request(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port || 443,
        path: `${url.pathname}${url.search}`,
        method: options.method,
        headers: options.headers,
        family: 4, // Prefer IPv4 to avoid Windows dual-stack IPv6 stall
      },
      (res) => {
        tTtfb = Date.now() - tStart;
        phase = 'waiting_response';
        console.info(
          `[${options.label}] Response received | status=${res.statusCode} | ttfb=${tTtfb}ms`,
        );

        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          clearTimeout(connectTimer);
          clearTimeout(responseTimer);
          if (settled) return;
          settled = true;
          const totalMs = Date.now() - tStart;
          const body = Buffer.concat(chunks).toString('utf8');
          console.info(
            `[${options.label}] Completed | status=${res.statusCode} | total=${totalMs}ms`,
          );
          resolve({
            status: res.statusCode || 0,
            body,
            timings: {
              dnsMs: tDns,
              tlsMs: tTls,
              sentMs: tSent,
              ttfbMs: tTtfb,
              totalMs,
            },
          });
        });
      },
    );

    const connectTimer = setTimeout(() => {
      if (settled) return;
      if (phase === 'dns' || phase === 'tls') {
        settled = true;
        req.destroy(
          new Error(
            `Connection timeout (${options.connectTimeoutMs}ms) during ${phase.toUpperCase()} phase.`,
          ),
        );
      }
    }, options.connectTimeoutMs);

    const responseTimer = setTimeout(() => {
      if (settled) return;
      settled = true;
      req.destroy(
        new Error(
          `Response timeout (${options.responseTimeoutMs}ms) while ${phase.replace('_', ' ')}.`,
        ),
      );
    }, options.responseTimeoutMs);

    req.on('socket', (socket) => {
      socket.on('lookup', () => {
        tDns = Date.now() - tStart;
        phase = 'tls';
      });
      socket.on('secureConnect', () => {
        tTls = Date.now() - tStart;
        phase = 'sending';
      });
    });

    req.on('finish', () => {
      tSent = Date.now() - tStart;
      phase = 'waiting_response';
      console.info(
        `[${options.label}] Google API request sent | dns=${tDns}ms | tls=${tTls}ms | sent=${tSent}ms`,
      );
    });

    req.on('error', (err) => {
      clearTimeout(connectTimer);
      clearTimeout(responseTimer);
      if (settled) return;
      settled = true;
      const totalMs = Date.now() - tStart;
      console.warn(
        `[${options.label}] Request failed | phase=${phase} | duration=${totalMs}ms | error="${err.message}"`,
      );
      reject(err);
    });

    if (options.body) {
      req.write(options.body);
    }
    req.end();
  });
}

async function requestWithRetry(
  urlStr: string,
  options: {
    method: 'GET' | 'POST';
    headers: Record<string, string>;
    body?: string;
    connectTimeoutMs: number;
    responseTimeoutMs: number;
    label: string;
    modelId: string;
  },
  maxRetries = 1,
): Promise<HttpResponseResult> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await httpsRequestWithLifecycle(urlStr, options);
      if (res.status >= 500 && attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
        continue;
      }
      return res;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      const isTimeout = msg.includes('timeout');
      if (!isTimeout && attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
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

    const payload = JSON.stringify({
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
    });

    const res = await requestWithRetry(
      url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': String(Buffer.byteLength(payload)),
          'x-goog-api-key': apiKey,
        },
        body: payload,
        connectTimeoutMs: 12000,
        responseTimeoutMs: timeoutMs,
        label: 'gemini:generateJson',
        modelId: cleanModel,
      },
      1,
    );

    if (res.status < 200 || res.status >= 300) {
      const cleanErr = sanitizeGoogleError(res.body, apiKey);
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

    const data = JSON.parse(res.body) as {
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

    try {
      const base = resolveGeminiBaseUrl(baseUrl);
      const url = `${base}/models/${encodeURIComponent(cleanModel)}:generateContent`;

      const payload = JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Reply with OK' }] }],
        generationConfig: { maxOutputTokens: 64 },
      });

      const res = await requestWithRetry(
        url,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': String(Buffer.byteLength(payload)),
            'x-goog-api-key': apiKey,
          },
          body: payload,
          connectTimeoutMs: 10000,
          responseTimeoutMs: 45000,
          label: 'gemini:testConnection',
          modelId: cleanModel,
        },
        1,
      );

      if (res.status < 200 || res.status >= 300) {
        const cleanErr = sanitizeGoogleError(res.body, apiKey);

        if (
          res.status === 401 ||
          res.status === 403 ||
          (res.status === 400 &&
            (cleanErr.toLowerCase().includes('api key') ||
              res.body.includes('API_KEY_INVALID')))
        ) {
          return {
            ok: false,
            status: 'Invalid API Key',
            message: cleanErr || 'Google Gemini rejected this API key.',
          };
        }

        if (res.status === 404) {
          let availableModels: string[] | undefined;
          try {
            const listRes = await httpsRequestWithLifecycle(`${base}/models`, {
              method: 'GET',
              headers: { 'x-goog-api-key': apiKey },
              connectTimeoutMs: 8000,
              responseTimeoutMs: 12000,
              label: 'gemini:listModels',
              modelId: cleanModel,
            });
            if (listRes.status >= 200 && listRes.status < 300) {
              const listData = JSON.parse(listRes.body) as {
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

          return {
            ok: false,
            status: 'Connection Failed',
            message: `Model "${cleanModel}" was not found on Google Gemini API (${cleanErr}).`,
            availableModels,
          };
        }

        if (res.status === 429) {
          return {
            ok: false,
            status: 'Connection Failed',
            message: `Quota or rate limit exceeded (429): ${cleanErr}`,
          };
        }

        if (res.status >= 500) {
          return {
            ok: false,
            status: 'Connection Failed',
            message: `Google Gemini server error (${res.status}): ${cleanErr}`,
          };
        }

        return {
          ok: false,
          status: 'Connection Failed',
          message: `Google Gemini error (${res.status}): ${cleanErr}`,
        };
      }

      // Fetch supported models list (non-blocking if it fails)
      let availableModels: string[] | undefined;
      try {
        const listRes = await httpsRequestWithLifecycle(`${base}/models`, {
          method: 'GET',
          headers: { 'x-goog-api-key': apiKey },
          connectTimeoutMs: 8000,
          responseTimeoutMs: 12000,
          label: 'gemini:listModels',
          modelId: cleanModel,
        });
        if (listRes.status >= 200 && listRes.status < 300) {
          const listData = JSON.parse(listRes.body) as {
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

      return {
        ok: true,
        status: 'Connected',
        message: `Connected to Google Gemini (${cleanModel}) in ${res.timings.totalMs} ms.`,
        availableModels,
      };
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'Network error';
      const cleanMsg = sanitizeGoogleError(rawMsg, apiKey);
      return {
        ok: false,
        status: 'Connection Failed',
        message: cleanMsg,
      };
    }
  },
};
