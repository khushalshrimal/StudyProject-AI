import React from 'react';
import { FileCode2, Plus } from 'lucide-react';
import type { SavedNoteSummary } from '../../services/api';
import type { RouteId } from '../../types/dashboard';

interface RecentNotesProps {
  notes: SavedNoteSummary[];
  onCreateNotes: (route: RouteId) => void;
  onOpenNote: (id: string) => void;
}

export const RecentNotes: React.FC<RecentNotesProps> = ({
  notes,
  onCreateNotes,
  onOpenNote,
}) => {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-black/8 bg-white p-5 shadow-xs dark:border-white/[0.07] dark:bg-[#151916]">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-display text-[15.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
          Recent Notes
        </h2>
        <button
          type="button"
          onClick={() => onCreateNotes('html-notes')}
          className="inline-flex items-center gap-1 text-[12px] font-medium text-[#5f841d] transition-colors hover:text-[#476414] dark:text-[#a9d155] dark:hover:text-[#c3e46d]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Note</span>
        </button>
      </div>

      {notes.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-black/10 bg-[#fafbf8] px-4 py-7 text-center dark:border-white/[0.08] dark:bg-[#121613]">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f59e0b]/12 text-[#b45309] dark:bg-[#fbbf24]/15 dark:text-[#fcd34d]">
            <FileCode2 className="h-5 w-5" />
          </div>
          <p className="mt-3 text-[13px] font-semibold text-[#1d231c] dark:text-[#e6ebe4]">
            No HTML notes yet
          </p>
          <p className="mt-1 max-w-[230px] text-[12px] leading-relaxed text-[#6b7469] dark:text-[#869084]">
            Generated study notes from any topic or chapter will appear here.
          </p>
          <button
            type="button"
            onClick={() => onCreateNotes('html-notes')}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#f59e0b]/30 bg-[#f59e0b]/10 px-3 py-1.5 text-[12px] font-semibold text-[#b45309] transition-colors hover:bg-[#f59e0b]/20 dark:border-[#fbbf24]/25 dark:bg-[#fbbf24]/10 dark:text-[#fcd34d] dark:hover:bg-[#fbbf24]/20"
          >
            Create Notes
          </button>
        </div>
      ) : (
        <div className="flex-1 space-y-2.5">
          {notes.slice(0, 4).map((note) => (
            <button
              key={note.id}
              type="button"
              onClick={() => onOpenNote(note.id)}
              className="flex w-full items-center justify-between gap-3 rounded-xl border border-black/6 bg-[#f9faf7] p-3 text-left transition-colors hover:border-[#8eb839]/35 hover:bg-[#f1f6e8] dark:border-white/[0.05] dark:bg-[#1a1f1b] dark:hover:border-[#a9d155]/25"
            >
              <div className="min-w-0">
                <div className="truncate text-[13px] font-semibold text-[#141714] dark:text-[#eef2ec]">
                  {note.title}
                </div>
                <div className="truncate text-[11.5px] text-[#6e776c] dark:text-[#869084]">
                  {note.subject}
                </div>
              </div>
              <span className="shrink-0 text-[11px] font-medium text-[#818a7f] dark:text-[#768074]">
                {note.is_completed ? 'Done' : `${note.reading_progress}%`}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
