'use client';

import React, { use, useEffect, useState, useRef } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileCheck2,
  Loader2,
  Lock,
  MapPin,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import { DEFAULT_PERMIT_OPTIONS } from '@/lib/checklist-perizinan';

interface FieldDef {
  key: string;
  label: string;
  placeholder: string;
  multiline?: boolean;
}

interface ChecklistTemplateItem {
  no: string;
  point: string;
  key: string;
}

interface ChecklistTemplateBab {
  bab: string;
  items: ChecklistTemplateItem[];
}

interface ChecklistFormItem {
  key: string;
  no: string;
  point: string;
  status_mandiri: 'Ada' | 'Tidak Ada' | 'N/A' | '';
  kondisi: string;
  keterangan: string;
}

interface ChecklistFormBab {
  bab: string;
  items: ChecklistFormItem[];
}

interface KepatuhanCatalogItem {
  key: string;
  bidang: string;
  bidang_label: string;
  pertanyaan: string;
  bukti_diminta: string;
}

interface KepatuhanValue {
  key: string;
  status: 'Ada' | 'Tidak Ada' | 'N/A' | '';
  catatan: string;
  bukti_url: string;
  bukti_nama: string;
}

interface LocationPayload {
  id: number;
  token: string;
  nama_kegiatan: string;
  nama_pemrakarsa: string;
  kategori: string;
  sector: string;
  alamat_lokasi: string;
  pra_pengawasan_status: 'belum_diisi' | 'menunggu_validasi' | 'sudah_divalidasi';
  is_final_bap: boolean;
  pra_pengawasan: any;
  identity_fields: FieldDef[];
  operational_fields: FieldDef[];
  checklist_template: ChecklistTemplateBab[];
  kepatuhan_catalog?: KepatuhanCatalogItem[];
}

export default function PraPengawasanMandiriPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const cleanToken = decodeURIComponent(token || '').trim().toUpperCase();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [locations, setLocations] = useState<LocationPayload[]>([]);
  const [selectedLocId, setSelectedLocId] = useState<number | null>(null);

  const [pengisiNama, setPengisiNama] = useState('');
  const [pengisiJabatan, setPengisiJabatan] = useState('');
  const [pengisiTelepon, setPengisiTelepon] = useState('');
  const [catatanPerusahaan, setCatatanPerusahaan] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [identitasValues, setIdentitasValues] = useState<Record<string, string>>({});
  const [dokumenList, setDokumenList] = useState<string[]>([]);
  const [customDokumen, setCustomDokumen] = useState('');
  const [checklistState, setChecklistState] = useState<ChecklistFormBab[]>([]);
  const [kepatuhanState, setKepatuhanState] = useState<Record<string, KepatuhanValue>>({});
  const [activeBidang, setActiveBidang] = useState<string>('dokumen');
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const errorRef = useRef<HTMLDivElement>(null);

  const hydrateLocationForm = (loc: LocationPayload) => {
    const pra = loc.pra_pengawasan;
    setSubmitError('');
    setSubmitSuccess(false);

    if (pra) {
      setPengisiNama(pra.pengisi_nama || '');
      setPengisiJabatan(pra.pengisi_jabatan || '');
      setPengisiTelepon(pra.pengisi_telepon || '');
      setCatatanPerusahaan(pra.catatan_perusahaan || '');
      setLatitude(typeof pra.latitude === 'number' ? pra.latitude : null);
      setLongitude(typeof pra.longitude === 'number' ? pra.longitude : null);
      setIdentitasValues(pra.identitas && typeof pra.identitas === 'object' ? { ...pra.identitas } : {});
      setDokumenList(Array.isArray(pra.dokumen_izin) ? [...pra.dokumen_izin] : []);
    } else {
      setPengisiNama('');
      setPengisiJabatan('');
      setPengisiTelepon('');
      setCatatanPerusahaan('');
      setLatitude(null);
      setLongitude(null);
      setIdentitasValues({
        alamat: loc.alamat_lokasi || '',
      });
      setDokumenList([]);
    }

    const praChecklist = Array.isArray(pra?.checklist) ? pra.checklist : [];
    const mappedChecklist: ChecklistFormBab[] = (loc.checklist_template || []).map((bab) => {
      const savedBab = praChecklist.find((sb: any) => sb.bab === bab.bab);
      return {
        bab: bab.bab,
        items: bab.items.map((item) => {
          const savedItem = savedBab?.items?.find(
            (si: any) => si.key === item.key || si.point === item.point
          );
          return {
            key: item.key,
            no: item.no,
            point: item.point,
            status_mandiri: savedItem?.status_mandiri || '',
            kondisi: savedItem?.kondisi || '',
            keterangan: savedItem?.keterangan || '',
          };
        }),
      };
    });
    setChecklistState(mappedChecklist);

    const savedKepatuhan = Array.isArray(pra?.kepatuhan_bukti) ? pra.kepatuhan_bukti : [];
    const nextKepatuhan: Record<string, KepatuhanValue> = {};
    (loc.kepatuhan_catalog || []).forEach((item) => {
      const found = savedKepatuhan.find((s: any) => s.key === item.key);
      nextKepatuhan[item.key] = {
        key: item.key,
        status: found?.status || '',
        catatan: found?.catatan || '',
        bukti_url: found?.bukti_url || '',
        bukti_nama: found?.bukti_nama || '',
      };
    });
    setKepatuhanState(nextKepatuhan);
    setActiveBidang('dokumen');
  };

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setLoadError('');
      try {
        const res = await fetch(`/api/pengawasan/mandiri/${encodeURIComponent(cleanToken)}`, {
          cache: 'no-store',
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(json.error || 'Token agenda pengawasan tidak ditemukan.');
        }
        const locs: LocationPayload[] = Array.isArray(json.locations) ? json.locations : [];
        if (!active) return;
        setLocations(locs);
        if (locs.length > 0) {
          const firstPending = locs.find((l) => !l.is_final_bap) || locs[0];
          setSelectedLocId(firstPending.id);
          hydrateLocationForm(firstPending);
        }
      } catch (err: any) {
        if (active) setLoadError(err?.message || 'Gagal memuat formulir.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [cleanToken]);

  const currentLoc = locations.find((l) => l.id === selectedLocId) || null;

  const handleSelectLocation = (loc: LocationPayload) => {
    setSelectedLocId(loc.id);
    hydrateLocationForm(loc);
  };

  const handleGetGps = () => {
    if (!navigator.geolocation) {
      setSubmitError('Perangkat ini tidak mendukung pengambilan lokasi GPS.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setLatitude(lat);
        setLongitude(lng);
        setIdentitasValues((prev) => ({
          ...prev,
          koordinat: `${lat}, ${lng}`,
        }));
      },
      () => {
        setSubmitError('Gagal mengambil lokasi GPS. Pastikan izin lokasi browser aktif.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const togglePresetDoc = (docName: string) => {
    setDokumenList((prev) =>
      prev.includes(docName) ? prev.filter((d) => d !== docName) : [...prev, docName]
    );
  };

  const handleAddCustomDoc = () => {
    const trimmed = customDokumen.trim();
    if (!trimmed) return;
    if (!dokumenList.includes(trimmed)) {
      setDokumenList((prev) => [...prev, trimmed]);
    }
    setCustomDokumen('');
  };

  const updateChecklistItem = (
    babIdx: number,
    itemIdx: number,
    patch: Partial<ChecklistFormItem>
  ) => {
    setChecklistState((prev) =>
      prev.map((bab, bI) =>
        bI !== babIdx
          ? bab
          : {
              ...bab,
              items: bab.items.map((it, iI) => (iI === itemIdx ? { ...it, ...patch } : it)),
            }
      )
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentLoc) return;
    setSubmitError('');
    setSubmitting(true);

    try {
      const res = await fetch(`/api/pengawasan/mandiri/${encodeURIComponent(cleanToken)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pengawasan_id: currentLoc.id,
          pengisi_nama: pengisiNama,
          pengisi_jabatan: pengisiJabatan,
          pengisi_telepon: pengisiTelepon,
          catatan_perusahaan: catatanPerusahaan,
          latitude,
          longitude,
          identitas: identitasValues,
          dokumen_izin: dokumenList,
          checklist: checklistState,
          kepatuhan_bukti: Object.values(kepatuhanState).filter(
            (v) => v.status || v.bukti_url || v.catatan
          ),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSubmitError(json.error || 'Gagal menyimpan data Pra-Pengawasan.');
        setTimeout(() => errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 40);
        return;
      }

      setLocations((prev) =>
        prev.map((loc) =>
          loc.id === currentLoc.id
            ? {
                ...loc,
                pra_pengawasan_status: 'menunggu_validasi',
                pra_pengawasan: json.pra_pengawasan,
              }
            : loc
        )
      );
      setSubmitSuccess(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setSubmitError('Koneksi gagal saat mengirim data. Periksa jaringan internet lalu coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center px-4 py-16 gap-3 text-slate-700 bg-slate-50">
        <Loader2 size={32} className="animate-spin text-teal-700" aria-hidden="true" />
        <p className="text-sm font-bold">Memuat formulir Pra-Pengawasan Mandiri...</p>
      </div>
    );
  }

  if (loadError || !currentLoc) {
    return (
      <div className="min-h-dvh flex items-center justify-center px-4 py-12 bg-slate-50">
        <div className="max-w-md w-full bg-white border-2 border-red-300 rounded-2xl p-6 text-center space-y-3 shadow-sm">
          <AlertCircle size={32} className="text-red-700 mx-auto" aria-hidden="true" />
          <h1 className="text-lg font-black text-slate-900">Agenda Tidak Ditemukan</h1>
          <p className="text-sm text-slate-700">{loadError || 'Token agenda pengawasan tidak valid.'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-slate-50 py-6 px-3.5 sm:px-6 pb-20">
      <div className="max-w-3xl mx-auto space-y-4">
        <header className="bg-white border-2 border-slate-300 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-3.5">
            <img
              src="/BIDIDLH.png"
              alt="Logo BIDI DLH Kabupaten Sragen"
              width={48}
              height={48}
              className="w-12 h-12 rounded-xl border border-slate-200 object-contain bg-white p-0.5 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-teal-800">
                Dinas Lingkungan Hidup Kabupaten Sragen
              </p>
              <h1 className="text-lg sm:text-xl font-black text-slate-900 leading-tight">
                Formulir Pra-Pengawasan Mandiri
              </h1>
            </div>
            <span className="font-mono text-xs font-black px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-300 text-slate-900 shrink-0">
              {cleanToken}
            </span>
          </div>

          <p className="text-sm text-slate-700 border-t border-slate-200 pt-3 leading-relaxed">
            Diisi oleh perwakilan perusahaan, kegiatan usaha, atau fasyankes sebelum tindak lanjut lapangan. Tim pengawas DLH akan memvalidasi kesesuaian isian ini di lokasi melalui aplikasi lapangan.
          </p>

          {locations.length > 1 && (
            <div className="border-t border-slate-200 pt-3 space-y-2">
              <p className="text-xs font-black text-slate-700 uppercase tracking-wider">
                Pilih Lokasi Usaha ({locations.length} Lokasi):
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {locations.map((loc) => {
                  const active = loc.id === currentLoc.id;
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => handleSelectLocation(loc)}
                      className={`text-left p-3 rounded-xl border-2 transition-colors ${
                        active
                          ? 'bg-teal-50 border-teal-700'
                          : 'bg-white border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-xs text-slate-900 truncate">
                          {loc.nama_kegiatan || loc.nama_pemrakarsa}
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded shrink-0 ${
                            loc.is_final_bap
                              ? 'bg-emerald-100 text-emerald-900'
                              : loc.pra_pengawasan_status === 'menunggu_validasi'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {loc.is_final_bap
                            ? 'Tervalidasi'
                            : loc.pra_pengawasan_status === 'menunggu_validasi'
                              ? 'Sudah Diisi'
                              : 'Belum Diisi'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 truncate">{loc.kategori}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="bg-slate-50 border border-slate-300 rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-slate-500 font-bold block">Nama Kegiatan / Usaha</span>
              <span className="font-black text-slate-900 text-sm">
                {currentLoc.nama_kegiatan || '-'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 font-bold block">Pemrakarsa & Sektor</span>
              <span className="font-black text-slate-900 text-sm">
                {currentLoc.nama_pemrakarsa || '-'} ({currentLoc.kategori || 'Umum'})
              </span>
            </div>
            <div className="sm:col-span-2">
              <span className="text-slate-500 font-bold block">Alamat Lokasi</span>
              <span className="font-semibold text-slate-800">
                {currentLoc.alamat_lokasi || '-'}
              </span>
            </div>
          </div>
        </header>

        {submitSuccess && (
          <div
            role="status"
            aria-live="polite"
            className="bg-emerald-50 border-2 border-emerald-600 rounded-2xl p-5 flex items-start gap-3 text-emerald-950 shadow-sm"
          >
            <CheckCircle2 size={24} className="text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-base font-black">Data Pra-Pengawasan Berhasil Tersimpan</h2>
              <p className="text-sm font-medium leading-relaxed">
                Terima kasih. Isian mandiri dari pihak usaha sudah tercatat di server BIDI DLH dan siap divalidasi oleh tim pengawas melalui aplikasi Android DLH. Anda masih dapat memperbarui isian sebelum validasi tim pengawas selesai.
              </p>
            </div>
          </div>
        )}

        {currentLoc.is_final_bap && (
          <div className="bg-amber-50 border-2 border-amber-500 rounded-2xl p-5 space-y-1.5 text-amber-950">
            <div className="flex items-center gap-2 font-black text-base">
              <Lock size={19} aria-hidden="true" />
              <span>Isian Terkunci: Sudah Ditindaklanjuti</span>
            </div>
            <p className="text-sm font-medium">
              Formulir pengisian mandiri untuk lokasi ini sudah ditutup karena telah diproses lebih lanjut oleh petugas DLH.
            </p>
          </div>
        )}

        {submitError && (
          <div
            ref={errorRef}
            role="alert"
            className="bg-red-50 border-2 border-red-600 rounded-2xl p-4 flex items-start gap-3 text-red-950"
          >
            <AlertCircle size={20} className="text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span className="text-sm font-bold">{submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 1. IDENTITAS PENGISI MANDIRI */}
          <section className="bg-white border-2 border-slate-300 rounded-2xl p-5 shadow-sm space-y-3.5">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2.5">
              <Building2 size={18} className="text-teal-800 shrink-0" aria-hidden="true" />
              <h2 className="text-base font-black text-slate-900">
                1. Identitas Pengisi (Perwakilan Usaha / Fasyankes)
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="pra-pengisi-nama" className="block text-sm font-bold text-slate-900 mb-1">
                  Nama Pengisi
                </label>
                <input
                  id="pra-pengisi-nama"
                  type="text"
                  required
                  disabled={currentLoc.is_final_bap}
                  value={pengisiNama}
                  onChange={(e) => setPengisiNama(e.target.value)}
                  placeholder="Nama lengkap petugas/perwakilan"
                  className="w-full min-h-11 px-3.5 py-2 text-sm font-semibold text-slate-900 bg-white border-2 border-slate-400 rounded-xl focus:border-teal-700 disabled:bg-slate-100"
                />
              </div>

              <div>
                <label htmlFor="pra-pengisi-jabatan" className="block text-sm font-bold text-slate-900 mb-1">
                  Jabatan
                </label>
                <input
                  id="pra-pengisi-jabatan"
                  type="text"
                  required
                  disabled={currentLoc.is_final_bap}
                  value={pengisiJabatan}
                  onChange={(e) => setPengisiJabatan(e.target.value)}
                  placeholder="Contoh: Kepala IPAL / HSE / Direktur"
                  className="w-full min-h-11 px-3.5 py-2 text-sm font-semibold text-slate-900 bg-white border-2 border-slate-400 rounded-xl focus:border-teal-700 disabled:bg-slate-100"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="pra-pengisi-tel" className="block text-sm font-bold text-slate-900 mb-1">
                  Nomor WhatsApp / Telepon
                </label>
                <input
                  id="pra-pengisi-tel"
                  type="tel"
                  required
                  disabled={currentLoc.is_final_bap}
                  value={pengisiTelepon}
                  onChange={(e) => setPengisiTelepon(e.target.value)}
                  placeholder="0812..."
                  className="w-full min-h-11 px-3.5 py-2 text-sm font-semibold text-slate-900 bg-white border-2 border-slate-400 rounded-xl focus:border-teal-700 disabled:bg-slate-100"
                />
              </div>
            </div>
          </section>

          {/* 2. IDENTITAS & BATAS WILAYAH USAHA */}
          <section className="bg-white border-2 border-slate-300 rounded-2xl p-5 shadow-sm space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
              <div className="flex items-center gap-2">
                <MapPin size={18} className="text-teal-800 shrink-0" aria-hidden="true" />
                <h2 className="text-base font-black text-slate-900">
                  2. Data Identitas, Luas & Lokasi Usaha
                </h2>
              </div>
              {!currentLoc.is_final_bap && (
                <button
                  type="button"
                  onClick={handleGetGps}
                  className="min-h-10 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-600 text-sky-900 text-xs font-bold flex items-center gap-1.5"
                >
                  <MapPin size={14} aria-hidden="true" />
                  <span>{latitude !== null ? `${latitude}, ${longitude}` : 'Ambil Koordinat GPS'}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {currentLoc.identity_fields.map((field) => (
                <div key={field.key} className={field.multiline ? 'sm:col-span-2' : ''}>
                  <label htmlFor={`id-${field.key}`} className="block text-sm font-bold text-slate-900 mb-1">
                    {field.label}
                  </label>
                  {field.multiline ? (
                    <textarea
                      id={`id-${field.key}`}
                      rows={2}
                      disabled={currentLoc.is_final_bap}
                      value={identitasValues[field.key] || ''}
                      onChange={(e) =>
                        setIdentitasValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      placeholder={field.placeholder}
                      className="w-full px-3.5 py-2 text-sm font-semibold text-slate-900 bg-white border-2 border-slate-400 rounded-xl focus:border-teal-700 disabled:bg-slate-100"
                    />
                  ) : (
                    <input
                      id={`id-${field.key}`}
                      type="text"
                      disabled={currentLoc.is_final_bap}
                      value={identitasValues[field.key] || ''}
                      onChange={(e) =>
                        setIdentitasValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      placeholder={field.placeholder}
                      className="w-full min-h-11 px-3.5 py-2 text-sm font-semibold text-slate-900 bg-white border-2 border-slate-400 rounded-xl focus:border-teal-700 disabled:bg-slate-100"
                    />
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* 3. DATA OPERASIONAL & UTILITAS */}
          <section className="bg-white border-2 border-slate-300 rounded-2xl p-5 shadow-sm space-y-3.5">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2.5">
              <Wrench size={18} className="text-teal-800 shrink-0" aria-hidden="true" />
              <h2 className="text-base font-black text-slate-900">
                3. Data Operasional & Utilitas ({currentLoc.kategori || 'Umum'})
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {currentLoc.operational_fields.map((field) => (
                <div key={field.key} className={field.multiline ? 'sm:col-span-2' : ''}>
                  <label htmlFor={`op-${field.key}`} className="block text-sm font-bold text-slate-900 mb-1">
                    {field.label}
                  </label>
                  {field.multiline ? (
                    <textarea
                      id={`op-${field.key}`}
                      rows={2}
                      disabled={currentLoc.is_final_bap}
                      value={identitasValues[field.key] || ''}
                      onChange={(e) =>
                        setIdentitasValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      placeholder={field.placeholder}
                      className="w-full px-3.5 py-2 text-sm font-semibold text-slate-900 bg-white border-2 border-slate-400 rounded-xl focus:border-teal-700 disabled:bg-slate-100"
                    />
                  ) : (
                    <input
                      id={`op-${field.key}`}
                      type="text"
                      disabled={currentLoc.is_final_bap}
                      value={identitasValues[field.key] || ''}
                      onChange={(e) =>
                        setIdentitasValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      placeholder={field.placeholder}
                      className="w-full min-h-11 px-3.5 py-2 text-sm font-semibold text-slate-900 bg-white border-2 border-slate-400 rounded-xl focus:border-teal-700 disabled:bg-slate-100"
                    />
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* 4. DOKUMEN PERIZINAN YANG DIMILIKI */}
          <section className="bg-white border-2 border-slate-300 rounded-2xl p-5 shadow-sm space-y-3.5">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2.5">
              <FileCheck2 size={18} className="text-teal-800 shrink-0" aria-hidden="true" />
              <h2 className="text-base font-black text-slate-900">
                4. Dokumen Perizinan Lingkungan yang Dimiliki
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEFAULT_PERMIT_OPTIONS.map((permit) => {
                const checked = dokumenList.includes(permit);
                return (
                  <button
                    key={permit}
                    type="button"
                    disabled={currentLoc.is_final_bap}
                    onClick={() => togglePresetDoc(permit)}
                    className={`min-h-11 px-3.5 py-2 rounded-xl border-2 text-left text-xs font-bold transition-colors ${
                      checked
                        ? 'bg-emerald-50 border-emerald-700 text-emerald-950'
                        : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {checked ? '✓ ' : '+ '}
                    {permit}
                  </button>
                );
              })}
            </div>

            {!currentLoc.is_final_bap && (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customDokumen}
                  onChange={(e) => setCustomDokumen(e.target.value)}
                  placeholder="Tambah dokumen lain + nomor/tahun (opsional)..."
                  className="flex-1 min-h-11 px-3.5 py-2 text-sm font-semibold text-slate-900 bg-white border-2 border-slate-400 rounded-xl focus:border-teal-700"
                />
                <button
                  type="button"
                  onClick={handleAddCustomDoc}
                  className="min-h-11 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1"
                >
                  <Plus size={15} aria-hidden="true" />
                  <span>Tambah</span>
                </button>
              </div>
            )}

            {dokumenList.length > 0 && (
              <ul className="space-y-1.5 pt-1">
                {dokumenList.map((doc) => (
                  <li
                    key={doc}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-xs font-bold text-slate-900"
                  >
                    <span>{doc}</span>
                    {!currentLoc.is_final_bap && (
                      <button
                        type="button"
                        aria-label={`Hapus ${doc}`}
                        onClick={() => togglePresetDoc(doc)}
                        className="text-red-700 hover:text-red-900 p-1"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* 5. CHECKLIST PENGELOLAAN LINGKUNGAN MANDIRI */}
          <section className="space-y-4">
            {checklistState.map((bab, babIdx) => (
              <div
                key={bab.bab}
                className="bg-white border-2 border-slate-300 rounded-2xl overflow-hidden shadow-sm"
              >
                <div className="bg-slate-900 text-white px-5 py-3 flex items-center gap-2">
                  <ClipboardCheck size={17} aria-hidden="true" />
                  <h2 className="text-sm font-black uppercase tracking-wide">{bab.bab}</h2>
                </div>

                <div className="divide-y divide-slate-200 p-4 space-y-4">
                  {bab.items.map((item, itemIdx) => (
                    <div key={item.key} className={itemIdx > 0 ? 'pt-4' : ''}>
                      <p className="text-sm font-black text-slate-900 mb-2">
                        {item.no}. {item.point}
                      </p>

                      <div className="flex flex-wrap gap-2 mb-2.5">
                        {(['Ada', 'Tidak Ada', 'N/A'] as const).map((opt) => {
                          const selected = item.status_mandiri === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              disabled={currentLoc.is_final_bap}
                              onClick={() =>
                                updateChecklistItem(babIdx, itemIdx, { status_mandiri: opt })
                              }
                              className={`min-h-10 px-3.5 py-1.5 rounded-xl border-2 text-xs font-bold transition-colors ${
                                selected
                                  ? opt === 'Ada'
                                    ? 'bg-emerald-50 border-emerald-700 text-emerald-950'
                                    : opt === 'Tidak Ada'
                                      ? 'bg-red-50 border-red-700 text-red-950'
                                      : 'bg-amber-50 border-amber-700 text-amber-950'
                                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label
                            htmlFor={`cond-${item.key}`}
                            className="block text-xs font-bold text-slate-600 mb-1"
                          >
                            Uraian Kondisi Lapangan
                          </label>
                          <textarea
                            id={`cond-${item.key}`}
                            rows={2}
                            disabled={currentLoc.is_final_bap}
                            value={item.kondisi}
                            onChange={(e) =>
                              updateChecklistItem(babIdx, itemIdx, { kondisi: e.target.value })
                            }
                            placeholder="Jelaskan kondisi aktual saat ini..."
                            className="w-full px-3 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-400 rounded-xl focus:border-teal-700 disabled:bg-slate-100"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`ket-${item.key}`}
                            className="block text-xs font-bold text-slate-600 mb-1"
                          >
                            Keterangan Tambahan / Nomor Dokumen
                          </label>
                          <textarea
                            id={`ket-${item.key}`}
                            rows={2}
                            disabled={currentLoc.is_final_bap}
                            value={item.keterangan}
                            onChange={(e) =>
                              updateChecklistItem(babIdx, itemIdx, { keterangan: e.target.value })
                            }
                            placeholder="Catatan pendukung (opsional)..."
                            className="w-full px-3 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-400 rounded-xl focus:border-teal-700 disabled:bg-slate-100"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </section>

          {/* 6. KELENGKAPAN DOKUMEN & KEWAJIBAN LINGKUNGAN + UNGGAH BUKTI */}
          {(currentLoc.kepatuhan_catalog || []).length > 0 && (() => {
            const catalog = currentLoc.kepatuhan_catalog || [];
            const bidangOrder: Array<{ id: string; label: string }> = [];
            catalog.forEach((item) => {
              if (!bidangOrder.some((b) => b.id === item.bidang)) {
                bidangOrder.push({ id: item.bidang, label: item.bidang_label });
              }
            });
            const visibleItems = catalog.filter((item) => item.bidang === activeBidang);

            const handleUploadEvidence = async (itemKey: string, file: File) => {
              setUploadingKey(itemKey);
              setSubmitError('');
              try {
                const fd = new FormData();
                fd.append('file', file);
                fd.append('itemKey', itemKey);
                const res = await fetch(`/api/pengawasan/mandiri/${encodeURIComponent(cleanToken)}/upload`, {
                  method: 'POST',
                  body: fd,
                });
                const json = await res.json().catch(() => ({}));
                if (!res.ok || !json.url) {
                  throw new Error(json.error || 'Gagal mengunggah bukti.');
                }
                setKepatuhanState((prev) => ({
                  ...prev,
                  [itemKey]: {
                    ...(prev[itemKey] || { key: itemKey, status: 'Ada', catatan: '', bukti_url: '', bukti_nama: '' }),
                    status: prev[itemKey]?.status === 'Tidak Ada' ? 'Ada' : (prev[itemKey]?.status || 'Ada'),
                    bukti_url: json.url,
                    bukti_nama: json.name || file.name,
                  },
                }));
              } catch (err: any) {
                setSubmitError(err?.message || 'Gagal mengunggah file bukti.');
              } finally {
                setUploadingKey(null);
              }
            };

            const markAllBidangNA = () => {
              setKepatuhanState((prev) => {
                const next = { ...prev };
                visibleItems.forEach((item) => {
                  const cur = next[item.key] || { key: item.key, status: '', catatan: '', bukti_url: '', bukti_nama: '' };
                  next[item.key] = { ...cur, status: 'N/A' };
                });
                return next;
              });
            };

            return (
              <section className="bg-white border-2 border-slate-300 rounded-2xl p-5 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={18} className="text-teal-800 shrink-0" aria-hidden="true" />
                    <div>
                      <h2 className="text-base font-black text-slate-900">
                        6. Checklist Pemenuhan Kewajiban &amp; Unggah Bukti
                      </h2>
                      <p className="text-xs text-slate-600">
                        Pilih status ketersediaan setiap butir dan unggah file/foto bukti pendukung (PDF/JPG/PNG, maks 10 MB).
                      </p>
                    </div>
                  </div>
                </div>

                {/* Tab Bidang */}
                <div className="flex flex-wrap gap-2">
                  {bidangOrder.map((b) => {
                    const itemsInBidang = catalog.filter((it) => it.bidang === b.id);
                    const filledCount = itemsInBidang.filter((it) => kepatuhanState[it.key]?.status).length;
                    const active = activeBidang === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setActiveBidang(b.id)}
                        className={`px-3 py-2 rounded-xl border-2 text-xs font-bold transition-colors ${
                          active
                            ? 'bg-slate-900 border-slate-900 text-white'
                            : 'bg-slate-50 border-slate-300 text-slate-800 hover:bg-slate-100'
                        }`}
                      >
                        {b.label} ({filledCount}/{itemsInBidang.length})
                      </button>
                    );
                  })}
                </div>

                {!currentLoc.is_final_bap && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={markAllBidangNA}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-bold text-slate-700"
                    >
                      Tandai Semua di Bidang Ini N/A (Tidak Wajib)
                    </button>
                  </div>
                )}

                <div className="divide-y divide-slate-200 space-y-4">
                  {visibleItems.map((item, idx) => {
                    const val = kepatuhanState[item.key] || {
                      key: item.key,
                      status: '',
                      catatan: '',
                      bukti_url: '',
                      bukti_nama: '',
                    };
                    const isUploading = uploadingKey === item.key;

                    return (
                      <div key={item.key} className={idx > 0 ? 'pt-4' : ''}>
                        <p className="text-sm font-black text-slate-900 leading-snug">
                          {idx + 1}. {item.pertanyaan}
                        </p>
                        <p className="text-xs font-semibold text-teal-800 mt-1">
                          Bukti diminta: {item.bukti_diminta}
                        </p>

                        <div className="flex flex-wrap items-center gap-2 mt-2.5">
                          {(['Ada', 'Tidak Ada', 'N/A'] as const).map((opt) => {
                            const selected = val.status === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                disabled={currentLoc.is_final_bap}
                                onClick={() =>
                                  setKepatuhanState((prev) => ({
                                    ...prev,
                                    [item.key]: { ...val, status: opt },
                                  }))
                                }
                                className={`min-h-10 px-3.5 py-1.5 rounded-xl border-2 text-xs font-bold transition-colors ${
                                  selected
                                    ? opt === 'Ada'
                                      ? 'bg-emerald-50 border-emerald-700 text-emerald-950'
                                      : opt === 'Tidak Ada'
                                        ? 'bg-red-50 border-red-700 text-red-950'
                                        : 'bg-amber-50 border-amber-700 text-amber-950'
                                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}

                          {!currentLoc.is_final_bap && val.status !== 'N/A' && (
                            <label className="min-h-10 px-3.5 py-1.5 rounded-xl border-2 border-dashed border-sky-600 bg-sky-50 hover:bg-sky-100 text-sky-900 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                              {isUploading ? (
                                <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                              ) : (
                                <Upload size={14} aria-hidden="true" />
                              )}
                              <span>
                                {isUploading
                                  ? 'Mengunggah...'
                                  : val.bukti_url
                                    ? 'Ganti File Bukti'
                                    : 'Upload Bukti (PDF/Foto)'}
                              </span>
                              <input
                                type="file"
                                accept="image/*,application/pdf"
                                className="sr-only"
                                disabled={isUploading}
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) handleUploadEvidence(item.key, f);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          )}
                        </div>

                        {val.bukti_url && (
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-300 text-xs">
                            <span className="font-bold text-emerald-950 truncate">
                              File terunggah: {val.bukti_nama || 'Bukti Pendukung'}
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              <a
                                href={val.bukti_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-black text-emerald-800 hover:underline inline-flex items-center gap-1"
                              >
                                <span>Lihat</span>
                                <ExternalLink size={12} aria-hidden="true" />
                              </a>
                              {!currentLoc.is_final_bap && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setKepatuhanState((prev) => ({
                                      ...prev,
                                      [item.key]: { ...val, bukti_url: '', bukti_nama: '' },
                                    }))
                                  }
                                  className="text-red-700 font-bold hover:underline"
                                >
                                  Hapus
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        <input
                          type="text"
                          disabled={currentLoc.is_final_bap}
                          value={val.catatan}
                          onChange={(e) =>
                            setKepatuhanState((prev) => ({
                              ...prev,
                              [item.key]: { ...val, catatan: e.target.value },
                            }))
                          }
                          placeholder="Catatan singkat pemenuhan butir ini (opsional)..."
                          className="mt-2 w-full px-3 py-2 text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-300 rounded-xl focus:border-teal-700 disabled:bg-slate-100"
                        />
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })()}

          {/* 7. CATATAN TAMBAHAN & KIRIM */}
          <section className="bg-white border-2 border-slate-300 rounded-2xl p-5 shadow-sm space-y-3.5">
            <label htmlFor="pra-catatan" className="block text-sm font-black text-slate-900">
              Catatan Tambahan dari Perusahaan / Fasyankes (Opsional)
            </label>
            <textarea
              id="pra-catatan"
              rows={3}
              disabled={currentLoc.is_final_bap}
              value={catatanPerusahaan}
              onChange={(e) => setCatatanPerusahaan(e.target.value)}
              placeholder="Sampaikan kendala, jadwal pemeliharaan, atau catatan lain untuk tim pengawas..."
              className="w-full px-3.5 py-2.5 text-sm font-semibold text-slate-900 bg-white border-2 border-slate-400 rounded-xl focus:border-teal-700 disabled:bg-slate-100"
            />

            {!currentLoc.is_final_bap && (
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-12 px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:bg-slate-400 text-white font-black text-sm flex items-center justify-center gap-2 transition-colors shadow-sm"
              >
                {submitting ? (
                  <>
                    <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                    <span>Menyimpan Data Pra-Pengawasan...</span>
                  </>
                ) : (
                  <>
                    <Send size={18} aria-hidden="true" />
                    <span>
                      {currentLoc.pra_pengawasan_status === 'menunggu_validasi'
                        ? 'Perbarui Isian Pra-Pengawasan'
                        : 'Kirim Pra-Pengawasan Mandiri'}
                    </span>
                  </>
                )}
              </button>
            )}
          </section>
        </form>
      </div>
    </div>
  );
}
