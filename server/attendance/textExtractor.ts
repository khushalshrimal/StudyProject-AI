import { normalizeAndValidateRecord } from './normalizer.ts';
import type { AttendanceRecord } from './types.ts';

type ColKey =
  | 'index'
  | 'subjectCode'
  | 'subjectName'
  | 'subjectType'
  | 'present'
  | 'od'
  | 'makeup'
  | 'absent'
  | 'percentage';

const HEADER_ALIASES: Record<ColKey, string[]> = {
  index: ['#', 'sr', 'sr no', 's no', 'sno', 'no'],
  subjectCode: ['subject code', 'sub code', 'code', 'course code'],
  subjectName: ['subject', 'subject name', 'course name', 'course'],
  subjectType: ['subject type', 'type', 'class type', 'session type'],
  present: ['present', 'p', 'attended'],
  od: ['od', 'on duty', 'on-duty'],
  makeup: ['makeup', 'make up', 'make-up'],
  absent: ['absent', 'a', 'missed'],
  percentage: ['percentage', 'percent', '%', 'attendance %', 'att %'],
};

function matchHeaderCell(cell: string): ColKey | null {
  const norm = cell
    .toLowerCase()
    .replace(/[^a-z0-9#% ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!norm) return null;
  for (const [key, aliases] of Object.entries(HEADER_ALIASES) as [
    ColKey,
    string[],
  ][]) {
    if (aliases.includes(norm)) return key;
  }
  return null;
}

function isHeaderOrTitleLine(line: string): boolean {
  const lower = line.toLowerCase().trim();
  if (!lower) return true;
  if (lower === 'attendance report' || lower.startsWith('attendance report ')) {
    return true;
  }
  if (
    /subject\s*code/i.test(line) &&
    /present/i.test(line) &&
    /absent/i.test(line)
  ) {
    return true;
  }
  if (/^(grand\s+)?total\b/i.test(lower)) return true;
  return false;
}

function parseTabOrPipeLines(
  lines: string[],
  delimiter: '\t' | '|',
): { records: AttendanceRecord[]; warnings: string[] } | null {
  let headerIdx = -1;
  let colMap: Partial<Record<ColKey, number>> = {};

  for (let i = 0; i < Math.min(lines.length, 15); i++) {
    const cells = lines[i].split(delimiter).map((c) => c.trim());
    if (cells.length < 5) continue;

    const candidate: Partial<Record<ColKey, number>> = {};
    cells.forEach((cell, idx) => {
      const key = matchHeaderCell(cell);
      if (key && candidate[key] === undefined) {
        candidate[key] = idx;
      }
    });

    if (
      Object.keys(candidate).length >= 5 &&
      (candidate.subjectCode !== undefined || candidate.subjectName !== undefined)
    ) {
      headerIdx = i;
      colMap = candidate;
      break;
    }
  }

  // Fallback to default 9-column ERP layout if tab-separated lines have >= 8 columns
  const sampleRow = lines.find((l) => !isHeaderOrTitleLine(l));
  const hasExplicitHeader = headerIdx !== -1;
  if (!hasExplicitHeader) {
    if (!sampleRow || sampleRow.split(delimiter).length < 8) {
      return null;
    }
    colMap = {
      index: 0,
      subjectCode: 1,
      subjectName: 2,
      subjectType: 3,
      present: 4,
      od: 5,
      makeup: 6,
      absent: 7,
      percentage: 8,
    };
  }

  const startIdx = hasExplicitHeader ? headerIdx + 1 : 0;
  const records: AttendanceRecord[] = [];
  const warnings: string[] = [];

  for (let i = startIdx; i < lines.length; i++) {
    const line = lines[i];
    if (isHeaderOrTitleLine(line)) continue;

    const cells = line.split(delimiter).map((c) => c.trim());
    if (cells.every((c) => c === '')) continue;

    // If delimiter is tab and first cell isn't index when no header was found, adjust
    const offset =
      !hasExplicitHeader && cells.length === 8 ? -1 : 0;

    const getCell = (key: ColKey): string => {
      const idx = colMap[key];
      if (idx === undefined) return '';
      const actual = idx + offset;
      return actual >= 0 && actual < cells.length ? cells[actual] : '';
    };

    const code = getCell('subjectCode');
    const name = getCell('subjectName');
    if (!code && !name) continue;

    const record = normalizeAndValidateRecord({
      subjectCode: code,
      subjectName: name,
      subjectType: getCell('subjectType') || 'Lecture',
      present: getCell('present') === '' ? null : Number(getCell('present')),
      od: getCell('od') === '' ? null : Number(getCell('od')),
      makeup: getCell('makeup') === '' ? null : Number(getCell('makeup')),
      absent: getCell('absent') === '' ? null : Number(getCell('absent')),
      percentage:
        getCell('percentage') === ''
          ? null
          : Number(getCell('percentage').replace(/%/g, '')),
    });

    if (record.flaggedCells && record.flaggedCells.length > 0) {
      warnings.push(
        `Row "${record.subjectName || record.subjectCode}" flagged: ${record.flagReason}`,
      );
    }

    records.push(record);
  }

  return records.length > 0 ? { records, warnings } : null;
}

const TYPE_BEFORE_NUMBERS =
  /\b(Lecture|Lab|Practical|Tutorial|Theory)\b(?=\s+(?:\d|N\/A|-|%))/i;

function parseSpaceSeparatedLines(lines: string[]): {
  records: AttendanceRecord[];
  warnings: string[];
} {
  const records: AttendanceRecord[] = [];
  const warnings: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+/g, ' ').trim();
    if (isHeaderOrTitleLine(line)) continue;

    const globalRegex = new RegExp(TYPE_BEFORE_NUMBERS.source, 'gi');
    const matches = Array.from(line.matchAll(globalRegex));
    const typeMatch = matches.length > 0 ? matches[matches.length - 1] : null;
    if (!typeMatch || typeMatch.index === undefined) continue;

    const beforeType = line.slice(0, typeMatch.index).trim();
    const subjectType = typeMatch[1];
    const afterType = line.slice(typeMatch.index + typeMatch[0].length).trim();

    const cleanedBefore = beforeType.replace(/^\d+\s*[|.)]?\s*/, '').trim();
    const tokens = cleanedBefore.split(/\s+/);
    if (tokens.length < 2) continue;

    const subjectCode = tokens[0];
    const subjectName = tokens.slice(1).join(' ');

    const numTokens = afterType
      .replace(/%/g, '')
      .split(/\s+/)
      .filter(Boolean);

    const nums = numTokens.map((t) => {
      const n = Number(t);
      return Number.isFinite(n) ? n : null;
    });

    const record = normalizeAndValidateRecord({
      subjectCode,
      subjectName,
      subjectType,
      present: nums[0] ?? null,
      od: nums[1] ?? null,
      makeup: nums[2] ?? null,
      absent: nums[3] ?? null,
      percentage: nums[4] ?? null,
    });

    if (record.flaggedCells && record.flaggedCells.length > 0) {
      warnings.push(
        `Row "${record.subjectName || record.subjectCode}" flagged: ${record.flagReason}`,
      );
    }

    records.push(record);
  }

  return { records, warnings };
}

export function extractFromPastedText(rawText: string): {
  records: AttendanceRecord[];
  warnings: string[];
  extractionMethod: string;
} {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('Please paste your ERP attendance report text before extracting.');
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  // 1. Prefer tab-separated (copied HTML tables / Excel)
  if (lines.some((l) => l.includes('\t'))) {
    const tsv = parseTabOrPipeLines(lines, '\t');
    if (tsv) {
      return {
        ...tsv,
        extractionMethod: 'ERP Text Parser (Tab-Separated)',
      };
    }
  }

  // 2. Pipe-separated (Markdown / formatted tables)
  if (lines.some((l) => l.includes('|'))) {
    const pipeLines = lines.filter((l) => !/^\|?[\s-:|]+\|?$/.test(l));
    const psv = parseTabOrPipeLines(pipeLines, '|');
    if (psv) {
      return {
        ...psv,
        extractionMethod: 'ERP Text Parser (Table-Formatted)',
      };
    }
  }

  // 3. Space-separated ERP text with header/type anchor
  const spaceParsed = parseSpaceSeparatedLines(lines);
  if (spaceParsed.records.length === 0) {
    throw new Error(
      'Could not parse attendance rows from the pasted text. Ensure it includes Subject Code, Subject Name, Subject Type (Lecture/Lab), and numeric counts.',
    );
  }

  return {
    ...spaceParsed,
    extractionMethod: 'ERP Text Parser (Space-Separated)',
  };
}
