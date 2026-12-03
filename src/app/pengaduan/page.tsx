'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { 
  Plus, 
  ArrowLeft, 
  AlertTriangle, 
  ExternalLink, 
  Search, 
  Copy, 
  Check, 
  Clock, 
  CheckCircle2, 
  FileCheck, 
  MapPin, 
  User, 
  X, 
  ChevronLeft, 
  ChevronRight, 
  FileSpreadsheet,
  FileText,
  Layers,
  Smartphone,
  AlertCircle
} from 'lucide-react';
import LottieLoader from '@/components/LottieLoader';
import { appAlert } from '@/components/AppDialogProvider';

export default function PengaduanListPage() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  
  // Search & Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'semua' | 'menunggu' | 'terisi' | 'selesai'>('semua');
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [copiedPublicLink, setCopiedPublicLink] = useState<string | null>(null);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    fetch('/api/pengaduan')
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(json.error || `Gagal memuat data pengaduan (HTTP ${res.status})`);
        }
        setData(json.data || []);
        setFetchError(null);
      })
      .catch(err => {
        console.error('Gagal mengambil data pengaduan:', err);
        setFetchError(err instanceof Error ? err.message : 'Gagal mengambil data pengaduan.');
      })
      .finally(() => setLoading(false));
  }, []);

  // Summary Metrics
  const metrics = useMemo(() => {
    const total = data.length;
    const menunggu = data.filter(d => d.status_tahapan === 'Menunggu Isian' || (!d.nama_pelapor && !d.ba_url)).length;
    const terisi = data.filter(d => (d.status_tahapan === 'Form Terisi' || d.nama_pelapor) && !d.ba_url).length;
    const selesai = data.filter(d => !!d.ba_url || d.status_tahapan === 'Selesai' || d.status_tahapan === 'BA Selesai').length;
    return { total, menunggu, terisi, selesai };
  }, [data]);

  // Filtered & Searched Data
  const filteredData = useMemo(() => {
    return data.filter(item => {
      // Filter Status
      if (statusFilter === 'menunggu') {
        const isMenunggu = item.status_tahapan === 'Menunggu Isian' || (!item.nama_pelapor && !item.ba_url);
        if (!isMenunggu) return false;
      } else if (statusFilter === 'terisi') {
        const isTerisi = (item.status_tahapan === 'Form Terisi' || item.nama_pelapor) && !item.ba_url;
        if (!isTerisi) return false;
      } else if (statusFilter === 'selesai') {
        const isSelesai = !!item.ba_url || item.status_tahapan === 'Selesai' || item.status_tahapan === 'BA Selesai';
        if (!isSelesai) return false;
      }

      // Filter Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchPerihal = (item.perihal || '').toLowerCase().includes(q);
        const matchPelapor = (item.nama_pelapor || '').toLowerCase().includes(q);
        const matchTerlapor = (item.nama_terlapor || '').toLowerCase().includes(q);
        const matchLokasi = (item.lokasi_aduan || '').toLowerCase().includes(q);
        const matchToken = (item.token || '').toLowerCase().includes(q);
        const matchNota = (item.nomor_nota_dinas || '').toLowerCase().includes(q);
        const matchHp = (item.no_hp || item.telepon || item.telp_pelapor || '').toLowerCase().includes(q);
        return matchPerihal || matchPelapor || matchTerlapor || matchLokasi || matchToken || matchNota || matchHp;
      }

      return true;
    });
  }, [data, statusFilter, searchQuery]);

  // Reset pagination when filter/search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter]);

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

  // Copy Link Form Pelapor / Hasil Publik (serupa Copy Link Mandiri di Pengawasan)
  const handleCopyPublicLink = (item: {
    token?: string | null;
    ba_url?: string | null;
    status_tahapan?: string | null;
    catatan_verlap?: string | null;
    hasil_verlap?: string | null;
  }) => {
    if (!item?.token) return;
    const isFinished =
      !!item.ba_url ||
      item.status_tahapan === 'Selesai' ||
      item.status_tahapan === 'BA Selesai' ||
      item.status_tahapan === 'Sudah Diverifikasi Lapangan' ||
      !!item.catatan_verlap ||
      !!item.hasil_verlap;
    const path = isFinished
      ? `/pengaduan/hasil/${item.token}`
      : `/pengaduan/token?token=${encodeURIComponent(item.token)}`;
    const url = `${window.location.origin}${path}`;
    navigator.clipboard.writeText(url);
    setCopiedPublicLink(item.token);
    setTimeout(() => setCopiedPublicLink(null), 2500);
  };

  // Export to Excel (.xlsx) Resmi ber-Kop DLH
  const handleExportExcel = () => {
    const params = new URLSearchParams();
    if (statusFilter !== 'semua') params.set('status', statusFilter);
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    window.location.href = `/api/export/pengaduan?${params.toString()}`;
  };

  // Export to CSV
  const handleExportCSV = () => {
    if (filteredData.length === 0) {
      appAlert('Tidak ada data aduan untuk diekspor.');
      return;
    }

    const headers = [
      'No',
      'Token Aduan',
      'Nomor Nota Dinas',
      'Tanggal',
      'Perihal / Judul Aduan',
      'Nama Pelapor',
      'No Telp Pelapor',
      'Pihak Terlapor',
      'Lokasi Kejadian',
      'Status Tahapan',
      'Status Dokumen BA'
    ];

    const rows = filteredData.map((item, index) => [
      index + 1,
      `"${item.token || '-'}"`,
      `"${item.nomor_nota_dinas || '-'}"`,
      `"${item.tanggal || '-'}"`,
      `"${(item.perihal || '').replace(/"/g, '""')}"`,
      `"${(item.nama_pelapor || '-').replace(/"/g, '""')}"`,
      `"${(item.no_hp || item.telepon || item.telp_pelapor || '-').replace(/"/g, '""')}"`,
      `"${(item.nama_terlapor || '-').replace(/"/g, '""')}"`,
      `"${(item.lokasi_aduan || '-').replace(/"/g, '""')}"`,
      `"${item.status_tahapan || 'Menunggu Isian'}"`,
      `"${item.ba_url ? 'Ada Berita Acara' : 'Belum Ada BA'}"`
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Rekap_Pengaduan_DLH_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-6xl mx-auto py-8 space-y-8 px-4 pb-24">
      
      {/* Tombol Kembali ke Beranda */}
      <Link 
        href="/" 
        className="inline-flex items-center gap-2 text-sm text-slate-700 font-bold transition-colors bg-white border border-slate-200 px-4 py-2.5 min-h-[42px] rounded-xl shadow-xs hover:bg-slate-50 hover:text-slate-900"
      >
        <ArrowLeft size={16} /> Kembali ke Beranda
      </Link>

      {/* Header Halaman */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex-1 w-full">
          <div className="w-14 h-14 rounded-2xl bg-orange-600 text-white flex items-center justify-center shadow-xs shrink-0">
            <AlertTriangle size={28} />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-slate-900 leading-tight">
              Daftar Pengaduan
            </h1>
            <p className="text-sm font-medium text-slate-600 mt-1">
              Rekap data, sinkronisasi langsung BIDIDLH.apk, dan dokumentasi aduan lingkungan hidup
            </p>
          </div>
        </div>

        <Link 
          href="/pengaduan/tambah" 
          className="w-full md:w-auto px-6 py-3.5 min-h-[44px] bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-2xl shadow-sm transition-colors flex items-center justify-center gap-2.5 text-sm shrink-0 whitespace-nowrap"
        >
          <Plus size={18} />
          <span>Catat Pengaduan</span>
        </Link>
      </div>

      {fetchError && (
        <div
          role="alert"
          className="flex items-center gap-3 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold"
        >
          <AlertCircle size={18} className="text-rose-600 shrink-0" />
          <span>{fetchError}</span>
        </div>
      )}

      {/* Kartu Ringkasan Metrik */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Total Aduan */}
        <button
          type="button"
          onClick={() => setStatusFilter('semua')}
          className={`text-left bg-white p-5 rounded-2xl border-2 border-t-4 border-t-orange-500 transition-all cursor-pointer shadow-xs hover:shadow-sm ${
            statusFilter === 'semua' ? 'border-orange-500 ring-2 ring-orange-100 bg-orange-50/30' : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">Total Aduan</span>
            <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center">
              <Layers size={16} />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-2 tabular-nums">{metrics.total}</p>
          <p className="text-xs font-medium text-slate-500 mt-1">Semua laporan terdaftar</p>
        </button>

        {/* Menunggu Isian */}
        <button
          type="button"
          onClick={() => setStatusFilter('menunggu')}
          className={`text-left bg-white p-5 rounded-2xl border-2 border-t-4 border-t-amber-500 transition-all cursor-pointer shadow-xs hover:shadow-sm ${
            statusFilter === 'menunggu' ? 'border-amber-500 ring-2 ring-amber-100 bg-amber-50/30' : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">Menunggu Isian</span>
            <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
              <Smartphone size={16} />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-amber-600 mt-2 tabular-nums">{metrics.menunggu}</p>
          <p className="text-xs font-medium text-slate-500 mt-1">Otomatis tampil di BIDIDLH.apk</p>
        </button>

        {/* Form Terisi */}
        <button
          type="button"
          onClick={() => setStatusFilter('terisi')}
          className={`text-left bg-white p-5 rounded-2xl border-2 border-t-4 border-t-sky-500 transition-all cursor-pointer shadow-xs hover:shadow-sm ${
            statusFilter === 'terisi' ? 'border-sky-500 ring-2 ring-sky-100 bg-sky-50/30' : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">Form Terisi</span>
            <div className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center">
              <FileCheck size={16} />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-sky-700 mt-2 tabular-nums">{metrics.terisi}</p>
          <p className="text-xs font-medium text-slate-500 mt-1">Siap verlap / tindak lanjut</p>
        </button>

        {/* Selesai / Ada BA */}
        <button
          type="button"
          onClick={() => setStatusFilter('selesai')}
          className={`text-left bg-white p-5 rounded-2xl border-2 border-t-4 border-t-emerald-500 transition-all cursor-pointer shadow-xs hover:shadow-sm ${
            statusFilter === 'selesai' ? 'border-emerald-500 ring-2 ring-emerald-100 bg-emerald-50/30' : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">Selesai / Ada BA</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 size={16} />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-emerald-600 mt-2 tabular-nums">{metrics.selesai}</p>
          <p className="text-xs font-medium text-slate-500 mt-1">BA penanganan tersedia</p>
        </button>
      </div>

      {/* Filter Tabs & Search Bar & Export */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          
          {/* Status Tabs */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setStatusFilter('semua')}
              className={`px-4 py-2 min-h-[42px] rounded-xl text-xs font-bold transition-colors border tabular-nums ${
                statusFilter === 'semua' 
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs' 
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Semua ({metrics.total})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('menunggu')}
              className={`px-4 py-2 min-h-[42px] rounded-xl text-xs font-bold transition-colors border tabular-nums ${
                statusFilter === 'menunggu' 
                  ? 'bg-amber-500 text-white border-amber-600 shadow-xs' 
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Menunggu Isian ({metrics.menunggu})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('terisi')}
              className={`px-4 py-2 min-h-[42px] rounded-xl text-xs font-bold transition-colors border tabular-nums ${
                statusFilter === 'terisi' 
                  ? 'bg-sky-600 text-white border-sky-700 shadow-xs' 
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Form Terisi ({metrics.terisi})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('selesai')}
              className={`px-4 py-2 min-h-[42px] rounded-xl text-xs font-bold transition-colors border tabular-nums ${
                statusFilter === 'selesai' 
                  ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs' 
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Selesai ({metrics.selesai})
            </button>
          </div>

          {/* Export Buttons */}
          <div className="flex items-center gap-2 self-end lg:self-auto">
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[42px] rounded-xl text-xs font-bold transition-colors bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
              title="Unduh Rekapitulasi Pengaduan Resmi (.xlsx) dengan Kop DLH"
            >
              <FileSpreadsheet size={15} />
              <span>Export Excel</span>
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[42px] rounded-xl text-xs font-bold transition-colors bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200"
              title="Unduh format CSV sederhana"
            >
              <span>CSV</span>
            </button>
          </div>
        </div>

        {/* Real-time Search Bar */}
        <div className="relative">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari perihal, nama pelapor, nama terlapor, lokasi kejadian, atau token aduan..."
            aria-label="Cari pengaduan"
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-11 pr-12 py-3 min-h-[44px] text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-orange-500 focus:ring-2 focus:ring-orange-100 outline-none transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Hapus pencarian"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Tabel Data Pengaduan */}
      <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-md">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b-2 border-slate-200">
                <th className="p-4 text-xs font-black text-slate-900 uppercase tracking-widest border-r border-slate-200 w-12 text-center">No</th>
                <th className="p-4 text-xs font-black text-slate-900 uppercase tracking-widest border-r border-slate-200 w-44">Token & Tanggal</th>
                <th className="p-4 text-xs font-black text-slate-900 uppercase tracking-widest border-r border-slate-200">Perihal & Rincian Aduan</th>
                <th className="p-4 text-xs font-black text-slate-900 uppercase tracking-widest border-r border-slate-200 w-40 text-center">Status</th>
                <th className="p-4 text-xs font-black text-slate-900 uppercase tracking-widest w-36 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-12 text-center text-slate-500 font-bold uppercase tracking-widest">
                    <LottieLoader size={120} text="MEMUAT DATA PENGADUAN..." />
                  </td>
                </tr>
              ) : filteredData.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-12 text-center text-slate-500 font-bold uppercase tracking-widest">
                    <div className="max-w-md mx-auto space-y-3">
                      <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto text-slate-400">
                        <AlertTriangle size={28} />
                      </div>
                      <p className="text-base font-black text-slate-800">Tidak ada data pengaduan yang cocok.</p>
                      <p className="text-xs text-slate-400 font-semibold normal-case">
                        {searchQuery ? `Tidak ditemukan hasil dengan kata kunci "${searchQuery}". Coba ganti kata pencarian.` : 'Belum ada pengaduan tercatat pada filter ini.'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedData.map((item, index) => {
                  const itemIndex = (currentPage - 1) * pageSize + index + 1;
                  const isSelesai = !!item.ba_url || item.status_tahapan === 'Selesai' || item.status_tahapan === 'BA Selesai';
                  const hasVerlapDone = isSelesai || item.status_tahapan === 'Sudah Diverifikasi Lapangan' || !!item.catatan_verlap || !!item.hasil_verlap;
                  const isMenunggu = item.status_tahapan === 'Menunggu Isian' || (!item.nama_pelapor && !item.ba_url);
                  const isCopied = copiedToken === item.token;
                  const isPublicCopied = copiedPublicLink === item.token;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* Nomor */}
                      <td className="p-4 text-sm font-mono font-bold text-slate-900 border-r border-slate-100 text-center tabular-nums">
                        {itemIndex}
                      </td>

                      {/* Token & Tanggal */}
                      <td className="p-4 border-r border-slate-100 space-y-1.5">
                        {item.token ? (
                          <div className="flex flex-col items-start gap-1.5">
                            <div className="inline-flex items-center gap-1 px-2 py-0.5 bg-orange-50 border border-orange-200 rounded-lg">
                              <span className="font-mono font-bold text-xs text-orange-800 tabular-nums">
                                {item.token}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopyLink(item.token)}
                                aria-label={`Salin token ${item.token}`}
                                className="w-7 h-7 flex items-center justify-center text-slate-500 hover:text-orange-700 hover:bg-white rounded-md transition-colors"
                                title="Salin kode token"
                              >
                                {isCopied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopyPublicLink(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-[11px] font-black transition-colors whitespace-nowrap"
                              title={hasVerlapDone ? 'Salin link hasil tindak lanjut publik' : 'Salin link form isian pelapor'}
                            >
                              {isPublicCopied ? <Check size={12} /> : <Copy size={12} />}
                              <span>{isPublicCopied ? 'Tersalin!' : hasVerlapDone ? 'Copy Link Hasil' : 'Copy Link Form'}</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 italic font-mono">-</span>
                        )}

                        <div className="flex items-center gap-1 text-xs font-medium text-slate-500 whitespace-nowrap tabular-nums">
                          <Clock size={12} className="text-slate-400 shrink-0" />
                          <span>
                            {item.tanggal ? new Date(item.tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'}
                          </span>
                        </div>

                        {item.nomor_nota_dinas && (
                          <div className="flex items-center gap-1 font-mono text-xs font-semibold text-sky-800 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-md tabular-nums" title={`Nomor Nota Dinas: ${item.nomor_nota_dinas}`}>
                            <FileText size={12} className="text-sky-600 shrink-0" />
                            <span className="truncate max-w-[140px]">{item.nomor_nota_dinas}</span>
                          </div>
                        )}
                      </td>

                      {/* Perihal & Rincian */}
                      <td className="p-4 border-r border-slate-100 space-y-2">
                        <p className="text-sm font-bold text-slate-900 leading-snug">
                          {item.perihal || 'Pengaduan Tanpa Judul'}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-slate-600">
                          {item.nama_pelapor && (
                            <span className="inline-flex items-center gap-1">
                              <User size={13} className="text-orange-600" />
                              <span className="font-bold text-slate-800">{item.nama_pelapor}</span>
                              {(item.no_hp || item.telepon || item.telp_pelapor) && (
                                <span className="text-slate-500 font-mono tabular-nums">({item.no_hp || item.telepon || item.telp_pelapor})</span>
                              )}
                            </span>
                          )}

                          {item.nama_terlapor && (
                            <span className="inline-flex items-center gap-1 text-slate-600">
                              <span className="text-slate-400">Terlapor:</span>
                              <span className="font-bold text-slate-800">{item.nama_terlapor}</span>
                            </span>
                          )}

                          {item.lokasi_aduan && (
                            <span className="inline-flex items-center gap-1 text-slate-500">
                              <MapPin size={13} className="text-rose-500 shrink-0" />
                              <span className="line-clamp-1">{item.lokasi_aduan}</span>
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="p-4 border-r border-slate-100 text-center whitespace-nowrap">
                        <div className="space-y-1.5">
                          {isSelesai ? (
                            <span className="inline-block bg-emerald-100 text-emerald-800 font-bold text-xs px-3 py-1 rounded-full border border-emerald-300">
                              Selesai (Ada BA)
                            </span>
                          ) : isMenunggu ? (
                            <span className="inline-block bg-amber-100 text-amber-800 font-bold text-xs px-3 py-1 rounded-full border border-amber-300">
                              Menunggu Isian
                            </span>
                          ) : (
                            <span className="inline-block bg-sky-100 text-sky-800 font-bold text-xs px-3 py-1 rounded-full border border-sky-300">
                              Form Terisi
                            </span>
                          )}

                          {/* Lampiran Flags */}
                          <div className="flex items-center justify-center gap-1 text-xs font-semibold">
                            {item.dokumentasi_url && (
                              <span className="text-orange-700 bg-orange-50 px-2 py-0.5 rounded border border-orange-200">
                                Foto ✓
                              </span>
                            )}
                            {item.ba_url && (
                              <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                BA ✓
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Aksi */}
                      <td className="p-4 text-center whitespace-nowrap">
                        <Link 
                          href={`/pengaduan/detail/${item.id}`} 
                          className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-slate-900 bg-white hover:bg-slate-100 border border-slate-300 px-3.5 py-2 min-h-[42px] rounded-xl transition-colors shadow-xs"
                        >
                          <ExternalLink size={14} />
                          <span>Detail</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Paginasi */}
        {!loading && filteredData.length > 0 && (
          <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-semibold text-slate-600">
            <div className="tabular-nums">
              Menampilkan <span className="font-bold text-slate-900">{(currentPage - 1) * pageSize + 1}</span> - <span className="font-bold text-slate-900">{Math.min(currentPage * pageSize, filteredData.length)}</span> dari <span className="font-bold text-slate-900">{filteredData.length}</span> pengaduan
              {searchQuery && <span className="text-slate-500 ml-1">(difilter dari total {data.length})</span>}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
                disabled={currentPage === 1}
                aria-label="Halaman sebelumnya"
                className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white shadow-xs transition-colors"
                title="Halaman Sebelumnya"
              >
                <ChevronLeft size={16} />
              </button>

              <div className="flex items-center gap-1 px-1 flex-wrap justify-center">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                  <button
                    key={page}
                    type="button"
                    onClick={() => setCurrentPage(page)}
                    aria-label={`Halaman ${page}`}
                    aria-current={currentPage === page ? 'page' : undefined}
                    className={`min-w-[42px] min-h-[42px] px-2 rounded-xl text-xs font-bold tabular-nums transition-colors ${
                      currentPage === page 
                        ? 'bg-orange-600 text-white shadow-xs' 
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {page}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
                disabled={currentPage >= totalPages}
                aria-label="Halaman selanjutnya"
                className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white shadow-xs transition-colors"
                title="Halaman Selanjutnya"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
