import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudUpload,
  Loader2,
  X,
} from 'lucide-react';
import { guestDb } from '../../lib/guestDb';
import { supabase } from '../../lib/supabase';

interface GuestSyncModalProps {
  open: boolean;
  userId: string;
  counts: {
    notes: number;
    bookmarks: number;
    attendanceReports: number;
    activity: number;
    total: number;
  };
  onClose: () => void;
  onSyncComplete: () => void;
}

export const GuestSyncModal: React.FC<GuestSyncModalProps> = ({
  open,
  userId,
  counts,
  onClose,
  onSyncComplete,
}) => {
  const [syncing, setSyncing] = useState(false);
  const [report, setReport] = useState<{
    succeeded: number;
    failed: number;
    errors: string[];
  } | null>(null);

  if (!open) return null;

  const handleSync = async () => {
    if (!supabase) return;
    setSyncing(true);
    setReport(null);

    let succeeded = 0;
    let failed = 0;
    const errors: string[] = [];

    try {
      // 1. Sync Notes & map local note_id -> cloud note_id
      const notes = await guestDb.listNotes();
      const noteIdMap = new Map<string, string>();

      for (const n of notes) {
        if (n.sync_status === 'synced' && n.cloud_id) {
          noteIdMap.set(n.id, n.cloud_id);
          continue;
        }
        const { data, error } = await supabase
          .from('notes')
          .insert({
            user_id: userId,
            subject: n.subject,
            chapter: n.chapter,
            topic: n.topic,
            difficulty: n.difficulty,
            notes_length: n.notes_length,
            language_pref: n.language_pref,
            provider_used: n.provider_used,
            model_used: n.model_used,
            title: n.title,
            notes_json: n.notes_json,
            reading_progress: n.reading_progress,
            is_completed: n.is_completed,
          })
          .select('id')
          .single();

        if (error || !data) {
          failed++;
          errors.push(`Note "${n.title}": ${error?.message || 'Insert failed'}`);
          await guestDb.updateNote(n.id, { sync_status: 'failed' });
        } else {
          succeeded++;
          noteIdMap.set(n.id, data.id);
          await guestDb.updateNote(n.id, {
            sync_status: 'synced',
            cloud_id: data.id,
          });
        }
      }

      // 2. Sync Bookmarks using mapped note_id
      const bookmarks = await guestDb.listAllBookmarks();
      for (const bm of bookmarks) {
        if (bm.sync_status === 'synced') continue;
        const cloudNoteId = noteIdMap.get(bm.note_id);
        if (!cloudNoteId) continue;

        const { data, error } = await supabase
          .from('bookmarks')
          .upsert(
            {
              user_id: userId,
              note_id: cloudNoteId,
              section_id: bm.section_id,
            },
            { onConflict: 'user_id,note_id,section_id' },
          )
          .select('id')
          .single();

        if (error) {
          failed++;
          errors.push(`Bookmark: ${error.message}`);
          await guestDb.updateBookmarkSync(bm.id, 'failed');
        } else {
          succeeded++;
          await guestDb.updateBookmarkSync(bm.id, 'synced', data?.id);
        }
      }

      // 3. Sync Attendance Reports + Subjects (deduplicated via user_id + content_hash)
      const { reports, subjects } = await guestDb.listAttendanceReports();
      for (const r of reports) {
        if (r.sync_status === 'synced') continue;

        const { data: existingReport } = await supabase
          .from('attendance_reports')
          .select('id')
          .eq('user_id', userId)
          .eq('content_hash', r.content_hash)
          .maybeSingle();

        if (existingReport) {
          // Already exists in cloud — mark synced without duplicating
          await guestDb.updateAttendanceSync(r.id, 'synced', existingReport.id);
          succeeded++;
          continue;
        }

        const { data: insertedReport, error: repErr } = await supabase
          .from('attendance_reports')
          .insert({
            user_id: userId,
            source_type: r.source_type,
            file_name: r.file_name,
            content_hash: r.content_hash,
            subject_count: r.subject_count,
            overall_percentage: r.overall_percentage,
            calculation_policy: r.calculation_policy,
            is_active: false, // Do not silently overwrite active cloud report
          })
          .select('id')
          .single();

        if (repErr || !insertedReport) {
          failed++;
          errors.push(
            `Attendance report: ${repErr?.message || 'Insert failed'}`,
          );
          await guestDb.updateAttendanceSync(r.id, 'failed');
          continue;
        }

        const childSubjects = subjects.filter((s) => s.report_id === r.id);
        if (childSubjects.length > 0) {
          const { error: subErr } = await supabase
            .from('attendance_subjects')
            .insert(
              childSubjects.map((s) => ({
                report_id: insertedReport.id,
                user_id: userId,
                subject_code: s.subject_code,
                subject_name: s.subject_name,
                subject_type: s.subject_type,
                present: s.present,
                od: s.od,
                makeup: s.makeup,
                absent: s.absent,
                percentage: s.percentage,
              })),
            );
          if (subErr) {
            failed++;
            errors.push(`Attendance subjects: ${subErr.message}`);
            await guestDb.updateAttendanceSync(r.id, 'failed');
            continue;
          }
        }

        succeeded++;
        await guestDb.updateAttendanceSync(r.id, 'synced', insertedReport.id);
      }

      // 4. Sync Activity Logs
      const acts = await guestDb.listActivity();
      for (const a of acts) {
        if (a.sync_status === 'synced') continue;
        await supabase.from('activity_logs').insert({
          user_id: userId,
          title: a.title,
          category: a.category,
        });
      }

      setReport({ succeeded, failed, errors });
      onSyncComplete();
    } catch (err) {
      setReport({
        succeeded,
        failed: failed + 1,
        errors: [
          ...errors,
          err instanceof Error ? err.message : 'Unexpected sync error.',
        ],
      });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-black/10 bg-white p-6 shadow-xl dark:border-white/10 dark:bg-[#151916]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#edf4de] text-[#476418] dark:bg-[#232f1b] dark:text-[#bae068]">
              <CloudUpload className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#141714] dark:text-[#f2f5f0]">
                Sync Local Study Data
              </h2>
              <p className="text-[12px] text-[#6e776c] dark:text-[#869084]">
                {counts.notes} notes · {counts.attendanceReports} attendance reports
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#6e776c] hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-[13.5px] leading-relaxed text-[#4b5647] dark:text-[#b4c0b0]">
          Your study data is currently saved on this device. Would you like to sync it to your Studyproject AI account so you can access it across devices?
        </p>

        {report && (
          <div className="mt-4 space-y-2">
            {report.failed === 0 ? (
              <div className="flex items-center gap-2 rounded-xl border border-[#2c7a4b]/30 bg-[#e7f6ed] px-3.5 py-2.5 text-[13px] font-medium text-[#1f633a] dark:border-[#4ade80]/25 dark:bg-[#14291d] dark:text-[#6ee7a0]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Successfully synced {report.succeeded} record(s) to your cloud account!
                </span>
              </div>
            ) : (
              <div className="rounded-xl border border-[#d97706]/30 bg-[#fef3db] px-3.5 py-2.5 text-[12.5px] text-[#9a5508] dark:border-[#fbbf24]/25 dark:bg-[#2a2112] dark:text-[#fcd34d]">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    Synced {report.succeeded}, failed {report.failed}. You can retry failed records.
                  </span>
                </div>
                <ul className="mt-1 list-disc pl-5 text-[11.5px]">
                  {report.errors.slice(0, 3).map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-black/10 px-4 py-2 text-[13px] font-semibold text-[#5c655b] hover:bg-black/5 dark:border-white/10 dark:text-[#98a296]"
          >
            {report && report.failed === 0 ? 'Done' : 'Not Now'}
          </button>

          {(!report || report.failed > 0) && (
            <button
              type="button"
              disabled={syncing}
              onClick={handleSync}
              className="inline-flex items-center gap-2 rounded-xl bg-[#8eb839] px-5 py-2 text-[13px] font-semibold text-[#0f1608] hover:bg-[#9ec947] disabled:opacity-60 dark:bg-[#b5d95b]"
            >
              {syncing && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{report?.failed ? 'Retry Failed' : 'Sync My Data'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
