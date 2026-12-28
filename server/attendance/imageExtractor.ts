import { createWorker } from 'tesseract.js';
import { normalizeAndValidateRecord } from './normalizer.ts';
import type { AttendanceRecord } from './types.ts';

const TYPE_ANCHOR_REGEX =
  /\b(Lecture|Lab|Practical|Tutorial|Theory)\b(?=\s+(?:\d|N\/A|-|%))/i;

export function parseErpOcrText(rawText: string): {
  records: AttendanceRecord[];
  warnings: string[];
} {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 4);

  const records: AttendanceRecord[] = [];
  const warnings: string[] = [];

  for (const line of lines) {
    // Skip obvious header or total lines
    if (
      /subject\s*code/i.test(line) ||
      /attendance\s*report/i.test(line) ||
      /^total\b/i.test(line)
    ) {
      continue;
    }

    // Match the Subject Type column right before the numeric columns
    // (avoids matching "Lab" inside Subject Name like "Internet of Things Lab Lab 2 0 0 0 100.00")
    const globalRegex = new RegExp(TYPE_ANCHOR_REGEX.source, 'gi');
    const matches = Array.from(line.matchAll(globalRegex));
    const typeMatch = matches.length > 0 ? matches[matches.length - 1] : null;
    if (!typeMatch || typeMatch.index === undefined) continue;

    const beforeType = line.slice(0, typeMatch.index).trim();
    const subjectType = typeMatch[1];
    const afterType = line.slice(typeMatch.index + typeMatch[0].length).trim();

    // Parse leading row index (optional) + Subject Code + Subject Name
    // e.g. "1 CDUL511 DevOps Practices and Principles" or "9 CRT Campus Recruitment Training"
    const cleanedBefore = beforeType.replace(/^\d+\s*[|.)]?\s*/, '').trim();
    const tokens = cleanedBefore.split(/\s+/);
    if (tokens.length < 2) continue;

    const subjectCode = tokens[0];
    const subjectName = tokens.slice(1).join(' ');

    // Parse trailing 5 numbers: Present, OD, Makeup, Absent, Percentage
    const numTokens = afterType
      .replace(/%/g, '')
      .split(/\s+/)
      .filter(Boolean);

    const nums = numTokens.map((t) => {
      const n = Number(t);
      return Number.isFinite(n) ? n : null;
    });

    const present = nums[0] ?? null;
    const od = nums[1] ?? null;
    const makeup = nums[2] ?? null;
    const absent = nums[3] ?? null;
    const percentage = nums[4] ?? null;

    const record = normalizeAndValidateRecord({
      subjectCode,
      subjectName,
      subjectType,
      present,
      od,
      makeup,
      absent,
      percentage,
    });

    if (record.flaggedCells && record.flaggedCells.length > 0) {
      warnings.push(
        `OCR flagged "${record.subjectName || record.subjectCode}": ${record.flagReason}`,
      );
    }

    records.push(record);
  }

  return { records, warnings };
}

export async function extractFromAttendanceImage(
  buffer: Buffer,
): Promise<{
  records: AttendanceRecord[];
  warnings: string[];
  extractionMethod: string;
}> {
  const worker = await createWorker('eng');
  try {
    const { data } = await worker.recognize(buffer);
    const confidence = data.confidence ?? 0;

    if (confidence < 35) {
      throw new Error(
        'The uploaded screenshot appears too blurry or low-resolution for reliable OCR. Please upload a clearer, cropped screenshot of the attendance table.',
      );
    }

    const { records, warnings } = parseErpOcrText(data.text || '');

    if (records.length === 0) {
      throw new Error(
        'Could not detect attendance rows in the screenshot. Please upload a clearer screenshot showing all 9 ERP columns (Subject Code, Subject, Type, Present, OD, Makeup, Absent, Percentage).',
      );
    }

    return {
      records,
      warnings,
      extractionMethod: `Tesseract OCR (${Math.round(confidence)}% confidence)`,
    };
  } finally {
    await worker.terminate();
  }
}
