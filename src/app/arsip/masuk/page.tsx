'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { 
  Inbox, 
  FileText, 
  ArrowLeft, 
  Plus, 
  Search, 
  Download, 
  Upload,
  Calendar,
  Building2,
  Trash2,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  X,
  FileSpreadsheet
} from 'lucide-react';
import LottieLoader from '@/components/LottieLoader';
import { appAlert, appConfirm } from '@/components/AppDialogProvider';

type ArsipMasuk = {
  id: number;
  kode_klasifikasi: string;
  nomor_berkas: string;
  nomor_isi_berkas: string;
  nomor_item: string;
  kode_klasifikasi_1: string;
  kode_klasifikasi_2: string;
  kode_klasifikasi_3: string;
  kode_klasifikasi_4: string;
  nomor_surat_masuk?: string;
  tanggal_surat: string;
  tanggal_terima: string;
  asal_surat: string;
  perihal: string;
  jumlah?: number;
  status_surat?: string;
  file_url?: string;
  created_at: string;
};

export default function DaftarArsipMasukPage() {
  const [docs, setDocs] = useState<ArsipMasuk[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedYear, setSelectedYear] = useState<string>('semua');
  
  const [isImporting, setIsImporting] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const fetchDocs = () => {
    setLoading(true);
    fetch('/api/arsip-masuk')
      .then(res => res.json())
      .then(res => {
        setDocs(res.data || []);
      })
      .catch(err => console.error('Gagal mengambil data surat masuk:', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchDocs();
  }, []);

  useEffect(() => {
    if (!isImportModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsImportModalOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isImportModalOpen]);

  // Ambil daftar tahun unik dari tanggal_surat / tanggal_terima
  const availableYears = useMemo(() => {
    const years = new Set<string>();
    docs.forEach(d => {
      const tgl = d.tanggal_surat || d.tanggal_terima;
      if (tgl) {
        const y = tgl.split('-')[0];
        if (y && y.length === 4) years.add(y);
      }
    });
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [docs]);

  // Filter Data
  const filteredDocs = useMemo(() => {
    return docs.filter(d => {
      // Filter Tahun
      if (selectedYear !== 'semua') {
        const tgl = d.tanggal_surat || d.tanggal_terima || '';
        if (!tgl.startsWith(selectedYear)) return false;
      }

      // Filter Search
      if (search.trim()) {
        const q = search.toLowerCase();
        const perihal = (d.perihal || '').toLowerCase();
        const asal = (d.asal_surat || '').toLowerCase();
        const noBerkas = (d.nomor_berkas || '').toLowerCase();
        const noIsi = (d.nomor_isi_berkas || '').toLowerCase();
        const noItem = (d.nomor_item || '').toLowerCase();
        const kode = (d.kode_klasifikasi || '').toLowerCase();

        return perihal.includes(q) || 
               asal.includes(q) || 
               noBerkas.includes(q) || 
               noIsi.includes(q) || 
               noItem.includes(q) || 
               kode.includes(q);
      }

      return true;
    });
  }, [docs, selectedYear, search]);

  // Reset pagination when search/year changes
  useEffect(() => {
    setCurrentPage(1);
  }, [search, selectedYear]);

  const totalPages = Math.ceil(filteredDocs.length / itemsPerPage) || 1;
  const paginatedDocs = filteredDocs.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const handleExportExcel = () => {
    window.location.href = '/api/export/arsip-masuk';
  };

  const handleImportExcel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile) {
      await appAlert('Pilih file Excel (.xlsx) atau CSV terlebih dahulu.');
      return;
    }

    setIsImporting(true);
    const formData = new FormData();
    formData.append('file', importFile);

    try {
      const res = await fetch('/api/import/arsip-masuk', {
        method: 'POST',
        body: formData,
      });

      const result = await res.json();
      if (!res.ok) {
        await appAlert(result.error || 'Gagal mengimpor file');
      } else {
        setIsImportModalOpen(false);
        setImportFile(null);
        await appAlert(`Berhasil mengimpor ${result.count} baris data!`);
        fetchDocs();
      }
    } catch {
      await appAlert('Terjadi kesalahan jaringan saat impor data');
    } finally {
      setIsImporting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!(await appConfirm('Apakah Anda yakin ingin menghapus arsip surat masuk ini?'))) return;
    try {
      const res = await fetch(`/api/arsip-masuk?id=${id}`, { method: 'DELETE' });
      const result = await res.json();
      if (res.ok) {
        fetchDocs();
      } else {
        appAlert(result.error || 'Gagal menghapus data');
      }
    } catch (err) {
      appAlert('Terjadi kesalahan saat menghapus');
    }
  };

  // Helper menggabungkan kode klasifikasi menjadi 1 badge
  const formatKodeKlasifikasi = (d: ArsipMasuk) => {
    if (d.kode_klasifikasi) {
      return d.kode_klasifikasi.split(' - ')[0].trim();
    }
    const parts = [d.kode_klasifikasi_1, d.kode_klasifikasi_2, d.kode_klasifikasi_3, d.kode_klasifikasi_4].filter(Boolean);
    return parts.length > 0 ? parts.join('.') : '-';
  };

  return (
    <div className="max-w-7xl mx-auto py-8 space-y-8 pb-24 px-4">
      
      {/* Tombol Kembali ke Hub Persuratan */}
      <Link 
        href="/arsip/persuratan" 
        className="inline-flex items-center gap-2 min-h-[44px] text-xs text-slate-800 font-bold transition-colors bg-white border border-slate-200 px-4 rounded-xl shadow-xs hover:bg-slate-50 hover:border-slate-300 uppercase tracking-wide"
      >
        <ArrowLeft size={16} /> Kembali ke Persuratan
      </Link>

      {/* Header Halaman */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 shrink-0 rounded-2xl bg-sky-50 text-sky-700 border border-sky-200 flex items-center justify-center shadow-xs">
            <Inbox size={28} />
          </div>
          <div>
            <h2 className="text-2xl md:text-3xl font-black tracking-tight text-slate-900 uppercase">
              Buku Agenda Surat Masuk
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 font-bold mt-1 uppercase">
              Pencatatan dan Pengarsipan Surat Resmi dari Pihak Eksternal
            </p>
          </div>
        </div>
        
        {/* Tombol Aksi Header */}
        <div className="flex items-center flex-wrap gap-2.5">
          <button 
            type="button"
            onClick={() => { setImportFile(null); setIsImportModalOpen(true); }} 
            disabled={isImporting} 
            className="bg-amber-50 hover:bg-amber-100 text-amber-900 px-4 min-h-[42px] rounded-xl text-xs font-black border border-amber-300 shadow-xs transition-colors flex items-center gap-2 uppercase tracking-wider disabled:opacity-50"
            title="Impor file Excel atau CSV"
          >
            {isImporting ? <LottieLoader size={20} /> : <Upload size={16} />} 
            <span>Import Excel</span>
          </button>

          <button 
            type="button"
            onClick={handleExportExcel} 
            className="bg-emerald-50 hover:bg-emerald-100 text-emerald-900 px-4 min-h-[42px] rounded-xl text-xs font-black border border-emerald-300 shadow-xs transition-colors flex items-center gap-2 uppercase tracking-wider"
            title="Unduh seluruh data dalam format Excel"
          >
            <Download size={16} /> 
            <span>Export Excel</span>
          </button>

          <div className="bg-slate-100 px-4 min-h-[42px] rounded-xl border border-slate-200 flex items-center gap-2 text-xs font-black text-slate-800 uppercase tracking-wider tabular-nums">
            <FileText size={16} className="text-sky-600" />
            <span>Total {docs.length} Surat</span>
          </div>

          <Link 
            href="/arsip/masuk/tambah" 
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 min-h-[42px] rounded-xl text-xs font-black shadow-xs transition-colors flex items-center gap-2 uppercase tracking-wider"
          >
            <Plus size={16} /> 
            <span>Catat Surat Masuk</span>
          </Link>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          
          {/* Real-time Search Box */}
          <div className="relative flex-1">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input 
              type="text" 
              placeholder="Cari perihal, asal surat, nomor berkas, atau kode klasifikasi..." 
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full bg-slate-50 border-2 border-slate-200 text-slate-900 text-sm font-bold rounded-xl pl-11 pr-10 py-3 focus:bg-white focus:border-blue-600 outline-none transition-all placeholder:text-slate-400"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {/* Filter Tahun Surat */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-black text-slate-500 uppercase tracking-wider shrink-0">
              Tahun:
            </span>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="bg-slate-50 border-2 border-slate-200 text-slate-900 text-xs font-black rounded-xl px-4 py-3 outline-none focus:bg-white focus:border-blue-600 cursor-pointer uppercase"
            >
              <option value="semua">Semua Tahun</option>
              {availableYears.map(year => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
          </div>

        </div>
      </div>

      {/* Tabel Data Surat Masuk (Modern NeoBrutalism) */}
      <div className="bg-white border border-slate-200 shadow-md rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b-2 border-slate-200 text-xs font-black text-slate-900 uppercase tracking-wider">
                <th className="p-4 border-r border-slate-200 w-12 text-center">No</th>
                <th className="p-4 border-r border-slate-200 w-36 text-center">No. Berkas & Item</th>
                <th className="p-4 border-r border-slate-200 w-32 text-center">Kode Klasifikasi</th>
                <th className="p-4 border-r border-slate-200">Asal & Perihal Surat</th>
                <th className="p-4 border-r border-slate-200 w-44">Tanggal</th>
                <th className="p-4 border-r border-slate-200 w-24 text-center">File</th>
                <th className="p-4 w-20 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-12 text-center text-slate-500 font-bold uppercase tracking-widest">
                    <LottieLoader size={120} text="MEMUAT BUKU AGENDA..." />
                  </td>
                </tr>
              ) : filteredDocs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-12 text-center text-slate-500 font-bold uppercase tracking-widest">
                    <div className="max-w-md mx-auto space-y-2">
                      <Inbox size={32} className="mx-auto text-slate-300" />
                      <p className="text-base font-black text-slate-800">Tidak ada data surat masuk.</p>
                      <p className="text-xs text-slate-400 font-semibold normal-case">
                        {search ? `Tidak ada hasil dengan kata kunci "${search}".` : 'Belum ada surat masuk yang tercatat pada filter ini.'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedDocs.map((d, index) => {
                  const itemIndex = (currentPage - 1) * itemsPerPage + index + 1;
                  const kodeKlasifikasiStr = formatKodeKlasifikasi(d);

                  return (
                    <tr key={d.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* Nomor Urut */}
                      <td className="p-4 border-r border-slate-100 text-center font-mono tabular-nums font-black text-slate-800">
                        {itemIndex}
                      </td>

                      {/* No. Berkas & Item */}
                      <td className="p-4 border-r border-slate-100 text-center">
                        <div className="space-y-1">
                          <span className="inline-block bg-slate-100 text-slate-800 font-mono tabular-nums font-bold text-xs px-2.5 py-0.5 rounded-lg border border-slate-200">
                            B: {d.nomor_berkas || '-'}
                          </span>
                          <div className="text-xs text-slate-500 font-mono tabular-nums font-bold">
                            Isi: {d.nomor_isi_berkas || '-'} • Item: {d.nomor_item || '-'}
                          </div>
                        </div>
                      </td>

                      {/* Kode Klasifikasi (1 Kolom Terpadu) */}
                      <td className="p-4 border-r border-slate-100 text-center">
                        <span className="inline-block font-mono font-bold text-xs bg-sky-50 text-sky-900 border border-sky-200 px-2.5 py-1 rounded-lg">
                          {kodeKlasifikasiStr}
                        </span>
                      </td>

                      {/* Asal & Perihal Surat */}
                      <td className="p-4 border-r border-slate-100 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-xs font-black text-slate-500 uppercase">
                          <Building2 size={13} className="text-sky-600 shrink-0" />
                          <span>Dari: <strong className="text-slate-900">{d.asal_surat}</strong></span>
                        </div>
                        <p className="font-bold text-slate-900 text-sm leading-snug">
                          {d.perihal}
                        </p>
                        {d.status_surat && d.status_surat !== 'Biasa' && (
                          <span className="inline-block text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                            {d.status_surat}
                          </span>
                        )}
                      </td>

                      {/* Tanggal */}
                      <td className="p-4 border-r border-slate-100 space-y-1 text-xs">
                        <div className="flex items-center gap-1.5 text-slate-700 font-bold">
                          <Calendar size={13} className="text-slate-400 shrink-0" />
                          <span>Surat: <strong className="font-mono tabular-nums">{d.tanggal_surat || '-'}</strong></span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-500 font-semibold text-xs">
                          <span>Terima: <span className="font-mono tabular-nums">{d.tanggal_terima || '-'}</span></span>
                        </div>
                      </td>

                      {/* File */}
                      <td className="p-4 border-r border-slate-100 text-center">
                        {d.file_url ? (
                          <a 
                            href={d.file_url} 
                            target="_blank" 
                            rel="noreferrer" 
                            className="inline-flex items-center gap-1 text-xs font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 px-2.5 py-1.5 rounded-lg transition-colors"
                            title="Buka dokumen surat"
                          >
                            <ExternalLink size={12} />
                            <span>Lihat</span>
                          </a>
                        ) : (
                          <span className="text-slate-400 text-xs italic">-</span>
                        )}
                      </td>

                      {/* Aksi */}
                      <td className="p-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleDelete(d.id)}
                          aria-label={`Hapus surat masuk ${d.perihal}`}
                          className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Hapus arsip surat ini"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Paginasi Data */}
        {!loading && filteredDocs.length > 0 && (
          <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-bold text-slate-600">
            <div className="tabular-nums">
              Menampilkan <span className="font-black text-slate-900 font-mono">{(currentPage - 1) * itemsPerPage + 1}</span> - <span className="font-black text-slate-900 font-mono">{Math.min(currentPage * itemsPerPage, filteredDocs.length)}</span> dari <span className="font-black text-slate-900 font-mono">{filteredDocs.length}</span> surat masuk
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
                disabled={currentPage === 1}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 shadow-xs"
                title="Halaman Sebelumnya"
                aria-label="Halaman Sebelumnya"
              >
                <ChevronLeft size={16} />
              </button>

              <div className="flex items-center gap-1 px-2 font-mono tabular-nums">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                  <button
                    key={page}
                    type="button"
                    onClick={() => setCurrentPage(page)}
                    aria-label={`Halaman ${page}`}
                    className={`min-w-[36px] min-h-[36px] rounded-lg text-xs font-black transition-colors ${
                      currentPage === page 
                        ? 'bg-sky-600 text-white shadow-xs' 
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
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 shadow-xs"
                title="Halaman Selanjutnya"
                aria-label="Halaman Selanjutnya"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {isImportModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-masuk-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          onClick={() => setIsImportModalOpen(false)}
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 id="import-masuk-title" className="font-black text-slate-900 text-sm uppercase tracking-wide flex items-center gap-2">
                <FileSpreadsheet size={16} className="text-amber-600" /> Impor Arsip Surat Masuk
              </h3>
              <button type="button" onClick={() => setIsImportModalOpen(false)} aria-label="Tutup modal impor" className="w-9 h-9 rounded-lg bg-slate-200 hover:bg-slate-300 flex items-center justify-center text-slate-600">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleImportExcel} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-2">Pilih File Excel / CSV (.xlsx, .csv)</label>
                <input
                  type="file"
                  accept=".xlsx,.csv"
                  onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-700 font-bold file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border file:border-amber-300 file:text-xs file:font-bold file:bg-amber-50 file:text-amber-900 hover:file:bg-amber-100 cursor-pointer"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setIsImportModalOpen(false)} className="px-4 min-h-[42px] rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 uppercase">
                  Batal
                </button>
                <button type="submit" disabled={isImporting || !importFile} className="px-5 min-h-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase disabled:opacity-50">
                  {isImporting ? 'Mengimpor...' : 'Mulai Impor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
