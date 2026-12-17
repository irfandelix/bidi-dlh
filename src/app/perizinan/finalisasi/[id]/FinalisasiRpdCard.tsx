import { BookCopy, Check, Copy, RefreshCw, Zap } from 'lucide-react';

interface FinalisasiRpdCardProps {
  defaultTanggalRisalah: string;
  savedTanggalRisalah?: string | null;
  nomorRisalah: string;
  copiedNomor: boolean;
  isGeneratingNomor: boolean;
  onCopyNomor: () => void;
  onGenerateOrUpdate: () => void;
}

/** Form section for Risalah (RPD) date and automated document number generation. */
export default function FinalisasiRpdCard({
  defaultTanggalRisalah,
  savedTanggalRisalah,
  nomorRisalah,
  copiedNomor,
  isGeneratingNomor,
  onCopyNomor,
  onGenerateOrUpdate,
}: FinalisasiRpdCardProps) {
  return (
    <div className="space-y-4 p-6 border border-outline-variant bg-error-container text-on-error-container rounded-2xl shadow-sm hover:shadow-md transition-shadow relative overflow-hidden">
      <div className="absolute -top-4 -right-4 p-3 text-rose-200/50 transform rotate-12"><BookCopy size={100} /></div>
      <h3 className="font-bold text-on-surface flex items-center gap-2 relative z-10 text-lg uppercase tracking-wide">
        <span className="bg-primary text-on-primary w-8 h-8 rounded-lg flex items-center justify-center text-sm shadow-sm">1</span> Finalisasi Risalah
      </h3>

      <div className="relative z-10">
        <label className="block text-xs font-bold text-on-surface mb-2 uppercase tracking-wider">Tanggal Pembuatan Risalah</label>
        <input
          type="date"
          name="tanggal_risalah"
          defaultValue={defaultTanggalRisalah}
          className="w-full bg-surface border border-outline-variant text-on-surface text-sm font-bold rounded-xl p-3 focus:shadow-sm hover:shadow-md transition-shadow outline-none"
        />
      </div>

      <div className="relative z-10 space-y-2.5">
        <label className="block text-xs font-bold text-on-surface uppercase tracking-wider">Nomor Risalah (RPD)</label>
        <input type="hidden" id="nomor_risalah_input" name="nomor_risalah" value={nomorRisalah} />
        {nomorRisalah ? (
          <div className="space-y-2.5">
            <div className="w-full bg-white border border-outline-variant text-on-surface text-sm font-bold font-mono rounded-xl p-3 shadow-sm break-all">
              {nomorRisalah}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onCopyNomor}
                className="flex-1 sm:flex-none px-4 py-2.5 bg-white hover:bg-slate-100 text-on-surface font-bold rounded-xl border border-outline-variant shadow-sm transition-all uppercase text-xs flex items-center justify-center gap-1.5"
                title="Salin Nomor Risalah"
              >
                {copiedNomor ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
                <span>{copiedNomor ? 'Tersalin' : 'Salin'}</span>
              </button>
              <button
                type="button"
                onClick={onGenerateOrUpdate}
                disabled={isGeneratingNomor}
                className="flex-1 sm:flex-none px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl border border-emerald-700 shadow-sm transition-all uppercase text-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
                title="Simpan perubahan tanggal & perbarui nomor RPD"
              >
                <RefreshCw size={15} className={isGeneratingNomor ? 'animate-spin' : ''} />
                <span>{isGeneratingNomor ? 'Proses...' : 'Update Tanggal'}</span>
              </button>
            </div>
            <p className="text-xs text-on-surface font-bold">
              ✅ {savedTanggalRisalah ? `Tanggal (${savedTanggalRisalah}) & Nomor RPD sudah tersimpan.` : 'Nomor RPD sudah tersimpan.'}
            </p>
          </div>
        ) : (
          <button
            type="button"
            onClick={onGenerateOrUpdate}
            disabled={isGeneratingNomor}
            className="w-full px-4 py-3 min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl border border-emerald-700 shadow-sm hover:shadow-md transition-all uppercase tracking-wider text-xs flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Zap size={16} /> {isGeneratingNomor ? 'Menyimpan & Generate...' : 'Simpan Tanggal & Generate Nomor RPD'}
          </button>
        )}
      </div>
    </div>
  );
}
