'use client';

import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Loader2, BookCopy, Info, CheckCircle2, ClipboardCheck, Download, Upload, ExternalLink } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import LottieLoader from '@/components/LottieLoader';
import { appAlert } from '@/components/AppDialogProvider';
import PerizinanUploadModal from '@/components/PerizinanUploadModal';
import { parseJsonObject } from '@/lib/json-utils';

export default function JilidanPage({ params }: { params: Promise<{ id: string }> }) {
  const unwrappedParams = use(params);
  const router = useRouter();
  const [doc, setDoc] = useState<any>(null);
  const [petugasList, setPetugasList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [message, setMessage] = useState('');

  // State for Arsip Upload
  const [fileDokumenCetak, setFileDokumenCetak] = useState<File | null>(null);
  const [isUploadingArsip, setIsUploadingArsip] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      // Fetch doc via server API
      const docRes = await fetch(`/api/perizinan/${unwrappedParams.id}`);
      if (docRes.ok) {
        const { data: docData } = await docRes.json();
        setDoc(docData);
      }

      // Fetch petugas (urutan_hierarki 13) via server API
      const petugasRes = await fetch('/api/tim-penilai?hierarki=13');
      if (petugasRes.ok) {
        const { data: petugasData } = await petugasRes.json();
        if (petugasData) setPetugasList(petugasData);
      }

      setLoading(false);
    };
    fetchData();
  }, [unwrappedParams.id]);

  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true);
    try {
      const downloadUrl = `/api/generate?stage=jilidan&type=template_tanda_terima_jilidan&id=${unwrappedParams.id}`;
      const fileRes = await fetch(downloadUrl);
      if (!fileRes.ok) throw new Error('Gagal men-generate berkas Tanda Terima Jilidan');

      const blob = await fileRes.blob();
      const disposition = fileRes.headers.get('Content-Disposition');
      let filename = `Tanda_Terima_Jilidan_${unwrappedParams.id}.docx`;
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
    if (!fileDokumenCetak) {
      await appAlert('Pilih Dokumen Cetak Jilidan untuk di-upload.');
      return;
    }

    setIsUploadingArsip(true);
    setMessage('Mengunggah dokumen cetak jilidan...');

    try {
      const fd = new FormData();
      fd.append('file', fileDokumenCetak);
      fd.append('folderName', doc.nama_kegiatan || doc.nama_pemrakarsa || 'Arsip Tanpa Nama');
      const uploadRes = await fetch('/api/perizinan/upload', { method: 'POST', body: fd });
      const uploadData = await uploadRes.json();
      
      if (!uploadRes.ok) throw new Error(uploadData.error || 'Upload gagal');

      const updatedArsipFisik = { ...parseJsonObject(doc.arsip_fisik), urlDokumenCetak: uploadData.url };

      const res = await fetch(`/api/perizinan/${unwrappedParams.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ arsip_fisik: updatedArsipFisik })
      });

      if (res.ok) {
        setIsUploadModalOpen(false);
        setFileDokumenCetak(null);
        await appAlert('Dokumen berhasil di-upload dan tersimpan di Arsip Perizinan!');
        const refreshRes = await fetch(`/api/perizinan/${unwrappedParams.id}`);
        if (refreshRes.ok) {
          const { data: newDoc } = await refreshRes.json();
          setDoc(newDoc);
        }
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

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    
    const formData = new FormData(e.currentTarget);
    const tglJilidan = formData.get('tanggal_penerimaan_jilidan');
    const petugasMpp = formData.get('petugas_mpp');
    const pengirimJilidan = formData.get('pengirim_jilidan');
    
    let status_tahapan = 'Menunggu Jilidan';
    if (tglJilidan && petugasMpp) {
      status_tahapan = 'Penerimaan Jilidan';
    }

    const payload = {
      tanggal_penerimaan_jilidan: tglJilidan,
      petugas_mpp: petugasMpp,
      pengirim_jilidan: pengirimJilidan,
      status_tahapan,
    };

    try {
      const res = await fetch(`/api/perizinan/${unwrappedParams.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Gagal menyimpan data penerimaan jilidan.');
      }
      const resData = await res.json();
      setDoc(resData.data);
      setMessage('Data Penerimaan Jilidan berhasil disimpan! Silakan klik tombol Unduh Berkas Tanda Terima Jilidan.');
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
    <div className="max-w-4xl mx-auto py-8 space-y-8 pb-20">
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
        <div className="w-14 h-14 rounded-xl bg-orange-400 border border-outline-variant flex items-center justify-center shadow-sm hover:shadow-md transition-shadow">
          <BookCopy size={28} className="text-on-surface" />
        </div>
        <div>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-on-surface uppercase">Penerimaan Jilidan Final</h2>
          <p className="text-sm font-bold text-on-surface-variant mt-1 uppercase">Konfirmasi penerimaan dokumen fisik jilidan #{String(doc.no_urut || doc.id).padStart(3, '0')}</p>
        </div>
      </div>
      
      <div className="bg-surface border border-outline-variant rounded-3xl p-8 shadow-sm hover:shadow-md transition-shadow">
        
        {/* Info Box NeoBrutalism */}
        <div className="bg-surface-container-low border border-outline-variant rounded-2xl p-6 mb-8 flex items-start gap-4 shadow-sm hover:shadow-md transition-shadow">
          <Info className="text-on-surface mt-1" size={24} />
          <div>
            <h4 className="font-bold text-on-surface uppercase text-sm md:text-base leading-tight">{doc.nama_kegiatan}</h4>
            <p className="text-xs text-on-surface-variant font-bold mt-2 uppercase">{doc.nama_pemrakarsa} • {doc.jenis_dokumen}</p>
            <p className="text-xs font-bold bg-amber-300 text-on-surface px-2 py-1 rounded border border-outline-variant inline-block mt-2 shadow-sm hover:shadow-md transition-shadow uppercase font-mono">No. Registrasi: {doc.nomor_checklist || 'Belum ada'}</p>
          </div>
        </div>

        {/* Ringkasan & Tombol Modal Upload Arsip Dokumen Cetak */}
        {(() => {
          const url = parseJsonObject(doc?.arsip_fisik)?.urlDokumenCetak;
          return (
            <div className="mb-8 p-5 rounded-2xl border border-orange-200 bg-orange-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-orange-900 uppercase flex items-center gap-2">
                  <ClipboardCheck size={18} /> Berkas Digital Jilidan Final
                </h3>
                <p className="text-xs font-semibold text-orange-800/80">
                  {url ? 'Dokumen Cetak (Jilidan Final) sudah terunggah di Arsip Perizinan.' : 'Belum ada Dokumen Cetak (Jilidan Final) yang diunggah.'}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {url && (
                  <a href={url} target="_blank" rel="noreferrer" className="px-3.5 py-2 bg-white hover:bg-orange-100 text-orange-900 text-xs font-bold rounded-xl border border-orange-300 flex items-center gap-1.5 uppercase">
                    <ExternalLink size={14} /> Lihat Arsip
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => { setFileDokumenCetak(null); setIsUploadModalOpen(true); }}
                  className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl text-xs uppercase flex items-center gap-1.5 shadow-sm"
                >
                  <Upload size={14} /> {url ? 'Ganti Berkas' : 'Upload Berkas'}
                </button>
              </div>
            </div>
          );
        })()}

        <PerizinanUploadModal
          isOpen={isUploadModalOpen}
          title="Upload Berkas Digital Jilidan Final"
          onClose={() => setIsUploadModalOpen(false)}
          onSubmit={handleUploadArsip}
          uploading={isUploadingArsip}
          accentClass="bg-orange-600 hover:bg-orange-700"
        >
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-2">Dokumen Cetak (Jilidan Final) / Dokumen Lingkungan (PDF)</label>
            <input type="file" accept=".pdf" onChange={(e) => setFileDokumenCetak(e.target.files?.[0] || null)} className="w-full text-xs file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border file:border-orange-300 file:bg-orange-50 file:text-orange-900 file:font-bold hover:file:bg-orange-100 cursor-pointer" />
          </div>
        </PerizinanUploadModal>

        <form onSubmit={handleSubmit}>
          <div className="space-y-4 p-6 border border-outline-variant bg-secondary-container text-on-secondary-container rounded-2xl shadow-sm hover:shadow-md transition-shadow mb-8">
            <h3 className="font-bold text-on-surface flex items-center gap-2 text-lg uppercase tracking-wide">
              <span className="bg-primary text-on-primary text-on-primary w-8 h-8 rounded-lg flex items-center justify-center text-sm shadow-sm">1</span> Jilidan Final
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <label className="block text-xs font-bold text-on-surface mb-2 uppercase tracking-wider">Tanggal Penerimaan Jilidan</label>
                <input type="date" name="tanggal_penerimaan_jilidan" defaultValue={doc.tanggal_penerimaan_jilidan || new Date().toISOString().split('T')[0]}
                  className="w-full bg-surface border border-outline-variant text-on-surface text-sm font-bold rounded-xl p-3 focus:shadow-sm hover:shadow-md transition-shadow transition-all outline-none" />
                <p className="text-[10px] text-on-surface-variant mt-2 font-bold uppercase">* Kosongkan jika belum menyerahkan jilidan buku final.</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-on-surface mb-2 uppercase tracking-wider">Siapa Menerima</label>
                <select name="petugas_mpp" defaultValue={doc.petugas_mpp || ''} className="w-full bg-surface border border-outline-variant text-on-surface text-sm font-bold rounded-xl p-3 focus:shadow-sm hover:shadow-md transition-shadow transition-all outline-none appearance-none cursor-pointer">
                  <option value="">-- Pilih Petugas MPP --</option>
                  {petugasList.map(p => (
                    <option key={p.id} value={p.nama}>{p.nama}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-on-surface mb-2 uppercase tracking-wider">Siapa Mengirimkan</label>
                <input type="text" name="pengirim_jilidan" defaultValue={doc.pengirim_jilidan || ''} placeholder="Ketik nama pengirim..."
                  className="w-full bg-surface border border-outline-variant text-on-surface text-sm font-bold rounded-xl p-3 focus:shadow-sm hover:shadow-md transition-shadow transition-all outline-none" />
              </div>
            </div>
          </div>
          <div className="pt-8 border-t border-outline-variant flex flex-col sm:flex-row justify-between items-center gap-4 mt-8">
            <Link
              href={`/perizinan/arsip/${doc.id}`}
              className="w-full sm:w-auto px-6 py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl border border-indigo-700 shadow-sm hover:-translate-y-1 transition-all flex items-center justify-center gap-2 uppercase tracking-wider text-sm"
            >
              Lanjut ke Tahap 12: Arsip Perizinan <ArrowRight size={18} />
            </Link>
            <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto justify-end">
              {doc.tanggal_penerimaan_jilidan && (
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  disabled={downloadingTemplate}
                  className="w-full sm:w-auto px-8 py-4 bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-xl border border-emerald-700 text-sm shadow-sm hover:-translate-y-1 transition-all flex items-center justify-center gap-2 uppercase tracking-widest disabled:opacity-70"
                >
                  {downloadingTemplate ? <LottieLoader size={24} /> : <Download size={18} />}
                  Unduh Berkas Tanda Terima Jilidan (.docx)
                </button>
              )}
              <button type="submit" disabled={submitting} className="w-full sm:w-auto px-10 py-4 bg-orange-400 hover:bg-orange-300 text-on-surface border border-outline-variant font-bold rounded-xl text-sm shadow-sm hover:shadow-md transition-shadow hover:-translate-y-1 hover:shadow-sm hover:shadow-md transition-shadow transition-all flex items-center justify-center gap-2 uppercase tracking-widest disabled:opacity-70 disabled:hover:translate-y-0">
                {submitting ? <LottieLoader size={24} /> : <CheckCircle2 size={18} />}
                Simpan Penerimaan Jilidan
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
