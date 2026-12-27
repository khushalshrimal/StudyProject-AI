import { Router } from 'express';
import { decryptApiKey, encryptApiKey, maskApiKey } from '../crypto.ts';
import { db } from '../db.ts';
import { PROVIDER_ADAPTERS, PROVIDER_DEFAULTS } from '../engine/providers/index.ts';
import type {
  AIProviderId,
  SafeAIConfigResponse,
  UserAIConfigRecord,
} from '../types.ts';

const router = Router();

const VALID_PROVIDERS: AIProviderId[] = [
  'gemini',
  'claude',
  'nvidia',
  'openai',
  'custom',
];

function isValidBaseUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:') return true;
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

router.get('/ai', (req, res) => {
  const row = db
    .prepare('SELECT * FROM user_api_configs WHERE user_id = ?')
    .get(req.userId) as UserAIConfigRecord | undefined;

  if (!row) {
    const empty: SafeAIConfigResponse = {
      configured: false,
      provider: null,
      model: null,
      baseUrl: null,
      keyHint: null,
      status: 'Not Configured',
      lastTestedAt: null,
      updatedAt: null,
    };
    return res.json(empty);
  }

  const safe: SafeAIConfigResponse = {
    configured: true,
    provider: row.provider,
    model: row.model,
    baseUrl: row.base_url,
    keyHint: row.key_hint,
    status: row.status,
    lastTestedAt: row.last_tested_at,
    updatedAt: row.updated_at,
  };
  return res.json(safe);
});

router.post('/ai', (req, res) => {
  const { provider, apiKey, model, baseUrl } = req.body as {
    provider?: string;
    apiKey?: string;
    model?: string;
    baseUrl?: string;
  };

  if (!provider || !VALID_PROVIDERS.includes(provider as AIProviderId)) {
    return res.status(400).json({ error: 'Invalid AI provider selected.' });
  }

  const typedProvider = provider as AIProviderId;
  const cleanModel = (model || PROVIDER_DEFAULTS[typedProvider].defaultModel).trim();
  if (!cleanModel || cleanModel.length > 120) {
    return res.status(400).json({ error: 'Please provide a valid model name.' });
  }

  const cleanBaseUrl = baseUrl?.trim() || PROVIDER_DEFAULTS[typedProvider].defaultBaseUrl;
  if (typedProvider === 'custom' && !cleanBaseUrl) {
    return res
      .status(400)
      .json({ error: 'Custom OpenAI-compatible API requires a Base URL.' });
  }
  if (cleanBaseUrl && !isValidBaseUrl(cleanBaseUrl)) {
    return res.status(400).json({
      error: 'Base URL must be a valid HTTPS URL (or http://localhost for local models).',
    });
  }

  const existing = db
    .prepare('SELECT * FROM user_api_configs WHERE user_id = ?')
    .get(req.userId) as UserAIConfigRecord | undefined;

  let encryptedKey = existing?.encrypted_api_key;
  let keyHint = existing?.key_hint;

  if (apiKey && apiKey.trim().length > 0) {
    if (apiKey.trim().length < 8) {
      return res.status(400).json({ error: 'API key appears too short.' });
    }
    encryptedKey = encryptApiKey(apiKey.trim());
    keyHint = maskApiKey(apiKey.trim());
  }

  if (!encryptedKey || !keyHint) {
    return res.status(400).json({ error: 'API key is required.' });
  }

  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO user_api_configs (
      user_id, provider, model, base_url, encrypted_api_key, key_hint, status, last_tested_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'Not Configured', NULL, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      provider = excluded.provider,
      model = excluded.model,
      base_url = excluded.base_url,
      encrypted_api_key = excluded.encrypted_api_key,
      key_hint = excluded.key_hint,
      status = CASE
        WHEN excluded.encrypted_api_key != user_api_configs.encrypted_api_key
          OR excluded.provider != user_api_configs.provider
        THEN 'Not Configured'
        ELSE user_api_configs.status
      END,
      updated_at = excluded.updated_at`,
  ).run(
    req.userId,
    typedProvider,
    cleanModel,
    cleanBaseUrl,
    encryptedKey,
    keyHint,
    now,
  );

  const updated = db
    .prepare('SELECT * FROM user_api_configs WHERE user_id = ?')
    .get(req.userId) as UserAIConfigRecord;

  return res.json({
    configured: true,
    provider: updated.provider,
    model: updated.model,
    baseUrl: updated.base_url,
    keyHint: updated.key_hint,
    status: updated.status,
    lastTestedAt: updated.last_tested_at,
    updatedAt: updated.updated_at,
  } satisfies SafeAIConfigResponse);
});

router.post('/ai/test', async (req, res) => {
  const { provider, apiKey, model, baseUrl } = req.body as {
    provider?: string;
    apiKey?: string;
    model?: string;
    baseUrl?: string;
  };

  const existing = db
    .prepare('SELECT * FROM user_api_configs WHERE user_id = ?')
    .get(req.userId) as UserAIConfigRecord | undefined;

  const targetProvider = (provider || existing?.provider) as AIProviderId | undefined;
  if (!targetProvider || !VALID_PROVIDERS.includes(targetProvider)) {
    return res.status(400).json({ error: 'Select a valid AI provider first.' });
  }

  const targetModel = (
    model ||
    existing?.model ||
    PROVIDER_DEFAULTS[targetProvider].defaultModel
  ).trim();

  const targetBaseUrl =
    baseUrl?.trim() ||
    existing?.base_url ||
    PROVIDER_DEFAULTS[targetProvider].defaultBaseUrl;

  if (targetBaseUrl && !isValidBaseUrl(targetBaseUrl)) {
    return res.status(400).json({ error: 'Invalid Base URL.' });
  }

  let plainKey = apiKey?.trim();
  if (!plainKey && existing) {
    plainKey = decryptApiKey(existing.encrypted_api_key);
  }

  if (!plainKey) {
    return res.status(400).json({ error: 'Enter an API key to test the connection.' });
  }

  const adapter = PROVIDER_ADAPTERS[targetProvider];
  const result = await adapter.testConnection({
    apiKey: plainKey,
    model: targetModel,
    baseUrl: targetBaseUrl,
  });

  const now = new Date().toISOString();
  if (existing && !apiKey?.trim()) {
    db.prepare(
      'UPDATE user_api_configs SET status = ?, last_tested_at = ? WHERE user_id = ?',
    ).run(result.status, now, req.userId);
  }

  return res.json({
    ok: result.ok,
    status: result.status,
    message: result.message,
    availableModels: result.availableModels,
    testedAt: now,
  });
});

router.delete('/ai', (req, res) => {
  db.prepare('DELETE FROM user_api_configs WHERE user_id = ?').run(req.userId);
  return res.json({ removed: true });
});

export default router;
