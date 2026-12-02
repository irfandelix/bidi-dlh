'use client';

import { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, ShieldCheck, Search, X, Check, AlertCircle } from 'lucide-react';
import LottieLoader from '@/components/LottieLoader';
import PengaturanNav from '@/components/PengaturanNav';
import { appAlert, appConfirm } from '@/components/AppDialogProvider';

type TimPengawas = {
  id: number;
  nama: string;
  nip: string | null;
  pangkat_golongan: string | null;
  jabatan_dinas: string | null;
  kategori: string | null;
  urutan_hierarki: number;
};

export default function TimPengawasPage() {
  const [personil, setPersonil] = useState<TimPengawas[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [fetchError, setFetchError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'semua' | 'pengawas' | 'saksi'>('semua');
  
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  
  const [formData, setFormData] = useState({
    nama: '',
    nip: '',
    pangkat_golongan: '',
    jabatan_dinas: '',
    kategori: 'Tim Pengawas',
    urutan_hierarki: 99
  });

  const fetchData = async () => {
    setLoading(true);
    setFetchError('');
    try {
      const res = await fetch('/api/pengaturan/tim-pengawas');
      if (!res.ok) throw new Error('Gagal memuat data tim pengawas');
      const json = await res.json();
      setPersonil(json.data || []);
    } catch (err) {
      console.error(err);
      setFetchError('Gagal memuat data tim pengawas. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (!showModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowModal(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showModal]);

  const handleOpenModal = (item?: TimPengawas, defaultKategori = 'Tim Pengawas') => {
    if (item) {
      setEditId(item.id);
      setFormData({
        nama: item.nama,
        nip: item.nip || '',
        pangkat_golongan: item.pangkat_golongan || '',
        jabatan_dinas: item.jabatan_dinas || '',
        kategori: item.kategori || defaultKategori,
        urutan_hierarki: item.urutan_hierarki || 99
      });
    } else {
      setEditId(null);
      setFormData({
        nama: '',
        nip: '',
        pangkat_golongan: '',
        jabatan_dinas: '',
        kategori: defaultKategori,
        urutan_hierarki: personil.length + 1
      });
    }
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editId) {
        await fetch(`/api/pengaturan/tim-pengawas/${editId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData)
        });
      } else {
        await fetch('/api/pengaturan/tim-pengawas', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData)
        });
      }
      setShowModal(false);
      fetchData();
    } catch (err) {
      console.error(err);
      appAlert('Terjadi kesalahan saat menyimpan data.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number, nama: string) => {
    if (!await appConfirm(`Apakah Anda yakin ingin menghapus "${nama}"?`)) return;
    try {
      await fetch(`/api/pengaturan/tim-pengawas/${id}`, { method: 'DELETE' });
      fetchData();
    } catch (err) {
      console.error(err);
      appAlert('Gagal menghapus data.');
    }
  };

  const filteredPersonil = personil.filter((p) => {
    if (activeTab === 'pengawas' && p.kategori === 'Saksi') return false;
    if (activeTab === 'saksi' && p.kategori !== 'Saksi') return false;

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      p.nama.toLowerCase().includes(q) ||
      (p.nip && p.nip.toLowerCase().includes(q)) ||
      (p.jabatan_dinas && p.jabatan_dinas.toLowerCase().includes(q)) ||
      (p.kategori && p.kategori.toLowerCase().includes(q))
    );
  });

  const countPengawas = personil.filter((p) => !p.kategori || p.kategori === 'Tim Pengawas').length;
  const countSaksi = personil.filter((p) => p.kategori === 'Saksi').length;

  return (
    <div className="max-w-7xl mx-auto py-8 space-y-8 pb-20 px-4">
      {/* Tab Navigasi Pengaturan Terpadu */}
      <PengaturanNav
        title="Pengaturan Tim Pengawas"
        description="Kelola daftar personil Tim Pengawas Lapangan dan Petugas Saksi untuk Berita Acara Pengawasan (BAP)."
        badge="Master Pengawas Lapangan & Saksi"
      />

      {/* Main Content Card */}
      <div className="bg-white border border-slate-200 rounded-3xl shadow-sm p-6 sm:p-8 space-y-6">
        {fetchError && (
          <div role="alert" className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-semibold rounded-xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <AlertCircle size={18} className="text-rose-600 shrink-0" />
              <span>{fetchError}</span>
            </div>
            <button
              type="button"
              onClick={fetchData}
              className="px-3 py-1.5 min-h-[36px] bg-white hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold rounded-lg transition-colors shrink-0"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {/* Header Aksi: Filter Kategori & Tombol Tambah */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveTab('semua')}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-colors tabular-nums ${
                activeTab === 'semua'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              Semua ({personil.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('pengawas')}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-colors tabular-nums ${
                activeTab === 'pengawas'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              Tim Pengawas ({countPengawas})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('saksi')}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-colors tabular-nums ${
                activeTab === 'saksi'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              Petugas Saksi ({countSaksi})
            </button>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleOpenModal(undefined, activeTab === 'saksi' ? 'Saksi' : 'Tim Pengawas')}
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-5 py-2.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-black uppercase tracking-wider rounded-xl shadow-sm transition-colors"
            >
              <Plus size={16} />
              <span>Tambah Personil</span>
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative max-w-md">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama, NIP, atau jabatan dinas..."
            aria-label="Cari nama, NIP, atau jabatan dinas"
            className="w-full min-h-[42px] pl-10 pr-10 py-2.5 text-xs sm:text-sm font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 text-slate-800 placeholder-slate-400 transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Bersihkan pencarian"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Tabel Data Tim Pengawas */}
        <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-700 text-xs font-black uppercase tracking-wider">
                  <th className="px-5 py-4 w-14 text-center">No</th>
                  <th className="px-5 py-4 min-w-[220px]">Nama Personil & NIP</th>
                  <th className="px-5 py-4 min-w-[150px]">Kategori Peran</th>
                  <th className="px-5 py-4 min-w-[200px]">Jabatan Dinas</th>
                  <th className="px-5 py-4 w-28 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center">
                      <LottieLoader size={120} text="MEMUAT DATA TIM PENGAWAS..." />
                    </td>
                  </tr>
                ) : filteredPersonil.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <ShieldCheck size={32} className="text-slate-300" />
                        <p className="font-bold text-sm text-slate-600">
                          {searchQuery ? 'Tidak ada personil yang cocok dengan kata kunci.' : 'Belum ada data personil pengawas/saksi.'}
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredPersonil.map((p, index) => {
                    const isSaksi = p.kategori === 'Saksi';
                    return (
                      <tr key={p.id} className="hover:bg-sky-50/30 transition-colors">
                        <td className="px-5 py-4 text-center font-bold text-slate-500 text-xs tabular-nums">
                          {index + 1}
                        </td>
                        <td className="px-5 py-4">
                          <p className="font-bold text-slate-900 text-sm">{p.nama}</p>
                          <p className="text-xs font-semibold text-slate-500 mt-0.5 font-mono tabular-nums">
                            {p.nip ? `NIP. ${p.nip}` : 'NIP. -'}
                          </p>
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold ${
                              isSaksi
                                ? 'bg-slate-100 text-slate-700 border border-slate-200'
                                : 'bg-sky-50 text-sky-700 border border-sky-200'
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${isSaksi ? 'bg-slate-500' : 'bg-sky-500'}`} />
                            {p.kategori || 'Tim Pengawas'}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <span className="font-semibold text-slate-700 text-xs sm:text-sm">
                            {p.jabatan_dinas || '-'}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenModal(p)}
                              className="w-9 h-9 inline-flex items-center justify-center text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors"
                              title="Edit Personil"
                              aria-label={`Edit personil ${p.nama}`}
                            >
                              <Edit2 size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(p.id, p.nama)}
                              className="w-9 h-9 inline-flex items-center justify-center text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors"
                              title="Hapus Personil"
                              aria-label={`Hapus personil ${p.nama}`}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal Popup: Tambah / Edit */}
      {showModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowModal(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-pengawas-title"
            className="bg-white border border-slate-200 rounded-3xl shadow-xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in duration-200"
          >
            <div className="p-6 border-b border-slate-100 bg-sky-50/70 flex items-center justify-between">
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-sky-700 bg-sky-100 border border-sky-200 px-2.5 py-0.5 rounded-md">
                  {editId ? 'Edit Personil' : 'Tambah Baru'}
                </span>
                <h2 id="modal-pengawas-title" className="text-xl font-black text-slate-900 tracking-tight mt-1.5">
                  {editId ? 'Ubah Data Tim Pengawas / Saksi' : 'Tambah Personil Pengawas / Saksi'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Tutup dialog"
                className="w-9 h-9 rounded-full bg-white hover:bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-700 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
                  Peran / Kategori <span className="text-rose-600">*</span>
                </label>
                <select
                  required
                  value={formData.kategori || 'Tim Pengawas'}
                  onChange={(e) => setFormData({ ...formData, kategori: e.target.value })}
                  className="w-full min-h-[42px] px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold focus:bg-white focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 text-slate-900"
                >
                  <option value="Tim Pengawas">Tim Pengawas</option>
                  <option value="Saksi">Saksi</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
                  Nama Lengkap (Beserta Gelar) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.nama}
                  onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                  placeholder="Cth: Joko Susilo, S.T."
                  className="w-full min-h-[42px] px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold focus:bg-white focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
                  NIP / Identitas Pegawai (Opsional)
                </label>
                <input
                  type="text"
                  value={formData.nip}
                  onChange={(e) => setFormData({ ...formData, nip: e.target.value })}
                  placeholder="Cth: 198503142010011015"
                  className="w-full min-h-[42px] px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold focus:bg-white focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 text-slate-900 tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
                  Jabatan Kedinasan
                </label>
                <input
                  type="text"
                  value={formData.jabatan_dinas}
                  onChange={(e) => setFormData({ ...formData, jabatan_dinas: e.target.value })}
                  placeholder="Cth: Pengawas Lingkungan Hidup Ahli Pertama"
                  className="w-full min-h-[42px] px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold focus:bg-white focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 text-slate-900"
                />
              </div>

              <div className="pt-4 border-t border-slate-100 flex gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 min-h-[42px] py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold uppercase tracking-wider text-xs rounded-xl transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 min-h-[42px] py-2.5 px-4 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-black uppercase tracking-wider text-xs rounded-xl shadow-sm transition-colors flex items-center justify-center gap-2"
                >
                  {submitting ? <LottieLoader size={20} /> : <Check size={16} />}
                  <span>{editId ? 'Simpan Perubahan' : 'Tambah Personil'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
