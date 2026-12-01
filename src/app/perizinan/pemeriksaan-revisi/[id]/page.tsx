'use client';

import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Loader2, FilePen, RotateCcw, CheckCircle2, ClipboardList, Zap, Copy, Check, RefreshCw, Download, Compass, Trash2, Upload, ExternalLink, X } from 'lucide-react';
import LottieLoader from '@/components/LottieLoader';
import { appAlert, appConfirm } from '@/components/AppDialogProvider';

export default function PemeriksaanRevisiPage({ params }: { params: Promise<{ id: string }> }) {
  const unwrappedParams = use(params);
  const router = useRouter();
  const [doc, setDoc] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submittingAction, setSubmittingAction] = useState<'acc' | 'revisi' | null>(null);
  const [isGeneratingNomor, setIsGeneratingNomor] = useState(false);
  const [downloadingRev, setDownloadingRev] = useState<string | null>(null);
  const [deletingRev, setDeletingRev] = useState<string | null>(null);
  const [uploadModalRev, setUploadModalRev] = useState<{ key: string; label: string } | null>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [isUploadingRev, setIsUploadingRev] = useState(false);
  const [copiedNomor, setCopiedNomor] = useState(false);
  const [message, setMessage] = useState('');

  const [daftarPegawai, setDaftarPegawai] = useState<any[]>([]);
  
  const [revisiKe, setRevisiKe] = useState<string>('1');
  const [tanggalRevisi, setTanggalRevisi] = useState<string>('');
  const [isFinal, setIsFinal] = useState<boolean>(false);

  const currentNomorRevisi = doc?.[`nomor_revisi_${revisiKe}`];
  const savedTanggalRevisi = doc?.[`tanggal_revisi_${revisiKe}`] || (revisiKe === '1' ? doc?.tanggal_revisi : '');

  const handleSimpanTanggalDanGenerateNomor = async () => {
    if (!tanggalRevisi) {
      appAlert('Pilih Tanggal Pengembalian Revisi terlebih dahulu!');
      return;
    }

    setIsGeneratingNomor(true);
    const labelTahap = isFinal ? 'BA.P.FINAL' : `BA Pemeriksaan Revisi ${revisiKe}`;
    setMessage(`Menyimpan tanggal & men-generate Nomor ${labelTahap}...`);
    try {
      const payload: any = {
        generate_nomor_revisi: true,
        revisi_ke: revisiKe,
        is_final: isFinal,
        is_final_revisi: isFinal,
        [`tanggal_revisi_${revisiKe}`]: tanggalRevisi,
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
        const generatedNo = updatedDoc?.[`nomor_revisi_${revisiKe}`];
        if (generatedNo) {
          try {
            await navigator.clipboard.writeText(generatedNo);
            setCopiedNomor(true);
            setTimeout(() => setCopiedNomor(false), 2000);
          } catch {}
        }
        setMessage(`Tanggal berhasil disimpan & Nomor ${labelTahap} berhasil di-generate!`);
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
    if (!currentNomorRevisi) return;
    try {
      await navigator.clipboard.writeText(currentNomorRevisi);
      setCopiedNomor(true);
      setTimeout(() => setCopiedNomor(false), 2000);
    } catch {}
  };

  const handleDownloadTemplate = async (targetRev: string = revisiKe) => {
    setDownloadingRev(targetRev);
    try {
      const docUrl = `/api/generate?stage=pemeriksaan-revisi&type=template_ba_pemeriksaan_revisi&id=${unwrappedParams.id}&target_revisi=${targetRev}`;
      const fileRes = await fetch(docUrl);
      if (!fileRes.ok) throw new Error('Gagal men-generate berkas BA Pemeriksaan Revisi');

      const blob = await fileRes.blob();
      const disposition = fileRes.headers.get('Content-Disposition');
      let filename = `BA_Pemeriksaan_Revisi_${targetRev}_${doc.nama_kegiatan?.replace(/\s+/g, '_') || unwrappedParams.id}.docx`;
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

  const handleUploadRevisi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadModalRev || !uploadFile) {
      await appAlert('Pilih file PDF BA Revisi terlebih dahulu.');
      return;
    }
    setIsUploadingRev(true);
    try {
      const fd = new FormData();
      fd.append('file', uploadFile);
      fd.append('folderName', doc.nama_kegiatan || doc.nama_pemrakarsa || 'Arsip Tanpa Nama');
      const uploadRes = await fetch('/api/perizinan/upload', { method: 'POST', body: fd });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) throw new Error(uploadData.error || 'Gagal mengunggah berkas');

      let updatedFisik: any = {};
      try {
        if (doc.arsip_fisik) {
          updatedFisik = typeof doc.arsip_fisik === 'string' ? JSON.parse(doc.arsip_fisik) : doc.arsip_fisik;
          if (typeof updatedFisik === 'string') updatedFisik = JSON.parse(updatedFisik);
        }
      } catch {}

      updatedFisik = { ...updatedFisik, [`urlRevisi${uploadModalRev.key}`]: uploadData.url };
      const res = await fetch(`/api/perizinan/${unwrappedParams.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ arsip_fisik: updatedFisik }),
      });
      if (!res.ok) throw new Error('Gagal menyimpan URL arsip ke database');
      const resData = await res.json();
      setDoc(resData.data);
      setUploadModalRev(null);
      setUploadFile(null);
      await appAlert(`Berkas ${uploadModalRev.label} berhasil diunggah ke Arsip Perizinan!`);
    } catch (err: any) {
      await appAlert(err.message || 'Gagal mengunggah berkas');
    } finally {
      setIsUploadingRev(false);
    }
  };

  useEffect(() => {
    Promise.all([
      fetch(`/api/perizinan/${unwrappedParams.id}`).then(res => res.json()),
      fetch('/api/tim-penilai').then(res => res.json())
    ]).then(([docRes, pegawaiRes]) => {
      setDoc(docRes.data);
      
      const initialRevisi = docRes.data?.revisi_ke || '1';
      setRevisiKe(String(initialRevisi));
      
      // Urutkan berdasarkan urutan_hierarki
      const sortedPegawai = (pegawaiRes.data || []).sort((a: any, b: any) => (a.urutan_hierarki || 0) - (b.urutan_hierarki || 0));
      setDaftarPegawai(sortedPegawai);
      
      setLoading(false);
    });
  }, [unwrappedParams.id]);

  useEffect(() => {
    if (!doc) return;
    const dateKey = revisiKe === '1' ? 'tanggal_revisi_1' : `tanggal_revisi_${revisiKe}`;
    const initialDate = doc[dateKey] || doc.tanggal_revisi || new Date().toISOString().split('T')[0];
    setTanggalRevisi(initialDate);

    const currentNo = doc[`nomor_revisi_${revisiKe}`];
    if (currentNo && currentNo.includes('BA.P.FINAL')) {
      setIsFinal(true);
    } else if (currentNo && currentNo.includes('BA.P.P')) {
      setIsFinal(false);
    } else if (doc.is_final_revisi) {
      setIsFinal(true);
    }
  }, [revisiKe, doc]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement;
    const actionType = (submitter?.value as 'acc' | 'revisi') || 'revisi';
    
    setSubmittingAction(actionType);
    
    const formData = new FormData(e.currentTarget);
    const penandatangan = formData.getAll('penandatangan[]');

    const status_tahapan = actionType === 'revisi' ? 'Revisi Lanjutan' : 'Selesai';

    const nomor_revisi = formData.get('nomor_revisi') as string;
    const tanggal_revisi = formData.get('tanggal_revisi') as string;

    const payload: any = {
      generate_nomor_revisi: true,
      revisi_ke: nomor_revisi,
      is_final: isFinal,
      is_final_revisi: isFinal,
      penandatangan_revisi: JSON.stringify(penandatangan),
      nomor_registrasi_amdalnet: formData.get('nomor_registrasi_amdalnet'),
      status_tahapan, 
    };

    if (['1', '2', '3', '4', '5'].includes(nomor_revisi as string)) {
      payload[`tanggal_revisi_${nomor_revisi}`] = tanggal_revisi;
    } else {
      payload.tanggal_revisi_1 = tanggal_revisi;
    }

    try {
      const res = await fetch(`/api/perizinan/${unwrappedParams.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      if(res.ok) {
        const resData = await res.json();
        setDoc(resData.data);
        const labelRev = isFinal ? 'BA.P.FINAL' : `Nomor Revisi ${nomor_revisi}`;
        setMessage(`Data & ${labelRev} berhasil disimpan (${actionType === 'acc' ? 'ACC / Selesai' : 'Revisi Lanjutan'}). Silakan klik tombol Unduh Berkas BA Revisi.`);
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

  return (
    <div className="max-w-5xl mx-auto py-8 space-y-8 pb-20">
      <Link href="/perizinan/daftar" className="inline-flex items-center gap-2 text-sm text-on-surface font-bold transition-all bg-surface border border-outline-variant px-4 py-2 rounded-xl shadow-sm hover:-translate-y-1 hover:shadow-md uppercase tracking-wide">
        <ArrowLeft size={16} /> Kembali ke Dashboard
      </Link>

      {message && (
        <div className="p-4 bg-emerald-200 text-on-surface rounded-xl shadow-sm hover:shadow-md transition-shadow border border-outline-variant font-bold uppercase tracking-wide">
          {message}
        </div>
      )}

      {/* Header NeoBrutalism */}
      <div className="flex items-center gap-4 bg-surface p-6 rounded-3xl border border-outline-variant shadow-sm hover:shadow-md transition-shadow">
        <div className="w-14 h-14 rounded-xl bg-blue-400 border border-outline-variant flex items-center justify-center shadow-sm hover:shadow-md transition-shadow">
          <FilePen size={28} className="text-on-surface" />
        </div>
        <div>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-on-surface uppercase">Input Pemeriksaan Revisi</h2>
          <p className="text-sm font-bold text-on-surface-variant mt-1 uppercase">TAHUN {doc.tahun || '2026'} | TAHAP 7: PERBAIKAN</p>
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
            <div className="font-bold text-on-surface-variant text-xs uppercase tracking-wider flex items-center gap-2">
              <span>No. BA Pemeriksaan Revisi {revisiKe}</span>
              {currentNomorRevisi?.includes('BA.P.FINAL') && (
                <span className="bg-emerald-600 text-white text-[10px] px-2 py-0.5 rounded font-mono font-bold">FINAL</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <p className={`font-bold px-3 py-1 rounded border inline-block text-sm font-mono shadow-sm ${
                currentNomorRevisi?.includes('BA.P.FINAL')
                  ? 'bg-emerald-100 text-emerald-950 border-emerald-400'
                  : 'bg-blue-300 text-on-surface border-outline-variant'
              }`}>
                {currentNomorRevisi || 'Belum di-generate'}
              </p>
              {currentNomorRevisi && (
                <button
                  type="button"
                  onClick={handleCopyNomor}
                  className="px-2.5 py-1 bg-white hover:bg-blue-50 text-blue-900 border border-blue-300 font-bold rounded text-xs uppercase flex items-center gap-1 shadow-sm"
                >
                  {copiedNomor ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                  {copiedNomor ? 'Tersalin' : 'Salin'}
                </button>
              )}
            </div>
          </div>
          <div className="md:col-span-2 border-t border-outline-variant pt-4 mt-2">
            <span className="font-bold text-on-surface-variant text-xs uppercase tracking-wider">Pemrakarsa</span>
            <p className="font-bold text-on-surface mt-1 uppercase text-sm">{doc.nama_pemrakarsa || '-'}</p>
          </div>
        </div>

        {/* Riwayat Pemeriksaan Revisi */}
        {(() => {
          const revisiNames: Record<string, string> = { '1': 'Revisi 1', '2': 'Revisi 2', '3': 'Revisi 3', '4': 'Revisi 4', '5': 'Revisi 5' };
          const revisiHistory = Object.entries(revisiNames).filter(([key]) => {
            return doc[`nomor_revisi_${key}`] || doc[`tanggal_revisi_${key}`] || (key === '1' && doc.tanggal_revisi);
          });

          if (revisiHistory.length === 0) return null;

          return (
            <div className="mb-8 p-6 rounded-2xl border border-slate-200 bg-slate-50">
              <h3 className="text-sm font-bold text-slate-700 mb-4 uppercase flex items-center gap-2">
                Riwayat Pemeriksaan Revisi
              </h3>
              <div className="space-y-3">
                {revisiHistory.map(([key, label]) => {
                  const nomorRev = doc[`nomor_revisi_${key}`];
                  const tanggal = doc[`tanggal_revisi_${key}`] || (key === '1' ? doc.tanggal_revisi : null);
                  const isRevFinal = nomorRev && nomorRev.includes('BA.P.FINAL');
                  return (
                    <div key={key} className={`rounded-xl border p-4 flex flex-wrap justify-between items-center gap-3 ${
                      isRevFinal ? 'bg-emerald-50/70 border-emerald-300' : 'bg-white border-slate-200'
                    }`}>
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <span className={`inline-block text-xs font-black px-3 py-1 rounded-full border ${
                            isRevFinal
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                              : 'bg-blue-100 text-blue-800 border-blue-200'
                          }`}>
                            {label}
                          </span>
                          {isRevFinal && (
                            <span className="bg-emerald-600 text-white text-[10px] font-mono font-bold px-2 py-0.5 rounded-full">
                              BA.P.FINAL
                            </span>
                          )}
                        </div>
                        {nomorRev && (
                          <p className={`text-xs font-bold font-mono mb-1 ${isRevFinal ? 'text-emerald-950' : 'text-blue-900'}`}>
                            {nomorRev}
                          </p>
                        )}
                        {tanggal && <p className="text-sm text-slate-700 font-bold">Pemeriksaan: {new Date(tanggal).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })}</p>}
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {nomorRev && (
                          <button
                            type="button"
                            onClick={() => handleDownloadTemplate(key)}
                            disabled={downloadingRev === key}
                            className={`px-4 py-2.5 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 uppercase disabled:opacity-50 ${
                              isRevFinal ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'
                            }`}
                          >
                            <Download size={14} />
                            {downloadingRev === key ? 'Mengunduh...' : `Unduh BA ${isRevFinal ? 'FINAL' : label} (.docx)`}
                          </button>
                        )}
                        {(() => {
                          let fisikObj: any = {};
                          try {
                            if (doc.arsip_fisik) {
                              fisikObj = typeof doc.arsip_fisik === 'string' ? JSON.parse(doc.arsip_fisik) : doc.arsip_fisik;
                              if (typeof fisikObj === 'string') fisikObj = JSON.parse(fisikObj);
                            }
                          } catch {}
                          const uploadedUrl = fisikObj?.[`urlRevisi${key}`];
                          return (
                            <>
                              {uploadedUrl && (
                                <a
                                  href={uploadedUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="px-3.5 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold rounded-xl flex items-center gap-1.5 uppercase transition-colors"
                                >
                                  <ExternalLink size={14} /> Lihat Arsip
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setUploadModalRev({ key, label });
                                  setUploadFile(null);
                                }}
                                className="px-3.5 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold rounded-xl flex items-center gap-1.5 uppercase transition-colors"
                              >
                                <Upload size={14} /> {uploadedUrl ? 'Ganti PDF' : 'Upload BA'}
                              </button>
                            </>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={async () => {
                            if (!(await appConfirm(`Hapus riwayat ${label} beserta nomor dan tanggalnya?`))) return;
                            setDeletingRev(key);
                            try {
                              const payload: any = {
                                [`nomor_revisi_${key}`]: null,
                                [`tanggal_revisi_${key}`]: null,
                              };
                              if (isRevFinal) payload.is_final_revisi = false;
                              const res = await fetch(`/api/perizinan/${unwrappedParams.id}`, {
                                method: 'PUT',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify(payload),
                              });
                              if (!res.ok) throw new Error('Gagal menghapus riwayat revisi');
                              const resData = await res.json();
                              setDoc(resData.data);
                              setMessage(`${label} berhasil dihapus.`);
                              setTimeout(() => setMessage(''), 4000);
                            } catch (err: any) {
                              appAlert(err.message);
                            } finally {
                              setDeletingRev(null);
                            }
                          }}
                          disabled={deletingRev === key}
                          aria-label={`Hapus ${label}`}
                          className="px-3.5 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-xl flex items-center gap-1.5 uppercase disabled:opacity-50 transition-colors"
                        >
                          <Trash2 size={14} />
                          {deletingRev === key ? 'Menghapus...' : 'Hapus'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Langkah 1: Pilih Revisi & Tanggal -> Langkah 2: Simpan Tanggal & Generate Nomor */}
          <div className="p-5 rounded-2xl border border-blue-200 bg-blue-50/70 shadow-sm space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-bold text-blue-950 mb-2 uppercase">1. Dokumen Revisi Ke- <span className="text-error">*</span></label>
                <select 
                  name="nomor_revisi" 
                  required 
                  value={revisiKe}
                  onChange={(e) => setRevisiKe(e.target.value)}
                  className="w-full bg-white border border-blue-300 rounded-xl p-3 text-sm text-on-surface font-bold focus:bg-surface focus:shadow-sm transition-all outline-none cursor-pointer">
                  <option value="1">Revisi 1 (PHP1)</option>
                  <option value="2">Revisi 2 (PHP2)</option>
                  <option value="3">Revisi 3 (PHP3)</option>
                  <option value="4">Revisi 4 (PHP4)</option>
                  <option value="5">Revisi 5 (PHP5)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-bold text-blue-950 mb-2 uppercase">2. Tanggal Pengembalian Revisi <span className="text-error">*</span></label>
                <input 
                  type="date" 
                  name="tanggal_revisi" 
                  required 
                  value={tanggalRevisi}
                  onChange={(e) => setTanggalRevisi(e.target.value)}
                  className="w-full bg-white border border-blue-300 rounded-xl p-3 text-sm text-on-surface font-bold focus:bg-surface focus:shadow-sm transition-all outline-none cursor-pointer" />
              </div>
            </div>

            {/* Checkbox Dokumen Final / Sesuai (BA.P.FINAL) */}
            <div 
              onClick={() => setIsFinal(!isFinal)}
              className={`p-4 rounded-xl border-2 transition-all flex items-start gap-3.5 cursor-pointer select-none ${
                isFinal 
                  ? 'bg-emerald-50 border-emerald-500 shadow-sm ring-1 ring-emerald-400/40' 
                  : 'bg-white border-slate-300 hover:border-slate-400'
              }`}
            >
              <input
                type="checkbox"
                id="is_final_check"
                checked={isFinal}
                onChange={(e) => setIsFinal(e.target.checked)}
                onClick={(e) => e.stopPropagation()}
                className="w-5 h-5 mt-0.5 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer accent-emerald-600"
              />
              <div className="flex-1">
                <label htmlFor="is_final_check" className="cursor-pointer">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-slate-900 uppercase">
                      Dokumen Telah Sesuai / Final (BA.P.FINAL)
                    </span>
                    {isFinal ? (
                      <span className="bg-emerald-600 text-white text-[10px] px-2.5 py-0.5 rounded-full font-mono font-bold tracking-wider">
                        BA.P.FINAL AKTIF
                      </span>
                    ) : (
                      <span className="bg-slate-200 text-slate-700 text-[10px] px-2 py-0.5 rounded-full font-mono font-bold">
                        BA.P.P{revisiKe}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-semibold text-slate-600 mt-1">
                    Centang opsi ini jika perbaikan dokumen telah sesuai dan disetujui, sehingga nomor otomatis Berita Acara menggunakan format <strong>600.4.5/[Urutan].[Bulan]/17/BA.P.FINAL.[Jenis Dokumen]/[Tahun]</strong>.
                  </p>
                </label>
              </div>
            </div>

            <div className="pt-4 border-t border-blue-200/80">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <label className="block text-sm font-bold text-blue-950 uppercase">
                  3. Nomor BA Pemeriksaan Revisi {revisiKe} ({isFinal ? 'BA.P.FINAL' : `BA.P.P${revisiKe}`})
                </label>
                {currentNomorRevisi?.includes('BA.P.FINAL') && (
                  <span className="text-[11px] font-mono font-black bg-emerald-600 text-white px-2.5 py-0.5 rounded-full shadow-sm">
                    STATUS: BA.P.FINAL
                  </span>
                )}
              </div>
              {currentNomorRevisi ? (
                <div className="space-y-2.5">
                  <div className={`w-full border font-bold text-sm rounded-xl px-4 py-3 shadow-sm font-mono break-all ${
                    currentNomorRevisi.includes('BA.P.FINAL')
                      ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                      : 'bg-white border-blue-300 text-blue-950'
                  }`}>
                    {currentNomorRevisi}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyNomor}
                      className="flex-1 sm:flex-none px-4 py-2.5 bg-white hover:bg-blue-100 text-blue-900 border border-blue-300 font-bold rounded-xl shadow-sm transition-colors text-xs uppercase flex items-center justify-center gap-1.5"
                      title="Salin Nomor"
                    >
                      {copiedNomor ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
                      <span>{copiedNomor ? 'Tersalin' : 'Salin'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSimpanTanggalDanGenerateNomor}
                      disabled={isGeneratingNomor}
                      className="flex-1 sm:flex-none px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-sm transition-colors text-xs uppercase flex items-center justify-center gap-1.5 disabled:opacity-50"
                      title="Simpan perubahan tanggal & perbarui nomor"
                    >
                      <RefreshCw size={15} className={isGeneratingNomor ? 'animate-spin' : ''} />
                      <span>{isGeneratingNomor ? 'Proses...' : (isFinal ? 'Update ke BA.P.FINAL' : 'Update Tanggal')}</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-emerald-800 font-bold">
                    ✅ {savedTanggalRevisi ? `Tanggal (${savedTanggalRevisi}) & Nomor ${isFinal || currentNomorRevisi.includes('BA.P.FINAL') ? 'BA.P.FINAL' : `Revisi ${revisiKe}`} sudah tersimpan.` : `Nomor ${isFinal || currentNomorRevisi.includes('BA.P.FINAL') ? 'BA.P.FINAL' : `Revisi ${revisiKe}`} sudah tersimpan.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleDownloadTemplate(revisiKe)}
                    disabled={downloadingRev === revisiKe}
                    className="w-full sm:w-auto px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-sm transition-colors text-xs uppercase flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Download size={14} />
                    <span>{downloadingRev === revisiKe ? 'Mengunduh...' : (currentNomorRevisi.includes('BA.P.FINAL') ? 'Unduh Berkas BA FINAL (.docx)' : `Unduh Berkas BA Revisi ${revisiKe} (.docx)`)}</span>
                  </button>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <button
                    type="button"
                    onClick={handleSimpanTanggalDanGenerateNomor}
                    disabled={isGeneratingNomor}
                    className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-sm transition-colors text-sm uppercase flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <Zap size={16} />
                    {isGeneratingNomor ? 'Menyimpan & Generate...' : (isFinal ? 'Simpan Tanggal & Generate Nomor BA.P.FINAL' : `Simpan Tanggal & Generate Nomor Revisi ${revisiKe}`)}
                  </button>
                  <span className="text-xs font-bold text-blue-800/90">
                    * Pilih tanggal revisi di atas, lalu klik untuk menyimpan tanggal & menerbitkan nomor {isFinal ? 'BA.P.FINAL' : `BA Revisi ${revisiKe}`}.
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <label className="block text-sm font-bold text-on-surface mb-2 uppercase">Nomor Registrasi Amdalnet (Opsional)</label>
              <input type="text" name="nomor_registrasi_amdalnet" defaultValue={doc.nomor_registrasi_amdalnet || ''} placeholder="Contoh: 698E43852228D"
                className="w-full bg-white border border-outline-variant rounded-xl p-3 text-sm text-on-surface font-bold focus:bg-surface focus:shadow-sm hover:shadow-md transition-shadow transition-all outline-none" />
              <p className="text-[10px] text-on-surface-variant mt-1 uppercase font-bold">* Kosongkan jika tidak memakai sistem Amdalnet.</p>
            </div>
          </div>

          <div className="pt-8 border-t border-outline-variant mt-8">
            <label className="block text-sm font-bold text-on-surface mb-4 uppercase bg-blue-200 inline-block px-4 py-2 rounded-lg border border-outline-variant shadow-sm hover:shadow-md transition-shadow flex items-center gap-2">
              <ClipboardList size={18} className="text-on-surface" /> Pilih Anggota Tim Pemeriksa
            </label>
            <div className="bg-surface border border-outline-variant rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
              <div className="max-h-[300px] overflow-y-auto">
                <table className="w-full text-left text-sm text-on-surface">
                  <thead className="text-xs uppercase bg-surface-container font-bold border-b-4 border-outline-variant sticky top-0 z-10">
                    <tr>
                      <th scope="col" className="p-4 w-12 text-center border-r border-outline-variant">#</th>
                      <th scope="col" className="px-4 py-3 border-r border-outline-variant">Nama Pegawai</th>
                      <th scope="col" className="px-4 py-3">Jabatan / Kategori</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y-2 divide-slate-900 font-bold">
                    {daftarPegawai.map((pegawai) => {
                      let isChecked = false;
                      try {
                        if (doc.penandatangan_revisi) {
                          const parsed = JSON.parse(doc.penandatangan_revisi);
                          if (parsed.includes(pegawai.id.toString())) isChecked = true;
                        }
                      } catch(e) {}
                      return (
                        <tr key={pegawai.id} className="hover:bg-blue-50 transition-colors">
                          <td className="w-4 p-4 text-center border-r border-outline-variant">
                            <input type="checkbox" name="penandatangan[]" value={pegawai.id} defaultChecked={isChecked}
                                   className="w-5 h-5 text-blue-500 bg-surface border border-outline-variant rounded focus:ring-blue-500 cursor-pointer shadow-sm hover:shadow-md transition-shadow" />
                          </td>
                          <td className="px-4 py-3 font-bold text-on-surface border-r border-outline-variant">{pegawai.nama}</td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center px-2.5 py-1 rounded bg-surface-container text-on-surface border border-outline-variant shadow-sm hover:shadow-md transition-shadow text-xs font-bold uppercase tracking-wide">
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
            <p className="text-[11px] text-on-surface-variant mt-3 font-bold uppercase">* Kepala Bidang akan otomatis menjadi Penandatangan Utama (Kiri Bawah).</p>
          </div>

          <div className="pt-8 border-t border-outline-variant flex flex-col sm:flex-row justify-end gap-4 mt-8">
            {currentNomorRevisi && (
              <button
                type="button"
                onClick={() => handleDownloadTemplate(revisiKe)}
                disabled={downloadingRev === revisiKe}
                className="w-full sm:w-auto px-6 py-4 bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-xl border border-emerald-700 text-sm shadow-sm hover:-translate-y-1 transition-all flex items-center justify-center gap-2 uppercase tracking-widest disabled:opacity-70"
              >
                {downloadingRev === revisiKe ? <LottieLoader size={24} /> : <Download size={18} />}
                {currentNomorRevisi.includes('BA.P.FINAL') ? 'Unduh Berkas BA FINAL (.docx)' : `Unduh Berkas BA Revisi ${revisiKe} (.docx)`}
              </button>
            )}
            <button 
              type="submit" 
              name="action" 
              value="revisi" 
              disabled={isFinal || submittingAction !== null}
              title={isFinal ? "Dokumen telah berstatus Final (BA.P.FINAL). Tombol kembalikan dinonaktifkan, silakan gunakan tombol ACC & Lanjut Selesai." : undefined}
              className={`w-full sm:w-auto px-6 py-4 font-bold rounded-xl text-sm border flex items-center justify-center gap-2 uppercase tracking-widest transition-all ${
                isFinal 
                  ? 'bg-slate-200 text-slate-400 border-slate-300 cursor-not-allowed shadow-none' 
                  : 'bg-error text-on-error hover:bg-error-container text-on-surface border-outline-variant shadow-sm hover:shadow-md hover:-translate-y-1'
              } disabled:cursor-not-allowed`}
            >
              {submittingAction === 'revisi' ? <LottieLoader size={24} /> : <RotateCcw size={18} />}
              {isFinal ? 'Kembalikan (Dinonaktifkan)' : 'Simpan & Terbitkan BA Revisi'}
            </button>

            <button type="submit" name="action" value="acc" disabled={submittingAction !== null}
              className="w-full sm:w-auto px-8 py-4 bg-teal-400 hover:bg-teal-300 text-on-surface font-bold rounded-xl border border-outline-variant text-sm shadow-sm hover:shadow-md transition-shadow hover:-translate-y-1 hover:shadow-sm hover:shadow-md transition-shadow transition-all flex items-center justify-center gap-2 uppercase tracking-widest disabled:opacity-70 disabled:hover:translate-y-0">
              {submittingAction === 'acc' ? <LottieLoader size={24} /> : <CheckCircle2 size={18} />}
              ACC & Lanjut Selesai
            </button>
          </div>

          {/* Bagian Navigasi Pintasan (Bukan Menyimpan Form) */}
          <div className="pt-6 border-t-2 border-dashed border-slate-300 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2">
                <span className="p-1 rounded-md bg-slate-200 text-slate-700">
                  <Compass size={14} />
                </span>
                <span className="text-xs font-black uppercase tracking-wider text-slate-700">
                  Navigasi Pintasan Antar-Tahap
                </span>
                <span className="bg-slate-200 text-slate-600 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">
                  Hanya Berpindah Halaman
                </span>
              </div>
              <span className="text-[11px] text-slate-500 font-semibold italic">
                *Tombol di bawah ini hanya untuk navigasi, tidak menyimpan formulir
              </span>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 flex flex-col sm:flex-row justify-between items-center gap-3">
              <Link
                href={`/perizinan/pengembalian/${doc.id}`}
                className={`w-full sm:w-auto px-5 py-3 border font-bold rounded-xl text-xs shadow-sm transition-all flex items-center justify-center gap-2 uppercase tracking-wider ${
                  isFinal 
                    ? 'opacity-50 hover:opacity-100 bg-rose-50 text-rose-700 border-rose-200' 
                    : 'bg-rose-100 hover:bg-rose-200 text-rose-900 border-rose-300'
                }`}
                title="Pindah ke halaman Penyerahan BA Revisi (Tahap 8)"
              >
                <ArrowLeft size={14} />
                <span>Ke Tahap 8: Penyerahan BA Revisi</span>
              </Link>
              <Link
                href={`/perizinan/finalisasi/${doc.id}`}
                className={`w-full sm:w-auto px-6 py-3 border font-bold rounded-xl text-xs shadow-sm transition-all flex items-center justify-center gap-2 uppercase tracking-wider ${
                  isFinal 
                    ? 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-700 ring-2 ring-indigo-400 ring-offset-1 font-black shadow-md' 
                    : 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-700'
                }`}
                title="Pindah ke halaman Finalisasi RPD & SK (Tahap 10)"
              >
                <span>Lanjut ke Tahap 10: Finalisasi (RPD & SK)</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </form>
      </div>

      {uploadModalRev && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs" onClick={() => setUploadModalRev(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="font-black text-slate-900 text-sm uppercase tracking-wide flex items-center gap-2">
                <Upload size={16} className="text-amber-600" /> Upload Arsip {uploadModalRev.label}
              </h3>
              <button type="button" onClick={() => setUploadModalRev(null)} className="w-8 h-8 rounded-lg bg-slate-200 hover:bg-slate-300 flex items-center justify-center text-slate-600">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleUploadRevisi} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-2">Pilih File BA Revisi (PDF)</label>
                <input
                  type="file"
                  accept=".pdf"
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-700 font-bold file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border file:border-amber-300 file:text-xs file:font-bold file:bg-amber-100 file:text-amber-900 hover:file:bg-amber-200 cursor-pointer"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setUploadModalRev(null)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 uppercase">
                  Batal
                </button>
                <button type="submit" disabled={isUploadingRev || !uploadFile} className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black uppercase disabled:opacity-50">
                  {isUploadingRev ? 'Mengunggah...' : 'Unggah Berkas'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
