import type { AIProviderAdapter, ProviderCallParams, ProviderTestParams, ProviderTestResult } from './types.ts';

export const claudeAdapter: AIProviderAdapter = {
  async generateJson({
    apiKey,
    model,
    systemPrompt,
    userPrompt,
    timeoutMs = 90000,
  }: ProviderCallParams): Promise<string> {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        model,
        max_tokens: 8192,
        temperature: 0.35,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
      }),
    });

    if (res.status === 401 || res.status === 403) {
      throw new Error('INVALID_API_KEY: Anthropic Claude rejected the API key.');
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`PROVIDER_ERROR (${res.status}): ${errText.slice(0, 240)}`);
    }

    const data = (await res.json()) as {
      content?: { type: string; text?: string }[];
    };
    const text = data.content?.find((c) => c.type === 'text')?.text;
    if (!text) {
      throw new Error('EMPTY_RESPONSE: Claude returned an empty response.');
    }
    return text;
  },

  async testConnection({ apiKey, model }: ProviderTestParams): Promise<ProviderTestResult> {
    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          model,
          max_tokens: 12,
          messages: [{ role: 'user', content: 'Reply with OK' }],
        }),
      });

      if (res.status === 401 || res.status === 403) {
        return {
          ok: false,
          status: 'Invalid API Key',
          message: 'Anthropic rejected this API key. Check your console.anthropic.com key.',
        };
      }

      if (!res.ok) {
        return {
          ok: false,
          status: 'Connection Failed',
          message: `Anthropic returned HTTP ${res.status}. Verify model "${model}".`,
        };
      }

      return {
        ok: true,
        status: 'Connected',
        message: `Connected to Anthropic Claude (${model}).`,
      };
    } catch (err) {
      return {
        ok: false,
        status: 'Connection Failed',
        message: err instanceof Error ? err.message : 'Network error reaching Anthropic.',
      };
    }
  },
};
