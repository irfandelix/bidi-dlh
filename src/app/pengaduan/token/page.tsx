'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
const supabase = createClient();
import { ShieldCheck, ArrowRight, AlertTriangle } from 'lucide-react';
import LottieLoader from '@/components/LottieLoader';

function TokenForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // Ambil token dari URL jika ada
    const urlToken = searchParams.get('token');
    if (urlToken) {
      setToken(urlToken);
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const cleanToken = token.trim().toUpperCase();
      const { data, error: sbError } = await supabase
        .from('pengaduans')
        .select('id, token, status_tahapan, nama_pelapor, catatan_verlap, hasil_verlap, ba_url')
        .eq('token', cleanToken)
        .single();

      if (sbError || !data) {
        throw new Error('Token tidak ditemukan! Cek kembali link atau kode tokennya.');
      }
      
      const aduanData = data as any;

      // Smart routing:
      // Jika aduan sudah diverifikasi lapangan, ditindaklanjuti, atau selesai, langsung arahkan ke halaman hasil / pelacakan publik
      const isAlreadyProcessed = 
        aduanData.status_tahapan === 'Sudah Diverifikasi Lapangan' || 
        aduanData.status_tahapan === 'Ditindaklanjuti' || 
        aduanData.status_tahapan === 'Selesai' ||
        aduanData.status_tahapan === 'BA Selesai' ||
        !!aduanData.catatan_verlap || 
        !!aduanData.hasil_verlap || 
        !!aduanData.ba_url;

      if (isAlreadyProcessed) {
        router.push(`/pengaduan/hasil/${aduanData.token || cleanToken}`);
      } else {
        // Jika form masih menunggu isian pelapor
        router.push(`/pengaduan/isi/${aduanData.id}`);
      }
    } catch (err: any) {
      setError(err.message || 'Terjadi kesalahan saat verifikasi token.');
      setLoading(false);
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

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <input 
            type="text" 
            required 
            aria-label="Kode token pengaduan"
            placeholder="CONTOH: ADN-A8B9C2" 
            value={token}
            onChange={(e) => setToken(e.target.value.toUpperCase())}
            className="w-full text-center px-6 py-5 rounded-2xl border border-orange-200 bg-orange-50/70 font-mono font-bold tabular-nums text-xl md:text-2xl uppercase tracking-widest text-slate-900 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200 focus:bg-white transition-all shadow-inner"
          />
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
    <div className="flex flex-col items-center justify-center min-h-screen p-6 bg-white">
      <Suspense fallback={<LottieLoader size={150} text="MEMUAT DATA..." />}>
        <TokenForm />
      </Suspense>
    </div>
  );
}
