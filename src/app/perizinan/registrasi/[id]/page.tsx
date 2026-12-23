'use client';

import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Printer, FilePlus, ClipboardCheck, Zap, Copy, Check, RefreshCw, Download, Upload, ExternalLink } from 'lucide-react';
import LottieLoader from '@/components/LottieLoader';
import { appAlert } from '@/components/AppDialogProvider';
import PerizinanUploadModal from '@/components/PerizinanUploadModal';
import { parseJsonObject } from '@/lib/json-utils';

export default function DetailRegistrasiPage({ params }: { params: Promise<{ id: string }> }) {
  const unwrappedParams = use(params);
  const router = useRouter();
  const [doc, setDoc] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState<string | null>(null);
  
  // State for Arsip Upload
  const [fileSuratPermohonan, setFileSuratPermohonan] = useState<File | null>(null);
  const [fileRegister, setFileRegister] = useState<File | null>(null);
  const [isUploadingArsip, setIsUploadingArsip] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isGeneratingNomor, setIsGeneratingNomor] = useState(false);
  const [copiedNomor, setCopiedNomor] = useState(false);
  const [message, setMessage] = useState('');
  
  // State for Tanggal & Nomor
  const [inputTanggalMasuk, setInputTanggalMasuk] = useState('');
  const [inputNomorSurat, setInputNomorSurat] = useState('');
  const [inputNomorReg, setInputNomorReg] = useState('');

  useEffect(() => {
    fetch(`/api/perizinan/${unwrappedParams.id}`)
      .then(res => res.json())
      .then(res => {
        setDoc(res.data);
        setInputTanggalMasuk(res.data.tanggal_masuk_dokumen || new Date().toISOString().split('T')[0]);
        setInputNomorSurat(res.data.nomor_surat_permohonan || '');
        setInputNomorReg(res.data.nomor_checklist || '');
        setLoading(false);
      });
  }, [unwrappedParams.id]);

  const handleSimpanTanggalDanGenerateNomorReg = async () => {
    if (!inputTanggalMasuk) {
      appAlert('Pilih Tanggal Masuk Dokumen terlebih dahulu!');
      return;
    }

    setIsGeneratingNomor(true);
    setMessage('Menyimpan tanggal & men-generate Nomor Registrasi / Checklist...');
    try {
      const res = await fetch(`/api/perizinan/${unwrappedParams.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tanggal_masuk_dokumen: inputTanggalMasuk,
          nomor_checklist: 'AUTO'
        })
      });
      if (res.ok) {
        const resData = await res.json();
        const updatedDoc = resData.data || (await (await fetch(`/api/perizinan/${unwrappedParams.id}`)).json()).data;
        setDoc(updatedDoc);
        const generated = updatedDoc?.nomor_checklist || '';
        setInputNomorReg(generated);
        if (generated) {
          try {
            await navigator.clipboard.writeText(generated);
            setCopiedNomor(true);
            setTimeout(() => setCopiedNomor(false), 2000);
          } catch {}
        }
        setMessage('Tanggal berhasil disimpan & Nomor Registrasi berhasil di-generate! Silakan unduh berkas registrasi di bawah.');
      } else {
        throw new Error('Gagal menyimpan tanggal & men-generate nomor registrasi');
      }
    } catch (err: any) {
      appAlert(err.message);
    } finally {
      setIsGeneratingNomor(false);
      setTimeout(() => setMessage(''), 4000);
    }
  };

  const handleCopyNomorReg = async () => {
    const val = doc?.nomor_checklist || inputNomorReg;
    if (!val) return;
    try {
      await navigator.clipboard.writeText(val);
      setCopiedNomor(true);
      setTimeout(() => setCopiedNomor(false), 2000);
    } catch {}
  };

  const handleDownload = async (type: string) => {
    if (!doc?.id) return;
    setDownloading(type);
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: doc.id, type, stage: 'registrasi' })
      });
      if (!res.ok) throw new Error('Gagal generate dokumen');
      
      const blob = await res.blob();
      const disposition = res.headers.get('Content-Disposition');
      let filename = `${type}_${doc.id}.docx`;
      if (disposition && disposition.indexOf('filename=') !== -1) {
        const filenameRegex = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/;
        const matches = filenameRegex.exec(disposition);
        if (matches != null && matches[1]) {
          filename = matches[1].replace(/['"]/g, '');
        }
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
      console.error(e);
      appAlert('Error: ' + e.message);
    } finally {
      setDownloading(null);
    }
  };

  const handleUploadArsip = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const isDataChanged =
      inputTanggalMasuk !== (doc.tanggal_masuk_dokumen || '') ||
      inputNomorSurat !== (doc.nomor_surat_permohonan || '') ||
      inputNomorReg !== (doc.nomor_checklist || '');
    if (!fileSuratPermohonan && !fileRegister && !isDataChanged) {
      appAlert('Tidak ada file yang dipilih atau data yang diubah.');
      return;
    }

    setIsUploadingArsip(true);
    setMessage('Menyimpan data dan mengunggah dokumen...');

    try {
      let urlSuratPermohonan = '';
      let urlRegistrasi = '';

      const uploadFile = async (file: File) => {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('folderName', doc.nama_kegiatan || doc.nama_pemrakarsa || 'Arsip Tanpa Nama');
        const uploadRes = await fetch('/api/perizinan/upload', { method: 'POST', body: fd });
        const uploadData = await uploadRes.json();
        if (!uploadRes.ok) throw new Error(uploadData.error || 'Upload gagal');
        return uploadData.url;
      };

      if (fileSuratPermohonan) urlSuratPermohonan = await uploadFile(fileSuratPermohonan);
      if (fileRegister) urlRegistrasi = await uploadFile(fileRegister);

      const updatedArsipFisik: Record<string, any> = { ...parseJsonObject(doc.arsip_fisik) };
      if (urlSuratPermohonan) updatedArsipFisik.urlSuratPermohonan = urlSuratPermohonan;
      if (urlRegistrasi) updatedArsipFisik.urlRegistrasi = urlRegistrasi;

      const payload: any = { 
        arsip_fisik: updatedArsipFisik,
        tanggal_masuk_dokumen: inputTanggalMasuk,
        nomor_surat_permohonan: inputNomorSurat,
        nomor_checklist: inputNomorReg || 'AUTO'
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
        setInputNomorReg(updatedDoc?.nomor_checklist || '');
        setFileSuratPermohonan(null);
        setFileRegister(null);
        setIsUploadModalOpen(false);
        setMessage('Dokumen dan Nomor Registrasi berhasil disimpan!');
      } else {
        throw new Error('Gagal menyimpan data ke database.');
      }
    } catch (err: any) {
      appAlert(err.message);
    } finally {
      setIsUploadingArsip(false);
      setTimeout(() => setMessage(''), 4000);
    }
  };

  if (loading) return <LottieLoader size={150} text="MEMUAT DATA..." />;
  if (!doc) return <div className="text-center py-20 text-error font-bold bg-error-container text-on-error-container border border-outline-variant m-8 rounded-2xl shadow-sm hover:shadow-md transition-shadow">DATA TIDAK DITEMUKAN!</div>;

  const isAmdalnet = doc.sumber_data === 'AMDALNET';
  const isDataChanged =
    inputTanggalMasuk !== (doc.tanggal_masuk_dokumen || '') ||
    inputNomorSurat !== (doc.nomor_surat_permohonan || '') ||
    inputNomorReg !== (doc.nomor_checklist || '');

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

      {/* Header */}
      <div className="flex items-center gap-4 bg-surface p-6 rounded-3xl border border-outline-variant shadow-sm hover:shadow-md transition-shadow">
        <div className="w-14 h-14 rounded-xl bg-slate-200 border border-outline-variant flex items-center justify-center shadow-sm hover:shadow-md transition-shadow">
          <FilePlus size={28} className="text-on-surface" />
        </div>
        <div>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-on-surface uppercase">Detail Registrasi</h2>
          <p className="text-sm font-bold text-on-surface-variant mt-1 uppercase">TAHUN {doc.tahun || '2026'} | TAHAP 1: REGISTRASI</p>
        </div>
      </div>
      
      <div className="bg-surface border border-outline-variant rounded-3xl p-8 shadow-sm hover:shadow-md transition-shadow">
        {/* Info Box */}
        <div className="bg-surface-container-low border border-outline-variant rounded-2xl p-6 mb-8 grid grid-cols-1 md:grid-cols-2 gap-y-6 gap-x-4 shadow-sm hover:shadow-md transition-shadow">
          <div>
            <span className="font-bold text-on-surface-variant text-xs uppercase tracking-wider">Nama Kegiatan</span>
            <p className="font-bold text-on-surface mt-1 text-sm md:text-base">{doc.nama_kegiatan}</p>
          </div>
          <div>
            <div className="font-bold text-on-surface-variant text-xs uppercase tracking-wider">No Checklist Registrasi</div>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <p className="font-bold bg-slate-200 text-on-surface px-3 py-1 rounded border border-outline-variant inline-block text-sm font-mono shadow-sm">
                {doc.nomor_checklist || 'Belum di-generate'}
              </p>
              {doc.nomor_checklist && (
                <button
                  type="button"
                  onClick={handleCopyNomorReg}
                  className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold rounded text-xs uppercase flex items-center gap-1 shadow-sm"
                  title="Salin Nomor Registrasi"
                >
                  {copiedNomor ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                  {copiedNomor ? 'Tersalin' : 'Salin'}
                </button>
              )}
            </div>
          </div>

          <div className="md:col-span-2 border-t border-outline-variant pt-4"></div>

          <div>
            <span className="font-bold text-on-surface-variant text-xs uppercase tracking-wider">Pemrakarsa</span>
            <p className="font-bold text-on-surface mt-1 uppercase text-sm">{doc.nama_pemrakarsa || '-'}</p>
          </div>
          <div>
            <span className="font-bold text-on-surface-variant text-xs uppercase tracking-wider">Telepon Pemrakarsa</span>
            <p className="font-bold text-on-surface mt-1 uppercase text-sm">{doc.telepon_pemrakarsa || '-'}</p>
          </div>

          <div>
            <span className="font-bold text-on-surface-variant text-xs uppercase tracking-wider">Jenis Dokumen</span>
            <p className="font-bold text-on-surface mt-1 uppercase text-sm">{doc.jenis_dokumen || '-'}</p>
          </div>
          <div>
            <span className="font-bold text-on-surface-variant text-xs uppercase tracking-wider">Jenis Kegiatan</span>
            <p className="font-bold text-on-surface mt-1 uppercase text-sm">{doc.jenis_kegiatan || '-'}</p>
          </div>

          <div className="md:col-span-2">
            <span className="font-bold text-on-surface-variant text-xs uppercase tracking-wider">Lokasi Kegiatan</span>
            <p className="font-bold text-on-surface mt-1 uppercase text-sm">{doc.lokasi_kegiatan || '-'}</p>
          </div>

          <div>
            <span className="font-bold text-on-surface-variant text-xs uppercase tracking-wider">Besaran / Luasan</span>
            <p className="font-bold text-on-surface mt-1 uppercase text-sm">{doc.besaran_luasan || '-'} {doc.satuan_luasan || ''}</p>
          </div>
          <div>
            <span className="font-bold text-on-surface-variant text-xs uppercase tracking-wider">Sumber Data</span>
            <p className="font-bold text-on-surface mt-1 uppercase text-sm">{doc.sumber_data || '-'}</p>
          </div>

          <div className="md:col-span-2 border-t border-outline-variant pt-4"></div>

          <div>
            <span className="font-bold text-on-surface-variant text-xs uppercase tracking-wider">Surat Permohonan</span>
            <p className="font-bold text-on-surface mt-1 uppercase text-sm">{doc.nomor_surat_permohonan || '-'}</p>
            <p className="text-xs text-on-surface-variant uppercase mt-0.5">{doc.tanggal_surat_permohonan || ''}</p>
          </div>
          <div>
            <span className="font-bold text-on-surface-variant text-xs uppercase tracking-wider">Perihal Permohonan</span>
            <p className="font-bold text-on-surface mt-1 uppercase text-sm">{doc.perihal_surat_permohonan || '-'}</p>
          </div>

          <div>
            <span className="font-bold text-on-surface-variant text-xs uppercase tracking-wider">Konsultan</span>
            <p className="font-bold text-on-surface mt-1 uppercase text-sm">{doc.nama_konsultan || '-'}</p>
            <p className="text-xs text-on-surface-variant uppercase mt-0.5">{doc.telepon_konsultan || 'Tidak ada no telepon'}</p>
          </div>
          <div>
            <span className="font-bold text-on-surface-variant text-xs uppercase tracking-wider">Pengirim Berkas</span>
            <p className="font-bold text-on-surface mt-1 uppercase text-sm">{doc.nama_pengirim || '-'} ({doc.pengirim_sebagai || '-'})</p>
          </div>

          <div className="md:col-span-2 border-t border-outline-variant pt-4"></div>

          <div>
            <span className="font-bold text-on-surface-variant text-xs uppercase tracking-wider">Tanggal Masuk Dokumen</span>
            <p className="font-bold text-on-surface mt-1 uppercase text-sm">{doc.tanggal_masuk_dokumen || '-'}</p>
          </div>
          <div>
            <span className="font-bold text-on-surface-variant text-xs uppercase tracking-wider">Keterangan / Catatan</span>
            <p className="font-bold text-on-surface mt-1 uppercase text-sm">{doc.keterangan || '-'}</p>
          </div>
        </div>

        {/* Upload Arsip & Pengaturan Tanggal + Nomor */}
        <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50 space-y-6">
          <div>
            <h3 className="text-sm font-bold text-slate-800 mb-1 uppercase flex items-center gap-2">
              <ClipboardCheck size={18} /> Pengaturan Nomor & Unduh / Upload Berkas Registrasi
            </h3>
            <p className="text-xs font-bold text-slate-500 uppercase">Pilih tanggal masuk terlebih dahulu untuk men-generate nomor registrasi, lalu unduh template berkasnya.</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 rounded-xl border border-slate-200 bg-white">
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-900 uppercase">Tanggal Masuk Dokumen</label>
              <input 
                type="date" 
                value={inputTanggalMasuk} 
                onChange={(e) => setInputTanggalMasuk(e.target.value)} 
                className="w-full text-sm px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-slate-500 font-bold text-slate-700 cursor-pointer" 
              />
            </div>

            <div className="space-y-2.5">
              <label className="block text-xs font-bold text-slate-900 uppercase">Nomor Registrasi / Checklist</label>
              <input 
                type="text" 
                value={inputNomorReg} 
                onChange={(e) => setInputNomorReg(e.target.value)} 
                placeholder="Klik Simpan Tanggal & Generate..." 
                className="w-full text-sm px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-slate-500 font-bold font-mono text-slate-700" 
              />
              <div className="flex flex-wrap items-center gap-2">
                {doc.nomor_checklist && (
                  <button
                    type="button"
                    onClick={handleCopyNomorReg}
                    className="flex-1 sm:flex-none px-4 py-2.5 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold rounded-xl text-xs uppercase flex items-center justify-center gap-1.5 shadow-sm"
                    title="Salin Nomor"
                  >
                    {copiedNomor ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                    <span>{copiedNomor ? 'Tersalin' : 'Salin'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSimpanTanggalDanGenerateNomorReg}
                  disabled={isGeneratingNomor}
                  className="flex-1 sm:flex-none px-4 py-2.5 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl text-xs uppercase flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50 shadow-sm"
                  title="Simpan Tanggal & Generate Nomor Registrasi Otomatis"
                >
                  {doc.nomor_checklist ? <RefreshCw size={14} className={isGeneratingNomor ? 'animate-spin' : ''} /> : <Zap size={14} />}
                  <span>{isGeneratingNomor ? 'Proses...' : doc.nomor_checklist ? 'Update Tanggal' : 'Simpan Tanggal & Generate'}</span>
                </button>
              </div>
              {doc.nomor_checklist && (
                <>
                  <p className="text-xs text-emerald-700 font-bold">
                    ✅ {doc.tanggal_masuk_dokumen ? `Tanggal (${doc.tanggal_masuk_dokumen}) & Nomor sudah tersimpan.` : 'Nomor sudah tersimpan.'}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {isAmdalnet ? (
                      <button 
                        type="button"
                        onClick={() => handleDownload('Lembar_Registrasi_Amdalnet')}
                        disabled={downloading === 'Lembar_Registrasi_Amdalnet'}
                        className="w-full sm:w-auto px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-sm transition-all flex items-center justify-center gap-1.5 uppercase disabled:opacity-70"
                      >
                        {downloading === 'Lembar_Registrasi_Amdalnet' ? <LottieLoader size={16} /> : <Download size={14} />}
                        Unduh Lembar Registrasi Amdalnet (.docx)
                      </button>
                    ) : (
                      <>
                        <button 
                          type="button"
                          onClick={() => handleDownload('template_tanda_terima_registrasi')}
                          disabled={downloading === 'template_tanda_terima_registrasi'}
                          className="w-full sm:w-auto px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-900 border border-amber-500 font-bold rounded-xl text-xs shadow-sm transition-all flex items-center justify-center gap-1.5 uppercase disabled:opacity-70"
                        >
                          {downloading === 'template_tanda_terima_registrasi' ? <LottieLoader size={16} /> : <Download size={14} />}
                          Unduh Berkas Tanda Terima (.docx)
                        </button>
                        <button 
                          type="button"
                          onClick={() => handleDownload('template_checklist')}
                          disabled={downloading === 'template_checklist'}
                          className="w-full sm:w-auto px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-sm transition-all flex items-center justify-center gap-1.5 uppercase disabled:opacity-70"
                        >
                          {downloading === 'template_checklist' ? <LottieLoader size={16} /> : <Download size={14} />}
                          Unduh Berkas Checklist (.docx)
                        </button>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-900 uppercase">Nomor Surat Permohonan (Dari Pemrakarsa)</label>
            <input 
              type="text" 
              value={inputNomorSurat} 
              onChange={(e) => setInputNomorSurat(e.target.value)} 
              placeholder="/" 
              className="w-full md:w-1/2 text-sm px-4 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-slate-500 focus:ring-1 focus:ring-slate-500 font-bold text-slate-700 bg-white" 
            />
          </div>

          {(() => {
            const arsip = parseJsonObject(doc?.arsip_fisik);
            return (
              <div className="p-4 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2 text-xs font-bold">
                  {arsip?.urlSuratPermohonan ? (
                    <a href={arsip.urlSuratPermohonan} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 bg-slate-100 text-slate-800 px-2.5 py-1 rounded-lg border border-slate-300 hover:bg-slate-200">
                      <ExternalLink size={12} /> Surat Permohonan Tersimpan
                    </a>
                  ) : (
                    <span className="text-slate-600">Surat Permohonan belum diunggah</span>
                  )}
                  <span className="text-slate-300">•</span>
                  {arsip?.urlRegistrasi ? (
                    <a href={arsip.urlRegistrasi} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 bg-slate-100 text-slate-800 px-2.5 py-1 rounded-lg border border-slate-300 hover:bg-slate-200">
                      <ExternalLink size={12} /> Tanda Terima Tersimpan
                    </a>
                  ) : (
                    <span className="text-slate-600">Tanda Terima belum diunggah</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => { setFileSuratPermohonan(null); setFileRegister(null); setIsUploadModalOpen(true); }}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl text-xs uppercase flex items-center gap-1.5 shadow-sm shrink-0 self-start sm:self-center"
                >
                  <Upload size={14} /> Upload Berkas PDF
                </button>
              </div>
            );
          })()}
          
          <button 
            type="button" 
            onClick={() => handleUploadArsip()}
            disabled={isUploadingArsip || !isDataChanged}
            className="px-6 py-2 bg-slate-700 hover:bg-slate-800 text-white font-bold rounded-xl shadow border border-slate-800 transition-all text-xs uppercase disabled:opacity-50"
          >
            {isUploadingArsip ? 'Menyimpan...' : 'Simpan Perubahan Nomor & Tanggal'}
          </button>
        </div>

        <PerizinanUploadModal
          isOpen={isUploadModalOpen}
          title="Upload Berkas Registrasi (PDF)"
          onClose={() => setIsUploadModalOpen(false)}
          onSubmit={handleUploadArsip}
          uploading={isUploadingArsip}
          accentClass="bg-slate-800 hover:bg-slate-900"
        >
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">Surat Permohonan (Scan PDF)</label>
            <input type="file" accept=".pdf,.doc,.docx" onChange={(e) => setFileSuratPermohonan(e.target.files?.[0] || null)} className="w-full text-xs file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border file:border-slate-300 file:bg-slate-100 file:text-slate-900 file:font-bold hover:file:bg-slate-200 cursor-pointer" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">Lembar Tanda Terima / Registrasi (Scan PDF)</label>
            <input type="file" accept=".pdf,.doc,.docx" onChange={(e) => setFileRegister(e.target.files?.[0] || null)} className="w-full text-xs file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border file:border-slate-300 file:bg-slate-100 file:text-slate-900 file:font-bold hover:file:bg-slate-200 cursor-pointer" />
          </div>
        </PerizinanUploadModal>

        {/* Navigasi Tahapan */}
        <div className="pt-8 mt-8 border-t border-outline-variant flex flex-col sm:flex-row justify-between items-center gap-4">
          <Link
            href="/perizinan"
            className="w-full sm:w-auto px-6 py-3.5 bg-surface hover:bg-slate-100 text-on-surface border border-outline-variant font-bold rounded-xl text-sm shadow-sm transition-all flex items-center justify-center gap-2 uppercase tracking-wider"
          >
            <ArrowLeft size={16} /> Kembali ke Dashboard
          </Link>
          <Link
            href={`/perizinan/uji-administrasi/${doc.id}`}
            className="w-full sm:w-auto px-8 py-3.5 min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-700 font-bold rounded-xl text-sm shadow-sm hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 uppercase tracking-wider"
          >
            Lanjut ke Tahap 2: Uji Administrasi <ArrowRight size={16} />
          </Link>
        </div>

      </div>
    </div>
  );
}
