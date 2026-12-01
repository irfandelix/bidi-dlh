'use client';

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { LayoutDashboard, ShieldCheck, Map, Settings, LogOut, MessageSquareWarning, Archive, PhoneCall, Award, Users, Store, Search, ChevronRight } from 'lucide-react'
import { handleLogout } from '@/app/login/actions'
import { usePathname } from 'next/navigation'
import BidiLogo from './BidiLogo'
import GlobalSearchModal from './GlobalSearchModal'

export default function Navbar() {
  const pathname = usePathname();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isKegiatanOpen, setIsKegiatanOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);
  const kegiatanRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    setIsSettingsOpen(false);
    setIsKegiatanOpen(false);
    setIsSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(event.target as Node)) {
        setIsSettingsOpen(false);
      }
      if (kegiatanRef.current && !kegiatanRef.current.contains(event.target as Node)) {
        setIsKegiatanOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (pathname === '/login') {
    return null;
  }

  return (
    <>
    <nav className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-white border border-slate-200 shadow-md rounded-2xl px-3 sm:px-6 py-3 flex items-center gap-2 sm:gap-4 w-max max-w-[95vw] overflow-visible">
      <div className=""><BidiLogo /></div>
      <div className="h-6 w-px bg-slate-300 rounded-full"></div>
      <ul className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm font-black text-slate-700 uppercase tracking-widest">
        {/* Compact "Menu" box: Perizinan, Pengawasan, Pengaduan (expands inline on desktop, dropdown on mobile) */}
        <li ref={kegiatanRef} className="relative flex items-center">
          <div className="flex items-center bg-slate-100/80 border border-slate-200 rounded-xl p-0.5 transition-all">
            <button
              type="button"
              onClick={() => setIsKegiatanOpen((prev) => !prev)}
              aria-expanded={isKegiatanOpen}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                isKegiatanOpen ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-800 hover:bg-slate-200/80'
              }`}
            >
              <LayoutDashboard size={17} />
              <span>Menu</span>
              <ChevronRight size={14} className={`transition-transform duration-200 ${isKegiatanOpen ? 'rotate-180' : ''}`} />
            </button>

            {isKegiatanOpen && (
              <div className="hidden md:flex items-center gap-1 pl-1.5 pr-1 animate-in fade-in slide-in-from-right-2 duration-150">
                <Link
                  href="/perizinan/daftar"
                  onClick={() => setIsKegiatanOpen(false)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-black text-slate-800 hover:bg-amber-100 transition-colors whitespace-nowrap"
                >
                  <LayoutDashboard size={15} className="text-amber-600" />
                  <span>Perizinan</span>
                </Link>
                <Link
                  href="/pengawasan"
                  onClick={() => setIsKegiatanOpen(false)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-black text-slate-800 hover:bg-rose-100 transition-colors whitespace-nowrap"
                >
                  <ShieldCheck size={15} className="text-rose-600" />
                  <span>Pengawasan</span>
                </Link>
                <Link
                  href="/pengaduan"
                  onClick={() => setIsKegiatanOpen(false)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-black text-slate-800 hover:bg-fuchsia-100 transition-colors whitespace-nowrap"
                >
                  <MessageSquareWarning size={15} className="text-fuchsia-600" />
                  <span>Pengaduan</span>
                </Link>
              </div>
            )}
          </div>

          {isKegiatanOpen && (
            <div className="md:hidden absolute left-0 top-full pt-2 w-48 z-50">
              <div className="bg-white border border-slate-200 rounded-xl shadow-lg flex flex-col overflow-hidden">
                <Link href="/perizinan/daftar" onClick={() => setIsKegiatanOpen(false)} className="px-4 py-3 text-xs font-bold text-slate-900 hover:bg-amber-100 border-b border-slate-100 flex items-center gap-2">
                  <LayoutDashboard size={16} /> Perizinan
                </Link>
                <Link href="/pengawasan" onClick={() => setIsKegiatanOpen(false)} className="px-4 py-3 text-xs font-bold text-slate-900 hover:bg-rose-100 border-b border-slate-100 flex items-center gap-2">
                  <ShieldCheck size={16} /> Pengawasan
                </Link>
                <Link href="/pengaduan" onClick={() => setIsKegiatanOpen(false)} className="px-4 py-3 text-xs font-bold text-slate-900 hover:bg-fuchsia-100 flex items-center gap-2">
                  <MessageSquareWarning size={16} /> Pengaduan
                </Link>
              </div>
            </div>
          )}
        </li>
        <li className="">
          <Link href="/peta" className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-blue-100 hover:text-slate-900 hover:shadow-sm hover:border-slate-200 border-2 border-transparent transition-all">
            <Map size={18} />
            <span className="hidden md:inline">Peta Lokasi</span>
          </Link>
        </li>
        <li className="">
          <Link href="/arsip" className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-slate-200 hover:text-slate-900 hover:shadow-sm hover:border-slate-200 border-2 border-transparent transition-all">
            <Archive size={18} />
            <span className="hidden sm:inline">Arsip</span>
          </Link>
        </li>
      </ul>
      <div className="h-6 w-px bg-slate-300 rounded-full block"></div>
      <button
        type="button"
        onClick={() => setIsSearchOpen(true)}
        className="flex items-center gap-2 px-3 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 shadow-sm transition-all text-slate-700"
        title="Pencarian Cepat (Ctrl+K)"
        aria-label="Pencarian Cepat"
      >
        <Search size={17} className="text-slate-900 shrink-0" />
        <span className="hidden xl:inline text-xs font-black uppercase tracking-wider">Cari</span>
        <kbd className="hidden xl:inline-block px-1.5 py-0.5 text-[10px] font-mono font-bold bg-white border border-slate-300 rounded text-slate-500">Ctrl+K</kbd>
      </button>
      <div ref={settingsRef} className="relative group block">
        <button
          type="button"
          onClick={() => setIsSettingsOpen((prev) => !prev)}
          className="flex items-center justify-center w-11 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 shadow-sm transition-all"
          title="Pengaturan"
          aria-label="Pengaturan"
          aria-expanded={isSettingsOpen}
        >
          <Settings size={18} className="text-slate-900" />
        </button>
        <div className={`absolute right-0 top-full pt-2 w-52 transition-all z-50 ${isSettingsOpen ? 'opacity-100 visible' : 'opacity-0 invisible group-hover:opacity-100 group-hover:visible'}`}>
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl flex flex-col overflow-hidden p-1.5 space-y-0.5">
            <div className="px-3 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-100 mb-1">
              Pengaturan Master
            </div>
            <Link href="/pengaturan/tim-penilai" onClick={() => setIsSettingsOpen(false)} className="flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-700 hover:text-emerald-700 hover:bg-emerald-50 rounded-xl transition-colors">
              <Award size={15} className="text-emerald-600 shrink-0" />
              <span>Tim Penilai</span>
            </Link>
            <Link href="/pengaturan/tim-pengawas" onClick={() => setIsSettingsOpen(false)} className="flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-700 hover:text-teal-700 hover:bg-teal-50 rounded-xl transition-colors">
              <ShieldCheck size={15} className="text-teal-600 shrink-0" />
              <span>Tim Pengawas</span>
            </Link>
            <Link href="/pengaturan/tim-pengaduan" onClick={() => setIsSettingsOpen(false)} className="flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-700 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition-colors">
              <MessageSquareWarning size={15} className="text-rose-600 shrink-0" />
              <span>Tim Pengaduan</span>
            </Link>
            <Link href="/pengaturan/anggota-bidang" onClick={() => setIsSettingsOpen(false)} className="flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-700 hover:text-amber-700 hover:bg-amber-50 rounded-xl transition-colors">
              <Users size={15} className="text-amber-600 shrink-0" />
              <span>Anggota Bidang</span>
            </Link>
            <Link href="/pengaturan/petugas-mpp" onClick={() => setIsSettingsOpen(false)} className="flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-700 hover:text-teal-700 hover:bg-teal-50 rounded-xl transition-colors">
              <Store size={15} className="text-teal-600 shrink-0" />
              <span>Petugas MPP</span>
            </Link>
          </div>
        </div>
      </div>
      
      <form action={handleLogout} className="hidden sm:block">
        <button type="submit" aria-label="Keluar (Logout)" className="flex items-center justify-center w-11 h-11 rounded-xl bg-rose-300 hover:bg-rose-400 border border-slate-200 shadow-sm transition-all" title="Keluar (Logout)">
          <LogOut size={18} className="text-slate-900" />
        </button>
      </form>
    </nav>
    <GlobalSearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </>
  )
}
