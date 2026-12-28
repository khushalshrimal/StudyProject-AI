import crypto from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import { extractFromSpreadsheet } from '../attendance/excelExtractor.ts';
import { extractFromAttendanceImage } from '../attendance/imageExtractor.ts';
import { extractFromPastedText } from '../attendance/textExtractor.ts';
import {
  computeOverallSummary,
  computeRecordsHash,
  generateSmartInsights,
  getSubjectStatus,
  normalizeAndValidateRecord,
} from '../attendance/normalizer.ts';
import type {
  AttendanceRecord,
  AttendanceSettings,
  AttendanceSourceType,
  OverallPolicy,
} from '../attendance/types.ts';
import { db } from '../db.ts';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const SPREADSHEET_EXTS = ['.xlsx', '.xls', '.csv'];
const IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp'];
const VALID_POLICIES: OverallPolicy[] = [
  'present_only',
  'include_od',
  'include_od_makeup',
];

function getSettings(userId: string): AttendanceSettings {
  const row = db
    .prepare(
      'SELECT min_percentage, overall_policy FROM attendance_settings WHERE user_id = ?',
    )
    .get(userId) as
    | { min_percentage: number; overall_policy: OverallPolicy }
    | undefined;

  return {
    minPercentage: row?.min_percentage ?? 75,
    overallPolicy: row?.overall_policy ?? 'present_only',
  };
}

interface ImportRow {
  id: string;
  user_id: string;
  source_type: AttendanceSourceType;
  file_name: string | null;
  content_hash: string;
  subject_count: number;
  overall_percentage: number;
  is_active: number;
  records_json: string;
  created_at: string;
}

router.get('/', (req, res) => {
  const settings = getSettings(req.userId);
  const imports = db
    .prepare(
      `SELECT id, user_id, source_type, file_name, content_hash, subject_count,
              overall_percentage, is_active, records_json, created_at
       FROM attendance_imports
       WHERE user_id = ?
       ORDER BY created_at DESC`,
    )
    .all(req.userId) as ImportRow[];

  const active = imports.find((r) => r.is_active === 1) || null;
  const records: AttendanceRecord[] = active
    ? (JSON.parse(active.records_json) as AttendanceRecord[])
    : [];

  const summary =
    records.length > 0
      ? computeOverallSummary(records, settings.overallPolicy)
      : null;

  const insights =
    records.length > 0
      ? generateSmartInsights(
          records,
          settings.overallPolicy,
          settings.minPercentage,
        )
      : [];

  const enrichedRecords = records.map((r) => ({
    ...r,
    status: getSubjectStatus(r.percentage, settings.minPercentage),
  }));

  const criticalSubjects = insights.filter((i) => i.status === 'Critical');
  const warningSubjects = insights.filter((i) => i.status === 'Warning');

  const alerts: {
    severity: 'critical' | 'warning' | 'info';
    title: string;
    message: string;
  }[] = [];

  if (summary && summary.overallPercentage < settings.minPercentage) {
    alerts.push({
      severity: 'critical',
      title: `Overall attendance below ${settings.minPercentage}%`,
      message: `Your overall attendance is ${summary.overallPercentage.toFixed(2)}% based on your latest imported report (${summary.policyLabel}).`,
    });
  }

  for (const c of criticalSubjects) {
    alerts.push({
      severity: 'critical',
      title: `${c.subjectName} (${c.percentage.toFixed(2)}%)`,
      message: c.message,
    });
  }

  for (const w of warningSubjects) {
    alerts.push({
      severity: 'warning',
      title: `${w.subjectName} approaching minimum (${w.percentage.toFixed(2)}%)`,
      message: w.message,
    });
  }

  res.json({
    settings,
    activeReport: active
      ? {
          id: active.id,
          sourceType: active.source_type,
          fileName: active.file_name,
          createdAt: active.created_at,
          records: enrichedRecords,
        }
      : null,
    summary,
    insights,
    alerts,
    history: imports.map((imp) => ({
      id: imp.id,
      sourceType: imp.source_type,
      fileName: imp.file_name,
      subjectCount: imp.subject_count,
      overallPercentage: imp.overall_percentage,
      isActive: imp.is_active === 1,
      createdAt: imp.created_at,
      records: JSON.parse(imp.records_json) as AttendanceRecord[],
    })),
  });
});

router.put('/settings', (req, res) => {
  const { minPercentage, overallPolicy } = req.body as {
    minPercentage?: number;
    overallPolicy?: string;
  };

  const pct = Number(minPercentage);
  if (!Number.isFinite(pct) || pct < 1 || pct > 100) {
    return res
      .status(400)
      .json({ error: 'Minimum attendance percentage must be between 1 and 100.' });
  }

  if (!overallPolicy || !VALID_POLICIES.includes(overallPolicy as OverallPolicy)) {
    return res.status(400).json({ error: 'Invalid overall attendance policy.' });
  }

  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO attendance_settings (user_id, min_percentage, overall_policy, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       min_percentage = excluded.min_percentage,
       overall_policy = excluded.overall_policy,
       updated_at = excluded.updated_at`,
  ).run(req.userId, pct, overallPolicy, now);

  return res.json({ minPercentage: pct, overallPolicy });
});

router.post('/extract-text', (req, res) => {
  try {
    const { text } = req.body as { text?: string };
    if (typeof text !== 'string' || !text.trim()) {
      return res
        .status(400)
        .json({ error: 'Please paste your ERP attendance report text.' });
    }

    const parsed = extractFromPastedText(text);
    const hash = computeRecordsHash(parsed.records);
    const activeRow = db
      .prepare(
        'SELECT content_hash FROM attendance_imports WHERE user_id = ? AND is_active = 1',
      )
      .get(req.userId) as { content_hash: string } | undefined;

    return res.json({
      sourceType: 'text',
      extractionMethod: parsed.extractionMethod,
      fileName: 'Pasted ERP Report',
      records: parsed.records,
      warnings: parsed.warnings,
      isDuplicate: activeRow?.content_hash === hash,
    });
  } catch (err) {
    return res.status(400).json({
      error:
        err instanceof Error
          ? err.message
          : 'Failed to parse pasted attendance text.',
    });
  }
});

router.post('/extract', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please upload a file.' });
    }

    const fileName = req.file.originalname;
    const lowerName = fileName.toLowerCase();
    const isSpreadsheet = SPREADSHEET_EXTS.some((ext) => lowerName.endsWith(ext));
    const isImage = IMAGE_EXTS.some((ext) => lowerName.endsWith(ext));

    if (!isSpreadsheet && !isImage) {
      return res.status(400).json({
        error:
          'Unsupported file format. Upload .xlsx, .xls, .csv, .jpg, .jpeg, .png, or .webp.',
      });
    }

    let result: {
      sourceType: 'excel' | 'csv' | 'image';
      extractionMethod: string;
      records: AttendanceRecord[];
      warnings: string[];
    };

    if (isSpreadsheet) {
      const parsed = extractFromSpreadsheet(req.file.buffer, fileName);
      result = {
        sourceType: parsed.sourceType,
        extractionMethod:
          parsed.sourceType === 'csv' ? 'CSV Parser' : 'Excel (SheetJS) Parser',
        records: parsed.records,
        warnings: parsed.warnings,
      };
    } else {
      const ocr = await extractFromAttendanceImage(req.file.buffer);
      result = {
        sourceType: 'image',
        extractionMethod: ocr.extractionMethod,
        records: ocr.records,
        warnings: ocr.warnings,
      };
    }

    const hash = computeRecordsHash(result.records);
    const activeRow = db
      .prepare(
        'SELECT content_hash FROM attendance_imports WHERE user_id = ? AND is_active = 1',
      )
      .get(req.userId) as { content_hash: string } | undefined;

    const isDuplicate = activeRow?.content_hash === hash;

    return res.json({
      sourceType: result.sourceType,
      extractionMethod: result.extractionMethod,
      fileName,
      records: result.records,
      warnings: result.warnings,
      isDuplicate,
    });
  } catch (err) {
    return res.status(400).json({
      error:
        err instanceof Error
          ? err.message
          : 'Failed to extract attendance records.',
    });
  }
});

router.post('/confirm', (req, res) => {
  const { records, sourceType, fileName, allowDuplicate } = req.body as {
    records?: Partial<AttendanceRecord>[];
    sourceType?: AttendanceSourceType;
    fileName?: string;
    allowDuplicate?: boolean;
  };

  if (!Array.isArray(records) || records.length === 0) {
    return res
      .status(400)
      .json({ error: 'At least one attendance subject record is required.' });
  }

  const normalized = records.map(normalizeAndValidateRecord);
  const incomplete = normalized.filter(
    (r) =>
      !r.subjectCode ||
      !r.subjectName ||
      r.present === null ||
      r.od === null ||
      r.makeup === null ||
      r.absent === null ||
      r.percentage === null,
  );

  if (incomplete.length > 0) {
    return res.status(400).json({
      error: `Please complete all required fields for: ${incomplete
        .map((r) => r.subjectName || r.subjectCode || 'Unnamed row')
        .join(', ')}`,
    });
  }

  const hash = computeRecordsHash(normalized);
  const activeRow = db
    .prepare(
      'SELECT content_hash FROM attendance_imports WHERE user_id = ? AND is_active = 1',
    )
    .get(req.userId) as { content_hash: string } | undefined;

  if (activeRow?.content_hash === hash && !allowDuplicate) {
    return res.status(409).json({
      error:
        'This attendance report is identical to your current active report. Confirm replace if you want to save a duplicate snapshot.',
      isDuplicate: true,
    });
  }

  const settings = getSettings(req.userId);
  const summary = computeOverallSummary(normalized, settings.overallPolicy);
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  db.prepare(
    'UPDATE attendance_imports SET is_active = 0 WHERE user_id = ?',
  ).run(req.userId);

  db.prepare(
    `INSERT INTO attendance_imports (
      id, user_id, source_type, file_name, content_hash, subject_count,
      overall_percentage, is_active, records_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
  ).run(
    id,
    req.userId,
    sourceType || 'manual',
    fileName || null,
    hash,
    normalized.length,
    summary.overallPercentage,
    JSON.stringify(normalized),
    now,
  );

  db.prepare(
    `INSERT INTO activity_logs (id, user_id, title, category, created_at)
     VALUES (?, ?, ?, 'attendance', ?)`,
  ).run(
    crypto.randomUUID(),
    req.userId,
    `Imported ${normalized.length} subjects (${sourceType || 'manual'}) · Overall ${summary.overallPercentage.toFixed(2)}%`,
    now,
  );

  return res.json({ saved: true, id, summary });
});

router.post('/history/:id/activate', (req, res) => {
  const row = db
    .prepare(
      'SELECT id FROM attendance_imports WHERE id = ? AND user_id = ?',
    )
    .get(req.params.id, req.userId);

  if (!row) {
    return res.status(404).json({ error: 'Import snapshot not found.' });
  }

  db.prepare('UPDATE attendance_imports SET is_active = 0 WHERE user_id = ?').run(
    req.userId,
  );
  db.prepare(
    'UPDATE attendance_imports SET is_active = 1 WHERE id = ? AND user_id = ?',
  ).run(req.params.id, req.userId);

  return res.json({ activated: true });
});

router.delete('/history/:id', (req, res) => {
  const row = db
    .prepare(
      'SELECT is_active FROM attendance_imports WHERE id = ? AND user_id = ?',
    )
    .get(req.params.id, req.userId) as { is_active: number } | undefined;

  if (!row) {
    return res.status(404).json({ error: 'Import snapshot not found.' });
  }

  db.prepare(
    'DELETE FROM attendance_imports WHERE id = ? AND user_id = ?',
  ).run(req.params.id, req.userId);

  if (row.is_active === 1) {
    const latest = db
      .prepare(
        'SELECT id FROM attendance_imports WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
      )
      .get(req.userId) as { id: string } | undefined;
    if (latest) {
      db.prepare('UPDATE attendance_imports SET is_active = 1 WHERE id = ?').run(
        latest.id,
      );
    }
  }

  return res.json({ deleted: true });
});

export default router;
