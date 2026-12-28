import React, { useRef, useState } from 'react';
import {
  FileSpreadsheet,
  Image as ImageIcon,
  Link2,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import { api, type AttendanceExtractionResult } from '../../services/api';

interface AttendanceImportSectionProps {
  onExtracted: (result: AttendanceExtractionResult) => void;
}

export const AttendanceImportSection: React.FC<AttendanceImportSectionProps> = ({
  onExtracted,
}) => {
  const spreadsheetRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);
  const [extractingType, setExtractingType] = useState<'spreadsheet' | 'image' | null>(
    null,
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [erpModalOpen, setErpModalOpen] = useState(false);

  const handleFile = async (file: File | undefined, kind: 'spreadsheet' | 'image') => {
    if (!file) return;
    setErrorMsg(null);
    setExtractingType(kind);
    try {
      const res = await api.extractAttendance(file);
      onExtracted(res);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to extract attendance file.',
      );
    } finally {
      setExtractingType(null);
      if (spreadsheetRef.current) spreadsheetRef.current.value = '';
      if (imageRef.current) imageRef.current.value = '';
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Option A: Excel / CSV */}
        <button
          type="button"
          disabled={extractingType !== null}
          onClick={() => spreadsheetRef.current?.click()}
          className="group flex flex-col justify-between rounded-2xl border border-[#06b6d4]/25 bg-gradient-to-br from-[#f5fcfd] via-white to-[#e8f8fb] p-5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#06b6d4]/50 hover:shadow-md disabled:opacity-60 dark:border-[#22d3ee]/20 dark:from-[#122225] dark:via-[#151916] dark:to-[#141a1b]"
        >
          <input
            ref={spreadsheetRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => handleFile(e.target.files?.[0], 'spreadsheet')}
            className="hidden"
          />
          <div>
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#06b6d4]/15 text-[#0e7490] dark:bg-[#22d3ee]/15 dark:text-[#67e8f9]">
                {extractingType === 'spreadsheet' ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <FileSpreadsheet className="h-5 w-5" />
                )}
              </div>
              <span className="rounded-full bg-[#06b6d4]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#0e7490] dark:bg-[#22d3ee]/15 dark:text-[#67e8f9]">
                .xlsx · .xls · .csv
              </span>
            </div>
            <h3 className="font-display mt-4 text-[16px] font-bold text-[#141714] dark:text-[#f2f5f0]">
              Import Excel / CSV
            </h3>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[#5c655b] dark:text-[#98a296]">
              Upload your college ERP attendance report.
            </p>
          </div>
          <div className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#0e7490] dark:text-[#67e8f9]">
            <Upload className="h-3.5 w-3.5" />
            <span>
              {extractingType === 'spreadsheet' ? 'Parsing file...' : 'Choose Spreadsheet'}
            </span>
          </div>
        </button>

        {/* Option B: Attendance Screenshot */}
        <button
          type="button"
          disabled={extractingType !== null}
          onClick={() => imageRef.current?.click()}
          className="group flex flex-col justify-between rounded-2xl border border-[#8b5cf6]/25 bg-gradient-to-br from-[#faf8ff] via-white to-[#f3effe] p-5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#8b5cf6]/50 hover:shadow-md disabled:opacity-60 dark:border-[#a78bfa]/20 dark:from-[#1b1726] dark:via-[#151916] dark:to-[#16151c]"
        >
          <input
            ref={imageRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp"
            onChange={(e) => handleFile(e.target.files?.[0], 'image')}
            className="hidden"
          />
          <div>
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#8b5cf6]/15 text-[#6d28d9] dark:bg-[#a78bfa]/15 dark:text-[#c4b5fd]">
                {extractingType === 'image' ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <ImageIcon className="h-5 w-5" />
                )}
              </div>
              <span className="rounded-full bg-[#8b5cf6]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#6d28d9] dark:bg-[#a78bfa]/15 dark:text-[#c4b5fd]">
                OCR Extraction
              </span>
            </div>
            <h3 className="font-display mt-4 text-[16px] font-bold text-[#141714] dark:text-[#f2f5f0]">
              Upload Attendance Screenshot
            </h3>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[#5c655b] dark:text-[#98a296]">
              Upload a screenshot of your college ERP attendance report.
            </p>
          </div>
          <div className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#6d28d9] dark:text-[#c4b5fd]">
            <Upload className="h-3.5 w-3.5" />
            <span>
              {extractingType === 'image' ? 'Running OCR...' : 'Choose Screenshot'}
            </span>
          </div>
        </button>

        {/* Option C: Connect College ERP (Coming Soon) */}
        <button
          type="button"
          onClick={() => setErpModalOpen(true)}
          className="group flex flex-col justify-between rounded-2xl border border-black/10 bg-[#fafbf8] p-5 text-left shadow-xs transition-all hover:border-black/20 dark:border-white/[0.08] dark:bg-[#161a17]"
        >
          <div>
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-black/6 text-[#5c655b] dark:bg-white/[0.06] dark:text-[#98a296]">
                <Link2 className="h-5 w-5" />
              </div>
              <span className="rounded-full border border-[#8eb839]/30 bg-[#edf4de] px-2.5 py-0.5 text-[11px] font-semibold text-[#476418] dark:border-[#a9d155]/25 dark:bg-[#232f1b] dark:text-[#bae068]">
                Coming Soon
              </span>
            </div>
            <h3 className="font-display mt-4 text-[16px] font-bold text-[#141714] dark:text-[#f2f5f0]">
              Connect College ERP
            </h3>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[#5c655b] dark:text-[#98a296]">
              Authorized direct sync with supported college ERP portals.
            </p>
          </div>
          <div className="mt-4 text-[12.5px] font-semibold text-[#6e776c] dark:text-[#869084]">
            Learn more →
          </div>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-[#dc2626]/30 bg-[#fee8e7] px-4 py-3 text-[13px] font-medium text-[#a32222] dark:border-[#f87171]/25 dark:bg-[#2a1515] dark:text-[#fca5a5]">
          {errorMsg}
        </div>
      )}

      {/* Coming Soon Informational Modal */}
      {erpModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setErpModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-black/10 bg-white p-6 shadow-xl dark:border-white/10 dark:bg-[#151916]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#edf4de] text-[#476418] dark:bg-[#232f1b] dark:text-[#bae068]">
                  <Link2 className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5f841d] dark:text-[#a9d155]">
                    Coming Soon
                  </span>
                  <h3 className="font-display text-lg font-bold text-[#141714] dark:text-[#f2f5f0]">
                    Connect College ERP
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setErpModalOpen(false)}
                className="rounded-lg p-1 text-[#6e776c] hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-4 text-[13.5px] leading-relaxed text-[#4f584e] dark:text-[#b2bcb0]">
              Direct college ERP integration is coming soon. We are working towards secure and authorized integration with supported college ERP systems.
            </p>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setErpModalOpen(false)}
                className="rounded-xl bg-[#8eb839] px-4 py-2 text-[13px] font-semibold text-[#0f1608] hover:bg-[#9ec947] dark:bg-[#b5d95b]"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
