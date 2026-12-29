import type { NotesDocument } from '../../server/engine/schema';
import { buildClientAttendanceDashboard } from '../lib/attendanceStats';
import {
  decryptGuestApiKey,
  loadGuestEncryptedAIConfig,
  removeGuestAIConfig,
  saveGuestEncryptedAIConfig,
} from '../lib/guestCrypto';
import { guestDb } from '../lib/guestDb';
import { supabase } from '../lib/supabase';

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

async function getAuthHeaders(): Promise<Record<string, string>> {
  if (!supabase) return {};
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function isUserAuthenticated(): Promise<boolean> {
  if (!supabase) return false;
  const { data } = await supabase.auth.getSession();
  return Boolean(data.session?.access_token);
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(url, {
    ...init,
    headers: {
      ...authHeaders,
      ...(init?.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      (data as { error?: string }).error || `Request failed (${res.status})`,
    );
  }
  return data as T;
}

export const api = {
  // ---- AI PROVIDER SETTINGS (Cloud when authenticated, WebCrypto IndexedDB when guest) ----
  getAIConfig: async (): Promise<SafeAIConfig> => {
    if (await isUserAuthenticated()) {
      return requestJson<SafeAIConfig>('/api/settings/ai');
    }
    const guestCfg = await loadGuestEncryptedAIConfig();
    if (!guestCfg) {
      return {
        configured: false,
        provider: null,
        model: null,
        baseUrl: null,
        keyHint: null,
        status: 'Not Configured',
        lastTestedAt: null,
        updatedAt: null,
      };
    }
    return {
      configured: true,
      provider: guestCfg.provider,
      model: guestCfg.model,
      baseUrl: guestCfg.baseUrl,
      keyHint: guestCfg.keyHint,
      status: 'Connected',
      lastTestedAt: null,
      updatedAt: guestCfg.updatedAt,
    };
  },

  saveAIConfig: async (payload: {
    provider: AIProviderId;
    apiKey?: string;
    model: string;
    baseUrl?: string;
  }): Promise<SafeAIConfig> => {
    if (await isUserAuthenticated()) {
      return requestJson<SafeAIConfig>('/api/settings/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    }
    let keyToEncrypt = payload.apiKey?.trim() || '';
    if (!keyToEncrypt) {
      const existing = await decryptGuestApiKey();
      if (existing && existing.provider === payload.provider) {
        keyToEncrypt = existing.apiKey;
      }
    }
    if (!keyToEncrypt) {
      throw new Error('API key is required.');
    }
    const saved = await saveGuestEncryptedAIConfig({
      provider: payload.provider,
      model: payload.model,
      baseUrl: payload.baseUrl,
      apiKey: keyToEncrypt,
    });
    return {
      configured: true,
      provider: saved.provider,
      model: saved.model,
      baseUrl: saved.baseUrl,
      keyHint: saved.keyHint,
      status: 'Not Configured',
      lastTestedAt: null,
      updatedAt: saved.updatedAt,
    };
  },

  testAIConnection: async (payload: {
    provider: AIProviderId;
    apiKey?: string;
    model: string;
    baseUrl?: string;
  }) => {
    let apiKeyToTest = payload.apiKey?.trim();
    if (!apiKeyToTest && !(await isUserAuthenticated())) {
      const decrypted = await decryptGuestApiKey();
      if (decrypted) apiKeyToTest = decrypted.apiKey;
    }
    return requestJson<{
      ok: boolean;
      status: ConnectionStatus;
      message: string;
      availableModels?: string[];
      testedAt: string;
    }>('/api/settings/ai/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, apiKey: apiKeyToTest }),
    });
  },

  deleteAIConfig: async () => {
    if (await isUserAuthenticated()) {
      return requestJson<{ removed: boolean }>('/api/settings/ai', {
        method: 'DELETE',
      });
    }
    await removeGuestAIConfig();
    return { removed: true };
  },

  // ---- NOTES (Cloud PostgreSQL when authenticated, IndexedDB when guest) ----
  listNotes: async (): Promise<{ notes: SavedNoteSummary[] }> => {
    if (await isUserAuthenticated()) {
      return requestJson<{ notes: SavedNoteSummary[] }>('/api/notes');
    }
    const localNotes = await guestDb.listNotes();
    return {
      notes: localNotes.map((n) => ({
        id: n.id,
        subject: n.subject,
        chapter: n.chapter,
        topic: n.topic,
        difficulty: n.difficulty,
        notes_length: n.notes_length,
        language_pref: n.language_pref,
        provider_used: n.provider_used,
        model_used: n.model_used,
        title: n.title,
        reading_progress: n.reading_progress,
        is_completed: n.is_completed ? 1 : 0,
        created_at: n.created_at,
        updated_at: n.updated_at,
      })),
    };
  },

  getNote: async (id: string): Promise<SavedNoteFull> => {
    if (await isUserAuthenticated()) {
      return requestJson<SavedNoteFull>(
        `/api/notes/${encodeURIComponent(id)}`,
      );
    }
    const n = await guestDb.getNote(id);
    if (!n) throw new Error('Note not found in local storage.');
    const bms = await guestDb.getBookmarksForNote(id);
    return {
      id: n.id,
      subject: n.subject,
      chapter: n.chapter,
      topic: n.topic,
      difficulty: n.difficulty,
      notes_length: n.notes_length,
      language_pref: n.language_pref,
      provider_used: n.provider_used,
      model_used: n.model_used,
      title: n.title,
      reading_progress: n.reading_progress,
      is_completed: n.is_completed ? 1 : 0,
      created_at: n.created_at,
      updated_at: n.updated_at,
      document: n.notes_json,
      bookmarks: bms.map((b) => b.section_id),
    };
  },

  updateNote: async (
    id: string,
    patch: {
      title?: string;
      reading_progress?: number;
      is_completed?: boolean;
      bookmarks?: string[];
    },
  ) => {
    if (await isUserAuthenticated()) {
      return requestJson<{ ok: boolean }>(
        `/api/notes/${encodeURIComponent(id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        },
      );
    }
    await guestDb.updateNote(id, {
      title: patch.title,
      reading_progress: patch.reading_progress,
      is_completed: patch.is_completed,
    });
    if (Array.isArray(patch.bookmarks)) {
      await guestDb.setBookmarksForNote(id, patch.bookmarks);
    }
    return { ok: true };
  },

  deleteNote: async (id: string) => {
    if (await isUserAuthenticated()) {
      return requestJson<{ deleted: boolean }>(
        `/api/notes/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
      );
    }
    await guestDb.deleteNote(id);
    return { deleted: true };
  },

  // ---- ACTIVITY ----
  getActivity: async (): Promise<{ activity: ActivityLogRow[] }> => {
    if (await isUserAuthenticated()) {
      return requestJson<{ activity: ActivityLogRow[] }>('/api/activity');
    }
    const local = await guestDb.listActivity();
    return {
      activity: local.map((a) => ({
        id: a.id,
        title: a.title,
        category: a.category,
        created_at: a.created_at,
      })),
    };
  },

  // ---- ATTENDANCE ----
  getAttendance: async (): Promise<AttendanceDashboardData> => {
    if (await isUserAuthenticated()) {
      return requestJson<AttendanceDashboardData>('/api/attendance');
    }
    const settings = await guestDb.getAttendanceSettings();
    const { reports, subjects } = await guestDb.listAttendanceReports();
    const active = reports.find((r) => r.is_active) || null;
    const activeRecords: AttendanceRecord[] = active
      ? subjects
          .filter((s) => s.report_id === active.id)
          .map((s) => ({
            subjectCode: s.subject_code,
            subjectName: s.subject_name,
            subjectType: s.subject_type,
            present: s.present,
            od: s.od,
            makeup: s.makeup,
            absent: s.absent,
            percentage: s.percentage,
          }))
      : [];

    const computed =
      activeRecords.length > 0
        ? buildClientAttendanceDashboard(
            activeRecords,
            settings.overall_policy,
            settings.min_attendance_percentage,
          )
        : null;

    return {
      settings: {
        minPercentage: settings.min_attendance_percentage,
        overallPolicy: settings.overall_policy,
      },
      activeReport: active
        ? {
            id: active.id,
            sourceType: active.source_type,
            fileName: active.file_name,
            createdAt: active.created_at,
            records: computed?.enrichedRecords || activeRecords,
          }
        : null,
      summary: computed?.summary || null,
      insights: computed?.insights || [],
      alerts: computed?.alerts || [],
      history: reports.map((r) => ({
        id: r.id,
        sourceType: r.source_type,
        fileName: r.file_name,
        subjectCount: r.subject_count,
        overallPercentage: r.overall_percentage ?? 0,
        isActive: r.is_active,
        createdAt: r.created_at,
        records: subjects
          .filter((s) => s.report_id === r.id)
          .map((s) => ({
            subjectCode: s.subject_code,
            subjectName: s.subject_name,
            subjectType: s.subject_type,
            present: s.present,
            od: s.od,
            makeup: s.makeup,
            absent: s.absent,
            percentage: s.percentage,
          })),
      })),
    };
  },

  updateAttendanceSettings: async (payload: {
    minPercentage: number;
    overallPolicy: OverallPolicy;
  }) => {
    if (await isUserAuthenticated()) {
      return requestJson<{ minPercentage: number; overallPolicy: OverallPolicy }>(
        '/api/attendance/settings',
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
    }
    await guestDb.saveAttendanceSettings(
      payload.minPercentage,
      payload.overallPolicy,
    );
    return payload;
  },

  extractAttendance: async (file: File) => {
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

  confirmAttendance: async (payload: {
    records: AttendanceRecord[];
    sourceType: AttendanceSourceType;
    fileName?: string;
    allowDuplicate?: boolean;
  }) => {
    if (await isUserAuthenticated()) {
      return requestJson<{ saved: boolean; id: string }>(
        '/api/attendance/confirm',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
    }
    const settings = await guestDb.getAttendanceSettings();
    const computed = buildClientAttendanceDashboard(
      payload.records,
      settings.overall_policy,
      settings.min_attendance_percentage,
    );
    const saved = await guestDb.saveAttendanceReport({
      records: payload.records,
      sourceType: payload.sourceType,
      fileName: payload.fileName,
      overallPercentage: computed.summary?.overallPercentage ?? 0,
      policy: settings.overall_policy,
      allowDuplicate: payload.allowDuplicate,
    });
    return { saved: true, id: saved.id };
  },

  activateAttendanceSnapshot: async (id: string) => {
    if (await isUserAuthenticated()) {
      return requestJson<{ activated: boolean }>(
        `/api/attendance/history/${encodeURIComponent(id)}/activate`,
        { method: 'POST' },
      );
    }
    await guestDb.activateAttendanceReport(id);
    return { activated: true };
  },

  deleteAttendanceSnapshot: async (id: string) => {
    if (await isUserAuthenticated()) {
      return requestJson<{ deleted: boolean }>(
        `/api/attendance/history/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
      );
    }
    await guestDb.deleteAttendanceReport(id);
    return { deleted: true };
  },

  async generateNotesStream(
    formData: FormData,
    onProgress: (ev: { stage: string; percent: number; detail: string }) => void,
  ): Promise<{ noteId: string; providerUsed: string; modelUsed: string }> {
    const authed = await isUserAuthenticated();
    if (!authed) {
      const guestCreds = await decryptGuestApiKey();
      if (!guestCreds) {
        throw new Error(
          'API_NOT_CONFIGURED: Please configure your AI provider API key in Settings before generating notes.',
        );
      }
      formData.append('guestProvider', guestCreds.provider);
      formData.append('guestModel', guestCreds.model);
      if (guestCreds.baseUrl) {
        formData.append('guestBaseUrl', guestCreds.baseUrl);
      }
      formData.append('guestApiKey', guestCreds.apiKey);
    }

    const authHeaders = await getAuthHeaders();
    const res = await fetch('/api/notes/generate', {
      method: 'POST',
      headers: { Accept: 'text/event-stream', ...authHeaders },
      body: formData,
    });

    if (!res.body) {
      throw new Error('Streaming unavailable from server.');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let donePayload: {
      noteId?: string;
      isGuest?: boolean;
      document?: NotesDocument;
      providerUsed: string;
      modelUsed: string;
    } | null = null;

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
          donePayload = parsed;
        } else if (eventName === 'error') {
          throw new Error(parsed.error || 'Generation failed.');
        }
      }
    }

    if (!donePayload) {
      throw new Error('Notes generation ended unexpectedly without a result.');
    }

    // If guest mode, persist the generated note in IndexedDB locally
    if (donePayload.isGuest && donePayload.document) {
      const savedGuest = await guestDb.saveNote({
        subject: String(formData.get('subject') || 'General Studies'),
        chapter: String(
          formData.get('chapter') || donePayload.document.chapterTitle,
        ),
        topic: String(formData.get('topic') || ''),
        difficulty: String(formData.get('difficulty') || 'Exam-Oriented'),
        notes_length: String(formData.get('length') || 'Detailed'),
        language_pref: String(formData.get('language') || 'Hinglish'),
        provider_used: donePayload.providerUsed,
        model_used: donePayload.modelUsed,
        document: donePayload.document,
      });
      return {
        noteId: savedGuest.id,
        providerUsed: donePayload.providerUsed,
        modelUsed: donePayload.modelUsed,
      };
    }

    if (!donePayload.noteId) {
      throw new Error('Server did not return a saved note ID.');
    }

    return {
      noteId: donePayload.noteId,
      providerUsed: donePayload.providerUsed,
      modelUsed: donePayload.modelUsed,
    };
  },
};
