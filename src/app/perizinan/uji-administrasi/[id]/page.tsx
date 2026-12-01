'use client';

import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  ArrowLeft, ArrowRight, ClipboardCheck, Send, ListChecks, PenTool, 
  Copy, Check, Zap, RefreshCw, Download, FileText, Eye, X, ExternalLink, 
  Calendar, AlertCircle, CheckCircle, Upload 
} from 'lucide-react';
import LottieLoader from '@/components/LottieLoader';
import { appAlert } from '@/components/AppDialogProvider';
import PerizinanUploadModal from '@/components/PerizinanUploadModal';
import { parseJsonObject } from '@/lib/json-utils';

export default function UjiAdministrasiPage({ params }: { params: Promise<{ id: string }> }) {
  const unwrappedParams = use(params);
  const router = useRouter();
  const [doc, setDoc] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [generatingNomor, setGeneratingNomor] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState('');
  const [isAmdalnet, setIsAmdalnet] = useState(false);

  // States for Amdalnet
  const [tanggalAmdalnet, setTanggalAmdalnet] = useState<string>('');
  const [isReplacingAmdalnet, setIsReplacingAmdalnet] = useState<boolean>(false);
  const [newAmdalnetFile, setNewAmdalnetFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [previewModalUrl, setPreviewModalUrl] = useState<string | null>(null);
  const [previewModalTitle, setPreviewModalTitle] = useState<string>('');

  const [daftarPegawai, setDaftarPegawai] = useState<any[]>([]);

  // State for Arsip Uploads
  const [fileFormulirUji, setFileFormulirUji] = useState<File | null>(null);
  const [isUploadingArsip, setIsUploadingArsip] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);

  const checklistItems = [
    "Surat Permohonan Pemeriksaan Dokumen*", 
    "Pernyataan Pengelolaan dan Pemantauan Lingkungan (Bermaterai)*",
    "Dokumen Lingkungan*", 
    "Peta Tapak Proyek", 
    "Peta Pemantauan dan Pengelolaan",
    "Peta Siteplan di A3", 
    "PKKPR",
    "NIB (Untuk Swasta atau Perorangan)", 
    "Fotocopy Status Lahan (Sertifikat)", 
    "Fotocopy KTP Penanggungjawab Kegiatan", 
    "Foto Eksisting Lokasi Rencana Kegiatan Disertai dengan Titik Koordinat", 
    "Lembar Penapisan dari AMDALNET / Arahan dari Instansi Lingkungan Hidup", 
    "Surat Kuasa Pekerjaan dari Pemrakarsa ke Konsultan (Bermaterai)", 
    "Perizinan yang Sudah Dimiliki atau Izin yang Lama (Jika Ada)",
    "Perjanjian Pengangkutan Sampah (MOU)",
    "Perjanjian Pengangkutan Limbah B3 (MOU)",
    "Pemenuhan Standar Teknis Pemenuhan Baku Mutu Air Limbah", 
    "Pemenuhan Rincian Teknis Limbah B3 Sementara", 
    "Pemenuhan Standar Teknis Pemenuhan Baku Mutu Emisi", 
    "Pemenuhan Persetujuan Teknis Andalalin", 
    "Hasil Penapisan Kewajiban Pemenuhan Persetujuan Teknis", 
    "Bukti Upload Permohonan pada AMDALNET dan/atau SIDARLING"
  ];

  useEffect(() => {
    Promise.all([
      fetch(`/api/perizinan/${unwrappedParams.id}`).then(res => res.json()),
      fetch('/api/tim-penilai').then(res => res.json())
    ]).then(([docRes, pegawaiRes]) => {
      const fetchedDoc = docRes.data;
      setDoc(fetchedDoc);
      const sortedPegawai = (pegawaiRes.data || []).sort((a: any, b: any) => (a.urutan_hierarki || 0) - (b.urutan_hierarki || 0));
      setDaftarPegawai(sortedPegawai);

      let extra: any = {};
      try {
        if (fetchedDoc?.penandatangan_hua) {
          extra = typeof fetchedDoc.penandatangan_hua === 'string' ? JSON.parse(fetchedDoc.penandatangan_hua) : fetchedDoc.penandatangan_hua;
        }
      } catch (e) {}

      const amdalnetActive = Boolean(extra?.is_amdalnet || fetchedDoc?.keterangan?.includes('Amdalnet'));
      setIsAmdalnet(amdalnetActive);

      const initDate = fetchedDoc?.tanggal_uji_berkas || extra?.tanggal_amdalnet || new Date().toISOString().split('T')[0];
      const cleanDate = (initDate && typeof initDate === 'string') ? initDate.split('T')[0] : new Date().toISOString().split('T')[0];
      setTanggalAmdalnet(cleanDate);

      setLoading(false);
    });
  }, [unwrappedParams.id]);

  useEffect(() => {
    return () => {
      if (localPreviewUrl) {
        URL.revokeObjectURL(localPreviewUrl);
      }
    };
  }, [localPreviewUrl]);

  const handleNewFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setNewAmdalnetFile(file);
    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
      setLocalPreviewUrl(null);
    }
    if (file) {
      const url = URL.createObjectURL(file);
      setLocalPreviewUrl(url);
    }
  };

  const handleSimpanTanggalDanGenerateNomor = async () => {
    const dateInput = document.querySelector('input[name="tanggal_uji_berkas"]') as HTMLInputElement;
    const tanggalUji = dateInput?.value;
    if (!tanggalUji) {
      appAlert('Pilih Tanggal BA Uji Administrasi terlebih dahulu!');
      return;
    }

    setGeneratingNomor(true);
    setMessage('Menyimpan tanggal & men-generate Nomor BA Uji Administrasi...');
    try {
      const res = await fetch(`/api/perizinan/${unwrappedParams.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tanggal_uji_berkas: tanggalUji,
          nomor_uji_berkas: 'AUTO'
        })
      });
      if (res.ok) {
        const resData = await res.json();
        setDoc(resData.data);
        if (resData.data?.nomor_uji_berkas) {
          try {
            await navigator.clipboard.writeText(resData.data.nomor_uji_berkas);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {}
        }
        setMessage('Tanggal berhasil disimpan & Nomor BA HUA berhasil di-generate!');
      } else {
        throw new Error('Gagal menyimpan tanggal & men-generate nomor');
      }
    } catch (err: any) {
      appAlert(err.message);
    } finally {
      setGeneratingNomor(false);
      setTimeout(() => setMessage(''), 4000);
    }
  };

  const handleCopyNomor = () => {
    if (!doc?.nomor_uji_berkas) return;
    navigator.clipboard.writeText(doc.nomor_uji_berkas);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadTemplate = async () => {
    if (!doc?.nomor_uji_berkas) {
      appAlert('Simpan tanggal & generate Nomor BA HUA terlebih dahulu!');
      return;
    }
    setDownloadingTemplate(true);
    try {
      const downloadUrl = `/api/generate?stage=uji-administrasi&type=template_ba_uji_admin&id=${unwrappedParams.id}`;
      const fileRes = await fetch(downloadUrl);
      if (!fileRes.ok) throw new Error('Gagal men-generate berkas BA HUA');

      const blob = await fileRes.blob();
      const disposition = fileRes.headers.get('Content-Disposition');
      let filename = `BA_UJI_ADMIN_${unwrappedParams.id}.docx`;
      if (disposition && disposition.indexOf('filename=') !== -1) {
        const matches = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/.exec(disposition);
        if (matches && matches[1]) filename = matches[1].replace(/['"]/g, '');
      }
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      appAlert(err.message || 'Gagal mengunduh berkas');
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleUploadArsip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileFormulirUji) {
      await appAlert('Pilih Formulir Uji Administrasi untuk di-upload.');
      return;
    }

    setIsUploadingArsip(true);
    setMessage('Mengunggah dokumen arsip HUA...');

    try {
      const uploadFile = async (file: File | null) => {
        if (!file || file.size === 0) return null;
        const fd = new FormData();
        fd.append('file', file);
        fd.append('folderName', doc.nama_kegiatan || doc.nama_pemrakarsa || 'Arsip Tanpa Nama');
        const res = await fetch('/api/perizinan/upload', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Upload gagal');
        return data.url;
      };

      const urlUjiAdmin = await uploadFile(fileFormulirUji);

      const updatedArsipFisik: Record<string, any> = { ...parseJsonObject(doc.arsip_fisik) };
      if (urlUjiAdmin) updatedArsipFisik.urlUjiAdmin = urlUjiAdmin;

      const res = await fetch(`/api/perizinan/${unwrappedParams.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ arsip_fisik: updatedArsipFisik })
      });

      if (res.ok) {
        setIsUploadModalOpen(false);
        setFileFormulirUji(null);
        await appAlert('Dokumen berhasil di-upload dan tersimpan di Arsip Perizinan!');
        const newDoc = await (await fetch(`/api/perizinan/${unwrappedParams.id}`)).json();
        setDoc(newDoc.data);
      } else {
        throw new Error('Gagal menyimpan url ke database.');
      }
    } catch (err: any) {
      await appAlert(err.message);
    } finally {
      setIsUploadingArsip(false);
      setMessage('');
    }
  };

  let huaEkstra: any = {};
  try {
    if (doc?.penandatangan_hua) {
      huaEkstra = typeof doc.penandatangan_hua === 'string' ? JSON.parse(doc.penandatangan_hua) : doc.penandatangan_hua;
    }
  } catch (e) {}

  let fisikArsip: any = {};
  try {
    if (doc?.arsip_fisik) {
      fisikArsip = typeof doc.arsip_fisik === 'string' ? JSON.parse(doc.arsip_fisik) : doc.arsip_fisik;
    }
  } catch (e) {}

  const currentUploadedAmdalnetUrl = huaEkstra?.file_amdalnet_url || doc?.file_uji_admin_url || fisikArsip?.urlUjiAdmin || null;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    
    const formData = new FormData(e.currentTarget);
    
    let ekstra: any = {};
    try { if (doc.penandatangan_hua) ekstra = typeof doc.penandatangan_hua === 'string' ? JSON.parse(doc.penandatangan_hua) : doc.penandatangan_hua; } catch(e) {}

    let payload: any = {
      status_tahapan: 'Uji Administrasi Selesai',
    };

    if (isAmdalnet) {
      const file = newAmdalnetFile || (formData.get('file_amdalnet') as File);
      let amdalnetUrl = currentUploadedAmdalnetUrl || null;
      if (file && file.size > 0) {
        try {
          const fd = new FormData();
          fd.append('file', file);
          fd.append('folderName', doc.nama_kegiatan || doc.nama_pemrakarsa || 'Arsip Tanpa Nama');
          const uploadRes = await fetch('/api/perizinan/upload', { method: 'POST', body: fd });
          const uploadData = await uploadRes.json();
          if (uploadData.url) {
            amdalnetUrl = uploadData.url;
          } else {
            throw new Error(uploadData.error || 'Upload gagal');
          }
        } catch (err: any) {
          console.error('Upload failed', err);
          appAlert(`Gagal mengunggah berkas AMDALNET: ${err.message}`);
          setSubmitting(false);
          return;
        }
      }

      const inputTanggal = tanggalAmdalnet || (formData.get('tanggal_amdalnet') as string) || doc.tanggal_uji_berkas || new Date().toISOString().split('T')[0];

      let updatedArsipFisik = {};
      try { 
        if (doc.arsip_fisik) {
          updatedArsipFisik = typeof doc.arsip_fisik === 'string' ? JSON.parse(doc.arsip_fisik) : doc.arsip_fisik; 
        } 
      } catch(e) {}
      if (amdalnetUrl) {
        updatedArsipFisik = { ...updatedArsipFisik, urlUjiAdmin: amdalnetUrl };
      }

      payload.tanggal_uji_berkas = inputTanggal;
      payload.keterangan = 'Lolos Uji Administrasi via Amdalnet';
      payload.penandatangan_hua = { 
        ...ekstra, 
        is_amdalnet: true, 
        tanggal_amdalnet: inputTanggal, 
        file_amdalnet_url: amdalnetUrl 
      };
      if (amdalnetUrl) {
        payload.file_uji_admin_url = amdalnetUrl;
        payload.arsip_fisik = updatedArsipFisik;
      }
    } else {
      const keberadaan = checklistItems.map((_, i) => formData.get(`keberadaan[${i}]`) || '');
      const kesesuaian = checklistItems.map((_, i) => formData.get(`kesesuaian[${i}]`) || '');
      const keterangan_uji = checklistItems.map((_, i) => formData.get(`keterangan_uji[${i}]`) || '');
      
      const penandatangan = formData.getAll('penandatangan[]');

      const updatedEkstra = {
        ...ekstra,
        is_amdalnet: false,
        kewenangan: formData.get('kewenangan'),
        kbli: formData.get('kbli'),
        hasil_verifikasi_uji: formData.get('hasil_verifikasi_uji'),
        keberadaan,
        kesesuaian,
        keterangan_uji
      };

      payload.nomor_uji_berkas = 'AUTO';
      payload.tanggal_uji_berkas = formData.get('tanggal_uji_berkas');
      payload.keterangan = formData.get('catatan_uji_admin');
      payload.penandatangan_uji_admin = JSON.stringify(penandatangan);
      payload.penandatangan_hua = updatedEkstra;
    }

    try {
      const res = await fetch(`/api/perizinan/${unwrappedParams.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      const resData = await res.json();
      
      if(res.ok) {
        setDoc(resData.data);
        setIsReplacingAmdalnet(false);
        setNewAmdalnetFile(null);
        if (localPreviewUrl) {
          URL.revokeObjectURL(localPreviewUrl);
          setLocalPreviewUrl(null);
        }
        setMessage(isAmdalnet ? 'Data BA Uji Administrasi AMDALNET berhasil disimpan!' : 'Data & Nomor BA Uji Administrasi berhasil disimpan! Silakan klik tombol Unduh Berkas BA HUA.');
        setTimeout(() => setMessage(''), 5000);
      } else {
        appAlert(`Gagal menyimpan: ${resData.error || 'Server error'}`);
      }
    } catch (err: any) {
      console.error(err);
      appAlert(`Terjadi kesalahan jaringan: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LottieLoader size={150} text="MEMUAT DATA..." />;
  if (!doc) return <div className="text-center py-20 text-error font-bold bg-error-container text-on-error-container border border-outline-variant m-8 rounded-2xl shadow-sm hover:shadow-md transition-shadow">DATA TIDAK DITEMUKAN!</div>;

  return (
    <div className="max-w-6xl mx-auto py-8 space-y-8 pb-20">
      <Link href="/perizinan/daftar" className="inline-flex items-center gap-2 text-sm text-on-surface font-bold transition-all bg-surface border border-outline-variant px-4 py-2 rounded-xl shadow-sm hover:shadow-md transition-shadow hover:-translate-y-1 hover:shadow-sm hover:shadow-md transition-shadow uppercase tracking-wide">
        <ArrowLeft size={16} /> Kembali ke Dashboard
      </Link>

      {message && (
        <div className="p-4 bg-emerald-200 text-on-surface rounded-xl shadow-sm hover:shadow-md transition-shadow border border-outline-variant font-bold uppercase tracking-wide">
          {message}
        </div>
      )}

      {/* Header NeoBrutalism */}
      <div className="flex items-center gap-4 bg-surface p-6 rounded-3xl border border-outline-variant shadow-sm hover:shadow-md transition-shadow">
        <div className="w-14 h-14 rounded-xl bg-teal-400 border border-outline-variant flex items-center justify-center shadow-sm hover:shadow-md transition-shadow">
          <ClipboardCheck size={28} className="text-on-surface" />
        </div>
        <div>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-on-surface uppercase">Input Uji Administrasi</h2>
          <p className="text-sm font-bold text-on-surface-variant mt-1 uppercase">TAHUN {doc.tahun || '2026'} | TAHAP 2: BA HUA</p>
        </div>
      </div>
      
      <div className="bg-surface border border-outline-variant rounded-3xl p-8 shadow-sm hover:shadow-md transition-shadow">
        {/* Info Box NeoBrutalism */}
        <div className="bg-surface-container-low border border-outline-variant rounded-2xl p-6 mb-8 grid grid-cols-1 md:grid-cols-2 gap-4 shadow-sm hover:shadow-md transition-shadow">
          <div>
            <span className="font-bold text-on-surface-variant text-xs uppercase tracking-wider">Nama Kegiatan</span>
            <p className="font-bold text-on-surface mt-1 uppercase text-sm md:text-base">{doc.nama_kegiatan}</p>
          </div>
          <div>
            <div className="font-bold text-on-surface-variant text-xs uppercase tracking-wider">No. BA Uji Administrasi (BA HUA)</div>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <p className="font-bold bg-teal-300 text-on-surface px-3 py-1 rounded border border-outline-variant inline-block text-sm font-mono shadow-sm">
                {doc.nomor_uji_berkas || 'Belum di-generate'}
              </p>
              {doc.nomor_uji_berkas && (
                <button
                  type="button"
                  onClick={handleCopyNomor}
                  className="px-2.5 py-1 bg-white hover:bg-teal-50 text-teal-900 border border-teal-300 font-bold rounded text-xs uppercase flex items-center gap-1 shadow-sm"
                >
                  {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                  {copied ? 'Disalin' : 'Salin'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Ringkasan & Tombol Modal Upload Arsip Formulir Uji Admin */}
        {(() => {
          const url = parseJsonObject(doc?.arsip_fisik)?.urlUjiAdmin;
          return (
            <div className="mb-8 p-5 rounded-2xl border border-teal-200 bg-teal-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-teal-900 uppercase flex items-center gap-2">
                  <ClipboardCheck size={18} /> Berkas Digital Formulir Uji Admin
                </h3>
                <p className="text-xs font-semibold text-teal-800/80">
                  {url ? 'Formulir Uji Administrasi sudah terunggah di Arsip Perizinan.' : 'Belum ada Formulir Uji Administrasi yang diunggah.'}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {url && (
                  <a href={url} target="_blank" rel="noreferrer" className="px-3.5 py-2 bg-white hover:bg-teal-100 text-teal-900 text-xs font-bold rounded-xl border border-teal-300 flex items-center gap-1.5 uppercase">
                    <ExternalLink size={14} /> Lihat Arsip
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => { setFileFormulirUji(null); setIsUploadModalOpen(true); }}
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl text-xs uppercase flex items-center gap-1.5 shadow-sm"
                >
                  <Upload size={14} /> {url ? 'Ganti Berkas' : 'Upload Berkas'}
                </button>
              </div>
            </div>
          );
        })()}

        <PerizinanUploadModal
          isOpen={isUploadModalOpen}
          title="Upload Berkas Digital Formulir Uji Admin"
          onClose={() => setIsUploadModalOpen(false)}
          onSubmit={handleUploadArsip}
          uploading={isUploadingArsip}
          accentClass="bg-teal-600 hover:bg-teal-700"
        >
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-2">Formulir Uji Admin (PDF)</label>
            <input type="file" accept=".pdf" onChange={(e) => setFileFormulirUji(e.target.files?.[0] || null)} className="w-full text-xs file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border file:border-teal-300 file:bg-teal-50 file:text-teal-900 file:font-bold hover:file:bg-teal-100 cursor-pointer" />
          </div>
        </PerizinanUploadModal>

        <form onSubmit={handleSubmit}>
          {/* Opsi Amdalnet */}
          <div className="mb-6 p-5 rounded-2xl border-2 border-emerald-300 bg-emerald-50/80 text-emerald-950 shadow-sm transition-shadow">
             <label className="flex items-center gap-3 cursor-pointer select-none">
               <input 
                 type="checkbox" 
                 checked={isAmdalnet} 
                 onChange={(e) => setIsAmdalnet(e.target.checked)} 
                 className="w-5 h-5 text-emerald-600 rounded border-emerald-400 focus:ring-emerald-500 cursor-pointer" 
               />
               <span className="font-black text-sm uppercase tracking-wide text-emerald-900">
                 Sudah melalui AMDALNET (Lewati Uji Administrasi Manual)
               </span>
             </label>

             {isAmdalnet && (
               <div className="mt-5 pt-5 border-t border-emerald-200 space-y-5">
                 {/* 1. Input Tanggal AMDALNET */}
                 <div>
                   <label className="block text-xs font-black text-emerald-950 mb-1.5 uppercase flex items-center gap-1.5">
                     <Calendar size={14} className="text-emerald-700" />
                     <span>Tanggal BA Uji Administrasi (AMDALNET) <span className="text-rose-600">*</span></span>
                   </label>
                   <input 
                     type="date" 
                     name="tanggal_amdalnet" 
                     required={isAmdalnet}
                     value={tanggalAmdalnet}
                     onChange={(e) => setTanggalAmdalnet(e.target.value)}
                     className="w-full md:w-1/2 bg-white border border-emerald-300 text-slate-800 font-bold text-sm rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none cursor-pointer shadow-sm"
                   />
                   <p className="text-[11px] text-emerald-800 mt-1 font-semibold">
                     * Tentukan tanggal pelaksanaan atau penerbitan dokumen BA HUA dari AMDALNET.
                   </p>
                 </div>

                 {/* 2. Berkas Dokumen AMDALNET: Preview & Ganti */}
                 <div>
                   <label className="block text-xs font-black text-emerald-950 mb-2 uppercase flex items-center gap-1.5">
                     <FileText size={14} className="text-emerald-700" />
                     <span>Dokumen Hasil Uji Administrasi (PDF)</span>
                   </label>

                   {/* Jika dokumen sudah terunggah dan sedang TIDAK dalam mode ganti */}
                   {currentUploadedAmdalnetUrl && !isReplacingAmdalnet ? (
                     <div className="bg-white border-2 border-emerald-200 rounded-xl p-4 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                       <div className="flex items-center gap-3">
                         <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-200">
                           <FileText size={20} />
                         </div>
                         <div>
                           <div className="flex items-center gap-2">
                             <span className="text-xs font-black text-emerald-900 uppercase">Dokumen BA HUA (AMDALNET)</span>
                             <span className="inline-flex items-center gap-1 text-[10px] font-black bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full border border-emerald-200">
                               <CheckCircle size={10} className="text-emerald-600" /> Tersimpan
                             </span>
                           </div>
                           <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                             Dokumen PDF hasil uji administrasi dari sistem AMDALNET telah terunggah.
                           </p>
                         </div>
                       </div>

                       <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                         <button
                           type="button"
                           onClick={() => {
                             setPreviewModalUrl(currentUploadedAmdalnetUrl);
                             setPreviewModalTitle('Dokumen Hasil Uji Administrasi AMDALNET');
                           }}
                           className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase rounded-xl shadow-sm transition-colors"
                           title="Preview Dokumen"
                         >
                           <Eye size={13} />
                           <span>Preview</span>
                         </button>

                         <a
                           href={currentUploadedAmdalnetUrl}
                           target="_blank"
                           rel="noreferrer"
                           className="inline-flex items-center justify-center p-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-black text-xs uppercase rounded-xl shadow-sm transition-colors"
                           title="Buka Dokumen di Tab Baru"
                         >
                           <ExternalLink size={14} />
                         </a>

                         <button
                           type="button"
                           onClick={() => setIsReplacingAmdalnet(true)}
                           className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 font-black text-xs uppercase rounded-xl shadow-sm transition-colors"
                           title="Ganti Dokumen dengan File Baru"
                         >
                           <RefreshCw size={13} />
                           <span>Ganti File</span>
                         </button>
                       </div>
                     </div>
                   ) : (
                     /* Mode Upload File (Belum ada file ATAU sedang mengganti) */
                     <div className="space-y-3">
                       {isReplacingAmdalnet && currentUploadedAmdalnetUrl && (
                         <div className="flex items-center justify-between p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs font-bold">
                           <div className="flex items-center gap-2">
                             <AlertCircle size={15} className="text-amber-600 shrink-0" />
                             <span>Mode Ganti Berkas: Pilih file PDF baru di bawah untuk mengganti dokumen.</span>
                           </div>
                           <button
                             type="button"
                             onClick={() => {
                               setIsReplacingAmdalnet(false);
                               setNewAmdalnetFile(null);
                               if (localPreviewUrl) {
                                 URL.revokeObjectURL(localPreviewUrl);
                                 setLocalPreviewUrl(null);
                               }
                             }}
                             className="text-amber-800 hover:text-amber-950 underline text-xs font-black shrink-0 px-2 py-0.5"
                           >
                             Batal Ganti
                           </button>
                         </div>
                       )}

                       <div className="flex flex-col sm:flex-row gap-2">
                         <input 
                           type="file" 
                           name="file_amdalnet" 
                           accept=".pdf" 
                           onChange={handleNewFileChange}
                           className="w-full text-xs text-slate-800 font-bold file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-black file:bg-emerald-600 file:text-white hover:file:bg-emerald-700 file:shadow-sm cursor-pointer bg-white border border-emerald-300 rounded-xl p-2 shadow-sm" 
                         />
                       </div>

                       {newAmdalnetFile && (
                         <div className="flex items-center justify-between p-2.5 bg-emerald-100/80 border border-emerald-300 rounded-xl text-emerald-900 text-xs font-bold">
                           <div className="flex items-center gap-2 truncate">
                             <FileText size={14} className="text-emerald-700 shrink-0" />
                             <span className="truncate">File dipilih: <span className="font-mono">{newAmdalnetFile.name}</span> ({(newAmdalnetFile.size / 1024).toFixed(1)} KB)</span>
                           </div>
                           <div className="flex items-center gap-2 shrink-0">
                             {localPreviewUrl && (
                               <button
                                 type="button"
                                 onClick={() => {
                                   setPreviewModalUrl(localPreviewUrl);
                                   setPreviewModalTitle(`Preview: ${newAmdalnetFile.name}`);
                                 }}
                                 className="inline-flex items-center gap-1 text-[11px] font-black bg-emerald-700 hover:bg-emerald-800 text-white px-2.5 py-1 rounded-lg transition-colors uppercase"
                               >
                                 <Eye size={12} /> Preview
                               </button>
                             )}
                             <button
                               type="button"
                               onClick={() => {
                                 setNewAmdalnetFile(null);
                                 if (localPreviewUrl) {
                                   URL.revokeObjectURL(localPreviewUrl);
                                   setLocalPreviewUrl(null);
                                 }
                               }}
                               className="text-rose-600 hover:text-rose-800 text-[11px] font-black uppercase px-2 py-1"
                             >
                               Hapus
                             </button>
                           </div>
                         </div>
                       )}
                     </div>
                   )}
                 </div>
               </div>
             )}
          </div>

          {!isAmdalnet && (
            <>
          {/* Langkah 1: Tanggal -> Langkah 2: Simpan Tanggal & Generate Nomor */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8 p-5 rounded-2xl border border-teal-200 bg-teal-50/70 shadow-sm">
            <div>
              <label className="block text-sm font-bold text-teal-950 mb-2 uppercase">
                Tanggal BA Uji Administrasi <span className="text-error">*</span>
              </label>
              <input type="date" name="tanggal_uji_berkas" required defaultValue={doc.tanggal_uji_berkas || new Date().toISOString().split('T')[0]}
                className="w-full bg-white border border-teal-300 text-on-surface font-bold text-sm rounded-xl px-4 py-3 focus:bg-surface focus:shadow-sm transition-all outline-none cursor-pointer" />
              <p className="text-[11px] text-teal-800 mt-1.5 font-bold">
                * Tentukan tanggal terlebih dahulu, lalu klik tombol di samping untuk menyimpan tanggal & menerbitkan nomor.
              </p>
            </div>

            <div>
              <label className="block text-sm font-bold text-teal-950 mb-2 uppercase">
                Nomor BA Uji Administrasi (BA HUA)
              </label>
              {doc.nomor_uji_berkas ? (
                <div className="space-y-2.5">
                  <div className="w-full bg-white border border-teal-300 text-teal-950 font-bold text-sm font-mono rounded-xl px-4 py-3 shadow-sm break-all">
                    {doc.nomor_uji_berkas}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyNomor}
                      className="flex-1 sm:flex-none px-4 py-2.5 bg-white hover:bg-teal-100 text-teal-900 border border-teal-300 font-bold rounded-xl shadow-sm transition-colors text-xs uppercase flex items-center justify-center gap-1.5"
                      title="Salin Nomor"
                    >
                      {copied ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
                      <span>{copied ? 'Disalin' : 'Salin'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSimpanTanggalDanGenerateNomor}
                      disabled={generatingNomor}
                      className="flex-1 sm:flex-none px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl shadow-sm transition-colors text-xs uppercase flex items-center justify-center gap-1.5 disabled:opacity-50"
                      title="Simpan perubahan tanggal & perbarui nomor"
                    >
                      <RefreshCw size={15} className={generatingNomor ? 'animate-spin' : ''} />
                      <span>{generatingNomor ? 'Proses...' : 'Update Tanggal'}</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-emerald-800 font-bold">
                    ✅ {doc.tanggal_uji_berkas ? `Tanggal (${doc.tanggal_uji_berkas}) & Nomor sudah tersimpan.` : 'Nomor sudah tersimpan.'}
                  </p>
                  <button
                    type="button"
                    onClick={handleDownloadTemplate}
                    disabled={downloadingTemplate}
                    className="w-full sm:w-auto px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-sm transition-colors text-xs uppercase flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Download size={14} />
                    <span>{downloadingTemplate ? 'Mengunduh...' : 'Unduh Berkas BA HUA (.docx)'}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleSimpanTanggalDanGenerateNomor}
                  disabled={generatingNomor}
                  className="w-full px-6 py-3 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl shadow-sm transition-colors text-sm uppercase flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Zap size={16} />
                  <span>{generatingNomor ? 'Menyimpan & Generate...' : 'Simpan Tanggal & Generate Nomor'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Checklist Uji NeoBrutalism */}
          <div className="mb-8">
            <h3 className="text-sm font-bold text-on-surface mb-4 uppercase flex items-center gap-2 bg-teal-200 inline-block px-4 py-2 rounded-lg border border-outline-variant shadow-sm hover:shadow-md transition-shadow">
              <ListChecks size={18} /> Hasil Verifikasi Kelengkapan Administrasi
            </h3>
            <div className="overflow-x-auto rounded-xl border border-outline-variant shadow-sm hover:shadow-md transition-shadow bg-surface">
              <table className="w-full text-xs text-left text-on-surface border-collapse">
                <thead className="bg-surface-container text-on-surface font-bold border-b-4 border-outline-variant">
                  <tr>
                    <th rowSpan={2} className="px-3 py-4 text-center border-r border-outline-variant w-10 uppercase">NO</th>
                    <th rowSpan={2} className="px-3 py-4 border-r border-outline-variant uppercase">KELENGKAPAN ADMINISTRASI</th>
                    <th colSpan={2} className="px-3 py-3 text-center border-r border-outline-variant uppercase bg-secondary-container text-on-secondary-container">KEBERADAAN</th>
                    <th colSpan={2} className="px-3 py-3 text-center border-r border-outline-variant uppercase bg-blue-100">KESESUAIAN</th>
                    <th rowSpan={2} className="px-3 py-4 text-center uppercase">KETERANGAN</th>
                  </tr>
                  <tr className="border-t border-outline-variant text-[10px] bg-surface-container-low uppercase">
                    <th className="px-2 py-2 text-center border-r border-outline-variant text-emerald-700 bg-emerald-200">Ada</th>
                    <th className="px-2 py-2 text-center border-r border-outline-variant text-rose-700 bg-rose-200">Tdk Ada</th>
                    <th className="px-2 py-2 text-center border-r border-outline-variant text-blue-700 bg-blue-200">Sesuai</th>
                    <th className="px-2 py-2 text-center border-r border-outline-variant text-rose-700 bg-rose-200">Tdk Sesuai</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-slate-900 font-bold">
                  {checklistItems.map((item, index) => {
                    let ekstra: any = {};
                    try { if (doc?.penandatangan_hua) ekstra = typeof doc.penandatangan_hua === 'string' ? JSON.parse(doc.penandatangan_hua) : doc.penandatangan_hua; } catch(e) {}
                    let chkStatus: any[] = [];
                    let chkNotes: any[] = [];
                    try { if (doc?.checklist_status) chkStatus = typeof doc.checklist_status === 'string' ? JSON.parse(doc.checklist_status) : doc.checklist_status; } catch(e) {}
                    try { if (doc?.checklist_notes) chkNotes = typeof doc.checklist_notes === 'string' ? JSON.parse(doc.checklist_notes) : doc.checklist_notes; } catch(e) {}

                    const savedKeberadaan = ekstra?.keberadaan?.[index];
                    const savedKesesuaian = ekstra?.kesesuaian?.[index];
                    const savedKet = ekstra?.keterangan_uji?.[index];

                    const st = chkStatus?.[index];
                    const isCheckedInReg = !!(st?.pl || st?.pertek || st?.rintek || st === true);

                    let defaultKeberadaan = savedKeberadaan;
                    if (!defaultKeberadaan && chkStatus.length > 0) {
                      defaultKeberadaan = isCheckedInReg ? 'Ada' : 'Tidak Ada';
                    }
                    if (!defaultKeberadaan) defaultKeberadaan = 'Ada';

                    let defaultKesesuaian = savedKesesuaian;
                    if (!defaultKesesuaian && chkStatus.length > 0) {
                      defaultKesesuaian = isCheckedInReg ? 'Sesuai' : 'Tidak Sesuai';
                    }
                    if (!defaultKesesuaian) defaultKesesuaian = 'Sesuai';

                    const defaultKet = savedKet !== undefined ? savedKet : (chkNotes?.[index] || '');

                    return (
                      <tr key={index} className="hover:bg-white transition-colors">
                        <td className="px-3 py-3 text-center border-r border-outline-variant bg-surface-container-low">{index + 1}</td>
                        <td className="px-3 py-3 border-r border-outline-variant">{item}</td>
                        <td className="px-2 py-3 text-center border-r border-outline-variant bg-secondary-container">
                          <input type="radio" name={`keberadaan[${index}]`} value="Ada" defaultChecked={defaultKeberadaan === 'Ada'} required className="w-5 h-5 text-secondary border border-outline-variant focus:ring-emerald-500 shadow-sm hover:shadow-md transition-shadow cursor-pointer" />
                        </td>
                        <td className="px-2 py-3 text-center border-r border-outline-variant bg-error-container">
                          <input type="radio" name={`keberadaan[${index}]`} value="Tidak Ada" defaultChecked={defaultKeberadaan === 'Tidak Ada'} className="w-5 h-5 text-error border border-outline-variant focus:ring-rose-500 shadow-sm hover:shadow-md transition-shadow cursor-pointer" />
                        </td>
                        <td className="px-2 py-3 text-center border-r border-outline-variant bg-blue-50">
                          <input type="radio" name={`kesesuaian[${index}]`} value="Sesuai" defaultChecked={defaultKesesuaian === 'Sesuai'} required className="w-5 h-5 text-blue-500 border border-outline-variant focus:ring-blue-500 shadow-sm hover:shadow-md transition-shadow cursor-pointer" />
                        </td>
                        <td className="px-2 py-3 text-center border-r border-outline-variant bg-error-container">
                          <input type="radio" name={`kesesuaian[${index}]`} value="Tidak Sesuai" defaultChecked={defaultKesesuaian === 'Tidak Sesuai'} className="w-5 h-5 text-error border border-outline-variant focus:ring-rose-500 shadow-sm hover:shadow-md transition-shadow cursor-pointer" />
                        </td>
                        <td className="px-2 py-2">
                          <input type="text" name={`keterangan_uji[${index}]`} defaultValue={defaultKet} placeholder="..." className="w-full bg-surface border border-outline-variant rounded-lg px-3 py-2 text-xs focus:bg-white outline-none shadow-sm hover:shadow-md transition-shadow" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Data Tambahan BA HUA */}
          <div className="mb-8 p-6 bg-white border border-outline-variant rounded-2xl shadow-sm hover:shadow-md transition-shadow">
            <h3 className="text-sm font-bold text-on-surface mb-6 uppercase flex items-center gap-2">
              <PenTool size={18} /> Data Tambahan BA HUA
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <div>
                <label className="block text-xs font-bold text-on-surface mb-2 uppercase">Kewenangan</label>
                <input 
                  type="text" 
                  name="kewenangan" 
                  defaultValue={(() => { try { return (typeof doc.penandatangan_hua === 'string' ? JSON.parse(doc.penandatangan_hua) : doc.penandatangan_hua)?.kewenangan || 'Kabupaten'; } catch(e) { return 'Kabupaten'; }})()}
                  className="w-full bg-surface border border-outline-variant rounded-xl px-4 py-3 text-sm focus:bg-white outline-none shadow-sm hover:shadow-md transition-shadow font-bold" 
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-on-surface mb-2 uppercase">KBLI</label>
                <input 
                  type="text" 
                  name="kbli" 
                  placeholder="Contoh: 86105 (Aktivitas Klinik Swasta)"
                  defaultValue={(() => { try { return (typeof doc.penandatangan_hua === 'string' ? JSON.parse(doc.penandatangan_hua) : doc.penandatangan_hua)?.kbli || ''; } catch(e) { return ''; }})()}
                  className="w-full bg-surface border border-outline-variant rounded-xl px-4 py-3 text-sm focus:bg-white outline-none shadow-sm hover:shadow-md transition-shadow font-bold" 
                />
              </div>
            </div>

            <div className="mb-6">
              <label className="block text-xs font-bold text-on-surface mb-2 uppercase">Hasil Verifikasi Uji Administrasi</label>
              <select 
                name="hasil_verifikasi_uji" 
                defaultValue={(() => { try { return (typeof doc.penandatangan_hua === 'string' ? JSON.parse(doc.penandatangan_hua) : doc.penandatangan_hua)?.hasil_verifikasi_uji || ''; } catch(e) { return ''; }})()}
                className="w-full bg-surface border border-outline-variant rounded-xl px-4 py-3 text-sm focus:bg-white outline-none shadow-sm hover:shadow-md transition-shadow font-bold cursor-pointer appearance-none" 
              >
                <option value="" disabled>-- Pilih Hasil Verifikasi --</option>
                <option value="Diterima (Lengkap dan Dilanjutkan)">Diterima (Lengkap dan Dilanjutkan)</option>
                <option value="Dikembalikan untuk Diperbaiki">Dikembalikan untuk Diperbaiki</option>
                <option value="Ditolak">Ditolak</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-on-surface mb-2 uppercase">Catatan untuk Pemrakarsa / Konsultan</label>
              <textarea 
                name="catatan_uji_admin" 
                rows={4}
                placeholder={"1. Judul Peta dirubah...\n2. Titik koordinat ditambahkan..."}
                defaultValue={doc.keterangan || ''}
                className="w-full bg-surface border border-outline-variant rounded-xl px-4 py-3 text-sm focus:bg-white outline-none shadow-sm hover:shadow-md transition-shadow font-bold resize-y" 
              ></textarea>
              <p className="text-[10px] font-bold text-on-surface-variant mt-2 uppercase">* Ketik menurun dengan angka untuk membuatnya menjadi list (1. ..., 2. ...)</p>
            </div>
          </div>

          {/* Tim Pemeriksa */}
          <div className="mb-8">
            <h3 className="text-sm font-bold text-on-surface mb-4 uppercase flex items-center gap-2 bg-indigo-200 inline-block px-4 py-2 rounded-lg border border-outline-variant shadow-sm hover:shadow-md transition-shadow">
              <PenTool size={18} /> Tim Pemeriksa (BA HUA)
            </h3>
            <div className="bg-surface border border-outline-variant rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow max-h-60 overflow-y-auto">
              {daftarPegawai.length === 0 ? (
                <p className="text-sm font-bold text-on-surface-variant">Belum ada data pegawai.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {daftarPegawai.map((pegawai) => {
                    let isChecked = false;
                    try {
                      if (doc.penandatangan_uji_admin) {
                        const parsed = JSON.parse(doc.penandatangan_uji_admin);
                        if (parsed.includes(pegawai.id.toString())) isChecked = true;
                      }
                    } catch(e) {}
                    
                    return (
                      <label key={pegawai.id} className="flex items-start gap-3 p-3 border-2 border-outline-variant rounded-lg hover:border-indigo-400 hover:bg-primary-container cursor-pointer transition-colors">
                        <input 
                          type="checkbox" 
                          name="penandatangan[]" 
                          value={pegawai.id}
                          defaultChecked={isChecked}
                          className="mt-1 w-5 h-5 text-indigo-500 border border-outline-variant rounded focus:ring-indigo-500 shadow-sm hover:shadow-md transition-shadow" 
                        />
                        <div>
                          <p className="text-sm font-bold text-on-surface uppercase leading-tight">{pegawai.nama}</p>
                          <p className="text-xs font-bold text-on-surface-variant mt-0.5">{pegawai.jabatan || 'Staf'}</p>
                        </div>
                      </label>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
          </>
          )}

          <div className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-8 border-t border-outline-variant mt-8">
            <Link
              href={`/perizinan/verifikasi-lapangan/${doc.id}`}
              className="w-full sm:w-auto px-6 py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl border border-indigo-700 shadow-sm hover:-translate-y-1 transition-all flex items-center justify-center gap-2 tracking-wider uppercase text-sm"
            >
              Lanjut ke Tahap 3: Verlap <ArrowRight size={18} />
            </Link>
            <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto justify-end">
              <button type="submit" disabled={submitting} className="w-full sm:w-auto px-10 py-4 bg-teal-400 hover:bg-teal-300 text-on-surface font-bold rounded-xl border border-outline-variant shadow-sm hover:shadow-md transition-shadow hover:-translate-y-1 hover:shadow-sm hover:shadow-md transition-shadow transition-all flex items-center justify-center gap-2 tracking-widest uppercase text-sm disabled:opacity-70 disabled:hover:translate-y-0">
                {submitting ? <LottieLoader size={24} /> : <Send size={18} />}
                {isAmdalnet ? 'Simpan Data BA HUA (AMDALNET)' : 'Simpan Data BA HUA'}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Modal Preview PDF */}
      {previewModalUrl && (
        <div 
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={() => setPreviewModalUrl(null)}
        >
          <div 
            className="bg-white rounded-2xl w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden shadow-2xl border border-slate-300"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-3 border-b border-slate-800">
              <div className="flex items-center gap-2 truncate">
                <FileText size={18} className="text-emerald-400 shrink-0" />
                <span className="font-bold text-sm truncate uppercase tracking-wider">
                  {previewModalTitle || 'Preview Dokumen'}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewModalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-1.5 rounded-lg border border-slate-700 transition-colors uppercase"
                >
                  <ExternalLink size={13} /> Tab Baru
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewModalUrl(null)}
                  className="p-1.5 hover:bg-slate-800 text-slate-300 hover:text-white rounded-lg transition-colors"
                  title="Tutup Preview"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="flex-1 w-full bg-slate-100 overflow-hidden relative">
              <iframe
                src={previewModalUrl}
                className="w-full h-full border-0"
                title="PDF Preview"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
