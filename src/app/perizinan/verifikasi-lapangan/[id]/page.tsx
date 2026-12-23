'use client';

import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, MapPin, Send, Loader2, MapPinned, ClipboardCheck, Zap, Copy, Check, RefreshCw, Download, Upload, ExternalLink } from 'lucide-react';
import LottieLoader from '@/components/LottieLoader';
import { appAlert } from '@/components/AppDialogProvider';
import PerizinanUploadModal from '@/components/PerizinanUploadModal';
import PerizinanInfoCard from '@/components/PerizinanInfoCard';
import { parseJsonObject } from '@/lib/json-utils';

export default function VerlapPage({ params }: { params: Promise<{ id: string }> }) {
  const unwrappedParams = use(params);
  const router = useRouter();
  const [doc, setDoc] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isGeneratingNomor, setIsGeneratingNomor] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [copiedNomor, setCopiedNomor] = useState(false);
  const [message, setMessage] = useState('');
  const [daftarPegawai, setDaftarPegawai] = useState<any[]>([]);
  const [selectedOfficerRoles, setSelectedOfficerRoles] = useState<Record<string, 'dokumentasi' | 'verlap_paraf' | 'lengkap' | ''>>({});

  // State for Arsip Upload
  const [fileBaVerlap, setFileBaVerlap] = useState<File | null>(null);
  const [isUploadingArsip, setIsUploadingArsip] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch(`/api/perizinan/${unwrappedParams.id}`).then(res => res.json()),
      fetch('/api/tim-penilai').then(res => res.json())
    ]).then(([docRes, pegawaiRes]) => {
      setDoc(docRes.data);
      // Urutkan berdasarkan urutan_hierarki
      const sortedPegawai = (pegawaiRes.data || []).sort((a: any, b: any) => (a.urutan_hierarki || 0) - (b.urutan_hierarki || 0));
      setDaftarPegawai(sortedPegawai);
      const loadedHua = parseJsonObject(docRes.data?.penandatangan_hua);
      const existingRoles: any[] = Array.isArray(loadedHua?.verlap_data?.penugasan_role) ? loadedHua.verlap_data.penugasan_role : [];
      const roleMap: Record<string, 'dokumentasi' | 'verlap_paraf' | 'lengkap' | ''> = {};
      try {
        const parsedIds = docRes.data?.penandatangan_verlap ? JSON.parse(docRes.data.penandatangan_verlap) : [];
        if (Array.isArray(parsedIds)) {
          parsedIds.forEach((pid: any) => {
            roleMap[String(pid)] = '';
          });
        }
      } catch {}
      existingRoles.forEach((r: any) => {
        if (r?.id != null) roleMap[String(r.id)] = r.role || '';
        else if (r?.nama) {
          const match = sortedPegawai.find((p: any) => p.nama === r.nama);
          if (match) roleMap[String(match.id)] = r.role || '';
        }
      });
      setSelectedOfficerRoles(roleMap);
      setLoading(false);
    });
  }, [unwrappedParams.id]);

  const handleSimpanTanggalDanGenerateNomor = async () => {
    const dateInput = document.querySelector('input[name="tanggal_verlap"]') as HTMLInputElement;
    const tgl = dateInput?.value;
    if (!tgl) {
      appAlert('Pilih Tanggal Verifikasi Lapangan terlebih dahulu!');
      return;
    }

    setIsGeneratingNomor(true);
    setMessage('Menyimpan tanggal & men-generate Nomor BA Verifikasi Lapangan...');
    try {
      const res = await fetch(`/api/perizinan/${unwrappedParams.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tanggal_verlap: tgl, nomor_ba_verlap: 'AUTO' })
      });
      if (res.ok) {
        const resData = await res.json();
        const updatedDoc = resData.data || (await (await fetch(`/api/perizinan/${unwrappedParams.id}`)).json()).data;
        setDoc(updatedDoc);
        if (updatedDoc?.nomor_ba_verlap) {
          try {
            await navigator.clipboard.writeText(updatedDoc.nomor_ba_verlap);
            setCopiedNomor(true);
            setTimeout(() => setCopiedNomor(false), 2000);
          } catch {}
        }
        setMessage('Tanggal berhasil disimpan & Nomor BA Verlap berhasil di-generate!');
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
    if (!doc?.nomor_ba_verlap) return;
    try {
      await navigator.clipboard.writeText(doc.nomor_ba_verlap);
      setCopiedNomor(true);
      setTimeout(() => setCopiedNomor(false), 2000);
    } catch {}
  };

  const handleDownloadTemplate = async () => {
    if (!doc?.nomor_ba_verlap) {
      appAlert('Simpan tanggal & generate Nomor BA Verlap terlebih dahulu!');
      return;
    }
    setDownloadingTemplate(true);
    try {
      const downloadUrl = `/api/generate?stage=verifikasi-lapangan&type=template_ba_verlap&id=${unwrappedParams.id}`;
      const fileRes = await fetch(downloadUrl);
      if (!fileRes.ok) throw new Error('Gagal men-generate berkas BA Verlap');

      const blob = await fileRes.blob();
      const disposition = fileRes.headers.get('Content-Disposition');
      let filename = `BA_Verlap_${unwrappedParams.id}.docx`;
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
    if (!fileBaVerlap) {
      await appAlert('Pilih file BA Verlap untuk di-upload.');
      return;
    }

    setIsUploadingArsip(true);
    setMessage('Mengunggah dokumen arsip BA Verlap...');

    try {
      const fd = new FormData();
      fd.append('file', fileBaVerlap);
      fd.append('folderName', doc.nama_kegiatan || doc.nama_pemrakarsa || 'Arsip Tanpa Nama');
      const uploadRes = await fetch('/api/perizinan/upload', { method: 'POST', body: fd });
      const uploadData = await uploadRes.json();
      
      if (!uploadRes.ok) throw new Error(uploadData.error || 'Upload gagal');

      const updatedArsipFisik = { ...parseJsonObject(doc.arsip_fisik), urlBaVerlap: uploadData.url };

      const res = await fetch(`/api/perizinan/${unwrappedParams.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ arsip_fisik: updatedArsipFisik })
      });

      if (res.ok) {
        setIsUploadModalOpen(false);
        setFileBaVerlap(null);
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

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    
    const formData = new FormData(e.currentTarget);
    const penandatangan = formData.getAll('penandatangan[]');

    let ekstra: any = {};
    try { if (doc.penandatangan_hua) ekstra = typeof doc.penandatangan_hua === 'string' ? JSON.parse(doc.penandatangan_hua) : doc.penandatangan_hua; } catch(e) {}

    const penugasanRole = Object.entries(selectedOfficerRoles)
      .filter(([pid, role]) => penandatangan.includes(pid) && Boolean(role))
      .map(([pid, role]) => {
        const p = daftarPegawai.find((x: any) => String(x.id) === pid);
        return p ? { id: p.id, nama: p.nama, role } : null;
      })
      .filter(Boolean);

    const existingVerlapData =
      ekstra.verlap_data && typeof ekstra.verlap_data === 'object' ? ekstra.verlap_data : {};

    const updatedEkstra = {
      ...ekstra,
      email_pemrakarsa: formData.get('email_pemrakarsa'),
      jabatan_pemrakarsa: formData.get('jabatan_pemrakarsa'),
      verlap_data: {
        ...existingVerlapData,
        penugasan_role: penugasanRole,
      },
    };
    
    const payload = {
      nomor_ba_verlap: 'AUTO',
      tanggal_verlap: formData.get('tanggal_verlap'),
      penandatangan_verlap: JSON.stringify(penandatangan),
      status_tahapan: doc.jenis_dokumen === 'Integrasi RINTEK LB3 ke Persetujuan Lingkungan' ? 'Revisi Selesai' : 'Verlap Selesai',
      penandatangan_hua: updatedEkstra
    };

    try {
      const res = await fetch(`/api/perizinan/${unwrappedParams.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Gagal menyimpan data BA Verlap.');
      }
      const resData = await res.json();
      setDoc(resData.data);
      setMessage('Data & Nomor Verifikasi Lapangan berhasil disimpan!');
      setTimeout(() => setMessage(''), 5000);
    } catch (err: any) {
      await appAlert(err.message || 'Terjadi kesalahan saat menyimpan data.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LottieLoader size={150} text="MEMUAT DATA..." />;
  if (!doc) return <div className="text-center py-20 text-error font-bold bg-error-container text-on-error-container border border-outline-variant m-8 rounded-2xl shadow-sm hover:shadow-md transition-shadow">DATA TIDAK DITEMUKAN!</div>;

  let ekstraData: any = {};
  try { if (doc.penandatangan_hua) ekstraData = typeof doc.penandatangan_hua === 'string' ? JSON.parse(doc.penandatangan_hua) : doc.penandatangan_hua; } catch(e) {}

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
        <div className="w-14 h-14 rounded-xl bg-tertiary text-on-tertiary border border-outline-variant flex items-center justify-center shadow-sm hover:shadow-md transition-shadow">
          <MapPinned size={28} className="text-on-surface" />
        </div>
        <div>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-on-surface uppercase">Input Verifikasi Lapangan</h2>
          <p className="text-sm font-bold text-on-surface-variant mt-1 uppercase">TAHUN {doc.tahun || '2026'} | TAHAP 3: VERLAP</p>
        </div>
      </div>
      
      <div className="bg-surface border border-outline-variant rounded-3xl p-8 shadow-sm hover:shadow-md transition-shadow">
        <PerizinanInfoCard
          doc={doc}
          stageLabel="No. BA Verifikasi Lapangan"
          stageNumber={doc.nomor_ba_verlap}
          stageBadgeClass="bg-amber-300 text-on-surface border-outline-variant"
          onCopy={handleCopyNomor}
          copied={copiedNomor}
        />

        {/* Ringkasan & Tombol Modal Upload Arsip BA Verlap */}
        {(() => {
          const url = parseJsonObject(doc?.arsip_fisik)?.urlBaVerlap;
          return (
            <div className="mb-8 p-5 rounded-2xl border border-amber-200 bg-amber-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-amber-900 uppercase flex items-center gap-2">
                  <ClipboardCheck size={18} /> Berkas Digital BA Verlap
                </h3>
                <p className="text-xs font-semibold text-amber-800/80">
                  {url ? 'Berita Acara Verlap Ter-Tanda Tangan sudah terunggah di Arsip Perizinan.' : 'Belum ada Berita Acara Verlap Ter-Tanda Tangan yang diunggah.'}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {url && (
                  <a href={url} target="_blank" rel="noreferrer" className="px-3.5 py-2 bg-white hover:bg-amber-100 text-amber-900 text-xs font-bold rounded-xl border border-amber-300 flex items-center gap-1.5 uppercase">
                    <ExternalLink size={14} /> Lihat Arsip
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => { setFileBaVerlap(null); setIsUploadModalOpen(true); }}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-xs uppercase flex items-center gap-1.5 shadow-sm"
                >
                  <Upload size={14} /> {url ? 'Ganti Berkas' : 'Upload Berkas'}
                </button>
              </div>
            </div>
          );
        })()}

        <PerizinanUploadModal
          isOpen={isUploadModalOpen}
          title="Upload Berkas Digital BA Verlap"
          onClose={() => setIsUploadModalOpen(false)}
          onSubmit={handleUploadArsip}
          uploading={isUploadingArsip}
          accentClass="bg-amber-600 hover:bg-amber-700"
        >
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-2">Berita Acara Verlap Ter-Tanda Tangan (PDF)</label>
            <input type="file" accept=".pdf,.doc,.docx" onChange={(e) => setFileBaVerlap(e.target.files?.[0] || null)} className="w-full text-xs file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border file:border-amber-300 file:bg-amber-50 file:text-amber-900 file:font-bold hover:file:bg-amber-100 cursor-pointer" />
          </div>
        </PerizinanUploadModal>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Langkah 1: Tanggal -> Langkah 2: Simpan Tanggal & Generate Nomor */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-5 rounded-2xl border border-amber-200 bg-amber-50/70 shadow-sm">
            <div>
              <label className="block text-sm font-bold text-amber-950 mb-2 uppercase">
                Tanggal Verifikasi Lapangan <span className="text-error">*</span>
              </label>
              <input type="date" name="tanggal_verlap" required defaultValue={doc.tanggal_verlap || new Date().toISOString().split('T')[0]}
                className="w-full bg-white border border-amber-300 text-on-surface font-bold text-sm rounded-xl px-4 py-3 focus:bg-surface focus:shadow-sm transition-all outline-none cursor-pointer" />
              <p className="text-xs text-amber-900 mt-1.5 font-bold">
                * Tentukan tanggal terlebih dahulu, lalu klik tombol di samping untuk menyimpan tanggal & menerbitkan nomor.
              </p>
            </div>

            <div>
              <label className="block text-sm font-bold text-amber-950 mb-2 uppercase">
                Nomor BA Verifikasi Lapangan (BA Verlap)
              </label>
              {doc.nomor_ba_verlap ? (
                <div className="space-y-2.5">
                  <div className="w-full bg-white border border-amber-300 text-amber-950 font-bold text-sm rounded-xl px-4 py-3 shadow-sm font-mono break-all">
                    {doc.nomor_ba_verlap}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyNomor}
                      className="flex-1 sm:flex-none px-4 py-2.5 bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold rounded-xl shadow-sm transition-colors text-xs uppercase flex items-center justify-center gap-1.5"
                      title="Salin Nomor"
                    >
                      {copiedNomor ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
                      <span>{copiedNomor ? 'Tersalin' : 'Salin'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSimpanTanggalDanGenerateNomor}
                      disabled={isGeneratingNomor}
                      className="flex-1 sm:flex-none px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl shadow-sm transition-colors text-xs uppercase flex items-center justify-center gap-1.5 disabled:opacity-50"
                      title="Simpan perubahan tanggal & perbarui nomor"
                    >
                      <RefreshCw size={15} className={isGeneratingNomor ? 'animate-spin' : ''} />
                      <span>{isGeneratingNomor ? 'Proses...' : 'Update Tanggal'}</span>
                    </button>
                  </div>
                  <p className="text-xs text-emerald-800 font-bold">
                    ✅ {doc.tanggal_verlap ? `Tanggal (${doc.tanggal_verlap}) & Nomor sudah tersimpan.` : 'Nomor sudah tersimpan.'}
                  </p>
                  <button
                    type="button"
                    onClick={handleDownloadTemplate}
                    disabled={downloadingTemplate}
                    className="w-full sm:w-auto px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-sm transition-colors text-xs uppercase flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Download size={14} />
                    <span>{downloadingTemplate ? 'Mengunduh...' : 'Unduh Berkas BA Verlap (.docx)'}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleSimpanTanggalDanGenerateNomor}
                  disabled={isGeneratingNomor}
                  className="w-full px-6 py-3 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl shadow-sm transition-colors text-sm uppercase flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Zap size={16} />
                  {isGeneratingNomor ? 'Menyimpan & Generate...' : 'Simpan Tanggal & Generate Nomor'}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Tambahan Data Pemrakarsa */}
            <div className="md:col-span-2 pt-4 border-t border-outline-variant">
              <h4 className="text-sm font-bold text-on-surface mb-4 uppercase bg-blue-200 inline-block px-3 py-1 rounded border border-outline-variant shadow-sm hover:shadow-md transition-shadow">Lengkapi Data Pemrakarsa (Untuk BA)</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-on-surface mb-2 uppercase">Email Pemrakarsa</label>
                  <input type="email" name="email_pemrakarsa" defaultValue={ekstraData?.email_pemrakarsa || ''} placeholder="Contoh: info@pt-abc.com"
                    className="w-full bg-white border border-outline-variant text-on-surface font-bold text-sm rounded-xl px-4 py-3 focus:bg-surface focus:shadow-sm hover:shadow-md transition-shadow transition-all outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-on-surface mb-2 uppercase">Jabatan Pemrakarsa <span className="text-error">*</span></label>
                  <input type="text" name="jabatan_pemrakarsa" required defaultValue={ekstraData?.jabatan_pemrakarsa || 'Penanggungjawab Kegiatan'} placeholder="Contoh: Direktur Utama"
                    className="w-full bg-white border border-outline-variant text-on-surface font-bold text-sm rounded-xl px-4 py-3 focus:bg-surface focus:shadow-sm hover:shadow-md transition-shadow transition-all outline-none" />
                </div>
              </div>
            </div>

            <div className="md:col-span-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                <label className="text-sm font-bold text-on-surface uppercase bg-amber-200 inline-block px-4 py-2 rounded-lg border border-outline-variant shadow-sm">
                  Tim Verifikasi Lapangan &amp; Pembagian Role APK <span className="text-error">*</span>
                </label>
                {(() => {
                  const vd = ekstraData?.verlap_data;
                  const fotoCount = Array.isArray(vd?.fotos) ? vd.fotos.length : 0;
                  const hasNotes = Boolean(vd?.luas_bangunan || vd?.batas_utara || (Array.isArray(vd?.poin_temuan) && vd.poin_temuan.length > 0));
                  if (!vd) return null;
                  return (
                    <span className="text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-900 border border-emerald-300">
                      Progres APK: {fotoCount} Foto {vd?.latitude ? '• GPS Ada' : ''} {hasNotes ? '• Catatan Ada' : ''} {vd?.is_final_verlap ? '• Final' : ''}
                    </span>
                  );
                })()}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-start bg-white border border-outline-variant rounded-2xl p-5 shadow-inner">
                {daftarPegawai.map((pegawai) => {
                  const pid = pegawai.id.toString();
                  const isChecked = Object.prototype.hasOwnProperty.call(selectedOfficerRoles, pid);
                  const activeRole = selectedOfficerRoles[pid] || '';
                  return (
                    <div
                      key={pegawai.id}
                      className={`p-3.5 rounded-xl border-2 transition-all space-y-2.5 ${
                        isChecked ? 'bg-amber-50/70 border-amber-400' : 'bg-surface border-slate-100 hover:border-outline-variant'
                      }`}
                    >
                      <label className="flex items-start gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          name="penandatangan[]"
                          value={pegawai.id}
                          checked={isChecked}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setSelectedOfficerRoles((prev) => {
                              const next = { ...prev };
                              if (checked) next[pid] = prev[pid] || '';
                              else delete next[pid];
                              return next;
                            });
                          }}
                          className="w-5 h-5 mt-0.5 shrink-0 rounded border border-outline-variant text-amber-500 focus:ring-amber-500 cursor-pointer"
                        />
                        <span className="text-sm leading-snug text-slate-900 font-bold">
                          {String(pegawai.nama || '').replace(/\bSoesanto\b/gi, 'S.')}
                        </span>
                      </label>
                      {isChecked && (
                        <div className="pl-8 space-y-1.5">
                          <p className="text-[11px] font-bold text-slate-700">Pilih role di APK:</p>
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              { key: 'dokumentasi' as const, label: 'Dokumentasi' },
                              { key: 'verlap_paraf' as const, label: 'Catatan & Paraf' },
                              { key: 'lengkap' as const, label: 'Lengkap' },
                            ].map((opt) => (
                              <button
                                key={opt.key}
                                type="button"
                                onClick={() =>
                                  setSelectedOfficerRoles((prev) => ({
                                    ...prev,
                                    [pid]: prev[pid] === opt.key ? '' : opt.key,
                                  }))
                                }
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold border transition-colors ${
                                  activeRole === opt.key
                                    ? 'bg-amber-700 text-white border-amber-800 shadow-xs'
                                    : 'bg-white text-slate-900 border-slate-400 hover:bg-slate-100'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-8 border-t border-outline-variant mt-8">
            <Link
              href={`/perizinan/pemeriksaan-substansi/${doc.id}`}
              className="w-full sm:w-auto px-6 py-4 min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl border border-emerald-700 shadow-sm hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 tracking-wider uppercase text-sm"
            >
              Lanjut ke Tahap 4: Pemeriksaan <ArrowRight size={18} />
            </Link>
            <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto justify-end">
              <button type="submit" disabled={submitting} className="w-full sm:w-auto px-10 py-4 bg-tertiary text-on-tertiary hover:bg-amber-300 text-on-surface font-bold rounded-xl border border-outline-variant shadow-sm hover:shadow-md transition-shadow hover:-translate-y-1 hover:shadow-sm hover:shadow-md transition-shadow transition-all flex items-center justify-center gap-2 tracking-widest uppercase text-sm disabled:opacity-70 disabled:hover:translate-y-0">
                {submitting ? <LottieLoader size={24} /> : <Send size={18} />}
                Simpan Data BA Verlap
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
