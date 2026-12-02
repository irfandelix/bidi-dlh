'use client';

import { useState } from 'react';
import { Check, Copy, History, X } from 'lucide-react';
import { parseJsonObject } from '@/lib/json-utils';

type PerizinanInfoCardProps = {
  doc: any;
  stageLabel?: string;
  stageNumber?: string | null;
  stageBadgeClass?: string;
  onCopy?: () => void;
  copied?: boolean;
};

export default function PerizinanInfoCard({
  doc,
  stageLabel,
  stageNumber,
  stageBadgeClass = 'bg-emerald-100 text-emerald-900 border-emerald-300',
  onCopy,
  copied = false,
}: PerizinanInfoCardProps) {
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  if (!doc) return null;

  const historyList: Array<{ at: string; actor?: string; summary: string }> = Array.isArray(
    parseJsonObject(doc.arsip_fisik)?._riwayat
  )
    ? parseJsonObject(doc.arsip_fisik)._riwayat
    : [];

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 mb-8 grid grid-cols-1 md:grid-cols-2 gap-4 shadow-sm">
      <div>
        <span className="font-bold text-slate-500 text-xs uppercase tracking-wider">Nama Kegiatan</span>
        <p className="font-bold text-slate-900 mt-1 uppercase text-sm md:text-base">{doc.nama_kegiatan}</p>
      </div>

      <div>
        <div className="font-bold text-slate-500 text-xs uppercase tracking-wider">
          {stageLabel || 'No. Registrasi / Checklist'}
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-1">
          <p className={`font-bold px-3 py-1 rounded border inline-block text-sm font-mono tabular-nums shadow-xs ${stageBadgeClass}`}>
            {stageLabel ? (stageNumber || 'Belum di-generate') : (doc.nomor_checklist || 'Belum ada')}
          </p>
          {stageLabel && stageNumber && onCopy && (
            <button
              type="button"
              onClick={onCopy}
              className="px-3 min-h-[42px] bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold rounded-lg text-xs uppercase flex items-center gap-1 shadow-xs"
            >
              {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
              {copied ? 'Tersalin' : 'Salin'}
            </button>
          )}
        </div>
      </div>

      <div className="border-t border-slate-200 pt-4 mt-1">
        <span className="font-bold text-slate-500 text-xs uppercase tracking-wider">Pemrakarsa</span>
        <p className="font-bold text-slate-900 mt-1 uppercase text-sm">{doc.nama_pemrakarsa || '-'}</p>
      </div>

      <div className="border-t border-slate-200 pt-4 mt-1">
        <span className="font-bold text-slate-500 text-xs uppercase tracking-wider">Identitas Dokumen</span>
        <div className="flex flex-wrap items-center gap-2 mt-1.5">
          <span className="font-bold bg-white text-slate-900 px-2.5 py-1 rounded border border-slate-200 text-xs uppercase">
            {doc.jenis_dokumen || '-'}
          </span>
          {stageLabel && doc.nomor_checklist && (
            <span className="font-bold bg-amber-100 text-amber-950 px-2.5 py-1 rounded border border-amber-300 text-xs font-mono tabular-nums uppercase">
              Reg: {doc.nomor_checklist}
            </span>
          )}
          {doc.nomor_registrasi_amdalnet && (
            <span className="font-bold bg-emerald-100 text-emerald-900 px-2.5 py-1 rounded border border-emerald-300 text-xs font-mono tabular-nums uppercase">
              AMDALNET: {doc.nomor_registrasi_amdalnet}
            </span>
          )}
          {doc.status_tahapan && (
            <span className="font-bold bg-slate-100 text-slate-800 px-2.5 py-1 rounded border border-slate-300 text-xs uppercase">
              {doc.status_tahapan}
            </span>
          )}
          {historyList.length > 0 && (
            <button
              type="button"
              onClick={() => setIsHistoryOpen(true)}
              className="font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-3 min-h-[42px] rounded-lg border border-emerald-200 text-xs uppercase inline-flex items-center gap-1 tabular-nums transition-colors"
            >
              <History size={12} /> Riwayat ({historyList.length})
            </button>
          )}
        </div>
      </div>

      {isHistoryOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setIsHistoryOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[80vh] flex flex-col border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="font-black text-slate-900 text-sm uppercase tracking-wide flex items-center gap-2">
                <History size={16} className="text-emerald-600" /> Riwayat Aktivitas Berkas
              </h3>
              <button
                type="button"
                aria-label="Tutup riwayat"
                onClick={() => setIsHistoryOpen(false)}
                className="w-9 h-9 rounded-lg bg-slate-200 hover:bg-slate-300 flex items-center justify-center text-slate-600"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-4 overflow-y-auto divide-y divide-slate-100 space-y-2">
              {historyList.map((item, idx) => (
                <div key={idx} className="pt-2 first:pt-0">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-500 tabular-nums">
                    <span>{item.actor || 'Petugas'}</span>
                    <span>{new Date(item.at).toLocaleString('id-ID')}</span>
                  </div>
                  <p className="text-xs font-bold text-slate-800 mt-0.5">{item.summary}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
