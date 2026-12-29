import { Router } from 'express';
import multer from 'multer';
import { extractFromSpreadsheet } from '../attendance/excelExtractor.ts';
import { extractFromAttendanceImage } from '../attendance/imageExtractor.ts';
import {
  computeOverallSummary,
  computeRecordsHash,
  generateSmartInsights,
  getSubjectStatus,
  normalizeAndValidateRecord,
} from '../attendance/normalizer.ts';
import { extractFromPastedText } from '../attendance/textExtractor.ts';
import type {
  AttendanceRecord,
  AttendanceSettings,
  AttendanceSourceType,
  OverallPolicy,
} from '../attendance/types.ts';
import { createUserSupabaseClient } from '../lib/supabase.ts';
import { requireAuth } from '../middleware/userContext.ts';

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

async function getUserAttendanceSettings(
  accessToken: string,
): Promise<AttendanceSettings> {
  const sb = createUserSupabaseClient(accessToken);
  const { data } = await sb
    .from('user_settings')
    .select('min_attendance_percentage, overall_policy')
    .maybeSingle();

  return {
    minPercentage: Number(data?.min_attendance_percentage ?? 75),
    overallPolicy: (data?.overall_policy as OverallPolicy) ?? 'present_only',
  };
}

router.get('/', requireAuth, async (req, res) => {
  try {
    const sb = createUserSupabaseClient(req.accessToken!);
    const settings = await getUserAttendanceSettings(req.accessToken!);

    const { data: reports, error: repErr } = await sb
      .from('attendance_reports')
      .select('*')
      .order('created_at', { ascending: false });

    if (repErr) throw repErr;

    const { data: allSubjects, error: subErr } = await sb
      .from('attendance_subjects')
      .select('*');

    if (subErr) throw subErr;

    const active = (reports || []).find((r) => r.is_active) || null;
    const subjectsByReport = new Map<string, AttendanceRecord[]>();
    for (const s of allSubjects || []) {
      const arr = subjectsByReport.get(s.report_id) || [];
      arr.push({
        subjectCode: s.subject_code,
        subjectName: s.subject_name,
        subjectType: s.subject_type,
        present: s.present,
        od: s.od,
        makeup: s.makeup,
        absent: s.absent,
        percentage: Number(s.percentage),
      });
      subjectsByReport.set(s.report_id, arr);
    }

    const activeRecords = active ? subjectsByReport.get(active.id) || [] : [];
    const summary =
      activeRecords.length > 0
        ? computeOverallSummary(activeRecords, settings.overallPolicy)
        : null;
    const insights =
      activeRecords.length > 0
        ? generateSmartInsights(
            activeRecords,
            settings.overallPolicy,
            settings.minPercentage,
          )
        : [];

    const enrichedRecords = activeRecords.map((r) => ({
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

    return res.json({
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
      history: (reports || []).map((imp) => ({
        id: imp.id,
        sourceType: imp.source_type,
        fileName: imp.file_name,
        subjectCount: imp.subject_count,
        overallPercentage: Number(imp.overall_percentage ?? 0),
        isActive: Boolean(imp.is_active),
        createdAt: imp.created_at,
        records: subjectsByReport.get(imp.id) || [],
      })),
    });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to load attendance.',
    });
  }
});

router.put('/settings', requireAuth, async (req, res) => {
  try {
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

    const sb = createUserSupabaseClient(req.accessToken!);
    const { error } = await sb.from('user_settings').upsert(
      {
        user_id: req.userId!,
        min_attendance_percentage: pct,
        overall_policy: overallPolicy,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    );

    if (error) throw error;
    return res.json({ minPercentage: pct, overallPolicy });
  } catch (err) {
    return res.status(500).json({
      error:
        err instanceof Error ? err.message : 'Failed to save attendance policy.',
    });
  }
});

// Guest-accessible stateless extraction endpoints
router.post('/extract-text', async (req, res) => {
  try {
    const { text } = req.body as { text?: string };
    if (typeof text !== 'string' || !text.trim()) {
      return res
        .status(400)
        .json({ error: 'Please paste your ERP attendance report text.' });
    }

    const parsed = extractFromPastedText(text);
    const hash = computeRecordsHash(parsed.records);
    let isDuplicate = false;

    if (!req.isGuest && req.accessToken) {
      const sb = createUserSupabaseClient(req.accessToken);
      const { data: activeRow } = await sb
        .from('attendance_reports')
        .select('content_hash')
        .eq('is_active', true)
        .maybeSingle();
      isDuplicate = activeRow?.content_hash === hash;
    }

    return res.json({
      sourceType: 'text',
      extractionMethod: parsed.extractionMethod,
      fileName: 'Pasted ERP Report',
      records: parsed.records,
      warnings: parsed.warnings,
      isDuplicate,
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
    let isDuplicate = false;

    if (!req.isGuest && req.accessToken) {
      const sb = createUserSupabaseClient(req.accessToken);
      const { data: activeRow } = await sb
        .from('attendance_reports')
        .select('content_hash')
        .eq('is_active', true)
        .maybeSingle();
      isDuplicate = activeRow?.content_hash === hash;
    }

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

router.post('/confirm', requireAuth, async (req, res) => {
  try {
    const { records, sourceType, fileName } = req.body as {
      records?: Partial<AttendanceRecord>[];
      sourceType?: AttendanceSourceType;
      fileName?: string;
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

    const sb = createUserSupabaseClient(req.accessToken!);
    const hash = computeRecordsHash(normalized);

    const { data: existingDup } = await sb
      .from('attendance_reports')
      .select('id')
      .eq('content_hash', hash)
      .maybeSingle();

    if (existingDup) {
      return res.status(409).json({
        error:
          'This exact attendance report has already been saved in your Import History. You can activate it from Import History.',
        isDuplicate: true,
      });
    }

    const settings = await getUserAttendanceSettings(req.accessToken!);
    const summary = computeOverallSummary(normalized, settings.overallPolicy);

    await sb
      .from('attendance_reports')
      .update({ is_active: false })
      .eq('user_id', req.userId!);

    const { data: insertedReport, error: repErr } = await sb
      .from('attendance_reports')
      .insert({
        user_id: req.userId!,
        source_type: sourceType || 'manual',
        file_name: fileName || null,
        content_hash: hash,
        subject_count: normalized.length,
        overall_percentage: summary.overallPercentage,
        calculation_policy: settings.overallPolicy,
        is_active: true,
      })
      .select('id')
      .single();

    if (repErr || !insertedReport) {
      throw new Error(repErr?.message || 'Failed to save attendance report.');
    }

    const { error: subErr } = await sb.from('attendance_subjects').insert(
      normalized.map((r) => ({
        report_id: insertedReport.id,
        user_id: req.userId!,
        subject_code: r.subjectCode,
        subject_name: r.subjectName,
        subject_type: r.subjectType,
        present: r.present!,
        od: r.od!,
        makeup: r.makeup!,
        absent: r.absent!,
        percentage: r.percentage!,
      })),
    );

    if (subErr) {
      await sb.from('attendance_reports').delete().eq('id', insertedReport.id);
      throw new Error(subErr.message);
    }

    await sb.from('activity_logs').insert({
      user_id: req.userId!,
      title: `Imported ${normalized.length} subjects (${sourceType || 'manual'}) · Overall ${summary.overallPercentage.toFixed(2)}%`,
      category: 'attendance',
    });

    return res.json({ saved: true, id: insertedReport.id, summary });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to save attendance.',
    });
  }
});

router.post('/history/:id/activate', requireAuth, async (req, res) => {
  try {
    const sb = createUserSupabaseClient(req.accessToken!);
    await sb
      .from('attendance_reports')
      .update({ is_active: false })
      .eq('user_id', req.userId!);

    const { error } = await sb
      .from('attendance_reports')
      .update({ is_active: true })
      .eq('id', req.params.id);

    if (error) throw error;
    return res.json({ activated: true });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to activate snapshot.',
    });
  }
});

router.delete('/history/:id', requireAuth, async (req, res) => {
  try {
    const sb = createUserSupabaseClient(req.accessToken!);
    const { data: target } = await sb
      .from('attendance_reports')
      .select('is_active')
      .eq('id', req.params.id)
      .maybeSingle();

    const { error } = await sb
      .from('attendance_reports')
      .delete()
      .eq('id', req.params.id);

    if (error) throw error;

    if (target?.is_active) {
      const { data: latest } = await sb
        .from('attendance_reports')
        .select('id')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (latest) {
        await sb
          .from('attendance_reports')
          .update({ is_active: true })
          .eq('id', latest.id);
      }
    }

    return res.json({ deleted: true });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to delete snapshot.',
    });
  }
});

export default router;
