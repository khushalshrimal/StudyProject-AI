import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const dbPath = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : path.resolve(process.cwd(), 'data', 'studyproject.db');

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS user_api_configs (
    user_id TEXT PRIMARY KEY,
    provider TEXT NOT NULL,
    model TEXT NOT NULL,
    base_url TEXT,
    encrypted_api_key TEXT NOT NULL,
    key_hint TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Not Configured',
    last_tested_at TEXT,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS generated_notes (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    subject TEXT NOT NULL,
    chapter TEXT NOT NULL,
    topic TEXT NOT NULL,
    difficulty TEXT NOT NULL,
    notes_length TEXT NOT NULL,
    language_pref TEXT NOT NULL,
    provider_used TEXT NOT NULL,
    model_used TEXT NOT NULL,
    title TEXT NOT NULL,
    notes_json TEXT NOT NULL,
    reading_progress INTEGER NOT NULL DEFAULT 0,
    is_completed INTEGER NOT NULL DEFAULT 0,
    bookmarks_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_notes_user_created
    ON generated_notes (user_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS activity_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_activity_user_created
    ON activity_logs (user_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS attendance_settings (
    user_id TEXT PRIMARY KEY,
    min_percentage REAL NOT NULL DEFAULT 75,
    overall_policy TEXT NOT NULL DEFAULT 'present_only',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS attendance_imports (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    source_type TEXT NOT NULL,
    file_name TEXT,
    content_hash TEXT NOT NULL,
    subject_count INTEGER NOT NULL,
    overall_percentage REAL NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    records_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_attendance_user_created
    ON attendance_imports (user_id, created_at DESC);
`);
