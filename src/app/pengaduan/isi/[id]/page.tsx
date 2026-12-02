'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
const supabase = createClient();
import { Save, Upload, ShieldCheck, User, MapPin, FileText } from 'lucide-react';
import { use } from 'react';
import LottieLoader from '@/components/LottieLoader';

export default function IsiFormPengaduanPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const { id } = use(params);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  
  const [pengaduan, setPengaduan] = useState<any>(null);
  const [fileDokumentasi, setFileDokumentasi] = useState<File | null>(null);

  useEffect(() => {
    async function loadData() {
      const { data, error } = await supabase
        .from('pengaduans')
        .select('*')
        .eq('id', id)
        .single();
        
      if (error || !data) {
        setErrorMsg('Data tiket pengaduan tidak ditemukan.');
      } else {
        setPengaduan(data);
      }
      setLoading(false);
    }
    loadData();
  }, [id]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');

    const formData = new FormData(e.currentTarget);
    const nama_pelapor = formData.get('nama_pelapor') as string;
    const telp_pelapor = formData.get('telp_pelapor') as string;
    const nama_terlapor = formData.get('nama_terlapor') as string;
    const lokasi_aduan = formData.get('lokasi_aduan') as string;
    const deskripsi = formData.get('deskripsi') as string;

    let dokumentasi_url = pengaduan?.dokumentasi_url || '';

    try {
      // 1. Upload Dokumentasi if exists
      if (fileDokumentasi) {
        const uploadData = new FormData();
        uploadData.append('file', fileDokumentasi);
        // Use 'perihal' for folder name
        uploadData.append('folderName', pengaduan.perihal || `ADUAN-${id}`);
        
        const uploadRes = await fetch('/api/pengaduan/upload', {
          method: 'POST',
          body: uploadData
        });
        const uploadResult = await uploadRes.json();
        if (!uploadRes.ok) throw new Error(uploadResult.error || 'Gagal mengunggah file Dokumentasi');
        dokumentasi_url = uploadResult.url;
      }

      // 2. Submit Data
      const payload = {
        id,
        nama_pelapor,
        telp_pelapor,
        nama_terlapor,
        lokasi_aduan,
        deskripsi,
        dokumentasi_url,
      };

      const res = await fetch('/api/pengaduan/bap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      const result = await res.json();
      
      if (!res.ok) {
        throw new Error(result.error || 'Gagal menyimpan isian pengaduan');
      }

      setSuccessMsg('Terima kasih, form pengaduan Anda telah berhasil disubmit dan akan segera diproses.');
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <LottieLoader size={24} />
        <h2 className="text-xl font-bold text-slate-800 mt-3">Memuat Form...</h2>
      </div>
    );
  }

  if (errorMsg && !pengaduan) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4">
        <div role="alert" className="bg-rose-50 text-rose-900 border border-rose-200 p-8 rounded-3xl text-center shadow-sm">
          <h2 className="text-2xl font-bold text-rose-900 mb-2">Akses Ditolak</h2>
          <p className="font-semibold text-rose-800">{errorMsg}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto py-8 space-y-8 px-4 pb-20">
      
      {/* HEADER TIKET INFO */}
      <div className="bg-white text-slate-900 p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm relative overflow-hidden">
        <div className="relative z-10">
          <div className="inline-block bg-orange-50 text-orange-700 border border-orange-200 font-bold px-4 py-1 rounded-full text-xs uppercase tracking-wider mb-4">
            FORMULIR ISIAN PELAPOR
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 mb-2">Formulir Pengaduan</h1>
          <p className="text-slate-600 font-medium max-w-xl">
            Silakan lengkapi formulir di bawah ini dengan data yang valid dan dapat dipertanggungjawabkan.
          </p>
          
          <div className="mt-6 bg-orange-50/70 p-5 sm:p-6 rounded-2xl border border-orange-200 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="text-orange-800 text-xs font-bold uppercase tracking-wider">KODE TOKEN TIKET</p>
              <p className="text-2xl font-mono font-bold tabular-nums text-slate-900 mt-1">{pengaduan.token}</p>
            </div>
            <div>
              <p className="text-orange-800 text-xs font-bold uppercase tracking-wider">PERIHAL / INDIKASI KASUS</p>
              <p className="text-lg font-bold text-slate-900 leading-tight mt-1">{pengaduan.perihal}</p>
            </div>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="bg-rose-50 text-rose-900 p-4 rounded-xl text-sm font-bold border border-rose-200 shadow-sm">
          {errorMsg}
        </div>
      )}

      {successMsg ? (
        <div className="bg-emerald-50 border border-emerald-200 shadow-sm rounded-3xl p-10 text-center space-y-6">
          <div className="w-20 h-20 bg-emerald-600 text-white rounded-2xl flex items-center justify-center mx-auto shadow-sm">
            <ShieldCheck size={40} />
          </div>
          <div>
            <h3 className="text-2xl font-bold text-emerald-950">{successMsg}</h3>
            <p className="text-base font-medium text-emerald-800 mt-2">Data pengaduan Anda beserta lampiran dokumentasi telah diamankan di dalam sistem Dinas Lingkungan Hidup.</p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-3xl p-6 md:p-10 shadow-sm space-y-8">
          
          {/* IDENTITAS PELAPOR */}
          <div className="space-y-6">
            <h3 className="flex items-center gap-2 text-xl font-bold text-slate-900 border-b border-slate-200 pb-2 tracking-tight">
              <User size={22} className="text-orange-600" /> A. Identitas Pelapor
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-bold text-slate-800 mb-2">
                  Nama Lengkap Pelapor <span className="text-rose-600">*</span>
                </label>
                <input type="text" name="nama_pelapor" required defaultValue={pengaduan.nama_pelapor}
                  className="w-full bg-white border border-slate-200 text-slate-900 font-semibold rounded-xl px-4 py-3.5 focus:border-orange-500 focus:ring-2 focus:ring-orange-200 transition-all outline-none" />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-800 mb-2">
                  No. Telepon / WhatsApp <span className="text-rose-600">*</span>
                </label>
                <input type="tel" name="telp_pelapor" required defaultValue={pengaduan.telp_pelapor}
                  className="w-full bg-white border border-slate-200 text-slate-900 font-semibold font-mono tabular-nums rounded-xl px-4 py-3.5 focus:border-orange-500 focus:ring-2 focus:ring-orange-200 transition-all outline-none" />
              </div>
            </div>
          </div>

          {/* DETAIL KASUS */}
          <div className="space-y-6 pt-4">
            <h3 className="flex items-center gap-2 text-xl font-bold text-slate-900 border-b border-slate-200 pb-2 tracking-tight">
              <MapPin size={22} className="text-orange-600" /> B. Detail Kasus &amp; Terlapor
            </h3>
            <div>
              <label className="block text-sm font-bold text-slate-800 mb-2">
                Nama Perusahaan / Pihak Terlapor <span className="text-rose-600">*</span>
              </label>
              <input type="text" name="nama_terlapor" required defaultValue={pengaduan.nama_terlapor}
                className="w-full bg-white border border-slate-200 text-slate-900 font-semibold rounded-xl px-4 py-3.5 focus:border-orange-500 focus:ring-2 focus:ring-orange-200 transition-all outline-none" />
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-800 mb-2">
                Lokasi Kejadian / Alamat Terlapor <span className="text-rose-600">*</span>
              </label>
              <textarea name="lokasi_aduan" required rows={3} defaultValue={pengaduan.lokasi_aduan}
                className="w-full bg-white border border-slate-200 text-slate-900 font-semibold rounded-xl px-4 py-3.5 focus:border-orange-500 focus:ring-2 focus:ring-orange-200 transition-all outline-none resize-none" />
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-800 mb-2">
                Deskripsi / Kronologi Kejadian <span className="text-rose-600">*</span>
              </label>
              <textarea name="deskripsi" required rows={5} defaultValue={pengaduan.deskripsi}
                className="w-full bg-white border border-slate-200 text-slate-900 font-semibold rounded-xl px-4 py-3.5 focus:border-orange-500 focus:ring-2 focus:ring-orange-200 transition-all outline-none resize-none" />
            </div>
          </div>

          {/* DOKUMENTASI */}
          <div className="space-y-6 pt-4">
            <h3 className="flex items-center gap-2 text-xl font-bold text-slate-900 border-b border-slate-200 pb-2 tracking-tight">
              <FileText size={22} className="text-orange-600" /> C. Bukti Lampiran
            </h3>
            
            {pengaduan.dokumentasi_url && (
              <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-emerald-900">Dokumentasi Sudah Diunggah</p>
                  <p className="text-xs font-medium text-emerald-700">Anda dapat menimpanya dengan mengunggah file baru di bawah ini jika diperlukan.</p>
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm font-bold text-slate-800 mb-2">
                Unggah File Dokumentasi / Bukti (PDF, Gambar)
              </label>
              <div className="relative overflow-hidden w-full bg-slate-50 border-2 border-dashed border-slate-300 rounded-xl p-8 text-center hover:bg-orange-50/50 hover:border-orange-400 transition-colors cursor-pointer flex flex-col items-center justify-center gap-3 group">
                <input type="file" aria-label="Unggah file dokumentasi" onChange={(e) => setFileDokumentasi(e.target.files?.[0] || null)} className="absolute inset-0 opacity-0 cursor-pointer z-10" />
                <Upload size={32} className="text-slate-400 group-hover:text-orange-600 transition-colors" />
                <div>
                  <p className="text-sm font-bold text-slate-700">
                    {fileDokumentasi ? <span className="text-orange-600 font-bold">File Terpilih: {fileDokumentasi.name}</span> : 'Klik atau tarik file bukti/dokumentasi ke sini'}
                  </p>
                  <p className="text-xs font-bold text-slate-500 mt-1 uppercase">Maks 10MB</p>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-200 flex justify-end">
            <button type="submit" disabled={submitting} 
              className="w-full md:w-auto min-h-[44px] px-10 py-4 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl border border-orange-700 shadow-sm transition-colors flex items-center justify-center gap-2 uppercase tracking-wider text-sm disabled:opacity-70">
              {submitting ? <LottieLoader size={24} /> : <Save size={20} />}
              Simpan &amp; Kirim Formulir
            </button>
          </div>

        </form>
      )}
    </div>
  );
}
