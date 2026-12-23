'use client';

import LottieLoader from '@/components/LottieLoader';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { 
  LayoutDashboard, Zap, Plus, FileText, MapPin, 
  ClipboardCheck, FileEdit, CheckCircle, History, 
  Printer, Kanban, CircleDashed, Archive, RotateCcw, Clock, Search, Info, ChevronDown, ChevronUp, Download, Filter, Copy, Check, Loader2, Eye, Calendar, ExternalLink, Layers, X
} from 'lucide-react';
import { appAlert } from '@/components/AppDialogProvider';
import { parseJsonObject } from '@/lib/json-utils';

type Dokumen = any; // Will use proper types later

export default function DaftarPerizinanPage() {
  const [docs, setDocs] = useState<Dokumen[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDoc, setSelectedDoc] = useState<Dokumen | null>(null);
  const [isActionModalOpen, setIsActionModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTahun, setFilterTahun] = useState('');
  const [filterJenis, setFilterJenis] = useState('');
  const [expandedRows, setExpandedRows] = useState<number[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [downloadingStageKey, setDownloadingStageKey] = useState<string | null>(null);
  const [expandedPakets, setExpandedPakets] = useState<string[]>([]);
  const [isPaketModalOpen, setIsPaketModalOpen] = useState(false);
  const [paketNameInput, setPaketNameInput] = useState('');
  const [selectedDocIdsForPaket, setSelectedDocIdsForPaket] = useState<number[]>([]);
  const [paketSearchQuery, setPaketSearchQuery] = useState('');
  const [savingPaket, setSavingPaket] = useState(false);

  const handleCopyText = (text: string, key: string, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey(prev => (prev === key ? null : prev));
    }, 2000);
  };

  const getStageDocDate = (doc: any, stageId: number): string => {
    if (!doc) return '';
    let rawDate = '';
    if (stageId === 1) rawDate = doc.tanggal_masuk_dokumen || '';
    else if (stageId === 2) rawDate = doc.tanggal_uji_berkas || '';
    else if (stageId === 3) rawDate = doc.tanggal_ba_verlap || doc.tanggal_verlap || '';
    else if (stageId === 4) rawDate = doc.tanggal_pemeriksaan || '';
    else if (stageId === 6) rawDate = doc.tanggal_php_1 || doc.tanggal_php || '';
    else if (stageId === 7) {
      for (let rev = 5; rev >= 1; rev--) {
        if (doc[`nomor_revisi_${rev}`] || (rev === 1 && doc.nomor_revisi)) {
          rawDate = doc[`tanggal_revisi_${rev}`] || (rev === 1 ? doc.tanggal_revisi : '') || '';
          break;
        }
      }
    } else if (stageId === 9) {
      for (let rev = 4; rev >= 1; rev--) {
        if (doc[`nomor_php${rev}`]) {
          rawDate = doc[`tanggal_php_${rev + 1}`] || '';
          break;
        }
      }
    } else if (stageId === 10) {
      rawDate = doc.nomor_risalah ? (doc.tanggal_risalah || doc.tanggal_penyerahan_sk || '') : (doc.tanggal_penyerahan_sk || '');
    }
    if (!rawDate) return '';
    const match = String(rawDate).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return String(rawDate).trim();
    const [, y, m, d] = match;
    return new Date(Number(y), Number(m) - 1, Number(d)).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  const getStageDocNumber = (doc: any, stageId: number): string => {
    if (!doc) return '';
    if (stageId === 1) return doc.nomor_checklist || '';
    if (stageId === 2) return doc.nomor_uji_berkas || '';
    if (stageId === 3) return doc.nomor_ba_verlap || '';
    if (stageId === 4) return doc.nomor_ba_pemeriksaan || '';
    if (stageId === 6) return doc.nomor_php || '';
    if (stageId === 7) {
      return doc.nomor_revisi_5 || doc.nomor_revisi_4 || doc.nomor_revisi_3 || doc.nomor_revisi_2 || doc.nomor_revisi_1 || doc.nomor_revisi || '';
    }
    if (stageId === 9) {
      return doc.nomor_php4 || doc.nomor_php3 || doc.nomor_php2 || doc.nomor_php1 || '';
    }
    if (stageId === 10) {
      return doc.nomor_risalah || doc.nomor_sk || '';
    }
    return '';
  };

  const getStageTemplateConfig = (doc: any, stageId: number): { stage: string; type: string; target_revisi?: number } | null => {
    if (!doc) return null;
    const isAmdalnet = doc.sumber_data === 'AMDALNET' || !!doc.nomor_registrasi_amdalnet;
    if (stageId === 1 && doc.nomor_checklist) {
      return {
        stage: 'registrasi',
        type: isAmdalnet ? 'Lembar_Registrasi_Amdalnet' : 'template_tanda_terima_registrasi',
      };
    }
    if (stageId === 2 && doc.nomor_uji_berkas) {
      return { stage: 'uji-administrasi', type: 'template_ba_uji_admin' };
    }
    if (stageId === 3 && doc.nomor_ba_verlap) {
      return { stage: 'verifikasi-lapangan', type: 'template_ba_verlap' };
    }
    if (stageId === 4 && doc.nomor_ba_pemeriksaan) {
      return { stage: 'pemeriksaan-substansi', type: 'template_ba_substansi' };
    }
    if (stageId === 6 && doc.nomor_php) {
      return { stage: 'penerimaan-perbaikan', type: 'template_tanda_terima_perbaikan', target_revisi: 1 };
    }
    if (stageId === 7) {
      for (let rev = 5; rev >= 1; rev--) {
        if (doc[`nomor_revisi_${rev}`] || (rev === 1 && doc.nomor_revisi)) {
          return { stage: 'pemeriksaan-revisi', type: 'template_ba_pemeriksaan_revisi', target_revisi: rev };
        }
      }
    }
    if (stageId === 9) {
      for (let rev = 5; rev >= 2; rev--) {
        if (doc[`nomor_php${rev - 1}`]) {
          return { stage: 'penerimaan-perbaikan', type: 'template_tanda_terima_perbaikan', target_revisi: rev };
        }
      }
    }
    if (stageId === 11 && doc.tanggal_penerimaan_jilidan) {
      return { stage: 'jilidan', type: 'template_tanda_terima_jilidan' };
    }
    return null;
  };

  const handleDownloadStageDoc = async (doc: any, stageId: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const cfg = getStageTemplateConfig(doc, stageId);
    if (!cfg) return;

    const key = `dl-${doc.id}-${stageId}`;
    setDownloadingStageKey(key);
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: doc.id,
          stage: cfg.stage,
          type: cfg.type,
          target_revisi: cfg.target_revisi,
        }),
      });
      if (!res.ok) throw new Error('Gagal men-generate berkas Word (.docx)');

      const blob = await res.blob();
      const disposition = res.headers.get('Content-Disposition');
      let filename = `${cfg.type}_${doc.id}.docx`;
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
      setDownloadingStageKey(null);
    }
  };

  const toggleRow = (id: number) => {
    setExpandedRows(prev => prev.includes(id) ? prev.filter(rowId => rowId !== id) : [...prev, id]);
  };

  useEffect(() => {
    fetch('/api/perizinan')
      .then(res => res.json())
      .then(res => {
        setDocs(res.data || []);
        setLoading(false);
      });
  }, []);

  const stats = {
    total: docs.length,
    ujiAdmin: docs.filter(d => d.status_tahapan === 'Registrasi').length,
    verlap: docs.filter(d => d.status_tahapan === 'Uji Administrasi Selesai').length,
    substansi: docs.filter(d => d.status_tahapan === 'Verlap Selesai').length,
    revisi: docs.filter(d => d.status_tahapan === 'Revisi').length,
    selesai: docs.filter(d => d.status_tahapan === 'Selesai').length,
  };

  const stages = [
    { id: 1, title: '1. Registrasi (MPP)', shortTitle: 'Registrasi (MPP)', statuses: ['Registrasi', 'PROSES'], color: 'slate', icon: FileText, link: '/perizinan/registrasi' },
    { id: 2, title: '2. Uji Admin (DLH)', shortTitle: 'Uji Admin (DLH)', statuses: ['Uji Administrasi'], color: 'teal', icon: ClipboardCheck, link: '/perizinan/uji-administrasi' },
    { id: 3, title: '3. Verlap (DLH)', shortTitle: 'Verlap (DLH)', statuses: ['Verifikasi Lapangan', 'Uji Administrasi Selesai'], color: 'amber', icon: MapPin, link: '/perizinan/verifikasi-lapangan' },
    { id: 4, title: '4. Pemeriksaan (DLH)', shortTitle: 'Pemeriksaan (DLH)', statuses: ['Pemeriksaan Substansi', 'PEMERIKSAAN-SUBSTANSI', 'DIPERIKSA', 'Verlap Selesai'], color: 'indigo', icon: FileText, link: '/perizinan/pemeriksaan-substansi' },
    { id: 5, title: '5. Penyerahan BA Pemeriksaan (MPP)', shortTitle: 'Penyerahan BA (MPP)', statuses: ['Pengembalian BA', 'Dikembalikan / Ditolak'], color: 'rose', icon: RotateCcw, link: '/perizinan/pengembalian' },
    { id: 6, title: '6. Terima Perbaikan (MPP)', shortTitle: 'Terima BA (MPP)', statuses: ['DIKEMBALIKAN'], color: 'emerald', icon: CheckCircle, link: '/perizinan/penerimaan-perbaikan' },
    { id: 7, title: '7. Pemeriksaan Revisi (DLH)', shortTitle: 'Revisi (DLH)', statuses: ['Pemeriksaan Revisi', 'Revisi', 'REVISI', 'Pemeriksaan Selesai', 'Penerimaan Perbaikan'], color: 'blue', icon: FileEdit, link: '/perizinan/pemeriksaan-revisi' },
    { id: 8, title: '8. Penyerahan BA Revisi (MPP)', shortTitle: 'Penyerahan Revisi (MPP)', statuses: ['Pengembalian Revisi'], color: 'rose', icon: RotateCcw, link: '/perizinan/pengembalian' },
    { id: 9, title: '9. Terima Revisi (MPP)', shortTitle: 'Terima Revisi (MPP)', statuses: ['Dikembalikan Revisi'], color: 'emerald', icon: CheckCircle, link: '/perizinan/penerimaan-perbaikan' },
    { id: 10, title: '10. Finalisasi (RPD & SK) (DLH)', shortTitle: 'Finalisasi (DLH)', statuses: ['Penyerahan SK', 'Selesai / SK', 'Selesai', 'Revisi Selesai', 'Penerimaan Revisi', 'Revisi Lanjutan'], color: 'purple', icon: FileText, link: '/perizinan/finalisasi' },
    { id: 11, title: '11. Jilidan Final (MPP)', shortTitle: 'Jilidan (MPP)', statuses: ['Penerimaan Jilidan', 'Menunggu Jilidan'], color: 'orange', icon: FileText, link: '/perizinan/jilidan' },
    { id: 12, title: '12. Arsip (DLH)', shortTitle: 'Arsip (DLH)', statuses: ['Arsip', 'Diarsipkan', 'ARSIP', 'Jilidan Selesai'], color: 'slate', icon: Archive, link: '/perizinan/arsip' },
  ];

  const colorMap: Record<string, any> = {
    slate: { light: 'bg-slate-50', text: 'text-slate-700', solid: 'bg-slate-500', icon: 'text-slate-500', hover: 'hover:text-slate-600', cardBg: 'bg-slate-100', cardText: 'text-slate-600' },
    teal: { light: 'bg-teal-50', text: 'text-teal-700', solid: 'bg-teal-500', icon: 'text-teal-500', hover: 'hover:text-teal-600', cardBg: 'bg-teal-100', cardText: 'text-teal-600' },
    emerald: { light: 'bg-emerald-50', text: 'text-emerald-700', solid: 'bg-emerald-500', icon: 'text-emerald-500', hover: 'hover:text-emerald-600', cardBg: 'bg-emerald-100', cardText: 'text-emerald-600' },
  };

  const groupTabs = [
    { id: 0, title: 'Semua Dokumen', shortTitle: 'Semua', color: 'slate', icon: LayoutDashboard, filterFn: (d: any) => true },
    { id: 2, title: 'Paket Kegiatan', shortTitle: 'Paket', color: 'teal', icon: Layers, filterFn: (d: any) => true },
    { id: 1, title: 'Tabel Arsip Perizinan', shortTitle: 'Arsip', color: 'emerald', icon: Archive, filterFn: (d: any) => true },
  ];

  const [activeGroup, setActiveGroup] = useState<any>(groupTabs[0]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;


  const renderAccordionContent = (d: any) => {
    let fisik: any = {};
    try {
      if (d.arsip_fisik) {
        fisik = typeof d.arsip_fisik === 'string' ? JSON.parse(d.arsip_fisik) : d.arsip_fisik;
        if (typeof fisik === 'string') fisik = JSON.parse(fisik);
      }
    } catch (e) {}

    let huaEkstra: any = {};
    try {
      if (d.penandatangan_hua) {
        huaEkstra = typeof d.penandatangan_hua === 'string' ? JSON.parse(d.penandatangan_hua) : d.penandatangan_hua;
      }
    } catch (e) {}
    const isAmdalnetDoc = !!(huaEkstra?.is_amdalnet || d.keterangan?.includes('Amdalnet'));
    const huaFileUrl = fisik?.urlUjiAdmin || d.file_uji_admin_url || huaEkstra?.file_amdalnet_url || null;

    const nomorRevisiStr = d.nomor_revisi_5 || d.nomor_revisi_4 || d.nomor_revisi_3 || d.nomor_revisi_2 || d.nomor_revisi_1 || d.nomor_revisi;

    const sections = [
      { title: '1. Dokumen Lingkungan Final', number: fisik?.noDokumenCetak, url: fisik?.urlDokumenCetak, status: fisik?.dokumenCetak || fisik?.urlDokumenCetak },
      { title: '2. PKPLH Arsip', number: fisik?.noPkplhArsip || d.nomor_sk, url: fisik?.urlPkplh || fisik?.urlSk, status: fisik?.pkplhArsip || fisik?.urlPkplh || d.nomor_sk },
      { title: '3. BA Uji Administrasi', number: isAmdalnetDoc ? 'AMDALNET' : d.nomor_uji_berkas, url: huaFileUrl, status: d.nomor_uji_berkas || huaFileUrl || isAmdalnetDoc },
      { title: '4. BA Verlap', number: d.nomor_ba_verlap, url: fisik?.urlBaVerlap, status: d.nomor_ba_verlap || fisik?.urlBaVerlap },
      { title: '5. BA Pemeriksaan/Sidang', number: d.nomor_ba_pemeriksaan, url: fisik?.urlBaSidang, status: d.nomor_ba_pemeriksaan || fisik?.urlBaSidang },
      { title: '6. BA Pemeriksaan Revisi', number: nomorRevisiStr, url: fisik?.urlRevisi, status: nomorRevisiStr || fisik?.urlRevisi },
      { title: '7. Surat Permohonan (Awal)', number: fisik?.noSuratPermohonan || d.nomor_surat_permohonan, url: fisik?.urlSuratPermohonan, status: fisik?.suratPermohonan || fisik?.urlSuratPermohonan || d.nomor_surat_permohonan },
      { title: '8. Lembar Registrasi', number: d.nomor_checklist, url: fisik?.urlRegistrasi, status: d.nomor_checklist || fisik?.urlRegistrasi },
      { title: '9. Lembar Pengembalian', number: d.tanggal_pengembalian, url: fisik?.urlPengembalian, status: d.tanggal_pengembalian || fisik?.urlPengembalian },
      { title: '10. Penerimaan Perbaikan / PHP', number: d.nomor_php, url: fisik?.urlPhp, status: d.nomor_php || fisik?.urlPhp },
      { title: '11. Undangan Sidang', number: fisik?.noUndanganSidang, url: fisik?.urlUndanganSidang, status: fisik?.undanganSidang || fisik?.urlUndanganSidang },
      { title: d.jenis_dokumen === 'SPPL' ? '12. Pengesahan SPPL' : '12. Penyusunan RPD', number: d.jenis_dokumen === 'SPPL' ? fisik?.noRpdArsip : d.nomor_risalah, url: fisik?.urlRpd, status: d.nomor_risalah || fisik?.rpdArsip || fisik?.urlRpd },
    ];

    return (
      <div className="bg-slate-50 p-4 rounded-2xl border-2 border-slate-200 shadow-sm text-left">
        <div className="bg-white p-5 rounded-xl border border-slate-200 mb-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
           <div className="space-y-4">
              <div>
                <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-1">Status Tahapan Saat Ini</h4>
                <p className="text-sm font-bold text-slate-900 uppercase">
                  <span className="inline-block px-3 py-1 bg-amber-100 text-amber-800 rounded-lg border border-amber-200 shadow-sm">{d.status_tahapan || '-'}</span>
                </p>
              </div>
              <div>
                <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-1">Nama Pemrakarsa</h4>
                <p className="text-sm font-bold text-slate-900 uppercase">{d.nama_pemrakarsa || '-'}</p>
              </div>
           </div>

           <div className="space-y-4">
              <div>
                <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-1">Lokasi Kegiatan</h4>
                <p className="text-sm font-bold text-slate-900 uppercase">{d.lokasi_kegiatan || '-'}</p>
              </div>
              <div>
                <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-1">Jenis Kegiatan</h4>
                <p className="text-sm font-bold text-slate-900 uppercase">{d.jenis_kegiatan || '-'}</p>
              </div>
           </div>

           <div className="space-y-4">
              <div>
                <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-1">Lokasi Arsip / Lemari</h4>
                <p className="text-sm font-bold text-slate-900">{d.lokasi_arsip || '-'}</p>
              </div>
              <div>
                <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-1">Titik Koordinat (Peta)</h4>
                <p className="text-sm font-bold text-slate-900">{d.latitude && d.longitude ? `${d.latitude}, ${d.longitude}` : '-'}</p>
              </div>
           </div>

           <div className="space-y-4">
              <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-2">Riwayat Tanggal Penting</h4>
              <ul className="space-y-1.5">
                <li className="flex justify-between items-center border-b border-slate-100 pb-1">
                  <span className="text-xs font-bold text-slate-500 uppercase">Tgl Masuk</span>
                  <span className="text-xs font-black text-slate-900 tabular-nums">{d.tanggal_masuk_dokumen || '-'}</span>
                </li>
                <li className="flex justify-between items-center border-b border-slate-100 pb-1">
                  <span className="text-xs font-bold text-slate-500 uppercase">Tgl Uji Admin</span>
                  <span className="text-xs font-black text-slate-900 tabular-nums">{d.tanggal_uji_berkas || '-'}</span>
                </li>
                <li className="flex justify-between items-center border-b border-slate-100 pb-1">
                  <span className="text-xs font-bold text-slate-500 uppercase">Tgl Verlap</span>
                  <span className="text-xs font-black text-slate-900 tabular-nums">{d.tanggal_verlap || d.tanggal_ba_verlap || '-'}</span>
                </li>
                <li className="flex justify-between items-center border-b border-slate-100 pb-1">
                  <span className="text-xs font-bold text-slate-500 uppercase">Tgl Sidang</span>
                  <span className="text-xs font-black text-slate-900 tabular-nums">{d.tanggal_pemeriksaan || d.tanggal_ba_pemeriksaan || '-'}</span>
                </li>
              </ul>
           </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sections.map(s => (
             <div key={s.title} className={`p-4 rounded-xl border ${s.status ? 'bg-emerald-50 border-emerald-200' : 'bg-white border-slate-200'}`}>
                <div className="flex items-start gap-3">
                   <div className="mt-0.5">{s.status ? <CheckCircle size={16} className="text-emerald-600"/> : <CircleDashed size={16} className="text-slate-300"/>}</div>
                   <div className="flex-1">
                      <p className="text-xs font-black uppercase text-slate-800 leading-tight mb-2">{s.title}</p>
                      <div className="bg-white/60 px-2 py-1.5 rounded border border-slate-200/60 min-h-7 flex items-center justify-between gap-2">
                         {s.number ? (
                           <>
                             <p className="text-xs font-bold text-slate-700 uppercase break-all">{s.number}</p>
                             <button
                               type="button"
                               onClick={(e) => handleCopyText(s.number, `acc-${d.id}-${s.title}`, e)}
                               className="shrink-0 p-1.5 rounded hover:bg-slate-200 text-slate-500 hover:text-slate-900 transition-colors"
                               title="Salin Nomor"
                               aria-label="Salin Nomor"
                             >
                               {copiedKey === `acc-${d.id}-${s.title}` ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                             </button>
                           </>
                         ) : (
                           <p className="text-xs font-bold text-slate-400 uppercase">BELUM ADA NOMOR</p>
                         )}
                      </div>
                      
                      <div className="mt-3 pt-3 border-t border-slate-200/50">
                        {s.url ? (
                          <a href={s.url} onClick={e => e.stopPropagation()} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-black bg-emerald-100 text-emerald-800 px-3 py-1.5 rounded-lg hover:bg-emerald-200 transition-colors border border-emerald-200 shadow-sm w-fit">
                             <FileText size={12}/> LIHAT DOKUMEN
                          </a>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200 w-fit">
                             <FileText size={12}/> BELUM UPLOAD
                          </span>
                        )}
                      </div>
                   </div>
                </div>
             </div>
          ))}
        </div>
      </div>
    );
  };



  if (loading) {
    return <LottieLoader size={150} text="MEMUAT DATA..." />;
  }

  const getStageForStatus = (status: string, d?: any) => {
    if (d && d.nomor_sk && !['Arsip', 'Diarsipkan', 'ARSIP', 'Jilidan Selesai', 'Penerimaan Jilidan'].includes(status)) {
      return stages.find(s => s.id === 11) || stages[10];
    }
    return stages.find(s => s.statuses.includes(status)) || stages[1]; // default to Uji Admin if not found
  };

  const getEffectiveStage = (d: any) => {
    const statusStage = getStageForStatus(d?.status_tahapan, d);
    if (!d) return statusStage;
    const fisik = parseJsonObject(d.arsip_fisik);
    let highestNumberedId = 0;
    for (const stage of stages) {
      if (getStageDocNumber(d, stage.id)) {
        highestNumberedId = Math.max(highestNumberedId, stage.id);
      }
    }
    if (d.tanggal_penerimaan_jilidan || fisik?.dokumenCetak || fisik?.urlDokumenCetak) {
      highestNumberedId = Math.max(highestNumberedId, 11);
    }
    if (fisik?.pkplhArsip || fisik?.urlPkplh) {
      highestNumberedId = Math.max(highestNumberedId, 12);
    }
    const effectiveId = Math.max(statusStage.id, highestNumberedId);
    return stages.find(s => s.id === effectiveId) || statusStage;
  };

  // Filter docs based on active group
  const activeDocs = docs.filter(d => {
    const matchesGroup = activeGroup.filterFn(d);
    if (!matchesGroup) return false;
    
    if (filterTahun && String(d.tahun) !== String(filterTahun)) return false;
    if (filterJenis && d.jenis_dokumen !== filterJenis) return false;
    
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const matchNama = d.nama_kegiatan?.toLowerCase().includes(query);
      const matchLokasi = d.lokasi_kegiatan?.toLowerCase().includes(query);
      const matchTanggal = d.tanggal_masuk_dokumen?.toLowerCase().includes(query) || d.created_at?.toLowerCase().includes(query);
      const matchPemrakarsa = d.nama_pemrakarsa?.toLowerCase().includes(query);
      const matchNomor = [
        d.no_urut ? `#${d.no_urut}` : '',
        d.nomor_checklist,
        d.nomor_surat_permohonan,
        d.nomor_registrasi_amdalnet,
        d.nomor_uji_berkas,
        d.nomor_ba_verlap,
        d.nomor_ba_pemeriksaan,
        d.nomor_php,
        d.nomor_php1,
        d.nomor_php2,
        d.nomor_php3,
        d.nomor_php4,
        d.nomor_revisi,
        d.nomor_revisi_1,
        d.nomor_revisi_2,
        d.nomor_revisi_3,
        d.nomor_revisi_4,
        d.nomor_revisi_5,
        d.nomor_risalah,
        d.nomor_sk,
      ].some(val => val && String(val).toLowerCase().includes(query));
      
      if (!matchNama && !matchLokasi && !matchTanggal && !matchPemrakarsa && !matchNomor) return false;
    }
    
    return true;
  });

  const handleExportExcel = async () => {
    const XLSX = await import('xlsx');
    const dataToExport = activeDocs.map((d, index) => {
      let fisik: any = {};
      try {
        if (d.arsip_fisik) {
          fisik = typeof d.arsip_fisik === 'string' ? JSON.parse(d.arsip_fisik) : d.arsip_fisik;
          if (typeof fisik === 'string') fisik = JSON.parse(fisik);
        }
      } catch(e) {}
      
      return {
        "NO": index + 1,
        "TAHUN": d.tahun || '-',
        "NO URUT": d.no_urut || d.id,
        "NAMA PEMRAKARSA": d.nama_pemrakarsa || '-',
        "NAMA KEGIATAN": d.nama_kegiatan || '-',
        "JENIS KEGIATAN": d.jenis_kegiatan || '-',
        "LOKASI KEGIATAN": d.lokasi_kegiatan || '-',
        "JENIS DOKUMEN": d.jenis_dokumen || '-',
        "STATUS TAHAPAN": d.status_tahapan || '-',
        "TANGGAL MASUK": d.tanggal_masuk_dokumen || '-',
        "TANGGAL UJI ADMIN": d.tanggal_uji_berkas || '-',
        "TANGGAL VERLAP": d.tanggal_verlap || d.tanggal_ba_verlap || '-',
        "TANGGAL SIDANG": d.tanggal_pemeriksaan || d.tanggal_ba_pemeriksaan || '-',
        "NOMOR SURAT PERMOHONAN": d.nomor_surat_permohonan || '-',
        "NOMOR CHECKLIST / REGISTRASI": d.nomor_checklist || '-',
        "NOMOR BA UJI": d.nomor_uji_berkas || '-',
        "NOMOR BA VERLAP": d.nomor_ba_verlap || '-',
        "NOMOR BA SIDANG": d.nomor_ba_pemeriksaan || '-',
        "NOMOR PHP 1": d.nomor_php || '-',
        "NOMOR PHP LANJUTAN": [d.nomor_php1, d.nomor_php2, d.nomor_php3, d.nomor_php4].filter(Boolean).join(', ') || '-',
        "NOMOR BA REVISI": [d.nomor_revisi_1 || d.nomor_revisi, d.nomor_revisi_2, d.nomor_revisi_3, d.nomor_revisi_4, d.nomor_revisi_5].filter(Boolean).join(', ') || '-',
        "NOMOR RISALAH (RPD)": d.nomor_risalah || '-',
        "TANGGAL RISALAH": d.tanggal_risalah || '-',
        "NOMOR SK / PKPLH": d.nomor_sk || '-',
        "TANGGAL SK": d.tanggal_penyerahan_sk || '-',
        "LOKASI ARSIP": d.lokasi_arsip || fisik?.lokasiArsip || '-',
        "KOORDINAT": (d.latitude && d.longitude) ? `${d.latitude}, ${d.longitude}` : '-'
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Arsip Perizinan");
    
    const fileName = `Laporan_Arsip_Perizinan_${new Date().toISOString().split('T')[0]}.xlsx`;
    XLSX.writeFile(workbook, fileName);
  };
  // Normalisasi nama kegiatan agar perbedaan spasi, tanda baca, dan embel-embel jenis dokumen otomatis tergabung.
  const normalizePaketKey = (name?: string) =>
    (name || '')
      .toLowerCase()
      .replace(/\((pertek|rintek|ukl-upl|amdal|sppl)[^)]*\)/gi, ' ')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim() || 'tanpa-judul';

  const paketGroups = (() => {
    const map = new Map<string, { key: string; title: string; pemrakarsa: string; isManual: boolean; docs: Dokumen[] }>();
    for (const d of activeDocs) {
      const manualName = typeof d.paket_nama === 'string' ? d.paket_nama.trim() : '';
      const key = manualName ? `manual:${manualName.toLowerCase()}` : `auto:${normalizePaketKey(d.nama_kegiatan)}`;
      const existing = map.get(key);
      if (existing) {
        existing.docs.push(d);
      } else {
        map.set(key, {
          key,
          title: manualName || d.nama_kegiatan || 'Kegiatan Tanpa Judul',
          pemrakarsa: d.nama_pemrakarsa || '-',
          isManual: Boolean(manualName),
          docs: [d],
        });
      }
    }
    return Array.from(map.values());
  })();

  const togglePaket = (key: string) => {
    setExpandedPakets(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);
  };

  const refreshDocs = async () => {
    const res = await fetch('/api/perizinan');
    if (res.ok) {
      const json = await res.json();
      setDocs(json.data || []);
    }
  };

  const handleSavePaket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paketNameInput.trim() || selectedDocIdsForPaket.length === 0) return;
    setSavingPaket(true);
    try {
      const res = await fetch('/api/perizinan', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: selectedDocIdsForPaket, paket_nama: paketNameInput.trim() }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Gagal menyimpan paket');
      }
      await refreshDocs();
      setIsPaketModalOpen(false);
      setPaketNameInput('');
      setSelectedDocIdsForPaket([]);
      setPaketSearchQuery('');
      setActiveGroup(groupTabs[1]);
    } catch (err: any) {
      appAlert(err.message);
    } finally {
      setSavingPaket(false);
    }
  };

  const handleDetachFromPaket = async (docId: number) => {
    const res = await fetch('/api/perizinan', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: [docId], paket_nama: null }),
    });
    if (res.ok) refreshDocs();
  };

  // Pagination
  const isPaketView = activeGroup.id === 2;
  const totalPages = Math.ceil((isPaketView ? paketGroups.length : activeDocs.length) / itemsPerPage);
  const paginatedDocs = activeDocs.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  const paginatedPakets = paketGroups.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  return (
    <div className="max-w-7xl mx-auto py-8 space-y-8 pb-20 px-4">
      
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs text-slate-900 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-12 h-12 shrink-0 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-xs">
              <LayoutDashboard size={24} />
            </div>
            <div className="min-w-0">
              <h2 className="text-xl md:text-2xl font-black tracking-tight text-slate-900 leading-tight">Dashboard Perizinan</h2>
              <p className="text-xs sm:text-sm text-slate-600 font-medium mt-0.5">Ringkasan aktivitas dan pergerakan dokumen lingkungan hidup.</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            <div className="bg-emerald-50 px-3.5 min-h-[42px] rounded-xl border border-emerald-200 flex items-center text-xs font-bold tabular-nums text-emerald-900 whitespace-nowrap">
              Total {stats.total} Dokumen
            </div>
            <Link href="/perizinan/registrasi" className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 min-h-[42px] rounded-xl text-xs font-bold shadow-xs transition-colors flex items-center gap-1.5 whitespace-nowrap">
              <Plus size={16} /> Berkas Baru
            </Link>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex items-center flex-wrap gap-2.5">
          <Link href="/perizinan/arus" target="_blank" className="bg-white hover:bg-slate-50 text-slate-800 px-3.5 min-h-[40px] rounded-xl text-xs font-bold border border-slate-200 transition-colors flex items-center gap-1.5 whitespace-nowrap">
            <Search size={15} /> Portal Lacak Arus
          </Link>
          <Link href="/perizinan/checklist-mandiri" className="bg-white hover:bg-slate-50 text-slate-800 px-3.5 min-h-[40px] rounded-xl text-xs font-bold border border-slate-200 transition-colors flex items-center gap-1.5 whitespace-nowrap">
            <ClipboardCheck size={15} /> Checklist Mandiri
          </Link>
          <Link href="/perizinan/nota-dinas" className="bg-white hover:bg-slate-50 text-slate-800 px-3.5 min-h-[40px] rounded-xl text-xs font-bold border border-slate-200 transition-colors flex items-center gap-1.5 whitespace-nowrap">
            <FileText size={15} /> Nota Dinas
          </Link>
        </div>
      </div>

      {/* 3 Group Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {groupTabs.map((group) => {
          const theme = colorMap[group.color];
          const Icon = group.icon;
          const isActive = activeGroup.id === group.id;

          return (
            <button 
              type="button"
              onClick={() => { setActiveGroup(group); setCurrentPage(1); }}
              key={group.id} 
              className={`p-3.5 rounded-xl border transition-colors flex flex-row items-center justify-center gap-3 cursor-pointer w-full min-h-[60px] ${
                isActive 
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs' 
                  : 'bg-white border-slate-200 hover:bg-slate-50 hover:border-slate-300'
              }`}
            >
              <div className={`w-10 h-10 shrink-0 rounded-lg border flex items-center justify-center ${
                isActive ? 'bg-white text-emerald-700 border-white' : `${theme.cardBg} ${theme.cardText} border-slate-200`
              }`}>
                <Icon size={18} />
              </div>
              <p className={`text-sm font-bold tracking-wide text-left ${isActive ? 'text-white' : 'text-slate-800'}`}>
                {group.title}
              </p>
            </button>
          );
        })}
      </div>

      {/* Dynamic Data Table (NeoBrutalism) */}
      <div className="bg-white border border-slate-200 shadow-lg rounded-3xl overflow-hidden mt-8">
        <div className="bg-slate-100 border-b border-slate-200 p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 bg-white rounded-xl border border-slate-200 flex items-center justify-center shadow-sm shrink-0">
                {(() => {
                  const ActiveIcon = activeGroup.icon;
                  return <ActiveIcon size={20} className="text-slate-900" />;
                })()}
              </div>
              <div className="min-w-0">
                <h3 className="text-lg sm:text-xl font-black text-slate-900 uppercase leading-tight">
                  {activeGroup.id === 1 ? 'Daftar Arsip Perizinan' : isPaketView ? 'Paket Kegiatan Perizinan' : 'Daftar Semua Dokumen'}
                </h3>
                <p className="text-xs sm:text-sm font-bold text-slate-500 mt-0.5">
                  {isPaketView
                    ? `${paketGroups.length} paket kegiatan (${activeDocs.length} dokumen)`
                    : `${activeDocs.length} dokumen ${activeGroup.id === 0 && !searchQuery ? 'keseluruhan' : 'ditemukan'}`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap shrink-0">
              {isPaketView && (
                <button
                  type="button"
                  onClick={() => setIsPaketModalOpen(true)}
                  className="bg-teal-600 hover:bg-teal-700 text-white px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-2 transition-all shadow-sm border border-teal-700 whitespace-nowrap"
                >
                  <Plus size={16} /> Buat / Gabung Paket
                </button>
              )}
              <button 
                type="button"
                onClick={handleExportExcel}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-2 transition-all shadow-sm border border-emerald-700 whitespace-nowrap"
              >
                <Download size={16} /> Ekspor Excel
              </button>
            </div>
          </div>

          <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5 pt-3 border-t border-slate-200/80">
            <select 
              value={filterTahun}
              onChange={(e) => { setFilterTahun(e.target.value); setCurrentPage(1); }}
              className="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-bold text-slate-700 focus:outline-none focus:border-emerald-500 cursor-pointer shadow-xs shrink-0"
            >
              <option value="">Semua Tahun</option>
              <option value="2026">2026</option>
              <option value="2025">2025</option>
              <option value="2024">2024</option>
            </select>

            <select 
              value={filterJenis}
              onChange={(e) => { setFilterJenis(e.target.value); setCurrentPage(1); }}
              className="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-bold text-slate-700 focus:outline-none focus:border-emerald-500 cursor-pointer shadow-xs md:max-w-[260px] truncate"
            >
              <option value="">Semua Jenis</option>
              <option value="SPPL">SPPL</option>
              <option value="UKL-UPL">UKL-UPL</option>
              <option value="AMDAL">AMDAL</option>
              <option value="PERTEK AIR LIMBAH">Standar Teknis Pemenuhan Baku Mutu Air Limbah</option>
              <option value="PERTEK EMISI">Standar Teknis Pemenuhan Baku Mutu Emisi</option>
              <option value="KAJIAN TEKNIS AIR LIMBAH">Kajian Teknis Pemenuhan Baku Mutu Air Limbah</option>
              <option value="KAJIAN TEKNIS EMISI">Kajian Teknis Pemenuhan Baku Mutu Emisi</option>
              <option value="RINTEK LB3">Rintek LB3</option>
            </select>

            <div className="relative flex-1 min-w-0">
              <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input 
                type="text" 
                placeholder="Cari kegiatan, pemrakarsa, nomor surat/SK..." 
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                className="w-full bg-white border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-sm font-bold text-slate-900 focus:outline-none focus:border-emerald-500 shadow-xs transition-colors"
              />
            </div>
          </div>
        </div>
        
        <div className="overflow-x-auto">
          {isPaketView ? (
            // MODE PAKET KEGIATAN (1 baris per nama kegiatan)
            <table className="w-full text-left">
              <thead className="bg-white border-b border-slate-200">
                <tr>
                  <th className="px-6 py-4 font-black text-slate-900 uppercase text-xs border-r-2 border-slate-200 w-36">Jumlah Berkas</th>
                  <th className="px-6 py-4 font-black text-slate-900 uppercase text-xs border-r-2 border-slate-200">Nama Kegiatan &amp; Jenis Izin</th>
                  <th className="px-6 py-4 font-black text-slate-900 uppercase text-xs border-r-2 border-slate-200">Pemrakarsa</th>
                  <th className="px-6 py-4 font-black text-slate-900 uppercase text-xs text-center w-28">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {paginatedPakets.length > 0 ? (
                  paginatedPakets.map((paket) => {
                    const isOpen = expandedPakets.includes(paket.key);
                    const jenisList = Array.from(new Set(paket.docs.map((d: any) => d.jenis_dokumen).filter(Boolean)));
                    const tahunList = Array.from(new Set(paket.docs.map((d: any) => d.tahun).filter(Boolean)));
                    return (
                      <React.Fragment key={paket.key}>
                        <tr onClick={() => togglePaket(paket.key)} className="hover:bg-slate-50 transition-colors cursor-pointer group">
                          <td className="px-6 py-4 border-r-2 border-slate-200">
                            <div className="flex items-center gap-2">
                              <span className="bg-teal-100 text-teal-800 font-black px-2.5 py-1 rounded-lg border border-teal-200 text-xs">
                                {paket.docs.length} Berkas
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4 border-r-2 border-slate-200">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-black text-slate-900 text-sm uppercase">{paket.title}</p>
                              {paket.isManual && (
                                <span className="text-xs font-black uppercase bg-amber-100 text-amber-800 border border-amber-200 px-2 py-0.5 rounded">
                                  Paket Manual
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                              {jenisList.map((j: any) => (
                                <span key={String(j)} className="text-xs font-black uppercase bg-slate-100 text-slate-700 border border-slate-200 px-2 py-0.5 rounded">
                                  {String(j)}
                                </span>
                              ))}
                              {tahunList.length > 0 && (
                                <span className="text-xs font-bold text-slate-500 ml-1 tabular-nums">
                                  ({tahunList.join(', ')})
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4 border-r-2 border-slate-200 font-bold text-slate-700 text-sm uppercase">
                            {paket.pemrakarsa}
                          </td>
                          <td className="px-6 py-4 text-center">
                            <button
                              type="button"
                              aria-label="Buka paket kegiatan"
                              onClick={(e) => { e.stopPropagation(); togglePaket(paket.key); }}
                              className="w-11 h-11 mx-auto rounded-lg bg-slate-100 hover:bg-teal-100 hover:text-teal-800 flex items-center justify-center border border-slate-200 transition-colors"
                            >
                              {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                            </button>
                          </td>
                        </tr>
                        {isOpen && (
                          <tr className="bg-slate-50 border-b-2 border-slate-200">
                            <td colSpan={4} className="p-5">
                              <div className="space-y-2.5">
                                {paket.docs.map((d: any) => (
                                  <div key={d.id} className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
                                    <div className="space-y-1.5 min-w-0 flex-1">
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <span className="shrink-0 bg-emerald-100 text-emerald-800 font-black px-2 py-0.5 rounded border border-emerald-200 text-xs">
                                          #{String(d.no_urut || d.id).padStart(3, '0')} / {d.tahun || '2026'}
                                        </span>
                                        <span className="bg-slate-100 text-slate-800 font-black px-2 py-0.5 rounded border border-slate-200 text-xs uppercase">
                                          {d.jenis_dokumen || '-'}
                                        </span>
                                      </div>
                                      <div className="text-xs font-black text-teal-700 uppercase">
                                        {d.status_tahapan || 'Registrasi'}
                                      </div>
                                      <p className="text-xs font-bold text-slate-700 uppercase leading-relaxed">{d.nama_kegiatan}</p>
                                    </div>
                                    <div className="flex items-center gap-2 flex-wrap md:flex-nowrap shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => { setSelectedDoc(d); setIsActionModalOpen(true); }}
                                        className="bg-teal-600 hover:bg-teal-700 text-white text-xs font-black px-3 py-2 rounded-lg transition-colors uppercase whitespace-nowrap"
                                      >
                                        Kelola Tahap
                                      </button>
                                      <Link
                                        href={`/perizinan/cetak/${d.id}`}
                                        className="bg-amber-400 hover:bg-amber-300 text-slate-900 text-xs font-black px-3 py-2 rounded-lg border border-amber-500/30 flex items-center gap-1 uppercase whitespace-nowrap"
                                        title="Detail Lengkap & Pusat Cetak"
                                      >
                                        <FileText size={13} /> Detail
                                      </Link>
                                      <Link
                                        href={`/perizinan/arsip/${d.id}`}
                                        className="bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-black px-3 py-2 rounded-lg border border-slate-200 uppercase whitespace-nowrap"
                                      >
                                        Arsip
                                      </Link>
                                      {d.paket_nama && (
                                        <button
                                          type="button"
                                          onClick={() => handleDetachFromPaket(d.id)}
                                          className="bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold px-2.5 py-2 rounded-lg border border-rose-200 whitespace-nowrap"
                                          title="Keluarkan dari paket manual"
                                        >
                                          Pisahkan
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={4} className="px-6 py-12 text-center text-slate-500 font-bold bg-slate-50">
                      Tidak ada paket kegiatan ditemukan.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          ) : activeGroup.id === 0 ? (
            // TABEL SEMUA DOKUMEN
            <table className="w-full text-left">
              <thead className="bg-slate-50/70 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5 font-bold text-slate-700 text-xs uppercase tracking-wider">No Urut / Thn</th>
                  <th className="px-5 py-3.5 font-bold text-slate-700 text-xs uppercase tracking-wider">Nama Kegiatan</th>
                  <th className="px-5 py-3.5 font-bold text-slate-700 text-xs uppercase tracking-wider">Pemrakarsa</th>
                  <th className="px-5 py-3.5 font-bold text-slate-700 text-xs uppercase tracking-wider">Tanggal Masuk</th>
                  <th className="px-5 py-3.5 font-bold text-slate-700 text-xs uppercase tracking-wider text-center w-36">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {activeDocs.length > 0 ? (
                  paginatedDocs.map((d) => {
                    const fisik = parseJsonObject(d.arsip_fisik);
                    const huaEkstra = parseJsonObject(d.penandatangan_hua);
                    const isAmdalnet = !!(huaEkstra?.is_amdalnet || d.keterangan?.includes('Amdalnet'));
                    return (
                    <React.Fragment key={d.id}>
                    <tr onClick={() => toggleRow(d.id)} className="hover:bg-slate-50 transition-colors cursor-pointer group">
                      <td className="px-5 py-4">
                        <span className="bg-emerald-50 text-emerald-800 font-mono font-bold tabular-nums px-2.5 py-1 rounded-md border border-emerald-200 text-xs">
                          #{d.no_urut || d.id}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900 text-sm leading-snug uppercase">{d.nama_kegiatan}</p>
                        <p className="text-xs font-medium text-slate-500 mt-0.5">{d.jenis_dokumen}</p>
                      </td>
                      <td className="px-5 py-4 font-medium text-slate-700 text-sm">
                          {d.nama_pemrakarsa || '-'}
                        </td>
                      <td className="px-5 py-4 font-medium text-slate-700 text-sm tabular-nums">
                        {d.tanggal_masuk_dokumen}
                      </td>
                      <td className="px-5 py-4 text-center">
                        <div className="flex justify-center items-center gap-2">
                          <button 
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedDoc(d);
                              setIsActionModalOpen(true);
                            }}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 min-h-[42px] rounded-xl transition-colors uppercase"
                          >
                            Buka
                          </button>
                          <Link 
                            onClick={(e) => e.stopPropagation()}
                            href={`/perizinan/cetak/${d.id}`}
                            className="bg-orange-50 hover:bg-orange-100 text-orange-800 text-xs font-bold px-3.5 min-h-[42px] rounded-xl border border-orange-200 transition-colors flex items-center gap-1.5 uppercase whitespace-nowrap"
                            title="Detail Lengkap & Pusat Cetak"
                          >
                            <FileText size={14} /> Detail
                          </Link>
                          <button type="button" aria-label="Lihat detail progress" className="w-[42px] h-[42px] shrink-0 rounded-xl bg-slate-100 flex items-center justify-center group-hover:bg-sky-50 group-hover:text-sky-700 transition-colors border border-slate-200">
                            {expandedRows.includes(d.id) ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                          </button>
                        </div>
                      </td>
                    </tr>
                    {expandedRows.includes(d.id) && (() => {
                        const statusStage = getStageForStatus(d.status_tahapan, d);
                        const effectiveStage = getEffectiveStage(d);
                        const activeStageLabel = effectiveStage.id > statusStage.id
                          ? effectiveStage.shortTitle.replace(' (MPP)', '').replace(' (DLH)', '')
                          : (d.status_tahapan === 'Pengembalian BA' ? 'MENUNGGU PENYERAHAN BA OLEH MPP' : d.status_tahapan === 'Pengembalian Revisi' ? 'MENUNGGU PENYERAHAN BA REVISI OLEH MPP' : d.status_tahapan === 'DIKEMBALIKAN' ? 'MENUNGGU TERIMA PERBAIKAN BA OLEH MPP' : d.status_tahapan === 'Dikembalikan Revisi' ? 'MENUNGGU TERIMA PERBAIKAN REVISI OLEH MPP' : d.status_tahapan || 'Registrasi');
                        return (
                        <tr className="bg-slate-50 border-b border-slate-200 cursor-default" onClick={e => e.stopPropagation()}>
                            <td colSpan={5} className="p-6 max-w-0">
                                <div className="w-full mx-auto overflow-x-auto overflow-y-hidden pb-16">
                                  <h4 className="text-xs font-bold text-slate-600 mb-8 text-center sticky left-0">Progress Dokumen (Tahapan Aktif: {activeStageLabel})</h4>
                                  <div className="flex items-center justify-between relative mt-4 mb-4 min-w-[1150px]">
                                      <div className="absolute left-4 right-4 top-1/2 -translate-y-1/2 h-1.5 bg-slate-200 rounded-full z-0"></div>
                                      <div className="absolute left-4 top-1/2 -translate-y-1/2 h-1.5 bg-emerald-500 rounded-full z-0 transition-all duration-300" style={{ width: `${Math.min(100, ((effectiveStage.id - 1) / 11) * 100)}%` }}></div>
                                      
                                      {stages.map(stageData => {
                                          const stepId = stageData.id;
                                          const currentStageId = effectiveStage.id;
                                          
                                          let hasData = false;
                                          if (stepId === 1) hasData = true;
                                          if (stepId === 2) hasData = !!(d.nomor_uji_berkas || d.tanggal_uji_berkas || fisik?.urlUjiAdmin || d.file_uji_admin_url || huaEkstra?.file_amdalnet_url || isAmdalnet);
                                          if (stepId === 3) hasData = !!(d.nomor_ba_verlap || d.tanggal_verlap || d.tanggal_ba_verlap || fisik?.urlBaVerlap);
                                          if (stepId === 4) hasData = !!(d.nomor_ba_pemeriksaan || d.tanggal_pemeriksaan || fisik?.urlBaSidang);
                                          if (stepId === 5) hasData = !!(d.tanggal_pengembalian || fisik?.urlPengembalian);
                                          if (stepId === 6) hasData = !!(d.nomor_php || d.tanggal_php_1 || d.nomor_php1 || d.tanggal_php || fisik?.urlPhp);
                                          if (stepId === 7) hasData = !!(d.nomor_revisi || d.nomor_revisi_1 || d.tanggal_revisi_1 || d.tanggal_revisi || fisik?.urlRevisi);
                                          if (stepId === 8) hasData = !!(d.tanggal_pengembalian_1 || d.tanggal_pengembalian_2);
                                          if (stepId === 9) hasData = !!(d.nomor_php_1 || d.nomor_php_2 || d.nomor_php1 || d.tanggal_php_2);
                                          if (stepId === 10) hasData = !!(d.nomor_risalah || d.nomor_sk || fisik?.rpdArsip || fisik?.urlRpd);
                                          if (stepId === 11) hasData = !!(d.tanggal_penerimaan_jilidan || fisik?.dokumenCetak || fisik?.urlDokumenCetak);
                                          if (stepId === 12) hasData = !!(fisik?.pkplhArsip || fisik?.urlPkplh);

                                          const isPast = currentStageId > stepId;
                                          const isCurrent = currentStageId === stepId;
                                          const isSkipped = isPast && !hasData;
                                          
                                          return (
                                              <div key={stepId} className="relative z-10 flex flex-col items-center gap-2 group flex-1" title={isSkipped ? 'Dilewati / Belum ada data' : ''}>
                                                  <div className={`w-10 h-10 rounded-full flex items-center justify-center border ${
                                                    isCurrent ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm ring-4 ring-emerald-200' : 
                                                    isSkipped ? 'border-slate-200 bg-slate-200 text-slate-400' :
                                                    isPast ? 'border-sky-600 bg-sky-600 text-white' : 
                                                    'border-slate-200 bg-white text-slate-400'
                                                  } transition-colors`}>
                                                      {stageData && <stageData.icon size={16} />}
                                                  </div>
                                                  <div className={`absolute top-12 text-center text-xs w-24 leading-tight font-bold flex flex-col items-center gap-1 ${
                                                    isCurrent ? 'text-emerald-700' : 
                                                    isSkipped ? 'text-slate-400' :
                                                    isPast ? 'text-slate-700' : 
                                                    'text-slate-400'
                                                  }`}>
                                                      <span>{stageData?.shortTitle?.replace(' (MPP)', '').replace(' (DLH)', '')}</span>
                                                      <span className={`text-xs px-1.5 py-0.5 rounded leading-none border ${stageData?.shortTitle?.includes('(MPP)') ? 'bg-sky-50 text-sky-700 border-sky-200' : 'bg-orange-50 text-orange-700 border-orange-200'}`}>
                                                          {stageData?.shortTitle?.includes('(MPP)') ? 'MPP' : 'DLH'}
                                                      </span>
                                                  </div>
                                              </div>
                                          );
                                      })}
                                  </div>
                                </div>
                            </td>
                        </tr>
                        );
                    })()}
                    </React.Fragment>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-slate-500 font-bold bg-slate-50">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <CircleDashed size={32} className="text-slate-300" />
                        <p>Tidak ada dokumen di tahap ini.</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          ) : (
            // TABEL ARSIP PERIZINAN
            <table className="w-full text-left">
              <thead className="bg-white border-b border-slate-200">
                <tr>
                  <th className="px-6 py-4 font-black text-slate-900 uppercase text-xs border-r-2 border-slate-200 w-32">NO URUT</th>
                  <th className="px-6 py-4 font-black text-slate-900 uppercase text-xs border-r-2 border-slate-200">Nama Kegiatan</th>
                  <th className="px-6 py-4 font-black text-slate-900 uppercase text-xs border-r-2 border-slate-200 w-40">Tanggal Masuk</th>
                  
                  <th className="px-6 py-4 font-black text-slate-900 uppercase text-xs text-center w-32">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {activeDocs.length > 0 ? (
                  paginatedDocs.map((d) => (
                    <React.Fragment key={d.id}>
                      <tr onClick={() => toggleRow(d.id)} className="hover:bg-slate-50 transition-colors cursor-pointer group">
                        <td className="px-6 py-4 border-r-2 border-slate-200">
                          <div className="flex items-center gap-2">
                            <button type="button" aria-label="Lihat detail progress" className="w-11 h-11 shrink-0 rounded-full bg-slate-200 flex items-center justify-center group-hover:bg-emerald-200 group-hover:text-emerald-700 transition-colors">
                              {expandedRows.includes(d.id) ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                            </button>
                            <span className="bg-emerald-100 text-emerald-800 font-black px-2 py-1 rounded border border-emerald-200 text-xs shadow-sm">
                              #{String(d.no_urut || d.id).padStart(3, '0')} / {d.tahun || '2026'}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4 border-r-2 border-slate-200">
                          <p className="font-bold text-slate-900 text-sm uppercase">{d.nama_kegiatan}</p>
                          <p className="text-xs font-bold text-slate-600 uppercase mt-1 flex items-center gap-2">
                             <span className="bg-slate-200 px-1.5 py-0.5 rounded border border-slate-300">{d.jenis_dokumen}</span> 
                             
                          </p>
                        </td>
                        <td className="px-6 py-4 font-bold text-slate-700 text-sm border-r-2 border-slate-200">
                          {d.tanggal_masuk_dokumen || '-'}
                        </td>
                        
                        <td className="px-6 py-4 text-center">
                          <div className="flex flex-col gap-2">
                            <Link 
                              href={`/perizinan/arsip/${d.id}`}
                              onClick={e => e.stopPropagation()}
                              className="bg-emerald-400 hover:bg-emerald-300 text-slate-900 text-xs font-black px-4 py-2 rounded-lg border border-slate-200 shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all flex items-center justify-center gap-1 uppercase"
                              title="Buka Detail Arsip"
                            >
                              <Info size={14} /> Detail
                            </Link>
                            <Link 
                              href={`/perizinan/cetak/${d.id}`}
                              onClick={e => e.stopPropagation()}
                              className="bg-amber-400 hover:bg-amber-300 text-slate-900 text-xs font-black px-4 py-2 rounded-lg border border-slate-200 shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all flex items-center justify-center gap-1 uppercase whitespace-nowrap"
                              title="Detail Lengkap & Pusat Cetak"
                            >
                              <FileText size={14} /> Detail
                            </Link>
                          </div>
                        </td>
                      </tr>
                      {expandedRows.includes(d.id) && (
                        <tr className="bg-slate-50 border-b-2 border-slate-200">
                          <td colSpan={4} className="p-4 border-r-2 border-l-2 border-slate-200">
                            {renderAccordionContent(d)}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="px-6 py-12 text-center text-slate-500 font-bold bg-slate-50">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Archive size={32} className="text-slate-300" />
                        <p>Tidak ada arsip perizinan.</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="bg-slate-100 border-t-4 border-slate-200 p-6 flex items-center justify-between">
            <span className="text-sm font-black text-slate-700 uppercase">
              Halaman {currentPage} dari {totalPages}
            </span>
            <div className="flex gap-4">
              <button 
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-black uppercase shadow-md hover:-translate-y-1 hover:shadow-md disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-md transition-all"
              >
                Sebelumnya
              </button>
              <button 
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 border border-emerald-700 rounded-xl text-sm font-black text-white uppercase shadow-md hover:-translate-y-1 hover:shadow-md disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-md transition-all"
              >
                Selanjutnya
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal Pilih Tahapan */}
      {isActionModalOpen && selectedDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm transition-opacity">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col border border-slate-200 overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="px-6 py-4 border-b border-slate-200 bg-emerald-50 flex justify-between items-center gap-4">
              <div>
                <h3 className="font-black text-slate-900 text-lg uppercase tracking-wide flex items-center gap-2">
                  <LayoutDashboard size={20} className="text-emerald-600" /> BUKA TAHAPAN DOKUMEN
                </h3>
                <p className="text-xs font-bold text-slate-500 mt-1 uppercase">#{selectedDoc.no_urut || selectedDoc.id} - {selectedDoc.nama_kegiatan}</p>
              </div>
              <button type="button" aria-label="Tutup modal aksi" onClick={() => { setIsActionModalOpen(false); setSelectedDoc(null); }} className="w-11 h-11 rounded-full bg-slate-200 hover:bg-rose-200 hover:text-rose-700 flex items-center justify-center font-bold text-slate-600 transition-colors shrink-0">
                ✕
              </button>
            </div>
            
            <div className="p-4 flex-1 overflow-y-auto bg-slate-50">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {stages.map((stage) => {
                  const Icon = stage.icon;
                  const modalActiveStageId = getEffectiveStage(selectedDoc).id;
                  const isCurrent = stage.id === modalActiveStageId;
                  const isDisabled = false;
                  const docNumber = getStageDocNumber(selectedDoc, stage.id);
                  const templateCfg = getStageTemplateConfig(selectedDoc, stage.id);
                  const isCopiedThis = copiedKey === `stage-${stage.id}`;
                  const isDownloadingThis = downloadingStageKey === `dl-${selectedDoc.id}-${stage.id}`;

                  const isMPP = stage.title.includes('(MPP)');
                  const cleanTitle = stage.title.replace(' (MPP)', '').replace(' (DLH)', '');

                  let fisik: any = {};
                  try { 
                    if (selectedDoc.arsip_fisik) {
                      fisik = typeof selectedDoc.arsip_fisik === 'string' ? JSON.parse(selectedDoc.arsip_fisik) : selectedDoc.arsip_fisik;
                    }
                  } catch (e) {}

                  let huaEkstra: any = {};
                  try {
                    if (selectedDoc.penandatangan_hua) {
                      huaEkstra = typeof selectedDoc.penandatangan_hua === 'string' ? JSON.parse(selectedDoc.penandatangan_hua) : selectedDoc.penandatangan_hua;
                    }
                  } catch (e) {}

                  const isUjiAdmin = stage.id === 2;
                  const ujiAdminFileUrl = isUjiAdmin 
                    ? (fisik?.urlUjiAdmin || selectedDoc.file_uji_admin_url || huaEkstra?.file_amdalnet_url || null)
                    : null;
                  const isUjiAdminUploaded = isUjiAdmin && !!ujiAdminFileUrl;
                  const isAmdalnetStage = isUjiAdmin && !!(huaEkstra?.is_amdalnet || selectedDoc.keterangan?.includes('Amdalnet'));
                  const ujiAdminDate = isUjiAdmin ? (selectedDoc.tanggal_uji_berkas || huaEkstra?.tanggal_amdalnet) : null;

                  const iconBg = isCurrent ? 'bg-emerald-100 text-emerald-600 border-emerald-200' : 
                               isDisabled ? 'bg-slate-50 text-slate-300 border-slate-200' : 
                               'bg-slate-100 text-slate-500 border-slate-200 group-hover:bg-emerald-100 group-hover:text-emerald-600 group-hover:border-emerald-200 shadow-sm';
                               
                  const content = (
                    <>
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border transition-all duration-300 ${iconBg}`}>
                        <Icon size={20} />
                      </div>
                      <div className="flex-1 text-left flex flex-col justify-center min-w-0">
                        <div className="flex flex-nowrap items-center justify-between gap-2 mb-1.5 w-full">
                          <h4 className={`text-xs sm:text-sm font-black uppercase leading-tight truncate ${
                            isCurrent ? 'text-emerald-700' : 
                            isDisabled ? 'text-slate-300' :
                            'text-slate-700 group-hover:text-emerald-700 transition-colors'
                          }`} title={cleanTitle}>
                            {cleanTitle}
                          </h4>
                          <span className={`px-1.5 py-0.5 rounded text-xs font-black tracking-wider uppercase border shrink-0 ${
                             isMPP 
                               ? 'bg-sky-100 text-sky-700 border-sky-200' 
                               : 'bg-orange-100 text-orange-700 border-orange-200'
                          }`}>
                            {isMPP ? 'MPP' : 'DLH'}
                          </span>
                        </div>
                        
                        {docNumber ? (
                          <div className="space-y-1.5 bg-slate-100/80 px-2.5 py-1.5 rounded-lg border border-slate-200/80">
                            <p className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5 truncate" title={docNumber}>
                              <FileText size={12} className="shrink-0 text-emerald-600" />
                              <span className="truncate font-mono">{docNumber}</span>
                            </p>
                            <div className="flex items-center gap-1.5">
                              {(() => {
                                const stageDate = getStageDocDate(selectedDoc, stage.id);
                                const copyPayload = stageDate ? `${docNumber} (${stageDate})` : docNumber;
                                return (
                                  <button
                                    type="button"
                                    onClick={(e) => handleCopyText(copyPayload, `stage-${stage.id}`, e)}
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-black uppercase border transition-colors ${
                                      isCopiedThis
                                        ? 'bg-emerald-500 text-white border-emerald-600'
                                        : 'bg-white hover:bg-emerald-50 text-emerald-700 border-emerald-200'
                                    }`}
                                    title={stageDate ? `Salin: ${copyPayload}` : 'Salin Nomor'}
                                  >
                                    {isCopiedThis ? <Check size={11} /> : <Copy size={11} />}
                                    <span>{isCopiedThis ? 'Disalin' : 'Salin'}</span>
                                  </button>
                                );
                              })()}
                              {templateCfg && (
                                <button
                                  type="button"
                                  onClick={(e) => handleDownloadStageDoc(selectedDoc, stage.id, e)}
                                  disabled={isDownloadingThis}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-black uppercase border bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700 transition-colors disabled:opacity-60"
                                  title="Unduh Berkas Word (.docx)"
                                >
                                  {isDownloadingThis ? <Loader2 size={11} className="animate-spin" /> : <Download size={11} />}
                                  <span>{isDownloadingThis ? 'Unduh...' : 'Unduh (.docx)'}</span>
                                </button>
                              )}
                            </div>
                            {isUjiAdminUploaded && (
                              <div className="pt-1.5 border-t border-slate-200/60 space-y-1">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-xs font-black text-emerald-700 flex items-center gap-1">
                                    <CheckCircle size={11} className="text-emerald-600 shrink-0" />
                                    <span>Sudah upload hasil uji admin {isAmdalnetStage ? '(AMDALNET)' : ''}</span>
                                  </span>
                                  {ujiAdminFileUrl && (
                                    <a
                                      href={ujiAdminFileUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      onClick={(e) => e.stopPropagation()}
                                      className="text-xs font-black text-emerald-700 hover:text-emerald-900 underline uppercase shrink-0"
                                    >
                                      Lihat
                                    </a>
                                  )}
                                </div>
                                {ujiAdminDate && (
                                  <div className="text-xs font-bold text-slate-500 flex items-center gap-1 tabular-nums">
                                    <Calendar size={10} className="shrink-0 text-slate-400" />
                                    <span>
                                      Tgl: {new Date(ujiAdminDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                                    </span>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        ) : isUjiAdminUploaded ? (
                          <div className="space-y-1 bg-emerald-50/90 px-2.5 py-1.5 rounded-lg border border-emerald-200">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-xs font-black text-emerald-800 flex items-center gap-1 leading-snug">
                                <CheckCircle size={12} className="text-emerald-600 shrink-0" />
                                <span>Sudah upload hasil uji admin {isAmdalnetStage ? '(AMDALNET)' : ''}</span>
                              </span>
                              {ujiAdminFileUrl && (
                                <a
                                  href={ujiAdminFileUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center gap-1 text-xs font-black bg-emerald-200/80 hover:bg-emerald-300 text-emerald-900 px-2 py-0.5 rounded border border-emerald-300 transition-colors uppercase shrink-0"
                                >
                                  <Eye size={10} /> Lihat
                                </a>
                              )}
                            </div>
                            {ujiAdminDate && (
                              <div className="text-xs font-bold text-emerald-700/90 flex items-center gap-1 pt-0.5 border-t border-emerald-200/60 tabular-nums">
                                <Calendar size={10} className="shrink-0 text-emerald-600" />
                                <span>
                                  Tgl: {new Date(ujiAdminDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                                </span>
                              </div>
                            )}
                          </div>
                        ) : templateCfg ? (
                          <div className="flex items-center justify-between gap-1.5 bg-slate-100/80 px-2 py-1 rounded-lg border border-slate-200/80">
                            <p className="text-xs font-bold text-emerald-700 uppercase tracking-wider">Tersedia</p>
                            <button
                              type="button"
                              onClick={(e) => handleDownloadStageDoc(selectedDoc, stage.id, e)}
                              disabled={isDownloadingThis}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-black uppercase border bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700 transition-colors disabled:opacity-60"
                              title="Unduh Berkas Word (.docx)"
                            >
                              {isDownloadingThis ? <Loader2 size={11} className="animate-spin" /> : <Download size={11} />}
                              <span>{isDownloadingThis ? 'Unduh...' : 'Unduh (.docx)'}</span>
                            </button>
                          </div>
                        ) : (
                          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                            <CircleDashed size={10} /> Belum Ada Nomor
                          </p>
                        )}
                      </div>
                    </>
                  );

                  return (
                    <Link 
                      key={stage.id}
                      href={`${stage.link}/${selectedDoc.id}`}
                      className={`group p-4 bg-white rounded-xl border-2 transition-all flex items-center gap-3 shadow-sm hover:shadow-md hover:-translate-y-0.5 ${
                        isCurrent 
                          ? 'border-emerald-400 bg-emerald-50/50 ring-2 ring-emerald-400/20' 
                          : 'border-slate-200 hover:border-emerald-300'
                      }`}
                    >
                      {content}
                    </Link>
                  );
                })}
              </div>
            </div>
            
            <div className="p-4 bg-slate-100 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
              <span className="text-xs text-slate-500 font-bold">
                Tautan publik lacak arus (untuk pemohon / masyarakat):
              </span>
              <a 
                href={`/perizinan/arus/${selectedDoc.id}`} 
                target="_blank" 
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-black shadow-sm transition-all"
              >
                <ExternalLink size={14} /> Buka Halaman Arus Pemohon
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Modal Buat / Gabung Paket Kegiatan (Multi-Select) */}
      {isPaketModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSavePaket} className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-6 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-slate-900 uppercase">Buat / Gabung Paket Kegiatan</h3>
                <p className="text-xs font-bold text-slate-500 mt-0.5">Pilih beberapa berkas yang maksud kegiatannya sama untuk disatukan.</p>
              </div>
              <button
                type="button"
                aria-label="Tutup modal paket"
                onClick={() => setIsPaketModalOpen(false)}
                className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto flex-1">
              <div>
                <label htmlFor="paket-nama-input" className="block text-xs font-black text-slate-800 uppercase mb-1.5">
                  Nama Paket Kegiatan
                </label>
                <input
                  id="paket-nama-input"
                  type="text"
                  required
                  value={paketNameInput}
                  onChange={(e) => setPaketNameInput(e.target.value)}
                  placeholder="Contoh: Pembangunan RS Sehat Sentosa"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-900 focus:bg-white"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="paket-search-input" className="text-xs font-black text-slate-800 uppercase">
                    Pilih Dokumen ({selectedDocIdsForPaket.length} dipilih)
                  </label>
                  {selectedDocIdsForPaket.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedDocIdsForPaket([])}
                      className="text-xs font-bold text-rose-600 hover:underline"
                    >
                      Reset pilihan
                    </button>
                  )}
                </div>
                <input
                  id="paket-search-input"
                  type="text"
                  value={paketSearchQuery}
                  onChange={(e) => setPaketSearchQuery(e.target.value)}
                  placeholder="Cari nama kegiatan, pemrakarsa, atau nomor urut..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-sm font-bold text-slate-900 mb-3 focus:bg-white"
                />

                <div className="border border-slate-200 rounded-2xl divide-y divide-slate-100 max-h-72 overflow-y-auto">
                  {docs
                    .filter((d) => {
                      if (!paketSearchQuery.trim()) return true;
                      const q = paketSearchQuery.toLowerCase();
                      return (
                        (d.nama_kegiatan || '').toLowerCase().includes(q) ||
                        (d.nama_pemrakarsa || '').toLowerCase().includes(q) ||
                        String(d.no_urut || d.id).includes(q)
                      );
                    })
                    .map((d) => {
                      const checked = selectedDocIdsForPaket.includes(d.id);
                      return (
                        <label
                          key={d.id}
                          className={`flex items-start gap-3 p-3 cursor-pointer hover:bg-slate-50 transition-colors ${checked ? 'bg-teal-50/60' : ''}`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedDocIdsForPaket((prev) =>
                                prev.includes(d.id) ? prev.filter((id) => id !== d.id) : [...prev, d.id]
                              )
                            }
                            className="mt-1 w-4 h-4 accent-teal-600 cursor-pointer"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-black text-emerald-700">
                                #{String(d.no_urut || d.id).padStart(3, '0')} / {d.tahun || '2026'}
                              </span>
                              <span className="text-xs font-black uppercase bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                                {d.jenis_dokumen || '-'}
                              </span>
                              {d.paket_nama && (
                                <span className="text-xs font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
                                  Paket: {d.paket_nama}
                                </span>
                              )}
                            </div>
                            <p className="text-xs font-bold text-slate-900 uppercase truncate mt-0.5">{d.nama_kegiatan}</p>
                            <p className="text-xs font-semibold text-slate-500 truncate">{d.nama_pemrakarsa || '-'}</p>
                          </div>
                        </label>
                      );
                    })}
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsPaketModalOpen(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-black uppercase text-slate-700 bg-white border border-slate-200 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingPaket || !paketNameInput.trim() || selectedDocIdsForPaket.length === 0}
                className="px-5 py-2.5 rounded-xl text-xs font-black uppercase text-white bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 transition-colors"
              >
                {savingPaket ? 'Menyimpan...' : 'Simpan Paket'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
