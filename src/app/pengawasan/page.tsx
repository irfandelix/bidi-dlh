'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { 
  Plus, 
  ShieldCheck, 
  Search, 
  Copy, 
  Check, 
  Clock, 
  CheckCircle2, 
  Calendar, 
  Layers, 
  MapPin, 
  X, 
  ChevronLeft, 
  ChevronRight, 
  FileSpreadsheet, 
  FileText, 
  ExternalLink,
  Eye,
  Archive,
  AlertCircle,
  Calculator,
  Lock
} from 'lucide-react';
import LottieLoader from '@/components/LottieLoader';
import PengawasanSubNav from '@/components/PengawasanSubNav';
import DendaCalculatorModal from '@/components/DendaCalculatorModal';
import { appAlert } from '@/components/AppDialogProvider';

export default function PengawasanHubPage() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  
  // Search & Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'semua' | 'agenda' | 'hari_ini' | 'selesai'>('semua');
  const [categoryFilter, setCategoryFilter] = useState('Semua');
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [copiedMandiri, setCopiedMandiri] = useState<string | null>(null);

  // Detail & Denda Modal States
  const [selectedDetail, setSelectedDetail] = useState<any | null>(null);
  const [dendaTarget, setDendaTarget] = useState<{ id: number; title: string } | null>(null);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const fetchData = () => {
    setLoading(true);
    setFetchError('');
    fetch('/api/pengawasan', { cache: 'no-store' })
      .then(res => {
        if (!res.ok) throw new Error('Gagal mengambil data pengawasan');
        return res.json();
      })
      .then(res => {
        setData(res.data || []);
      })
      .catch(err => setFetchError(err.message || 'Gagal mengambil data pengawasan.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (!selectedDetail) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedDetail(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedDetail]);

  const isBapDone = (item: any) => {
    const hasRow = Array.isArray(item.bap_pengawasans) && item.bap_pengawasans.length > 0;
    if (!hasRow) return false;
    return item.pra_pengawasan_status !== 'menunggu_validasi';
  };

  // Summary Metrics
  const metrics = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    const total = data.length;
    
    let hariIni = 0;
    let agenda = 0;
    let selesai = 0;

    data.forEach(item => {
      const hasBap = isBapDone(item);
      const visitDate = (item.tanggal_kunjungan || '').split('T')[0];

      if (hasBap) {
        selesai++;
      } else {
        agenda++;
      }

      if (visitDate === today) {
        hariIni++;
      }
    });

    return { total, agenda, hariIni, selesai };
  }, [data]);

  // Helper date urgency
  const getUrgency = (dateStr: string) => {
    if (!dateStr) return { type: 'upcoming', label: 'Terjadwal', color: 'bg-slate-100 text-slate-700 border-slate-200' };
    
    const today = new Date().toISOString().split('T')[0];
    const visitDate = dateStr.split('T')[0];

    if (visitDate === today) {
      return { type: 'today', label: 'Hari Ini', color: 'bg-amber-100 text-amber-800 border-amber-300' };
    }
    if (visitDate > today) {
      return { type: 'upcoming', label: 'Mendatang', color: 'bg-blue-50 text-blue-700 border-blue-200' };
    }
    return { type: 'past', label: 'Lewat Tanggal', color: 'bg-slate-100 text-slate-600 border-slate-200' };
  };

  // Filtered & Searched Data
  const filteredData = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];

    return data.filter(item => {
      const hasBap = isBapDone(item);
      const visitDate = (item.tanggal_kunjungan || '').split('T')[0];

      // 1. Status Filter
      if (statusFilter === 'agenda') {
        if (hasBap) return false;
      } else if (statusFilter === 'hari_ini') {
        if (visitDate !== today) return false;
      } else if (statusFilter === 'selesai') {
        if (!hasBap) return false;
      }

      // 2. Category Filter
      if (categoryFilter !== 'Semua') {
        const itemCat = (item.kategori || '').toLowerCase();
        if (categoryFilter === 'Lainnya') {
          const known = ['industri', 'fasyankes', 'perumahan', 'toko modern', 'sppg'];
          if (known.some(k => itemCat.includes(k))) return false;
        } else {
          if (!itemCat.includes(categoryFilter.toLowerCase())) return false;
        }
      }

      // 3. Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const nama = (item.nama_kegiatan || item.nama_usaha || '').toLowerCase();
        const pemrakarsa = (item.nama_pemrakarsa || '').toLowerCase();
        const lokasi = (item.lokasi_kegiatan || item.lokasi || '').toLowerCase();
        const token = (item.token || '').toLowerCase();
        const kategori = (item.kategori || '').toLowerCase();
        return (
          nama.includes(q) ||
          pemrakarsa.includes(q) ||
          lokasi.includes(q) ||
          token.includes(q) ||
          kategori.includes(q)
        );
      }

      return true;
    });
  }, [data, statusFilter, categoryFilter, searchQuery]);

  // Reset pagination when filter/search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, categoryFilter]);

  // Paginated Data
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredData.slice(start, start + pageSize);
  }, [filteredData, currentPage, pageSize]);

  const totalPages = Math.ceil(filteredData.length / pageSize) || 1;

  // Copy Token
  const handleCopyLink = (token: string) => {
    if (!token) return;
    navigator.clipboard.writeText(token);
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(null), 2500);
  };

  // Copy Link Pengisian Mandiri Perusahaan
  const handleCopyMandiriLink = (token: string) => {
    if (!token) return;
    const url = `${window.location.origin}/pengawasan/mandiri/${token}`;
    navigator.clipboard.writeText(url);
    setCopiedMandiri(token);
    setTimeout(() => setCopiedMandiri(null), 2500);
  };

  // Export to Excel (.xlsx) dengan Kop DLH Resmi
  const handleExportExcel = () => {
    const params = new URLSearchParams();
    if (categoryFilter !== 'Semua') params.set('kategori', categoryFilter);
    if (statusFilter === 'agenda') params.set('status', 'agenda');
    else if (statusFilter === 'selesai') params.set('status', 'selesai');
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    window.location.href = `/api/export/pengawasan?${params.toString()}`;
  };

  // Export to CSV
  const handleExportCSV = () => {
    if (filteredData.length === 0) {
      appAlert('Tidak ada data pengawasan untuk diekspor.');
      return;
    }

    const headers = [
      'No',
      'Token',
      'Tanggal Kunjungan',
      'Nama Usaha / Kegiatan',
      'Kategori',
      'Pemrakarsa',
      'Lokasi Kegiatan',
      'Status BAP',
      'Jumlah BAP Terisi'
    ];

    const rows = filteredData.map((item, index) => {
      const hasBap = isBapDone(item);
      return [
        index + 1,
        `"${item.token || '-'}"`,
        `"${item.tanggal_kunjungan || '-'}"`,
        `"${(item.nama_kegiatan || item.nama_usaha || '').replace(/"/g, '""')}"`,
        `"${item.kategori || 'Umum'}"`,
        `"${(item.nama_pemrakarsa || '-').replace(/"/g, '""')}"`,
        `"${(item.lokasi_kegiatan || item.lokasi || '-').replace(/"/g, '""')}"`,
        `"${hasBap ? 'BAP Selesai' : 'Belum Ada BAP'}"`,
        `"${item.bap_pengawasans?.length || 0}"`
      ];
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Rekap_Pengawasan_DLH_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const categories = ['Semua', 'Industri', 'Fasyankes', 'Perumahan', 'Toko Modern', 'SPPG', 'Lainnya'];

  return (
    <div className="max-w-6xl mx-auto py-8 space-y-8 px-4 pb-24">
      
      {/* Sub Navigasi Pengawasan & Kembali ke Beranda */}
      <PengawasanSubNav />

      {/* Header Halaman (Aksen Biru Modul Pengawasan) */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-xs shrink-0">
            <ShieldCheck size={24} />
          </div>
          <div className="min-w-0">
            <h2 className="text-xl md:text-2xl font-black tracking-tight text-slate-900 leading-tight">
              Daftar Pengawasan
            </h2>
            <p className="text-xs sm:text-sm font-medium text-slate-600 mt-0.5">
              Pemantauan ketaatan lingkungan hidup, agenda inspeksi lapangan, dan integrasi BIDIDLH.apk.
            </p>
          </div>
        </div>

        <Link 
          href="/pengawasan/buat-agenda" 
          className="w-full md:w-auto px-5 min-h-[44px] bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 text-xs sm:text-sm shrink-0 whitespace-nowrap"
        >
          <Plus size={18} />
          <span>Buat Agenda Baru</span>
        </Link>
      </div>

      {fetchError && (
        <div role="alert" className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
          <AlertCircle size={16} className="shrink-0" />
          <span>{fetchError}</span>
        </div>
      )}

      {/* Kartu Ringkasan Metrik (Accessible Button + Aksen Garis Atas) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setStatusFilter('semua')}
          className={`text-left bg-white p-5 rounded-2xl border border-t-4 border-t-[#0EA5E9] transition-all cursor-pointer shadow-xs hover:shadow-md ${
            statusFilter === 'semua' ? 'border-sky-500 ring-2 ring-sky-100' : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-600">Total Data</span>
            <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 flex items-center justify-center shrink-0">
              <Layers size={16} />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black tabular-nums text-slate-900 mt-2">{metrics.total}</p>
          <p className="text-xs font-medium text-slate-500 mt-1">Seluruh agenda &amp; riwayat BAP</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('agenda')}
          className={`text-left bg-white p-5 rounded-2xl border border-t-4 border-t-[#0284C7] transition-all cursor-pointer shadow-xs hover:shadow-md ${
            statusFilter === 'agenda' ? 'border-sky-500 ring-2 ring-sky-100' : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-600">Agenda Terjadwal</span>
            <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 flex items-center justify-center shrink-0">
              <Calendar size={16} />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black tabular-nums text-sky-700 mt-2">{metrics.agenda}</p>
          <p className="text-xs font-medium text-slate-500 mt-1">Belum ada dokumen BAP</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('hari_ini')}
          className={`text-left bg-white p-5 rounded-2xl border border-t-4 border-t-[#F97316] transition-all cursor-pointer shadow-xs hover:shadow-md ${
            statusFilter === 'hari_ini' ? 'border-orange-500 ring-2 ring-orange-100' : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-600">Hari Ini</span>
            <div className="w-8 h-8 rounded-lg bg-orange-50 text-orange-700 border border-orange-200 flex items-center justify-center shrink-0">
              <Clock size={16} />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black tabular-nums text-orange-700 mt-2">{metrics.hariIni}</p>
          <p className="text-xs font-medium text-slate-500 mt-1">Jadwal inspeksi hari ini</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('selesai')}
          className={`text-left bg-white p-5 rounded-2xl border border-t-4 border-t-[#10B981] transition-all cursor-pointer shadow-xs hover:shadow-md ${
            statusFilter === 'selesai' ? 'border-emerald-500 ring-2 ring-emerald-100' : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-600">BAP Selesai</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
              <CheckCircle2 size={16} />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black tabular-nums text-emerald-700 mt-2">{metrics.selesai}</p>
          <p className="text-xs font-medium text-slate-500 mt-1">BAP pengawasan tersedia</p>
        </button>
      </div>

      {/* Filter Tabs & Search Bar & Export (Seragam) */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          
          {/* Status Tabs */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setStatusFilter('semua')}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase transition-all border ${
                statusFilter === 'semua' 
                  ? 'bg-slate-900 text-white border-slate-900 shadow-sm' 
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white'
              }`}
            >
              Semua ({metrics.total})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('agenda')}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase transition-all border ${
                statusFilter === 'agenda' 
                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm' 
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white'
              }`}
            >
              Belum BAP ({metrics.agenda})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('hari_ini')}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase transition-all border ${
                statusFilter === 'hari_ini' 
                  ? 'bg-amber-400 text-slate-900 border-amber-500 shadow-sm' 
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white'
              }`}
            >
              Hari Ini ({metrics.hariIni})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('selesai')}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase transition-all border ${
                statusFilter === 'selesai' 
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' 
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white'
              }`}
            >
              Ada BAP ({metrics.selesai})
            </button>
          </div>

          {/* Export Buttons */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider rounded-xl shadow-sm hover:shadow transition-all"
              title="Unduh Rekapitulasi Pengawasan Resmi (.xlsx) dengan Kop DLH"
            >
              <FileSpreadsheet size={15} />
              <span>Export Excel</span>
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black uppercase tracking-wider rounded-xl border border-slate-200 transition-colors"
              title="Unduh format CSV sederhana"
            >
              <span>CSV</span>
            </button>
          </div>
        </div>

        {/* Kategori Filters */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 shrink-0 mr-1">
            Kategori:
          </span>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-all border ${
                categoryFilter === cat
                  ? 'bg-teal-600 text-white border-teal-600 shadow-sm'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Search Bar Input */}
        <div className="relative">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari usaha, kegiatan, nama pemrakarsa, lokasi, atau token..."
            className="w-full pl-11 pr-10 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm font-bold text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-400 transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Tabel Data Pengawasan (Pas dalam container tanpa scroll horizontal) */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-700 text-xs font-black uppercase tracking-wider">
                <th className="px-2.5 py-3.5 w-10 text-center">No</th>
                <th className="px-3 py-3.5 whitespace-nowrap">Tanggal</th>
                <th className="px-3 py-3.5">Usaha / Kegiatan &amp; Lokasi</th>
                <th className="px-3 py-3.5 text-center whitespace-nowrap">Token &amp; Link</th>
                <th className="px-3 py-3.5 text-center whitespace-nowrap">Status</th>
                <th className="px-3 py-3.5 text-center whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center">
                    <LottieLoader size={130} text="MEMUAT DATA PENGAWASAN..." />
                  </td>
                </tr>
              ) : filteredData.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <ShieldCheck size={36} className="text-slate-300" />
                      <p className="font-bold text-sm text-slate-700 uppercase">
                        Tidak ada agenda atau pengawasan yang cocok.
                      </p>
                      <p className="text-xs text-slate-400">
                        Coba sesuaikan kata kunci pencarian atau ganti filter status.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedData.map((item, index) => {
                  const hasBap = isBapDone(item);
                  const praTerisi = item.pra_pengawasan_status === 'menunggu_validasi';
                  const urgency = getUrgency(item.tanggal_kunjungan);
                  const isCopied = copiedToken === item.token;
                  const isMandiriCopied = copiedMandiri === item.token;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                      {/* No */}
                      <td className="px-2.5 py-3.5 text-center font-bold tabular-nums text-slate-500 text-xs">
                        {(currentPage - 1) * pageSize + index + 1}
                      </td>

                      {/* Tanggal & Urgensi */}
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <div className="font-bold tabular-nums text-slate-800 text-xs sm:text-sm">
                          {item.tanggal_kunjungan ? item.tanggal_kunjungan.split('T')[0] : '-'}
                        </div>
                        <span className={`inline-block text-[11px] font-bold px-2 py-0.5 rounded-md border mt-1 ${urgency.color}`}>
                          {urgency.label}
                        </span>
                      </td>

                      {/* Usaha/Kegiatan, Pemrakarsa & Lokasi */}
                      <td className="px-3 py-3.5 min-w-0">
                        <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 text-[11px] font-bold rounded-md border border-slate-200">
                            {item.kategori || 'Umum'}
                          </span>
                          {item.nomor_nota_dinas && (
                            <span className="px-2 py-0.5 bg-sky-50 text-sky-800 text-[11px] font-bold font-mono rounded-md border border-sky-200" title="Nomor Nota Dinas Terintegrasi Arsip">
                              Nota: {item.nomor_nota_dinas}
                            </span>
                          )}
                        </div>
                        <p className="font-bold text-slate-900 text-sm leading-snug break-words">
                          {item.nama_kegiatan || item.nama_usaha || '-'}
                        </p>
                        {item.nama_pemrakarsa && (
                          <p className="text-xs text-slate-700 font-semibold mt-0.5">
                            Pemrakarsa: {item.nama_pemrakarsa}
                          </p>
                        )}
                        {item.lokasi_kegiatan || item.lokasi ? (
                          <p className="text-xs text-slate-500 font-medium mt-0.5 flex items-center gap-1">
                            <MapPin size={11} className="text-slate-400 shrink-0" />
                            <span className="line-clamp-1">{item.lokasi_kegiatan || item.lokasi}</span>
                          </p>
                        ) : null}
                      </td>

                      {/* Token & Link Mandiri */}
                      <td className="px-3 py-3.5 text-center">
                        {item.token ? (
                          <div className="inline-flex flex-col items-center gap-1.5">
                            <div className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 border border-slate-200 rounded-lg">
                              <span className="font-mono text-xs font-black text-slate-800">
                                {item.token}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopyLink(item.token)}
                                className="w-7 h-7 inline-flex items-center justify-center hover:bg-white rounded-md transition-colors text-slate-500 hover:text-sky-700"
                                title="Salin Kode Token"
                                aria-label="Salin kode token"
                              >
                                {isCopied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopyMandiriLink(item.token)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-[11px] font-black transition-colors whitespace-nowrap"
                              title={`Salin link form perusahaan: /pengawasan/mandiri/${item.token}`}
                            >
                              {isMandiriCopied ? <Check size={12} /> : <Copy size={12} />}
                              <span>{isMandiriCopied ? 'Tersalin!' : 'Copy Link Mandiri'}</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 font-bold">-</span>
                        )}
                      </td>

                      {/* Status BAP */}
                      <td className="px-3 py-3.5 text-center">
                        {hasBap ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-black rounded-lg whitespace-nowrap">
                            <CheckCircle2 size={13} className="text-emerald-600" />
                            <span>BAP Selesai</span>
                          </span>
                        ) : praTerisi ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 text-amber-900 border border-amber-300 text-xs font-black rounded-lg whitespace-nowrap">
                            <Clock size={13} className="text-amber-600" />
                            <span>Pra Terisi</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-800 border border-blue-200 text-xs font-black rounded-lg whitespace-nowrap">
                            <Calendar size={13} className="text-blue-600" />
                            <span>Menunggu</span>
                          </span>
                        )}
                      </td>

                      {/* Aksi */}
                      <td className="px-3 py-3.5 text-center whitespace-nowrap">
                        <div className="inline-flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedDetail(item)}
                            className="px-2.5 min-h-[38px] text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl transition-colors inline-flex items-center gap-1"
                            title="Lihat Detail Pengawasan"
                          >
                            <Eye size={13} />
                            <span>Detail</span>
                          </button>

                          {hasBap ? (
                            <Link
                              href="/pengawasan/arsip"
                              className="px-2.5 min-h-[38px] text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-colors inline-flex items-center gap-1 whitespace-nowrap"
                              title="Buka Berkas BAP di Arsip"
                            >
                              <FileText size={13} />
                              <span>Lihat BAP</span>
                            </Link>
                          ) : (
                            <Link
                              href={`/pengawasan/ba/isi/${item.id}`}
                              className="px-2.5 min-h-[38px] text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-xl transition-colors inline-flex items-center gap-1 shadow-xs whitespace-nowrap"
                              title="Isi Berita Acara (BAP)"
                            >
                              <Plus size={13} />
                              <span>Isi BAP</span>
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-bold">
            <div>
              Halaman {currentPage} dari {totalPages} ({filteredData.length} data)
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Halaman sebelumnya"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                className="min-w-[42px] min-h-[42px] inline-flex items-center justify-center border border-slate-200 rounded-xl hover:bg-slate-100 disabled:opacity-40 transition-colors"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                aria-label="Halaman berikutnya"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                className="min-w-[42px] min-h-[42px] inline-flex items-center justify-center border border-slate-200 rounded-xl hover:bg-slate-100 disabled:opacity-40 transition-colors"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal Popup Detail Pengawasan */}
      {selectedDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedDetail(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-xl max-h-[88vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center border border-sky-200 font-bold">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    Rincian Pengawasan
                  </h3>
                  <span className="text-xs font-semibold text-slate-500">
                    ID #{selectedDetail.id} • Kategori {selectedDetail.kategori || 'Umum'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup rincian pengawasan"
                onClick={() => setSelectedDetail(null)}
                className="w-10 h-10 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-700 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-3.5 flex-1 min-h-0 overflow-y-auto custom-scrollbar text-xs">
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1">
                <span className="text-xs font-bold text-slate-500">
                  Nama Usaha / Kegiatan
                </span>
                <p className="text-sm font-bold text-slate-900">
                  {selectedDetail.nama_kegiatan || selectedDetail.nama_usaha || '-'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-xs font-bold text-slate-500">
                    Pemrakarsa
                  </span>
                  <p className="font-bold text-slate-800 text-sm">
                    {selectedDetail.nama_pemrakarsa || '-'}
                  </p>
                </div>

                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-xs font-bold text-slate-500">
                    Tanggal Kunjungan
                  </span>
                  <p className="font-bold tabular-nums text-slate-800 text-sm">
                    {selectedDetail.tanggal_kunjungan ? selectedDetail.tanggal_kunjungan.split('T')[0] : '-'}
                  </p>
                </div>
              </div>

              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1">
                <span className="text-xs font-bold text-slate-500">
                  Lokasi Kegiatan
                </span>
                <p className="font-semibold text-slate-800 text-sm">
                  {selectedDetail.lokasi_kegiatan || selectedDetail.lokasi || '-'}
                </p>
              </div>

              {/* Integrasi Nota Dinas (Arsip) */}
              <div className="p-4 bg-sky-50/70 border border-sky-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-sky-900 flex items-center gap-1.5">
                    <Archive size={14} className="text-sky-600" />
                    Terintegrasi Modul Arsip
                  </span>
                  <Link
                    href="/arsip/nota-dinas"
                    className="text-xs font-bold text-sky-700 hover:text-sky-900 underline flex items-center gap-1"
                  >
                    <span>Buka Arsip</span>
                    <ExternalLink size={12} />
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-600 font-semibold block">Nomor Nota Dinas</span>
                    <span className="font-mono font-bold text-slate-900">{selectedDetail.nomor_nota_dinas || 'Otomatis di-generate sistem'}</span>
                  </div>
                  <div>
                    <span className="text-slate-600 font-semibold block">Nomor Berita Acara (BAP)</span>
                    <span className="font-mono font-bold text-sky-800">
                      {`600.4/${(selectedDetail.nomor_nota_dinas || '').split('/')[1] || '001'}/BAP/17/${new Date(selectedDetail.tanggal_kunjungan || new Date()).getFullYear()}`}
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-amber-50 p-4 sm:p-5 rounded-2xl border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 text-xs font-black text-amber-950 uppercase tracking-wide">
                      <Lock size={14} className="text-amber-700 shrink-0" aria-hidden="true" />
                      <span>Evaluasi Kepatuhan &amp; Pelanggaran</span>
                    </span>
                    {selectedDetail.token && (
                      <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-white/80 border border-amber-200 text-amber-900">
                        {selectedDetail.token}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-amber-900 leading-relaxed">
                    Kalkulasi pelanggaran dari isian mandiri dan hasil verifikasi lapangan tim pengawas menggunakan passcode server.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDendaTarget({
                      id: selectedDetail.id,
                      title: selectedDetail.nama_kegiatan || selectedDetail.nama_pemrakarsa || '',
                    });
                  }}
                  className="px-5 min-h-[44px] bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-black transition-colors inline-flex items-center justify-center gap-2 shrink-0 shadow-sm"
                >
                  <Calculator size={15} aria-hidden="true" />
                  <span>Hitung Pelanggaran</span>
                </button>
              </div>

              {selectedDetail.token && (
                <div className="space-y-3">
                  <div className="bg-emerald-50/80 p-4 rounded-xl border border-emerald-300 space-y-2.5">
                    <div>
                      <span className="text-xs font-black text-emerald-950 block">
                        Link Pengisian Mandiri Perusahaan / Fasyankes (Tanpa Data Dinas)
                      </span>
                      <span className="font-mono text-xs font-bold text-emerald-900 break-all block mt-1 bg-white px-2.5 py-2 rounded-lg border border-emerald-200">
                        {`${typeof window !== 'undefined' ? window.location.origin : 'https://bididlh.vercel.app'}/pengawasan/mandiri/${selectedDetail.token}`}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyMandiriLink(selectedDetail.token)}
                        className="px-4 min-h-[40px] bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-colors inline-flex items-center gap-1.5"
                      >
                        {copiedMandiri === selectedDetail.token ? <Check size={14} /> : <Copy size={14} />}
                        <span>{copiedMandiri === selectedDetail.token ? 'Link Mandiri Disalin!' : 'Copy Link Mandiri'}</span>
                      </button>
                      <Link
                        href={`/pengawasan/mandiri/${selectedDetail.token}`}
                        target="_blank"
                        className="px-4 min-h-[40px] bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-400 rounded-xl text-xs font-bold transition-colors inline-flex items-center gap-1.5"
                      >
                        <span>Buka Form Mandiri</span>
                        <ExternalLink size={13} />
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2 bg-slate-50">
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="px-4 min-h-[42px] bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold rounded-xl text-xs transition-colors"
              >
                Tutup
              </button>

              {isBapDone(selectedDetail) ? (
                <Link
                  href="/pengawasan/arsip"
                  className="px-5 min-h-[42px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-colors inline-flex items-center gap-1.5"
                >
                  <FileText size={14} />
                  <span>Buka di Arsip BAP</span>
                </Link>
              ) : (
                <Link
                  href={`/pengawasan/ba/isi/${selectedDetail.id}`}
                  className="px-5 min-h-[42px] bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-xl text-xs transition-colors inline-flex items-center gap-1.5"
                >
                  <Plus size={14} />
                  <span>Isi BAP Sekarang</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      <DendaCalculatorModal
        pengawasanId={dendaTarget?.id ?? null}
        title={dendaTarget?.title}
        onClose={() => setDendaTarget(null)}
      />

    </div>
  );
}
