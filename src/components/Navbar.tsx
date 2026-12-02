'use client';

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { LayoutDashboard, ShieldCheck, Map, Settings, LogOut, MessageSquareWarning, Archive, Search } from 'lucide-react'
import { handleLogout } from '@/app/login/actions'
import { usePathname } from 'next/navigation'
import BidiLogo from './BidiLogo'
import GlobalSearchModal from './GlobalSearchModal'

export default function Navbar() {
  const pathname = usePathname();
  const [isKegiatanOpen, setIsKegiatanOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const kegiatanRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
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
      <ul className="flex items-center gap-2 sm:gap-4 text-xs sm:text-sm font-black text-slate-700 uppercase tracking-widest ">
        {/* Kegiatan Dropdown - Only visible on smaller screens (below lg) */}
        <li ref={kegiatanRef} className="relative group block lg:hidden">
          <button
            type="button"
            onClick={() => setIsKegiatanOpen((prev) => !prev)}
            aria-expanded={isKegiatanOpen}
            aria-label="Menu Kegiatan"
            className="flex items-center gap-2 px-3 py-2 min-h-[42px] rounded-xl hover:bg-slate-100 hover:text-slate-900 hover:shadow-sm hover:border-slate-200 border-2 border-transparent transition-all"
          >
            <LayoutDashboard size={18} />
            <span className="hidden sm:inline">KEGIATAN</span>
          </button>
          <div className={`absolute left-0 top-full pt-2 w-48 transition-all z-50 ${isKegiatanOpen ? 'opacity-100 visible' : 'opacity-0 invisible group-hover:opacity-100 group-hover:visible'}`}>
            <div className="bg-white border border-slate-200 rounded-xl shadow-lg flex flex-col overflow-hidden">
              <Link href="/perizinan" onClick={() => setIsKegiatanOpen(false)} className="px-4 py-3 text-xs sm:text-sm font-bold text-slate-900 hover:bg-emerald-50 hover:text-emerald-800 border-b-2 border-slate-200 flex items-center gap-2">
                <LayoutDashboard size={16} /> Perizinan
              </Link>
              <Link href="/pengawasan" onClick={() => setIsKegiatanOpen(false)} className="px-4 py-3 text-xs sm:text-sm font-bold text-slate-900 hover:bg-sky-50 hover:text-sky-800 border-b-2 border-slate-200 flex items-center gap-2">
                <ShieldCheck size={16} /> Pengawasan
              </Link>
              <Link href="/pengaduan" onClick={() => setIsKegiatanOpen(false)} className="px-4 py-3 text-xs sm:text-sm font-bold text-slate-900 hover:bg-orange-50 hover:text-orange-800 flex items-center gap-2">
                <MessageSquareWarning size={16} /> Pengaduan
              </Link>
            </div>
          </div>
        </li>

        {/* Individual Items - Only visible on large screens (lg and above) */}
        <li className="hidden lg:block ">
          <Link href="/perizinan" className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-emerald-50 hover:text-emerald-800 hover:shadow-sm hover:border-slate-200 border-2 border-transparent transition-all">
            <LayoutDashboard size={18} />
            <span>Perizinan</span>
          </Link>
        </li>
        <li className="hidden lg:block ">
          <Link href="/pengawasan" className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-sky-50 hover:text-sky-800 hover:shadow-sm hover:border-slate-200 border-2 border-transparent transition-all">
            <ShieldCheck size={18} />
            <span>Pengawasan</span>
          </Link>
        </li>
        <li className="hidden lg:block ">
          <Link href="/pengaduan" className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-orange-50 hover:text-orange-800 hover:shadow-sm hover:border-slate-200 border-2 border-transparent transition-all">
            <MessageSquareWarning size={18} />
            <span>Pengaduan</span>
          </Link>
        </li>
        <li className="">
          <Link href="/peta" className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-teal-50 hover:text-teal-800 hover:shadow-sm hover:border-slate-200 border-2 border-transparent transition-all">
            <Map size={18} />
            <span className="hidden md:inline">Peta Lokasi</span>
          </Link>
        </li>
        <li className="">
          <Link href="/arsip" className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-slate-100 hover:text-slate-900 hover:shadow-sm hover:border-slate-200 border-2 border-transparent transition-all">
            <Archive size={18} />
            <span className="hidden sm:inline">Arsip</span>
          </Link>
        </li>
      </ul>
      <div className="h-6 w-px bg-slate-300 rounded-full block"></div>
      <button
        type="button"
        onClick={() => setIsSearchOpen(true)}
        className="flex items-center justify-center w-11 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 shadow-sm transition-all text-slate-700 shrink-0"
        title="Pencarian Cepat (Ctrl+K)"
        aria-label="Pencarian Cepat"
      >
        <Search size={18} className="text-slate-900" />
      </button>
      <Link
        href="/pengaturan"
        className={`flex items-center justify-center w-11 h-11 rounded-xl border transition-colors shrink-0 ${
          pathname?.startsWith('/pengaturan')
            ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
            : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-900 shadow-sm'
        }`}
        title="Pengaturan Master Data"
        aria-label="Pengaturan Master Data"
      >
        <Settings size={18} />
      </Link>
      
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
