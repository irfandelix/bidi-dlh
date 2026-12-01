'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

type DialogRequest = {
  id: number;
  kind: 'alert' | 'confirm';
  title?: string;
  message: string;
  resolve: (value: any) => void;
};

type DialogListener = (req: DialogRequest) => void;

let nextId = 1;
let listener: DialogListener | null = null;

export function appAlert(message: string, title?: string): Promise<void> {
  if (!listener || typeof window === 'undefined') {
    if (typeof window !== 'undefined') window.alert(message);
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    listener?.({ id: nextId++, kind: 'alert', title, message: String(message), resolve });
  });
}

export function appConfirm(message: string, title?: string): Promise<boolean> {
  if (!listener || typeof window === 'undefined') {
    return Promise.resolve(typeof window !== 'undefined' ? window.confirm(message) : false);
  }
  return new Promise((resolve) => {
    listener?.({ id: nextId++, kind: 'confirm', title, message: String(message), resolve });
  });
}

function getTone(req: DialogRequest) {
  const text = `${req.title || ''} ${req.message}`.toLowerCase();
  if (req.kind === 'confirm' || text.includes('hapus') || text.includes('gagal') || text.includes('error') || text.includes('salah')) {
    return {
      icon: AlertTriangle,
      badge: req.kind === 'confirm' && !text.includes('hapus') ? 'bg-amber-100 text-amber-700 border-amber-200' : 'bg-rose-100 text-rose-700 border-rose-200',
      button: req.kind === 'confirm' && !text.includes('hapus') ? 'bg-amber-600 hover:bg-amber-700 text-white' : 'bg-rose-600 hover:bg-rose-700 text-white',
      defaultTitle: req.kind === 'confirm' ? 'Konfirmasi Tindakan' : 'Perhatian',
    };
  }
  if (text.includes('berhasil') || text.includes('tersimpan') || text.includes('disalin')) {
    return {
      icon: CheckCircle2,
      badge: 'bg-emerald-100 text-emerald-700 border-emerald-200',
      button: 'bg-emerald-600 hover:bg-emerald-700 text-white',
      defaultTitle: 'Berhasil',
    };
  }
  return {
    icon: Info,
    badge: 'bg-indigo-100 text-indigo-700 border-indigo-200',
    button: 'bg-slate-900 hover:bg-slate-800 text-white',
    defaultTitle: 'Informasi',
  };
}

export default function AppDialogProvider({ children }: { children: React.ReactNode }) {
  const [queue, setQueue] = useState<DialogRequest[]>([]);
  const primaryBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    listener = (req) => setQueue((prev) => [...prev, req]);
    return () => {
      listener = null;
    };
  }, []);

  const current = queue[0] ?? null;

  const closeCurrent = (result: boolean) => {
    if (!current) return;
    current.resolve(current.kind === 'confirm' ? result : undefined);
    setQueue((prev) => prev.slice(1));
  };

  useEffect(() => {
    if (!current) return;
    primaryBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeCurrent(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [current?.id]);

  const tone = current ? getTone(current) : null;
  const Icon = tone?.icon ?? Info;

  return (
    <>
      {children}
      {current && tone && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          aria-labelledby="app-dialog-title"
          onClick={() => closeCurrent(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${tone.badge}`}>
                  <Icon size={18} />
                </div>
                <h3 id="app-dialog-title" className="font-black text-slate-900 text-sm uppercase tracking-wide truncate">
                  {current.title || tone.defaultTitle}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Tutup dialog"
                onClick={() => closeCurrent(false)}
                className="w-9 h-9 rounded-xl bg-slate-200/80 hover:bg-slate-300 text-slate-600 flex items-center justify-center transition-colors shrink-0"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 text-sm font-semibold text-slate-700 leading-relaxed whitespace-pre-line">
              {current.message}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
              {current.kind === 'confirm' && (
                <button
                  type="button"
                  onClick={() => closeCurrent(false)}
                  className="px-4 py-2.5 min-h-[42px] rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-black uppercase tracking-wider transition-colors"
                >
                  Batal
                </button>
              )}
              <button
                ref={primaryBtnRef}
                type="button"
                onClick={() => closeCurrent(true)}
                className={`px-5 py-2.5 min-h-[42px] rounded-xl text-xs font-black uppercase tracking-wider transition-colors shadow-sm ${tone.button}`}
              >
                {current.kind === 'confirm' ? 'Ya, Lanjutkan' : 'Mengerti'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
