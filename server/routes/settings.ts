import { Router } from 'express';
import { decryptApiKey, encryptApiKey, maskApiKey } from '../crypto.ts';
import { PROVIDER_ADAPTERS, PROVIDER_DEFAULTS } from '../engine/providers/index.ts';
import {
  createUserSupabaseClient,
  getAdminSupabaseClient,
  hasSupabaseSecretKey,
} from '../lib/supabase.ts';
import { requireAuth } from '../middleware/userContext.ts';
import type { AIProviderId, ConnectionStatus, SafeAIConfigResponse } from '../types.ts';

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

router.get('/ai', requireAuth, async (req, res) => {
  try {
    const sb = createUserSupabaseClient(req.accessToken!);
    const { data: rows, error } = await sb
      .from('user_api_keys')
      .select('id, provider, model, base_url, key_hint, status, is_active, last_tested_at, updated_at')
      .order('is_active', { ascending: false })
      .order('updated_at', { ascending: false });

    if (error) throw error;

    const active = rows?.find((r) => r.is_active) || rows?.[0] || null;
    if (!active) {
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
      return res.json({ ...empty, configs: [] });
    }

    return res.json({
      configured: true,
      provider: active.provider,
      model: active.model,
      baseUrl: active.base_url,
      keyHint: active.key_hint,
      status: active.status as ConnectionStatus,
      lastTestedAt: active.last_tested_at,
      updatedAt: active.updated_at,
      configs: rows,
    });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to load AI configuration.',
    });
  }
});

router.post('/ai', requireAuth, async (req, res) => {
  try {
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

    const cleanBaseUrl =
      baseUrl?.trim() || PROVIDER_DEFAULTS[typedProvider].defaultBaseUrl;
    if (typedProvider === 'custom' && !cleanBaseUrl) {
      return res
        .status(400)
        .json({ error: 'Custom OpenAI-compatible API requires a Base URL.' });
    }
    if (cleanBaseUrl && !isValidBaseUrl(cleanBaseUrl)) {
      return res.status(400).json({
        error:
          'Base URL must be a valid HTTPS URL (or http://localhost for local models).',
      });
    }

    const trimmedKey = apiKey?.trim() || '';
    if (trimmedKey && trimmedKey.length < 8) {
      return res.status(400).json({ error: 'API key appears too short.' });
    }

    // Check if an existing configuration already exists for this user + provider
    const userSb = createUserSupabaseClient(req.accessToken!);
    const { data: existingRow } = await userSb
      .from('user_api_keys')
      .select('id, key_hint')
      .eq('provider', typedProvider)
      .eq('model', cleanModel)
      .maybeSingle();

    if (!trimmedKey && !existingRow) {
      // Check if user has any key for this provider to allow model-switching without re-entering key
      const { data: sameProvider } = await userSb
        .from('user_api_keys')
        .select('id, key_hint')
        .eq('provider', typedProvider)
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!sameProvider) {
        return res.status(400).json({ error: 'API key is required.' });
      }

      if (!hasSupabaseSecretKey) {
        return res.status(503).json({
          error:
            'SUPABASE_SECRET_KEY is not configured in .env.local for server-side key management.',
        });
      }

      const admin = getAdminSupabaseClient();
      const { data: secretRows, error: secErr } = await admin.rpc(
        'get_user_api_key_secret',
        { p_user_id: req.userId!, p_key_id: sameProvider.id },
      );
      if (secErr || !secretRows?.[0]?.encrypted_api_key) {
        return res.status(400).json({ error: 'API key is required.' });
      }

      const { error: upsertErr } = await admin.rpc('upsert_user_api_key_secret', {
        p_user_id: req.userId!,
        p_provider: typedProvider,
        p_model: cleanModel,
        p_base_url: cleanBaseUrl,
        p_encrypted_api_key: secretRows[0].encrypted_api_key,
        p_key_hint: sameProvider.key_hint,
        p_set_active: true,
      });
      if (upsertErr) throw upsertErr;
    } else {
      const admin = getAdminSupabaseClient();
      const encryptedKey = trimmedKey ? encryptApiKey(trimmedKey) : '';
      const keyHint = trimmedKey ? maskApiKey(trimmedKey) : existingRow?.key_hint || '';

      const { error: upsertErr } = await admin.rpc('upsert_user_api_key_secret', {
        p_user_id: req.userId!,
        p_provider: typedProvider,
        p_model: cleanModel,
        p_base_url: cleanBaseUrl,
        p_encrypted_api_key: encryptedKey,
        p_key_hint: keyHint,
        p_set_active: true,
      });
      if (upsertErr) throw upsertErr;
    }

    const { data: updated } = await userSb
      .from('user_api_keys')
      .select('provider, model, base_url, key_hint, status, last_tested_at, updated_at')
      .eq('is_active', true)
      .maybeSingle();

    return res.json({
      configured: Boolean(updated),
      provider: (updated?.provider as AIProviderId) || typedProvider,
      model: updated?.model || cleanModel,
      baseUrl: updated?.base_url || cleanBaseUrl,
      keyHint: updated?.key_hint || null,
      status: (updated?.status as ConnectionStatus) || 'Not Configured',
      lastTestedAt: updated?.last_tested_at || null,
      updatedAt: updated?.updated_at || new Date().toISOString(),
    } satisfies SafeAIConfigResponse);
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to save API configuration.',
    });
  }
});

router.post('/ai/test', async (req, res) => {
  if (req.invalidToken) {
    return res
      .status(401)
      .json({ error: 'Invalid or expired session. Please log in again.' });
  }

  const { provider, apiKey, model, baseUrl } = req.body as {
    provider?: string;
    apiKey?: string;
    model?: string;
    baseUrl?: string;
  };

  let targetProvider = provider as AIProviderId | undefined;
  let targetModel = model?.trim();
  let targetBaseUrl = baseUrl?.trim();
  let plainKey = apiKey?.trim();
  let activeKeyId: string | null = null;

  // If authenticated and no raw key was sent, retrieve own encrypted key via backend-only RPC
  if (!plainKey && !req.isGuest && req.userId && hasSupabaseSecretKey) {
    const admin = getAdminSupabaseClient();
    const { data: secretRows } = await admin.rpc('get_user_api_key_secret', {
      p_user_id: req.userId,
      p_key_id: null,
    });
    const row = secretRows?.[0];
    if (row) {
      activeKeyId = row.id;
      targetProvider = targetProvider || (row.provider as AIProviderId);
      targetModel = targetModel || row.model;
      targetBaseUrl = targetBaseUrl || row.base_url;
      plainKey = decryptApiKey(row.encrypted_api_key);
    }
  }

  if (!targetProvider || !VALID_PROVIDERS.includes(targetProvider)) {
    return res.status(400).json({ error: 'Select a valid AI provider first.' });
  }

  const finalModel = targetModel || PROVIDER_DEFAULTS[targetProvider].defaultModel;
  const finalBaseUrl =
    targetBaseUrl || PROVIDER_DEFAULTS[targetProvider].defaultBaseUrl;

  if (finalBaseUrl && !isValidBaseUrl(finalBaseUrl)) {
    return res.status(400).json({ error: 'Invalid Base URL.' });
  }

  if (!plainKey) {
    return res
      .status(400)
      .json({ error: 'Enter an API key to test the connection.' });
  }

  const adapter = PROVIDER_ADAPTERS[targetProvider];
  const result = await adapter.testConnection({
    apiKey: plainKey,
    model: finalModel,
    baseUrl: finalBaseUrl,
  });

  const now = new Date().toISOString();
  if (!req.isGuest && req.userId && activeKeyId && !apiKey?.trim() && hasSupabaseSecretKey) {
    const admin = getAdminSupabaseClient();
    await admin
      .from('user_api_keys')
      .update({ status: result.status, last_tested_at: now, updated_at: now })
      .eq('id', activeKeyId)
      .eq('user_id', req.userId);
  }

  return res.json({
    ok: result.ok,
    status: result.status,
    message: result.message,
    availableModels: result.availableModels,
    testedAt: now,
  });
});

router.delete('/ai', requireAuth, async (req, res) => {
  try {
    const sb = createUserSupabaseClient(req.accessToken!);
    const { error } = await sb
      .from('user_api_keys')
      .delete()
      .eq('user_id', req.userId!);
    if (error) throw error;
    return res.json({ removed: true });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to remove API key.',
    });
  }
});

export default router;
