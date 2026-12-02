'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Inbox,
  Send,
  FileText,
  ArrowRight,
  Calendar,
  Archive,
  Layers,
  AlertCircle,
} from 'lucide-react';

export default function ArsipHubPage() {
  const [counts, setCounts] = useState({
    suratMasuk: 0,
    suratKeluar: 0,
    notaDinas: 0,
    arsipBidang: 0,
  });
  const [loading, setLoading] = useState(true);
  const [statsError, setStatsError] = useState('');

  useEffect(() => {
    async function loadStats() {
      try {
        const res = await fetch('/api/arsip/stats');
        if (!res.ok) throw new Error('Gagal memuat statistik arsip');
        const data = await res.json();

        setCounts({
          suratMasuk: data.suratMasuk || 0,
          suratKeluar: data.suratKeluar || 0,
          notaDinas: data.notaDinas || 0,
          arsipBidang: data.arsipBidang || 0,
        });
      } catch (err: any) {
        setStatsError(err.message || 'Gagal memuat statistik arsip.');
      } finally {
        setLoading(false);
      }
    }

    loadStats();
  }, []);

  const metricCards = [
    {
      href: '/arsip/masuk',
      label: 'Surat Masuk',
      value: counts.suratMasuk,
      sub: 'Buku agenda masuk',
      icon: Inbox,
      topBorder: 'border-t-[#0EA5E9]',
      badge: 'bg-sky-50 text-sky-800 border-sky-200',
      hover: 'hover:border-sky-400',
    },
    {
      href: '/arsip/keluar',
      label: 'Surat Keluar',
      value: counts.suratKeluar,
      sub: 'Buku agenda keluar',
      icon: Send,
      topBorder: 'border-t-[#10B981]',
      badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      hover: 'hover:border-emerald-400',
    },
    {
      href: '/arsip/nota-dinas',
      label: 'Nota Dinas',
      value: counts.notaDinas,
      sub: 'Register otomatis',
      icon: FileText,
      topBorder: 'border-t-[#F97316]',
      badge: 'bg-orange-50 text-orange-800 border-orange-200',
      hover: 'hover:border-orange-400',
    },
    {
      href: '/arsip/bidang',
      label: 'Arsip Bidang',
      value: counts.arsipBidang,
      sub: 'Dokumentasi kegiatan',
      icon: Layers,
      topBorder: 'border-t-[#475569]',
      badge: 'bg-slate-100 text-slate-800 border-slate-200',
      hover: 'hover:border-slate-400',
    },
  ];

  const moduleCards = [
    {
      href: '/arsip/persuratan',
      title: 'Arsip Persuratan',
      category: 'Persuratan Resmi',
      description:
        'Pengelolaan dan penyimpanan Surat Masuk, Surat Keluar, serta penomoran otomatis Nota Dinas internal DLH.',
      cta: 'Buka Modul Persuratan',
      icon: Inbox,
      iconBox: 'bg-sky-50 text-sky-700 border-sky-200',
      pill: 'bg-sky-50 text-sky-800 border-sky-200',
      ctaColor: 'text-sky-700',
      hoverBorder: 'hover:border-sky-400',
    },
    {
      href: '/arsip/jadwal-mpp',
      title: 'Jadwal Petugas MPP',
      category: 'Pelayanan Publik',
      description:
        'Penjadwalan giliran petugas piket DLH di Mal Pelayanan Publik (MPP) lengkap dengan kalender dan cetak jadwal bulanan.',
      cta: 'Buka Jadwal MPP',
      icon: Calendar,
      iconBox: 'bg-orange-50 text-orange-700 border-orange-200',
      pill: 'bg-orange-50 text-orange-800 border-orange-200',
      ctaColor: 'text-orange-700',
      hoverBorder: 'hover:border-orange-400',
    },
    {
      href: '/arsip/bidang',
      title: 'Arsip Bidang',
      category: 'Tata Lingkungan',
      description:
        'Penyimpanan dokumentasi kegiatan rapat, berita acara, notulensi, surat undangan, dan penugasan bidang terpusat.',
      cta: 'Buka Arsip Bidang',
      icon: Layers,
      iconBox: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      pill: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      ctaColor: 'text-emerald-700',
      hoverBorder: 'hover:border-emerald-400',
    },
  ];

  return (
    <div className="max-w-6xl mx-auto py-8 space-y-6 pb-24 px-4">
      <Link
        href="/"
        className="inline-flex items-center gap-2 min-h-[44px] text-xs font-bold text-slate-800 bg-white border border-slate-200 px-4 rounded-xl shadow-xs hover:bg-slate-50 hover:border-slate-300 transition-colors uppercase tracking-wide"
      >
        <ArrowLeft size={16} /> Kembali ke Beranda
      </Link>

      <div className="bg-white border border-slate-200 p-6 sm:p-7 rounded-2xl shadow-xs flex items-start sm:items-center gap-4">
        <div className="w-14 h-14 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
          <Archive size={28} />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
            Pusat Arsip DLH
          </h1>
          <p className="text-slate-600 text-sm font-medium mt-1">
            Manajemen persuratan resmi, agenda nota dinas, jadwal petugas MPP, dan dokumentasi bidang tata lingkungan.
          </p>
        </div>
      </div>

      {statsError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2"
        >
          <AlertCircle size={16} className="shrink-0" />
          <span>{statsError}</span>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {metricCards.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`bg-white p-5 rounded-2xl border border-slate-200 border-t-4 ${item.topBorder} ${item.hover} shadow-xs hover:shadow-md transition-all`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-600">{item.label}</span>
                <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${item.badge}`}>
                  <Icon size={16} />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-black tabular-nums text-slate-900 mt-2">
                {loading ? '-' : item.value}
              </p>
              <p className="text-xs font-medium text-slate-500 mt-1">{item.sub}</p>
            </Link>
          );
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {moduleCards.map((mod) => {
          const Icon = mod.icon;
          return (
            <Link
              key={mod.href}
              href={mod.href}
              className={`group flex flex-col bg-white border border-slate-200 ${mod.hoverBorder} p-6 rounded-2xl shadow-xs hover:shadow-md transition-all`}
            >
              <div className="flex items-center justify-between gap-2 mb-5">
                <div className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 ${mod.iconBox}`}>
                  <Icon size={24} />
                </div>
                <span className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${mod.pill}`}>
                  {mod.category}
                </span>
              </div>

              <h2 className="text-lg font-black text-slate-900 tracking-tight mb-2">
                {mod.title}
              </h2>
              <p className="text-slate-600 text-sm leading-relaxed flex-1">
                {mod.description}
              </p>

              <div className={`pt-4 mt-5 border-t border-slate-100 flex items-center justify-between text-xs font-bold ${mod.ctaColor}`}>
                <span>{mod.cta}</span>
                <ArrowRight size={16} className="group-hover:translate-x-0.5 transition-transform motion-reduce:transform-none" />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
