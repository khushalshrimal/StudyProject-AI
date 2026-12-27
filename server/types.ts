export type AIProviderId = 'gemini' | 'claude' | 'nvidia' | 'openai' | 'custom';

export type ConnectionStatus =
  | 'Connected'
  | 'Not Configured'
  | 'Connection Failed'
  | 'Invalid API Key';

export interface UserAIConfigRecord {
  user_id: string;
  provider: AIProviderId;
  model: string;
  base_url: string | null;
  encrypted_api_key: string;
  key_hint: string;
  status: ConnectionStatus;
  last_tested_at: string | null;
  updated_at: string;
}

export interface SafeAIConfigResponse {
  configured: boolean;
  provider: AIProviderId | null;
  model: string | null;
  baseUrl: string | null;
  keyHint: string | null;
  status: ConnectionStatus;
  lastTestedAt: string | null;
  updatedAt: string | null;
}

export interface NotesGenerationInput {
  subject: string;
  chapter: string;
  topic?: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Exam-Oriented';
  length: 'Concise' | 'Detailed' | 'Comprehensive';
  language: 'Hinglish' | 'English';
  sourceText?: string;
}
