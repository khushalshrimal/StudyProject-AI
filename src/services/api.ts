import type { NotesDocument } from '../../server/engine/schema';

export type AIProviderId = 'gemini' | 'claude' | 'nvidia' | 'openai' | 'custom';

export type ConnectionStatus =
  | 'Connected'
  | 'Not Configured'
  | 'Connection Failed'
  | 'Invalid API Key';

export interface SafeAIConfig {
  configured: boolean;
  provider: AIProviderId | null;
  model: string | null;
  baseUrl: string | null;
  keyHint: string | null;
  status: ConnectionStatus;
  lastTestedAt: string | null;
  updatedAt: string | null;
}

export interface SavedNoteSummary {
  id: string;
  subject: string;
  chapter: string;
  topic: string;
  difficulty: string;
  notes_length: string;
  language_pref: string;
  provider_used: string;
  model_used: string;
  title: string;
  reading_progress: number;
  is_completed: number;
  created_at: string;
  updated_at: string;
}

export interface SavedNoteFull extends SavedNoteSummary {
  document: NotesDocument;
  bookmarks: string[];
}

export interface ActivityLogRow {
  id: string;
  title: string;
  category: 'notes' | 'teacher' | 'attendance';
  created_at: string;
}

export interface ProviderMeta {
  id: AIProviderId;
  name: string;
  shortName: string;
  defaultModel: string;
  suggestedModels: string[];
  requiresBaseUrl: boolean;
  defaultBaseUrl: string;
  keyPlaceholder: string;
  instructions: string;
  docsUrl: string;
}

export const PROVIDER_CATALOG: ProviderMeta[] = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    shortName: 'Gemini',
    defaultModel: 'gemini-2.5-flash',
    suggestedModels: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
    requiresBaseUrl: false,
    defaultBaseUrl: '',
    keyPlaceholder: 'AIzaSy...',
    instructions:
      'Get your free or paid API key from Google AI Studio (aistudio.google.com/apikey).',
    docsUrl: 'https://aistudio.google.com/apikey',
  },
  {
    id: 'claude',
    name: 'Anthropic Claude',
    shortName: 'Claude',
    defaultModel: 'claude-sonnet-4-20250514',
    suggestedModels: [
      'claude-sonnet-4-20250514',
      'claude-3-7-sonnet-20250219',
      'claude-3-5-haiku-20241022',
    ],
    requiresBaseUrl: false,
    defaultBaseUrl: '',
    keyPlaceholder: 'sk-ant-api03-...',
    instructions:
      'Create an API key in the Anthropic Console (console.anthropic.com/settings/keys).',
    docsUrl: 'https://console.anthropic.com/settings/keys',
  },
  {
    id: 'nvidia',
    name: 'NVIDIA NIM',
    shortName: 'NVIDIA',
    defaultModel: 'meta/llama-3.3-70b-instruct',
    suggestedModels: [
      'meta/llama-3.3-70b-instruct',
      'deepseek-ai/deepseek-r1',
      'qwen/qwen2.5-72b-instruct',
    ],
    requiresBaseUrl: true,
    defaultBaseUrl: 'https://integrate.api.nvidia.com/v1',
    keyPlaceholder: 'nvapi-...',
    instructions:
      'Generate an API key on NVIDIA Build (build.nvidia.com) to access NIM models.',
    docsUrl: 'https://build.nvidia.com/',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    shortName: 'OpenAI',
    defaultModel: 'gpt-4o-mini',
    suggestedModels: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini'],
    requiresBaseUrl: false,
    defaultBaseUrl: 'https://api.openai.com/v1',
    keyPlaceholder: 'sk-proj-...',
    instructions:
      'Generate a secret key from the OpenAI Platform dashboard (platform.openai.com/api-keys).',
    docsUrl: 'https://platform.openai.com/api-keys',
  },
  {
    id: 'custom',
    name: 'Custom OpenAI-Compatible API',
    shortName: 'Custom',
    defaultModel: 'gpt-4o-mini',
    suggestedModels: [],
    requiresBaseUrl: true,
    defaultBaseUrl: '',
    keyPlaceholder: 'Bearer / API key...',
    instructions:
      'Connect Groq, OpenRouter, Together AI, Ollama, or any OpenAI-compatible /v1 endpoint.',
    docsUrl: 'https://openrouter.ai/keys',
  },
];

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getAIConfig: () => requestJson<SafeAIConfig>('/api/settings/ai'),

  saveAIConfig: (payload: {
    provider: AIProviderId;
    apiKey?: string;
    model: string;
    baseUrl?: string;
  }) =>
    requestJson<SafeAIConfig>('/api/settings/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  testAIConnection: (payload: {
    provider: AIProviderId;
    apiKey?: string;
    model: string;
    baseUrl?: string;
  }) =>
    requestJson<{
      ok: boolean;
      status: ConnectionStatus;
      message: string;
      testedAt: string;
    }>('/api/settings/ai/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  deleteAIConfig: () =>
    requestJson<{ removed: boolean }>('/api/settings/ai', { method: 'DELETE' }),

  listNotes: () => requestJson<{ notes: SavedNoteSummary[] }>('/api/notes'),

  getNote: (id: string) => requestJson<SavedNoteFull>(`/api/notes/${encodeURIComponent(id)}`),

  updateNote: (
    id: string,
    patch: {
      title?: string;
      reading_progress?: number;
      is_completed?: boolean;
      bookmarks?: string[];
    },
  ) =>
    requestJson<{ ok: boolean }>(`/api/notes/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    }),

  deleteNote: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/notes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getActivity: () => requestJson<{ activity: ActivityLogRow[] }>('/api/activity'),

  async generateNotesStream(
    formData: FormData,
    onProgress: (ev: { stage: string; percent: number; detail: string }) => void,
  ): Promise<{ noteId: string; providerUsed: string; modelUsed: string }> {
    const res = await fetch('/api/notes/generate', {
      method: 'POST',
      headers: { Accept: 'text/event-stream' },
      body: formData,
    });

    if (!res.body) {
      throw new Error('Streaming unavailable from server.');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let result: { noteId: string; providerUsed: string; modelUsed: string } | null = null;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const chunks = buffer.split('\n\n');
      buffer = chunks.pop() || '';

      for (const chunk of chunks) {
        const lines = chunk.split('\n');
        let eventName = 'message';
        let dataLine = '';
        for (const line of lines) {
          if (line.startsWith('event:')) eventName = line.slice(6).trim();
          if (line.startsWith('data:')) dataLine += line.slice(5).trim();
        }
        if (!dataLine) continue;
        const parsed = JSON.parse(dataLine);
        if (eventName === 'progress') {
          onProgress(parsed);
        } else if (eventName === 'done') {
          result = parsed;
        } else if (eventName === 'error') {
          throw new Error(parsed.error || 'Generation failed.');
        }
      }
    }

    if (!result) {
      throw new Error('Notes generation ended unexpectedly without a result.');
    }
    return result;
  },
};
