import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  api,
  type AttendanceExtractionResult,
  type AttendanceRecord,
} from '../../services/api';

interface EditablePreviewProps {
  extraction: AttendanceExtractionResult;
  onCancel: () => void;
  onSaved: () => void;
}

export const EditablePreview: React.FC<EditablePreviewProps> = ({
  extraction,
  onCancel,
  onSaved,
}) => {
  const [rows, setRows] = useState<AttendanceRecord[]>(extraction.records);
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const updateCell = <K extends keyof AttendanceRecord>(
    idx: number,
    key: K,
    value: AttendanceRecord[K],
  ) => {
    setRows((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const nextFlagged = (row.flaggedCells || []).filter((f) => f !== key);
        return {
          ...row,
          [key]: value,
          flaggedCells: nextFlagged.length > 0 ? nextFlagged : undefined,
        };
      }),
    );
  };

  const handleNumberChange = (
    idx: number,
    key: 'present' | 'od' | 'makeup' | 'absent' | 'percentage',
    raw: string,
  ) => {
    if (raw.trim() === '') {
      updateCell(idx, key, null);
      return;
    }
    const num = Number(raw);
    if (Number.isFinite(num)) {
      updateCell(idx, key, num);
    }
  };

  const handleAddRow = () => {
    setRows((prev) => [
      ...prev,
      {
        subjectCode: '',
        subjectName: '',
        subjectType: 'Lecture',
        present: 0,
        od: 0,
        makeup: 0,
        absent: 0,
        percentage: 100,
      },
    ]);
  };

  const handleDeleteRow = (idx: number) => {
    setRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleConfirmSave = async () => {
    setErrorMsg(null);
    setSaving(true);
    try {
      await api.confirmAttendance({
        records: rows,
        sourceType: extraction.sourceType,
        fileName: extraction.fileName,
        allowDuplicate,
      });
      onSaved();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to save attendance.',
      );
    } finally {
      setSaving(false);
    }
  };

  const cellClass = (row: AttendanceRecord, field: string) =>
    `h-9 w-full rounded-lg border px-2 text-[12.5px] focus:outline-none ${
      row.flaggedCells?.includes(field)
        ? 'border-[#d97706] bg-[#fef3db] text-[#9a5508] dark:border-[#fbbf24] dark:bg-[#2a2112] dark:text-[#fcd34d]'
        : 'border-black/10 bg-[#fafbf8] text-[#141714] focus:border-[#7ea632] dark:border-white/10 dark:bg-[#101411] dark:text-[#f2f5f0]'
    }`;

  return (
    <div className="space-y-4 rounded-2xl border border-[#8eb839]/35 bg-white p-5 shadow-md dark:border-[#a9d155]/25 dark:bg-[#151916] sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#edf4de] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#476418] dark:bg-[#232f1b] dark:text-[#bae068]">
              Source: {extraction.sourceType}
            </span>
            <span className="text-[12px] text-[#6e776c] dark:text-[#869084]">
              {extraction.extractionMethod} · {rows.length} subject
              {rows.length === 1 ? '' : 's'} extracted
            </span>
          </div>
          <h2 className="font-display mt-1.5 text-lg font-bold text-[#141714] dark:text-[#f2f5f0]">
            Verify &amp; Edit Extracted Attendance
          </h2>
          <p className="text-[12.5px] text-[#5c655b] dark:text-[#98a296]">
            Review all extracted rows below. Highlighted cells need your verification before saving.
          </p>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg p-1.5 text-[#6e776c] hover:bg-black/5 dark:hover:bg-white/10"
          aria-label="Close preview"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Warnings */}
      {(extraction.warnings.length > 0 || extraction.isDuplicate) && (
        <div className="space-y-2">
          {extraction.isDuplicate && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#d97706]/35 bg-[#fef3db] px-4 py-2.5 text-[12.5px] text-[#9a5508] dark:border-[#fbbf24]/25 dark:bg-[#2a2112] dark:text-[#fcd34d]">
              <span className="flex items-center gap-2 font-medium">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                This report matches your current active attendance report.
              </span>
              <label className="flex items-center gap-1.5 font-semibold">
                <input
                  type="checkbox"
                  checked={allowDuplicate}
                  onChange={(e) => setAllowDuplicate(e.target.checked)}
                />
                Save as new snapshot anyway
              </label>
            </div>
          )}

          {extraction.warnings.length > 0 && (
            <div className="rounded-xl border border-[#d97706]/30 bg-[#fff9eb] px-4 py-2.5 text-[12px] text-[#9a5508] dark:border-[#fbbf24]/20 dark:bg-[#241d12] dark:text-[#fcd34d]">
              <div className="font-semibold">Flagged cells detected:</div>
              <ul className="mt-1 list-disc pl-4">
                {extraction.warnings.slice(0, 5).map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Editable Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] border-collapse text-left">
          <thead>
            <tr className="border-b border-black/8 text-[11.5px] font-semibold uppercase tracking-wide text-[#6e776c] dark:border-white/[0.07] dark:text-[#869084]">
              <th className="py-2 pr-2">Subject Code</th>
              <th className="py-2 px-2">Subject</th>
              <th className="py-2 px-2">Type</th>
              <th className="py-2 px-2 w-20">Present</th>
              <th className="py-2 px-2 w-18">OD</th>
              <th className="py-2 px-2 w-20">Makeup</th>
              <th className="py-2 px-2 w-20">Absent</th>
              <th className="py-2 px-2 w-24">Percentage</th>
              <th className="py-2 pl-2 w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/6 dark:divide-white/[0.05]">
            {rows.map((row, idx) => (
              <tr key={idx}>
                <td className="py-2 pr-2">
                  <input
                    type="text"
                    value={row.subjectCode}
                    onChange={(e) => updateCell(idx, 'subjectCode', e.target.value)}
                    className={cellClass(row, 'subjectCode')}
                  />
                </td>
                <td className="py-2 px-2">
                  <input
                    type="text"
                    value={row.subjectName}
                    onChange={(e) => updateCell(idx, 'subjectName', e.target.value)}
                    className={cellClass(row, 'subjectName')}
                  />
                </td>
                <td className="py-2 px-2">
                  <input
                    type="text"
                    value={row.subjectType}
                    onChange={(e) => updateCell(idx, 'subjectType', e.target.value)}
                    className={cellClass(row, 'subjectType')}
                  />
                </td>
                <td className="py-2 px-2">
                  <input
                    type="number"
                    min={0}
                    value={row.present ?? ''}
                    onChange={(e) => handleNumberChange(idx, 'present', e.target.value)}
                    className={cellClass(row, 'present')}
                  />
                </td>
                <td className="py-2 px-2">
                  <input
                    type="number"
                    min={0}
                    value={row.od ?? ''}
                    onChange={(e) => handleNumberChange(idx, 'od', e.target.value)}
                    className={cellClass(row, 'od')}
                  />
                </td>
                <td className="py-2 px-2">
                  <input
                    type="number"
                    min={0}
                    value={row.makeup ?? ''}
                    onChange={(e) => handleNumberChange(idx, 'makeup', e.target.value)}
                    className={cellClass(row, 'makeup')}
                  />
                </td>
                <td className="py-2 px-2">
                  <input
                    type="number"
                    min={0}
                    value={row.absent ?? ''}
                    onChange={(e) => handleNumberChange(idx, 'absent', e.target.value)}
                    className={cellClass(row, 'absent')}
                  />
                </td>
                <td className="py-2 px-2">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    value={row.percentage ?? ''}
                    onChange={(e) => handleNumberChange(idx, 'percentage', e.target.value)}
                    className={cellClass(row, 'percentage')}
                  />
                </td>
                <td className="py-2 pl-2 text-right">
                  <button
                    type="button"
                    onClick={() => handleDeleteRow(idx)}
                    title="Delete row"
                    className="rounded-lg p-1.5 text-[#b91c1c] hover:bg-[#fee8e7] dark:text-[#fca5a5] dark:hover:bg-[#2a1515]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-[#dc2626]/30 bg-[#fee8e7] px-4 py-3 text-[13px] font-medium text-[#a32222] dark:border-[#f87171]/25 dark:bg-[#2a1515] dark:text-[#fca5a5]">
          {errorMsg}
        </div>
      )}

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/6 pt-4 dark:border-white/[0.06]">
        <button
          type="button"
          onClick={handleAddRow}
          className="inline-flex items-center gap-1.5 rounded-xl border border-black/10 bg-[#fafbf8] px-3.5 py-2 text-[13px] font-semibold text-[#141714] hover:bg-[#eff2ea] dark:border-white/10 dark:bg-[#1a1f1b] dark:text-[#f2f5f0]"
        >
          <Plus className="h-4 w-4" />
          <span>Add Subject</span>
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-black/10 px-4 py-2 text-[13px] font-semibold text-[#5c655b] hover:bg-black/5 dark:border-white/10 dark:text-[#98a296]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving || rows.length === 0}
            onClick={handleConfirmSave}
            className="inline-flex items-center gap-2 rounded-xl bg-[#8eb839] px-5 py-2.5 text-[13.5px] font-semibold text-[#0f1608] shadow-xs hover:bg-[#9ec947] disabled:opacity-50 dark:bg-[#b5d95b]"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            <span>Confirm &amp; Save Attendance</span>
          </button>
        </div>
      </div>
    </div>
  );
};
