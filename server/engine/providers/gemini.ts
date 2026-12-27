import type { AIProviderAdapter, ProviderCallParams, ProviderTestParams, ProviderTestResult } from './types.ts';

export const geminiAdapter: AIProviderAdapter = {
  async generateJson({
    apiKey,
    model,
    systemPrompt,
    userPrompt,
    timeoutMs = 120000,
  }: ProviderCallParams): Promise<string> {
    const cleanModel = model.replace(/^models\//, '');
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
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
    });

    if (res.status === 400 || res.status === 401 || res.status === 403) {
      const errText = await res.text().catch(() => '');
      if (errText.toLowerCase().includes('api key')) {
        throw new Error('INVALID_API_KEY: Google Gemini rejected the API key.');
      }
      throw new Error(`PROVIDER_ERROR (${res.status}): ${errText.slice(0, 240)}`);
    }

    if (res.status === 404) {
      throw new Error(
        `MODEL_UNAVAILABLE: Model "${cleanModel}" was not found on Google Gemini API.`,
      );
    }

    if (res.status === 429) {
      throw new Error(
        'RATE_LIMIT: Google Gemini API rate limit or quota exceeded. Please wait and retry.',
      );
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`PROVIDER_ERROR (${res.status}): ${errText.slice(0, 240)}`);
    }

    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error('EMPTY_RESPONSE: Gemini returned an empty response.');
    }
    return text;
  },

  async testConnection({ apiKey, model }: ProviderTestParams): Promise<ProviderTestResult> {
    try {
      const cleanModel = model.replace(/^models\//, '');

      // Step 1: Fast model & key check via GET /v1beta/models/{model}
      const metaUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}?key=${encodeURIComponent(apiKey)}`;
      const metaRes = await fetch(metaUrl, {
        method: 'GET',
        signal: AbortSignal.timeout(15000),
      });

      if (metaRes.status === 400 || metaRes.status === 401 || metaRes.status === 403) {
        const body = await metaRes.text().catch(() => '');
        if (
          body.toLowerCase().includes('api key') ||
          body.includes('API_KEY_INVALID') ||
          metaRes.status === 401 ||
          metaRes.status === 403
        ) {
          return {
            ok: false,
            status: 'Invalid API Key',
            message: 'Google Gemini rejected this API key. Check your Google AI Studio key.',
          };
        }
      }

      if (metaRes.status === 404) {
        // Fetch available models for this key so user sees exact official IDs
        let availableHint = '';
        try {
          const listRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
            { signal: AbortSignal.timeout(10000) },
          );
          if (listRes.ok) {
            const listData = (await listRes.json()) as {
              models?: { name: string; supportedGenerationMethods?: string[] }[];
            };
            const ids = (listData.models || [])
              .filter((m) =>
                m.supportedGenerationMethods?.includes('generateContent'),
              )
              .map((m) => m.name.replace(/^models\//, ''))
              .filter((id) => id.startsWith('gemini-'))
              .slice(0, 6);
            if (ids.length > 0) {
              availableHint = ` Available models on your key: ${ids.join(', ')}.`;
            }
          }
        } catch {
          // ignore list error
        }

        return {
          ok: false,
          status: 'Connection Failed',
          message: `Model "${cleanModel}" was not found on Google Gemini API.${availableHint}`,
        };
      }

      // Step 2: Live generateContent verification with 35s timeout
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(35000),
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: 'Reply with OK' }] }],
          generationConfig: { maxOutputTokens: 16 },
        }),
      });

      if (res.status === 400 || res.status === 401 || res.status === 403) {
        const body = await res.text().catch(() => '');
        if (body.toLowerCase().includes('api key') || res.status === 401 || res.status === 403) {
          return {
            ok: false,
            status: 'Invalid API Key',
            message: 'Google Gemini rejected this API key. Check your Google AI Studio key.',
          };
        }
        return {
          ok: false,
          status: 'Connection Failed',
          message: `Gemini returned HTTP ${res.status}. Verify model name "${cleanModel}".`,
        };
      }

      if (!res.ok) {
        return {
          ok: false,
          status: 'Connection Failed',
          message: `Gemini returned HTTP ${res.status}.`,
        };
      }

      return {
        ok: true,
        status: 'Connected',
        message: `Connected to Google Gemini (${cleanModel}).`,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error reaching Gemini.';
      const isTimeout = msg.toLowerCase().includes('timeout') || msg.toLowerCase().includes('abort');
      return {
        ok: false,
        status: 'Connection Failed',
        message: isTimeout
          ? 'Connection to Google Gemini timed out. Please check your internet/VPN/firewall or try again.'
          : msg,
      };
    }
  },
};
