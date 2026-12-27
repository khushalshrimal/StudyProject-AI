import type { AIProviderAdapter, ProviderCallParams, ProviderTestParams, ProviderTestResult } from './types.ts';

export const geminiAdapter: AIProviderAdapter = {
  async generateJson({
    apiKey,
    model,
    systemPrompt,
    userPrompt,
    timeoutMs = 90000,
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
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: 'Reply with OK' }] }],
          generationConfig: { maxOutputTokens: 8 },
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
      return {
        ok: false,
        status: 'Connection Failed',
        message: err instanceof Error ? err.message : 'Network error reaching Gemini.',
      };
    }
  },
};
