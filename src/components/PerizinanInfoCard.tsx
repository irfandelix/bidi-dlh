'use client';

import { Check, Copy } from 'lucide-react';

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
  stageBadgeClass = 'bg-amber-300 text-on-surface border-outline-variant',
  onCopy,
  copied = false,
}: PerizinanInfoCardProps) {
  if (!doc) return null;

  return (
    <div className="bg-surface-container-low border border-outline-variant rounded-2xl p-6 mb-8 grid grid-cols-1 md:grid-cols-2 gap-4 shadow-sm">
      <div>
        <span className="font-bold text-on-surface-variant text-xs uppercase tracking-wider">Nama Kegiatan</span>
        <p className="font-bold text-on-surface mt-1 uppercase text-sm md:text-base">{doc.nama_kegiatan}</p>
      </div>

      <div>
        <div className="font-bold text-on-surface-variant text-xs uppercase tracking-wider">
          {stageLabel || 'No. Registrasi / Checklist'}
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-1">
          <p className={`font-bold px-3 py-1 rounded border inline-block text-sm font-mono shadow-xs ${stageBadgeClass}`}>
            {stageLabel ? (stageNumber || 'Belum di-generate') : (doc.nomor_checklist || 'Belum ada')}
          </p>
          {stageLabel && stageNumber && onCopy && (
            <button
              type="button"
              onClick={onCopy}
              className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold rounded text-xs uppercase flex items-center gap-1 shadow-xs"
            >
              {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
              {copied ? 'Tersalin' : 'Salin'}
            </button>
          )}
        </div>
      </div>

      <div className="border-t border-outline-variant pt-4 mt-1">
        <span className="font-bold text-on-surface-variant text-xs uppercase tracking-wider">Pemrakarsa</span>
        <p className="font-bold text-on-surface mt-1 uppercase text-sm">{doc.nama_pemrakarsa || '-'}</p>
      </div>

      <div className="border-t border-outline-variant pt-4 mt-1">
        <span className="font-bold text-on-surface-variant text-xs uppercase tracking-wider">Identitas Dokumen</span>
        <div className="flex flex-wrap items-center gap-2 mt-1.5">
          <span className="font-bold bg-white text-on-surface px-2.5 py-1 rounded border border-outline-variant text-xs uppercase">
            {doc.jenis_dokumen || '-'}
          </span>
          {stageLabel && doc.nomor_checklist && (
            <span className="font-bold bg-amber-100 text-amber-950 px-2.5 py-1 rounded border border-amber-300 text-xs font-mono uppercase">
              Reg: {doc.nomor_checklist}
            </span>
          )}
          {doc.nomor_registrasi_amdalnet && (
            <span className="font-bold bg-emerald-100 text-emerald-900 px-2.5 py-1 rounded border border-emerald-300 text-xs font-mono uppercase">
              AMDALNET: {doc.nomor_registrasi_amdalnet}
            </span>
          )}
          {doc.status_tahapan && (
            <span className="font-bold bg-slate-100 text-slate-800 px-2.5 py-1 rounded border border-slate-300 text-xs uppercase">
              {doc.status_tahapan}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
