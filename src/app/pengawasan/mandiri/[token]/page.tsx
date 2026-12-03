'use client';

import React, { use, useEffect, useState, useRef, useCallback, useMemo } from 'react';
import Image from 'next/image';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileCheck2,
  Loader2,
  Lock,
  MapPin,
  Minus,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { DEFAULT_PERMIT_OPTIONS } from '@/lib/checklist-perizinan';

interface FieldDef {
  key: string;
  label: string;
  placeholder: string;
  multiline?: boolean;
  currency?: boolean;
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

interface PraPengawasanRecord {
  pengisi_nama?: string;
  pengisi_jabatan?: string;
  pengisi_telepon?: string;
  catatan_perusahaan?: string;
  latitude?: number | null;
  longitude?: number | null;
  identitas?: Record<string, string>;
  dokumen_izin?: string[];
  checklist?: ChecklistFormBab[];
  kepatuhan_bukti?: KepatuhanValue[];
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
  pra_pengawasan: PraPengawasanRecord | null;
  identity_fields: FieldDef[];
  operational_fields: FieldDef[];
  checklist_template: ChecklistTemplateBab[];
  kepatuhan_catalog?: KepatuhanCatalogItem[];
}

function matchesPermitEntry(entry: string, permitName: string): boolean {
  return entry === permitName || entry.startsWith(`${permitName} (No. `);
}

function extractPermitNomor(entry: string, permitName: string): string {
  const prefix = `${permitName} (No. `;
  if (entry.startsWith(prefix) && entry.endsWith(')')) {
    return entry.slice(prefix.length, -1);
  }
  return '';
}

function formatPermitEntry(permitName: string, nomor: string): string {
  const cleaned = nomor.trim().replace(/^no\.?\s*/i, '');
  return cleaned ? `${permitName} (No. ${cleaned})` : permitName;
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
  const [customDokumenNomor, setCustomDokumenNomor] = useState('');
  const permitNomorRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [checklistState, setChecklistState] = useState<ChecklistFormBab[]>([]);
  const [kepatuhanState, setKepatuhanState] = useState<Record<string, KepatuhanValue>>({});
  const [activeBidang, setActiveBidang] = useState<string>('dokumen');
  const [kepatuhanFilter, setKepatuhanFilter] = useState<'semua' | 'belum' | 'perlu_bukti'>('semua');
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [uploadErrors, setUploadErrors] = useState<Record<string, string>>({});

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const errorRef = useRef<HTMLDivElement>(null);

  const hydrateLocationForm = useCallback((loc: LocationPayload) => {
    const pra = loc.pra_pengawasan;
    setSubmitError('');
    setSubmitSuccess(false);
    setUploadErrors({});
    setKepatuhanFilter('semua');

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
      const savedBab = praChecklist.find((sb) => sb.bab === bab.bab);
      return {
        bab: bab.bab,
        items: bab.items.map((item) => {
          const savedItem = savedBab?.items?.find(
            (si) => si.key === item.key || si.point === item.point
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
      const found = savedKepatuhan.find((s) => s.key === item.key);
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
  }, []);

  const loadLocations = useCallback(async () => {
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
      setLocations(locs);
      if (locs.length > 0) {
        const firstPending = locs.find((l) => !l.is_final_bap) || locs[0];
        setSelectedLocId(firstPending.id);
        hydrateLocationForm(firstPending);
      }
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'Gagal memuat formulir Pra-Pengawasan.');
    } finally {
      setLoading(false);
    }
  }, [cleanToken, hydrateLocationForm]);

  useEffect(() => {
    loadLocations();
  }, [loadLocations]);

  const currentLoc = locations.find((l) => l.id === selectedLocId) || null;

  const progressStats = useMemo(() => {
    const totalChecklist = checklistState.reduce((acc, bab) => acc + bab.items.length, 0);
    const filledChecklist = checklistState.reduce(
      (acc, bab) => acc + bab.items.filter((it) => Boolean(it.status_mandiri)).length,
      0
    );
    const catalog = currentLoc?.kepatuhan_catalog || [];
    const totalKepatuhan = catalog.length;
    const filledKepatuhan = catalog.filter((it) => Boolean(kepatuhanState[it.key]?.status)).length;
    const uploadedFiles = catalog.filter((it) => Boolean(kepatuhanState[it.key]?.bukti_url)).length;
    return {
      totalChecklist,
      filledChecklist,
      totalKepatuhan,
      filledKepatuhan,
      uploadedFiles,
    };
  }, [checklistState, currentLoc, kepatuhanState]);

  const completeness = useMemo(() => {
    const telCleaned = pengisiTelepon.trim().replace(/[\s\-().]/g, '');
    const missingPengisi =
      pengisiNama.trim().length < 2 ||
      pengisiJabatan.trim().length < 2 ||
      !/^\+?\d{8,20}$/.test(telCleaned);

    const missingIdentity = (currentLoc?.identity_fields || []).filter(
      (f) => !(identitasValues[f.key] || '').trim()
    ).length;

    const missingOperational = (currentLoc?.operational_fields || []).filter(
      (f) => !(identitasValues[f.key] || '').trim()
    ).length;

    const missingChecklist = progressStats.totalChecklist - progressStats.filledChecklist;
    const missingKepatuhan = progressStats.totalKepatuhan - progressStats.filledKepatuhan;

    const firstIncompleteItem = (currentLoc?.kepatuhan_catalog || []).find(
      (it) => !kepatuhanState[it.key]?.status
    );

    const isAllFilled =
      !missingPengisi &&
      missingIdentity === 0 &&
      missingOperational === 0 &&
      missingChecklist === 0 &&
      missingKepatuhan === 0;

    return {
      missingPengisi,
      missingIdentity,
      missingOperational,
      missingChecklist,
      missingKepatuhan,
      firstIncompleteBidang: firstIncompleteItem?.bidang || null,
      isAllFilled,
    };
  }, [
    pengisiNama,
    pengisiJabatan,
    pengisiTelepon,
    currentLoc,
    identitasValues,
    progressStats,
    kepatuhanState,
  ]);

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
    setDokumenList((prev) => {
      const exists = prev.some((d) => matchesPermitEntry(d, docName));
      if (exists) {
        return prev.filter((d) => !matchesPermitEntry(d, docName));
      }
      setTimeout(() => {
        permitNomorRefs.current[docName]?.focus();
      }, 30);
      return [...prev, docName];
    });
  };

  const updatePresetDocNomor = (docName: string, rawNomor: string) => {
    setDokumenList((prev) => {
      const nextVal = rawNomor.length > 0 ? `${docName} (No. ${rawNomor})` : docName;
      let replaced = false;
      const updated = prev.map((d) => {
        if (matchesPermitEntry(d, docName)) {
          replaced = true;
          return nextVal;
        }
        return d;
      });
      return replaced ? updated : [...updated, nextVal];
    });
  };

  const handleAddCustomDoc = () => {
    const trimmedName = customDokumen.trim();
    if (!trimmedName) return;
    const formatted = formatPermitEntry(trimmedName, customDokumenNomor);
    if (!dokumenList.includes(formatted)) {
      setDokumenList((prev) => [...prev, formatted]);
    }
    setCustomDokumen('');
    setCustomDokumenNomor('');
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
    if (!completeness.isAllFilled) {
      setSubmitError('Lengkapi seluruh kolom dan checklist di semua bagian terlebih dahulu sebelum mengirim.');
      setTimeout(() => errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 40);
      return;
    }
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
      <main className="min-h-dvh flex flex-col items-center justify-center px-4 py-16 gap-3 text-slate-800">
        <div role="status" className="bg-white border border-slate-300 rounded-2xl px-6 py-8 shadow-sm text-center space-y-3 max-w-sm w-full">
          <Loader2 size={28} className="animate-spin text-teal-700 mx-auto" aria-hidden="true" />
          <p className="text-sm font-bold text-slate-900">Memuat Formulir Pra-Pengawasan</p>
          <p className="text-xs text-slate-600">Menyiapkan data lokasi dan daftar periksa untuk token {cleanToken}...</p>
        </div>
      </main>
    );
  }

  if (loadError || !currentLoc) {
    return (
      <main className="min-h-dvh flex items-center justify-center px-4 py-12">
        <div role="alert" className="max-w-md w-full bg-white border border-red-300 rounded-2xl p-6 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center mx-auto">
            <AlertCircle size={24} aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-black text-slate-900">Agenda Tidak Ditemukan</h1>
            <p className="text-sm text-slate-700">{loadError || 'Token agenda pengawasan tidak valid atau sudah tidak aktif.'}</p>
          </div>
          <button
            type="button"
            onClick={loadLocations}
            className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-colors"
          >
            <RefreshCw size={15} aria-hidden="true" />
            <span>Coba Muat Ulang</span>
          </button>
        </div>
      </main>
    );
  }

  const sectionAnchors = [
    { href: '#bagian-pengisi', label: '1. Pengisi' },
    { href: '#bagian-lokasi', label: '2. Identitas & GPS' },
    { href: '#bagian-operasional', label: '3. Operasional' },
    { href: '#bagian-izin', label: '4. Izin' },
    { href: '#bagian-pemeriksaan', label: '5. Pemeriksaan' },
    ...((currentLoc.kepatuhan_catalog || []).length > 0
      ? [{ href: '#bagian-bukti', label: '6. Bukti Kewajiban' }]
      : []),
    { href: '#bagian-kirim', label: 'Kirim' },
  ];

  const getOptionIcon = (opt: 'Ada' | 'Tidak Ada' | 'N/A') => {
    if (opt === 'Ada') return <Check size={14} aria-hidden="true" />;
    if (opt === 'Tidak Ada') return <X size={14} aria-hidden="true" />;
    return <Minus size={14} aria-hidden="true" />;
  };

  return (
    <div className="min-h-dvh py-5 sm:py-8 px-3.5 sm:px-6 pb-20">
      <main className="max-w-3xl mx-auto space-y-5 font-sans">
        <header className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <Image
                src="/BIDIDLH.png"
                alt="Logo BIDI DLH Kabupaten Sragen"
                width={48}
                height={48}
                priority
                className="w-12 h-12 rounded-xl border border-slate-200 object-contain bg-white p-0.5 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-teal-800">
                  Dinas Lingkungan Hidup Kabupaten Sragen
                </p>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 leading-tight tracking-tight">
                  Formulir Pra-Pengawasan Mandiri
                </h1>
              </div>
            </div>
            <span className="font-mono text-xs font-bold px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-300 text-slate-900 shrink-0 tabular-nums">
              Token: {cleanToken}
            </span>
          </div>

          <p className="text-sm text-slate-700 border-t border-slate-200 pt-3.5 leading-relaxed">
            Diisi oleh perwakilan perusahaan, kegiatan usaha, atau fasyankes sebelum kunjungan lapangan. Seluruh bagian wajib dilengkapi; jika tidak ada data, berikan &lsquo; - &rsquo; (tanpa tanda petik).
          </p>

          {locations.length > 1 && (
            <div className="border-t border-slate-200 pt-3.5 space-y-2.5">
              <p className="text-xs font-bold text-slate-800">
                Pilih Lokasi Usaha ({locations.length} Lokasi Terdaftar):
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {locations.map((loc) => {
                  const active = loc.id === currentLoc.id;
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleSelectLocation(loc)}
                      className={`text-left p-3.5 min-h-[44px] rounded-xl border transition-colors ${
                        active
                          ? 'bg-teal-50 border-teal-700 ring-1 ring-teal-700'
                          : 'bg-white border-slate-400 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-xs text-slate-900 break-words">
                          {loc.nama_kegiatan || loc.nama_pemrakarsa}
                        </span>
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded shrink-0 ${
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
                      <p className="text-xs text-slate-600 mt-1">{loc.kategori}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Ringkasan Identitas Objek */}
          <dl className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="text-slate-600 font-semibold">Nama Kegiatan / Usaha</dt>
              <dd className="font-bold text-slate-900 text-sm mt-0.5 break-words">
                {currentLoc.nama_kegiatan || '-'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-600 font-semibold">Pemrakarsa &amp; Sektor</dt>
              <dd className="font-bold text-slate-900 text-sm mt-0.5 break-words">
                {currentLoc.nama_pemrakarsa || '-'} ({currentLoc.kategori || 'Umum'})
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-slate-600 font-semibold">Alamat Lokasi</dt>
              <dd className="font-semibold text-slate-800 mt-0.5 break-words">
                {currentLoc.alamat_lokasi || '-'}
              </dd>
            </div>
          </dl>

          {/* Ringkasan Kemajuan Nyata & Lompat Bagian */}
          <div className="border-t border-slate-200 pt-3.5 space-y-3">
            <div className="flex flex-wrap gap-3 text-xs font-bold text-slate-700 tabular-nums">
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200">
                Pemeriksaan Lapangan: {progressStats.filledChecklist}/{progressStats.totalChecklist} terisi
              </span>
              {progressStats.totalKepatuhan > 0 && (
                <span className="px-2.5 py-1 rounded-lg bg-teal-50 text-teal-900 border border-teal-200">
                  Kewajiban &amp; Bukti: {progressStats.filledKepatuhan}/{progressStats.totalKepatuhan} dijawab · {progressStats.uploadedFiles} file terunggah
                </span>
              )}
            </div>

            <nav aria-label="Navigasi bagian formulir" className="flex flex-wrap items-center gap-1.5">
              {sectionAnchors.map((sec) => (
                <a
                  key={sec.href}
                  href={sec.href}
                  className="px-3 min-h-[44px] inline-flex items-center rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors"
                >
                  {sec.label}
                </a>
              ))}
            </nav>
          </div>
        </header>

        {submitSuccess && (
          <div
            role="status"
            aria-live="polite"
            className="bg-emerald-50 border border-emerald-700 rounded-2xl p-5 flex items-start gap-3 text-emerald-950 shadow-sm"
          >
            <CheckCircle2 size={22} className="text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-base font-bold">Data Pra-Pengawasan Berhasil Tersimpan</h2>
              <p className="text-sm leading-relaxed">
                Isian mandiri pihak usaha sudah tercatat di server BIDI DLH untuk diverifikasi tim pengawas. Anda masih dapat memperbarui isian sebelum validasi lapangan selesai.
              </p>
            </div>
          </div>
        )}

        {currentLoc.is_final_bap && (
          <div className="bg-amber-50 border border-amber-600 rounded-2xl p-5 space-y-1.5 text-amber-950">
            <div className="flex items-center gap-2 font-bold text-base">
              <Lock size={18} aria-hidden="true" />
              <span>Isian Terkunci: Sudah Ditindaklanjuti</span>
            </div>
            <p className="text-sm">
              Formulir pengisian mandiri untuk lokasi ini sudah ditutup karena telah diproses oleh tim pengawas DLH.
            </p>
          </div>
        )}

        {submitError && (
          <div
            ref={errorRef}
            role="alert"
            className="bg-red-50 border border-red-600 rounded-2xl p-4 flex items-start gap-3 text-red-950"
          >
            <AlertCircle size={20} className="text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span className="text-sm font-bold">{submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 1. IDENTITAS PENGISI MANDIRI */}
          <section id="bagian-pengisi" className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-200 pb-3">
              <Building2 size={18} className="text-teal-700 shrink-0" aria-hidden="true" />
              <h2 className="text-base font-bold text-slate-900">
                1. Identitas Pengisi (Perwakilan Usaha / Fasyankes)
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pra-pengisi-nama" className="block text-sm font-bold text-slate-900 mb-1.5">
                  Nama Pengisi
                </label>
                <input
                  id="pra-pengisi-nama"
                  type="text"
                  required
                  disabled={currentLoc.is_final_bap}
                  value={pengisiNama}
                  onChange={(e) => setPengisiNama(e.target.value)}
                  placeholder="Nama lengkap petugas atau perwakilan"
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-600 bg-white border border-slate-500 rounded-xl focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15 disabled:bg-slate-100"
                />
              </div>

              <div>
                <label htmlFor="pra-pengisi-jabatan" className="block text-sm font-bold text-slate-900 mb-1.5">
                  Jabatan
                </label>
                <input
                  id="pra-pengisi-jabatan"
                  type="text"
                  required
                  disabled={currentLoc.is_final_bap}
                  value={pengisiJabatan}
                  onChange={(e) => setPengisiJabatan(e.target.value)}
                  placeholder="Contoh: Penanggung Jawab IPAL / HSE"
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-600 bg-white border border-slate-500 rounded-xl focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15 disabled:bg-slate-100"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="pra-pengisi-tel" className="block text-sm font-bold text-slate-900 mb-1.5">
                  Nomor WhatsApp / Telepon
                </label>
                <input
                  id="pra-pengisi-tel"
                  type="tel"
                  required
                  disabled={currentLoc.is_final_bap}
                  value={pengisiTelepon}
                  onChange={(e) => setPengisiTelepon(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-600 bg-white border border-slate-500 rounded-xl focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15 disabled:bg-slate-100"
                />
              </div>
            </div>
          </section>

          {/* 2. IDENTITAS & BATAS WILAYAH USAHA */}
          <section id="bagian-lokasi" className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 pb-3">
              <div>
                <div className="flex items-center gap-2.5">
                  <MapPin size={18} className="text-teal-700 shrink-0" aria-hidden="true" />
                  <h2 className="text-base font-bold text-slate-900">
                    2. Data Identitas, Luas &amp; Lokasi Usaha
                  </h2>
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  Seluruh kolom wajib diisi. Jika tidak ada data, berikan &lsquo; - &rsquo; (tanpa tanda petik).
                </p>
              </div>
              {!currentLoc.is_final_bap && (
                <button
                  type="button"
                  onClick={handleGetGps}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-700 text-teal-900 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <MapPin size={14} aria-hidden="true" />
                  <span className="tabular-nums">
                    {latitude !== null ? `${latitude}, ${longitude}` : 'Ambil Koordinat GPS'}
                  </span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {currentLoc.identity_fields.map((field) => (
                <div key={field.key} className={field.multiline ? 'sm:col-span-2' : ''}>
                  <label htmlFor={`id-${field.key}`} className="block text-sm font-bold text-slate-900 mb-1.5">
                    {field.label}
                  </label>
                  {field.multiline ? (
                    <textarea
                      id={`id-${field.key}`}
                      rows={2}
                      required
                      disabled={currentLoc.is_final_bap}
                      value={identitasValues[field.key] || ''}
                      onChange={(e) =>
                        setIdentitasValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      placeholder={field.placeholder}
                      className="w-full px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-600 bg-white border border-slate-500 rounded-xl focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15 disabled:bg-slate-100"
                    />
                  ) : field.currency ? (
                    <div className="flex items-center bg-white border border-slate-500 rounded-xl focus-within:border-teal-700 focus-within:ring-2 focus-within:ring-teal-700/15 overflow-hidden">
                      <span className="px-3 py-2 text-xs font-bold text-slate-700 bg-slate-100 border-r border-slate-300 select-none">
                        Rp
                      </span>
                      <input
                        id={`id-${field.key}`}
                        type="text"
                        inputMode="numeric"
                        required
                        disabled={currentLoc.is_final_bap}
                        value={identitasValues[field.key] || ''}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw.trim() === '-') {
                            setIdentitasValues((prev) => ({ ...prev, [field.key]: '-' }));
                            return;
                          }
                          const digits = raw.replace(/\D/g, '');
                          const formatted = digits
                            ? new Intl.NumberFormat('id-ID').format(Number(digits))
                            : '';
                          setIdentitasValues((prev) => ({ ...prev, [field.key]: formatted }));
                        }}
                        placeholder={field.placeholder}
                        className="flex-1 min-w-0 min-h-[44px] px-3 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-600 bg-white focus:outline-none disabled:bg-slate-100 tabular-nums"
                      />
                    </div>
                  ) : (
                    <input
                      id={`id-${field.key}`}
                      type="text"
                      required
                      disabled={currentLoc.is_final_bap}
                      value={identitasValues[field.key] || ''}
                      onChange={(e) =>
                        setIdentitasValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      placeholder={field.placeholder}
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-600 bg-white border border-slate-500 rounded-xl focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15 disabled:bg-slate-100"
                    />
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* 3. DATA OPERASIONAL & UTILITAS */}
          <section id="bagian-operasional" className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
            <div className="border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5">
                <Wrench size={18} className="text-teal-700 shrink-0" aria-hidden="true" />
                <h2 className="text-base font-bold text-slate-900">
                  3. Data Operasional &amp; Utilitas ({currentLoc.kategori || 'Umum'})
                </h2>
              </div>
              <p className="text-xs text-slate-600 mt-1">
                Seluruh kolom wajib diisi. Jika tidak ada data, berikan &lsquo; - &rsquo; (tanpa tanda petik).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {currentLoc.operational_fields.map((field) => (
                <div key={field.key} className={field.multiline ? 'sm:col-span-2' : ''}>
                  <label htmlFor={`op-${field.key}`} className="block text-sm font-bold text-slate-900 mb-1.5">
                    {field.label}
                  </label>
                  {field.multiline ? (
                    <textarea
                      id={`op-${field.key}`}
                      rows={2}
                      required
                      disabled={currentLoc.is_final_bap}
                      value={identitasValues[field.key] || ''}
                      onChange={(e) =>
                        setIdentitasValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      placeholder={field.placeholder}
                      className="w-full px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-600 bg-white border border-slate-500 rounded-xl focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15 disabled:bg-slate-100"
                    />
                  ) : (
                    <input
                      id={`op-${field.key}`}
                      type="text"
                      required
                      disabled={currentLoc.is_final_bap}
                      value={identitasValues[field.key] || ''}
                      onChange={(e) =>
                        setIdentitasValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      placeholder={field.placeholder}
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-600 bg-white border border-slate-500 rounded-xl focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15 disabled:bg-slate-100"
                    />
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* 4. DOKUMEN PERIZINAN YANG DIMILIKI */}
          <section id="bagian-izin" className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5">
                <FileCheck2 size={18} className="text-teal-700 shrink-0" aria-hidden="true" />
                <h2 className="text-base font-bold text-slate-900">
                  4. Dokumen Perizinan Lingkungan yang Dimiliki
                </h2>
              </div>
              <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-teal-50 text-teal-900 border border-teal-200 tabular-nums">
                {dokumenList.length} dokumen dipilih
              </span>
            </div>

            <p className="text-xs text-slate-700 leading-relaxed">
              Pilih dokumen yang dimiliki lalu isi nomor dan tahun suratnya pada kolom yang muncul.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-start">
              {DEFAULT_PERMIT_OPTIONS.map((permit, idx) => {
                const matchedEntry = dokumenList.find((d) => matchesPermitEntry(d, permit));
                const checked = Boolean(matchedEntry);
                const nomorVal = matchedEntry ? extractPermitNomor(matchedEntry, permit) : '';
                const inputId = `permit-nomor-${idx}`;

                return (
                  <div
                    key={permit}
                    className={`rounded-xl border transition-colors ${
                      checked
                        ? 'bg-teal-50/70 border-teal-700'
                        : 'bg-white border-slate-400 hover:bg-slate-50'
                    }`}
                  >
                    <button
                      type="button"
                      aria-pressed={checked}
                      disabled={currentLoc.is_final_bap}
                      onClick={() => togglePresetDoc(permit)}
                      className="w-full min-h-[44px] px-3.5 py-2.5 text-left text-xs font-bold text-slate-900 inline-flex items-center gap-2 rounded-xl"
                    >
                      {checked ? (
                        <Check size={15} className="text-teal-700 shrink-0" aria-hidden="true" />
                      ) : (
                        <Plus size={15} className="text-slate-600 shrink-0" aria-hidden="true" />
                      )}
                      <span className="break-words">{permit}</span>
                    </button>

                    {checked && (
                      <div className="px-3.5 pb-3 pt-2 border-t border-teal-200 space-y-1.5">
                        <label htmlFor={inputId} className="block text-xs font-bold text-slate-800">
                          Nomor &amp; Tahun Dokumen<span className="sr-only"> {permit}</span>
                        </label>
                        <div className="flex items-center bg-white border border-slate-500 rounded-lg focus-within:border-teal-700 focus-within:ring-2 focus-within:ring-teal-700/15 overflow-hidden">
                          <span className="px-2.5 py-2 text-xs font-bold text-slate-700 bg-slate-100 border-r border-slate-300 select-none">
                            No.
                          </span>
                          <input
                            ref={(el) => {
                              permitNomorRefs.current[permit] = el;
                            }}
                            id={inputId}
                            type="text"
                            disabled={currentLoc.is_final_bap}
                            value={nomorVal}
                            onChange={(e) => updatePresetDocNomor(permit, e.target.value)}
                            placeholder="Contoh: 660/123/2025 (opsional)"
                            className="flex-1 min-w-0 min-h-[40px] px-2.5 py-1.5 text-xs font-medium text-slate-900 placeholder:text-slate-600 bg-white focus:outline-none disabled:bg-slate-100"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {!currentLoc.is_final_bap && (
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_220px_auto] gap-2 pt-1">
                <div>
                  <label htmlFor="pra-custom-doc" className="sr-only">
                    Nama dokumen perizinan lainnya
                  </label>
                  <input
                    id="pra-custom-doc"
                    type="text"
                    value={customDokumen}
                    onChange={(e) => setCustomDokumen(e.target.value)}
                    placeholder="Nama dokumen perizinan lainnya..."
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-600 bg-white border border-slate-500 rounded-xl focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
                <div>
                  <label htmlFor="pra-custom-doc-nomor" className="sr-only">
                    Nomor dan tahun dokumen lainnya
                  </label>
                  <input
                    id="pra-custom-doc-nomor"
                    type="text"
                    value={customDokumenNomor}
                    onChange={(e) => setCustomDokumenNomor(e.target.value)}
                    placeholder="Nomor / tahun (opsional)"
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-600 bg-white border border-slate-500 rounded-xl focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddCustomDoc}
                  className="min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
                >
                  <Plus size={15} aria-hidden="true" />
                  <span>Tambah Dokumen</span>
                </button>
              </div>
            )}

            {dokumenList.length > 0 && (
              <ul className="space-y-2 pt-1">
                {dokumenList.map((doc) => (
                  <li
                    key={doc}
                    className="flex items-center justify-between gap-2 pl-3.5 pr-1.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900"
                  >
                    <span className="break-words">{doc}</span>
                    {!currentLoc.is_final_bap && (
                      <button
                        type="button"
                        aria-label={`Hapus ${doc}`}
                        onClick={() => setDokumenList((prev) => prev.filter((d) => d !== doc))}
                        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-red-700 hover:bg-red-50 rounded-lg shrink-0 transition-colors"
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* 5. CHECKLIST PENGELOLAAN LINGKUNGAN MANDIRI */}
          <section id="bagian-pemeriksaan" className="space-y-4">
            {checklistState.map((bab, babIdx) => {
              const babFilled = bab.items.filter((it) => Boolean(it.status_mandiri)).length;
              return (
                <div
                  key={bab.bab}
                  className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm"
                >
                  <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 min-w-0">
                      <ClipboardCheck size={17} className="shrink-0" aria-hidden="true" />
                      <h2 className="text-sm font-bold tracking-tight break-words">
                        {bab.bab.replace(/^\d+\.\s*/, '')}
                      </h2>
                    </div>
                    <span className="text-xs font-semibold text-slate-200 tabular-nums shrink-0">
                      {babFilled}/{bab.items.length} terisi
                    </span>
                  </div>

                  <div className="divide-y divide-slate-200 px-5 py-2">
                    {bab.items.map((item) => (
                      <div key={item.key} className="py-4 space-y-3">
                        <p className="text-sm font-bold text-slate-900 leading-snug">
                          {item.no}. {item.point}
                        </p>

                        <div className="flex flex-wrap gap-2">
                          {(['Ada', 'Tidak Ada', 'N/A'] as const).map((opt) => {
                            const selected = item.status_mandiri === opt;
                            const itemIdx = bab.items.findIndex((x) => x.key === item.key);
                            return (
                              <button
                                key={opt}
                                type="button"
                                aria-pressed={selected}
                                disabled={currentLoc.is_final_bap}
                                onClick={() =>
                                  updateChecklistItem(babIdx, itemIdx, { status_mandiri: opt })
                                }
                                className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                                  selected
                                    ? opt === 'Ada'
                                      ? 'bg-emerald-50 border-emerald-700 text-emerald-950'
                                      : opt === 'Tidak Ada'
                                        ? 'bg-red-50 border-red-700 text-red-950'
                                        : 'bg-amber-50 border-amber-700 text-amber-950'
                                    : 'bg-white border-slate-400 text-slate-800 hover:bg-slate-50'
                                }`}
                              >
                                {selected && getOptionIcon(opt)}
                                <span>{opt}</span>
                              </button>
                            );
                          })}
                        </div>

                        <div>
                          <label
                            htmlFor={`ket-${item.key}`}
                            className="block text-xs font-bold text-slate-700 mb-1"
                          >
                            Keterangan
                          </label>
                          <textarea
                            id={`ket-${item.key}`}
                            rows={2}
                            disabled={currentLoc.is_final_bap}
                            value={item.keterangan}
                            onChange={(e) => {
                              const itemIdx = bab.items.findIndex((x) => x.key === item.key);
                              updateChecklistItem(babIdx, itemIdx, { keterangan: e.target.value });
                            }}
                            placeholder="Tambahkan keterangan pendukung (opsional)..."
                            className="w-full px-3 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-600 bg-white border border-slate-500 rounded-xl focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15 disabled:bg-slate-100"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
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
            const bidangItems = catalog.filter((item) => item.bidang === activeBidang);
            const visibleItems = bidangItems.filter((item) => {
              const v = kepatuhanState[item.key];
              if (kepatuhanFilter === 'belum') return !v?.status;
              if (kepatuhanFilter === 'perlu_bukti') return v?.status === 'Ada' && !v?.bukti_url;
              return true;
            });

            const handleUploadEvidence = async (itemKey: string, file: File) => {
              setUploadingKey(itemKey);
              setUploadErrors((prev) => {
                const next = { ...prev };
                delete next[itemKey];
                return next;
              });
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
              } catch (err: unknown) {
                setUploadErrors((prev) => ({
                  ...prev,
                  [itemKey]: err instanceof Error ? err.message : 'Gagal mengunggah file bukti.',
                }));
              } finally {
                setUploadingKey(null);
              }
            };

            const markAllBidangNA = () => {
              setKepatuhanState((prev) => {
                const next = { ...prev };
                bidangItems.forEach((item) => {
                  const cur = next[item.key] || { key: item.key, status: '', catatan: '', bukti_url: '', bukti_nama: '' };
                  next[item.key] = { ...cur, status: 'N/A' };
                });
                return next;
              });
            };

            return (
              <section id="bagian-bukti" className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                <div className="p-5 sm:p-6 border-b border-slate-200 space-y-4">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck size={20} className="text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        6. Checklist Pemenuhan Kewajiban &amp; Unggah Bukti
                      </h2>
                      <p className="text-xs text-slate-700 mt-0.5 leading-relaxed">
                        Pilih status ketersediaan setiap butir dan unggah file atau foto bukti pendukung (PDF, JPG, atau PNG, maksimal 10 MB).
                      </p>
                    </div>
                  </div>

                  {/* Tab Bidang (Grid Seragam) */}
                  <div
                    role="tablist"
                    aria-label="Kategori bidang kepatuhan"
                    className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2"
                  >
                    {bidangOrder.map((b, bIdx) => {
                      const itemsInBidang = catalog.filter((it) => it.bidang === b.id);
                      const filledCount = itemsInBidang.filter((it) => kepatuhanState[it.key]?.status).length;
                      const isDone = itemsInBidang.length > 0 && filledCount === itemsInBidang.length;
                      const active = activeBidang === b.id;
                      const cleanTitle = b.label.replace(/^\d+\.\s*/, '');

                      return (
                        <button
                          key={b.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setActiveBidang(b.id)}
                          className={`h-full min-h-[74px] p-3 rounded-xl border text-left flex flex-col justify-between gap-2 transition-colors ${
                            active
                              ? 'bg-slate-900 border-slate-900 text-white'
                              : isDone
                                ? 'bg-teal-50 border-teal-700 text-slate-900 hover:bg-teal-100/70'
                                : 'bg-slate-50 border-slate-300 text-slate-900 hover:bg-slate-100'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5 w-full">
                            <span
                              className={`text-[11px] font-bold inline-flex items-center gap-1 ${
                                active ? 'text-slate-300' : isDone ? 'text-teal-800' : 'text-slate-600'
                              }`}
                            >
                              {isDone && <Check size={12} aria-hidden="true" />}
                              <span>Bidang {bIdx + 1}</span>
                            </span>
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded tabular-nums ${
                                active
                                  ? 'bg-white/15 text-white'
                                  : isDone
                                    ? 'bg-teal-700 text-white'
                                    : 'bg-slate-200 text-slate-800'
                              }`}
                            >
                              {filledCount}/{itemsInBidang.length}
                            </span>
                          </div>
                          <span className="text-xs font-bold leading-snug break-words">
                            {cleanTitle}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Filter Status Cepat & Aksi Massal */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Saring daftar butir">
                      {([
                        { id: 'semua', label: `Semua (${bidangItems.length})` },
                        { id: 'belum', label: 'Belum Diisi' },
                        { id: 'perlu_bukti', label: 'Belum Unggah File' },
                      ] as const).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          aria-pressed={kepatuhanFilter === f.id}
                          onClick={() => setKepatuhanFilter(f.id)}
                          className={`min-h-[44px] px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors tabular-nums ${
                            kepatuhanFilter === f.id
                              ? 'bg-teal-50 border-teal-700 text-teal-900'
                              : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    {!currentLoc.is_final_bap && (
                      <button
                        type="button"
                        onClick={markAllBidangNA}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-bold text-slate-800 transition-colors"
                      >
                        Tandai Bidang Ini N/A
                      </button>
                    )}
                  </div>
                </div>

                {visibleItems.length === 0 ? (
                  <div className="p-8 text-center space-y-2.5">
                    <p className="text-sm font-bold text-slate-900">
                      Tidak ada butir pada filter ini
                    </p>
                    <p className="text-xs text-slate-700">
                      Semua butir di bidang ini sudah memenuhi kondisi filter yang dipilih.
                    </p>
                    <button
                      type="button"
                      onClick={() => setKepatuhanFilter('semua')}
                      className="inline-flex items-center px-4 min-h-[44px] rounded-xl bg-slate-900 text-white text-xs font-bold"
                    >
                      Tampilkan Semua Butir
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 px-5 sm:px-6">
                    {visibleItems.map((item, idx) => {
                      const val = kepatuhanState[item.key] || {
                        key: item.key,
                        status: '',
                        catatan: '',
                        bukti_url: '',
                        bukti_nama: '',
                      };
                      const isUploading = uploadingKey === item.key;
                      const itemUploadError = uploadErrors[item.key];
                      const needsProofUpload = val.status === 'Ada' && !val.bukti_url;

                      return (
                        <div key={item.key} className="py-5 space-y-3">
                          <div className="space-y-1.5">
                            <p className="text-sm font-bold text-slate-900 leading-snug">
                              {idx + 1}. {item.pertanyaan}
                            </p>
                            <p className="inline-block text-xs font-semibold text-teal-900 bg-teal-50 border border-teal-200 rounded-lg px-2.5 py-1">
                              Bukti yang diminta: {item.bukti_diminta}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {(['Ada', 'Tidak Ada', 'N/A'] as const).map((opt) => {
                              const selected = val.status === opt;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  aria-pressed={selected}
                                  disabled={currentLoc.is_final_bap}
                                  onClick={() =>
                                    setKepatuhanState((prev) => ({
                                      ...prev,
                                      [item.key]: { ...val, status: opt },
                                    }))
                                  }
                                  className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                                    selected
                                      ? opt === 'Ada'
                                        ? 'bg-emerald-50 border-emerald-700 text-emerald-950'
                                        : opt === 'Tidak Ada'
                                          ? 'bg-red-50 border-red-700 text-red-950'
                                          : 'bg-amber-50 border-amber-700 text-amber-950'
                                      : 'bg-white border-slate-400 text-slate-800 hover:bg-slate-50'
                                  }`}
                                >
                                  {selected && getOptionIcon(opt)}
                                  <span>{opt}</span>
                                </button>
                              );
                            })}

                            {!currentLoc.is_final_bap && val.status !== 'N/A' && (
                              <label className="min-h-[44px] px-3.5 py-2 rounded-xl border border-dashed border-teal-700 bg-teal-50 hover:bg-teal-100 text-teal-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer focus-within:outline-2 focus-within:outline-teal-700 focus-within:outline-offset-2 transition-colors">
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

                          {needsProofUpload && (
                            <p className="text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-300 rounded-lg px-3 py-1.5 inline-flex items-center gap-1.5">
                              <AlertCircle size={14} className="text-amber-700 shrink-0" aria-hidden="true" />
                              <span>Status Ada dipilih. Silakan unggah file atau foto bukti pendukung.</span>
                            </p>
                          )}

                          {itemUploadError && (
                            <p role="alert" className="text-xs font-bold text-red-900 bg-red-50 border border-red-300 rounded-lg px-3 py-2 flex items-center gap-1.5">
                              <AlertCircle size={14} className="text-red-700 shrink-0" aria-hidden="true" />
                              <span>{itemUploadError}</span>
                            </p>
                          )}

                          {val.bukti_url && (
                            <div className="flex flex-wrap items-center justify-between gap-2 pl-3 pr-1.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-300 text-xs">
                              <span className="font-bold text-emerald-950 break-words">
                                Bukti terunggah: {val.bukti_nama || 'Dokumen Pendukung'}
                              </span>
                              <div className="flex items-center gap-1 shrink-0">
                                <a
                                  href={val.bukti_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="min-h-[44px] px-2.5 font-bold text-emerald-900 hover:underline inline-flex items-center gap-1"
                                >
                                  <span>Lihat File</span>
                                  <ExternalLink size={13} aria-hidden="true" />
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
                                    className="min-h-[44px] px-2.5 text-red-700 font-bold hover:underline"
                                  >
                                    Hapus
                                  </button>
                                )}
                              </div>
                            </div>
                          )}

                          <div>
                            <label htmlFor={`note-${item.key}`} className="sr-only">
                              Catatan singkat untuk {item.pertanyaan}
                            </label>
                            <input
                              id={`note-${item.key}`}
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
                              className="w-full min-h-[44px] px-3.5 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-600 bg-white border border-slate-500 rounded-xl focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15 disabled:bg-slate-100"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })()}

          {/* 7. CATATAN TAMBAHAN & KIRIM */}
          <section id="bagian-kirim" className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
            <div>
              <label htmlFor="pra-catatan" className="block text-base font-bold text-slate-900 mb-1.5">
                Catatan Tambahan dari Perusahaan / Fasyankes (Opsional)
              </label>
              <textarea
                id="pra-catatan"
                rows={3}
                disabled={currentLoc.is_final_bap}
                value={catatanPerusahaan}
                onChange={(e) => setCatatanPerusahaan(e.target.value)}
                placeholder="Sampaikan kendala, jadwal pemeliharaan, atau catatan lain untuk tim pengawas..."
                className="w-full px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-600 bg-white border border-slate-500 rounded-xl focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15 disabled:bg-slate-100"
              />
            </div>

            {!currentLoc.is_final_bap && !completeness.isAllFilled && (
              <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 space-y-2.5 text-amber-950">
                <p className="text-xs font-bold flex items-center gap-1.5">
                  <AlertCircle size={15} className="text-amber-700 shrink-0" aria-hidden="true" />
                  <span>Semua bagian berikut wajib dilengkapi sebelum formulir dapat dikirim (jika tidak ada data, berikan &lsquo; - &rsquo; (tanpa tanda petik)):</span>
                </p>
                <div className="flex flex-wrap gap-2 text-xs font-bold">
                  {completeness.missingPengisi && (
                    <a
                      href="#bagian-pengisi"
                      className="min-h-[44px] px-3 py-1.5 inline-flex items-center rounded-lg bg-white border border-amber-400 hover:bg-amber-100 text-amber-950"
                    >
                      1. Identitas Pengisi belum lengkap
                    </a>
                  )}
                  {completeness.missingIdentity > 0 && (
                    <a
                      href="#bagian-lokasi"
                      className="min-h-[44px] px-3 py-1.5 inline-flex items-center rounded-lg bg-white border border-amber-400 hover:bg-amber-100 text-amber-950 tabular-nums"
                    >
                      2. Identitas &amp; Lokasi ({completeness.missingIdentity} kolom)
                    </a>
                  )}
                  {completeness.missingOperational > 0 && (
                    <a
                      href="#bagian-operasional"
                      className="min-h-[44px] px-3 py-1.5 inline-flex items-center rounded-lg bg-white border border-amber-400 hover:bg-amber-100 text-amber-950 tabular-nums"
                    >
                      3. Data Operasional ({completeness.missingOperational} kolom)
                    </a>
                  )}
                  {completeness.missingChecklist > 0 && (
                    <a
                      href="#bagian-pemeriksaan"
                      className="min-h-[44px] px-3 py-1.5 inline-flex items-center rounded-lg bg-white border border-amber-400 hover:bg-amber-100 text-amber-950 tabular-nums"
                    >
                      5. Pemeriksaan Lapangan ({completeness.missingChecklist} butir)
                    </a>
                  )}
                  {completeness.missingKepatuhan > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (completeness.firstIncompleteBidang) {
                          setActiveBidang(completeness.firstIncompleteBidang);
                        }
                        setKepatuhanFilter('belum');
                        document.getElementById('bagian-bukti')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="min-h-[44px] px-3 py-1.5 inline-flex items-center rounded-lg bg-white border border-amber-400 hover:bg-amber-100 text-amber-950 tabular-nums"
                    >
                      6. Kewajiban &amp; Bukti ({completeness.missingKepatuhan} butir)
                    </button>
                  )}
                </div>
              </div>
            )}

            {!currentLoc.is_final_bap && (
              <button
                type="submit"
                disabled={submitting || !completeness.isAllFilled}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:bg-slate-200 disabled:text-slate-700 disabled:border disabled:border-slate-300 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm"
              >
                {submitting ? (
                  <>
                    <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                    <span>Menyimpan Data Pra-Pengawasan...</span>
                  </>
                ) : !completeness.isAllFilled ? (
                  <>
                    <Lock size={17} aria-hidden="true" />
                    <span>Lengkapi Semua Isian Terlebih Dahulu</span>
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
      </main>
    </div>
  );
}
