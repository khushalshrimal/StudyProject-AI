import type {
  AttendanceDashboardData,
  AttendanceRecord,
  AttendanceStatus,
  OverallPolicy,
} from '../services/api';

export function getClientSubjectStatus(
  pct: number | null,
  minPct: number,
): AttendanceStatus {
  if (pct === null) return 'Warning';
  if (pct < minPct) return 'Critical';
  if (pct < minPct + 5) return 'Warning';
  return 'Safe';
}

function getCounts(r: AttendanceRecord, policy: OverallPolicy) {
  const p = r.present ?? 0;
  const o = r.od ?? 0;
  const m = r.makeup ?? 0;
  const a = r.absent ?? 0;
  if (policy === 'include_od') return { attended: p + o, total: p + o + a };
  if (policy === 'include_od_makeup')
    return { attended: p + o + m, total: p + o + m + a };
  return { attended: p, total: p + a };
}

function classesNeeded(attended: number, total: number, targetPct: number) {
  if (total <= 0) return null;
  if ((attended / total) * 100 >= targetPct) return 0;
  const t = targetPct / 100;
  if (t >= 1) return null;
  const n = Math.ceil((t * total - attended) / (1 - t) - 1e-9);
  return n > 0 ? n : 0;
}

function maxMissable(attended: number, total: number, minPct: number) {
  if (total <= 0 || minPct <= 0) return null;
  const t = minPct / 100;
  if ((attended / total) * 100 < minPct) return 0;
  const m = Math.floor(attended / t - total + 1e-9);
  return m >= 0 ? m : 0;
}

export function buildClientAttendanceDashboard(
  records: AttendanceRecord[],
  policy: OverallPolicy,
  minPercentage: number,
): {
  summary: AttendanceDashboardData['summary'];
  insights: AttendanceDashboardData['insights'];
  alerts: AttendanceDashboardData['alerts'];
  enrichedRecords: AttendanceRecord[];
} {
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
    const c = getCounts(r, policy);
    attendedSum += c.attended;
    classesSum += c.total;
  }

  const overallPercentage =
    classesSum > 0 ? Math.round((attendedSum / classesSum) * 10000) / 100 : 0;

  const policyMeta: Record<OverallPolicy, { label: string; exp: string }> = {
    present_only: {
      label: 'Present Only: Present / (Present + Absent)',
      exp: 'Calculated across total class counts excluding OD and Makeup.',
    },
    include_od: {
      label: 'Include OD: (Present + OD) / (Present + OD + Absent)',
      exp: 'Calculated across total class counts treating OD as attended.',
    },
    include_od_makeup: {
      label:
        'Include OD & Makeup: (Present + OD + Makeup) / (Present + OD + Makeup + Absent)',
      exp: 'Calculated across total class counts treating OD and Makeup as attended.',
    },
  };

  const summary: AttendanceDashboardData['summary'] = {
    overallPercentage,
    totalSubjects: records.length,
    totalPresent,
    totalOD,
    totalMakeup,
    totalAbsent,
    totalClasses: classesSum,
    policyLabel: policyMeta[policy].label,
    policyExplanation: policyMeta[policy].exp,
  };

  const insights = records.map((r) => {
    const { attended, total } = getCounts(r, policy);
    const pct =
      r.percentage ??
      (total > 0 ? Math.round((attended / total) * 10000) / 100 : 0);
    const status = getClientSubjectStatus(pct, minPercentage);
    const c75 = classesNeeded(attended, total, 75);
    const c80 = classesNeeded(attended, total, 80);
    const c85 = classesNeeded(attended, total, 85);
    const maxAbs = maxMissable(attended, total, minPercentage);

    let message = '';
    if (status === 'Critical') {
      const needed = classesNeeded(attended, total, minPercentage);
      message =
        needed && needed > 0
          ? `Below ${minPercentage}%. Attend the next ${needed} consecutive class${needed === 1 ? '' : 'es'} to reach ${minPercentage}%.`
          : `Below ${minPercentage}%. Attend upcoming classes consistently.`;
    } else if (status === 'Warning') {
      const nextGoal = pct < 80 ? 80 : 85;
      const needed = classesNeeded(attended, total, nextGoal);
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
      classesFor75: c75,
      classesFor80: c80,
      classesFor85: c85,
      maxAdditionalAbsences: maxAbs,
      message,
    };
  });

  const alerts: AttendanceDashboardData['alerts'] = [];
  if (overallPercentage < minPercentage) {
    alerts.push({
      severity: 'critical',
      title: `Overall attendance below ${minPercentage}%`,
      message: `Your overall attendance is ${overallPercentage.toFixed(2)}% based on your latest local report.`,
    });
  }
  for (const c of insights.filter((i) => i.status === 'Critical')) {
    alerts.push({
      severity: 'critical',
      title: `${c.subjectName} (${c.percentage.toFixed(2)}%)`,
      message: c.message,
    });
  }
  for (const w of insights.filter((i) => i.status === 'Warning')) {
    alerts.push({
      severity: 'warning',
      title: `${w.subjectName} approaching minimum (${w.percentage.toFixed(2)}%)`,
      message: w.message,
    });
  }

  const enrichedRecords = records.map((r) => ({
    ...r,
    status: getClientSubjectStatus(r.percentage, minPercentage),
  }));

  return { summary, insights, alerts, enrichedRecords };
}
