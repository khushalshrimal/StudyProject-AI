import type { NotesDocument } from '../../server/engine/schema';
import type {
  AttendanceRecord,
  AttendanceSourceType,
  OverallPolicy,
} from '../services/api';

const DB_NAME = 'studyproject_ai_guest_v1';
const DB_VERSION = 1;

export type SyncStatus = 'local' | 'synced' | 'failed';

export interface GuestNoteRecord {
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
  notes_json: NotesDocument;
  reading_progress: number;
  is_completed: boolean;
  created_at: string;
  updated_at: string;
  sync_status: SyncStatus;
  cloud_id?: string;
}

export interface GuestBookmarkRecord {
  id: string;
  note_id: string;
  section_id: string;
  created_at: string;
  updated_at: string;
  sync_status: SyncStatus;
  cloud_id?: string;
}

export interface GuestAttendanceReportRecord {
  id: string;
  source_type: AttendanceSourceType;
  file_name: string | null;
  content_hash: string;
  subject_count: number;
  overall_percentage: number | null;
  calculation_policy: OverallPolicy | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  sync_status: SyncStatus;
  cloud_id?: string;
}

export interface GuestAttendanceSubjectRecord {
  id: string;
  report_id: string;
  subject_code: string;
  subject_name: string;
  subject_type: string;
  present: number;
  od: number;
  makeup: number;
  absent: number;
  percentage: number;
  created_at: string;
  updated_at: string;
  sync_status: SyncStatus;
}

export interface GuestSettingsRecord {
  id: 'default';
  min_attendance_percentage: number;
  overall_policy: OverallPolicy;
  created_at: string;
  updated_at: string;
  sync_status: SyncStatus;
}

export interface GuestActivityRecord {
  id: string;
  title: string;
  category: 'notes' | 'teacher' | 'attendance';
  created_at: string;
  updated_at: string;
  sync_status: SyncStatus;
}

function openGuestDb(): Promise<IDBDatabase> {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.reject(
      new Error(
        'IndexedDB is unavailable in this browser. Guest data cannot be saved locally.',
      ),
    );
  }

  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('guest_notes')) {
        const s = db.createObjectStore('guest_notes', { keyPath: 'id' });
        s.createIndex('created_at', 'created_at', { unique: false });
      }
      if (!db.objectStoreNames.contains('guest_bookmarks')) {
        const s = db.createObjectStore('guest_bookmarks', { keyPath: 'id' });
        s.createIndex('note_id', 'note_id', { unique: false });
      }
      if (!db.objectStoreNames.contains('guest_attendance_reports')) {
        const s = db.createObjectStore('guest_attendance_reports', {
          keyPath: 'id',
        });
        s.createIndex('created_at', 'created_at', { unique: false });
        s.createIndex('content_hash', 'content_hash', { unique: false });
      }
      if (!db.objectStoreNames.contains('guest_attendance_subjects')) {
        const s = db.createObjectStore('guest_attendance_subjects', {
          keyPath: 'id',
        });
        s.createIndex('report_id', 'report_id', { unique: false });
      }
      if (!db.objectStoreNames.contains('guest_settings')) {
        db.createObjectStore('guest_settings', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('guest_activity_logs')) {
        const s = db.createObjectStore('guest_activity_logs', {
          keyPath: 'id',
        });
        s.createIndex('created_at', 'created_at', { unique: false });
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(
        new Error(
          req.error?.message || 'Failed to open local IndexedDB storage.',
        ),
      );
  });
}

async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openGuestDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = fn(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(new Error(req.error?.message || 'IndexedDB operation failed.'));
    tx.oncomplete = () => db.close();
    tx.onerror = () =>
      reject(new Error(tx.error?.message || 'IndexedDB transaction failed.'));
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  return withStore<T[]>(storeName, 'readonly', (s) => s.getAll());
}

export async function computeClientHash(records: AttendanceRecord[]): Promise<string> {
  const canonical = JSON.stringify(
    records.map((r) => ({
      c: r.subjectCode,
      n: r.subjectName,
      t: r.subjectType,
      p: r.present,
      o: r.od,
      m: r.makeup,
      a: r.absent,
      pct: r.percentage,
    })),
  );
  const encoded = new TextEncoder().encode(canonical);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export const guestDb = {
  // ---- NOTES ----
  async listNotes(query?: string): Promise<GuestNoteRecord[]> {
    const all = await getAllFromStore<GuestNoteRecord>('guest_notes');
    const sorted = all.sort((a, b) =>
      b.created_at.localeCompare(a.created_at),
    );
    if (!query || !query.trim()) return sorted;
    const q = query.trim().toLowerCase();
    return sorted.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.subject.toLowerCase().includes(q) ||
        n.chapter.toLowerCase().includes(q),
    );
  },

  async getNote(id: string): Promise<GuestNoteRecord | null> {
    const res = await withStore<GuestNoteRecord | undefined>(
      'guest_notes',
      'readonly',
      (s) => s.get(id),
    );
    return res || null;
  },

  async saveNote(input: {
    subject: string;
    chapter: string;
    topic: string;
    difficulty: string;
    notes_length: string;
    language_pref: string;
    provider_used: string;
    model_used: string;
    document: NotesDocument;
  }): Promise<GuestNoteRecord> {
    const now = new Date().toISOString();
    const record: GuestNoteRecord = {
      id: crypto.randomUUID(),
      subject: input.subject,
      chapter: input.chapter,
      topic: input.topic,
      difficulty: input.difficulty,
      notes_length: input.notes_length,
      language_pref: input.language_pref,
      provider_used: input.provider_used,
      model_used: input.model_used,
      title: input.document.chapterTitle,
      notes_json: input.document,
      reading_progress: 0,
      is_completed: false,
      created_at: now,
      updated_at: now,
      sync_status: 'local',
    };
    await withStore('guest_notes', 'readwrite', (s) => s.put(record));
    await guestDb.addActivity(
      `Generated HTML notes on "${record.title}"`,
      'notes',
    );
    return record;
  },

  async updateNote(
    id: string,
    patch: {
      title?: string;
      reading_progress?: number;
      is_completed?: boolean;
      sync_status?: SyncStatus;
      cloud_id?: string;
    },
  ): Promise<void> {
    const existing = await guestDb.getNote(id);
    if (!existing) return;
    const updated: GuestNoteRecord = {
      ...existing,
      ...patch,
      updated_at: new Date().toISOString(),
    };
    await withStore('guest_notes', 'readwrite', (s) => s.put(updated));
  },

  async deleteNote(id: string): Promise<void> {
    await withStore('guest_notes', 'readwrite', (s) => s.delete(id));
    const bms = await guestDb.getBookmarksForNote(id);
    for (const bm of bms) {
      await withStore('guest_bookmarks', 'readwrite', (s) => s.delete(bm.id));
    }
  },

  // ---- BOOKMARKS ----
  async getBookmarksForNote(noteId: string): Promise<GuestBookmarkRecord[]> {
    const all = await getAllFromStore<GuestBookmarkRecord>('guest_bookmarks');
    return all.filter((b) => b.note_id === noteId);
  },

  async setBookmarksForNote(
    noteId: string,
    sectionIds: string[],
  ): Promise<void> {
    const existing = await guestDb.getBookmarksForNote(noteId);
    for (const bm of existing) {
      await withStore('guest_bookmarks', 'readwrite', (s) => s.delete(bm.id));
    }
    const now = new Date().toISOString();
    for (const sectionId of sectionIds) {
      const bm: GuestBookmarkRecord = {
        id: crypto.randomUUID(),
        note_id: noteId,
        section_id: sectionId,
        created_at: now,
        updated_at: now,
        sync_status: 'local',
      };
      await withStore('guest_bookmarks', 'readwrite', (s) => s.put(bm));
    }
  },

  async listAllBookmarks(): Promise<GuestBookmarkRecord[]> {
    return getAllFromStore<GuestBookmarkRecord>('guest_bookmarks');
  },

  async updateBookmarkSync(
    id: string,
    sync_status: SyncStatus,
    cloud_id?: string,
  ): Promise<void> {
    const existing = await withStore<GuestBookmarkRecord | undefined>(
      'guest_bookmarks',
      'readonly',
      (s) => s.get(id),
    );
    if (!existing) return;
    await withStore('guest_bookmarks', 'readwrite', (s) =>
      s.put({
        ...existing,
        sync_status,
        cloud_id,
        updated_at: new Date().toISOString(),
      }),
    );
  },

  // ---- ATTENDANCE ----
  async getAttendanceSettings(): Promise<GuestSettingsRecord> {
    const existing = await withStore<GuestSettingsRecord | undefined>(
      'guest_settings',
      'readonly',
      (s) => s.get('default'),
    );
    if (existing) return existing;
    const now = new Date().toISOString();
    return {
      id: 'default',
      min_attendance_percentage: 75,
      overall_policy: 'present_only',
      created_at: now,
      updated_at: now,
      sync_status: 'local',
    };
  },

  async saveAttendanceSettings(
    minPercentage: number,
    overallPolicy: OverallPolicy,
  ): Promise<GuestSettingsRecord> {
    const existing = await guestDb.getAttendanceSettings();
    const updated: GuestSettingsRecord = {
      ...existing,
      min_attendance_percentage: minPercentage,
      overall_policy: overallPolicy,
      updated_at: new Date().toISOString(),
      sync_status: 'local',
    };
    await withStore('guest_settings', 'readwrite', (s) => s.put(updated));
    return updated;
  },

  async listAttendanceReports(): Promise<{
    reports: GuestAttendanceReportRecord[];
    subjects: GuestAttendanceSubjectRecord[];
  }> {
    const [reports, subjects] = await Promise.all([
      getAllFromStore<GuestAttendanceReportRecord>('guest_attendance_reports'),
      getAllFromStore<GuestAttendanceSubjectRecord>(
        'guest_attendance_subjects',
      ),
    ]);
    reports.sort((a, b) => b.created_at.localeCompare(a.created_at));
    return { reports, subjects };
  },

  async saveAttendanceReport(input: {
    records: AttendanceRecord[];
    sourceType: AttendanceSourceType;
    fileName?: string;
    overallPercentage: number;
    policy: OverallPolicy;
    allowDuplicate?: boolean;
  }): Promise<GuestAttendanceReportRecord> {
    const hash = await computeClientHash(input.records);
    const { reports } = await guestDb.listAttendanceReports();
    const active = reports.find((r) => r.is_active);
    if (active?.content_hash === hash && !input.allowDuplicate) {
      throw new Error(
        'This attendance report is identical to your current active local report.',
      );
    }

    const now = new Date().toISOString();
    for (const r of reports) {
      if (r.is_active) {
        await withStore('guest_attendance_reports', 'readwrite', (s) =>
          s.put({ ...r, is_active: false, updated_at: now }),
        );
      }
    }

    const reportId = crypto.randomUUID();
    const report: GuestAttendanceReportRecord = {
      id: reportId,
      source_type: input.sourceType,
      file_name: input.fileName || null,
      content_hash: hash,
      subject_count: input.records.length,
      overall_percentage: input.overallPercentage,
      calculation_policy: input.policy,
      is_active: true,
      created_at: now,
      updated_at: now,
      sync_status: 'local',
    };

    await withStore('guest_attendance_reports', 'readwrite', (s) =>
      s.put(report),
    );

    for (const rec of input.records) {
      const subj: GuestAttendanceSubjectRecord = {
        id: crypto.randomUUID(),
        report_id: reportId,
        subject_code: rec.subjectCode,
        subject_name: rec.subjectName,
        subject_type: rec.subjectType,
        present: rec.present ?? 0,
        od: rec.od ?? 0,
        makeup: rec.makeup ?? 0,
        absent: rec.absent ?? 0,
        percentage: rec.percentage ?? 0,
        created_at: now,
        updated_at: now,
        sync_status: 'local',
      };
      await withStore('guest_attendance_subjects', 'readwrite', (s) =>
        s.put(subj),
      );
    }

    await guestDb.addActivity(
      `Saved ${input.records.length} subjects (${input.sourceType}) locally`,
      'attendance',
    );
    return report;
  },

  async activateAttendanceReport(id: string): Promise<void> {
    const { reports } = await guestDb.listAttendanceReports();
    const now = new Date().toISOString();
    for (const r of reports) {
      await withStore('guest_attendance_reports', 'readwrite', (s) =>
        s.put({ ...r, is_active: r.id === id, updated_at: now }),
      );
    }
  },

  async deleteAttendanceReport(id: string): Promise<void> {
    const { reports, subjects } = await guestDb.listAttendanceReports();
    const target = reports.find((r) => r.id === id);
    await withStore('guest_attendance_reports', 'readwrite', (s) =>
      s.delete(id),
    );
    for (const sub of subjects.filter((s) => s.report_id === id)) {
      await withStore('guest_attendance_subjects', 'readwrite', (s) =>
        s.delete(sub.id),
      );
    }
    if (target?.is_active) {
      const next = reports.find((r) => r.id !== id);
      if (next) {
        await withStore('guest_attendance_reports', 'readwrite', (s) =>
          s.put({ ...next, is_active: true, updated_at: new Date().toISOString() }),
        );
      }
    }
  },

  async updateAttendanceSync(
    reportId: string,
    sync_status: SyncStatus,
    cloud_id?: string,
  ): Promise<void> {
    const { reports, subjects } = await guestDb.listAttendanceReports();
    const r = reports.find((x) => x.id === reportId);
    const now = new Date().toISOString();
    if (r) {
      await withStore('guest_attendance_reports', 'readwrite', (s) =>
        s.put({ ...r, sync_status, cloud_id, updated_at: now }),
      );
    }
    for (const sub of subjects.filter((s) => s.report_id === reportId)) {
      await withStore('guest_attendance_subjects', 'readwrite', (s) =>
        s.put({ ...sub, sync_status, updated_at: now }),
      );
    }
  },

  // ---- ACTIVITY ----
  async listActivity(): Promise<GuestActivityRecord[]> {
    const all = await getAllFromStore<GuestActivityRecord>(
      'guest_activity_logs',
    );
    return all
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 15);
  },

  async addActivity(
    title: string,
    category: 'notes' | 'teacher' | 'attendance',
  ): Promise<void> {
    const now = new Date().toISOString();
    const item: GuestActivityRecord = {
      id: crypto.randomUUID(),
      title,
      category,
      created_at: now,
      updated_at: now,
      sync_status: 'local',
    };
    await withStore('guest_activity_logs', 'readwrite', (s) => s.put(item));
  },

  // ---- UNSYNCED DETECTION ----
  async getPendingSyncCounts(): Promise<{
    notes: number;
    bookmarks: number;
    attendanceReports: number;
    activity: number;
    total: number;
  }> {
    const [notes, bookmarks, att, activity] = await Promise.all([
      guestDb.listNotes(),
      guestDb.listAllBookmarks(),
      guestDb.listAttendanceReports(),
      guestDb.listActivity(),
    ]);

    const unsyncedNotes = notes.filter((n) => n.sync_status !== 'synced').length;
    const unsyncedBookmarks = bookmarks.filter(
      (b) => b.sync_status !== 'synced',
    ).length;
    const unsyncedReports = att.reports.filter(
      (r) => r.sync_status !== 'synced',
    ).length;
    const unsyncedActivity = activity.filter(
      (a) => a.sync_status !== 'synced',
    ).length;

    return {
      notes: unsyncedNotes,
      bookmarks: unsyncedBookmarks,
      attendanceReports: unsyncedReports,
      activity: unsyncedActivity,
      total:
        unsyncedNotes + unsyncedBookmarks + unsyncedReports + unsyncedActivity,
    };
  },
};
