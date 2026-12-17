import { Award } from 'lucide-react';

interface FinalisasiSkCardProps {
  defaultNomorSk: string;
  defaultTanggalPenyerahanSk: string;
}

/** Form section for SK / Rekomendasi number and handover date. */
export default function FinalisasiSkCard({
  defaultNomorSk,
  defaultTanggalPenyerahanSk,
}: FinalisasiSkCardProps) {
  return (
    <div className="space-y-4 p-6 border border-outline-variant bg-blue-100 rounded-2xl shadow-sm hover:shadow-md transition-shadow relative overflow-hidden">
      <div className="absolute -top-4 -right-4 p-3 text-blue-200/50 transform -rotate-12"><Award size={100} /></div>
      <h3 className="font-bold text-on-surface flex items-center gap-2 relative z-10 text-lg uppercase tracking-wide">
        <span className="bg-primary text-on-primary w-8 h-8 rounded-lg flex items-center justify-center text-sm shadow-sm">2</span> Penyerahan SK
      </h3>

      <div className="relative z-10">
        <label className="block text-xs font-bold text-on-surface mb-2 uppercase tracking-wider">Nomor SK / Rekomendasi</label>
        <input
          type="text"
          name="nomor_sk"
          defaultValue={defaultNomorSk}
          placeholder="Contoh: 660.1/123/DLH/2026"
          className="w-full bg-surface border border-outline-variant text-on-surface text-sm font-bold rounded-xl p-3 focus:shadow-sm hover:shadow-md transition-shadow outline-none"
        />
      </div>

      <div className="relative z-10">
        <label className="block text-xs font-bold text-on-surface mb-2 uppercase tracking-wider">Tanggal Penyerahan SK</label>
        <input
          type="date"
          name="tanggal_penyerahan_sk"
          defaultValue={defaultTanggalPenyerahanSk}
          className="w-full bg-surface border border-outline-variant text-on-surface text-sm font-bold rounded-xl p-3 focus:shadow-sm hover:shadow-md transition-shadow outline-none"
        />
      </div>
    </div>
  );
}
