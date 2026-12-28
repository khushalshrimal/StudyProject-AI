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

export type AttendanceSourceType = 'excel' | 'csv' | 'image' | 'text' | 'manual';
export type OverallPolicy = 'present_only' | 'include_od' | 'include_od_makeup';
export type AttendanceStatus = 'Safe' | 'Warning' | 'Critical';

export interface AttendanceRecord {
  subjectCode: string;
  subjectName: string;
  subjectType: string;
  present: number | null;
  od: number | null;
  makeup: number | null;
  absent: number | null;
  percentage: number | null;
  flaggedCells?: string[];
  flagReason?: string;
  status?: AttendanceStatus;
}

export interface AttendanceExtractionResult {
  sourceType: 'excel' | 'csv' | 'image' | 'text';
  extractionMethod: string;
  fileName: string;
  records: AttendanceRecord[];
  warnings: string[];
  isDuplicate: boolean;
}

export interface AttendanceDashboardData {
  settings: {
    minPercentage: number;
    overallPolicy: OverallPolicy;
  };
  activeReport: {
    id: string;
    sourceType: AttendanceSourceType;
    fileName: string | null;
    createdAt: string;
    records: AttendanceRecord[];
  } | null;
  summary: {
    overallPercentage: number;
    totalSubjects: number;
    totalPresent: number;
    totalOD: number;
    totalMakeup: number;
    totalAbsent: number;
    totalClasses: number;
    policyLabel: string;
    policyExplanation: string;
  } | null;
  insights: {
    subjectCode: string;
    subjectName: string;
    percentage: number;
    status: AttendanceStatus;
    classesFor75: number | null;
    classesFor80: number | null;
    classesFor85: number | null;
    maxAdditionalAbsences: number | null;
    message: string;
  }[];
  alerts: {
    severity: 'critical' | 'warning' | 'info';
    title: string;
    message: string;
  }[];
  history: {
    id: string;
    sourceType: AttendanceSourceType;
    fileName: string | null;
    subjectCount: number;
    overallPercentage: number;
    isActive: boolean;
    createdAt: string;
    records: AttendanceRecord[];
  }[];
}

export interface ModelPreset {
  id: string;
  label: string;
}

export interface ProviderMeta {
  id: AIProviderId;
  name: string;
  shortName: string;
  defaultModel: string;
  suggestedModels: ModelPreset[];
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
    defaultModel: 'gemini-3.8-flash',
    suggestedModels: [
      { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash' },
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
      { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite' },
    ],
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
      { id: 'claude-sonnet-4-20250514', label: 'Claude Sonnet 4' },
      { id: 'claude-3-7-sonnet-20250219', label: 'Claude 3.7 Sonnet' },
      { id: 'claude-3-5-haiku-20241022', label: 'Claude 3.5 Haiku' },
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
      { id: 'meta/llama-3.3-70b-instruct', label: 'Llama 3.3 70B Instruct' },
      { id: 'deepseek-ai/deepseek-r1', label: 'DeepSeek R1' },
      { id: 'qwen/qwen2.5-72b-instruct', label: 'Qwen 2.5 72B Instruct' },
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
    suggestedModels: [
      { id: 'gpt-4o-mini', label: 'GPT-4o Mini' },
      { id: 'gpt-4o', label: 'GPT-4o' },
      { id: 'gpt-4.1-mini', label: 'GPT-4.1 Mini' },
    ],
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

export function formatModelDisplayName(modelId: string | null | undefined): string {
  if (!modelId) return '';
  for (const p of PROVIDER_CATALOG) {
    const found = p.suggestedModels.find((m) => m.id === modelId);
    if (found) return found.label;
  }
  return modelId;
}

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
      availableModels?: string[];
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

  getAttendance: () => requestJson<AttendanceDashboardData>('/api/attendance'),

  updateAttendanceSettings: (payload: {
    minPercentage: number;
    overallPolicy: OverallPolicy;
  }) =>
    requestJson<{ minPercentage: number; overallPolicy: OverallPolicy }>(
      '/api/attendance/settings',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
    ),

  extractAttendance: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return requestJson<AttendanceExtractionResult>('/api/attendance/extract', {
      method: 'POST',
      body: fd,
    });
  },

  extractAttendanceText: (text: string) =>
    requestJson<AttendanceExtractionResult>('/api/attendance/extract-text', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    }),

  confirmAttendance: (payload: {
    records: AttendanceRecord[];
    sourceType: AttendanceSourceType;
    fileName?: string;
    allowDuplicate?: boolean;
  }) =>
    requestJson<{ saved: boolean; id: string }>('/api/attendance/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  activateAttendanceSnapshot: (id: string) =>
    requestJson<{ activated: boolean }>(
      `/api/attendance/history/${encodeURIComponent(id)}/activate`,
      { method: 'POST' },
    ),

  deleteAttendanceSnapshot: (id: string) =>
    requestJson<{ deleted: boolean }>(
      `/api/attendance/history/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    ),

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
