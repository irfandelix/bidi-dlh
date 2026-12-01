'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Archive, FileText, Loader2, MessageSquareWarning, Search, ShieldCheck, X } from 'lucide-react';

type SearchResultItem = {
  id: string;
  module: 'Perizinan' | 'Pengawasan' | 'Pengaduan' | 'Nota Dinas';
  title: string;
  subtitle: string;
  badge: string;
  href: string;
};

const MODULE_STYLE: Record<SearchResultItem['module'], { chip: string; icon: any }> = {
  Perizinan: { chip: 'bg-emerald-100 text-emerald-800 border-emerald-200', icon: FileText },
  Pengawasan: { chip: 'bg-indigo-100 text-indigo-800 border-indigo-200', icon: ShieldCheck },
  Pengaduan: { chip: 'bg-fuchsia-100 text-fuchsia-800 border-fuchsia-200', icon: MessageSquareWarning },
  'Nota Dinas': { chip: 'bg-amber-100 text-amber-900 border-amber-200', icon: Archive },
};

export default function GlobalSearchModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTimeout(() => inputRef.current?.focus(), 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
        const data = await res.json();
        setResults(data.results || []);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [query, isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[110] flex items-start justify-center pt-16 sm:pt-24 p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian cepat lintas modul"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-3.5 border-b border-slate-200 bg-slate-50 flex items-center gap-2.5">
          <Search size={18} className="text-slate-500 shrink-0 ml-1" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama kegiatan, pemrakarsa, nomor surat, atau token..."
            className="flex-1 bg-transparent text-sm font-bold text-slate-900 placeholder:text-slate-400 outline-none"
          />
          {loading && <Loader2 size={16} className="animate-spin text-slate-500 shrink-0" />}
          <button
            type="button"
            aria-label="Tutup pencarian"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-600 flex items-center justify-center shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto divide-y divide-slate-100">
          {query.trim().length < 2 ? (
            <div className="p-8 text-center text-xs font-bold text-slate-500 uppercase tracking-wider">
              Ketik minimal 2 huruf untuk mencari di Perizinan, Pengawasan, Pengaduan, dan Nota Dinas
            </div>
          ) : results.length === 0 && !loading ? (
            <div className="p-8 text-center text-xs font-bold text-slate-500 uppercase tracking-wider">
              Tidak ada hasil untuk &quot;{query.trim()}&quot;
            </div>
          ) : (
            results.map((item) => {
              const cfg = MODULE_STYLE[item.module];
              const Icon = cfg.icon;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={onClose}
                  className="flex items-center justify-between gap-3 p-3.5 hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0 flex items-start gap-3">
                    <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${cfg.chip}`}>
                      <Icon size={15} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-900 uppercase truncate">{item.title}</p>
                      <p className="text-[11px] font-semibold text-slate-500 truncate mt-0.5">{item.subtitle}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-black uppercase ${cfg.chip}`}>
                      {item.module}
                    </span>
                    <span className="hidden sm:inline-block px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-700 uppercase">
                      {item.badge}
                    </span>
                  </div>
                </Link>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
