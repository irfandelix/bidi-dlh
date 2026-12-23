'use client';

import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Loader2, FileCheck2, UserCheck, ClipboardCheck, Zap, Copy, Check, RefreshCw, Download, Upload, ExternalLink } from 'lucide-react';
import LottieLoader from '@/components/LottieLoader';
import { appAlert } from '@/components/AppDialogProvider';
import PerizinanUploadModal from '@/components/PerizinanUploadModal';
import PerizinanInfoCard from '@/components/PerizinanInfoCard';
import { parseJsonObject } from '@/lib/json-utils';

export default function PenerimaanPerbaikanPage({ params }: { params: Promise<{ id: string }> }) {
  const unwrappedParams = use(params);
  const router = useRouter();
  const [doc, setDoc] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isGeneratingNomor, setIsGeneratingNomor] = useState(false);
  const [downloadingRev, setDownloadingRev] = useState<string | null>(null);
  const [copiedNomor, setCopiedNomor] = useState(false);
  const [message, setMessage] = useState('');
  const [petugasGerai, setPetugasGerai] = useState<any[]>([]);

  // State for Arsip Upload
  const [fileTandaTerimaRevisi, setFileTandaTerimaRevisi] = useState<File | null>(null);
  const [fileSuratPerbaikan, setFileSuratPerbaikan] = useState<File | null>(null);
  const [fileBerkasRevisi, setFileBerkasRevisi] = useState<File | null>(null);
  const [isUploadingArsip, setIsUploadingArsip] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [nomorSuratPerbaikan, setNomorSuratPerbaikan] = useState('');
  const [tanggalSuratPerbaikan, setTanggalSuratPerbaikan] = useState('');
  
  // Track selected revision
  const [revisiKe, setRevisiKe] = useState<string>('1');

  useEffect(() => {
    Promise.all([
      fetch(`/api/perizinan/${unwrappedParams.id}`).then(res => res.json()),
      fetch('/api/tim-penilai?hierarki=13').then(res => res.json())
    ]).then(([docRes, petugasRes]) => {
      setDoc(docRes.data);
      if (petugasRes.data) {
        setPetugasGerai(petugasRes.data);
      }
      
      const initialRevisi = docRes.data?.revisi_ke || '1';
      setRevisiKe(String(initialRevisi));
      
      setLoading(false);
    });
  }, [unwrappedParams.id]);

  useEffect(() => {
    if (!doc) return;
    let arsip: any = {};
    try {
      if (doc?.arsip_fisik) {
        arsip = typeof doc.arsip_fisik === 'string' ? JSON.parse(doc.arsip_fisik) : doc.arsip_fisik;
      }
    } catch (e) {}
    
    setNomorSuratPerbaikan(arsip[`nomorSuratPerbaikan_${revisiKe}`] || '');
    setTanggalSuratPerbaikan(arsip[`tanggalSuratPerbaikan_${revisiKe}`] || '');
    
    // Clear selected files when revision changes
    setFileTandaTerimaRevisi(null);
    setFileSuratPerbaikan(null);
    setFileBerkasRevisi(null);
  }, [revisiKe, doc]);

  const currentNomorPhp = revisiKe === '1' ? doc?.nomor_php : doc?.[`nomor_php${parseInt(revisiKe, 10) - 1}`];
  const currentTanggalPhp = doc?.[`tanggal_php_${revisiKe}`] || (revisiKe === '1' ? doc?.tanggal_penyerahan_perbaikan : '');

  const handleSimpanTanggalDanGenerateNomor = async () => {
    const dateInput = document.querySelector('input[name="tanggal_penyerahan_perbaikan"]') as HTMLInputElement;
    const tgl = dateInput?.value;
    if (!tgl) {
      appAlert('Pilih Tanggal Penyerahan Berkas terlebih dahulu!');
      return;
    }

    setIsGeneratingNomor(true);
    setMessage(`Menyimpan tanggal & men-generate Nomor Tanda Terima Perbaikan (PHP ${revisiKe})...`);
    try {
      const payload: any = {
        nomor_php: 'AUTO',
        revisi_ke: revisiKe,
        [`tanggal_php_${revisiKe}`]: tgl,
      };
      const res = await fetch(`/api/perizinan/${unwrappedParams.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const resData = await res.json();
        const updatedDoc = resData.data || (await (await fetch(`/api/perizinan/${unwrappedParams.id}`)).json()).data;
        setDoc(updatedDoc);
        const generatedNo = revisiKe === '1' ? updatedDoc?.nomor_php : updatedDoc?.[`nomor_php${parseInt(revisiKe, 10) - 1}`];
        if (generatedNo) {
          try {
            await navigator.clipboard.writeText(generatedNo);
            setCopiedNomor(true);
            setTimeout(() => setCopiedNomor(false), 2000);
          } catch {}
        }
        setMessage(`Tanggal berhasil disimpan & Nomor PHP ${revisiKe} berhasil di-generate!`);
      } else {
        throw new Error('Gagal menyimpan tanggal & men-generate nomor PHP');
      }
    } catch (err: any) {
      appAlert(err.message);
    } finally {
      setIsGeneratingNomor(false);
      setTimeout(() => setMessage(''), 4000);
    }
  };

  const handleCopyNomor = async () => {
    if (!currentNomorPhp) return;
    try {
      await navigator.clipboard.writeText(currentNomorPhp);
      setCopiedNomor(true);
      setTimeout(() => setCopiedNomor(false), 2000);
    } catch {}
  };

  const handleDownloadTemplate = async (targetRev: string = revisiKe) => {
    setDownloadingRev(targetRev);
    try {
      const docUrl = `/api/generate?stage=penerimaan-perbaikan&type=template_tanda_terima_perbaikan&id=${unwrappedParams.id}&target_revisi=${targetRev}`;
      const fileRes = await fetch(docUrl);
      if (!fileRes.ok) throw new Error('Gagal men-generate berkas Tanda Terima Perbaikan');

      const blob = await fileRes.blob();
      const disposition = fileRes.headers.get('Content-Disposition');
      let filename = `Tanda_Terima_Perbaikan_PHP${targetRev}_${doc.nama_kegiatan?.replace(/\s+/g, '_') || unwrappedParams.id}.docx`;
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
    } catch (e: any) {
      console.error('Download error:', e);
      appAlert(e.message || 'Gagal mengunduh berkas');
    } finally {
      setDownloadingRev(null);
    }
  };

  const handleUploadArsip = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const arsipFisik = parseJsonObject(doc.arsip_fisik);
    
    const isFieldsChanged = nomorSuratPerbaikan !== (arsipFisik[`nomorSuratPerbaikan_${revisiKe}`] || '') || tanggalSuratPerbaikan !== (arsipFisik[`tanggalSuratPerbaikan_${revisiKe}`] || '');
    
    if (!fileTandaTerimaRevisi && !fileSuratPerbaikan && !fileBerkasRevisi && !isFieldsChanged) {
      appAlert('Pilih setidaknya satu file untuk di-upload atau ubah data surat.');
      return;
    }

    setIsUploadingArsip(true);
    setMessage('Menyimpan data dan mengunggah dokumen...');

    try {
      const getExt = (file: File) =>
        (file.name.split('.').pop() || 'pdf').replace(/[^a-zA-Z0-9]/g, '') || 'pdf';

      const uploadFile = async (file: File, fixedFileName?: string, replaceUrl?: string) => {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('folderName', doc.nama_kegiatan || doc.nama_pemrakarsa || 'Arsip Tanpa Nama');
        if (fixedFileName) fd.append('fixedFileName', fixedFileName);
        if (replaceUrl) fd.append('replaceUrl', replaceUrl);
        const uploadRes = await fetch('/api/perizinan/upload', { method: 'POST', body: fd });
        const uploadData = await uploadRes.json();
        if (!uploadRes.ok) throw new Error(uploadData.error || 'Upload gagal');
        return uploadData.url;
      };

      let urlTandaTerima = arsipFisik[`urlTandaTerimaRevisi_${revisiKe}`];
      let urlSuratPerbaikan = arsipFisik[`urlSuratPerbaikan_${revisiKe}`];
      let urlBerkasRevisi = arsipFisik.urlBerkasRevisi;
      let namaBerkasRevisi = arsipFisik.namaBerkasRevisi;
      let revisiKeBerkasRevisi = arsipFisik.revisiKeBerkasRevisi;
      let updatedAtBerkasRevisi = arsipFisik.updatedAtBerkasRevisi;

      if (fileTandaTerimaRevisi) {
        urlTandaTerima = await uploadFile(
          fileTandaTerimaRevisi,
          `Tanda_Terima_Revisi_${revisiKe}.${getExt(fileTandaTerimaRevisi)}`,
          typeof urlTandaTerima === 'string' ? urlTandaTerima : undefined
        );
      }
      if (fileSuratPerbaikan) {
        urlSuratPerbaikan = await uploadFile(
          fileSuratPerbaikan,
          `Surat_Permohonan_Perbaikan_${revisiKe}.${getExt(fileSuratPerbaikan)}`,
          typeof urlSuratPerbaikan === 'string' ? urlSuratPerbaikan : undefined
        );
      }
      if (fileBerkasRevisi) {
        urlBerkasRevisi = await uploadFile(
          fileBerkasRevisi,
          `Berkas_Hasil_Revisi.${getExt(fileBerkasRevisi)}`,
          typeof urlBerkasRevisi === 'string' ? urlBerkasRevisi : undefined
        );
        namaBerkasRevisi = fileBerkasRevisi.name;
        revisiKeBerkasRevisi = revisiKe;
        updatedAtBerkasRevisi = new Date().toISOString();
      }

      const updatedArsipFisik = { 
        ...arsipFisik, 
        [`urlTandaTerimaRevisi_${revisiKe}`]: urlTandaTerima,
        [`urlSuratPerbaikan_${revisiKe}`]: urlSuratPerbaikan,
        [`nomorSuratPerbaikan_${revisiKe}`]: nomorSuratPerbaikan,
        [`tanggalSuratPerbaikan_${revisiKe}`]: tanggalSuratPerbaikan,
        urlBerkasRevisi,
        namaBerkasRevisi,
        revisiKeBerkasRevisi,
        updatedAtBerkasRevisi,
      };

      const res = await fetch(`/api/perizinan/${unwrappedParams.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ arsip_fisik: updatedArsipFisik })
      });

      if (res.ok) {
        setIsUploadModalOpen(false);
        await appAlert('Dokumen dan data berhasil disimpan di Arsip Perizinan!');
        setFileTandaTerimaRevisi(null);
        setFileSuratPerbaikan(null);
        setFileBerkasRevisi(null);
        const newDoc = await (await fetch(`/api/perizinan/${unwrappedParams.id}`)).json();
        setDoc(newDoc.data);
      } else {
        throw new Error('Gagal menyimpan url ke database.');
      }
    } catch (err: any) {
      appAlert(err.message);
    } finally {
      setIsUploadingArsip(false);
      setMessage('');
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    
    const formData = new FormData(e.currentTarget);
    const status_tahapan = 'Penerimaan Perbaikan';
    const nomor_revisi = formData.get('nomor_revisi') as string;
    const tanggal_penyerahan = formData.get('tanggal_penyerahan_perbaikan') as string;

    const payload: any = {
      nomor_php: 'AUTO',
      revisi_ke: nomor_revisi,
      petugas_mpp_id: formData.get('petugas_mpp_id'),
      status_tahapan, 
    };

    if (['1', '2', '3', '4', '5'].includes(nomor_revisi as string)) {
      payload[`tanggal_php_${nomor_revisi}`] = tanggal_penyerahan;
    } else {
      payload.tanggal_php_1 = tanggal_penyerahan;
    }

    try {
      const res = await fetch(`/api/perizinan/${unwrappedParams.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Gagal menyimpan data penerimaan perbaikan.');
      }
      const resData = await res.json();
      setDoc(resData.data);
      setMessage(`Data & Nomor Penerimaan Perbaikan (PHP ${nomor_revisi}) berhasil disimpan! Tombol unduh tersedia di bagian Riwayat Penerimaan Perbaikan.`);
      setTimeout(() => setMessage(''), 5000);
    } catch (err: any) {
      await appAlert(err.message || 'Terjadi kesalahan saat menyimpan data.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LottieLoader size={150} text="MEMUAT DATA..." />;
  if (!doc) return <div className="text-center py-20 text-error font-bold bg-error-container text-on-error-container border border-outline-variant m-8 rounded-2xl shadow-sm hover:shadow-md transition-shadow">DATA TIDAK DITEMUKAN!</div>;

  return (
    <div className="max-w-5xl mx-auto py-8 space-y-8 pb-20">
      <Link href="/perizinan" className="inline-flex items-center gap-2 text-sm text-on-surface font-bold transition-all bg-surface border border-outline-variant px-4 py-2 rounded-xl shadow-sm hover:shadow-md transition-shadow hover:-translate-y-1 hover:shadow-sm hover:shadow-md transition-shadow uppercase tracking-wide">
        <ArrowLeft size={16} /> Kembali ke Dashboard
      </Link>

      {message && (
        <div className="p-4 bg-emerald-200 text-on-surface rounded-xl shadow-sm hover:shadow-md transition-shadow border border-outline-variant font-bold uppercase tracking-wide">
          {message}
        </div>
      )}

      {/* Header NeoBrutalism */}
      <div className="flex items-center gap-4 bg-surface p-6 rounded-3xl border border-outline-variant shadow-sm hover:shadow-md transition-shadow">
        <div className="w-14 h-14 rounded-xl bg-secondary text-on-secondary border border-outline-variant flex items-center justify-center shadow-sm hover:shadow-md transition-shadow">
          <FileCheck2 size={28} className="text-on-surface" />
        </div>
        <div>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-on-surface uppercase">
            {doc?.status_tahapan === 'Pengembalian Revisi' ? 'Input Terima Revisi' : 'Input Penerimaan Perbaikan'}
          </h2>
          <p className="text-sm font-bold text-on-surface-variant mt-1 uppercase">
            TAHUN {doc?.tahun || '2026'} | {doc?.status_tahapan === 'Pengembalian Revisi' ? 'TAHAP 9: TERIMA REVISI' : 'TAHAP 6: PHP'}
          </p>
        </div>
      </div>
      
      <div className="bg-surface border border-outline-variant rounded-3xl p-8 shadow-sm hover:shadow-md transition-shadow">
        <PerizinanInfoCard
          doc={doc}
          stageLabel={`No. Tanda Terima Perbaikan (PHP ${revisiKe})`}
          stageNumber={currentNomorPhp}
          stageBadgeClass="bg-emerald-300 text-on-surface border-outline-variant"
          onCopy={handleCopyNomor}
          copied={copiedNomor}
        />

        {/* Riwayat PHP */}
        {(() => {
          let arsip: any = {};
          try { arsip = doc?.arsip_fisik && typeof doc.arsip_fisik === 'string' ? JSON.parse(doc.arsip_fisik) : (doc?.arsip_fisik || {}); } catch(e) {}
          
          const revisiNames: Record<string, string> = { '1': 'PHP 1', '2': 'PHP 2', '3': 'PHP 3', '4': 'PHP 4' };
          const revisiHistory = Object.entries(revisiNames).filter(([key]) => {
            const officialPhp = key === '1' ? doc?.nomor_php : doc?.[`nomor_php${parseInt(key, 10) - 1}`];
            const hasData = officialPhp || arsip[`nomorSuratPerbaikan_${key}`] || arsip[`tanggalSuratPerbaikan_${key}`] || arsip[`urlSuratPerbaikan_${key}`] || arsip[`urlTandaTerimaRevisi_${key}`] || doc[`tanggal_php_${key}`];
            if (key === '1' && !hasData) {
              return arsip['nomorSuratPerbaikan'] || arsip['tanggalSuratPerbaikan'] || arsip['urlSuratPerbaikan'] || arsip['urlTandaTerimaRevisi'] || doc['tanggal_php_1'];
            }
            return hasData;
          });

          if (revisiHistory.length === 0) return null;

          return (
            <div className="mb-8 p-6 rounded-2xl border border-slate-200 bg-slate-50">
              <h3 className="text-sm font-bold text-slate-700 mb-4 uppercase flex items-center gap-2">
                Riwayat Penerimaan Perbaikan
              </h3>
              <div className="space-y-3">
                {revisiHistory.map(([key, label]) => {
                  const officialPhp = key === '1' ? doc?.nomor_php : doc?.[`nomor_php${parseInt(key, 10) - 1}`];
                  const nomor = arsip[`nomorSuratPerbaikan_${key}`] || (key === '1' ? arsip.nomorSuratPerbaikan : '');
                  const tanggal = arsip[`tanggalSuratPerbaikan_${key}`] || (key === '1' ? arsip.tanggalSuratPerbaikan : '');
                  const urlSurat = arsip[`urlSuratPerbaikan_${key}`] || (key === '1' ? arsip.urlSuratPerbaikan : '');
                  const urlTandaTerima = arsip[`urlTandaTerimaRevisi_${key}`] || (key === '1' ? arsip.urlTandaTerimaRevisi : '');
                  const tanggalPhp = doc[`tanggal_php_${key}`];
                  return (
                    <div key={key} className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-center">
                      <div>
                        <span className="inline-block bg-emerald-100 text-emerald-800 text-xs font-black px-3 py-1 rounded-full border border-emerald-200 mb-2">{label}</span>
                        {officialPhp && <p className="text-xs font-bold text-emerald-900 font-mono">{officialPhp}</p>}
                        {nomor && <p className="text-xs font-bold text-slate-700 uppercase">Surat: {nomor}</p>}
                        {tanggal && <p className="text-xs text-slate-500 mt-0.5">{new Date(tanggal).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })}</p>}
                        {tanggalPhp && <p className="text-xs text-slate-500 mt-0.5">Penyerahan: {new Date(tanggalPhp).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })}</p>}
                      </div>
                      <div className="flex flex-col gap-2">
                        <span className="text-xs font-bold text-slate-500 uppercase">Surat Permohonan</span>
                        {urlSurat
                          ? <a href={urlSurat} target="_blank" className="inline-block bg-emerald-100 text-emerald-700 text-xs font-bold px-3 py-1.5 rounded-lg border border-emerald-200 hover:bg-emerald-200 transition-colors w-fit">Lihat File</a>
                          : <span className="text-xs text-slate-400 italic">Belum diupload</span>
                        }
                      </div>
                      <div className="flex flex-col gap-2">
                        <span className="text-xs font-bold text-slate-500 uppercase">Tanda Terima (Scan)</span>
                        {urlTandaTerima
                          ? <a href={urlTandaTerima} target="_blank" className="inline-block bg-emerald-100 text-emerald-700 text-xs font-bold px-3 py-1.5 rounded-lg border border-emerald-200 hover:bg-emerald-200 transition-colors w-fit">Lihat File</a>
                          : <span className="text-xs text-slate-400 italic">Belum diupload</span>
                        }
                      </div>
                      <div className="flex flex-col gap-2">
                        <span className="text-xs font-bold text-slate-500 uppercase">Template (.docx)</span>
                        {officialPhp ? (
                          <button
                            type="button"
                            onClick={() => handleDownloadTemplate(key)}
                            disabled={downloadingRev === key}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 w-fit disabled:opacity-50"
                          >
                            <Download size={13} />
                            {downloadingRev === key ? 'Mengunduh...' : `Unduh ${label}`}
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400 italic">Nomor belum ada</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* Upload Arsip Tanda Terima Revisi (Isolated from main form) */}
        <div className="mb-8 p-6 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50">
          <h3 className="text-sm font-bold text-emerald-800 mb-4 uppercase flex items-center gap-2">
            <ClipboardCheck size={18} /> Upload Berkas Digital
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div className="space-y-2">
              <label className="block text-xs font-bold text-emerald-900 uppercase">Nomor Surat Permohonan Perbaikan</label>
              <input 
                type="text" 
                value={nomorSuratPerbaikan} 
                onChange={(e) => setNomorSuratPerbaikan(e.target.value)} 
                placeholder="-" 
                className="w-full text-sm px-4 py-2 rounded-xl border border-emerald-300 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 font-bold text-slate-700 bg-white" 
              />
            </div>
            <div className="space-y-2">
              <label className="block text-xs font-bold text-emerald-900 uppercase">Tanggal Surat Permohonan Perbaikan</label>
              <input 
                type="date" 
                value={tanggalSuratPerbaikan} 
                onChange={(e) => setTanggalSuratPerbaikan(e.target.value)} 
                className="w-full text-sm px-4 py-2 rounded-xl border border-emerald-300 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 font-bold text-slate-700 bg-white cursor-pointer" 
              />
            </div>
          </div>

          {(() => {
            const arsip = parseJsonObject(doc?.arsip_fisik);
            const urlSurat = arsip?.[`urlSuratPerbaikan_${revisiKe}`];
            const urlTanda = arsip?.[`urlTandaTerimaRevisi_${revisiKe}`];
            const urlBerkasRevisi = typeof arsip?.urlBerkasRevisi === 'string' ? arsip.urlBerkasRevisi : '';
            const revLabel = arsip?.revisiKeBerkasRevisi ? `Revisi ke-${arsip.revisiKeBerkasRevisi}` : 'Aktif';
            return (
              <div className="mb-4 p-4 rounded-xl bg-white border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  {urlSurat ? (
                    <a href={urlSurat} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 px-2.5 py-1 rounded-lg border border-emerald-200 hover:bg-emerald-100">
                      <ExternalLink size={12} /> Surat Perbaikan Tersimpan
                    </a>
                  ) : (
                    <span className="text-emerald-800/70">Surat Perbaikan belum diunggah</span>
                  )}
                  <span className="text-emerald-300">•</span>
                  {urlTanda ? (
                    <a href={urlTanda} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 px-2.5 py-1 rounded-lg border border-emerald-200 hover:bg-emerald-100">
                      <ExternalLink size={12} /> Tanda Terima Tersimpan
                    </a>
                  ) : (
                    <span className="text-emerald-800/70">Tanda Terima belum diunggah</span>
                  )}
                  <span className="text-emerald-300">•</span>
                  {urlBerkasRevisi ? (
                    <a
                      href={urlBerkasRevisi}
                      target="_blank"
                      rel="noreferrer"
                      title={typeof arsip?.namaBerkasRevisi === 'string' ? arsip.namaBerkasRevisi : 'Berkas Hasil Revisi'}
                      className="inline-flex items-center gap-1 bg-sky-50 text-sky-900 px-2.5 py-1 rounded-lg border border-sky-200 hover:bg-sky-100"
                    >
                      <ExternalLink size={12} /> Berkas Hasil Revisi ({revLabel})
                    </a>
                  ) : (
                    <span className="text-emerald-800/70">Berkas Hasil Revisi (WA) belum diunggah</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => { setFileSuratPerbaikan(null); setFileTandaTerimaRevisi(null); setFileBerkasRevisi(null); setIsUploadModalOpen(true); }}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs uppercase flex items-center gap-1.5 shadow-sm shrink-0 self-start sm:self-center"
                >
                  <Upload size={14} /> Upload Berkas
                </button>
              </div>
            );
          })()}

          <button 
            type="button" 
            onClick={() => handleUploadArsip()}
            disabled={isUploadingArsip}
            className="px-6 py-2 bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-xl shadow border border-emerald-600 transition-all text-xs uppercase disabled:opacity-50"
          >
            {isUploadingArsip ? 'Menyimpan...' : 'Simpan Info Surat ke Arsip'}
          </button>
        </div>

        <PerizinanUploadModal
          isOpen={isUploadModalOpen}
          title={`Upload Berkas Revisi Ke-${revisiKe}`}
          onClose={() => setIsUploadModalOpen(false)}
          onSubmit={handleUploadArsip}
          uploading={isUploadingArsip}
          accentClass="bg-emerald-600 hover:bg-emerald-700"
        >
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">Surat Permohonan Perbaikan (PDF)</label>
            <input type="file" accept=".pdf,.doc,.docx" onChange={(e) => setFileSuratPerbaikan(e.target.files?.[0] || null)} className="w-full text-xs file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border file:border-emerald-300 file:bg-emerald-50 file:text-emerald-900 file:font-bold hover:file:bg-emerald-100 cursor-pointer" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">Tanda Terima Perbaikan (Revisi) Ter-Tanda Tangan (PDF)</label>
            <input type="file" accept=".pdf,.doc,.docx" onChange={(e) => setFileTandaTerimaRevisi(e.target.files?.[0] || null)} className="w-full text-xs file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border file:border-emerald-300 file:bg-emerald-50 file:text-emerald-900 file:font-bold hover:file:bg-emerald-100 cursor-pointer" />
          </div>
          <div className="pt-2 border-t border-slate-200">
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
              Berkas Hasil Revisi Dokumen (Kiriman WA Pemrakarsa)
            </label>
            <input
              type="file"
              accept=".pdf,.doc,.docx,.zip,.rar"
              onChange={(e) => setFileBerkasRevisi(e.target.files?.[0] || null)}
              className="w-full text-xs file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border file:border-sky-300 file:bg-sky-50 file:text-sky-900 file:font-bold hover:file:bg-sky-100 cursor-pointer"
            />
            <p className="text-[11px] font-medium text-slate-500 mt-1.5 leading-snug">
              Unggahan baru pada perbaikan berikutnya otomatis menimpa berkas hasil revisi sebelumnya di Google Drive agar penyimpanan tetap hemat.
            </p>
          </div>
        </PerizinanUploadModal>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Langkah 1: Pilih Revisi & Tanggal -> Langkah 2: Simpan Tanggal & Generate Nomor */}
          <div className="p-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 shadow-sm space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-bold text-emerald-950 mb-2 uppercase">Penerimaan Revisi Ke-</label>
                <select 
                  name="nomor_revisi" 
                  value={revisiKe}
                  onChange={(e) => setRevisiKe(e.target.value)}
                  className="w-full bg-white border border-emerald-300 rounded-xl p-3 text-sm text-on-surface font-bold focus:bg-surface focus:shadow-sm transition-all outline-none cursor-pointer">
                  <option value="1">Revisi 1 (PHP1)</option>
                  <option value="2">Revisi 2 (PHP2)</option>
                  <option value="3">Revisi 3 (PHP3)</option>
                  <option value="4">Revisi 4 (PHP4)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-bold text-emerald-950 mb-2 uppercase">Tanggal Penyerahan Berkas <span className="text-error">*</span></label>
                <input type="date" name="tanggal_penyerahan_perbaikan" required key={revisiKe} defaultValue={currentTanggalPhp || new Date().toISOString().split('T')[0]}
                  className="w-full bg-white border border-emerald-300 text-on-surface font-bold text-sm rounded-xl p-3 focus:bg-surface focus:shadow-sm transition-all outline-none cursor-pointer" />
              </div>
            </div>

            <div className="pt-4 border-t border-emerald-200/80">
              <label className="block text-sm font-bold text-emerald-950 mb-2 uppercase">
                Nomor Tanda Terima Perbaikan (PHP {revisiKe})
              </label>
              {currentNomorPhp ? (
                <div className="space-y-2.5">
                  <div className="w-full bg-white border border-emerald-300 text-emerald-950 font-bold text-sm rounded-xl px-4 py-3 shadow-sm font-mono break-all">
                    {currentNomorPhp}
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
                    ✅ {currentTanggalPhp ? `Tanggal (${currentTanggalPhp}) & Nomor PHP ${revisiKe} sudah tersimpan.` : `Nomor PHP ${revisiKe} sudah tersimpan.`}
                  </p>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <button
                    type="button"
                    onClick={handleSimpanTanggalDanGenerateNomor}
                    disabled={isGeneratingNomor}
                    className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-sm transition-colors text-sm uppercase flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <Zap size={16} />
                    {isGeneratingNomor ? 'Menyimpan & Generate...' : `Simpan Tanggal & Generate Nomor PHP ${revisiKe}`}
                  </button>
                  <span className="text-xs font-bold text-emerald-800/90">
                    * Pilih tanggal penyerahan di atas, lalu klik untuk menyimpan tanggal & menerbitkan nomor PHP {revisiKe}.
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="md:col-span-2">
              <label className="block text-sm font-bold text-on-surface mb-2 uppercase">Petugas Penerima (MPP/Loket) <span className="text-error">*</span></label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <UserCheck className="w-5 h-5 text-on-surface" />
                </div>
                <select name="petugas_mpp_id" required defaultValue={doc.petugas_mpp_id || ''}
                  className="w-full bg-white border border-outline-variant text-on-surface text-sm rounded-xl pl-10 p-3 focus:bg-surface focus:shadow-sm hover:shadow-md transition-shadow transition-all outline-none appearance-none font-bold cursor-pointer">
                  <option value="" disabled>-- Pilih Petugas Gerai --</option>
                  {petugasGerai.map(petugas => (
                    <option key={petugas.id} value={petugas.id}>
                      {petugas.nama}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="pt-8 border-t border-outline-variant mt-8 flex flex-col sm:flex-row justify-between items-center gap-4">
            <Link
              href={`/perizinan/pemeriksaan-revisi/${doc.id}`}
              className="w-full sm:w-auto px-6 py-4 min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl border border-emerald-700 shadow-sm hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 uppercase tracking-wider text-sm"
            >
              Lanjut ke Tahap 7: Pemeriksaan Revisi <ArrowRight size={18} />
            </Link>
            <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto justify-end">
              <button type="submit" disabled={submitting} 
                className="w-full sm:w-auto px-10 py-4 bg-secondary text-on-secondary hover:bg-emerald-300 text-on-surface font-bold rounded-xl border border-outline-variant shadow-sm hover:shadow-md transition-shadow hover:-translate-y-1 hover:shadow-sm hover:shadow-md transition-shadow transition-all flex items-center justify-center gap-2 uppercase tracking-widest disabled:opacity-70 disabled:hover:translate-y-0 text-sm">
                {submitting ? <LottieLoader size={24} /> : <FileCheck2 size={18} />}
                Simpan Data Penerimaan
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
