'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  ArrowLeft, 
  Save, 
  PenTool, 
  Upload, 
  User, 
  X, 
  Plus, 
  Search, 
  Check, 
  Copy, 
  CheckCircle2, 
  FileText, 
  AlertCircle
} from 'lucide-react';
import LottieLoader from '@/components/LottieLoader';
import klasifikasiData from '@/data/klasifikasi.json';
import { appAlert } from '@/components/AppDialogProvider';

const LEVEL_1_CATEGORIES = [
  { code: '600', name: 'PEKERJAAN UMUM & LINGKUNGAN HIDUP' },
  { code: '000', name: 'UMUM & TATA USAHA' },
  { code: '800', name: 'KEPEGAWAIAN' },
  { code: '900', name: 'KEUANGAN DAERAH' },
  { code: '100', name: 'PEMERINTAHAN' },
  { code: '200', name: 'POLITIK' },
  { code: '300', name: 'KEAMANAN & KETERTIBAN' },
  { code: '400', name: 'KESEJAHTERAAN RAKYAT' },
  { code: '500', name: 'PEREKONOMIAN' },
  { code: '700', name: 'PENGAWASAN' }
];

export default function TambahNotaDinasPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [isSavingNomor, setIsSavingNomor] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  
  // Data Form
  const [pemohonId, setPemohonId] = useState('');
  const [namaNota, setNamaNota] = useState('');
  const [yth, setYth] = useState('Kepala Dinas Lingkungan Hidup Kab. Sragen');
  const [sifat, setSifat] = useState('Biasa');
  const [lampiran, setLampiran] = useState('-');
  const [tanggalNota, setTanggalNota] = useState(new Date().toISOString().split('T')[0]);
  const [dariBagian, setDariBagian] = useState('Umum');
  const [isSisipan, setIsSisipan] = useState(false);
  const [nomorSisipan, setNomorSisipan] = useState('');
  const [petugasList, setPetugasList] = useState<string[]>(['']);
  const [keterangan, setKeterangan] = useState('');
  const [file, setFile] = useState<File | null>(null);

  // Klasifikasi Bertingkat & Pencarian Cepat (khusus Umum)
  const [selectedKlasifikasi, setSelectedKlasifikasi] = useState('600.4 - LINGKUNGAN HIDUP');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [selectedL1, setSelectedL1] = useState('600');
  const [selectedL2, setSelectedL2] = useState('600.4');
  const [selectedL3, setSelectedL3] = useState('');

  // Anggota list
  const [anggota, setAnggota] = useState<any[]>([]);

  // State Nomor Terbit & Tersimpan
  const [previewNomor, setPreviewNomor] = useState('');
  const [savedNotaId, setSavedNotaId] = useState<number | null>(null);
  const [savedNomor, setSavedNomor] = useState<string>('');
  const [copied, setCopied] = useState(false);

  // Opsi Level 2 (Sub-Urusan)
  const level2Options = useMemo(() => {
    if (!selectedL1) return [];
    return (klasifikasiData as any[]).filter((k: any) => {
      const parts = k.code.split('.');
      return parts.length === 2 && parts[0] === selectedL1;
    });
  }, [selectedL1]);

  // Opsi Level 3 (Rincian)
  const level3Options = useMemo(() => {
    if (!selectedL2) return [];
    return (klasifikasiData as any[]).filter((k: any) => {
      const parts = k.code.split('.');
      return parts.length >= 3 && k.code.startsWith(selectedL2 + '.');
    });
  }, [selectedL2]);

  // Hasil Pencarian Cepat Kata Kunci
  const searchResults = useMemo(() => {
    if (!searchKeyword.trim()) return [];
    const q = searchKeyword.toLowerCase().trim();
    return (klasifikasiData as any[]).filter((k: any) => 
      k.code.toLowerCase().includes(q) || k.name.toLowerCase().includes(q)
    ).slice(0, 15);
  }, [searchKeyword]);

  const handleL1Change = (val: string) => {
    setSelectedL1(val);
    const l2List = (klasifikasiData as any[]).filter((k: any) => {
      const parts = k.code.split('.');
      return parts.length === 2 && parts[0] === val;
    });
    if (l2List.length > 0) {
      const firstL2 = l2List[0];
      setSelectedL2(firstL2.code);
      setSelectedL3('');
      setSelectedKlasifikasi(`${firstL2.code} - ${firstL2.name}`);
    } else {
      setSelectedL2('');
      setSelectedL3('');
      const l1Item = LEVEL_1_CATEGORIES.find(c => c.code === val);
      setSelectedKlasifikasi(`${val} - ${l1Item?.name || ''}`);
    }
  };

  const handleL2Change = (val: string) => {
    setSelectedL2(val);
    setSelectedL3('');
    const item = (klasifikasiData as any[]).find((k: any) => k.code === val);
    setSelectedKlasifikasi(item ? `${item.code} - ${item.name}` : val);
  };

  const handleL3Change = (val: string) => {
    setSelectedL3(val);
    if (!val) {
      const item = (klasifikasiData as any[]).find((k: any) => k.code === selectedL2);
      setSelectedKlasifikasi(item ? `${item.code} - ${item.name}` : selectedL2);
    } else {
      const item = (klasifikasiData as any[]).find((k: any) => k.code === val);
      setSelectedKlasifikasi(item ? `${item.code} - ${item.name}` : val);
    }
  };

  const handleSelectSearchResult = (k: any) => {
    setSelectedKlasifikasi(`${k.code} - ${k.name}`);
    setSearchKeyword('');
    // Sinkronisasi dropdown bertingkat
    const parts = k.code.split('.');
    if (parts.length >= 1) setSelectedL1(parts[0]);
    if (parts.length >= 2) setSelectedL2(`${parts[0]}.${parts[1]}`);
    if (parts.length >= 3) setSelectedL3(k.code);
    else setSelectedL3('');
  };

  const handleResetToDefault = () => {
    setSelectedL1('600');
    setSelectedL2('600.4');
    setSelectedL3('');
    setSelectedKlasifikasi('600.4 - LINGKUNGAN HIDUP');
    setSearchKeyword('');
  };


  const addPetugas = () => setPetugasList([...petugasList, '']);
  const removePetugas = (idx: number) => {
    const newArr = [...petugasList];
    newArr.splice(idx, 1);
    setPetugasList(newArr);
  };
  const updatePetugas = (idx: number, val: string) => {
    const newArr = [...petugasList];
    newArr[idx] = val;
    setPetugasList(newArr);
  };

  useEffect(() => {
    fetch('/api/pengaturan/anggota-bidang')
      .then(res => res.json())
      .then(res => setAnggota(res.data || []))
      .catch(console.error);
  }, []);

  // Fetch / kalkulasi pratinjau nomor otomatis secara real-time
  const fetchPreviewNomor = useCallback(async () => {
    if (savedNotaId) return; // Jika sudah tersimpan permanen, tidak perlu ganti preview

    try {
      const params = new URLSearchParams({
        action: 'next-number',
        tanggal: tanggalNota,
        bagian: dariBagian,
        kode_klasifikasi: selectedKlasifikasi,
        is_sisipan: isSisipan ? 'true' : 'false',
        nomor_sisipan: nomorSisipan
      });
      const res = await fetch(`/api/arsip-nota-dinas?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        if (json.nomor_otomatis) {
          setPreviewNomor(json.nomor_otomatis);
        }
      }
    } catch (err) {
      console.error('Failed to fetch preview nomor:', err);
    }
  }, [tanggalNota, dariBagian, selectedKlasifikasi, isSisipan, nomorSisipan, savedNotaId]);

  useEffect(() => {
    fetchPreviewNomor();
  }, [fetchPreviewNomor]);

  const handleTanggalChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setTanggalNota(val);
    
    if (val) {
      try {
        const res = await fetch('/api/arsip-nota-dinas/check-backdate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tanggal: val })
        });
        const data = await res.json();
        setIsSisipan(Boolean(data.isBackdate));
      } catch (err) {
        console.error('Failed to check backdate:', err);
      }
    }
  };

  // 1. Simpan Data & Terbitkan Nomor Resmi SEBELUM Upload
  const handleSaveAndGenerateNomor = async () => {
    if (!pemohonId) {
      appAlert('Pilih Pemohon (Anggota Bidang) terlebih dahulu!');
      return;
    }
    if (!namaNota.trim()) {
      appAlert('Isi Nota Dinas (Subjek / Hal) wajib diisi!');
      return;
    }
    if (!tanggalNota) {
      appAlert('Tanggal Nota wajib diisi!');
      return;
    }
    if (dariBagian === 'Umum' && !selectedKlasifikasi) {
      appAlert('Pilih Kode Klasifikasi untuk Bagian Umum!');
      return;
    }

    setIsSavingNomor(true);
    setErrorMsg('');

    try {
      const payload = {
        pemohon_id: pemohonId,
        nama_nota: namaNota,
        tanggal_nota: tanggalNota,
        dari_bagian: dariBagian,
        kode_klasifikasi: selectedKlasifikasi,
        yth,
        sifat,
        lampiran,
        petugas: petugasList.filter(p => p.trim() !== ''),
        is_sisipan: isSisipan,
        nomor_sisipan: nomorSisipan,
        keterangan: keterangan || null,
        file_url: null // belum di-upload pada tahap ini
      };

      const res = await fetch('/api/arsip-nota-dinas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || 'Gagal menyimpan dan menerbitkan nomor');
      }

      const returnedId = res.headers.get('X-Nota-Id');
      const returnedNomorRaw = res.headers.get('X-Nomor-Otomatis');
      const returnedNomor = returnedNomorRaw ? decodeURIComponent(returnedNomorRaw) : previewNomor;

      // Handle file download jika berupa DOCX
      const contentType = res.headers.get('Content-Type');
      if (contentType && contentType.includes('application/vnd.openxmlformats-officedocument.wordprocessingml.document')) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Nota_Dinas_${dariBagian}_${returnedNomor.replace(/\//g, '_')}.docx`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
      }

      if (returnedId) {
        setSavedNotaId(Number(returnedId));
      }
      setSavedNomor(returnedNomor);
      setSuccessMsg(`Nomor resmi berhasil diterbitkan: ${returnedNomor}. File template Word otomatis diunduh!`);
    } catch (err: any) {
      setErrorMsg(err.message || 'Terjadi kesalahan');
    } finally {
      setIsSavingNomor(false);
    }
  };

  // 2. Simpan Lampiran (setelah nomor sudah disimpan) atau Simpan Semua Sekaligus
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');

    try {
      let fileUrl = '';
      if (file) {
        const uploadData = new FormData();
        uploadData.append('file', file);
        const uploadRes = await fetch('/api/arsip-nota-dinas/upload', {
          method: 'POST',
          body: uploadData
        });
        const uploadResult = await uploadRes.json();
        if (!uploadRes.ok) throw new Error(uploadResult.error || 'Gagal mengunggah file lampiran');
        fileUrl = uploadResult.url;
      }

      // Kasus A: Jika nomor sudah pernah disimpan sebelumnya, kita cukup UPDATE data lampiran & keterangan
      if (savedNotaId) {
        if (fileUrl || keterangan) {
          const updateRes = await fetch('/api/arsip-nota-dinas', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: savedNotaId,
              file_url: fileUrl || undefined,
              keterangan: keterangan || undefined
            })
          });
          if (!updateRes.ok) {
            const errData = await updateRes.json().catch(() => ({}));
            throw new Error(errData.error || 'Gagal memperbarui lampiran nota dinas');
          }
        }
        appAlert('Data Nota Dinas dan Lampiran berhasil disimpan lengkap!');
        router.push('/arsip/nota-dinas');
        return;
      }

      // Kasus B: Pengguna belum klik simpan nomor di atas, langsung klik simpan di bawah
      const payload = {
        pemohon_id: pemohonId,
        nama_nota: namaNota,
        tanggal_nota: tanggalNota,
        dari_bagian: dariBagian,
        kode_klasifikasi: selectedKlasifikasi,
        yth,
        sifat,
        lampiran,
        petugas: petugasList.filter(p => p.trim() !== ''),
        is_sisipan: isSisipan,
        nomor_sisipan: nomorSisipan,
        keterangan: keterangan || null,
        file_url: fileUrl || null
      };

      const res = await fetch('/api/arsip-nota-dinas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Terjadi kesalahan saat registrasi nota dinas');
      }

      const contentType = res.headers.get('Content-Type');
      if (contentType && contentType.includes('application/vnd.openxmlformats-officedocument.wordprocessingml.document')) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Nota_Dinas_${dariBagian}.docx`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
      }

      appAlert('Nota Dinas berhasil diregistrasi!');
      router.push('/arsip/nota-dinas');
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyNomor = () => {
    const textToCopy = savedNomor || previewNomor;
    if (textToCopy) {
      navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6 space-y-6 pb-20">
      
      {/* Header */}
      <div className="flex items-center gap-4 bg-white p-6 md:p-8 rounded-3xl border border-slate-200 shadow-xs">
        <Link 
          href="/arsip/nota-dinas" 
          className="w-12 h-12 rounded-2xl bg-slate-50 text-slate-700 border border-slate-200 flex items-center justify-center hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0"
          title="Kembali ke Buku Register"
          aria-label="Kembali ke Buku Register"
        >
          <ArrowLeft size={22} />
        </Link>
        <div className="w-14 h-14 shrink-0 rounded-2xl bg-slate-800 text-white flex items-center justify-center shadow-xs">
          <PenTool size={28} />
        </div>
        <div>
          <h1 className="text-2xl md:text-3xl font-black tracking-tight text-slate-900 uppercase">
            Registrasi Nota Dinas
          </h1>
          <p className="text-xs md:text-sm text-slate-500 font-medium mt-1">
            Terbitkan nomor resmi otomatis, unduh template surat, dan unggah berkas arsip.
          </p>
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="bg-rose-50 border border-rose-200 text-rose-700 p-4 rounded-2xl text-xs md:text-sm font-bold flex items-center gap-2">
          <AlertCircle size={18} className="shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-2xl text-xs md:text-sm font-bold flex items-center gap-2">
          <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        
        {/* CARD 1: INFORMASI UTAMA NOTA DINAS */}
        <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-8 shadow-md space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h2 className="text-base font-bold text-slate-900 uppercase tracking-wide flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-slate-800 text-white text-xs flex items-center justify-center font-black">1</span>
              Informasi Pemohon & Isi Nota Dinas
            </h2>
            <span className="text-xs font-semibold text-slate-400">Wajib Diisi</span>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2 uppercase tracking-wider">
              Pemohon (Anggota Bidang) <span className="text-red-500">*</span>
            </label>
            <select 
              value={pemohonId} 
              onChange={e => setPemohonId(e.target.value)}
              required 
              disabled={Boolean(savedNotaId)}
              className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-sm font-medium rounded-xl px-4 py-3 focus:bg-white focus:border-slate-500 transition-all outline-none cursor-pointer disabled:opacity-60"
            >
              <option value="">- Pilih Pemohon -</option>
              {anggota.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nama} {a.jabatan ? `(${a.jabatan})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2 uppercase tracking-wider">
              Isi Nota Dinas (Subjek / Hal Ringkas) <span className="text-red-500">*</span>
            </label>
            <textarea 
              value={namaNota} 
              onChange={e => setNamaNota(e.target.value)}
              required 
              disabled={Boolean(savedNotaId)}
              placeholder="Contoh: Permohonan izin pelaksanaan koordinasi lapangan pengawasan..." 
              rows={3}
              className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-sm font-medium rounded-xl p-4 focus:bg-white focus:border-slate-500 transition-all outline-none resize-none disabled:opacity-60" 
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2 uppercase tracking-wider">
                Yth. Tujuan (Template) <span className="text-red-500">*</span>
              </label>
              <input 
                type="text" 
                value={yth} 
                onChange={e => setYth(e.target.value)}
                disabled={Boolean(savedNotaId)}
                required
                className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-xs font-medium rounded-xl px-4 py-3 focus:bg-white focus:border-slate-500 transition-all outline-none disabled:opacity-60" 
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2 uppercase tracking-wider">
                Sifat (Template)
              </label>
              <input 
                type="text" 
                value={sifat} 
                onChange={e => setSifat(e.target.value)}
                disabled={Boolean(savedNotaId)}
                className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-xs font-medium rounded-xl px-4 py-3 focus:bg-white focus:border-slate-500 transition-all outline-none disabled:opacity-60" 
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2 uppercase tracking-wider">
                Lampiran (Template)
              </label>
              <input 
                type="text" 
                value={lampiran} 
                onChange={e => setLampiran(e.target.value)}
                disabled={Boolean(savedNotaId)}
                className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-xs font-medium rounded-xl px-4 py-3 focus:bg-white focus:border-slate-500 transition-all outline-none disabled:opacity-60" 
              />
            </div>
          </div>

          {/* Tim Petugas */}
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
              Tim Petugas / Yang Melaksanakan Tugas (Template Word)
            </label>
            {petugasList.map((p, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <div className="flex-1 relative">
                  <User size={16} className="absolute left-3 top-3 text-slate-400" />
                  <select 
                    value={p}
                    onChange={(e) => updatePetugas(idx, e.target.value)}
                    disabled={Boolean(savedNotaId)}
                    className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-xs font-medium rounded-xl pl-9 pr-4 py-2.5 focus:bg-white focus:border-slate-500 transition-all outline-none cursor-pointer disabled:opacity-60" 
                  >
                    <option value="">- Pilih Petugas -</option>
                    {anggota.map((a) => (
                      <option key={a.id} value={a.nama}>
                        {a.nama}
                      </option>
                    ))}
                  </select>
                </div>
                {petugasList.length > 1 && !savedNotaId && (
                  <button 
                    type="button" 
                    onClick={() => removePetugas(idx)} 
                    aria-label={`Hapus petugas ${idx + 1}`}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center text-rose-600 hover:bg-rose-50 rounded-xl transition-colors border border-slate-200"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            ))}
            {!savedNotaId && (
              <button 
                type="button" 
                onClick={addPetugas} 
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 px-3 min-h-[36px] rounded-lg transition-colors uppercase tracking-wider"
              >
                <Plus size={14} /> Tambah Petugas
              </button>
            )}
          </div>

          {/* Tanggal & Bagian */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2 uppercase tracking-wider">
                Tanggal Nota <span className="text-red-500">*</span>
              </label>
              <input 
                type="date" 
                value={tanggalNota} 
                onChange={handleTanggalChange}
                disabled={Boolean(savedNotaId)}
                required
                className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-sm font-medium rounded-xl px-4 py-3 focus:bg-white focus:border-slate-500 transition-all outline-none cursor-pointer disabled:opacity-60" 
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2 uppercase tracking-wider">
                Asal Bagian <span className="text-red-500">*</span>
              </label>
              <select 
                value={dariBagian}
                onChange={(e) => setDariBagian(e.target.value)}
                disabled={Boolean(savedNotaId)}
                required 
                className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-sm font-medium rounded-xl px-4 py-3 focus:bg-white focus:border-slate-500 transition-all outline-none cursor-pointer uppercase disabled:opacity-60"
              >
                <option value="Umum">Umum / Sekretariat</option>
                <option value="Perizinan">Perizinan (PL)</option>
                <option value="Pengaduan">Pengaduan (PG)</option>
                <option value="Pengawasan">Pengawasan (PW)</option>
              </select>
            </div>
          </div>

          {/* SISIPAN BLOCK */}
          <div className="bg-sky-50/60 border border-sky-200 p-4 rounded-2xl space-y-3">
            <label className="flex items-center gap-3 cursor-pointer select-none">
              <input 
                type="checkbox" 
                checked={isSisipan}
                onChange={(e) => !savedNotaId && setIsSisipan(e.target.checked)}
                disabled={Boolean(savedNotaId)}
                className="w-4 h-4 text-sky-600 rounded border-slate-300 focus:ring-sky-500 cursor-pointer"
              />
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Gunakan Nomor Sisipan (Manual Backdate)
              </span>
            </label>

            {isSisipan && (
              <div className="pt-1 pl-7 space-y-2">
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider">
                  Ketik Nomor Urut Sisipan (Misal: 015.1 atau 001.1.1) <span className="text-red-500">*</span>
                </label>
                <input 
                  type="text" 
                  value={nomorSisipan}
                  onChange={e => setNomorSisipan(e.target.value)}
                  disabled={Boolean(savedNotaId)}
                  required={isSisipan}
                  placeholder="Misal: 015.1" 
                  className="w-full bg-white border border-slate-200 text-slate-900 text-xs font-bold rounded-xl px-4 py-2.5 outline-none focus:border-sky-500" 
                />
              </div>
            )}
          </div>

          {/* KLASIFIKASI KODE SURAT BERTINGKAT & CARI CEPAT */}
          {dariBagian === 'Umum' && (
            <div className="bg-slate-50 border border-slate-200 p-5 rounded-2xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <label className="block text-xs font-black text-slate-900 uppercase tracking-wider">
                    Kode Klasifikasi Surat (Bagian Umum) <span className="text-red-500">*</span>
                  </label>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pilih bertingkat (000, 100, 600 ➔ Sub-Bidang) atau cari cepat langsung melalui kata kunci.
                  </p>
                </div>

                {/* Badge Kode Aktif */}
                {selectedKlasifikasi && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-bold text-emerald-800 shrink-0">
                    <CheckCircle2 size={13} className="text-emerald-700" />
                    <span>Aktif: {selectedKlasifikasi.split(' - ')[0]}</span>
                  </div>
                )}
              </div>

              {/* PENCARIAN CEPAT KATA KUNCI */}
              <div className="relative">
                <div className="relative">
                  <Search className="absolute left-3.5 top-3 text-slate-400" size={16} />
                  <input 
                    type="text" 
                    placeholder="Cari cepat kata kunci (misal: sampah, limbah, izin, cuti, mutasi, atau ketik 600)..." 
                    value={searchKeyword}
                    onChange={(e) => setSearchKeyword(e.target.value)}
                    disabled={Boolean(savedNotaId)}
                    className="w-full bg-white border border-slate-300 text-slate-900 text-xs font-medium rounded-xl pl-9 pr-14 py-2.5 focus:border-slate-500 outline-none shadow-xs"
                  />
                  {searchKeyword && (
                    <button 
                      type="button" 
                      onClick={() => setSearchKeyword('')} 
                      className="absolute right-3 top-2.5 text-xs text-slate-500 hover:text-slate-700 font-bold"
                    >
                      Batal
                    </button>
                  )}
                </div>

                {/* Hasil Pencarian Cepat (hanya muncul saat pengguna mengetik) */}
                {searchResults.length > 0 && (
                  <div className="mt-2 bg-white border border-slate-300 rounded-xl shadow-lg max-h-60 overflow-y-auto divide-y divide-slate-100 z-20">
                    <div className="bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 uppercase flex justify-between items-center">
                      <span>Hasil Pencarian Cepat ({searchResults.length} ditemukan)</span>
                      <span className="text-slate-400 font-normal">Klik untuk memilih</span>
                    </div>
                    {searchResults.map((k: any, i: number) => (
                      <button
                        type="button"
                        key={i} 
                        onClick={() => handleSelectSearchResult(k)}
                        className="w-full text-left px-4 py-2.5 hover:bg-slate-50 cursor-pointer flex flex-col transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                            {k.code}
                          </span>
                        </div>
                        <span className="text-xs text-slate-700 mt-0.5 font-medium leading-snug">
                          {k.name}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* PEMILIHAN BERTINGKAT (CASCADING LEVEL 1 ➔ 2 ➔ 3) */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3.5 shadow-xs">
                <span className="text-xs font-bold text-slate-600 uppercase tracking-wider block">
                  Atau Pilih Klasifikasi Berjenjang:
                </span>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {/* TINGKAT 1: RUMPUN UTAMA */}
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase">
                      1. Kelompok Utama (000 - 900)
                    </label>
                    <select 
                      value={selectedL1}
                      onChange={(e) => handleL1Change(e.target.value)}
                      disabled={Boolean(savedNotaId)}
                      className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-xs font-bold rounded-xl px-3 py-2.5 focus:bg-white focus:border-slate-500 outline-none cursor-pointer"
                    >
                      {LEVEL_1_CATEGORIES.map(c => (
                        <option key={c.code} value={c.code}>
                          {c.code} - {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* TINGKAT 2: SUB-URUSAN */}
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase">
                      2. Sub-Bidang / Urusan
                    </label>
                    <select 
                      value={selectedL2}
                      onChange={(e) => handleL2Change(e.target.value)}
                      disabled={Boolean(savedNotaId) || level2Options.length === 0}
                      className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-xs font-bold rounded-xl px-3 py-2.5 focus:bg-white focus:border-slate-500 outline-none cursor-pointer disabled:opacity-50"
                    >
                      {level2Options.map((c: any) => (
                        <option key={c.code} value={c.code}>
                          {c.code} - {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* TINGKAT 3: RINCIAN SPESIFIK */}
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase">
                      3. Rincian Khusus (Opsional)
                    </label>
                    <select 
                      value={selectedL3}
                      onChange={(e) => handleL3Change(e.target.value)}
                      disabled={Boolean(savedNotaId) || level3Options.length === 0}
                      className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-xs font-bold rounded-xl px-3 py-2.5 focus:bg-white focus:border-slate-500 outline-none cursor-pointer disabled:opacity-50"
                    >
                      <option value="">-- Gunakan {selectedL2} Saja --</option>
                      {level3Options.map((c: any) => (
                        <option key={c.code} value={c.code}>
                          {c.code} - {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Ringkasan Pilihan Aktif */}
                <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 overflow-hidden">
                    <span className="font-bold text-slate-500 uppercase shrink-0">Kode Aktif:</span>
                    <span className="font-bold text-slate-900 font-mono bg-slate-100 border border-slate-200 px-2 py-0.5 rounded shrink-0">
                      {selectedKlasifikasi ? selectedKlasifikasi.split(' - ')[0] : '600.4'}
                    </span>
                    <span className="text-slate-700 truncate font-medium">
                      {selectedKlasifikasi ? selectedKlasifikasi.split(' - ').slice(1).join(' - ') : 'Pengelolaan Lingkungan Hidup'}
                    </span>
                  </div>

                  {!savedNotaId && (
                    <button 
                      type="button" 
                      onClick={handleResetToDefault}
                      className="text-xs font-bold text-slate-700 hover:text-slate-900 underline text-left sm:text-right shrink-0"
                    >
                      Reset ke 600.4 (Default DLH)
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

        </div>

        {/* CARD 2: KOLOM MENAMPILKAN NOMOR SEBELUM DI UPLOAD & TOMBOL SIMPAN NOMOR */}
        <div className={`p-6 md:p-8 rounded-3xl border shadow-xs transition-colors ${
          savedNotaId 
            ? 'bg-emerald-50/40 border-emerald-300' 
            : 'bg-white border-slate-300'
        }`}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className={`w-6 h-6 rounded-full text-xs flex items-center justify-center font-black ${
                  savedNotaId ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-white'
                }`}>
                  2
                </span>
                <h2 className="text-base font-black text-slate-900 uppercase tracking-wide">
                  Nomor Nota Dinas (Terbitkan & Simpan Nomor)
                </h2>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {savedNotaId 
                  ? 'Nomor nota dinas telah resmi tersimpan di Buku Register database.' 
                  : 'Lihat pratinjau nomor resmi dan simpan ke database sebelum mengunggah berkas lampiran.'}
              </p>
            </div>

            {/* Status Badge */}
            <div>
              {savedNotaId ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                  <CheckCircle2 size={14} className="text-emerald-600" />
                  TERDAFTAR DI DATABASE (ID #{savedNotaId})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-orange-50 text-orange-800 border border-orange-200">
                  Pratinjau Nomor Otomatis
                </span>
              )}
            </div>
          </div>

          {/* Display Nomor Field & Actions */}
          <div className="mt-5 space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch gap-3">
              <div className="relative flex-1">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <FileText size={18} />
                </div>
                <input 
                  type="text" 
                  readOnly
                  value={savedNomor || previewNomor || 'Menghitung nomor otomatis...'} 
                  className={`w-full font-mono text-sm sm:text-base font-bold rounded-2xl pl-11 pr-4 py-3.5 border outline-none select-all transition-colors ${
                    savedNotaId 
                      ? 'bg-emerald-50/80 border-emerald-400 text-emerald-900 font-black' 
                      : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                  placeholder="600.4.x/..."
                />
              </div>

              <button 
                type="button" 
                onClick={handleCopyNomor}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 min-h-[44px] rounded-2xl text-xs font-bold border border-slate-300 flex items-center justify-center gap-1.5 transition-colors uppercase tracking-wider shrink-0"
                title="Salin Nomor Nota Dinas"
              >
                {copied ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}
                <span>{copied ? 'Tersalin' : 'Salin Nomor'}</span>
              </button>

              {/* Tombol Simpan & Terbitkan Nomor (SEBELUM UPLOAD) */}
              {!savedNotaId && (
                <button 
                  type="button"
                  onClick={handleSaveAndGenerateNomor}
                  disabled={isSavingNomor}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 min-h-[44px] rounded-2xl text-xs font-bold shadow-xs transition-colors flex items-center justify-center gap-2 uppercase tracking-wider shrink-0 disabled:opacity-60"
                >
                  {isSavingNomor ? <LottieLoader size={18} /> : <Save size={16} />}
                  <span>Simpan & Terbitkan Nomor</span>
                </button>
              )}
            </div>

            {savedNotaId ? (
              <div className="bg-emerald-100/60 border border-emerald-300 p-3.5 rounded-xl text-xs text-emerald-900 font-medium leading-relaxed">
                🎉 <strong>Nomor nota dinas telah berhasil dicatat!</strong> Template Word (.docx) dengan nomor resmi ini telah diunduh otomatis. Silakan cetak/tandatangani berkas tersebut, lalu Anda dapat langsung mengunggah file hasil scan/PDF di bawah ini (opsional).
              </div>
            ) : (
              <p className="text-xs text-slate-500 font-medium">
                💡 <strong>Tips:</strong> Klik tombol <strong>Simpan & Terbitkan Nomor</strong> di atas untuk memesan nomor urut secara permanen di buku register. Nomor akan langsung tercatat dan template Word otomatis diunduh untuk dapat langsung dipakai.
              </p>
            )}
          </div>
        </div>

        {/* CARD 3: LAMPIRAN NOTA DINAS (OPSIONAL) & KETERANGAN */}
        <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-8 shadow-md space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h2 className="text-base font-bold text-slate-900 uppercase tracking-wide flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-700 text-xs flex items-center justify-center font-black">3</span>
              Lampiran Dokumen & Keterangan (Opsional)
            </h2>
            <span className="text-xs font-semibold text-slate-400">Dapat Diunggah Sekarang atau Nanti</span>
          </div>

          {/* 4. LAMPIRAN NOTA DINAS (OPSIONAL) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2 uppercase tracking-wider">
              4. Lampiran Nota Dinas (Opsional)
            </label>
            <div className="relative overflow-hidden w-full bg-slate-50 border-2 border-dashed border-slate-300 hover:border-slate-500 rounded-2xl p-6 text-center transition-colors cursor-pointer flex flex-col items-center justify-center gap-2 group">
              <input 
                type="file" 
                onChange={(e) => setFile(e.target.files?.[0] || null)} 
                className="absolute inset-0 opacity-0 cursor-pointer z-10" 
              />
              <Upload size={32} className="text-slate-400 group-hover:text-slate-700 transition-colors" />
              <p className="text-xs md:text-sm font-bold text-slate-700">
                {file ? (
                  <span className="text-emerald-700 font-bold">Berkas terpilih: {file.name}</span>
                ) : (
                  'Klik atau seret file ke sini (PDF/Word/Images)'
                )}
              </p>
              <p className="text-xs text-slate-400">Format yang didukung: PDF, DOCX, JPG, PNG</p>
            </div>
          </div>

          {/* 5. KETERANGAN (OPSIONAL) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2 uppercase tracking-wider">
              5. Keterangan (Opsional)
            </label>
            <textarea 
              value={keterangan} 
              onChange={e => setKeterangan(e.target.value)}
              placeholder="Tambahkan catatan khusus jika ada..." 
              rows={2}
              className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-xs md:text-sm font-medium rounded-xl p-4 focus:bg-white focus:border-slate-500 transition-all outline-none resize-none" 
            />
          </div>
        </div>

        {/* TOMBOL AKSI BAWAH */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4">
          <Link 
            href="/arsip/nota-dinas" 
            className="w-full sm:w-auto px-6 min-h-[44px] flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl text-xs font-bold uppercase tracking-wider text-center transition-colors"
          >
            Kembali ke Buku Register
          </Link>

          {savedNotaId ? (
            <button 
              type="submit" 
              disabled={loading}
              className="w-full sm:w-auto px-8 min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-xs font-bold uppercase tracking-wider shadow-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading ? <LottieLoader size={18} /> : <CheckCircle2 size={16} />}
              <span>{file ? 'Unggah Lampiran & Selesai' : 'Selesai & Tutup Form'}</span>
            </button>
          ) : (
            <button 
              type="submit" 
              disabled={loading} 
              className="w-full sm:w-auto px-8 min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-xs font-bold uppercase tracking-wider shadow-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading ? <LottieLoader size={18} /> : <Save size={16} />}
              <span>Simpan Lengkap & Terbitkan Nomor</span>
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
