'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, FileText, CheckCircle2, Clock, User, MapPin, ExternalLink, Download, X, Copy, Share2, Camera, Users, Check, Plus } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { use } from 'react';
import LottieLoader from '@/components/LottieLoader';
import { getDriveWebLink, getDriveImageUrl } from '@/lib/driveImage';
import { appAlert } from '@/components/AppDialogProvider';

const supabase = createClient();

export default function DetailPengaduanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [suratData, setSuratData] = useState({
    yth: '',
    dari: 'Kepala Dinas Lingkungan Hidup Kabupaten Sragen',
    tembusan: '',
    hal: 'Tindak Lanjut Pengaduan Masyarakat',
    sifat: 'Biasa',
    lampiran: '-'
  });
  const [petugas, setPetugas] = useState<string[]>(['']);
  const [masterPetugas, setMasterPetugas] = useState<any[]>([]);
  const [loadingMasterPetugas, setLoadingMasterPetugas] = useState(false);
  const [foto1, setFoto1] = useState<File | null>(null);
  const [ketFoto1, setKetFoto1] = useState('');
  const [foto2, setFoto2] = useState<File | null>(null);
  const [ketFoto2, setKetFoto2] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  async function fetchData() {
    const { data: fetch, error } = await supabase
      .from('pengaduans')
      .select('*')
      .eq('id', id)
      .single();
      
    if (error || !fetch) {
      setErrorMsg('Data tiket pengaduan tidak ditemukan.');
    } else {
      setData(fetch);
      setSuratData(prev => ({ ...prev, hal: `Hasil Tindak Lanjut Aduan Masyarakat terkait ${(fetch as any).perihal}` }));
      if ((fetch as any).ket_foto1) setKetFoto1((fetch as any).ket_foto1);
      if ((fetch as any).ket_foto2) setKetFoto2((fetch as any).ket_foto2);
    }
  }

  useEffect(() => {
    async function loadData() {
      await fetchData();
      setLoadingMasterPetugas(true);
      fetch('/api/pengaturan/tim-pengaduan')
        .then(res => res.json())
        .then(res => {
          if (res.data) setMasterPetugas(res.data);
        })
        .catch(err => console.error('Gagal memuat master tim_pengaduan:', err))
        .finally(() => setLoadingMasterPetugas(false));
      setLoading(false);
    }
    loadData();
  }, [id]);

  useEffect(() => {
    if (!showGenerateModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGenerateModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGenerateModal]);

  const togglePetugasFromMaster = (namaPetugas: string) => {
    if (petugas.includes(namaPetugas)) {
      const filtered = petugas.filter(p => p !== namaPetugas);
      setPetugas(filtered.length > 0 ? filtered : ['']);
    } else {
      const cleanList = petugas.filter(p => p.trim() !== '');
      setPetugas([...cleanList, namaPetugas]);
    }
  };

  const addPetugasManual = () => {
    setPetugas([...petugas, '']);
  };

  const removePetugas = (index: number) => {
    const next = petugas.filter((_, i) => i !== index);
    setPetugas(next.length > 0 ? next : ['']);
  };

  const updatePetugasName = (index: number, val: string) => {
    const next = [...petugas];
    next[index] = val;
    setPetugas(next);
  };

  const handleGenerateSurat = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsGenerating(true);
    
    try {
      // Upload photos first if they exist
      let foto1_url = '';
      let foto2_url = '';

      if (foto1) {
        const fd = new FormData();
        fd.append('file', foto1);
        fd.append('folderName', data.nama_terlapor || 'Surat');
        const r1 = await fetch('/api/pengaduan/upload', { method: 'POST', body: fd });
        const d1 = await r1.json();
        if (d1.error) throw new Error('Gagal upload foto 1: ' + d1.error);
        foto1_url = d1.url;
      }

      if (foto2) {
        const fd = new FormData();
        fd.append('file', foto2);
        fd.append('folderName', data.nama_terlapor || 'Surat');
        const r2 = await fetch('/api/pengaduan/upload', { method: 'POST', body: fd });
        const d2 = await r2.json();
        if (d2.error) throw new Error('Gagal upload foto 2: ' + d2.error);
        foto2_url = d2.url;
      }

      let fotosToPass = Array.isArray(data.foto_verlap_list) ? [...data.foto_verlap_list] : [];
      if (foto1_url) fotosToPass.push({ url: foto1_url, keterangan: ketFoto1 });
      if (foto2_url) fotosToPass.push({ url: foto2_url, keterangan: ketFoto2 });

      const response = await fetch('/api/pengaduan/generate-surat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: id,
          ...suratData,
          kegiatan_aduan: data.perihal || '',
          nama_terlapor: data.nama_terlapor || '',
          lokasi_aduan: data.lokasi_aduan || '',
          deskripsi_aduan: data.deskripsi || '',
          petugas: petugas.filter(p => p.trim() !== ''),
          fotos: fotosToPass,
          catatan_verlap: data.catatan_verlap || '',
          hasil_verlap: data.hasil_verlap || ''
        })
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.message || 'Gagal generate surat');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const contentDisposition = response.headers.get('content-disposition');
      let filename = 'Surat_Tindak_Lanjut.docx';
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename="(.+)"/);
        if (filenameMatch && filenameMatch.length === 2) {
          filename = filenameMatch[1];
        }
      }
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      
      setShowGenerateModal(false);
      appAlert('Surat berhasil dibuat dan diunduh. Nomor urut otomatis terbooking di Arsip Nota Dinas!');
      fetchData();
    } catch (err: any) {
      console.error(err);
      appAlert(err.message);
    } finally {
      setIsGenerating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <LottieLoader size={24} />
        <h2 className="text-xl font-bold text-slate-800 mt-3">Memuat Data...</h2>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4 text-center">
        <div role="alert" className="bg-rose-50 border border-rose-200 rounded-2xl p-6">
          <h2 className="text-2xl font-bold text-rose-900 mb-2">Terjadi Kesalahan</h2>
          <p className="font-semibold text-rose-800">{errorMsg}</p>
        </div>
        <Link href="/pengaduan" className="mt-6 inline-flex items-center justify-center min-h-[44px] px-6 py-3 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl">Kembali</Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto py-8 space-y-8 px-4 pb-20">
      <Link href="/pengaduan" className="inline-flex items-center gap-2 min-h-[42px] text-sm text-slate-800 font-bold transition-colors bg-white border border-slate-200 px-4 py-2 rounded-xl shadow-sm hover:bg-slate-50">
        <ArrowLeft size={16} /> Kembali ke Daftar
      </Link>

      <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
        
        {/* HEADER */}
        <div className="bg-orange-50/70 border-b border-orange-200 p-6 sm:p-8 text-slate-900 relative">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-2.5 mb-3">
                <span className="bg-orange-600 text-white font-bold text-xs px-3 py-1 rounded-full uppercase tracking-wider">
                  TIKET PENGADUAN
                </span>
                <span className="bg-white text-slate-700 font-bold text-xs px-3 py-1 rounded-full border border-slate-200 flex items-center gap-1.5 tabular-nums">
                  <Clock size={12} className="text-slate-500" /> {new Date(data.tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                </span>
                {data.nomor_nota_dinas && (
                  <span className="bg-sky-50 text-sky-800 font-mono font-bold text-xs px-3 py-1 rounded-full border border-sky-200 flex items-center gap-1.5 tabular-nums">
                    <FileText size={12} className="text-sky-600" /> {data.nomor_nota_dinas}
                  </span>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight mb-2">{data.perihal}</h1>
              <p className="text-slate-600 font-semibold text-sm flex items-center gap-2 mt-2">
                Token Akses: <span className="text-slate-900 bg-white border border-slate-200 px-2.5 py-0.5 rounded-lg font-mono font-bold tabular-nums">{data.token}</span>
              </p>
            </div>

            <div className="bg-white text-slate-900 p-5 rounded-2xl border border-slate-200 shrink-0 text-center shadow-xs">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">Status Saat Ini</p>
              {data.status_tahapan === 'Menunggu Isian' ? (
                <div className="flex items-center gap-2 justify-center text-amber-700">
                  <Clock size={22} />
                  <span className="font-bold text-base">Menunggu Pelapor</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 justify-center text-sky-700">
                  <CheckCircle2 size={22} />
                  <span className="font-bold text-base">Formulir Terisi</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* CONTENT */}
        <div className="p-6 sm:p-8 space-y-10">
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            
            {/* KOLOM KIRI */}
            <div className="space-y-8">
              <section>
                <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900 border-b border-slate-200 pb-2 tracking-tight mb-4">
                  <User size={20} className="text-orange-600" /> Identitas Pelapor
                </h3>
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Nama Pelapor</p>
                    <p className="font-bold text-slate-900 text-lg">{data.nama_pelapor || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Kontak (Telp/WA)</p>
                    <p className="font-bold text-slate-900 text-lg font-mono tabular-nums">{data.telp_pelapor || '-'}</p>
                  </div>
                </div>
              </section>

              <section>
                <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900 border-b border-slate-200 pb-2 tracking-tight mb-4">
                  <MapPin size={20} className="text-orange-600" /> Detail Kasus
                </h3>
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Pihak Terlapor</p>
                    <p className="font-bold text-slate-900 text-lg">{data.nama_terlapor || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Lokasi Kejadian</p>
                    <p className="font-bold text-slate-900 text-base">{data.lokasi_aduan || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Deskripsi / Kronologi</p>
                    <p className="font-medium text-slate-800 text-sm whitespace-pre-wrap leading-relaxed border-l-4 border-orange-400 pl-4 py-1 mt-1 bg-slate-50 rounded-r-lg">{data.deskripsi || '-'}</p>
                  </div>
                </div>
              </section>
            </div>

            {/* KOLOM KANAN */}
            <div className="space-y-8">
              <section>
                <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900 border-b border-slate-200 pb-2 tracking-tight mb-4">
                  <FileText size={20} className="text-orange-600" /> Dokumen & Lampiran
                </h3>
                <div className="space-y-4">
                  
                  <div className="border border-slate-200 rounded-xl p-4 flex items-center justify-between bg-white">
                    <div>
                      <p className="font-bold text-slate-900">Dokumentasi Pelapor</p>
                      <p className="text-xs font-medium text-slate-500">Diunggah saat mengisi form</p>
                    </div>
                    {data.dokumentasi_url ? (
                      <a href={getDriveWebLink(data.dokumentasi_url)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 bg-orange-50 text-orange-700 hover:bg-orange-100 hover:text-orange-900 font-bold text-xs uppercase tracking-wider rounded-lg transition-colors border border-orange-200">
                        Lihat <ExternalLink size={14} />
                      </a>
                    ) : (
                      <span className="text-xs font-bold text-slate-500 bg-slate-100 px-3 py-1.5 rounded-lg">Belum Ada</span>
                    )}
                  </div>

                  <div className="border border-slate-200 rounded-xl p-4 flex items-center justify-between bg-white">
                    <div>
                      <p className="font-bold text-slate-900">Berita Acara (BA)</p>
                      <p className="text-xs font-medium text-slate-500">Arsip akhir penanganan aduan</p>
                    </div>
                    {data.ba_url ? (
                      <a href={data.ba_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-900 font-bold text-xs uppercase tracking-wider rounded-lg transition-colors border border-emerald-200">
                        Lihat <ExternalLink size={14} />
                      </a>
                    ) : (
                      <span className="text-xs font-bold text-slate-500 bg-slate-100 px-3 py-1.5 rounded-lg">Belum Ada</span>
                    )}
                  </div>

                </div>
              </section>

              <section className="bg-orange-50/70 border border-orange-200 rounded-2xl p-6 text-center space-y-4">
                <div className="w-14 h-14 bg-orange-100 rounded-2xl flex items-center justify-center mx-auto text-orange-600 border border-orange-200">
                  <Download size={26} />
                </div>
                <div>
                  <h4 className="font-bold text-lg text-slate-900">Generate Surat Tugas</h4>
                  <p className="text-xs font-medium text-slate-600 mt-1 px-4">Buat dokumen tindak lanjut dengan penomoran otomatis dari Buku Register Nota Dinas.</p>
                </div>
                <button 
                  type="button"
                  onClick={() => setShowGenerateModal(true)}
                  className="w-full min-h-[44px] py-3.5 bg-orange-600 hover:bg-orange-700 transition-colors text-white font-bold uppercase tracking-wider text-sm rounded-xl border border-orange-700 shadow-sm"
                >
                  Generate Surat
                </button>
              </section>

              <section className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-6 text-center space-y-4">
                <div className="w-14 h-14 bg-emerald-100 rounded-2xl flex items-center justify-center mx-auto text-emerald-600 border border-emerald-200">
                  <Share2 size={26} />
                </div>
                <div>
                  <h4 className="font-bold text-lg text-slate-900">Bagikan ke Pimpinan</h4>
                  <p className="text-xs font-medium text-slate-600 mt-1 px-4">Salin link hasil verifikasi lapangan ini untuk dikirimkan via WhatsApp.</p>
                </div>
                <button 
                  type="button"
                  onClick={() => {
                    const url = `${window.location.origin}/pengaduan/hasil/${data.token}`;
                    navigator.clipboard.writeText(url);
                    appAlert('Link publik berhasil disalin: ' + url);
                  }}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 py-3.5 bg-emerald-600 hover:bg-emerald-700 transition-colors text-white font-bold uppercase tracking-wider text-sm rounded-xl border border-emerald-700 shadow-sm"
                >
                  <Copy size={16} /> Salin Link Publik
                </button>
              </section>

            </div>
          </div>

          {/* HASIL VERIFIKASI LAPANGAN (VERLAP) */}
          {(data.catatan_verlap || data.hasil_verlap || (data.foto_verlap_list && data.foto_verlap_list.length > 0)) && (
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-3xl p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-emerald-200 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-emerald-600 text-white rounded-2xl flex items-center justify-center shrink-0 shadow-sm">
                    <CheckCircle2 size={26} />
                  </div>
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 block">
                      Hasil Pemeriksaan Lapangan
                    </span>
                    <h3 className="text-xl sm:text-2xl font-black text-slate-900">
                      Verifikasi Lapangan Petugas DLH
                    </h3>
                  </div>
                </div>
                <span className="bg-emerald-600 text-white font-mono font-bold text-xs px-3.5 py-1.5 rounded-full uppercase tracking-wider self-start sm:self-auto shadow-xs">
                  {data.status_tahapan || 'Sudah Diverifikasi Lapangan'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Kronologi Verlap */}
                <div className="bg-white p-5 rounded-2xl border border-emerald-200 space-y-2 shadow-xs">
                  <p className="text-xs font-black uppercase tracking-wider text-emerald-800">
                    Kronologi & Temuan Lapangan
                  </p>
                  <p className="text-sm font-medium text-slate-800 whitespace-pre-wrap leading-relaxed">
                    {data.catatan_verlap || <span className="text-slate-400 italic font-normal">Tidak ada catatan kronologi</span>}
                  </p>
                </div>

                {/* Arahan Teknis & Tindak Lanjut */}
                <div className="bg-white p-5 rounded-2xl border border-sky-200 space-y-2 shadow-xs">
                  <p className="text-xs font-black uppercase tracking-wider text-sky-800">
                    Hasil Tindak Lanjut & Arahan Teknis
                  </p>
                  <p className="text-sm font-medium text-slate-800 whitespace-pre-wrap leading-relaxed">
                    {data.hasil_verlap || <span className="text-slate-400 italic font-normal">Tidak ada hasil verifikasi</span>}
                  </p>
                </div>
              </div>

              {/* Foto Dokumentasi Verlap */}
              {Array.isArray(data.foto_verlap_list) && data.foto_verlap_list.length > 0 && (
                <div className="space-y-3 pt-2">
                  <p className="text-xs font-black uppercase tracking-wider text-emerald-900 flex items-center gap-1.5">
                    <Camera size={16} /> Foto Bukti Dokumentasi Verlap:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {data.foto_verlap_list.map((foto: any, fIdx: number) => {
                      const directImg = getDriveImageUrl(foto.url);
                      const webLink = getDriveWebLink(foto.url);
                      return (
                        <div key={fIdx} className="bg-white rounded-2xl border border-emerald-200 overflow-hidden shadow-xs hover:shadow-md transition-shadow">
                          <img 
                            src={directImg} 
                            alt={foto.keterangan || `Foto ${fIdx + 1}`}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-44 object-cover" 
                          />
                          <div className="p-3 bg-white space-y-2">
                            <p className="text-xs font-bold text-slate-700 line-clamp-2">
                              {foto.keterangan || `Dokumentasi Lapangan #${fIdx + 1}`}
                            </p>
                            <a 
                              href={webLink} 
                              target="_blank" 
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-black uppercase text-emerald-700 hover:text-emerald-900"
                            >
                              Buka Foto Penuh <ExternalLink size={12} />
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
          
        </div>
      </div>

      {/* Generate Surat Modal */}
      {showGenerateModal && (
        <div 
          role="dialog"
          aria-modal="true"
          aria-labelledby="generate-surat-title"
          onClick={() => setShowGenerateModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-2xl p-0 shadow-xl max-w-2xl w-full flex flex-col max-h-[90vh] overflow-hidden"
          >
            <div className="flex items-center justify-between p-6 border-b border-orange-200 bg-orange-50/70">
              <div>
                <h3 id="generate-surat-title" className="text-xl sm:text-2xl font-bold text-slate-900">Generate Surat Tindak Lanjut</h3>
                {data.nomor_nota_dinas ? (
                  <p className="text-xs font-bold text-sky-800 bg-sky-100 border border-sky-300 px-2.5 py-1 rounded-lg uppercase mt-1.5 inline-flex items-center gap-1.5 font-mono tabular-nums shadow-xs">
                    <FileText size={13} className="text-sky-600" /> No. Terintegrasi: {data.nomor_nota_dinas}
                  </p>
                ) : (
                  <p className="text-xs font-medium text-slate-600 mt-1">Nomor otomatis akan ditarik dari Arsip Nota Dinas.</p>
                )}
              </div>
              <button 
                type="button"
                aria-label="Tutup modal"
                onClick={() => setShowGenerateModal(false)}
                className="w-10 h-10 bg-white border border-slate-200 rounded-xl flex items-center justify-center hover:bg-rose-50 hover:border-rose-200 text-slate-700 hover:text-rose-700 transition-colors shrink-0"
              >
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleGenerateSurat} className="p-6 overflow-y-auto space-y-5">
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Sifat Surat</label>
                  <select 
                    value={suratData.sifat}
                    onChange={(e) => setSuratData({...suratData, sifat: e.target.value})}
                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold text-slate-900 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                  >
                    <option value="Biasa">Biasa</option>
                    <option value="Terbatas">Terbatas</option>
                    <option value="Rahasia">Rahasia</option>
                    <option value="Sangat Rahasia">Sangat Rahasia</option>
                  </select>
                </div>
                
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Lampiran</label>
                  <input 
                    type="text" 
                    value={suratData.lampiran}
                    onChange={(e) => setSuratData({...suratData, lampiran: e.target.value})}
                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold text-slate-900 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                    placeholder="Contoh: 1 (satu) berkas"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Tujuan (Yth.)</label>
                <input 
                  type="text" 
                  value={suratData.yth}
                  onChange={(e) => setSuratData({...suratData, yth: e.target.value})}
                  required
                  className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold text-slate-900 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                  placeholder="Contoh: Asisten II (Perekonomian dan Pembangunan)"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Dari</label>
                <input 
                  type="text" 
                  value={suratData.dari}
                  onChange={(e) => setSuratData({...suratData, dari: e.target.value})}
                  required
                  className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold text-slate-900 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Perihal (Hal)</label>
                <textarea 
                  value={suratData.hal}
                  onChange={(e) => setSuratData({...suratData, hal: e.target.value})}
                  required
                  rows={2}
                  className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold text-slate-900 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Tembusan</label>
                <textarea 
                  value={suratData.tembusan}
                  onChange={(e) => setSuratData({...suratData, tembusan: e.target.value})}
                  rows={2}
                  className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold text-slate-900 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                  placeholder="Contoh: Kepala Kepolisian Resor Sragen Polda Jateng"
                />
              </div>

              {/* TIM PETUGAS */}
              <div className="pt-4 border-t border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-bold text-slate-900 uppercase tracking-wider block">
                    Yang Melaksanakan Tugas
                  </label>
                  <span className="text-xs font-black text-orange-800 bg-orange-100 border border-orange-200 px-2.5 py-0.5 rounded-full uppercase tabular-nums">
                    {petugas.filter(p => p.trim() !== '').length} Petugas Dipilih
                  </span>
                </div>

                {/* Chips Pilihan Cepat dari Master Data Tim Pengaduan */}
                <div className="p-3.5 bg-orange-50/70 border border-orange-200 rounded-2xl space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-black text-orange-900 uppercase flex items-center gap-1.5">
                      <Users size={14} className="text-orange-600" />
                      Pilih Cepat dari Master Data Tim Pengaduan:
                    </p>
                    {loadingMasterPetugas && (
                      <span className="text-xs text-orange-600 font-bold">Memuat...</span>
                    )}
                  </div>

                  {masterPetugas.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {masterPetugas.map((mp) => {
                        const isSelected = petugas.includes(mp.nama);
                        return (
                          <button
                            key={mp.id || mp.nama}
                            type="button"
                            onClick={() => togglePetugasFromMaster(mp.nama)}
                            className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border cursor-pointer ${
                              isSelected
                                ? 'bg-orange-600 text-white border-orange-700 ring-2 ring-orange-200 font-black'
                                : 'bg-white text-slate-700 border-slate-300 hover:border-orange-400 hover:bg-orange-50'
                            }`}
                            title={mp.jabatan_dinas ? `${mp.nama} (${mp.jabatan_dinas})` : mp.nama}
                          >
                            {isSelected ? <Check size={13} className="stroke-[3]" /> : <Plus size={13} />}
                            <span>{mp.nama}</span>
                            {mp.jabatan_dinas && (
                              <span className={`text-xs font-normal ${isSelected ? 'text-orange-100' : 'text-slate-500'}`}>
                                ({mp.jabatan_dinas})
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 italic">
                      {loadingMasterPetugas ? 'Memuat data master tim...' : 'Belum ada data di master Tim Pengaduan (dapat diatur di Pengaturan > Tim Pengaduan).'}
                    </p>
                  )}
                </div>

                {/* Input List Nama yang Tercetak di Surat */}
                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Daftar Nama yang Tercetak di Surat:
                  </p>
                  {petugas.map((p, index) => (
                    <div key={index} className="flex gap-2">
                      <div className="w-10 h-10 bg-slate-100 border border-slate-200 rounded-xl flex items-center justify-center font-black text-xs text-slate-600 tabular-nums shrink-0">
                        {index + 1}
                      </div>
                      <input 
                        type="text" 
                        value={p}
                        onChange={(e) => updatePetugasName(index, e.target.value)}
                        className="flex-1 bg-white border border-slate-200 rounded-xl px-4 py-2 text-sm font-bold text-slate-900 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                        placeholder="Klik nama petugas di atas atau ketik di sini..."
                      />
                      {petugas.length > 1 && (
                        <button 
                          type="button" 
                          aria-label={`Hapus petugas ${index + 1}`}
                          onClick={() => removePetugas(index)} 
                          className="w-10 h-10 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl flex items-center justify-center hover:bg-rose-100 transition-colors shrink-0"
                          title="Hapus baris ini"
                        >
                          <X size={16} />
                        </button>
                      )}
                    </div>
                  ))}
                  <button 
                    type="button" 
                    onClick={addPetugasManual} 
                    className="w-full min-h-[42px] py-2 bg-slate-50 border-2 border-dashed border-slate-300 rounded-xl text-xs font-bold text-slate-600 uppercase hover:bg-slate-100 transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Plus size={14} />
                    <span>+ Tambah Petugas Manual (Misal: Satpol PP / Koramil)</span>
                  </button>
                </div>
              </div>

              {/* DOKUMENTASI FOTO */}
              <div className="pt-4 border-t border-slate-200">
                <label className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-3 block">Dokumentasi Lapangan</label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  
                  {/* Foto 1 */}
                  <div className="bg-white p-4 border border-slate-200 rounded-xl space-y-3">
                    <p className="text-xs font-bold text-slate-600 uppercase text-center">Foto 1</p>
                    <label className="block w-full border-2 border-dashed border-slate-300 bg-slate-50 rounded-lg p-4 text-center cursor-pointer hover:bg-orange-50 hover:border-orange-400 transition-colors">
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => setFoto1(e.target.files?.[0] || null)} />
                      {foto1 ? (
                        <div className="text-xs font-bold text-orange-600 truncate">{foto1.name}</div>
                      ) : (
                        <div className="text-xs font-bold text-slate-500">Pilih Foto 1...</div>
                      )}
                    </label>
                    <input 
                      type="text" 
                      value={ketFoto1}
                      onChange={(e) => setKetFoto1(e.target.value)}
                      placeholder="Keterangan Foto 1"
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>

                  {/* Foto 2 */}
                  <div className="bg-white p-4 border border-slate-200 rounded-xl space-y-3">
                    <p className="text-xs font-bold text-slate-600 uppercase text-center">Foto 2</p>
                    <label className="block w-full border-2 border-dashed border-slate-300 bg-slate-50 rounded-lg p-4 text-center cursor-pointer hover:bg-orange-50 hover:border-orange-400 transition-colors">
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => setFoto2(e.target.files?.[0] || null)} />
                      {foto2 ? (
                        <div className="text-xs font-bold text-orange-600 truncate">{foto2.name}</div>
                      ) : (
                        <div className="text-xs font-bold text-slate-500">Pilih Foto 2...</div>
                      )}
                    </label>
                    <input 
                      type="text" 
                      value={ketFoto2}
                      onChange={(e) => setKetFoto2(e.target.value)}
                      placeholder="Keterangan Foto 2"
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>

                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex gap-4">
                <button 
                  type="button"
                  onClick={() => setShowGenerateModal(false)}
                  className="flex-1 min-h-[44px] px-5 py-3.5 bg-slate-100 border border-slate-200 rounded-xl text-sm font-bold text-slate-800 uppercase hover:bg-slate-200 transition-colors"
                >
                  Batal
                </button>
                <button 
                  type="submit"
                  disabled={isGenerating}
                  className="flex-[2] min-h-[44px] px-5 py-3.5 bg-orange-600 hover:bg-orange-700 border border-orange-700 rounded-xl text-sm font-bold text-white uppercase shadow-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isGenerating ? (
                    <><LottieLoader size={24} /> Memproses...</>
                  ) : (
                    <><Download size={20} /> Generate DOCX</>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
