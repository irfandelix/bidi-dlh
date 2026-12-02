'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Database,
  Inbox,
  Archive,
  Factory,
  Building2,
  Home,
  ShoppingCart,
  ChevronLeft,
  ChevronRight,
  Layers,
  RefreshCw,
  Search,
  ChevronDown,
  ChevronUp,
  Utensils,
  FileSpreadsheet,
  FolderOpen,
} from 'lucide-react';
import LottieLoader from '@/components/LottieLoader';
import PengawasanSubNav from '@/components/PengawasanSubNav';

interface PermitRecord {
  id: number | string;
  no_urut?: number | string | null;
  nama_kegiatan?: string | null;
  nama_pemrakarsa?: string | null;
  kategori?: string | null;
  jenis_dokumen?: string | null;
  tahun?: string | number | null;
  status_tahapan?: string | null;
  nomor_checklist?: string | null;
}

interface GroupedFacility {
  key: string;
  id: number | string; // primary permit ID
  nama_kegiatan: string;
  nama_pemrakarsa: string;
  kategori: string;
  permits: PermitRecord[];
}

// Levenshtein distance for fuzzy typo comparison
function levenshtein(a: string, b: string): number {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  const matrix: number[][] = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  return matrix[b.length][a.length];
}

function stringSimilarity(s1: string, s2: string): number {
  const longer = s1.length > s2.length ? s1 : s2;
  const shorter = s1.length > s2.length ? s2 : s1;
  if (longer.length === 0) return 1.0;
  return (longer.length - levenshtein(longer, shorter)) / longer.length;
}

function cleanTokens(str: string): string[] {
  const stopWords = new Set([
    'pt', 'cv', 'ud', 'tbk', 'oleh', 'kegiatan', 'pembangunan', 
    'operasional', 'rencana', 'dan', 'di', 'ke', 'yang', 'pada', 
    'untuk', 'sarana', 'prasarana', 'fasilitas', 'titik'
  ]);
  
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 1 && !stopWords.has(w));
}

// Intelligent matching that detects typos & corporate variations
function areFacilitiesMatching(itemA: PermitRecord, itemB: PermitRecord): boolean {
  const nameA = (itemA.nama_kegiatan || '').toLowerCase();
  const nameB = (itemB.nama_kegiatan || '').toLowerCase();
  
  if (nameA.trim() === nameB.trim() && nameA.trim().length > 0) return true;

  const pemA = (itemA.nama_pemrakarsa || '').toLowerCase().trim();
  const pemB = (itemB.nama_pemrakarsa || '').toLowerCase().trim();
  
  // Clean PT, CV, UD
  const pemCleanA = pemA.replace(/^(pt|cv|ud)\.?\s+/i, '');
  const pemCleanB = pemB.replace(/^(pt|cv|ud)\.?\s+/i, '');
  if (pemCleanA.length > 5 && pemCleanA === pemCleanB) {
    return true;
  }

  // Cross check company name appearing in activity name
  if (pemCleanA.length > 5 && nameB.includes(pemCleanA)) return true;
  if (pemCleanB.length > 5 && nameA.includes(pemCleanB)) return true;

  // Token-based fuzzy matching
  const tokensA = cleanTokens(nameA);
  const tokensB = cleanTokens(nameB);

  if (tokensA.length === 0 || tokensB.length === 0) return false;

  let matchedA = 0;
  for (const tA of tokensA) {
    let bestSim = 0;
    for (const tB of tokensB) {
      if (tA === tB) {
        bestSim = 1.0;
        break;
      }
      const sim = stringSimilarity(tA, tB);
      if (sim > bestSim) bestSim = sim;
    }
    if (bestSim >= 0.8) matchedA++;
  }

  let matchedB = 0;
  for (const tB of tokensB) {
    let bestSim = 0;
    for (const tA of tokensA) {
      if (tA === tB) {
        bestSim = 1.0;
        break;
      }
      const sim = stringSimilarity(tA, tB);
      if (sim > bestSim) bestSim = sim;
    }
    if (bestSim >= 0.8) matchedB++;
  }

  const scoreA = matchedA / tokensA.length;
  const scoreB = matchedB / tokensB.length;
  const avgScore = (scoreA + scoreB) / 2;

  const commonCount = Math.min(matchedA, matchedB);
  if (commonCount >= 3 && avgScore >= 0.72) return true;
  if (tokensA.length <= 3 && tokensB.length <= 3 && avgScore >= 0.8) return true;

  return false;
}

type SectorTab = 'Semua' | 'Industri' | 'Fasyankes' | 'Perumahan' | 'Toko Modern' | 'SPPG' | 'Lainnya';

function classifySector(item: PermitRecord): Exclude<SectorTab, 'Semua'> {
  const nama = (item.nama_kegiatan || '').toLowerCase();
  const pemrakarsa = (item.nama_pemrakarsa || '').toLowerCase();
  const kategori = (item.kategori || '').toLowerCase();

  if (
    nama.includes('klinik') ||
    nama.includes('rs') ||
    nama.includes('rumah sakit') ||
    nama.includes('apotek') ||
    nama.includes('puskesmas') ||
    kategori.includes('fasyankes')
  ) {
    return 'Fasyankes';
  }
  if (
    nama.includes('perumahan') ||
    nama.includes('cluster') ||
    nama.includes('kavling') ||
    kategori.includes('perumahan')
  ) {
    return 'Perumahan';
  }
  if (
    nama.includes('toko') ||
    nama.includes('minimarket') ||
    nama.includes('supermarket') ||
    nama.includes('swalayan') ||
    nama.includes('mart') ||
    kategori.includes('toko')
  ) {
    return 'Toko Modern';
  }
  if (
    nama.includes('sppg') ||
    nama.includes('makan bergizi') ||
    nama.includes('mbg') ||
    nama.includes('dapur umum') ||
    kategori.includes('sppg') ||
    kategori.includes('mbg')
  ) {
    return 'SPPG';
  }
  if (
    nama.includes('industri') ||
    nama.includes('pabrik') ||
    nama.includes('pt') ||
    nama.includes('cv') ||
    pemrakarsa.includes('pt') ||
    pemrakarsa.includes('cv') ||
    kategori.includes('industri')
  ) {
    return 'Industri';
  }
  return 'Lainnya';
}

export default function DatabaseGabungan() {
  const [data, setData] = useState<PermitRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState<SectorTab>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [groupByFacility, setGroupByFacility] = useState(true);
  const [expandedRowKeys, setExpandedRowKeys] = useState<Record<string, boolean>>({});
  const itemsPerPage = 10;

  const fetchDatabase = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch('/api/perizinan', { cache: 'no-store' });
      const json = (await res.json().catch(() => ({}))) as { data?: PermitRecord[]; error?: string };
      if (!res.ok) {
        throw new Error(json.error || `Gagal memuat data perizinan (HTTP ${res.status}).`);
      }
      setData(Array.isArray(json.data) ? json.data : []);
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'Koneksi gagal saat memuat Database Sasaran.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/perizinan', { cache: 'no-store' })
      .then(async (res) => {
        const json = (await res.json().catch(() => ({}))) as { data?: PermitRecord[]; error?: string };
        if (!res.ok) {
          throw new Error(json.error || `Gagal memuat data perizinan (HTTP ${res.status}).`);
        }
        if (active) setData(Array.isArray(json.data) ? json.data : []);
      })
      .catch((err: unknown) => {
        if (active) {
          setLoadError(err instanceof Error ? err.message : 'Koneksi gagal saat memuat Database Sasaran.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSelectTab = (tab: SectorTab) => {
    setActiveTab(tab);
    setCurrentPage(1);
  };

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    setCurrentPage(1);
  };

  const handleToggleGrouping = () => {
    setGroupByFacility(prev => !prev);
    setCurrentPage(1);
  };

  const tabCounts = useMemo(() => {
    const counts: Record<SectorTab, number> = {
      Semua: data.length,
      Industri: 0,
      Fasyankes: 0,
      Perumahan: 0,
      'Toko Modern': 0,
      SPPG: 0,
      Lainnya: 0,
    };
    for (const item of data) {
      counts[classifySector(item)] += 1;
    }
    return counts;
  }, [data]);

  const filteredData = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.filter((item: PermitRecord) => {
      if (activeTab !== 'Semua' && classifySector(item) !== activeTab) {
        return false;
      }
      if (!q) return true;
      const nama = (item.nama_kegiatan || '').toLowerCase();
      const pemrakarsa = (item.nama_pemrakarsa || '').toLowerCase();
      const kategori = (item.kategori || '').toLowerCase();
      const jenisDoc = (item.jenis_dokumen || '').toLowerCase();
      return (
        nama.includes(q) ||
        pemrakarsa.includes(q) ||
        kategori.includes(q) ||
        jenisDoc.includes(q)
      );
    });
  }, [data, activeTab, searchQuery]);

  // Group by facility with Smart Fuzzy Matching
  const processedData: GroupedFacility[] = useMemo(() => {
    if (!groupByFacility) {
      return filteredData.map(item => ({
        key: String(item.id),
        id: item.id,
        nama_kegiatan: item.nama_kegiatan || 'Tanpa Nama Kegiatan',
        nama_pemrakarsa: item.nama_pemrakarsa || '-',
        kategori: item.kategori || 'Umum',
        permits: [item],
      }));
    }

    const groups: GroupedFacility[] = [];

    for (const item of filteredData) {
      let matchedGroup: GroupedFacility | null = null;

      for (const g of groups) {
        const isMatch = g.permits.some(existingPermit => areFacilitiesMatching(item, existingPermit));
        if (isMatch) {
          matchedGroup = g;
          break;
        }
      }

      if (matchedGroup) {
        matchedGroup.permits.push(item);
        // Prefer more complete and accurate name
        const currentName = matchedGroup.nama_kegiatan;
        const candidateName = (item.nama_kegiatan || '').trim();
        if (
          candidateName.length > currentName.length &&
          !candidateName.toLowerCase().includes('pertama') // prefer 'pratama' over typo 'pertama'
        ) {
          matchedGroup.nama_kegiatan = candidateName;
        }
        if (item.nama_pemrakarsa && !matchedGroup.nama_pemrakarsa.startsWith('PT') && item.nama_pemrakarsa.startsWith('PT')) {
          matchedGroup.nama_pemrakarsa = item.nama_pemrakarsa;
        }
      } else {
        groups.push({
          key: `group-${item.id}`,
          id: item.id,
          nama_kegiatan: (item.nama_kegiatan || '').trim() || 'Tanpa Nama Kegiatan',
          nama_pemrakarsa: (item.nama_pemrakarsa || '').trim() || '-',
          kategori: item.kategori || 'Umum',
          permits: [item],
        });
      }
    }

    return groups;
  }, [filteredData, groupByFacility]);

  const totalPages = Math.max(1, Math.ceil(processedData.length / itemsPerPage));
  const paginatedData = processedData.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const toggleExpandRow = (key: string) => {
    setExpandedRowKeys(prev => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleExportExcel = () => {
    const params = new URLSearchParams();
    if (activeTab !== 'Semua') params.set('kategori', activeTab);
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    window.location.href = `/api/export/pengawasan?${params.toString()}`;
  };

  const tabs: Array<{ id: SectorTab; icon: React.ReactNode }> = [
    { id: 'Semua', icon: <Layers size={16} strokeWidth={2.2} aria-hidden="true" /> },
    { id: 'Industri', icon: <Factory size={16} strokeWidth={2.2} aria-hidden="true" /> },
    { id: 'Fasyankes', icon: <Building2 size={16} strokeWidth={2.2} aria-hidden="true" /> },
    { id: 'Perumahan', icon: <Home size={16} strokeWidth={2.2} aria-hidden="true" /> },
    { id: 'Toko Modern', icon: <ShoppingCart size={16} strokeWidth={2.2} aria-hidden="true" /> },
    { id: 'SPPG', icon: <Utensils size={16} strokeWidth={2.2} aria-hidden="true" /> },
    { id: 'Lainnya', icon: <Archive size={16} strokeWidth={2.2} aria-hidden="true" /> },
  ];

  const renderPermitAccordionList = (item: GroupedFacility) => (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 sm:p-4 space-y-3">
      <div className="flex items-center justify-between border-b border-slate-200 pb-2.5 flex-wrap gap-2">
        <span className="text-xs font-bold text-slate-900 flex items-center gap-2 tabular-nums">
          <FolderOpen size={15} className="text-teal-700 shrink-0" aria-hidden="true" />
          Daftar Berkas Izin ({item.permits.length} Dokumen)
        </span>
        <span className="text-xs font-medium text-slate-600">
          Pilih dokumen untuk membuka arsip pengawasan
        </span>
      </div>

      <div className="space-y-2.5">
        {item.permits.map((p: PermitRecord, pIdx: number) => (
          <div
            key={p.id}
            className="p-3.5 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                {pIdx + 1}
              </span>
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-slate-900 break-words">
                    {p.jenis_dokumen || 'Dokumen Lingkungan'}
                  </span>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 tabular-nums">
                    Tahun {p.tahun || '-'}
                  </span>
                  <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 tabular-nums">
                    #{String(p.no_urut || p.id).padStart(3, '0')}
                  </span>
                </div>
                <p className="text-xs text-slate-700">
                  Status: <span className="font-bold text-slate-900">{p.status_tahapan || 'Dalam Proses'}</span>
                  {p.nomor_checklist ? ` · No. Reg: ${p.nomor_checklist}` : ''}
                </p>
                <p className="text-xs text-slate-600 break-words">
                  Kegiatan: {p.nama_kegiatan}
                </p>
              </div>
            </div>

            <Link
              href={`/pengawasan/database/arsip/${p.id}`}
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-colors shrink-0 w-full sm:w-auto"
            >
              <Archive size={14} aria-hidden="true" />
              <span>Buka Arsip</span>
            </Link>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen p-3.5 sm:p-6 md:p-8">
      <div className="max-w-5xl mx-auto space-y-5 font-sans pb-16">
        <PengawasanSubNav />

        {/* HEADER WORKSPACE */}
        <header className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-start gap-4 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-800 border border-teal-200 flex items-center justify-center shrink-0">
                <Database size={24} strokeWidth={2.2} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                  Database Sasaran
                </h1>
                <p className="text-sm text-slate-700 mt-1 leading-relaxed">
                  Direktori objek pengawasan lingkungan dari riwayat data Perizinan DLH Kabupaten Sragen.
                </p>
                {!loading && !loadError && (
                  <p className="text-xs font-bold text-slate-600 mt-2 tabular-nums">
                    Menampilkan {processedData.length} lokasi
                    {groupByFacility && filteredData.length !== processedData.length
                      ? ` (${filteredData.length} berkas perizinan digabung)`
                      : ` (${filteredData.length} berkas)`}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                aria-pressed={groupByFacility}
                onClick={handleToggleGrouping}
                className={`inline-flex items-center justify-center gap-2 px-4 min-h-[44px] font-bold text-xs rounded-xl border transition-colors ${
                  groupByFacility
                    ? 'bg-teal-50 text-teal-900 border-teal-700'
                    : 'bg-white text-slate-800 border-slate-400 hover:bg-slate-50'
                }`}
                title="Satukan berkas izin dari fasilitas yang sama menjadi satu baris"
              >
                <Layers size={16} aria-hidden="true" />
                <span>{groupByFacility ? 'Gabung Fasilitas: Aktif' : 'Tampil Per Izin'}</span>
              </button>

              <button
                type="button"
                onClick={handleExportExcel}
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] bg-teal-700 hover:bg-teal-800 disabled:bg-slate-400 text-white font-bold text-xs rounded-xl transition-colors"
                title="Unduh rekapitulasi data pengawasan ke format Excel (.xlsx)"
              >
                <FileSpreadsheet size={16} aria-hidden="true" />
                <span>Export Excel</span>
              </button>
            </div>
          </div>
        </header>

        {/* PANEL DATA UTAMA */}
        <section
          aria-label="Daftar Database Sasaran"
          className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm"
        >
          {/* KATEGORI TABS */}
          <div
            role="tablist"
            aria-label="Filter kategori usaha"
            className="flex overflow-x-auto border-b border-slate-200 bg-slate-50 p-2.5 gap-1.5"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-3.5 min-h-[44px] text-xs font-bold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-slate-900 border-slate-400 shadow-xs'
                      : 'bg-transparent text-slate-700 border-transparent hover:bg-white/70 hover:text-slate-900'
                  }`}
                >
                  <span className={active ? 'text-teal-700' : 'text-slate-600'}>{tab.icon}</span>
                  <span>{tab.id}</span>
                  {!loading && !loadError && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[11px] font-bold tabular-nums ${
                        active ? 'bg-teal-50 text-teal-800' : 'bg-slate-200/80 text-slate-700'
                      }`}
                    >
                      {tabCounts[tab.id]}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* TOOLBAR PENCARIAN & PAGINASI */}
          <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
            <div className="relative w-full sm:max-w-sm">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-600" size={16} aria-hidden="true" />
              <label htmlFor="search-database-sasaran" className="sr-only">
                Cari nama kegiatan, pemrakarsa, atau dokumen
              </label>
              <input
                id="search-database-sasaran"
                type="search"
                placeholder="Cari kegiatan, pemrakarsa, atau dokumen..."
                value={searchQuery}
                onChange={e => handleSearchChange(e.target.value)}
                className="w-full min-h-[44px] bg-white border border-slate-500 rounded-xl pl-10 pr-4 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-600 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              />
            </div>

            {!loading && !loadError && processedData.length > 0 && (
              <div className="flex items-center justify-between sm:justify-end gap-3">
                <span className="text-xs font-bold text-slate-700 tabular-nums">
                  Halaman {currentPage} dari {totalPages}
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    aria-label="Halaman sebelumnya"
                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                    disabled={currentPage === 1}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-white border border-slate-400 rounded-xl text-slate-800 hover:bg-slate-50 transition-colors disabled:opacity-40"
                  >
                    <ChevronLeft size={18} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Halaman berikutnya"
                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                    disabled={currentPage === totalPages}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-white border border-slate-400 rounded-xl text-slate-800 hover:bg-slate-50 transition-colors disabled:opacity-40"
                  >
                    <ChevronRight size={18} aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* KONTEN DATA: LOADING / ERROR / EMPTY / RESPONSIVE LIST */}
          {loading ? (
            <div role="status" className="p-12 text-center text-slate-700 font-semibold text-sm">
              <LottieLoader size={120} text="Memuat Database Sasaran..." />
            </div>
          ) : loadError ? (
            <div role="alert" className="p-8 sm:p-12 text-center space-y-4">
              <div className="w-12 h-12 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center mx-auto">
                <AlertCircle size={24} aria-hidden="true" />
              </div>
              <div className="max-w-md mx-auto space-y-1">
                <h2 className="text-base font-bold text-slate-900">Gagal Memuat Data Sasaran</h2>
                <p className="text-sm text-slate-700">{loadError}</p>
              </div>
              <button
                type="button"
                onClick={fetchDatabase}
                className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-colors"
              >
                <RefreshCw size={15} aria-hidden="true" />
                <span>Muat Ulang Data</span>
              </button>
            </div>
          ) : paginatedData.length === 0 ? (
            <div className="p-10 sm:p-12 text-center space-y-3">
              <Inbox className="w-10 h-10 text-slate-600 mx-auto" aria-hidden="true" />
              <div className="space-y-1 max-w-md mx-auto">
                <h2 className="text-sm font-bold text-slate-900">
                  {searchQuery.trim()
                    ? 'Data Tidak Ditemukan'
                    : `Belum Ada Data pada Kategori ${activeTab}`}
                </h2>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {searchQuery.trim()
                    ? `Tidak ada fasilitas atau pemrakarsa yang cocok dengan kata kunci "${searchQuery}".`
                    : 'Coba pilih kategori lain atau tampilkan semua data perizinan.'}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {searchQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => handleSearchChange('')}
                    className="inline-flex items-center px-4 min-h-[44px] bg-slate-900 text-white text-xs font-bold rounded-xl"
                  >
                    Reset Pencarian
                  </button>
                )}
                {activeTab !== 'Semua' && (
                  <button
                    type="button"
                    onClick={() => handleSelectTab('Semua')}
                    className="inline-flex items-center px-4 min-h-[44px] bg-white border border-slate-400 text-slate-800 text-xs font-bold rounded-xl hover:bg-slate-50"
                  >
                    Lihat Semua Kategori
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* TAMPILAN MOBILE (< md): KARTU VERTIKAL TANPA SCROLL SAMPING */}
              <div className="md:hidden divide-y divide-slate-200">
                {paginatedData.map((item, index) => {
                  const isExpanded = Boolean(expandedRowKeys[item.key]);
                  const hasMultiplePermits = item.permits.length > 1;
                  const rowNum = (currentPage - 1) * itemsPerPage + index + 1;

                  return (
                    <article key={item.key} className="p-4 space-y-3 bg-white">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-bold text-slate-600 tabular-nums">
                          #{rowNum} · {item.kategori || classifySector(item.permits[0])}
                        </span>
                        {hasMultiplePermits ? (
                          <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 tabular-nums">
                            {item.permits.length} Izin Terdaftar
                          </span>
                        ) : (
                          <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 tabular-nums">
                            {item.permits[0]?.jenis_dokumen || 'Dokumen'}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1">
                        <h3 className="font-bold text-slate-900 text-sm leading-snug break-words">
                          {item.nama_kegiatan}
                        </h3>
                        <p className="text-xs text-slate-700 break-words">
                          Pemrakarsa: <span className="font-semibold text-slate-900">{item.nama_pemrakarsa}</span>
                        </p>
                      </div>

                      {hasMultiplePermits ? (
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() => toggleExpandRow(item.key)}
                          className={`w-full inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl text-xs font-bold border transition-colors ${
                            isExpanded
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-teal-50 text-teal-900 border-teal-700 hover:bg-teal-100'
                          }`}
                        >
                          <Archive size={15} aria-hidden="true" />
                          <span>{isExpanded ? 'Tutup Daftar Izin' : `Lihat ${item.permits.length} Arsip Izin`}</span>
                          {isExpanded ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
                        </button>
                      ) : (
                        <Link
                          href={`/pengawasan/database/arsip/${item.permits[0]?.id}`}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 min-h-[44px] bg-white hover:bg-slate-50 text-slate-900 border border-slate-400 rounded-xl text-xs font-bold transition-colors"
                        >
                          <Archive size={15} className="text-teal-700" aria-hidden="true" />
                          <span>Buka Arsip Izin</span>
                        </Link>
                      )}

                      {isExpanded && hasMultiplePermits && renderPermitAccordionList(item)}
                    </article>
                  );
                })}
              </div>

              {/* TAMPILAN DESKTOP (md+): TABEL PROPORSIONAL TANPA OVERFLOW */}
              <div className="hidden md:block">
                <table className="w-full table-fixed text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 text-xs font-bold uppercase tracking-wider">
                    <tr>
                      <th className="py-3.5 px-4 text-center w-14">No</th>
                      <th className="py-3.5 px-4 w-[44%]">Nama Fasilitas &amp; Riwayat Izin</th>
                      <th className="py-3.5 px-4 w-[31%]">Pemrakarsa</th>
                      <th className="py-3.5 px-4 text-right w-48">Arsip</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {paginatedData.map((item, index) => {
                      const isExpanded = Boolean(expandedRowKeys[item.key]);
                      const hasMultiplePermits = item.permits.length > 1;

                      return (
                        <React.Fragment key={item.key}>
                          <tr className={`transition-colors ${isExpanded ? 'bg-slate-50' : 'hover:bg-slate-50/70'}`}>
                            <td className="py-4 px-4 text-center font-bold text-slate-600 text-xs tabular-nums align-top">
                              {(currentPage - 1) * itemsPerPage + index + 1}
                            </td>
                            <td className="py-4 px-4 align-top break-words">
                              <div className="space-y-1.5">
                                <span className="font-bold text-slate-900 text-sm block leading-snug">
                                  {item.nama_kegiatan}
                                </span>

                                {hasMultiplePermits ? (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 tabular-nums">
                                      {item.permits.length} Izin Terdaftar
                                    </span>
                                    {item.permits.slice(0, 2).map((p: PermitRecord) => (
                                      <span
                                        key={p.id}
                                        className="text-xs font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 tabular-nums"
                                      >
                                        {p.jenis_dokumen || 'Dokumen'} {p.tahun ? `(${p.tahun})` : ''}
                                      </span>
                                    ))}
                                    {item.permits.length > 2 && (
                                      <span className="text-xs font-semibold text-slate-600 tabular-nums">
                                        +{item.permits.length - 2} lainnya
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-xs text-slate-600 font-medium block tabular-nums">
                                    {item.permits[0]?.jenis_dokumen || 'Dokumen'}
                                    {item.permits[0]?.tahun ? ` · Tahun ${item.permits[0].tahun}` : ''}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-4 px-4 text-xs font-semibold text-slate-800 align-top break-words">
                              {item.nama_pemrakarsa}
                            </td>
                            <td className="py-4 px-4 text-right align-top">
                              {hasMultiplePermits ? (
                                <button
                                  type="button"
                                  aria-expanded={isExpanded}
                                  onClick={() => toggleExpandRow(item.key)}
                                  className={`inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] rounded-xl text-xs font-bold border transition-colors tabular-nums ${
                                    isExpanded
                                      ? 'bg-slate-900 text-white border-slate-900'
                                      : 'bg-teal-50 hover:bg-teal-100 text-teal-900 border-teal-700'
                                  }`}
                                >
                                  <Archive size={14} className="shrink-0" aria-hidden="true" />
                                  <span>{item.permits.length} Arsip</span>
                                  {isExpanded ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
                                </button>
                              ) : (
                                <Link
                                  href={`/pengawasan/database/arsip/${item.permits[0]?.id}`}
                                  className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] bg-white hover:bg-slate-50 text-slate-900 border border-slate-400 rounded-xl text-xs font-bold transition-colors"
                                >
                                  <Archive size={14} className="text-teal-700 shrink-0" aria-hidden="true" />
                                  <span>Buka Arsip</span>
                                </Link>
                              )}
                            </td>
                          </tr>

                          {isExpanded && hasMultiplePermits && (
                            <tr className="bg-slate-50">
                              <td colSpan={4} className="p-4 pl-14">
                                {renderPermitAccordionList(item)}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
