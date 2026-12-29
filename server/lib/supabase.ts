import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
const supabasePublishableKey = (
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  ''
).trim();
const supabaseSecretKey = (process.env.SUPABASE_SECRET_KEY || '').trim();

export const isSupabaseBackendConfigured = Boolean(
  supabaseUrl && supabasePublishableKey,
);

export const hasSupabaseSecretKey = Boolean(supabaseUrl && supabaseSecretKey);

let anonClient: SupabaseClient | null = null;
let adminClient: SupabaseClient | null = null;

function getAnonClient(): SupabaseClient {
  if (!isSupabaseBackendConfigured) {
    throw new Error('Supabase backend environment variables are not configured.');
  }
  if (!anonClient) {
    anonClient = createClient(supabaseUrl, supabasePublishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return anonClient;
}

export function getAdminSupabaseClient(): SupabaseClient {
  if (!hasSupabaseSecretKey) {
    throw new Error(
      'SUPABASE_SECRET_KEY is not configured in .env.local. Add your Supabase Secret / service_role key to store or retrieve encrypted API keys.',
    );
  }
  if (!adminClient) {
    adminClient = createClient(supabaseUrl, supabaseSecretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return adminClient;
}

export function createUserSupabaseClient(accessToken: string): SupabaseClient {
  if (!isSupabaseBackendConfigured) {
    throw new Error('Supabase backend environment variables are not configured.');
  }
  return createClient(supabaseUrl, supabasePublishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

export async function verifySupabaseJwt(
  accessToken: string,
): Promise<User | null> {
  if (!isSupabaseBackendConfigured || !accessToken) return null;
  const client = getAnonClient();
  const { data, error } = await client.auth.getUser(accessToken);
  if (error || !data.user) return null;
  return data.user;
}
