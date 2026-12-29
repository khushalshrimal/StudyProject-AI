-- ============================================================================
-- Studyproject AI — Complete Initial PostgreSQL Schema & RLS Policies
-- Migration: 001_initial_schema.sql
-- Transactional, idempotent (safe on rerun), zero destructive table drops.
-- ============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================================
-- 1. PROFILES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text,
  program text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;

DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_delete_own" ON public.profiles;
CREATE POLICY "profiles_delete_own" ON public.profiles
  FOR DELETE USING (auth.uid() = id);

-- Hardened profile creation trigger: empty search_path + fully qualified names
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- 2. NOTES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject text NOT NULL,
  chapter text NOT NULL,
  topic text NOT NULL,
  difficulty text NOT NULL,
  notes_length text NOT NULL,
  language_pref text NOT NULL,
  provider_used text NOT NULL,
  model_used text NOT NULL,
  title text NOT NULL,
  notes_json jsonb NOT NULL,
  reading_progress integer NOT NULL DEFAULT 0 CHECK (reading_progress BETWEEN 0 AND 100),
  is_completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_notes_user_created
  ON public.notes (user_id, created_at DESC);

ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.notes FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notes TO authenticated;

DROP POLICY IF EXISTS "notes_select_own" ON public.notes;
CREATE POLICY "notes_select_own" ON public.notes
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "notes_insert_own" ON public.notes;
CREATE POLICY "notes_insert_own" ON public.notes
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "notes_update_own" ON public.notes;
CREATE POLICY "notes_update_own" ON public.notes
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "notes_delete_own" ON public.notes;
CREATE POLICY "notes_delete_own" ON public.notes
  FOR DELETE USING (auth.uid() = user_id);

-- ============================================================================
-- 3. BOOKMARKS (Parent ownership verified against notes.user_id + composite FK)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.bookmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  note_id uuid NOT NULL,
  section_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, note_id, section_id),
  CONSTRAINT fk_bookmarks_note_owner
    FOREIGN KEY (note_id, user_id)
    REFERENCES public.notes(id, user_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_bookmarks_note_user
  ON public.bookmarks (note_id, user_id);

ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.bookmarks FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bookmarks TO authenticated;

DROP POLICY IF EXISTS "bookmarks_select_own" ON public.bookmarks;
CREATE POLICY "bookmarks_select_own" ON public.bookmarks
  FOR SELECT USING (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.notes n
      WHERE n.id = bookmarks.note_id AND n.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "bookmarks_insert_own" ON public.bookmarks;
CREATE POLICY "bookmarks_insert_own" ON public.bookmarks
  FOR INSERT WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.notes n
      WHERE n.id = bookmarks.note_id AND n.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "bookmarks_update_own" ON public.bookmarks;
CREATE POLICY "bookmarks_update_own" ON public.bookmarks
  FOR UPDATE
  USING (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.notes n
      WHERE n.id = bookmarks.note_id AND n.user_id = auth.uid()
    )
  )
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.notes n
      WHERE n.id = bookmarks.note_id AND n.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "bookmarks_delete_own" ON public.bookmarks;
CREATE POLICY "bookmarks_delete_own" ON public.bookmarks
  FOR DELETE USING (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.notes n
      WHERE n.id = bookmarks.note_id AND n.user_id = auth.uid()
    )
  );

-- ============================================================================
-- 4. ATTENDANCE REPORTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.attendance_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source_type text NOT NULL CHECK (source_type IN ('excel', 'csv', 'image', 'text', 'manual')),
  file_name text,
  content_hash text NOT NULL,
  subject_count integer NOT NULL CHECK (subject_count > 0),
  overall_percentage numeric(5,2),
  calculation_policy text CHECK (calculation_policy IN ('present_only', 'include_od', 'include_od_makeup')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, content_hash),
  UNIQUE (id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_attendance_reports_user_created
  ON public.attendance_reports (user_id, created_at DESC);

ALTER TABLE public.attendance_reports ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.attendance_reports FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_reports TO authenticated;

DROP POLICY IF EXISTS "attendance_reports_select_own" ON public.attendance_reports;
CREATE POLICY "attendance_reports_select_own" ON public.attendance_reports
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "attendance_reports_insert_own" ON public.attendance_reports;
CREATE POLICY "attendance_reports_insert_own" ON public.attendance_reports
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "attendance_reports_update_own" ON public.attendance_reports;
CREATE POLICY "attendance_reports_update_own" ON public.attendance_reports
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "attendance_reports_delete_own" ON public.attendance_reports;
CREATE POLICY "attendance_reports_delete_own" ON public.attendance_reports
  FOR DELETE USING (auth.uid() = user_id);

-- ============================================================================
-- 5. ATTENDANCE SUBJECTS (Composite FK + parent ownership RLS)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.attendance_subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_code text NOT NULL,
  subject_name text NOT NULL,
  subject_type text NOT NULL,
  present integer NOT NULL CHECK (present >= 0),
  od integer NOT NULL DEFAULT 0 CHECK (od >= 0),
  makeup integer NOT NULL DEFAULT 0 CHECK (makeup >= 0),
  absent integer NOT NULL CHECK (absent >= 0),
  percentage numeric(5,2) NOT NULL CHECK (percentage BETWEEN 0 AND 100),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_attendance_subjects_report_owner
    FOREIGN KEY (report_id, user_id)
    REFERENCES public.attendance_reports(id, user_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_attendance_subjects_report
  ON public.attendance_subjects (report_id, user_id);

ALTER TABLE public.attendance_subjects ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.attendance_subjects FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_subjects TO authenticated;

DROP POLICY IF EXISTS "attendance_subjects_select_own" ON public.attendance_subjects;
CREATE POLICY "attendance_subjects_select_own" ON public.attendance_subjects
  FOR SELECT USING (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.attendance_reports r
      WHERE r.id = attendance_subjects.report_id AND r.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "attendance_subjects_insert_own" ON public.attendance_subjects;
CREATE POLICY "attendance_subjects_insert_own" ON public.attendance_subjects
  FOR INSERT WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.attendance_reports r
      WHERE r.id = attendance_subjects.report_id AND r.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "attendance_subjects_update_own" ON public.attendance_subjects;
CREATE POLICY "attendance_subjects_update_own" ON public.attendance_subjects
  FOR UPDATE
  USING (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.attendance_reports r
      WHERE r.id = attendance_subjects.report_id AND r.user_id = auth.uid()
    )
  )
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.attendance_reports r
      WHERE r.id = attendance_subjects.report_id AND r.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "attendance_subjects_delete_own" ON public.attendance_subjects;
CREATE POLICY "attendance_subjects_delete_own" ON public.attendance_subjects
  FOR DELETE USING (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.attendance_reports r
      WHERE r.id = attendance_subjects.report_id AND r.user_id = auth.uid()
    )
  );

-- ============================================================================
-- 6. AI CONVERSATIONS (AI Teacher)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.ai_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT 'New AI Teacher Session',
  subject text,
  topic text,
  provider_used text,
  model_used text,
  messages jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_conversations_user_updated
  ON public.ai_conversations (user_id, updated_at DESC);

ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.ai_conversations FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_conversations TO authenticated;

DROP POLICY IF EXISTS "ai_conversations_select_own" ON public.ai_conversations;
CREATE POLICY "ai_conversations_select_own" ON public.ai_conversations
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "ai_conversations_insert_own" ON public.ai_conversations;
CREATE POLICY "ai_conversations_insert_own" ON public.ai_conversations
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "ai_conversations_update_own" ON public.ai_conversations;
CREATE POLICY "ai_conversations_update_own" ON public.ai_conversations
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "ai_conversations_delete_own" ON public.ai_conversations;
CREATE POLICY "ai_conversations_delete_own" ON public.ai_conversations
  FOR DELETE USING (auth.uid() = user_id);

-- ============================================================================
-- 7A. USER API KEYS (Safe Metadata Only — Column-Restricted UPDATE)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.user_api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('gemini', 'claude', 'nvidia', 'openai', 'custom')),
  model text NOT NULL,
  base_url text,
  key_hint text NOT NULL,
  status text NOT NULL DEFAULT 'Not Configured',
  is_active boolean NOT NULL DEFAULT false,
  last_tested_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, provider, model),
  UNIQUE (id, user_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_api_keys_one_active
  ON public.user_api_keys (user_id)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_user_api_keys_user_updated
  ON public.user_api_keys (user_id, updated_at DESC);

ALTER TABLE public.user_api_keys ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.user_api_keys FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.user_api_keys TO authenticated;
GRANT UPDATE (is_active) ON public.user_api_keys TO authenticated;

DROP POLICY IF EXISTS "user_api_keys_select_own" ON public.user_api_keys;
CREATE POLICY "user_api_keys_select_own" ON public.user_api_keys
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_api_keys_update_own" ON public.user_api_keys;
CREATE POLICY "user_api_keys_update_own" ON public.user_api_keys
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_api_keys_delete_own" ON public.user_api_keys;
CREATE POLICY "user_api_keys_delete_own" ON public.user_api_keys
  FOR DELETE USING (auth.uid() = user_id);

-- ============================================================================
-- 7B. USER API KEY SECRETS (Composite FK Ownership + Strictly Backend-Only)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.user_api_key_secrets (
  key_id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  encrypted_api_key text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_user_api_key_secrets_owner
    FOREIGN KEY (key_id, user_id)
    REFERENCES public.user_api_keys(id, user_id)
    ON DELETE CASCADE
);

ALTER TABLE public.user_api_key_secrets ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.user_api_key_secrets FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS "user_api_key_secrets_owner_only" ON public.user_api_key_secrets;
CREATE POLICY "user_api_key_secrets_owner_only" ON public.user_api_key_secrets
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- 7C. Concurrency-Safe Backend-Only RPCs (service_role ONLY, search_path = '')
-- ============================================================================
CREATE OR REPLACE FUNCTION public.upsert_user_api_key_secret(
  p_user_id uuid,
  p_provider text,
  p_model text,
  p_base_url text,
  p_encrypted_api_key text,
  p_key_hint text,
  p_set_active boolean DEFAULT true
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_key_id uuid;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'p_user_id is required';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(p_user_id::text));

  IF p_set_active THEN
    UPDATE public.user_api_keys
    SET is_active = false, updated_at = pg_catalog.now()
    WHERE user_id = p_user_id AND is_active = true;
  END IF;

  INSERT INTO public.user_api_keys (
    user_id, provider, model, base_url, key_hint, status, is_active, updated_at
  )
  VALUES (
    p_user_id, p_provider, p_model, p_base_url, p_key_hint, 'Not Configured', p_set_active, pg_catalog.now()
  )
  ON CONFLICT (user_id, provider, model) DO UPDATE SET
    base_url = excluded.base_url,
    key_hint = COALESCE(NULLIF(excluded.key_hint, ''), public.user_api_keys.key_hint),
    is_active = excluded.is_active,
    status = CASE
      WHEN NULLIF(p_encrypted_api_key, '') IS NOT NULL THEN 'Not Configured'
      ELSE public.user_api_keys.status
    END,
    updated_at = pg_catalog.now()
  RETURNING id INTO v_key_id;

  IF NULLIF(p_encrypted_api_key, '') IS NOT NULL THEN
    INSERT INTO public.user_api_key_secrets (key_id, user_id, encrypted_api_key, updated_at)
    VALUES (v_key_id, p_user_id, p_encrypted_api_key, pg_catalog.now())
    ON CONFLICT (key_id) DO UPDATE SET
      encrypted_api_key = excluded.encrypted_api_key,
      updated_at = pg_catalog.now()
    WHERE public.user_api_key_secrets.user_id = p_user_id;
  END IF;

  RETURN v_key_id;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_user_api_key_secret(uuid, text, text, text, text, text, boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_user_api_key_secret(uuid, text, text, text, text, text, boolean)
  TO service_role;

CREATE OR REPLACE FUNCTION public.get_user_api_key_secret(
  p_user_id uuid,
  p_key_id uuid DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  provider text,
  model text,
  base_url text,
  encrypted_api_key text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'p_user_id is required';
  END IF;

  RETURN QUERY
  SELECT k.id, k.provider, k.model, k.base_url, s.encrypted_api_key
  FROM public.user_api_keys k
  JOIN public.user_api_key_secrets s
    ON s.key_id = k.id AND s.user_id = k.user_id
  WHERE k.user_id = p_user_id
    AND (
      (p_key_id IS NOT NULL AND k.id = p_key_id)
      OR (p_key_id IS NULL AND k.is_active = true)
    )
  ORDER BY k.updated_at DESC
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.get_user_api_key_secret(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_api_key_secret(uuid, uuid)
  TO service_role;

-- ============================================================================
-- 8. USER SETTINGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  min_attendance_percentage numeric(5,2) NOT NULL DEFAULT 75.00 CHECK (min_attendance_percentage BETWEEN 1 AND 100),
  overall_policy text NOT NULL DEFAULT 'present_only' CHECK (overall_policy IN ('present_only', 'include_od', 'include_od_makeup')),
  theme text NOT NULL DEFAULT 'dark' CHECK (theme IN ('dark', 'light')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.user_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_settings TO authenticated;

DROP POLICY IF EXISTS "user_settings_select_own" ON public.user_settings;
CREATE POLICY "user_settings_select_own" ON public.user_settings
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_settings_insert_own" ON public.user_settings;
CREATE POLICY "user_settings_insert_own" ON public.user_settings
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_settings_update_own" ON public.user_settings;
CREATE POLICY "user_settings_update_own" ON public.user_settings
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_settings_delete_own" ON public.user_settings;
CREATE POLICY "user_settings_delete_own" ON public.user_settings
  FOR DELETE USING (auth.uid() = user_id);

-- ============================================================================
-- 9. ACTIVITY LOGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  category text NOT NULL CHECK (category IN ('notes', 'teacher', 'attendance')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_user_created
  ON public.activity_logs (user_id, created_at DESC);

ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.activity_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.activity_logs TO authenticated;

DROP POLICY IF EXISTS "activity_logs_select_own" ON public.activity_logs;
CREATE POLICY "activity_logs_select_own" ON public.activity_logs
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "activity_logs_insert_own" ON public.activity_logs;
CREATE POLICY "activity_logs_insert_own" ON public.activity_logs
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "activity_logs_delete_own" ON public.activity_logs;
CREATE POLICY "activity_logs_delete_own" ON public.activity_logs
  FOR DELETE USING (auth.uid() = user_id);

COMMIT;
