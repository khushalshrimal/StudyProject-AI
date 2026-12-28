import crypto from 'node:crypto';
import type {
  AttendanceRecord,
  AttendanceStatus,
  AttendanceSummary,
  OverallPolicy,
  SubjectInsight,
} from './types.ts';

function toNumberOrNull(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  const cleaned = String(val).replace(/%/g, '').trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function normalizeSubjectType(raw: unknown): string {
  const s = String(raw || '').trim();
  if (!s) return 'Lecture';
  const lower = s.toLowerCase();
  if (lower === 'lecture' || lower === 'lec' || lower === 'theory') {
    return 'Lecture';
  }
  if (lower === 'lab' || lower === 'practical' || lower === 'prac') {
    return 'Lab';
  }
  if (lower === 'tutorial' || lower === 'tut') {
    return 'Tutorial';
  }
  return s;
}

export function normalizeAndValidateRecord(
  raw: Partial<AttendanceRecord>,
): AttendanceRecord {
  const subjectCode = String(raw.subjectCode ?? '').trim();
  const subjectName = String(raw.subjectName ?? '').trim();
  const subjectType = normalizeSubjectType(raw.subjectType);

  const present = toNumberOrNull(raw.present);
  const od = toNumberOrNull(raw.od);
  const makeup = toNumberOrNull(raw.makeup);
  const absent = toNumberOrNull(raw.absent);
  const percentage = toNumberOrNull(raw.percentage);

  const flaggedCells: string[] = Array.isArray(raw.flaggedCells)
    ? [...raw.flaggedCells]
    : [];
  const reasons: string[] = [];

  if (!subjectCode) {
    flaggedCells.push('subjectCode');
    reasons.push('Missing subject code');
  }
  if (!subjectName) {
    flaggedCells.push('subjectName');
    reasons.push('Missing subject name');
  }
  if (present === null || present < 0) {
    flaggedCells.push('present');
    reasons.push('Missing or invalid Present count');
  }
  if (od === null || od < 0) {
    flaggedCells.push('od');
    reasons.push('Missing or invalid OD count');
  }
  if (makeup === null || makeup < 0) {
    flaggedCells.push('makeup');
    reasons.push('Missing or invalid Makeup count');
  }
  if (absent === null || absent < 0) {
    flaggedCells.push('absent');
    reasons.push('Missing or invalid Absent count');
  }
  if (percentage === null || percentage < 0 || percentage > 100) {
    flaggedCells.push('percentage');
    reasons.push('Missing or invalid Percentage');
  }

  // Consistency check: only flag when Present & Absent are valid and OD/Makeup are 0
  if (
    present !== null &&
    absent !== null &&
    od === 0 &&
    makeup === 0 &&
    percentage !== null &&
    present + absent > 0
  ) {
    const calc = (present / (present + absent)) * 100;
    if (Math.abs(calc - percentage) > 1.0) {
      flaggedCells.push('percentage');
      reasons.push(
        `ERP percentage (${percentage.toFixed(2)}%) differs from Present/(Present+Absent) (${calc.toFixed(2)}%)`,
      );
    }
  }

  return {
    subjectCode,
    subjectName,
    subjectType,
    present,
    od,
    makeup,
    absent,
    percentage:
      percentage !== null ? Math.round(percentage * 100) / 100 : null,
    flaggedCells: flaggedCells.length > 0 ? Array.from(new Set(flaggedCells)) : undefined,
    flagReason: reasons.length > 0 ? reasons.join('; ') : undefined,
  };
}

export function computeRecordsHash(records: AttendanceRecord[]): string {
  const canonical = records.map((r) => ({
    c: r.subjectCode,
    n: r.subjectName,
    t: r.subjectType,
    p: r.present,
    o: r.od,
    m: r.makeup,
    a: r.absent,
    pct: r.percentage,
  }));
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(canonical))
    .digest('hex');
}

export function getSubjectStatus(
  percentage: number | null,
  minPercentage: number,
): AttendanceStatus {
  if (percentage === null) return 'Warning';
  if (percentage < minPercentage) return 'Critical';
  if (percentage < minPercentage + 5) return 'Warning';
  return 'Safe';
}

function getPolicyCounts(
  r: AttendanceRecord,
  policy: OverallPolicy,
): { attended: number; total: number } {
  const p = r.present ?? 0;
  const o = r.od ?? 0;
  const m = r.makeup ?? 0;
  const a = r.absent ?? 0;

  if (policy === 'include_od') {
    return { attended: p + o, total: p + o + a };
  }
  if (policy === 'include_od_makeup') {
    return { attended: p + o + m, total: p + o + m + a };
  }
  return { attended: p, total: p + a };
}

export function computeOverallSummary(
  records: AttendanceRecord[],
  policy: OverallPolicy,
): AttendanceSummary {
  let totalPresent = 0;
  let totalOD = 0;
  let totalMakeup = 0;
  let totalAbsent = 0;
  let attendedSum = 0;
  let classesSum = 0;

  for (const r of records) {
    totalPresent += r.present ?? 0;
    totalOD += r.od ?? 0;
    totalMakeup += r.makeup ?? 0;
    totalAbsent += r.absent ?? 0;

    const counts = getPolicyCounts(r, policy);
    attendedSum += counts.attended;
    classesSum += counts.total;
  }

  const overallPercentage =
    classesSum > 0
      ? Math.round((attendedSum / classesSum) * 10000) / 100
      : 0;

  const policyMeta: Record<
    OverallPolicy,
    { label: string; explanation: string }
  > = {
    present_only: {
      label: 'Present Only: Present / (Present + Absent)',
      explanation:
        'Calculated across total class counts excluding OD and Makeup. If your college counts OD or Makeup as attended, switch the policy in Settings.',
    },
    include_od: {
      label: 'Include OD: (Present + OD) / (Present + OD + Absent)',
      explanation:
        'Calculated across total class counts treating On-Duty (OD) as attended.',
    },
    include_od_makeup: {
      label:
        'Include OD & Makeup: (Present + OD + Makeup) / (Present + OD + Makeup + Absent)',
      explanation:
        'Calculated across total class counts treating both OD and Makeup classes as attended.',
    },
  };

  return {
    overallPercentage,
    totalSubjects: records.length,
    totalPresent,
    totalOD,
    totalMakeup,
    totalAbsent,
    totalClasses: classesSum,
    policyLabel: policyMeta[policy].label,
    policyExplanation: policyMeta[policy].explanation,
  };
}

function classesNeededForTarget(
  attended: number,
  total: number,
  targetPct: number,
): number | null {
  if (total <= 0) return null;
  const current = (attended / total) * 100;
  if (current >= targetPct) return 0;
  const t = targetPct / 100;
  if (t >= 1) return null;
  const needed = Math.ceil((t * total - attended) / (1 - t) - 1e-9);
  return needed > 0 ? needed : 0;
}

function maxAbsencesAllowed(
  attended: number,
  total: number,
  minPct: number,
): number | null {
  if (total <= 0 || minPct <= 0) return null;
  const t = minPct / 100;
  const current = (attended / total) * 100;
  if (current < minPct) return 0;
  const maxAbs = Math.floor(attended / t - total + 1e-9);
  return maxAbs >= 0 ? maxAbs : 0;
}

export function generateSmartInsights(
  records: AttendanceRecord[],
  policy: OverallPolicy,
  minPercentage: number,
): SubjectInsight[] {
  return records.map((r) => {
    const { attended, total } = getPolicyCounts(r, policy);
    const pct = r.percentage ?? (total > 0 ? Math.round((attended / total) * 10000) / 100 : 0);
    const status = getSubjectStatus(pct, minPercentage);

    const classesFor75 = classesNeededForTarget(attended, total, 75);
    const classesFor80 = classesNeededForTarget(attended, total, 80);
    const classesFor85 = classesNeededForTarget(attended, total, 85);
    const maxAbs = maxAbsencesAllowed(attended, total, minPercentage);

    let message = '';
    if (status === 'Critical') {
      const needed = classesNeededForTarget(attended, total, minPercentage);
      message =
        needed && needed > 0
          ? `Below ${minPercentage}%. Attend the next ${needed} consecutive class${needed === 1 ? '' : 'es'} to reach ${minPercentage}%.`
          : `Below ${minPercentage}%. Attend upcoming classes consistently.`;
    } else if (status === 'Warning') {
      const nextGoal = pct < 80 ? 80 : 85;
      const needed = classesNeededForTarget(attended, total, nextGoal);
      message =
        needed && needed > 0
          ? `Your current attendance is ${pct.toFixed(2)}%. Attend the next ${needed} consecutive class${needed === 1 ? '' : 'es'} to reach ${nextGoal}%.`
          : `Approaching minimum (${minPercentage}%). Avoid missing upcoming classes.`;
    } else {
      message =
        maxAbs !== null && maxAbs > 0
          ? `Safe at ${pct.toFixed(2)}%. You can miss up to ${maxAbs} upcoming class${maxAbs === 1 ? '' : 'es'} while staying at ${minPercentage}%.`
          : `Safe at ${pct.toFixed(2)}%. Keep maintaining consistency.`;
    }

    return {
      subjectCode: r.subjectCode,
      subjectName: r.subjectName,
      percentage: pct,
      status,
      classesFor75,
      classesFor80,
      classesFor85,
      maxAdditionalAbsences: maxAbs,
      message,
    };
  });
}
