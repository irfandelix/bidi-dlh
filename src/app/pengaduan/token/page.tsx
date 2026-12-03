'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ShieldCheck, ArrowRight, AlertTriangle, ClipboardPaste } from 'lucide-react';
import LottieLoader from '@/components/LottieLoader';

async function resolvePengaduanRoute(cleanToken: string): Promise<string> {
  const res = await fetch(`/api/pengaduan/${encodeURIComponent(cleanToken)}`, {
    cache: 'no-store',
  });
  const json = await res.json().catch(() => ({}));

  if (!res.ok || !json?.data) {
    throw new Error(json?.error || 'Token tidak ditemukan! Cek kembali link atau kode tokennya.');
  }

  const aduanData = json.data;
  const isAlreadyProcessed =
    aduanData.status_tahapan === 'Sudah Diverifikasi Lapangan' ||
    aduanData.status_tahapan === 'Ditindaklanjuti' ||
    aduanData.status_tahapan === 'Selesai' ||
    aduanData.status_tahapan === 'BA Selesai' ||
    !!aduanData.catatan_verlap ||
    !!aduanData.hasil_verlap ||
    !!aduanData.ba_url;

  return isAlreadyProcessed
    ? `/pengaduan/hasil/${aduanData.token || cleanToken}`
    : `/pengaduan/isi/${aduanData.id}`;
}

function TokenForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialToken = (searchParams.get('token') || '').trim().toUpperCase();
  
  const [token, setToken] = useState(initialToken);
  const [loading, setLoading] = useState(Boolean(initialToken));
  const [error, setError] = useState('');

  const verifyToken = useCallback(async (tokenToVerify: string) => {
    const cleanToken = tokenToVerify.trim().toUpperCase();
    if (!cleanToken) return;

    setLoading(true);
    setError('');

    try {
      const target = await resolvePengaduanRoute(cleanToken);
      router.push(target);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat verifikasi token.');
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (!initialToken) return;
    let active = true;
    resolvePengaduanRoute(initialToken)
      .then((target) => {
        if (active) router.push(target);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat verifikasi token.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialToken, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await verifyToken(token);
  };

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setToken(text.trim().toUpperCase());
        setError('');
      }
    } catch {
      // Clipboard access denied
    }
  };

  return (
    <div className="w-full max-w-sm bg-white p-8 rounded-3xl shadow-sm border border-slate-200 text-center relative overflow-hidden">
      
      <div className="w-20 h-20 bg-orange-50 text-orange-600 border border-orange-200 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-xs">
        <ShieldCheck size={40} />
      </div>

      <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-2 tracking-tight">Verifikasi Token Pengaduan</h2>
      <p className="text-sm font-medium text-slate-600 mb-8 px-2 leading-relaxed">
        Masukkan kode unik aduan (ADN-XXXXXX) untuk mengisi laporan atau memantau hasil verifikasi lapangan.
      </p>

      {error && (
        <div role="alert" className="bg-rose-50 text-rose-900 text-xs font-semibold p-4 rounded-xl border border-rose-200 mb-6 flex items-center justify-center gap-2 shadow-xs">
          <AlertTriangle size={16} className="text-rose-600 shrink-0" /> <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="relative">
          <input 
            type="text" 
            required 
            aria-label="Kode token pengaduan"
            placeholder="CONTOH: ADN-A8B9C2" 
            value={token}
            onChange={(e) => setToken(e.target.value.toUpperCase())}
            className="w-full text-center pl-6 pr-12 py-5 rounded-2xl border border-orange-200 bg-orange-50/70 font-mono font-bold tabular-nums text-xl md:text-2xl uppercase tracking-widest text-slate-900 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200 focus:bg-white transition-all shadow-inner"
          />
          <button
            type="button"
            onClick={handlePasteClipboard}
            title="Tempel dari clipboard"
            aria-label="Tempel token dari clipboard"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-xl text-slate-500 hover:text-orange-700 hover:bg-orange-100 transition-colors"
          >
            <ClipboardPaste size={18} />
          </button>
        </div>
        
        <button 
          type="submit" 
          disabled={loading || !token}
          className="w-full min-h-[44px] bg-orange-600 hover:bg-orange-700 disabled:bg-slate-300 disabled:border-slate-300 text-white font-bold py-4 rounded-2xl border border-orange-700 shadow-sm transition-colors flex items-center justify-center gap-2 uppercase tracking-wider text-sm"
        >
          {loading ? (
            <><LottieLoader size={24} /> Memverifikasi...</>
          ) : (
            <>Masuk ke Form <ArrowRight size={20} /></>
          )}
        </button>
      </form>
    </div>
  );
}

export default function VerifikasiTokenPengaduan() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100dvh-7rem)] p-6">
      <Suspense fallback={<LottieLoader size={150} text="MEMUAT DATA..." />}>
        <TokenForm />
      </Suspense>
    </div>
  );
}
