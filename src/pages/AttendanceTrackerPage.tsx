import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Eye,
  History,
  Info,
  Loader2,
  RotateCcw,
  Settings2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { AttendanceImportSection } from '../components/attendance/AttendanceImportSection';
import { EditablePreview } from '../components/attendance/EditablePreview';
import {
  api,
  type AttendanceDashboardData,
  type AttendanceExtractionResult,
  type AttendanceStatus,
  type OverallPolicy,
} from '../services/api';

interface AttendanceTrackerPageProps {
  onAttendanceChanged: () => void;
}

const STATUS_BADGE: Record<AttendanceStatus, string> = {
  Safe: 'border-[#2c7a4b]/25 bg-[#e7f6ed] text-[#1f633a] dark:border-[#4ade80]/20 dark:bg-[#14291d] dark:text-[#6ee7a0]',
  Warning:
    'border-[#d97706]/30 bg-[#fef3db] text-[#9a5508] dark:border-[#fbbf24]/25 dark:bg-[#2a2112] dark:text-[#fcd34d]',
  Critical:
    'border-[#dc2626]/30 bg-[#fee8e7] text-[#a32222] dark:border-[#f87171]/25 dark:bg-[#2a1515] dark:text-[#fca5a5]',
};

export const AttendanceTrackerPage: React.FC<AttendanceTrackerPageProps> = ({
  onAttendanceChanged,
}) => {
  const [data, setData] = useState<AttendanceDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showImport, setShowImport] = useState(false);
  const [pendingExtraction, setPendingExtraction] =
    useState<AttendanceExtractionResult | null>(null);
  const [showPolicyPanel, setShowPolicyPanel] = useState(false);

  const [minPctInput, setMinPctInput] = useState(75);
  const [policyInput, setPolicyInput] = useState<OverallPolicy>('present_only');
  const [savingPolicy, setSavingPolicy] = useState(false);

  const [viewingHistoryId, setViewingHistoryId] = useState<string | null>(null);

  const loadAttendance = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAttendance();
      setData(res);
      setMinPctInput(res.settings.minPercentage);
      setPolicyInput(res.settings.overallPolicy);
    } catch {
      // handled cleanly
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPolicy(true);
    try {
      await api.updateAttendanceSettings({
        minPercentage: minPctInput,
        overallPolicy: policyInput,
      });
      await loadAttendance();
      setShowPolicyPanel(false);
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleActivateSnapshot = async (id: string) => {
    await api.activateAttendanceSnapshot(id);
    await loadAttendance();
    onAttendanceChanged();
  };

  const handleDeleteSnapshot = async (id: string) => {
    await api.deleteAttendanceSnapshot(id);
    if (viewingHistoryId === id) setViewingHistoryId(null);
    await loadAttendance();
    onAttendanceChanged();
  };

  if (loading) {
    return (
      <div className="flex min-h-[55vh] items-center justify-center rounded-2xl border border-black/8 bg-white p-8 dark:border-white/[0.07] dark:bg-[#151916]">
        <Loader2 className="h-6 w-6 animate-spin text-[#7ea632]" />
      </div>
    );
  }

  const hasReport = Boolean(data?.activeReport && data.summary);
  const viewedSnapshot = data?.history.find((h) => h.id === viewingHistoryId);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-black/8 bg-white p-5 shadow-xs dark:border-white/[0.07] dark:bg-[#151916]">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#06b6d4]/15 text-[#0e7490] dark:bg-[#22d3ee]/15 dark:text-[#67e8f9]">
            <CalendarCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-[#141714] dark:text-[#f2f5f0]">
              Attendance Tracker
            </h1>
            <p className="text-[13px] text-[#5c655b] dark:text-[#98a296]">
              Import your college ERP attendance via Excel/CSV or Screenshot OCR, verify, and track smart insights.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowPolicyPanel((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-black/10 bg-[#fafbf8] px-3.5 py-2 text-[12.5px] font-semibold text-[#141714] hover:bg-[#eff2ea] dark:border-white/10 dark:bg-[#1a1f1b] dark:text-[#f2f5f0]"
          >
            <Settings2 className="h-4 w-4 text-[#7ea632]" />
            <span>Target: {data?.settings.minPercentage ?? 75}%</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowImport((s) => !s);
              setPendingExtraction(null);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#8eb839] px-4 py-2 text-[13px] font-semibold text-[#0f1608] hover:bg-[#9ec947] dark:bg-[#b5d95b]"
          >
            <Upload className="h-4 w-4" />
            <span>{showImport ? 'Hide Import' : 'Import ERP Report'}</span>
          </button>
        </div>
      </div>

      {/* Policy Settings Panel */}
      {showPolicyPanel && (
        <form
          onSubmit={handleSavePolicy}
          className="rounded-2xl border border-[#8eb839]/30 bg-white p-5 shadow-xs dark:border-[#a9d155]/20 dark:bg-[#151916]"
        >
          <h2 className="font-display text-[15.5px] font-bold text-[#141714] dark:text-[#f2f5f0]">
            Attendance Calculation &amp; Target Policy
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-[12.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
                Minimum Required Attendance (%)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={minPctInput}
                onChange={(e) => setMinPctInput(Number(e.target.value))}
                className="mt-1.5 h-10 w-full rounded-xl border border-black/10 bg-[#fafbf8] px-3 text-[13.5px] dark:border-white/10 dark:bg-[#101411] dark:text-[#f2f5f0]"
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
                Overall Calculation Policy
              </label>
              <select
                value={policyInput}
                onChange={(e) => setPolicyInput(e.target.value as OverallPolicy)}
                className="mt-1.5 h-10 w-full rounded-xl border border-black/10 bg-[#fafbf8] px-3 text-[13.5px] dark:border-white/10 dark:bg-[#101411] dark:text-[#f2f5f0]"
              >
                <option value="present_only">
                  Present Only: Present / (Present + Absent)
                </option>
                <option value="include_od">
                  Include OD: (Present + OD) / (Present + OD + Absent)
                </option>
                <option value="include_od_makeup">
                  Include OD &amp; Makeup: (Present + OD + Makeup) / Total
                </option>
              </select>
            </div>
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowPolicyPanel(false)}
              className="rounded-xl border border-black/10 px-4 py-2 text-[12.5px] font-semibold text-[#5c655b] dark:border-white/10 dark:text-[#98a296]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingPolicy}
              className="rounded-xl bg-[#8eb839] px-4 py-2 text-[12.5px] font-semibold text-[#0f1608] hover:bg-[#9ec947] dark:bg-[#b5d95b]"
            >
              {savingPolicy ? 'Saving...' : 'Save Policy'}
            </button>
          </div>
        </form>
      )}

      {/* Import Options (shown when toggled or when no report exists yet) */}
      {(showImport || !hasReport) && !pendingExtraction && (
        <AttendanceImportSection
          onExtracted={(res) => {
            setPendingExtraction(res);
          }}
        />
      )}

      {/* Editable Preview Before Saving */}
      {pendingExtraction && (
        <EditablePreview
          extraction={pendingExtraction}
          onCancel={() => setPendingExtraction(null)}
          onSaved={async () => {
            setPendingExtraction(null);
            setShowImport(false);
            await loadAttendance();
            onAttendanceChanged();
          }}
        />
      )}

      {/* Attendance Dashboard (only when a confirmed report exists) */}
      {hasReport && data?.summary && data.activeReport && (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-black/8 bg-white p-5 shadow-xs dark:border-white/[0.07] dark:bg-[#151916]">
              <div className="text-[12px] font-medium text-[#667065] dark:text-[#8f998d]">
                Overall Attendance
              </div>
              <div className="font-display mt-1 text-3xl font-bold text-[#141714] dark:text-[#f2f5f0]">
                {data.summary.overallPercentage.toFixed(2)}%
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
                <div
                  className="h-full rounded-full bg-[#8eb839] dark:bg-[#b5d95b]"
                  style={{ width: `${Math.min(100, data.summary.overallPercentage)}%` }}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-black/8 bg-white p-5 shadow-xs dark:border-white/[0.07] dark:bg-[#151916]">
              <div className="text-[12px] font-medium text-[#667065] dark:text-[#8f998d]">
                Total Subjects
              </div>
              <div className="font-display mt-1 text-3xl font-bold text-[#141714] dark:text-[#f2f5f0]">
                {data.summary.totalSubjects}
              </div>
              <div className="mt-2 flex items-center gap-1 text-[11.5px] text-[#6e776c] dark:text-[#869084]">
                <BookOpen className="h-3.5 w-3.5" />
                <span>Source: {data.activeReport.sourceType.toUpperCase()}</span>
              </div>
            </div>

            <div className="rounded-2xl border border-black/8 bg-white p-5 shadow-xs dark:border-white/[0.07] dark:bg-[#151916]">
              <div className="text-[12px] font-medium text-[#667065] dark:text-[#8f998d]">
                Total Present
              </div>
              <div className="font-display mt-1 text-3xl font-bold text-[#1f633a] dark:text-[#6ee7a0]">
                {data.summary.totalPresent}
              </div>
              <div className="mt-2 text-[11.5px] text-[#6e776c] dark:text-[#869084]">
                OD: {data.summary.totalOD} · Makeup: {data.summary.totalMakeup}
              </div>
            </div>

            <div className="rounded-2xl border border-black/8 bg-white p-5 shadow-xs dark:border-white/[0.07] dark:bg-[#151916]">
              <div className="text-[12px] font-medium text-[#667065] dark:text-[#8f998d]">
                Total Absent
              </div>
              <div className="font-display mt-1 text-3xl font-bold text-[#a32222] dark:text-[#fca5a5]">
                {data.summary.totalAbsent}
              </div>
              <div className="mt-2 text-[11.5px] text-[#6e776c] dark:text-[#869084]">
                Counted classes: {data.summary.totalClasses}
              </div>
            </div>
          </div>

          {/* Policy Explanation */}
          <div className="flex items-start gap-2.5 rounded-xl border border-[#8eb839]/25 bg-[#f4f8ec] px-4 py-3 text-[12.5px] text-[#3f5519] dark:border-[#a9d155]/20 dark:bg-[#182115] dark:text-[#c7d9b8]">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <strong>{data.summary.policyLabel}:</strong>{' '}
              {data.summary.policyExplanation}
            </div>
          </div>

          {/* Alerts & Notifications */}
          {data.alerts.length > 0 && (
            <div className="space-y-2.5 rounded-2xl border border-black/8 bg-white p-5 shadow-xs dark:border-white/[0.07] dark:bg-[#151916]">
              <div className="flex items-center justify-between">
                <h2 className="font-display flex items-center gap-2 text-[15.5px] font-bold text-[#141714] dark:text-[#f2f5f0]">
                  <Bell className="h-4 w-4 text-[#d97706]" />
                  <span>Attendance Alerts</span>
                </h2>
                <span className="text-[11px] text-[#7c857b]">
                  Based on latest imported report ({new Date(data.activeReport.createdAt).toLocaleDateString()})
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {data.alerts.map((al, i) => (
                  <div
                    key={i}
                    className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-[12.5px] ${
                      al.severity === 'critical'
                        ? 'border-[#dc2626]/25 bg-[#fee8e7] text-[#a32222] dark:border-[#f87171]/25 dark:bg-[#2a1515] dark:text-[#fca5a5]'
                        : 'border-[#d97706]/25 bg-[#fef3db] text-[#9a5508] dark:border-[#fbbf24]/25 dark:bg-[#2a2112] dark:text-[#fcd34d]'
                    }`}
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <div className="font-semibold">{al.title}</div>
                      <div className="mt-0.5 opacity-90">{al.message}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Subject-wise Attendance Table */}
          <div className="rounded-2xl border border-black/8 bg-white p-5 shadow-xs dark:border-white/[0.07] dark:bg-[#151916]">
            <h2 className="font-display mb-4 text-[16px] font-bold text-[#141714] dark:text-[#f2f5f0]">
              Subject-Wise Attendance
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-black/8 text-[11.5px] font-semibold uppercase tracking-wide text-[#6e776c] dark:border-white/[0.07] dark:text-[#869084]">
                    <th className="py-2.5 pr-3">Code</th>
                    <th className="py-2.5 px-3">Subject</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3 text-right">Present</th>
                    <th className="py-2.5 px-3 text-right">OD</th>
                    <th className="py-2.5 px-3 text-right">Makeup</th>
                    <th className="py-2.5 px-3 text-right">Absent</th>
                    <th className="py-2.5 px-3 text-right">Percentage</th>
                    <th className="py-2.5 pl-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/6 dark:divide-white/[0.05]">
                  {data.activeReport.records.map((r, idx) => {
                    const st = r.status || 'Safe';
                    return (
                      <tr
                        key={`${r.subjectCode}-${idx}`}
                        className="hover:bg-black/[0.015] dark:hover:bg-white/[0.02]"
                      >
                        <td className="py-3 pr-3 font-mono text-[12px] font-semibold text-[#5f841d] dark:text-[#a9d155]">
                          {r.subjectCode}
                        </td>
                        <td className="py-3 px-3 font-medium text-[#141714] dark:text-[#f2f5f0]">
                          {r.subjectName}
                        </td>
                        <td className="py-3 px-3 text-[#6e776c] dark:text-[#98a296]">
                          {r.subjectType}
                        </td>
                        <td className="py-3 px-3 text-right font-medium">{r.present}</td>
                        <td className="py-3 px-3 text-right text-[#6e776c] dark:text-[#98a296]">
                          {r.od}
                        </td>
                        <td className="py-3 px-3 text-right text-[#6e776c] dark:text-[#98a296]">
                          {r.makeup}
                        </td>
                        <td className="py-3 px-3 text-right font-medium">{r.absent}</td>
                        <td className="py-3 px-3 text-right font-semibold">
                          {r.percentage !== null ? `${r.percentage.toFixed(2)}%` : '—'}
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[st]}`}
                          >
                            {st === 'Safe' && <CheckCircle2 className="h-3 w-3" />}
                            {st === 'Warning' && <Clock className="h-3 w-3" />}
                            {st === 'Critical' && <AlertTriangle className="h-3 w-3" />}
                            {st}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Smart Attendance Insights */}
          <div className="rounded-2xl border border-black/8 bg-white p-5 shadow-xs dark:border-white/[0.07] dark:bg-[#151916]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display flex items-center gap-2 text-[16px] font-bold text-[#141714] dark:text-[#f2f5f0]">
                <Sparkles className="h-4.5 w-4.5 text-[#8eb839]" />
                <span>Smart Attendance Insights</span>
              </h2>
              <span className="text-[11.5px] text-[#7c857b]">
                Estimates assume upcoming classes follow your selected attendance policy
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {data.insights.map((ins, i) => (
                <div
                  key={`${ins.subjectCode}-${i}`}
                  className="rounded-xl border border-black/6 bg-[#fafbf8] p-3.5 dark:border-white/[0.05] dark:bg-[#1a1f1b]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
                      {ins.subjectName}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${STATUS_BADGE[ins.status]}`}
                    >
                      {ins.percentage.toFixed(2)}%
                    </span>
                  </div>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#5c655b] dark:text-[#98a296]">
                    {ins.message}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-[#6e776c] dark:text-[#869084]">
                    {ins.classesFor75 !== null && ins.classesFor75 > 0 && (
                      <span>75%: +{ins.classesFor75} cls</span>
                    )}
                    {ins.classesFor80 !== null && ins.classesFor80 > 0 && (
                      <span>80%: +{ins.classesFor80} cls</span>
                    )}
                    {ins.classesFor85 !== null && ins.classesFor85 > 0 && (
                      <span>85%: +{ins.classesFor85} cls</span>
                    )}
                    {ins.maxAdditionalAbsences !== null && (
                      <span>Buffer: {ins.maxAdditionalAbsences} missable</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Import History */}
      {data && data.history.length > 0 && (
        <div className="rounded-2xl border border-black/8 bg-white p-5 shadow-xs dark:border-white/[0.07] dark:bg-[#151916]">
          <h2 className="font-display mb-4 flex items-center gap-2 text-[16px] font-bold text-[#141714] dark:text-[#f2f5f0]">
            <History className="h-4.5 w-4.5 text-[#7ea632]" />
            <span>Import History</span>
          </h2>

          <div className="space-y-2.5">
            {data.history.map((snap) => (
              <div
                key={snap.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/6 bg-[#fafbf8] p-3.5 dark:border-white/[0.05] dark:bg-[#1a1f1b]"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-black/6 px-2 py-0.5 text-[10.5px] font-semibold uppercase dark:bg-white/10">
                      {snap.sourceType}
                    </span>
                    <span className="text-[13.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
                      {snap.fileName || 'Attendance Snapshot'}
                    </span>
                    {snap.isActive && (
                      <span className="rounded-full bg-[#edf4de] px-2 py-0.5 text-[10.5px] font-semibold text-[#476418] dark:bg-[#232f1b] dark:text-[#bae068]">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-[11.5px] text-[#6e776c] dark:text-[#869084]">
                    {new Date(snap.createdAt).toLocaleString()} · {snap.subjectCount} subjects ·{' '}
                    {snap.overallPercentage.toFixed(2)}%
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setViewingHistoryId(
                        viewingHistoryId === snap.id ? null : snap.id,
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-black/10 px-2.5 py-1.5 text-[12px] font-semibold hover:bg-black/5 dark:border-white/10 dark:hover:bg-white/10"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{viewingHistoryId === snap.id ? 'Hide' : 'View'}</span>
                  </button>

                  {!snap.isActive && (
                    <button
                      type="button"
                      onClick={() => handleActivateSnapshot(snap.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#8eb839] px-2.5 py-1.5 text-[12px] font-semibold text-[#0f1608] hover:bg-[#9ec947] dark:bg-[#b5d95b]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Set Active</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDeleteSnapshot(snap.id)}
                    className="rounded-lg p-1.5 text-[#b91c1c] hover:bg-[#fee8e7] dark:text-[#fca5a5] dark:hover:bg-[#2a1515]"
                    title="Delete snapshot"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {viewedSnapshot && (
            <div className="mt-4 overflow-x-auto rounded-xl border border-black/8 bg-white p-4 dark:border-white/[0.06] dark:bg-[#121613]">
              <div className="mb-2 text-[13px] font-semibold">
                Snapshot Preview ({new Date(viewedSnapshot.createdAt).toLocaleString()})
              </div>
              <table className="w-full min-w-[600px] border-collapse text-left text-[12px]">
                <thead>
                  <tr className="border-b border-black/8 text-[#6e776c] dark:border-white/[0.07]">
                    <th className="py-1.5">Code</th>
                    <th className="py-1.5">Subject</th>
                    <th className="py-1.5">Type</th>
                    <th className="py-1.5 text-right">P</th>
                    <th className="py-1.5 text-right">OD</th>
                    <th className="py-1.5 text-right">Makeup</th>
                    <th className="py-1.5 text-right">A</th>
                    <th className="py-1.5 text-right">%</th>
                  </tr>
                </thead>
                <tbody>
                  {viewedSnapshot.records.map((r, i) => (
                    <tr key={i} className="border-b border-black/5 dark:border-white/[0.04]">
                      <td className="py-1.5 font-mono">{r.subjectCode}</td>
                      <td className="py-1.5">{r.subjectName}</td>
                      <td className="py-1.5">{r.subjectType}</td>
                      <td className="py-1.5 text-right">{r.present}</td>
                      <td className="py-1.5 text-right">{r.od}</td>
                      <td className="py-1.5 text-right">{r.makeup}</td>
                      <td className="py-1.5 text-right">{r.absent}</td>
                      <td className="py-1.5 text-right font-semibold">
                        {r.percentage !== null ? `${r.percentage.toFixed(2)}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
