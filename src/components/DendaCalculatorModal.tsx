'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Calculator,
  Check,
  ExternalLink,
  KeyRound,
  Loader2,
  Lock,
  Save,
  ShieldAlert,
  X,
} from 'lucide-react';

interface DendaCalculatorModalProps {
  pengawasanId: number | null;
  title?: string;
  onClose: () => void;
}

const formatRupiah = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n || 0);

export default function DendaCalculatorModal({
  pengawasanId,
  title,
  onClose,
}: DendaCalculatorModalProps) {
  const [passcode, setPasscode] = useState('');
  const [unlockedPasscode, setUnlockedPasscode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [saveNotice, setSaveNotice] = useState('');

  const [data, setData] = useState<any>(null);
  const [investasiStr, setInvestasiStr] = useState('0');
  const [bakuMutuStr, setBakuMutuStr] = useState('0');
  const [overrideFail, setOverrideFail] = useState<string[]>([]);
  const [overridePass, setOverridePass] = useState<string[]>([]);

  useEffect(() => {
    setPasscode('');
    setUnlockedPasscode(null);
    setData(null);
    setErrorMsg('');
    setSaveNotice('');
  }, [pengawasanId]);

  useEffect(() => {
    if (!pengawasanId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pengawasanId, onClose]);

  if (!pengawasanId) return null;

  const runCalculate = async (opts: {
    code: string;
    inv?: number;
    bm?: number;
    failKeys?: string[];
    passKeys?: string[];
    save?: boolean;
  }) => {
    if (opts.save) setSaving(true);
    else setLoading(true);
    setErrorMsg('');
    setSaveNotice('');

    try {
      const payload: Record<string, any> = {
        pengawasan_id: pengawasanId,
        passcode: opts.code,
        save_kalkulasi: Boolean(opts.save),
      };
      if (opts.inv !== undefined) payload.nilai_investasi_tambahan = opts.inv;
      if (opts.bm !== undefined) payload.denda_baku_mutu_tambahan = opts.bm;
      if (opts.failKeys !== undefined) payload.override_non_compliant_keys = opts.failKeys;
      if (opts.passKeys !== undefined) payload.override_compliant_keys = opts.passKeys;

      const res = await fetch('/api/pengawasan/denda', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || 'Gagal membuka kalkulasi denda.');
      }

      setUnlockedPasscode(opts.code);
      setData(json);
      setInvestasiStr(String(json.nilai_investasi_tambahan || 0));
      setBakuMutuStr(String(json.denda_baku_mutu_tambahan || 0));
      setOverrideFail(json.override_non_compliant_keys || []);
      setOverridePass(json.override_compliant_keys || []);
      if (opts.save) {
        setSaveNotice('Hasil kalkulasi denda berhasil disimpan ke arsip internal.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal membuka kalkulasi.');
    } finally {
      setLoading(false);
      setSaving(false);
    }
  };

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) {
      setErrorMsg('Masukkan passcode Tim Pengawas terlebih dahulu.');
      return;
    }
    runCalculate({ code: passcode.trim() });
  };

  const toggleForceFail = (key: string) => {
    if (!unlockedPasscode) return;
    const nextFail = overrideFail.includes(key)
      ? overrideFail.filter((k) => k !== key)
      : [...overrideFail, key];
    const nextPass = overridePass.filter((k) => k !== key);
    runCalculate({
      code: unlockedPasscode,
      inv: Number(investasiStr) || 0,
      bm: Number(bakuMutuStr) || 0,
      failKeys: nextFail,
      passKeys: nextPass,
    });
  };

  const toggleForcePass = (key: string) => {
    if (!unlockedPasscode) return;
    const nextPass = overridePass.includes(key)
      ? overridePass.filter((k) => k !== key)
      : [...overridePass, key];
    const nextFail = overrideFail.filter((k) => k !== key);
    runCalculate({
      code: unlockedPasscode,
      inv: Number(investasiStr) || 0,
      bm: Number(bakuMutuStr) || 0,
      failKeys: nextFail,
      passKeys: nextPass,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[60] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border-2 border-slate-300 rounded-3xl max-w-4xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
              {unlockedPasscode ? <Calculator size={20} /> : <Lock size={20} />}
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-black truncate">
                {unlockedPasscode
                  ? 'Kalkulasi Sanksi & Pelanggaran (Permen LH/BPLH 6/2026)'
                  : 'Hitung Pelanggaran (Passcode Tim Pengawas)'}
              </h3>
              <p className="text-xs text-slate-300 truncate">
                {title || data?.agenda?.nama_kegiatan || `Agenda #${pengawasanId}`} • Khusus Internal Tim Pengawas
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup hitung pelanggaran"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-6 flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-5">
          {errorMsg && (
            <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-400 text-red-900 text-xs font-bold flex items-start gap-2">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {saveNotice && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-400 text-emerald-950 text-xs font-bold flex items-center gap-2">
              <Check size={16} className="shrink-0" />
              <span>{saveNotice}</span>
            </div>
          )}

          {!unlockedPasscode ? (
            <form onSubmit={handleUnlockSubmit} className="max-w-md mx-auto py-8 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-300 text-amber-800 flex items-center justify-center mx-auto">
                <KeyRound size={26} />
              </div>
              <div className="space-y-1">
                <h4 className="text-lg font-black text-slate-900">Akses Terkunci Passcode Pengawas</h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Rincian evaluasi kepatuhan dan perhitungan pelanggaran hanya dapat dibuka oleh Tim Pengawas DLH menggunakan passcode server.
                </p>
              </div>
              <input
                type="password"
                autoFocus
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Masukkan Passcode Tim Pengawas..."
                className="w-full min-h-12 px-4 py-2.5 text-center font-mono text-sm font-bold text-slate-900 bg-slate-50 border-2 border-slate-400 rounded-xl focus:border-slate-900"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-12 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-sm font-black flex items-center justify-center gap-2"
              >
                {loading ? <Loader2 size={18} className="animate-spin" /> : <Lock size={16} />}
                <span>{loading ? 'Memverifikasi Passcode...' : 'Buka Hitung Pelanggaran'}</span>
              </button>
            </form>
          ) : data?.summary ? (
            <div className="space-y-5">
              {/* Summary Metrics */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-300">
                  <span className="text-[11px] font-bold text-rose-800 uppercase block">Total Estimasi Denda</span>
                  <span className="text-lg font-black text-rose-950 mt-1 block tabular-nums">
                    {formatRupiah(data.summary.total_estimasi_denda)}
                  </span>
                </div>
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300">
                  <span className="text-[11px] font-bold text-amber-800 uppercase block">Butir Denda Tetap</span>
                  <span className="text-lg font-black text-amber-950 mt-1 block tabular-nums">
                    {data.summary.jumlah_butir_denda} butir
                  </span>
                </div>
                <div className="p-4 rounded-2xl bg-slate-100 border border-slate-300">
                  <span className="text-[11px] font-bold text-slate-700 uppercase block">Paksaan Pemerintah</span>
                  <span className="text-lg font-black text-slate-900 mt-1 block tabular-nums">
                    {data.summary.jumlah_paksaan_pemerintah} butir
                  </span>
                </div>
                <div className="p-4 rounded-2xl bg-sky-50 border border-sky-300">
                  <span className="text-[11px] font-bold text-sky-800 uppercase block">Perlu Cek Bukti</span>
                  <span className="text-lg font-black text-sky-950 mt-1 block tabular-nums">
                    {data.summary.jumlah_perlu_cek_bukti} butir
                  </span>
                </div>
              </div>

              {/* Optional Variabel Inputs (2,5% Investasi Industri & Baku Mutu) */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nilai Investasi Kegiatan (Rp) - 2,5% (Pabrik/Industri)
                  </label>
                  {data.is_industri ? (
                    <>
                      <input
                        type="number"
                        min={0}
                        value={investasiStr}
                        onChange={(e) => setInvestasiStr(e.target.value)}
                        className="w-full min-h-10 px-3 py-2 text-xs font-bold text-slate-900 bg-white border border-slate-300 rounded-xl tabular-nums"
                      />
                      {Number(data.nilai_investasi_dilaporkan || 0) > 0 && (
                        <span className="text-[11px] font-semibold text-teal-800 mt-1 block tabular-nums">
                          Terisi otomatis dari Industri: {formatRupiah(Number(data.nilai_investasi_dilaporkan))}
                        </span>
                      )}
                    </>
                  ) : (
                    <div className="w-full min-h-10 px-3 py-2 text-xs font-semibold text-slate-600 bg-slate-100 border border-slate-200 rounded-xl">
                      <span>
                        Khusus sektor Pabrik / Industri (nonaktif untuk {data.agenda?.kategori || 'sektor ini'}).
                      </span>
                      {Number(data.nilai_investasi_dilaporkan || 0) > 0 && (
                        <span className="block text-[11px] font-bold text-slate-800 mt-0.5 tabular-nums">
                          Nilai Investasi tercatat: {formatRupiah(Number(data.nilai_investasi_dilaporkan))}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Denda Parameter Baku Mutu Air/Emisi (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={bakuMutuStr}
                    onChange={(e) => setBakuMutuStr(e.target.value)}
                    className="w-full min-h-10 px-3 py-2 text-xs font-bold text-slate-900 bg-white border border-slate-300 rounded-xl"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() =>
                      runCalculate({
                        code: unlockedPasscode,
                        inv: Number(investasiStr) || 0,
                        bm: Number(bakuMutuStr) || 0,
                        failKeys: overrideFail,
                        passKeys: overridePass,
                      })
                    }
                    className="flex-1 min-h-10 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold"
                  >
                    Hitung Ulang
                  </button>
                  {data.has_bap_row && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        runCalculate({
                          code: unlockedPasscode,
                          inv: Number(investasiStr) || 0,
                          bm: Number(bakuMutuStr) || 0,
                          failKeys: overrideFail,
                          passKeys: overridePass,
                          save: true,
                        })
                      }
                      className="min-h-10 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Save size={13} />
                      <span>{saving ? '...' : 'Simpan'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Butir Pelanggaran / Denda Terhitung */}
              <div className="space-y-2.5">
                <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <ShieldAlert size={16} className="text-rose-700" />
                  <span>Rincian Butir Terkena Sanksi / Denda ({data.summary.butir_terkena.length})</span>
                </h4>

                {data.summary.butir_terkena.length === 0 ? (
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 text-xs font-bold text-emerald-900">
                    Tidak ada butir pelanggaran yang terdeteksi terkena sanksi/denda saat ini.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-2xl overflow-hidden">
                    {data.summary.butir_terkena.map((item: any) => (
                      <div key={item.key} className="p-3.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <div className="space-y-1 flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-bold">
                              {item.bidang_label}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-900 font-black uppercase">
                              {item.tingkat}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-900 font-bold">
                              Sumber: {item.sumber_penetapan === 'verifikasi_pengawas' ? 'Verifikasi Lapangan' : 'Isian Mandiri'}
                            </span>
                          </div>
                          <p className="font-bold text-slate-900 text-sm">{item.pelanggaran_label}</p>
                          <p className="text-slate-600">
                            Usaha: <strong>{item.status_usaha}</strong> · Verifikasi Lapangan: <strong>{item.status_verifikasi_lapangan}</strong>
                            {item.catatan_verifikasi ? ` · Catatan: ${item.catatan_verifikasi}` : ''}
                          </p>
                          {item.bukti_url && (
                            <a
                              href={item.bukti_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-emerald-800 font-bold hover:underline"
                            >
                              <span>File bukti usaha: {item.bukti_nama || 'Lihat Bukti'}</span>
                              <ExternalLink size={12} />
                            </a>
                          )}
                        </div>

                        <div className="flex sm:flex-col items-end justify-between gap-2 shrink-0">
                          <span className="font-black text-rose-900 text-sm tabular-nums text-right">
                            {item.nominal_denda > 0 ? formatRupiah(item.nominal_denda) : item.sanksi_label}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleForcePass(item.key)}
                            className="px-2.5 py-1 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700"
                          >
                            Kecualikan (Terbukti)
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Butir Mengaku Ada Tanpa Bukti */}
              {data.summary.butir_perlu_verifikasi.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-sm font-black text-sky-950">
                    Butir Mengaku &ldquo;Ada&rdquo; Tanpa File Bukti ({data.summary.butir_perlu_verifikasi.length})
                  </h4>
                  <div className="divide-y divide-slate-200 border border-sky-200 rounded-2xl overflow-hidden">
                    {data.summary.butir_perlu_verifikasi.map((v: any) => (
                      <div key={v.key} className="p-3 bg-sky-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="font-bold text-sky-900 block">{v.bidang_label}</span>
                          <span className="font-semibold text-slate-900">{v.pertanyaan}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleForceFail(v.key)}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold shrink-0"
                        >
                          Tetapkan Tidak Terbukti
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Foto Bukti Lapangan Tim Pengawas (Android) */}
              {Array.isArray(data.foto_lapangan) && data.foto_lapangan.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-sm font-black text-slate-900">
                    Foto Bukti Verifikasi Lapangan ({data.foto_lapangan.length})
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {data.foto_lapangan.map((f: any, idx: number) => {
                      const url = f.path || f.file || '';
                      if (!url) return null;
                      return (
                        <a
                          key={idx}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-bold text-slate-900 inline-flex items-center gap-1.5"
                        >
                          <span>{f.keterangan || `Foto Lapangan ${idx + 1}`}</span>
                          <ExternalLink size={12} />
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
