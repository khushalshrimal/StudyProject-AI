import * as XLSX from 'xlsx';
import { normalizeAndValidateRecord } from './normalizer.ts';
import type { AttendanceRecord } from './types.ts';

type ColKey =
  | 'subjectCode'
  | 'subjectName'
  | 'subjectType'
  | 'present'
  | 'od'
  | 'makeup'
  | 'absent'
  | 'percentage';

const HEADER_ALIASES: Record<ColKey, string[]> = {
  subjectCode: ['subject code', 'sub code', 'code', 'course code'],
  subjectName: ['subject', 'subject name', 'course name', 'course'],
  subjectType: ['subject type', 'type', 'class type', 'session type'],
  present: ['present', 'p', 'attended'],
  od: ['od', 'on duty', 'on-duty'],
  makeup: ['makeup', 'make up', 'make-up'],
  absent: ['absent', 'a', 'missed'],
  percentage: ['percentage', 'percent', '%', 'attendance %', 'att %'],
};

function matchColumnKey(cell: string): ColKey | null {
  const norm = cell.toLowerCase().replace(/[^a-z0-9% ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!norm) return null;

  for (const [key, aliases] of Object.entries(HEADER_ALIASES) as [ColKey, string[]][]) {
    if (aliases.includes(norm)) return key;
  }
  return null;
}

export function extractFromSpreadsheet(
  buffer: Buffer,
  fileName: string,
): { records: AttendanceRecord[]; warnings: string[]; sourceType: 'excel' | 'csv' } {
  const isCsv = fileName.toLowerCase().endsWith('.csv');
  const sourceType = isCsv ? 'csv' : 'excel';

  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, { type: 'buffer' });
  } catch {
    throw new Error('Could not read spreadsheet file. Please ensure it is a valid .xlsx, .xls, or .csv file.');
  }

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('Spreadsheet contains no sheets.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: true,
    defval: '',
  });

  if (!rows || rows.length === 0) {
    throw new Error('Spreadsheet is empty.');
  }

  // Find header row dynamically (ignores title rows / merged banner rows)
  let headerRowIdx = -1;
  let colMap: Partial<Record<ColKey, number>> = {};

  for (let i = 0; i < Math.min(rows.length, 20); i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;

    const candidateMap: Partial<Record<ColKey, number>> = {};
    row.forEach((cell, colIdx) => {
      const matched = matchColumnKey(String(cell ?? ''));
      if (matched && candidateMap[matched] === undefined) {
        candidateMap[matched] = colIdx;
      }
    });

    const matchedCount = Object.keys(candidateMap).length;
    if (
      matchedCount >= 4 &&
      (candidateMap.subjectName !== undefined || candidateMap.subjectCode !== undefined)
    ) {
      headerRowIdx = i;
      colMap = candidateMap;
      break;
    }
  }

  if (headerRowIdx === -1) {
    throw new Error(
      'Could not detect ERP attendance columns (Subject Code, Subject, Type, Present, OD, Makeup, Absent, Percentage).',
    );
  }

  const warnings: string[] = [];
  const records: AttendanceRecord[] = [];

  for (let i = headerRowIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;

    const nonEmpty = row.some((c) => String(c ?? '').trim() !== '');
    if (!nonEmpty) continue;

    const code =
      colMap.subjectCode !== undefined ? String(row[colMap.subjectCode] ?? '').trim() : '';
    const name =
      colMap.subjectName !== undefined ? String(row[colMap.subjectName] ?? '').trim() : '';

    // Skip summary/total rows
    const lowerCombined = `${code} ${name}`.toLowerCase();
    if (
      lowerCombined.includes('grand total') ||
      lowerCombined.trim() === 'total' ||
      lowerCombined.startsWith('total ')
    ) {
      continue;
    }

    if (!code && !name) continue;

    const record = normalizeAndValidateRecord({
      subjectCode: code,
      subjectName: name,
      subjectType:
        colMap.subjectType !== undefined ? String(row[colMap.subjectType] ?? '') : 'Lecture',
      present: colMap.present !== undefined ? (row[colMap.present] as number) : null,
      od: colMap.od !== undefined ? (row[colMap.od] as number) : null,
      makeup: colMap.makeup !== undefined ? (row[colMap.makeup] as number) : null,
      absent: colMap.absent !== undefined ? (row[colMap.absent] as number) : null,
      percentage:
        colMap.percentage !== undefined ? (row[colMap.percentage] as number) : null,
    });

    if (record.flaggedCells && record.flaggedCells.length > 0) {
      warnings.push(
        `Row "${record.subjectName || record.subjectCode}" flagged: ${record.flagReason}`,
      );
    }

    records.push(record);
  }

  if (records.length === 0) {
    throw new Error('No attendance rows were found under the detected header.');
  }

  return { records, warnings, sourceType };
}
