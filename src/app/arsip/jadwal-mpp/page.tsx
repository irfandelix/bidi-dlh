'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { 
  ArrowLeft, 
  Printer, 
  Calendar as CalendarIcon, 
  Save, 
  Settings, 
  ChevronUp, 
  ChevronDown, 
  Users, 
  CheckCircle2, 
  CalendarCheck,
  Wand2,
  Plus,
  X,
  AlertCircle
} from 'lucide-react';
import LottieLoader from '@/components/LottieLoader';
import { appAlert } from '@/components/AppDialogProvider';

const OFFICER_ORDER_STORAGE_KEY = 'jadwal_mpp_officer_order';

function sortOfficersForSchedule<T extends { id: number; nama?: string | null }>(list: T[]): T[] {
  let savedOrder: number[] = [];
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(OFFICER_ORDER_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (Array.isArray(parsed)) {
        savedOrder = parsed.map(Number).filter((n) => Number.isFinite(n));
      }
    } catch {
      savedOrder = [];
    }
  }

  if (savedOrder.length > 0) {
    const posMap = new Map(savedOrder.map((id, idx) => [id, idx]));
    return [...list].sort((a, b) => {
      const pA = posMap.get(a.id) ?? Number.MAX_SAFE_INTEGER;
      const pB = posMap.get(b.id) ?? Number.MAX_SAFE_INTEGER;
      return pA !== pB ? pA - pB : a.id - b.id;
    });
  }

  // Urutan default: posisikan Ima di atas Titik bila keduanya ada
  const getDefaultRank = (nama?: string | null) => {
    const lower = (nama || '').toLowerCase();
    if (lower.includes('ima')) return 0;
    if (lower.includes('titik')) return 1;
    return 2;
  };
  return [...list].sort((a, b) => {
    const rA = getDefaultRank(a.nama);
    const rB = getDefaultRank(b.nama);
    return rA !== rB ? rA - rB : a.id - b.id;
  });
}

export default function JadwalMPPPage() {
  const [officersLoading, setOfficersLoading] = useState(true);
  const [scheduleLoading, setScheduleLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [officers, setOfficers] = useState<any[]>([]);
  
  // State for Month and Year
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  
  // Schedule state: { "officerId_YYYY_MM_DD": true/false }
  const [schedule, setSchedule] = useState<Record<string, boolean>>({});
  
  // Holidays state: array of "YYYY-MM-DD"
  const [holidays, setHolidays] = useState<string[]>([]);
  const [manualHolidays, setManualHolidays] = useState<string[]>([]);
  const [manualDateInput, setManualDateInput] = useState<string>('');
  const [savingHoliday, setSavingHoliday] = useState(false);

  useEffect(() => {
    // Fetch officers
    setOfficersLoading(true);
    fetch('/api/pengaturan/petugas-mpp')
      .then(async res => {
        const response = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(response.error || 'Gagal mengambil daftar petugas MPP');
        if (response && response.data) {
          setOfficers(sortOfficersForSchedule(response.data));
        }
        setFetchError(null);
      })
      .catch(err => {
        console.error('Gagal mengambil petugas MPP', err);
        setFetchError(err instanceof Error ? err.message : 'Gagal mengambil daftar petugas MPP.');
      })
      .finally(() => setOfficersLoading(false));
  }, []);

  // Fetch holidays (nasional & manual dari database) when year changes
  useEffect(() => {
    fetch(`/api/hari-libur?year=${selectedYear}`)
      .then(async res => {
        const response = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(response.error || 'Gagal mengambil hari libur');
        if (response && Array.isArray(response.data)) {
          setHolidays(response.data);
        }
        if (response && Array.isArray(response.manual)) {
          setManualHolidays(response.manual);
        }
      })
      .catch(err => {
        console.error('Gagal mengambil hari libur', err);
      });
  }, [selectedYear]);

  // Load schedule from database
  useEffect(() => {
    setScheduleLoading(true);
    fetch(`/api/arsip/jadwal-mpp?year=${selectedYear}&month=${selectedMonth}`)
      .then(async res => {
        const response = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(response.error || 'Gagal mengambil jadwal MPP');
        if (response && response.data) {
          const newSchedule: Record<string, boolean> = {};
          response.data.forEach((row: any) => {
            // row.tanggal is 'YYYY-MM-DD'
            const day = parseInt(row.tanggal.split('-')[2], 10);
            const key = `${row.officer_id}_${selectedYear}_${selectedMonth}_${day}`;
            newSchedule[key] = true;
          });
          setSchedule(newSchedule);
        }
        setFetchError(null);
      })
      .catch(err => {
        console.error('Gagal mengambil jadwal MPP', err);
        setFetchError(err instanceof Error ? err.message : 'Gagal mengambil jadwal MPP.');
      })
      .finally(() => setScheduleLoading(false));
  }, [selectedYear, selectedMonth]);

  const [saving, setSaving] = useState(false);

  const saveToDatabase = async () => {
    setSaving(true);
    try {
      const assignments = [];
      const m = selectedMonth + 1;
      const monthStr = String(m).padStart(2, '0');
      
      for (const key in schedule) {
        if (schedule[key]) {
          const parts = key.split('_');
          const officerId = parseInt(parts[0]);
          const keyYear = parseInt(parts[1]);
          const keyMonth = parseInt(parts[2]);
          const day = parseInt(parts[3]);
          
          if (keyYear === selectedYear && keyMonth === selectedMonth && !isHoliday(day)) {
            const dateStr = `${selectedYear}-${monthStr}-${String(day).padStart(2, '0')}`;
            assignments.push({ officer_id: officerId, tanggal: dateStr });
          }
        }
      }

      const res = await fetch('/api/arsip/jadwal-mpp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          year: selectedYear,
          month: selectedMonth,
          assignments
        })
      });
      
      if (!res.ok) throw new Error('Gagal menyimpan ke database');
      appAlert('Jadwal berhasil disimpan secara permanen ke database!');
    } catch (err) {
      console.error(err);
      appAlert('Gagal menyimpan jadwal.');
    } finally {
      setSaving(false);
    }
  };

  const getDaysInMonth = (month: number, year: number) => {
    return new Date(year, month + 1, 0).getDate();
  };

  const daysInMonth = getDaysInMonth(selectedMonth, selectedYear);
  
  const isWeekend = (day: number) => {
    const date = new Date(selectedYear, selectedMonth, day);
    const dayOfWeek = date.getDay();
    return dayOfWeek === 0 || dayOfWeek === 6;
  };

  const formatDateStr = (day: number) => {
    return `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  };

  const isHoliday = (day: number) => {
    const dateStr = formatDateStr(day);
    return holidays.includes(dateStr) || manualHolidays.includes(dateStr) || isWeekend(day);
  };

  const toggleManualHolidayDate = async (dateStr: string) => {
    if (!dateStr || savingHoliday) return;
    const exists = manualHolidays.includes(dateStr);
    const prev = manualHolidays;
    const next = exists
      ? manualHolidays.filter(d => d !== dateStr)
      : [...manualHolidays, dateStr].sort();
    setManualHolidays(next);
    setSavingHoliday(true);

    try {
      const res = exists
        ? await fetch(`/api/hari-libur?tanggal=${encodeURIComponent(dateStr)}`, { method: 'DELETE' })
        : await fetch('/api/hari-libur', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tanggal: dateStr }),
          });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || 'Gagal memperbarui hari libur manual');
      }

      // Jika tanggal dijadikan libur, bersihkan shift pada tanggal tersebut
      if (!exists) {
        const [yStr, mStr, dStr] = dateStr.split('-');
        const y = parseInt(yStr, 10);
        const m = parseInt(mStr, 10) - 1;
        const d = parseInt(dStr, 10);
        setSchedule(prevSched => {
          const updated = { ...prevSched };
          officers.forEach(o => {
            delete updated[`${o.id}_${y}_${m}_${d}`];
          });
          return updated;
        });
      }
    } catch (err) {
      setManualHolidays(prev);
      appAlert(err instanceof Error ? err.message : 'Gagal menyimpan libur manual ke database.');
    } finally {
      setSavingHoliday(false);
    }
  };

  const handleAddManualHoliday = async () => {
    if (!manualDateInput || savingHoliday) return;
    if (!manualHolidays.includes(manualDateInput)) {
      await toggleManualHolidayDate(manualDateInput);
    }
    const [yStr, mStr] = manualDateInput.split('-');
    const y = parseInt(yStr, 10);
    const m = parseInt(mStr, 10) - 1;
    if (!isNaN(y) && !isNaN(m)) {
      setSelectedYear(y);
      setSelectedMonth(m);
    }
    setManualDateInput('');
  };

  const currentMonthManualHolidays = useMemo(() => {
    const prefix = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-`;
    return manualHolidays.filter(d => d.startsWith(prefix)).sort();
  }, [manualHolidays, selectedYear, selectedMonth]);

  const toggleSchedule = (officerId: number, day: number) => {
    if (isHoliday(day)) return; // Libur tidak bisa ditugaskan
    const key = `${officerId}_${selectedYear}_${selectedMonth}_${day}`;
    const newSchedule = {
      ...schedule,
      [key]: !schedule[key]
    };
    setSchedule(newSchedule);
  };

  const moveOfficer = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= officers.length) return;
    const next = [...officers];
    [next[index], next[targetIdx]] = [next[targetIdx], next[index]];
    setOfficers(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(
          OFFICER_ORDER_STORAGE_KEY,
          JSON.stringify(next.map((o) => o.id))
        );
      } catch {
        // Ignore storage quota errors
      }
    }
  };

  const [startOfficerId, setStartOfficerId] = useState<number | ''>('');

  const generateOtomatis = () => {
    if (officers.length === 0) return;
    
    let currentOfficerIdx = officers.findIndex(o => o.id === Number(startOfficerId));
    if (currentOfficerIdx === -1) currentOfficerIdx = 0;

    const newSchedule: Record<string, boolean> = {};

    for (let day = 1; day <= daysInMonth; day++) {
      if (!isHoliday(day)) {
        const officer = officers[currentOfficerIdx];
        const key = `${officer.id}_${selectedYear}_${selectedMonth}_${day}`;
        newSchedule[key] = true;
        
        // Giliran selanjutnya
        currentOfficerIdx = (currentOfficerIdx + 1) % officers.length;
      }
    }

    setSchedule(newSchedule);
  };

  const months = [
    'JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI', 
    'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER'
  ];

  // Hitung jumlah hari kerja & total shift terisi
  const workdaysCount = useMemo(() => {
    let count = 0;
    for (let day = 1; day <= daysInMonth; day++) {
      if (!isHoliday(day)) count++;
    }
    return count;
  }, [daysInMonth, selectedYear, selectedMonth, holidays, manualHolidays]);

  const assignedCount = useMemo(() => {
    let count = 0;
    for (const key in schedule) {
      if (schedule[key]) {
        const parts = key.split('_');
        if (parseInt(parts[1]) === selectedYear && parseInt(parts[2]) === selectedMonth) {
          count++;
        }
      }
    }
    return count;
  }, [schedule, selectedYear, selectedMonth]);

  const isTableLoading = officersLoading || scheduleLoading;
  const dayInitials = ['M', 'S', 'S', 'R', 'K', 'J', 'S'];

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 space-y-6 pb-20 print:p-0 print:m-0 print:max-w-full">
      
      {/* UI Controls (Hidden on Print) */}
      <div className="print:hidden space-y-4">
        
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 bg-white p-6 md:p-8 rounded-3xl border border-slate-200 shadow-xs text-slate-900 relative overflow-hidden">
          <div className="flex items-center gap-4 relative z-10 min-w-0">
            <Link 
              href="/arsip" 
              className="w-12 h-12 rounded-2xl bg-slate-50 text-slate-700 border border-slate-200 flex items-center justify-center hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0"
              title="Kembali ke Hub Pusat Arsip"
              aria-label="Kembali ke Hub Pusat Arsip"
            >
              <ArrowLeft size={22} />
            </Link>
            <div className="w-14 h-14 shrink-0 rounded-2xl bg-slate-800 text-white flex items-center justify-center shadow-xs">
              <CalendarIcon size={28} />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl md:text-3xl font-black tracking-tight text-slate-900">
                Jadwal Jaga Petugas MPP
              </h1>
              <p className="text-xs md:text-sm text-slate-600 font-medium mt-1">
                Atur rotasi penugasan loket Mal Pelayanan Publik DLH Kab. Sragen dan cetak jadwal resmi.
              </p>
            </div>
          </div>
          
          {/* Quick Action Buttons */}
          <div className="flex items-center flex-wrap sm:flex-nowrap gap-2.5 relative z-10 shrink-0">
            <Link 
              href="/pengaturan/petugas-mpp" 
              className="bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-slate-900 px-4 min-h-[42px] rounded-xl text-xs font-bold border border-slate-200 shadow-xs transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Settings size={15} /> Atur Petugas
            </Link>
            <button 
              type="button"
              onClick={saveToDatabase}
              disabled={saving || isTableLoading}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 min-h-[42px] rounded-xl text-xs font-bold shadow-xs transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {saving ? <LottieLoader size={16} /> : <Save size={15} />} Simpan Jadwal
            </button>
            <button 
              type="button"
              onClick={() => window.print()}
              className="bg-slate-800 hover:bg-slate-900 text-white px-5 min-h-[42px] rounded-xl text-xs font-bold shadow-xs transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Printer size={15} /> Cetak Jadwal
            </button>
          </div>
        </div>

        {fetchError && (
          <div
            role="alert"
            className="flex items-center gap-3 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-semibold"
          >
            <AlertCircle size={18} className="text-rose-600 shrink-0" />
            <span>{fetchError}</span>
          </div>
        )}

        {/* Unified Control Panel: Filter, Generator & Manual Holiday */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-col xl:flex-row gap-4 items-stretch xl:items-center justify-between">
            {/* Month & Year Picker + Auto Assign */}
            <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto">
              <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl overflow-hidden p-1 min-h-[44px]">
                <select 
                  value={selectedMonth} 
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  aria-label="Pilih bulan jadwal"
                  className="bg-transparent text-slate-900 text-xs font-bold px-3 py-2 outline-none cursor-pointer"
                >
                  {months.map((m, i) => <option key={i} value={i}>{m}</option>)}
                </select>
                
                <div className="h-6 w-px bg-slate-200 mx-1"></div>

                <div className="flex items-center px-2 gap-1.5">
                  <span className="font-bold text-slate-900 text-xs tabular-nums">{selectedYear}</span>
                  <div className="flex flex-col">
                    <button 
                      type="button"
                      onClick={() => setSelectedYear(y => y + 1)} 
                      className="p-1 hover:bg-slate-200 rounded text-slate-600 transition-colors"
                      title="Tahun Depan"
                      aria-label="Tahun Depan"
                    >
                      <ChevronUp size={12} strokeWidth={3} />
                    </button>
                    <button 
                      type="button"
                      onClick={() => setSelectedYear(y => y - 1)} 
                      className="p-1 hover:bg-slate-200 rounded text-slate-600 transition-colors"
                      title="Tahun Sebelumnya"
                      aria-label="Tahun Sebelumnya"
                    >
                      <ChevronDown size={12} strokeWidth={3} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Auto Assign Generator */}
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl p-1 min-h-[44px]">
                <select 
                  value={startOfficerId} 
                  onChange={(e) => setStartOfficerId(e.target.value === '' ? '' : Number(e.target.value))}
                  aria-label="Pilih petugas awal rotasi"
                  className="bg-transparent text-slate-800 text-xs font-bold px-2.5 py-2 outline-none max-w-[170px] cursor-pointer"
                >
                  <option value="">-- Mulai Dari Petugas --</option>
                  {officers.map(o => <option key={o.id} value={o.id}>{o.nama}</option>)}
                </select>
                <button 
                  type="button"
                  onClick={generateOtomatis}
                  disabled={officers.length === 0}
                  className="bg-slate-800 hover:bg-slate-900 text-white font-bold px-3.5 min-h-[38px] rounded-lg text-xs flex items-center gap-1.5 transition-colors disabled:opacity-40"
                >
                  <Wand2 size={13} /> Isi Otomatis
                </button>
              </div>
            </div>

            {/* Quick Metrics */}
            <div className="flex flex-wrap items-center gap-2.5 w-full xl:w-auto justify-start xl:justify-end text-xs font-medium text-slate-600">
              <div className="flex items-center gap-1.5 bg-slate-100 px-3 py-2 rounded-xl tabular-nums">
                <Users size={14} className="text-slate-500" />
                <span>Petugas: <strong className="text-slate-900">{officers.length}</strong></span>
              </div>
              <div className="flex items-center gap-1.5 bg-slate-100 px-3 py-2 rounded-xl tabular-nums">
                <CalendarCheck size={14} className="text-slate-500" />
                <span>Hari Kerja: <strong className="text-slate-900">{workdaysCount}</strong></span>
              </div>
              <div className="flex items-center gap-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-2 rounded-xl font-bold tabular-nums">
                <CheckCircle2 size={14} />
                <span>Shift Terisi: {assignedCount}</span>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-bold text-slate-700">Libur Manual:</span>
              <input
                type="date"
                value={manualDateInput}
                onChange={(e) => setManualDateInput(e.target.value)}
                aria-label="Pilih tanggal libur manual"
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 min-h-[42px] text-xs font-semibold text-slate-800 outline-none focus:border-slate-400 tabular-nums"
              />
              <button
                type="button"
                onClick={handleAddManualHoliday}
                disabled={!manualDateInput}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[42px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors disabled:opacity-40"
              >
                <Plus size={14} />
                <span>Tambah Libur</span>
              </button>
              <span className="text-xs text-slate-500 font-medium">
                Atau klik angka tanggal di tabel untuk menandai libur manual.
              </span>
            </div>

            {currentMonthManualHolidays.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {currentMonthManualHolidays.map((dateStr) => {
                  const dayNum = parseInt(dateStr.split('-')[2], 10);
                  return (
                    <span
                      key={dateStr}
                      className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold tabular-nums"
                    >
                      <span>Tgl {dayNum}</span>
                      <button
                        type="button"
                        onClick={() => toggleManualHolidayDate(dateStr)}
                        aria-label={`Hapus libur tanggal ${dayNum}`}
                        className="w-7 h-7 rounded-md hover:bg-rose-200/70 flex items-center justify-center transition-colors"
                        title="Hapus libur manual"
                      >
                        <X size={12} />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Info Legend Notice */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-600 flex flex-wrap items-center gap-4">
          <span className="font-bold text-slate-700">Petunjuk:</span>
          <div className="flex items-center gap-1.5">
            <div className="w-3.5 h-3.5 bg-green-500 rounded border border-black"></div>
            <span>Klik kolom untuk bertugas</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3.5 h-3.5 bg-white rounded border border-black"></div>
            <span>Tidak bertugas</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3.5 h-3.5 bg-red-600 rounded border border-black"></div>
            <span>Hari libur / weekend / libur manual</span>
          </div>
        </div>
      </div>

      {/* Printable Area */}
      <div id="printable-area" className="bg-white print:bg-transparent rounded-2xl border border-slate-200 print:border-none p-6 md:p-8 print:p-0 overflow-x-auto print:overflow-visible shadow-sm print:shadow-none">
        
        {/* Document Header */}
        <div className="text-center font-bold text-black uppercase mb-6 leading-tight">
          <h2 className="text-base md:text-lg">JADWAL PETUGAS GERAI MAL PELAYANAN PUBLIK</h2>
          <h2 className="text-base md:text-lg">DINAS LINGKUNGAN HIDUP KABUPATEN SRAGEN</h2>
        </div>

        <div className="flex font-bold text-black text-xs md:text-sm mb-3 gap-4 uppercase tabular-nums">
          <div className="w-16">BULAN</div>
          <div className="w-28">: {months[selectedMonth]}</div>
          <div>{selectedYear}</div>
        </div>

        {/* Table */}
        {isTableLoading ? (
          <div className="py-16 flex items-center justify-center print:hidden">
            <LottieLoader size={120} text="MEMUAT JADWAL MPP..." />
          </div>
        ) : officers.length === 0 ? (
          <div className="py-12 px-4 text-center bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl space-y-3 print:hidden">
            <Users size={28} className="mx-auto text-slate-400" />
            <p className="text-sm font-bold text-slate-800">Belum ada petugas MPP terdaftar.</p>
            <Link
              href="/pengaturan/petugas-mpp"
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold transition-colors"
            >
              <Settings size={14} /> Tambah Petugas MPP
            </Link>
          </div>
        ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border-2 border-black text-xs text-black">
            <thead>
              <tr>
                <th className="border-2 border-black py-2 px-2 w-10 text-center" rowSpan={2}>No.</th>
                <th className="border-2 border-black py-2 px-3 min-w-[160px] text-left sticky left-0 z-10 bg-white print:static" rowSpan={2}>Nama Petugas</th>
                <th className="border-2 border-black py-1 text-center" colSpan={31}>Tanggal</th>
              </tr>
              <tr>
                {Array.from({length: 31}).map((_, i) => {
                  const day = i + 1;
                  const isValidDay = day <= daysInMonth;
                  const dateStr = isValidDay ? formatDateStr(day) : '';
                  const isManual = isValidDay && manualHolidays.includes(dateStr);
                  const isAutoHol = isValidDay && (holidays.includes(dateStr) || isWeekend(day));
                  const canToggleManual = isValidDay && !isAutoHol;
                  const dayInitial = isValidDay ? dayInitials[new Date(selectedYear, selectedMonth, day).getDay()] : '';

                  return (
                    <th
                      key={i}
                      className={`border border-black p-0 text-center w-7 text-xs tabular-nums ${
                        !isValidDay
                          ? 'bg-black text-black border-black'
                          : isManual
                            ? 'bg-rose-100 text-rose-800 print:bg-transparent print:text-black'
                            : isAutoHol
                              ? 'bg-slate-100 text-rose-700 print:bg-transparent print:text-black'
                              : ''
                      }`}
                    >
                      {isValidDay ? (
                        canToggleManual ? (
                          <button
                            type="button"
                            onClick={() => toggleManualHolidayDate(dateStr)}
                            aria-pressed={isManual}
                            aria-label={isManual ? `Batalkan libur manual tanggal ${day}` : `Tandai tanggal ${day} sebagai libur manual`}
                            title={isManual ? `Tanggal ${day} (Libur Manual) - klik untuk batalkan` : `Tanggal ${day} - klik untuk tandai libur manual`}
                            className="w-full py-1 px-0.5 hover:bg-rose-50 transition-colors flex flex-col items-center leading-tight print:pointer-events-none"
                          >
                            <span>{day}</span>
                            <span className="text-[10px] font-normal text-slate-400 print:hidden">{dayInitial}</span>
                          </button>
                        ) : (
                          <div className="py-1 px-0.5 flex flex-col items-center leading-tight">
                            <span>{day}</span>
                            <span className="text-[10px] font-semibold text-rose-600 print:hidden">{dayInitial}</span>
                          </div>
                        )
                      ) : ''}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {officers.map((officer, index) => (
                <tr key={officer.id}>
                  <td className="border border-black text-center py-1.5 text-xs font-semibold tabular-nums">{index + 1}</td>
                  <td className="border border-black px-2.5 py-1.5 text-xs font-medium whitespace-nowrap sticky left-0 z-10 bg-white print:static">
                    <div className="flex items-center justify-between gap-2">
                      <span>{officer.nama}</span>
                      {officers.length > 1 && (
                        <span className="inline-flex items-center gap-0.5 print:hidden">
                          <button
                            type="button"
                            onClick={() => moveOfficer(index, -1)}
                            disabled={index === 0}
                            aria-label={`Naikkan urutan ${officer.nama}`}
                            title="Pindah ke atas"
                            className="p-0.5 rounded hover:bg-slate-200 text-slate-600 disabled:opacity-25 transition-colors"
                          >
                            <ChevronUp size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveOfficer(index, 1)}
                            disabled={index === officers.length - 1}
                            aria-label={`Turunkan urutan ${officer.nama}`}
                            title="Pindah ke bawah"
                            className="p-0.5 rounded hover:bg-slate-200 text-slate-600 disabled:opacity-25 transition-colors"
                          >
                            <ChevronDown size={13} />
                          </button>
                        </span>
                      )}
                    </div>
                  </td>
                  {Array.from({length: 31}).map((_, i) => {
                    const day = i + 1;
                    const key = `${officer.id}_${selectedYear}_${selectedMonth}_${day}`;
                    const isActive = !!schedule[key];
                    const isHol = isHoliday(day);
                    const isInvalid = day > daysInMonth;
                    
                    let bgColorClass = 'bg-white';
                    if (isInvalid) bgColorClass = 'bg-black print:bg-black';
                    else if (isHol) bgColorClass = 'bg-red-600 print:bg-red-600';
                    else if (isActive) bgColorClass = 'bg-green-500 print:bg-green-500';

                    return (
                      <td 
                        key={i} 
                        className={`border border-black print:border-black ${bgColorClass} print-exact-color h-7 min-w-[26px] p-0 text-center transition-colors`}
                        style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
                      >
                        {!isInvalid && !isHol && (
                          <button
                            type="button"
                            onClick={() => toggleSchedule(officer.id, day)}
                            aria-pressed={isActive}
                            aria-label={`${officer.nama}, tanggal ${day}: ${isActive ? 'Bertugas' : 'Tidak bertugas'}`}
                            title={`${officer.nama} - Tgl ${day}: ${isActive ? 'Bertugas' : 'Klik untuk jadwalkan'}`}
                            className="w-full h-7 block cursor-pointer print:hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-inset"
                          />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        )}

        {/* Footer Area */}
        <div className="mt-6 flex flex-col sm:flex-row justify-between items-start text-black gap-6">
          {/* Legend */}
          <div className="text-xs">
            <div className="font-bold mb-2">Keterangan :</div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-7 h-3.5 bg-green-500 border border-black print-exact-color" style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}></div>
              <span>: Bertugas</span>
            </div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-7 h-3.5 bg-white border border-black print-exact-color" style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}></div>
              <span>: Tidak Bertugas</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-7 h-3.5 bg-red-600 border border-black print-exact-color" style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}></div>
              <span>: Libur / Akhir Pekan</span>
            </div>
          </div>

          {/* Signature */}
          <div className="text-xs md:text-sm text-center sm:mr-8 pt-4 sm:pt-6">
            <div className="mb-16">
              <p>Mengetahui,</p>
              <p className="font-semibold">Kepala Bidang Perencanaan, Pengaduan,</p>
              <p className="font-semibold">dan Peningkatan Kapasitas Lingkungan Hidup</p>
            </div>
            <div className="font-bold border-b border-black pb-0.5 inline-block">
              Lukman Farid, S.Hut., M.T.
            </div>
            <div>NIP. 19710426 199903 008</div>
          </div>
        </div>

      </div>

      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-area, #printable-area * {
            visibility: visible;
          }
          #printable-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            border: none !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .print-exact-color {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          @page {
            size: landscape;
            margin: 1cm;
          }
        }
      `}</style>
    </div>
  );
}
