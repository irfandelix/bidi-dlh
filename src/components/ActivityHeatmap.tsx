'use client';

import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface ActivityHeatmapProps {
  perizinan: any[];
  pengawasan: any[];
  pengaduan: any[];
}

interface DayCounts {
  date: string;
  izin: number;
  pengawasan: number;
  pengaduan: number;
  total: number;
  inRange: boolean;
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const DAY_LABELS = ['', 'Sen', '', 'Rab', '', 'Jum', ''];

function toDateKey(raw: unknown): string | null {
  if (!raw) return null;
  const s = String(raw).trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return null;
}

function formatDateKeyLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

type FilterKey = 'all' | 'izin' | 'pengawasan' | 'pengaduan';

const PALETTES: Record<'emerald' | 'sky' | 'rose', [string, string, string, string]> = {
  emerald: [
    'bg-emerald-200 border-emerald-300/80 hover:border-emerald-500',
    'bg-emerald-400 border-emerald-500/80 hover:border-emerald-700',
    'bg-emerald-500 border-emerald-600/80 hover:border-emerald-800',
    'bg-emerald-700 border-emerald-800/80 hover:border-emerald-950',
  ],
  sky: [
    'bg-sky-200 border-sky-300/80 hover:border-sky-500',
    'bg-sky-400 border-sky-500/80 hover:border-sky-700',
    'bg-sky-500 border-sky-600/80 hover:border-sky-800',
    'bg-sky-700 border-sky-800/80 hover:border-sky-950',
  ],
  rose: [
    'bg-rose-200 border-rose-300/80 hover:border-rose-500',
    'bg-rose-400 border-rose-500/80 hover:border-rose-700',
    'bg-rose-500 border-rose-600/80 hover:border-rose-800',
    'bg-rose-700 border-rose-800/80 hover:border-rose-950',
  ],
};

function getPaletteForFilter(filter: FilterKey): 'emerald' | 'sky' | 'rose' {
  if (filter === 'pengawasan') return 'sky';
  if (filter === 'pengaduan') return 'rose';
  return 'emerald';
}

function getDayCount(day: DayCounts, filter: FilterKey): number {
  if (filter === 'izin') return day.izin;
  if (filter === 'pengawasan') return day.pengawasan;
  if (filter === 'pengaduan') return day.pengaduan;
  return day.total;
}

function getCellClass(count: number, inRange: boolean, palette: 'emerald' | 'sky' | 'rose'): string {
  if (!inRange) return 'bg-transparent border-transparent';
  if (count <= 0) return 'bg-slate-100 border-slate-200/70 hover:border-slate-400';
  const [l1, l2, l3, l4] = PALETTES[palette];
  if (count === 1) return l1;
  if (count <= 3) return l2;
  if (count <= 5) return l3;
  return l4;
}

/** GitHub-style full-year (1 Jan - 31 Des) daily activity heatmap for izin masuk, pengawasan, and pengaduan masuk. */
export default function ActivityHeatmap({ perizinan, pengawasan, pengaduan }: ActivityHeatmapProps) {
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [selectedDay, setSelectedDay] = useState<DayCounts | null>(null);
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');
  const activePalette = getPaletteForFilter(activeFilter);
  const toggleFilter = (next: Exclude<FilterKey, 'all'>) => {
    setActiveFilter((prev) => (prev === next ? 'all' : next));
  };

  const { weeks, monthHeaders, totals } = useMemo(() => {
    const countsByDate: Record<string, { izin: number; pengawasan: number; pengaduan: number }> = {};
    const ensure = (k: string) => {
      if (!countsByDate[k]) countsByDate[k] = { izin: 0, pengawasan: 0, pengaduan: 0 };
      return countsByDate[k];
    };

    perizinan.forEach((item) => {
      const k = toDateKey(item.tanggal_masuk_dokumen || item.created_at);
      if (k) ensure(k).izin += 1;
    });
    pengawasan.forEach((item) => {
      const k = toDateKey(item.tanggal_kunjungan);
      if (k) ensure(k).pengawasan += 1;
    });
    pengaduan.forEach((item) => {
      const k = toDateKey(item.tanggal || item.created_at);
      if (k) ensure(k).pengaduan += 1;
    });

    const startRange = new Date(selectedYear, 0, 1);
    const endRange = new Date(selectedYear, 11, 31);

    // Align grid start to Sunday of Jan 1's week
    const gridStart = new Date(startRange);
    gridStart.setDate(startRange.getDate() - startRange.getDay());

    const builtWeeks: DayCounts[][] = [];
    const headers: { col: number; label: string }[] = [];
    let lastMonth = -1;
    let totalAll = 0;
    let totalIzin = 0;
    let totalPengawasan = 0;
    let totalPengaduan = 0;

    const cursor = new Date(gridStart);
    let colIdx = 0;

    while (cursor <= endRange) {
      const week: DayCounts[] = [];
      for (let row = 0; row < 7; row++) {
        const key = formatDateKeyLocal(cursor);
        const inRange = cursor >= startRange && cursor <= endRange;
        const c = countsByDate[key] || { izin: 0, pengawasan: 0, pengaduan: 0 };
        const total = c.izin + c.pengawasan + c.pengaduan;

        if (inRange) {
          totalAll += total;
          totalIzin += c.izin;
          totalPengawasan += c.pengawasan;
          totalPengaduan += c.pengaduan;

          const m = cursor.getMonth();
          if (m !== lastMonth && (cursor.getDate() <= 7 || colIdx === 0)) {
            headers.push({ col: colIdx, label: MONTH_SHORT[m] });
            lastMonth = m;
          }
        }

        week.push({
          date: key,
          izin: c.izin,
          pengawasan: c.pengawasan,
          pengaduan: c.pengaduan,
          total,
          inRange,
        });
        cursor.setDate(cursor.getDate() + 1);
      }
      builtWeeks.push(week);
      colIdx += 1;
    }

    const visibleMonthHeaders = headers.filter((mh, idx) => {
      const next = headers[idx + 1];
      return !next || next.col - mh.col >= 3;
    });

    return {
      weeks: builtWeeks,
      monthHeaders: visibleMonthHeaders,
      totals: { totalAll, totalIzin, totalPengawasan, totalPengaduan },
    };
  }, [perizinan, pengawasan, pengaduan, selectedYear]);

  const formatIndoDate = (dateStr: string) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  return (
    <div className="p-6 md:p-8 space-y-5">
      {/* Ringkasan 1 Tahun */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm md:text-base font-black text-slate-900 tabular-nums">
            {totals.totalAll} aktivitas sepanjang tahun {selectedYear}
          </p>
          <p className="text-xs font-medium text-slate-500">
            Gabungan izin masuk, pengawasan lapangan yang dilaksanakan, dan pengaduan masuk (1 Jan – 31 Des {selectedYear}).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums">
          <div className="inline-flex items-center gap-1 mr-1">
            <button
              type="button"
              onClick={() => { setSelectedYear((y) => y - 1); setSelectedDay(null); }}
              aria-label="Tahun sebelumnya"
              className="w-8 h-8 flex items-center justify-center bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg font-black text-slate-800 min-w-[60px] text-center">
              {selectedYear}
            </span>
            <button
              type="button"
              onClick={() => { setSelectedYear((y) => y + 1); setSelectedDay(null); }}
              aria-label="Tahun berikutnya"
              className="w-8 h-8 flex items-center justify-center bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <ChevronRight size={14} />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setActiveFilter('all')}
            className={`px-2.5 py-1 rounded-xl border transition-all cursor-pointer ${
              activeFilter === 'all'
                ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            Semua: {totals.totalAll}
          </button>
          <button
            type="button"
            onClick={() => toggleFilter('izin')}
            className={`px-2.5 py-1 rounded-xl border transition-all cursor-pointer ${
              activeFilter === 'izin'
                ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs ring-2 ring-emerald-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
            }`}
          >
            Izin Masuk: {totals.totalIzin}
          </button>
          <button
            type="button"
            onClick={() => toggleFilter('pengawasan')}
            className={`px-2.5 py-1 rounded-xl border transition-all cursor-pointer ${
              activeFilter === 'pengawasan'
                ? 'bg-sky-600 text-white border-sky-700 shadow-xs ring-2 ring-sky-200'
                : 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100'
            }`}
          >
            Pengawasan: {totals.totalPengawasan}
          </button>
          <button
            type="button"
            onClick={() => toggleFilter('pengaduan')}
            className={`px-2.5 py-1 rounded-xl border transition-all cursor-pointer ${
              activeFilter === 'pengaduan'
                ? 'bg-rose-600 text-white border-rose-700 shadow-xs ring-2 ring-rose-200'
                : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
            }`}
          >
            Pengaduan: {totals.totalPengaduan}
          </button>
        </div>
      </div>

      {/* Grid Heatmap */}
      <div className="overflow-x-auto pb-2">
        <div className="inline-block min-w-full">
          {/* Header Bulan */}
          <div className="flex items-center mb-2 pl-10">
            <div className="relative h-4" style={{ width: `${weeks.length * 22}px` }}>
              {monthHeaders.map((mh, i) => (
                <span
                  key={`${mh.label}-${i}`}
                  className="absolute text-xs font-bold text-slate-500"
                  style={{ left: `${mh.col * 22}px` }}
                >
                  {mh.label}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            {/* Label Hari */}
            <div className="grid grid-rows-7 gap-1.5 w-8 shrink-0 text-xs font-bold text-slate-500">
              {DAY_LABELS.map((lbl, idx) => (
                <span key={idx} className="h-4 leading-4 flex items-center">
                  {lbl}
                </span>
              ))}
            </div>

            {/* Kolom Minggu */}
            <div className="flex gap-1.5">
              {weeks.map((week, wIdx) => (
                <div key={wIdx} className="grid grid-rows-7 gap-1.5">
                  {week.map((day) => {
                    const count = getDayCount(day, activeFilter);
                    return (
                    <button
                      key={day.date}
                      type="button"
                      disabled={!day.inRange}
                      onMouseEnter={() => day.inRange && setSelectedDay(day)}
                      onFocus={() => day.inRange && setSelectedDay(day)}
                      onClick={() => day.inRange && setSelectedDay(day)}
                      aria-label={
                        day.inRange
                          ? `${formatIndoDate(day.date)}: ${count} aktivitas (Izin ${day.izin}, Pengawasan ${day.pengawasan}, Pengaduan ${day.pengaduan})`
                          : undefined
                      }
                      title={
                        day.inRange
                          ? `${formatIndoDate(day.date)} | Total: ${day.total} (Izin: ${day.izin}, Pengawasan: ${day.pengawasan}, Pengaduan: ${day.pengaduan})`
                          : undefined
                      }
                      className={`w-4 h-4 rounded-[4px] border transition-colors ${getCellClass(count, day.inRange, activePalette)} ${
                        selectedDay?.date === day.date ? 'ring-2 ring-slate-900 ring-offset-1' : ''
                      }`}
                    />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Footer: Detail Tanggal Terpilih & Skala Warna */}
      <div className="flex flex-wrap items-start justify-between gap-4 pt-4 border-t border-slate-100">
        <div className="text-slate-700">
          {selectedDay ? (
            <div className="space-y-2 tabular-nums">
              <p className="text-sm md:text-base font-black text-slate-900">
                {formatIndoDate(selectedDay.date)} · {selectedDay.total} aktivitas
              </p>
              <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
                <span className="px-3 py-1 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200">
                  Izin Masuk: <strong className="text-base font-black">{selectedDay.izin}</strong>
                </span>
                <span className="px-3 py-1 rounded-xl bg-sky-50 text-sky-800 border border-sky-200">
                  Pengawasan: <strong className="text-base font-black">{selectedDay.pengawasan}</strong>
                </span>
                <span className="px-3 py-1 rounded-xl bg-rose-50 text-rose-800 border border-rose-200">
                  Pengaduan: <strong className="text-base font-black">{selectedDay.pengaduan}</strong>
                </span>
              </div>
            </div>
          ) : (
            <span className="text-sm font-medium text-slate-400">Arahkan kursor atau klik kotak tanggal untuk melihat rincian aktivitas.</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 pt-1">
          <span>Sedikit</span>
          <span className="w-4 h-4 rounded-[4px] bg-slate-100 border border-slate-200/70" />
          {PALETTES[activePalette].map((cls, i) => (
            <span key={i} className={`w-4 h-4 rounded-[4px] border ${cls.split(' ').slice(0, 2).join(' ')}`} />
          ))}
          <span>Banyak</span>
        </div>
      </div>
    </div>
  );
}
