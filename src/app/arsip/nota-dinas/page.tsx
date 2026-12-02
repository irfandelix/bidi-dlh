'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { 
  FileText, 
  ArrowLeft, 
  Plus, 
  Search, 
  Download, 
  Upload, 
  Calendar,
  Trash2,
  ExternalLink,
  Building2,
  X,
  Eye,
  Copy,
  Check,
  Info
} from 'lucide-react';
import LottieLoader from '@/components/LottieLoader';
import { appAlert, appConfirm } from '@/components/AppDialogProvider';

type NotaDinas = {
  id: number;
  no_urut: number;
  nama_nota: string;
  tanggal_nota: string;
  dari_bagian: string;
  nomor_otomatis: string;
  created_at: string;
  keterangan?: string;
  file_url?: string;
  pemohon?: {
    nama: string;
    jabatan: string;
  };
};

const resolveFileUrl = (url?: string): string => {
  if (!url) return '#';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `https://drive.google.com/file/d/${url}/view`;
};

export default function DaftarArsipNotaDinasPage() {
  const [docs, setDocs] = useState<NotaDinas[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterBagian, setFilterBagian] = useState('Semua');
  const [selectedYear, setSelectedYear] = useState('Semua');
  const [showImportModal, setShowImportModal] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  // State untuk modal unggah berkas susulan
  const [uploadModalDoc, setUploadModalDoc] = useState<NotaDinas | null>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [isUploadingFile, setIsUploadingFile] = useState(false);

  // State untuk modal rincian detail nota dinas & salin perihal
  const [selectedDetailDoc, setSelectedDetailDoc] = useState<NotaDinas | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [copiedModalText, setCopiedModalText] = useState(false);

  const handleCopyPerihal = (id: number, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const fetchDocs = () => {
    fetch('/api/arsip-nota-dinas')
      .then(res => res.json())
      .then(res => {
        setDocs(res.data || []);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchDocs();
  }, []);

  useEffect(() => {
    if (!uploadModalDoc && !selectedDetailDoc && !showImportModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (uploadModalDoc) setUploadModalDoc(null);
        else if (selectedDetailDoc) setSelectedDetailDoc(null);
        else if (showImportModal) setShowImportModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [uploadModalDoc, selectedDetailDoc, showImportModal]);

  // Ekstrak daftar tahun unik dari data nota dinas
  const availableYears = useMemo(() => {
    const years = new Set<string>();
    docs.forEach(d => {
      if (d.tanggal_nota) {
        const y = d.tanggal_nota.substring(0, 4);
        if (y && !isNaN(Number(y))) years.add(y);
      }
    });
    return Array.from(years).sort().reverse();
  }, [docs]);

  const filteredDocs = useMemo(() => {
    return docs.filter(d => {
      const matchSearch = 
        (d.nama_nota || '').toLowerCase().includes(search.toLowerCase()) || 
        (d.nomor_otomatis || '').toLowerCase().includes(search.toLowerCase()) ||
        (d.pemohon?.nama || '').toLowerCase().includes(search.toLowerCase()) ||
        (d.keterangan || '').toLowerCase().includes(search.toLowerCase());

      const matchBagian = filterBagian === 'Semua' || d.dari_bagian?.toLowerCase() === filterBagian.toLowerCase();
      
      const docYear = d.tanggal_nota ? d.tanggal_nota.substring(0, 4) : '';
      const matchYear = selectedYear === 'Semua' || docYear === selectedYear;

      return matchSearch && matchBagian && matchYear;
    });
  }, [docs, search, filterBagian, selectedYear]);

  const totalPages = Math.ceil(filteredDocs.length / itemsPerPage) || 1;
  const paginatedDocs = useMemo(() => {
    return filteredDocs.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  }, [filteredDocs, currentPage, itemsPerPage]);

  const handleDelete = async (id: number) => {
    if (!await appConfirm('Apakah Anda yakin ingin menghapus data nota dinas ini secara permanen?')) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/arsip-nota-dinas?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        setDocs(prev => prev.filter(d => d.id !== id));
      } else {
        const errData = await res.json();
        appAlert(`Gagal menghapus: ${errData.error || 'Terjadi kesalahan'}`);
      }
    } catch (err: any) {
      appAlert(`Terjadi kesalahan: ${err.message}`);
    } finally {
      setDeletingId(null);
    }
  };

  // Upload berkas susulan untuk nota dinas yang belum ada lampirannya
  const handleUploadSusulan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadModalDoc || !uploadFile) return;

    setIsUploadingFile(true);
    try {
      const formData = new FormData();
      formData.append('file', uploadFile);

      const upRes = await fetch('/api/arsip-nota-dinas/upload', {
        method: 'POST',
        body: formData
      });
      const upData = await upRes.json();
      if (!upRes.ok) throw new Error(upData.error || 'Gagal mengunggah file');

      const patchRes = await fetch('/api/arsip-nota-dinas', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: uploadModalDoc.id,
          file_url: upData.url
        })
      });
      if (!patchRes.ok) throw new Error('Gagal memperbarui tautan berkas');

      // Update state lokal
      setDocs(prev => prev.map(item => item.id === uploadModalDoc.id ? { ...item, file_url: upData.url } : item));
      setUploadModalDoc(null);
      setUploadFile(null);
      appAlert('Berkas nota dinas berhasil diunggah!');
    } catch (err: any) {
      appAlert(`Gagal upload: ${err.message}`);
    } finally {
      setIsUploadingFile(false);
    }
  };

  const handleExportExcel = async () => {
    const XLSX = await import('xlsx');
    const dataToExport = filteredDocs.map((d, index) => ({
      "No": index + 1,
      "Pemohon": d.pemohon ? d.pemohon.nama : 'Tanpa Pemohon',
      "Jabatan Pemohon": d.pemohon ? d.pemohon.jabatan : '',
      "Bagian": d.dari_bagian || 'Umum',
      "Tanggal": d.tanggal_nota,
      "Nomor Nota Dinas": d.nomor_otomatis,
      "Perihal / Isi": d.nama_nota,
      "Keterangan": d.keterangan || '-',
      "Link File": resolveFileUrl(d.file_url)
    }));

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Nota Dinas");
    XLSX.writeFile(workbook, `Buku_Register_Nota_Dinas_${selectedYear !== 'Semua' ? selectedYear : 'Semua_Tahun'}.xlsx`);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    
    try {
      const XLSX = await import('xlsx');
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array', cellDates: true });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet) as any[];

      const payload = jsonData.map(row => {
        let tgl = row['Tanggal'];
        if (tgl instanceof Date) {
          const offset = tgl.getTimezoneOffset();
          tgl = new Date(tgl.getTime() - (offset * 60 * 1000)).toISOString().split('T')[0];
        } else if (typeof tgl === 'number') {
          const excelDate = new Date(Math.round((tgl - 25569) * 86400 * 1000));
          tgl = excelDate.toISOString().split('T')[0];
        } else if (!tgl) {
          tgl = new Date().toISOString().split('T')[0];
        }

        const nomorOtomatis = row['Nomor Otomatis'] || row['Nomor Nota Dinas'] || '';
        let bagian = row['Bagian'] || 'Umum';
        
        if (!row['Bagian']) {
          if (nomorOtomatis.includes('/PG/')) bagian = 'Pengaduan';
          else if (nomorOtomatis.includes('/PW/')) bagian = 'Pengawasan';
          else if (nomorOtomatis.includes('/PL/')) bagian = 'Perizinan';
        }

        return {
          nama_nota: row['Nama Nota Dinas'] || row['Perihal / Isi'] || row['Isi'] || 'Tanpa Subjek',
          tanggal_nota: tgl,
          dari_bagian: bagian,
          nomor_otomatis: nomorOtomatis,
          keterangan: row['Keterangan'] || null
        };
      });

      const res = await fetch('/api/import/nota-dinas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: payload })
      });

      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error);
      
      appAlert(`Berhasil mengimpor ${resData.count} data!`);
      fetchDocs();
    } catch (error: any) {
      appAlert(`Gagal mengimpor data: ${error.message}`);
      console.error(error);
    } finally {
      setIsImporting(false);
      setShowImportModal(false);
    }
  };

  const getBagianBadgeClass = (bagian: string) => {
    const b = (bagian || '').toLowerCase();
    if (b.includes('pengaduan') || b.includes('aduan')) return 'bg-orange-50 text-orange-700 border-orange-200';
    if (b.includes('pengawasan')) return 'bg-sky-50 text-sky-700 border-sky-200';
    if (b.includes('perizinan')) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  if (loading) {
    return <div className="min-h-[50vh] flex items-center justify-center"><LottieLoader size={150} text="MEMUAT REGISTER NOTA DINAS..." /></div>;
  }

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 space-y-6 pb-20">
      
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 bg-white p-6 md:p-8 rounded-3xl border border-slate-200 shadow-xs text-slate-900 relative overflow-hidden">
        <div className="flex items-center gap-4 relative z-10">
          <Link 
            href="/arsip/persuratan" 
            className="w-12 h-12 rounded-2xl bg-slate-50 text-slate-700 border border-slate-200 flex items-center justify-center hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0"
            title="Kembali ke Hub Persuratan"
            aria-label="Kembali ke Hub Persuratan"
          >
            <ArrowLeft size={22} />
          </Link>
          <div className="w-14 h-14 shrink-0 rounded-2xl bg-slate-800 text-white flex items-center justify-center shadow-xs">
            <FileText size={28} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl md:text-3xl font-black tracking-tight text-slate-900 uppercase">
                Buku Register Nota Dinas
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-orange-50 text-orange-800 border border-orange-200">
                Auto Format
              </span>
            </div>
            <p className="text-xs md:text-sm text-slate-500 font-medium mt-1">
              Pusat pencatatan, penomoran terpadu, dan penerbitan template resmi Nota Dinas DLH Kab. Sragen.
            </p>
          </div>
        </div>
        
        {/* Action Controls */}
        <div className="flex items-center flex-wrap gap-3 relative z-10">
          <button 
            type="button"
            onClick={() => setShowImportModal(true)} 
            className="bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-slate-900 px-4 min-h-[42px] rounded-xl text-xs font-bold border border-slate-200 shadow-xs transition-colors flex items-center gap-2 uppercase tracking-wider"
          >
            <Upload size={16} /> Import
          </button>

          <button 
            type="button"
            onClick={handleExportExcel} 
            className="bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-slate-900 px-4 min-h-[42px] rounded-xl text-xs font-bold border border-slate-200 shadow-xs transition-colors flex items-center gap-2 uppercase tracking-wider"
          >
            <Download size={16} /> Export
          </button>

          <Link 
            href="/arsip/nota-dinas/tambah" 
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 min-h-[42px] rounded-xl text-xs font-bold shadow-xs transition-colors flex items-center gap-2 uppercase tracking-wider"
          >
            <Plus size={16} /> Buat Nota Dinas
          </Link>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row gap-3 items-center">
        {/* Search Input */}
        <div className="relative flex-1 w-full">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
            <Search size={18} />
          </div>
          <input 
            type="text" 
            placeholder="Cari perihal, nomor nota dinas, pemohon, atau keterangan..." 
            value={search}
            onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
            className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-sm font-medium rounded-xl pl-10 pr-4 py-2.5 focus:bg-white focus:border-slate-500 transition-colors outline-none placeholder:text-slate-400"
          />
        </div>

        {/* Filter Bagian */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="relative w-full md:w-48">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
              <Building2 size={16} />
            </div>
            <select 
              value={filterBagian}
              onChange={e => { setFilterBagian(e.target.value); setCurrentPage(1); }}
              className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold uppercase rounded-xl pl-9 pr-8 py-2.5 focus:bg-white focus:border-slate-500 transition-colors outline-none cursor-pointer appearance-none"
            >
              <option value="Semua">Semua Bagian</option>
              <option value="Pengaduan">Pengaduan</option>
              <option value="Pengawasan">Pengawasan</option>
              <option value="Perizinan">Perizinan</option>
              <option value="Umum">Umum / Sekretariat</option>
            </select>
          </div>

          {/* Filter Tahun */}
          <div className="relative w-full md:w-40">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
              <Calendar size={16} />
            </div>
            <select 
              value={selectedYear}
              onChange={e => { setSelectedYear(e.target.value); setCurrentPage(1); }}
              className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold uppercase rounded-xl pl-9 pr-8 py-2.5 focus:bg-white focus:border-slate-500 transition-colors outline-none cursor-pointer appearance-none"
            >
              <option value="Semua">Semua Tahun</option>
              {availableYears.map(year => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Quick Result Stat */}
        <div className="text-xs font-bold text-slate-500 whitespace-nowrap px-3 py-2 bg-slate-100 rounded-xl tabular-nums">
          Total: <span className="text-slate-900">{filteredDocs.length}</span> Arsip
        </div>
      </div>

      {/* Dynamic Data Table */}
      <div className="bg-white border border-slate-200 shadow-md rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-700 text-xs font-bold uppercase tracking-wider">
                <th className="px-5 py-4 w-12 text-center">No</th>
                <th className="px-5 py-4 min-w-[130px]">Tanggal</th>
                <th className="px-5 py-4 min-w-[190px]">Nomor Nota Dinas</th>
                <th className="px-5 py-4 min-w-[120px]">Bagian</th>
                <th className="px-5 py-4 min-w-[360px]">Perihal / Isi Lengkap Nota Dinas</th>
                <th className="px-5 py-4 min-w-[180px]">Pemohon</th>
                <th className="px-5 py-4 min-w-[120px] text-center">Berkas Lampiran</th>
                <th className="px-5 py-4 min-w-[130px] text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {paginatedDocs.length > 0 ? (
                paginatedDocs.map((d, index) => {
                  const globalIndex = (currentPage - 1) * itemsPerPage + index + 1;
                  return (
                    <tr key={d.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-4 text-center font-bold text-slate-400 text-xs tabular-nums">
                        {globalIndex}
                      </td>

                      <td className="px-5 py-4 text-slate-600 font-medium whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 tabular-nums">
                          <Calendar size={13} className="text-slate-400" />
                          {d.tanggal_nota || '-'}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <span className="font-mono text-xs font-bold px-2.5 py-1 bg-slate-100 text-slate-800 border border-slate-200 rounded-md">
                          {d.nomor_otomatis || '-'}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <span className={`inline-block px-2.5 py-1 rounded-md text-xs font-bold border ${getBagianBadgeClass(d.dari_bagian)}`}>
                          {d.dari_bagian || 'Umum'}
                        </span>
                      </td>

                      <td className="px-5 py-4 min-w-[360px]">
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2 group">
                            <p className="font-semibold text-slate-900 leading-relaxed text-xs md:text-sm whitespace-normal break-words">
                              {d.nama_nota || '-'}
                            </p>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleCopyPerihal(d.id, d.nama_nota)}
                                title="Salin Teks Perihal"
                                aria-label="Salin teks perihal"
                                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-md transition-colors"
                              >
                                {copiedId === d.id ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                              </button>
                              <button
                                type="button"
                                onClick={() => setSelectedDetailDoc(d)}
                                title="Buka Detail Rincian"
                                aria-label="Buka detail rincian"
                                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-md transition-colors"
                              >
                                <Eye size={14} />
                              </button>
                            </div>
                          </div>

                          {d.keterangan && (
                            <div className="bg-slate-50 border border-slate-200/90 rounded-lg p-2 text-xs text-slate-600 flex items-start gap-1.5 leading-relaxed">
                              <span className="font-bold text-slate-500 shrink-0 uppercase tracking-wide text-xs">Ket:</span>
                              <span className="whitespace-normal break-words">{d.keterangan}</span>
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        {d.pemohon ? (
                          <div>
                            <p className="font-bold text-slate-900 text-xs uppercase">{d.pemohon.nama}</p>
                            {d.pemohon.jabatan && (
                              <p className="text-xs text-slate-500 leading-tight">{d.pemohon.jabatan}</p>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 italic">Tanpa Pemohon</span>
                        )}
                      </td>

                      <td className="px-5 py-4 text-center">
                        {d.file_url ? (
                          <a 
                            href={resolveFileUrl(d.file_url)} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-sky-50 text-sky-700 border border-sky-200 rounded-lg text-xs font-bold hover:bg-sky-100 transition-colors"
                            title="Buka Dokumen Nota Dinas"
                          >
                            <ExternalLink size={12} /> Buka File
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setUploadModalDoc(d)}
                            className="inline-flex items-center gap-1 px-2.5 min-h-[36px] bg-slate-50 text-slate-700 hover:text-slate-900 border border-slate-200 hover:border-slate-300 rounded-lg text-xs font-medium hover:bg-slate-100 transition-colors"
                            title="Unggah berkas untuk nota dinas ini"
                          >
                            <Upload size={12} /> Unggah
                          </button>
                        )}
                      </td>

                      <td className="px-5 py-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button 
                            type="button"
                            onClick={() => setSelectedDetailDoc(d)}
                            className="px-2.5 min-h-[36px] text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 hover:text-slate-900 border border-slate-200 rounded-lg transition-colors inline-flex items-center gap-1"
                            title="Lihat Rincian Lengkap"
                          >
                            <Eye size={13} />
                            <span>Detail</span>
                          </button>
                          <button 
                            type="button"
                            onClick={() => handleDelete(d.id)}
                            disabled={deletingId === d.id}
                            className="px-2.5 min-h-[36px] text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors inline-flex items-center gap-1 disabled:opacity-50"
                            title="Hapus Nota Dinas"
                          >
                            <Trash2 size={13} />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="px-6 py-16 text-center text-slate-500 bg-white">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400">
                        <FileText size={28} />
                      </div>
                      <p className="font-bold text-sm text-slate-700 uppercase tracking-wider">
                        Tidak ada register nota dinas yang cocok.
                      </p>
                      <p className="text-xs text-slate-400">
                        Coba sesuaikan kata kunci pencarian, filter bagian, atau tahun.
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="bg-slate-50 border-t border-slate-200 p-4 md:p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <span className="text-xs font-bold text-slate-600 uppercase tabular-nums">
              Menampilkan {paginatedDocs.length} dari {filteredDocs.length} nota dinas (Halaman {currentPage} dari {totalPages})
            </span>
            <div className="flex gap-2">
              <button 
                type="button"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-4 min-h-[42px] bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 uppercase shadow-xs hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white transition-colors"
              >
                Sebelumnya
              </button>
              <button 
                type="button"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-4 min-h-[42px] bg-slate-800 text-white rounded-xl text-xs font-bold uppercase shadow-xs hover:bg-slate-900 disabled:opacity-40 disabled:hover:bg-slate-800 transition-colors"
              >
                Selanjutnya
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal Unggah Berkas Susulan */}
      {uploadModalDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="upload-nota-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
          onClick={() => setUploadModalDoc(null)}
        >
          <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-2xl max-w-md w-full" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                  <Upload size={20} />
                </div>
                <div>
                  <h3 id="upload-nota-title" className="text-sm font-bold text-slate-900 uppercase">Unggah Berkas Nota Dinas</h3>
                  <p className="text-xs text-slate-500 font-mono">{uploadModalDoc.nomor_otomatis}</p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => setUploadModalDoc(null)} 
                aria-label="Tutup modal unggah"
                className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-slate-600 mb-4 line-clamp-2">
              <strong>Perihal:</strong> {uploadModalDoc.nama_nota}
            </p>

            <form onSubmit={handleUploadSusulan} className="space-y-4">
              <label className="block w-full border-2 border-dashed border-slate-300 hover:border-slate-500 rounded-2xl p-6 text-center cursor-pointer hover:bg-slate-50/50 transition-colors">
                <input 
                  type="file" 
                  accept=".pdf, .docx, .doc, .jpg, .png" 
                  className="hidden" 
                  onChange={e => setUploadFile(e.target.files?.[0] || null)}
                  disabled={isUploadingFile}
                  required
                />
                <div className="flex flex-col items-center gap-2">
                  <Upload className="text-slate-600" size={28} />
                  <span className="text-xs font-bold text-slate-700">
                    {uploadFile ? uploadFile.name : 'Pilih Berkas Lampiran / PDF'}
                  </span>
                  <span className="text-xs text-slate-400">PDF, DOCX, atau Gambar</span>
                </div>
              </label>

              <div className="flex gap-2">
                <button 
                  type="button"
                  onClick={() => setUploadModalDoc(null)}
                  disabled={isUploadingFile}
                  className="w-1/2 px-4 min-h-[42px] bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold uppercase transition-colors disabled:opacity-50"
                >
                  Batal
                </button>
                <button 
                  type="submit"
                  disabled={isUploadingFile || !uploadFile}
                  className="w-1/2 px-4 min-h-[42px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold uppercase transition-colors shadow-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {isUploadingFile ? <LottieLoader size={16} /> : <Upload size={14} />}
                  <span>Unggah</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail Lengkap Nota Dinas */}
      {selectedDetailDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-nota-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
          onClick={() => setSelectedDetailDoc(null)}
        >
          <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-8 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto space-y-6" onClick={(e) => e.stopPropagation()}>
            
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                  <FileText size={24} />
                </div>
                <div>
                  <h3 id="detail-nota-title" className="text-base md:text-lg font-black text-slate-900 uppercase">
                    Rincian Lengkap Nota Dinas
                  </h3>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    <span className="font-mono text-xs font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                      {selectedDetailDoc.nomor_otomatis}
                    </span>
                    <span className={`inline-block px-2 py-0.5 rounded text-xs font-bold border ${getBagianBadgeClass(selectedDetailDoc.dari_bagian)}`}>
                      {selectedDetailDoc.dari_bagian || 'Umum'}
                    </span>
                  </div>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => setSelectedDetailDoc(null)} 
                aria-label="Tutup modal detail"
                className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
                title="Tutup"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Content */}
            <div className="space-y-4">
              {/* Box Perihal Lengkap */}
              <div className="bg-slate-50 border border-slate-200 p-5 rounded-2xl space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Info size={14} className="text-slate-600" />
                    Perihal / Isi Nota Dinas
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(selectedDetailDoc.nama_nota);
                      setCopiedModalText(true);
                      setTimeout(() => setCopiedModalText(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 px-2.5 min-h-[36px] rounded-lg transition-colors"
                  >
                    {copiedModalText ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                    <span>{copiedModalText ? 'Perihal Disalin' : 'Salin Perihal'}</span>
                  </button>
                </div>
                <p className="text-sm md:text-base font-semibold text-slate-900 leading-relaxed whitespace-pre-wrap break-words">
                  {selectedDetailDoc.nama_nota}
                </p>
              </div>

              {/* Rincian Atribut */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-slate-500 font-bold uppercase tracking-wider block text-xs">Tanggal Nota:</span>
                  <span className="font-bold text-slate-800 text-sm tabular-nums">{selectedDetailDoc.tanggal_nota || '-'}</span>
                </div>

                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-slate-500 font-bold uppercase tracking-wider block text-xs">Asal Bagian:</span>
                  <span className="font-bold text-slate-800 text-sm">{selectedDetailDoc.dari_bagian || 'Umum'}</span>
                </div>

                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-slate-500 font-bold uppercase tracking-wider block text-xs">Pemohon:</span>
                  <span className="font-bold text-slate-800 text-sm uppercase">
                    {selectedDetailDoc.pemohon?.nama || 'Tanpa Pemohon'}
                  </span>
                  {selectedDetailDoc.pemohon?.jabatan && (
                    <p className="text-xs text-slate-500">{selectedDetailDoc.pemohon.jabatan}</p>
                  )}
                </div>

                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-slate-500 font-bold uppercase tracking-wider block text-xs">Berkas Dokumen:</span>
                  {selectedDetailDoc.file_url ? (
                    <a 
                      href={resolveFileUrl(selectedDetailDoc.file_url)} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="inline-flex items-center gap-1.5 px-3 min-h-[36px] bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-bold transition-colors mt-0.5"
                    >
                      <ExternalLink size={13} />
                      <span>Buka File Lampiran</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const target = selectedDetailDoc;
                        setSelectedDetailDoc(null);
                        setUploadModalDoc(target);
                      }}
                      className="inline-flex items-center gap-1 px-3 min-h-[36px] bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-xs font-bold transition-colors mt-0.5"
                    >
                      <Upload size={13} />
                      <span>Unggah File Sekarang</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Keterangan Tambahan jika ada */}
              {selectedDetailDoc.keterangan && (
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-slate-500 font-bold uppercase tracking-wider block text-xs">Keterangan / Catatan:</span>
                  <p className="text-xs text-slate-700 font-medium leading-relaxed whitespace-pre-wrap">
                    {selectedDetailDoc.keterangan}
                  </p>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="pt-4 border-t border-slate-100 flex justify-end">
              <button 
                type="button"
                onClick={() => setSelectedDetailDoc(null)}
                className="px-6 min-h-[42px] bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}


      {/* Import Modal */}
      {showImportModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-nota-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
          onClick={() => setShowImportModal(false)}
        >
          <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-2xl max-w-md w-full" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">
                  <Upload size={20} />
                </div>
                <div>
                  <h3 id="import-nota-title" className="text-base font-bold text-slate-900 uppercase">Import Data Excel</h3>
                  <p className="text-xs text-slate-500 font-medium">Buku Register Nota Dinas</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                aria-label="Tutup modal import"
                className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 mb-5 text-xs text-slate-600 leading-relaxed">
              Pastikan kolom file Excel memuat: <strong className="text-slate-800">Nama Nota Dinas / Perihal, Tanggal, Bagian, Nomor Otomatis</strong>.
            </div>
            
            <div className="space-y-4">
              <label className="block w-full border-2 border-dashed border-slate-300 hover:border-slate-500 rounded-2xl p-8 text-center cursor-pointer hover:bg-slate-50/50 transition-colors">
                <input 
                  type="file" 
                  accept=".xlsx, .xls, .csv" 
                  className="hidden" 
                  onChange={handleFileUpload}
                  disabled={isImporting}
                />
                {isImporting ? (
                  <div className="flex flex-col items-center gap-3">
                    <LottieLoader size={30} />
                    <span className="text-xs font-bold text-slate-700 uppercase">Mengimpor Berkas...</span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <Upload className="text-slate-600" size={32} />
                    <span className="text-xs font-bold text-slate-700 uppercase">Pilih Berkas Excel</span>
                    <span className="text-xs text-slate-400">Format .xlsx atau .xls</span>
                  </div>
                )}
              </label>

              <button 
                type="button"
                onClick={() => setShowImportModal(false)}
                disabled={isImporting}
                className="w-full px-4 min-h-[42px] bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold uppercase transition-colors disabled:opacity-50"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
