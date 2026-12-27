import type { AIProviderAdapter, ProviderCallParams, ProviderTestParams, ProviderTestResult } from './types.ts';

export function createOpenAICompatibleAdapter(defaultBaseUrl: string): AIProviderAdapter {
  const resolveEndpoint = (baseUrl?: string | null) => {
    const clean = (baseUrl || defaultBaseUrl).replace(/\/+$/, '');
    return `${clean}/chat/completions`;
  };

  return {
    async generateJson({
      apiKey,
      model,
      baseUrl,
      systemPrompt,
      userPrompt,
      timeoutMs = 90000,
    }: ProviderCallParams): Promise<string> {
      const endpoint = resolveEndpoint(baseUrl);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        signal: AbortSignal.timeout(timeoutMs),
        body: JSON.stringify({
          model,
          temperature: 0.35,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });

      if (res.status === 401 || res.status === 403) {
        throw new Error('INVALID_API_KEY: Provider rejected the API key.');
      }

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`PROVIDER_ERROR (${res.status}): ${errText.slice(0, 240)}`);
      }

      const data = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const text = data.choices?.[0]?.message?.content;
      if (!text) {
        throw new Error('EMPTY_RESPONSE: Provider returned an empty response.');
      }
      return text;
    },

    async testConnection({ apiKey, model, baseUrl }: ProviderTestParams): Promise<ProviderTestResult> {
      try {
        const endpoint = resolveEndpoint(baseUrl);
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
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
            message: 'Provider rejected this API key. Please verify your key.',
          };
        }

        if (!res.ok) {
          return {
            ok: false,
            status: 'Connection Failed',
            message: `Provider returned HTTP ${res.status}. Verify model "${model}" and Base URL.`,
          };
        }

        return {
          ok: true,
          status: 'Connected',
          message: `Connected successfully (${model}).`,
        };
      } catch (err) {
        return {
          ok: false,
          status: 'Connection Failed',
          message: err instanceof Error ? err.message : 'Network error connecting to provider.',
        };
      }
    },
  };
}
