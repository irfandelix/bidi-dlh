'use client';

import { Upload, X } from 'lucide-react';

type PerizinanUploadModalProps = {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  uploading: boolean;
  submitLabel?: string;
  accentClass?: string;
  children: React.ReactNode;
};

export default function PerizinanUploadModal({
  isOpen,
  title,
  onClose,
  onSubmit,
  uploading,
  submitLabel = 'Unggah & Simpan Arsip',
  accentClass = 'bg-teal-600 hover:bg-teal-700',
  children,
}: PerizinanUploadModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <h3 className="font-black text-slate-900 text-sm uppercase tracking-wide flex items-center gap-2 truncate">
            <Upload size={16} className="text-slate-700 shrink-0" /> {title}
          </h3>
          <button
            type="button"
            aria-label="Tutup modal upload"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-200 hover:bg-slate-300 flex items-center justify-center text-slate-600 shrink-0"
          >
            <X size={16} />
          </button>
        </div>
        <form onSubmit={onSubmit} className="p-5 space-y-4">
          {children}
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 uppercase"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={uploading}
              className={`px-5 py-2 rounded-xl text-white text-xs font-black uppercase disabled:opacity-50 ${accentClass}`}
            >
              {uploading ? 'Mengunggah...' : submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
