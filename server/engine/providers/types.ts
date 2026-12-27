import type { ConnectionStatus } from '../types.ts';

export interface ProviderCallParams {
  apiKey: string;
  model: string;
  baseUrl?: string | null;
  systemPrompt: string;
  userPrompt: string;
  timeoutMs?: number;
}

export interface ProviderTestParams {
  apiKey: string;
  model: string;
  baseUrl?: string | null;
}

export interface ProviderTestResult {
  ok: boolean;
  status: ConnectionStatus;
  message: string;
  availableModels?: string[];
}

export interface AIProviderAdapter {
  generateJson(params: ProviderCallParams): Promise<string>;
  testConnection(params: ProviderTestParams): Promise<ProviderTestResult>;
}
