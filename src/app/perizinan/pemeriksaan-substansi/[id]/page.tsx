'use client';

import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Users, Loader2, ClipboardCheck, RotateCcw, CheckCircle2, Zap, Copy, Check, RefreshCw, Download, Upload, ExternalLink } from 'lucide-react';
import LottieLoader from '@/components/LottieLoader';
import { appAlert } from '@/components/AppDialogProvider';
import PerizinanUploadModal from '@/components/PerizinanUploadModal';
import PerizinanInfoCard from '@/components/PerizinanInfoCard';
import { parseJsonObject } from '@/lib/json-utils';

export default function PemeriksaanSubstansiPage({ params }: { params: Promise<{ id: string }> }) {
  const unwrappedParams = use(params);
  const router = useRouter();
  const [doc, setDoc] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submittingAction, setSubmittingAction] = useState<'acc' | 'revisi' | null>(null);
  const [isGeneratingNomor, setIsGeneratingNomor] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [copiedNomor, setCopiedNomor] = useState(false);
  const [message, setMessage] = useState('');

  const [daftarPegawai, setDaftarPegawai] = useState<any[]>([]);
  const [includeUndangan, setIncludeUndangan] = useState(false);
  const [undanganFile, setUndanganFile] = useState<File | null>(null);
  const [nomorUndangan, setNomorUndangan] = useState('');
  const [tanggalUndangan, setTanggalUndangan] = useState('');
  const [isUploadingUndangan, setIsUploadingUndangan] = useState(false);

  const [fileBaSidang, setFileBaSidang] = useState<File | null>(null);
  const [isUploadingBaSidang, setIsUploadingBaSidang] = useState(false);
  const [isBaUploadModalOpen, setIsBaUploadModalOpen] = useState(false);

  const handleSimpanTanggalDanGenerateNomor = async () => {
    const dateInput = document.querySelector('input[name="tanggal_pemeriksaan"]') as HTMLInputElement;
    const tgl = dateInput?.value;
    if (!tgl) {
      appAlert('Pilih Tanggal BA Pemeriksaan terlebih dahulu!');
      return;
    }

    setIsGeneratingNomor(true);
    setMessage('Menyimpan tanggal & men-generate Nomor BA Pemeriksaan...');
    try {
      const res = await fetch(`/api/perizinan/${unwrappedParams.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tanggal_pemeriksaan: tgl, nomor_ba_pemeriksaan: 'AUTO' })
      });
      if (res.ok) {
        const resData = await res.json();
        const updatedDoc = resData.data || (await (await fetch(`/api/perizinan/${unwrappedParams.id}`)).json()).data;
        setDoc(updatedDoc);
        if (updatedDoc?.nomor_ba_pemeriksaan) {
          try {
            await navigator.clipboard.writeText(updatedDoc.nomor_ba_pemeriksaan);
            setCopiedNomor(true);
            setTimeout(() => setCopiedNomor(false), 2000);
          } catch {}
        }
        setMessage('Tanggal berhasil disimpan & Nomor BA Pemeriksaan berhasil di-generate!');
      } else {
        throw new Error('Gagal menyimpan tanggal & men-generate nomor');
      }
    } catch (err: any) {
      appAlert(err.message);
    } finally {
      setIsGeneratingNomor(false);
      setTimeout(() => setMessage(''), 4000);
    }
  };

  const handleCopyNomor = async () => {
    if (!doc?.nomor_ba_pemeriksaan) return;
    try {
      await navigator.clipboard.writeText(doc.nomor_ba_pemeriksaan);
      setCopiedNomor(true);
      setTimeout(() => setCopiedNomor(false), 2000);
    } catch {}
  };

  const handleDownloadTemplate = async () => {
    if (!doc?.nomor_ba_pemeriksaan) {
      appAlert('Simpan tanggal & generate Nomor BA Pemeriksaan terlebih dahulu!');
      return;
    }
    setDownloadingTemplate(true);
    try {
      const downloadUrl = `/api/generate?stage=pemeriksaan-substansi&type=template_ba_substansi&id=${unwrappedParams.id}`;
      const fileRes = await fetch(downloadUrl);
      if (!fileRes.ok) throw new Error('Gagal men-generate berkas BA Pemeriksaan');

      const blob = await fileRes.blob();
      const disposition = fileRes.headers.get('Content-Disposition');
      let filename = `BA_Pemeriksaan_Substansi_${unwrappedParams.id}.docx`;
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

  useEffect(() => {
    Promise.all([
      fetch(`/api/perizinan/${unwrappedParams.id}`).then(res => res.json()),
      fetch('/api/tim-penilai').then(res => res.json())
    ]).then(([docRes, pegawaiRes]) => {
      setDoc(docRes.data);
      
      let af: any = {};
      try { 
        if (docRes.data?.arsip_fisik) {
          af = typeof docRes.data.arsip_fisik === 'string' ? JSON.parse(docRes.data.arsip_fisik) : docRes.data.arsip_fisik; 
        }
      } catch(e) {}
      
      if (af.undanganSidang) {
        setIncludeUndangan(true);
        if (af.noUndanganSidang) setNomorUndangan(af.noUndanganSidang);
        if (af.tanggalUndanganSidang) setTanggalUndangan(af.tanggalUndanganSidang);
        else if (docRes.data?.tanggal_pemeriksaan) setTanggalUndangan(String(docRes.data.tanggal_pemeriksaan).split('T')[0]);
      } else if (docRes.data?.tanggal_pemeriksaan) {
        setTanggalUndangan(String(docRes.data.tanggal_pemeriksaan).split('T')[0]);
      }

      // Urutkan berdasarkan urutan_hierarki
      const sortedPegawai = (pegawaiRes.data || []).sort((a: any, b: any) => (a.urutan_hierarki || 0) - (b.urutan_hierarki || 0));
      setDaftarPegawai(sortedPegawai);
      setLoading(false);
    });
  }, [unwrappedParams.id]);

  const readUploadError = async (res: Response, fallback: string) => {
    if (res.status === 413) {
      return `${fallback} Ukuran file melebihi batas server (~4,5 MB). Silakan kompres PDF terlebih dahulu.`;
    }
    const errBody = await res.json().catch(() => null);
    if (errBody?.error) {
      return `${fallback} (${errBody.error})`;
    }
    return `${fallback} (HTTP ${res.status})`;
  };

  const handleSimpanUndangan = async () => {
    const existingFisik = parseJsonObject(doc?.arsip_fisik);
    const hasExistingFile = Boolean(existingFisik.urlUndanganSidang);
    if (!nomorUndangan || (!undanganFile && !hasExistingFile)) {
      appAlert('Mohon isi nomor surat dan pilih file undangan terlebih dahulu.');
      return;
    }
    
    setIsUploadingUndangan(true);
    setMessage(undanganFile ? 'Mengunggah file undangan...' : 'Menyimpan data undangan...');
    
    try {
      let fileUrl = existingFisik.urlUndanganSidang;
      if (undanganFile) {
        const uploadData = new FormData();
        uploadData.append('file', undanganFile);
        uploadData.append('folderName', doc.nama_kegiatan || doc.nama_pemrakarsa || 'Arsip Tanpa Nama');

        const uploadRes = await fetch('/api/perizinan/upload', {
          method: 'POST',
          body: uploadData
        });
        
        if (!uploadRes.ok) {
          throw new Error(await readUploadError(uploadRes, 'Gagal mengunggah file undangan.'));
        }

        const uploadResult = await uploadRes.json();
        fileUrl = uploadResult.url || uploadResult.id;
      }
      
      const updatedArsipFisik = {
        ...existingFisik,
        undanganSidang: true,
        noUndanganSidang: nomorUndangan,
        tanggalUndanganSidang: tanggalUndangan || null,
        urlUndanganSidang: fileUrl
      };

      const res = await fetch(`/api/perizinan/${unwrappedParams.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ arsip_fisik: updatedArsipFisik })
      });

      if (res.ok) {
        const resData = await res.json();
        if (resData?.data) setDoc(resData.data);
        setUndanganFile(null);
        await appAlert('Data undangan & tanggal sidang berhasil disimpan!');
      } else {
        throw new Error('Gagal menyimpan data undangan ke database.');
      }
    } catch (err: any) {
      appAlert(err.message);
    } finally {
      setIsUploadingUndangan(false);
      setMessage('');
    }
  };

  const handleSimpanBaSidang = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileBaSidang) {
      await appAlert('Mohon pilih file BA Sidang terlebih dahulu.');
      return;
    }
    
    setIsUploadingBaSidang(true);
    setMessage('Mengunggah file BA Sidang...');
    
    try {
      const uploadData = new FormData();
      uploadData.append('file', fileBaSidang);
      uploadData.append('folderName', doc.nama_kegiatan || doc.nama_pemrakarsa || 'Arsip Tanpa Nama');

      const uploadRes = await fetch('/api/perizinan/upload', {
        method: 'POST',
        body: uploadData
      });
      
      if (!uploadRes.ok) {
        throw new Error(await readUploadError(uploadRes, 'Gagal mengunggah file BA Sidang.'));
      }

      const uploadResult = await uploadRes.json();
      
      const updatedArsipFisik = {
        ...parseJsonObject(doc.arsip_fisik),
        urlBaSidang: uploadResult.url || uploadResult.id
      };

      const res = await fetch(`/api/perizinan/${unwrappedParams.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ arsip_fisik: updatedArsipFisik })
      });

      if (res.ok) {
        setIsBaUploadModalOpen(false);
        setFileBaSidang(null);
        await appAlert('BA Sidang berhasil di-upload dan tersimpan di Arsip Perizinan!');
        const newDoc = await (await fetch(`/api/perizinan/${unwrappedParams.id}`)).json();
        setDoc(newDoc.data);
      } else {
        throw new Error('Gagal menyimpan data BA Sidang ke database.');
      }
    } catch (err: any) {
      await appAlert(err.message);
    } finally {
      setIsUploadingBaSidang(false);
      setMessage('');
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement;
    const actionType = (submitter?.value as 'acc' | 'revisi') || 'revisi';
    
    setSubmittingAction(actionType);
    
    const formData = new FormData(e.currentTarget);
    const penandatangan = formData.getAll('penandatangan[]');

    const status_tahapan = 'Pengembalian BA';

    // Get existing ekstra to merge
    let ekstra = {};
    try { if (doc.penandatangan_hua) ekstra = typeof doc.penandatangan_hua === 'string' ? JSON.parse(doc.penandatangan_hua) : doc.penandatangan_hua; } catch(e) {}

    const updatedEkstra = {
      ...ekstra,
      nama_perusahaan: formData.get('nama_perusahaan'),
      tambahan_kolom_kosong: formData.get('tambahan_kolom_kosong')
    };

    const payload = {
      nomor_ba_pemeriksaan: 'AUTO',
      tanggal_pemeriksaan: formData.get('tanggal_pemeriksaan'),
      penandatangan_pemeriksaan: JSON.stringify(penandatangan),
      status_tahapan, 
      penandatangan_hua: updatedEkstra
    };

    try {
      setMessage('Memproses Data Pemeriksaan...');
      const res = await fetch(`/api/perizinan/${unwrappedParams.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      if(res.ok) {
        const resData = await res.json();
        setDoc(resData.data);
        setMessage('Data & Nomor BA Pemeriksaan berhasil disimpan! Silakan klik tombol Unduh Berkas BA Pemeriksaan.');
        setTimeout(() => setMessage(''), 5000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmittingAction(null);
    }
  };

  if (loading) return <LottieLoader size={150} text="MEMUAT DATA..." />;
  if (!doc) return <div className="text-center py-20 text-error font-bold bg-error-container text-on-error-container border border-outline-variant m-8 rounded-2xl shadow-sm hover:shadow-md transition-shadow">DATA TIDAK DITEMUKAN!</div>;

  let arsipFisik: any = {};
  try {
    if (doc?.arsip_fisik) {
      arsipFisik = typeof doc.arsip_fisik === 'string' ? JSON.parse(doc.arsip_fisik) : doc.arsip_fisik;
    }
  } catch (e) {}
  const hasUndangan = arsipFisik?.undanganSidang === true;

  let ekstraData: any = {};
  try {
    if (doc?.penandatangan_hua) {
      ekstraData = typeof doc.penandatangan_hua === 'string' ? JSON.parse(doc.penandatangan_hua) : doc.penandatangan_hua;
    }
  } catch(e) {}

  return (
    <div className="max-w-5xl mx-auto py-8 space-y-8 pb-20">
      <Link href="/perizinan" className="inline-flex items-center gap-2 text-sm text-on-surface font-bold transition-all bg-surface border border-outline-variant px-4 py-2 rounded-xl shadow-sm hover:-translate-y-1 hover:shadow-md uppercase tracking-wide">
        <ArrowLeft size={16} /> Kembali ke Dashboard
      </Link>

      {message && (
        <div className="p-4 bg-emerald-200 text-on-surface rounded-xl shadow-sm hover:shadow-md transition-shadow border border-outline-variant font-bold uppercase tracking-wide">
          {message}
        </div>
      )}

      {/* Header NeoBrutalism */}
      <div className="flex items-center gap-4 bg-surface p-6 rounded-3xl border border-outline-variant shadow-sm hover:shadow-md transition-shadow">
        <div className="w-14 h-14 rounded-xl bg-emerald-600 text-white border border-emerald-700 flex items-center justify-center shadow-sm hover:shadow-md transition-shadow">
          <Users size={28} />
        </div>
        <div>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-on-surface uppercase">Input Pemeriksaan Substansi</h2>
          <p className="text-sm font-bold text-on-surface-variant mt-1 uppercase">TAHUN {doc.tahun || '2026'} | TAHAP 4: RAPAT SIDANG</p>
        </div>
      </div>
      
      <div className="bg-surface border border-outline-variant rounded-3xl p-8 shadow-sm hover:shadow-md transition-shadow">
        <PerizinanInfoCard
          doc={doc}
          stageLabel="No. BA Pemeriksaan Substansi"
          stageNumber={doc.nomor_ba_pemeriksaan}
          stageBadgeClass="bg-emerald-100 text-emerald-900 border-emerald-300"
          onCopy={handleCopyNomor}
          copied={copiedNomor}
        />

        <div className={`border rounded-2xl p-6 mb-8 shadow-sm hover:shadow-md transition-shadow ${hasUndangan ? 'bg-emerald-50 border-emerald-500' : 'bg-surface border-outline-variant'}`}>
          <label className="flex items-center gap-3 cursor-pointer mb-4">
            <input 
              type="checkbox" 
              checked={includeUndangan}
              onChange={(e) => setIncludeUndangan(e.target.checked)}
              className={`w-5 h-5 border rounded focus:ring-emerald-500 cursor-pointer shadow-sm ${hasUndangan ? 'text-emerald-600 border-emerald-500 bg-emerald-100' : 'text-emerald-600 border-outline-variant bg-surface'}`} 
            />
            <span className={`font-bold uppercase tracking-wide ${hasUndangan ? 'text-emerald-800' : 'text-on-surface'}`}>UNDANGAN PEMERIKSAAN {hasUndangan && <CheckCircle2 className="inline ml-2 text-emerald-600" size={18} />}</span>
          </label>

          {includeUndangan && (
            <div className="pl-8 space-y-4">
              {hasUndangan && arsipFisik?.urlUndanganSidang && (
                <div className="p-3 bg-emerald-100 border border-emerald-300 rounded-lg text-emerald-800 text-sm mb-4">
                  ✅ Undangan telah diupload: 
                  <a href={arsipFisik.urlUndanganSidang} target="_blank" rel="noopener noreferrer" className="ml-2 font-bold underline hover:text-emerald-900">
                    Lihat Dokumen
                  </a>
                </div>
              )}
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-1.5">Nomor Surat Undangan</label>
                  <input 
                    type="text" 
                    placeholder="Input nomor surat..." 
                    value={nomorUndangan}
                    onChange={(e) => setNomorUndangan(e.target.value)}
                    className="w-full bg-white border border-outline-variant text-on-surface font-bold text-sm rounded-xl px-4 py-3 focus:bg-surface focus:shadow-sm hover:shadow-md transition-all outline-none"
                    required={includeUndangan && !hasUndangan}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-1.5">Tanggal Sidang / Undangan (Kalender Depan)</label>
                  <input 
                    type="date" 
                    value={tanggalUndangan}
                    onChange={(e) => setTanggalUndangan(e.target.value)}
                    className="w-full bg-white border border-outline-variant text-on-surface font-bold text-sm rounded-xl px-4 py-3 focus:bg-surface focus:shadow-sm hover:shadow-md transition-all outline-none cursor-pointer"
                  />
                </div>
              </div>
              
              <div className="pt-4 border-t border-outline-variant flex flex-col md:flex-row md:items-end gap-4">
                <div className="flex-1">
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2">UPLOAD SCAN UNDANGAN (PDF)</label>
                  <input 
                    type="file" 
                    accept=".pdf,.doc,.docx"
                    onChange={(e) => setUndanganFile(e.target.files?.[0] || null)}
                    className="block w-full text-sm text-on-surface file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border file:border-outline-variant file:text-sm file:font-bold file:bg-[#ffd149] file:text-black hover:file:bg-[#e5bc41] cursor-pointer"
                  />
                </div>
                
                <button 
                  type="button" 
                  onClick={handleSimpanUndangan}
                  disabled={isUploadingUndangan || !nomorUndangan || (!undanganFile && !arsipFisik?.urlUndanganSidang)}
                  className="px-6 py-2.5 min-h-[42px] bg-emerald-600 text-white font-bold rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shrink-0 flex items-center justify-center min-w-[120px]"
                >
                  {isUploadingUndangan ? <LottieLoader size={20} /> : 'Simpan'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Ringkasan & Tombol Modal Upload Arsip BA Sidang */}
        {(() => {
          const url = parseJsonObject(doc?.arsip_fisik)?.urlBaSidang;
          return (
            <div className="mb-8 p-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-emerald-900 uppercase flex items-center gap-2">
                  <ClipboardCheck size={18} /> Berkas Digital BA Sidang / Pemeriksaan
                </h3>
                <p className="text-xs font-semibold text-emerald-800/80">
                  {url ? 'Berita Acara Sidang Ter-Tanda Tangan sudah terunggah di Arsip Perizinan.' : 'Belum ada Berita Acara Sidang Ter-Tanda Tangan yang diunggah.'}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {url && (
                  <a href={url} target="_blank" rel="noreferrer" className="px-3.5 py-2 bg-white hover:bg-emerald-100 text-emerald-900 text-xs font-bold rounded-xl border border-emerald-300 flex items-center gap-1.5 uppercase">
                    <ExternalLink size={14} /> Lihat Arsip
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => { setFileBaSidang(null); setIsBaUploadModalOpen(true); }}
                  className="px-4 py-2 min-h-[42px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs uppercase flex items-center gap-1.5 shadow-sm"
                >
                  <Upload size={14} /> {url ? 'Ganti BA Sidang' : 'Upload BA Sidang'}
                </button>
              </div>
            </div>
          );
        })()}

        <PerizinanUploadModal
          isOpen={isBaUploadModalOpen}
          title="Upload Berita Acara Sidang"
          onClose={() => setIsBaUploadModalOpen(false)}
          onSubmit={handleSimpanBaSidang}
          uploading={isUploadingBaSidang}
          accentClass="bg-emerald-600 hover:bg-emerald-700"
        >
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-2">Berita Acara Sidang / Pemeriksaan Ter-Tanda Tangan (PDF)</label>
            <input type="file" accept=".pdf,.doc,.docx" onChange={(e) => setFileBaSidang(e.target.files?.[0] || null)} className="w-full text-xs file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border file:border-emerald-300 file:bg-emerald-50 file:text-emerald-900 file:font-bold hover:file:bg-emerald-100 cursor-pointer" />
          </div>
        </PerizinanUploadModal>

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Langkah 1: Tanggal -> Langkah 2: Simpan Tanggal & Generate Nomor */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 shadow-sm">
            <div>
              <label className="block text-sm font-bold text-emerald-950 mb-2 uppercase">
                Tanggal BA Pemeriksaan <span className="text-error">*</span>
              </label>
              <input type="date" name="tanggal_pemeriksaan" required defaultValue={doc.tanggal_pemeriksaan || new Date().toISOString().split('T')[0]}
                className="w-full bg-white border border-emerald-300 text-on-surface font-bold text-sm rounded-xl px-4 py-3 focus:bg-surface focus:shadow-sm transition-all outline-none cursor-pointer" />
              <p className="text-xs text-emerald-900 mt-1.5 font-bold">
                * Tentukan tanggal terlebih dahulu, lalu klik tombol di samping untuk menyimpan tanggal & menerbitkan nomor.
              </p>
            </div>

            <div>
              <label className="block text-sm font-bold text-emerald-950 mb-2 uppercase">
                Nomor BA Pemeriksaan Substansi
              </label>
              {doc.nomor_ba_pemeriksaan ? (
                <div className="space-y-2.5">
                  <div className="w-full bg-white border border-emerald-300 text-emerald-950 font-bold text-sm rounded-xl px-4 py-3 shadow-sm font-mono break-all">
                    {doc.nomor_ba_pemeriksaan}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyNomor}
                      className="flex-1 sm:flex-none px-4 py-2.5 bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold rounded-xl shadow-sm transition-colors text-xs uppercase flex items-center justify-center gap-1.5"
                      title="Salin Nomor"
                    >
                      {copiedNomor ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
                      <span>{copiedNomor ? 'Tersalin' : 'Salin'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSimpanTanggalDanGenerateNomor}
                      disabled={isGeneratingNomor}
                      className="flex-1 sm:flex-none px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-sm transition-colors text-xs uppercase flex items-center justify-center gap-1.5 disabled:opacity-50"
                      title="Simpan perubahan tanggal & perbarui nomor"
                    >
                      <RefreshCw size={15} className={isGeneratingNomor ? 'animate-spin' : ''} />
                      <span>{isGeneratingNomor ? 'Proses...' : 'Update Tanggal'}</span>
                    </button>
                  </div>
                  <p className="text-xs text-emerald-800 font-bold">
                    ✅ {doc.tanggal_pemeriksaan ? `Tanggal (${doc.tanggal_pemeriksaan}) & Nomor sudah tersimpan.` : 'Nomor sudah tersimpan.'}
                  </p>
                  <button
                    type="button"
                    onClick={handleDownloadTemplate}
                    disabled={downloadingTemplate}
                    className="w-full sm:w-auto px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-sm transition-colors text-xs uppercase flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Download size={14} />
                    <span>{downloadingTemplate ? 'Mengunduh...' : 'Unduh Berkas BA Pemeriksaan (.docx)'}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleSimpanTanggalDanGenerateNomor}
                  disabled={isGeneratingNomor}
                  className="w-full px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-sm transition-colors text-sm uppercase flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Zap size={16} />
                  {isGeneratingNomor ? 'Menyimpan & Generate...' : 'Simpan Tanggal & Generate Nomor'}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl">
            <div>
              <label className="block text-sm font-bold text-on-surface mb-2 uppercase">Nama PT / Instansi</label>
              <input type="text" name="nama_perusahaan" defaultValue={ekstraData?.nama_perusahaan || ''} placeholder="Contoh: PT Kasoma Properti Indonesia"
                className="w-full bg-white border border-outline-variant text-on-surface font-bold text-sm rounded-xl px-4 py-3 focus:bg-surface focus:shadow-sm hover:shadow-md transition-shadow transition-all outline-none" />
              <p className="text-xs text-on-surface-variant mt-1 uppercase font-bold">* Bedakan dengan nama pemrakarsa (nama orang) saat awal pendaftaran</p>
            </div>

            <div>
              <label className="block text-sm font-bold text-on-surface mb-2 uppercase">Tambahan Baris Tanda Tangan Kosong</label>
              <input type="number" name="tambahan_kolom_kosong" min="0" max="10" defaultValue={ekstraData?.tambahan_kolom_kosong || '0'}
                className="w-full bg-white border border-outline-variant text-on-surface font-bold text-sm rounded-xl px-4 py-3 focus:bg-surface focus:shadow-sm hover:shadow-md transition-shadow transition-all outline-none" />
              <p className="text-xs text-on-surface-variant mt-1 uppercase font-bold">* Isi angka (misal: 2) jika butuh baris ekstra untuk ditandatangani manual.</p>
            </div>
          </div>

          <div className="pt-8 border-t border-outline-variant mt-8">
            <label className="block text-sm font-bold text-emerald-900 mb-4 uppercase bg-emerald-100 inline-block px-4 py-2 rounded-lg border border-emerald-200 shadow-sm flex items-center gap-2">
              <ClipboardCheck size={18} className="text-emerald-700" /> Pilih Anggota Tim Pemeriksa
            </label>
            <div className="bg-surface border border-outline-variant rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
              <div className="max-h-[300px] overflow-y-auto">
                <table className="w-full text-left text-sm text-on-surface">
                  <thead className="text-xs uppercase bg-surface-container font-bold border-b border-slate-200 sticky top-0 z-10">
                    <tr>
                      <th scope="col" className="p-4 w-12 text-center border-r border-outline-variant">#</th>
                      <th scope="col" className="px-4 py-3 border-r border-outline-variant">Nama Pegawai</th>
                      <th scope="col" className="px-4 py-3">Jabatan / Kategori</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-bold">
                    {daftarPegawai.map((pegawai) => {
                      let isChecked = false;
                      try {
                        if (doc.penandatangan_pemeriksaan) {
                          const parsed = JSON.parse(doc.penandatangan_pemeriksaan);
                          if (parsed.includes(pegawai.id.toString())) isChecked = true;
                        }
                      } catch(e) {}
                      return (
                        <tr key={pegawai.id} className="hover:bg-emerald-50/50 transition-colors">
                          <td className="w-4 p-4 text-center border-r border-outline-variant">
                            <input type="checkbox" name="penandatangan[]" value={pegawai.id} defaultChecked={isChecked}
                                   className="w-5 h-5 text-emerald-600 bg-surface border border-outline-variant rounded focus:ring-emerald-500 cursor-pointer shadow-sm" />
                          </td>
                          <td className="px-4 py-3 font-bold text-on-surface border-r border-outline-variant">{pegawai.nama}</td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center px-2.5 py-1 rounded bg-surface-container text-on-surface border border-outline-variant shadow-sm text-xs font-bold uppercase tracking-wide">
                              {pegawai.jabatan_dinas || pegawai.kategori || '-'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
            <p className="text-xs text-on-surface-variant mt-3 font-bold uppercase">* Kepala Bidang akan otomatis menjadi Penandatangan Utama (Kiri Bawah).</p>
          </div>

          <div className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-8 border-t border-outline-variant mt-8">
            <Link
              href={`/perizinan/pengembalian/${doc.id}`}
              className="w-full sm:w-auto px-6 py-4 min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl border border-emerald-700 shadow-sm hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 tracking-wider uppercase text-sm"
            >
              Lanjut ke Tahap 5: Penyerahan BA <ArrowRight size={18} />
            </Link>
            <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto justify-end">
              <button type="submit" name="action" value="revisi" disabled={submittingAction !== null}
                className="w-full sm:w-auto px-8 py-4 bg-error text-on-error hover:bg-error-container text-on-surface border border-outline-variant font-bold rounded-xl text-sm shadow-sm hover:shadow-md transition-shadow hover:-translate-y-1 transition-all flex items-center justify-center gap-2 uppercase tracking-widest disabled:opacity-70 disabled:hover:translate-y-0">
                {submittingAction !== null ? <LottieLoader size={24} /> : <RotateCcw size={18} />}
                Simpan Data BA Rapat & Kembalikan Ke Pemrakarsa
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
