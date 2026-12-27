import type { AIProviderId } from '../../types.ts';
import { claudeAdapter } from './claude.ts';
import { geminiAdapter } from './gemini.ts';
import { createOpenAICompatibleAdapter } from './openaiCompatible.ts';
import type { AIProviderAdapter } from './types.ts';

export const PROVIDER_ADAPTERS: Record<AIProviderId, AIProviderAdapter> = {
  gemini: geminiAdapter,
  claude: claudeAdapter,
  nvidia: createOpenAICompatibleAdapter('https://integrate.api.nvidia.com/v1'),
  openai: createOpenAICompatibleAdapter('https://api.openai.com/v1'),
  custom: createOpenAICompatibleAdapter('https://api.openai.com/v1'),
};

export const PROVIDER_DEFAULTS: Record<
  AIProviderId,
  { name: string; defaultModel: string; defaultBaseUrl: string | null }
> = {
  gemini: {
    name: 'Google Gemini',
    defaultModel: 'gemini-2.5-flash',
    defaultBaseUrl: null,
  },
  claude: {
    name: 'Anthropic Claude',
    defaultModel: 'claude-sonnet-4-20250514',
    defaultBaseUrl: null,
  },
  nvidia: {
    name: 'NVIDIA NIM',
    defaultModel: 'meta/llama-3.3-70b-instruct',
    defaultBaseUrl: 'https://integrate.api.nvidia.com/v1',
  },
  openai: {
    name: 'OpenAI',
    defaultModel: 'gpt-4o-mini',
    defaultBaseUrl: 'https://api.openai.com/v1',
  },
  custom: {
    name: 'Custom OpenAI-Compatible API',
    defaultModel: 'gpt-4o-mini',
    defaultBaseUrl: '',
  },
};
