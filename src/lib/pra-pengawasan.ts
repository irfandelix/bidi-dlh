import { PUBLIC_KEPATUHAN_ITEMS, PUBLIC_KEPATUHAN_MAP, type BidangKepatuhan } from './kepatuhan-public.ts';

export type SectorType = 'industri' | 'fasyankes' | 'perumahan' | 'toko_modern' | 'sppg' | 'umum';

export interface PraKepatuhanEntry {
  key: string;
  bidang: BidangKepatuhan;
  label: string;
  status: 'Ada' | 'Tidak Ada' | 'N/A' | '';
  catatan: string;
  bukti_url: string;
  bukti_nama: string;
}

export interface PraFieldDef {
  key: string;
  label: string;
  placeholder: string;
  multiline?: boolean;
  currency?: boolean;
}

export function parseRupiahAmount(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(0, Math.round(raw));
  }
  if (typeof raw !== 'string') return 0;
  const trimmed = raw.trim().replace(/,\d{1,2}$/, '');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return 0;
  const parsed = Number(digits);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 0;
}

export interface PraChecklistItemInput {
  key: string;
  no: string;
  point: string;
  status_mandiri: 'Ada' | 'Tidak Ada' | 'N/A' | '';
  kondisi: string;
  keterangan: string;
  poin?: string;
}

export interface PraChecklistBabInput {
  bab: string;
  items: PraChecklistItemInput[];
}

export interface PraPengawasanData {
  submitted_at: string;
  pengisi_nama: string;
  pengisi_jabatan: string;
  pengisi_telepon: string;
  catatan_perusahaan: string;
  latitude: number | null;
  longitude: number | null;
  identitas: Record<string, string>;
  dokumen_izin: string[];
  checklist: PraChecklistBabInput[];
  kepatuhan_bukti: PraKepatuhanEntry[];
  status: 'menunggu_validasi' | 'sudah_divalidasi';
}

export type PraStatus = 'belum_diisi' | 'menunggu_validasi' | 'sudah_divalidasi';

export const PRA_PENGAWASAN_PUBLIC_BASE = 'https://bididlh.vercel.app/pengawasan/mandiri';

export function getPraPublicUrl(token: string, origin?: string): string {
  const clean = (token || '').trim().toUpperCase();
  const base = origin ? `${origin.replace(/\/$/, '')}/pengawasan/mandiri` : PRA_PENGAWASAN_PUBLIC_BASE;
  return `${base}/${encodeURIComponent(clean)}`;
}

export function getSectorType(kategori?: string | null): SectorType {
  const k = (kategori || '').toLowerCase();
  if (k.includes('industri')) return 'industri';
  if (k.includes('fasyankes') || k.includes('kesehatan') || k.includes('medis') || k.includes('klinik') || k.includes('rumah sakit')) {
    return 'fasyankes';
  }
  if (k.includes('perumahan') || k.includes('pengembang')) return 'perumahan';
  if (k.includes('toko') || k.includes('pasar')) return 'toko_modern';
  if (k.includes('sppg')) return 'sppg';
  return 'umum';
}

export function getIdentityFieldsForSector(sector: SectorType): PraFieldDef[] {
  const luasSecond =
    sector === 'perumahan' || sector === 'toko_modern' || sector === 'sppg'
      ? { key: 'luas_bangunan', label: 'Luas Bangunan (m²)', placeholder: 'Cth: 500' }
      : { key: 'luas_terbangun', label: 'Luas Terbangun (m²)', placeholder: 'Cth: 600' };

  const fields: PraFieldDef[] = [
    { key: 'kbli', label: 'Kode KBLI', placeholder: 'Kode KBLI usaha/kegiatan' },
    { key: 'tahun_operasi', label: 'Tahun Mulai Operasi', placeholder: 'Cth: 2020' },
    {
      key: 'status_permodalan',
      label: 'Status Permodalan',
      placeholder: sector === 'industri' ? 'PMDN / PMA' : 'Swasta / Pemerintah / PMDN',
    },
    {
      key: 'nilai_investasi',
      label: 'Nilai Investasi (Rp)',
      placeholder: 'Contoh: 500.000.000',
      currency: true,
    },
    { key: 'alamat', label: 'Alamat Lengkap Lokasi', placeholder: 'Alamat jalan, desa/kelurahan, kecamatan', multiline: true },
    { key: 'pj_nama', label: 'Nama Penanggung Jawab', placeholder: 'Nama lengkap penanggung jawab usaha' },
    { key: 'pj_jabatan', label: 'Jabatan Penanggung Jawab', placeholder: 'Direktur / Kepala / Manager' },
    { key: 'telepon', label: 'No. Telepon / Fax Usaha', placeholder: '08...' },
    { key: 'luas_total', label: 'Luas Total Lahan (m²)', placeholder: 'Cth: 1000' },
    luasSecond,
  ];

  if (sector === 'fasyankes') {
    fields.push({ key: 'luas_terbuka', label: 'Luas Terbuka Hijau (m²)', placeholder: 'Cth: 400' });
  }

  fields.push(
    { key: 'batas_utara', label: 'Batas Utara', placeholder: 'Cth: Jalan Raya' },
    { key: 'batas_selatan', label: 'Batas Selatan', placeholder: 'Cth: Pemukiman' },
    { key: 'batas_barat', label: 'Batas Barat', placeholder: 'Cth: Lahan Kosong' },
    { key: 'batas_timur', label: 'Batas Timur', placeholder: 'Cth: Saluran / Sungai' }
  );

  return fields;
}

export function getOperationalFieldsForSector(sector: SectorType): PraFieldDef[] {
  const sharedDocs: PraFieldDef[] = [
    { key: 'dokumen_dimiliki', label: 'Dokumen Lingkungan Dimiliki', placeholder: 'Cth: SPPL / UKL-UPL / AMDAL', multiline: true },
    { key: 'persetujuan_lingkungan', label: 'Nomor & Tahun Persetujuan Lingkungan', placeholder: 'Nomor SK / Persetujuan Lingkungan', multiline: true },
  ];

  if (sector === 'industri') {
    return [
      { key: 'kapasitas_produksi', label: 'Kapasitas Produksi', placeholder: 'Kapasitas terpasang dan riil', multiline: true },
      { key: 'jenis_produk', label: 'Jenis Produk', placeholder: 'Produk utama yang dihasilkan', multiline: true },
      { key: 'jumlah_karyawan', label: 'Jumlah Karyawan', placeholder: 'Total pekerja' },
      { key: 'shift_kerja', label: 'Jam / Shift Kerja', placeholder: 'Cth: 2 shift, 8 jam/hari' },
      { key: 'bahan_baku_utama', label: 'Bahan Baku Utama', placeholder: 'Bahan baku utama proses produksi', multiline: true },
      { key: 'bahan_penolong', label: 'Bahan Penolong', placeholder: 'Bahan kimia / penolong lain', multiline: true },
      { key: 'proses_produksi', label: 'Ringkasan Proses Produksi', placeholder: 'Alur singkat proses produksi', multiline: true },
      { key: 'energi', label: 'Energi yang Digunakan', placeholder: 'PLN / Genset / Batubara / Gas', multiline: true },
      { key: 'pembuangan_air', label: 'Pembuangan Air Limbah', placeholder: 'Saluran pembuangan / IPAL', multiline: true },
      { key: 'debit_inlet', label: 'Debit Inlet (m³/hari)', placeholder: 'Cth: 120' },
      { key: 'debit_outlet', label: 'Debit Outlet (m³/hari)', placeholder: 'Cth: 100' },
      { key: 'pengelolaan_sampah_umum', label: 'Pengelolaan Sampah Domestik', placeholder: 'TPS / kerjasama pengangkutan', multiline: true },
      { key: 'pengelolaan_b3_umum', label: 'Pengelolaan Limbah B3', placeholder: 'TPS LB3 & pihak ketiga berizin', multiline: true },
      { key: 'sumber_air_bersih', label: 'Sumber Air Bersih', placeholder: 'Sumur dalam / PDAM / air permukaan', multiline: true },
      ...sharedDocs,
    ];
  }

  if (sector === 'perumahan') {
    return [
      { key: 'kapasitas_izin', label: 'Kapasitas Sesuai Izin', placeholder: 'Cth: 100 Unit Tipe 36', multiline: true },
      { key: 'kapasitas_riil', label: 'Kondisi Riil Terbangun', placeholder: 'Jumlah unit terbangun & dihuni', multiline: true },
      { key: 'jumlah_pekerja', label: 'Jumlah Pekerja / Penghuni', placeholder: 'Pekerja konstruksi / penghuni saat ini', multiline: true },
      { key: 'hari_kerja_minggu', label: 'Hari Kerja / Minggu', placeholder: 'Cth: 6 hari' },
      { key: 'shift_kerja_konstruksi', label: 'Shift Kerja Konstruksi', placeholder: 'Jam operasional proyek' },
      { key: 'teknologi_air_limbah', label: 'Teknologi IPAL / Septictank', placeholder: 'Septictank komunal / individual / IPAL', multiline: true },
      { key: 'volume_air_limbah', label: 'Volume Air Limbah (m³/hari)', placeholder: 'Perkiraan debit air limbah' },
      { key: 'penggunaan_air_liter', label: 'Penggunaan Air (Liter/Hari)', placeholder: 'Estimasi pemakaian air bersih' },
      { key: 'pemanfaatan_air_tanah', label: 'Sumber Air (Sumur / PDAM)', placeholder: 'PDAM / Sumur dangkal / SIPA', multiline: true },
      { key: 'penggunaan_energi', label: 'Penggunaan Energi (Listrik / Genset)', placeholder: 'Sumber listrik operasional', multiline: true },
      ...sharedDocs,
    ];
  }

  if (sector === 'toko_modern' || sector === 'sppg') {
    return [
      {
        key: 'kapasitas_kegiatan',
        label: sector === 'sppg' ? 'Kapasitas Kegiatan (SPPG)' : 'Kapasitas Kegiatan Usaha',
        placeholder: sector === 'sppg' ? 'Kapasitas porsi / produksi per hari' : 'Luas area / kapasitas pelayanan',
      },
      {
        key: 'jumlah_karyawan_pengunjung',
        label: 'Jumlah Karyawan & Pengunjung',
        placeholder: 'Karyawan & rata-rata pengunjung/hari',
      },
      { key: 'shift_kerja', label: 'Jam Operasional / Shift', placeholder: 'Cth: 08.00 - 21.00 WIB' },
      { key: 'hari_kerja_minggu', label: 'Hari Buka / Minggu', placeholder: 'Cth: 7 hari' },
      { key: 'teknologi_air_limbah', label: 'Teknologi IPAL / Septictank', placeholder: 'Grease trap / IPAL / septictank', multiline: true },
      { key: 'volume_air_limbah', label: 'Volume Air Limbah (m³/hari)', placeholder: 'Perkiraan volume limbah cair' },
      { key: 'penggunaan_air_liter', label: 'Penggunaan Air (Liter/Hari)', placeholder: 'Estimasi pemakaian air bersih' },
      { key: 'pemanfaatan_air_tanah', label: 'Sumber Air (Sumur / PDAM)', placeholder: 'PDAM / Sumur bor', multiline: true },
      { key: 'penggunaan_energi', label: 'Penggunaan Energi (Listrik / Genset)', placeholder: 'PLN / Genset cadangan', multiline: true },
      ...sharedDocs,
    ];
  }

  return [
    { key: 'kapasitas_izin', label: 'Kapasitas Izin (TT / Unit)', placeholder: 'Kapasitas sesuai izin' },
    { key: 'kapasitas_riil', label: 'Kondisi Riil (TT / Unit)', placeholder: 'Kapasitas operasional saat ini' },
    { key: 'jumlah_karyawan', label: 'Total Pekerja / Nakes', placeholder: 'Jumlah tenaga kerja' },
    { key: 'jumlah_pasien', label: 'Pasien / Pengunjung per Hari', placeholder: 'Rata-rata harian' },
    { key: 'shift_kerja', label: 'Jam / Shift Kerja', placeholder: 'Cth: 3 shift / 24 jam' },
    { key: 'hari_kerja_minggu', label: 'Hari Kerja / Minggu', placeholder: 'Cth: 7 hari' },
    { key: 'teknologi_air_limbah', label: 'Teknologi IPAL / Septictank', placeholder: 'Biofilter / IPAL / Septictank', multiline: true },
    { key: 'volume_air_limbah', label: 'Volume Air Limbah (m³/hari)', placeholder: 'Debit harian air limbah' },
    { key: 'penggunaan_air_liter', label: 'Penggunaan Air (Liter/Hari)', placeholder: 'Estimasi pemakaian air bersih' },
    { key: 'pemanfaatan_air_tanah', label: 'Sumber Air (Sumur / PDAM)', placeholder: 'PDAM / Sumur bor', multiline: true },
    { key: 'penggunaan_energi', label: 'Penggunaan Energi (Listrik / Genset)', placeholder: 'PLN / Genset + kapasitas kVA', multiline: true },
    ...sharedDocs,
  ];
}

export function safeParseJson(val: unknown): Record<string, any> | null {
  if (!val) return null;
  if (typeof val === 'object' && !Array.isArray(val)) return val as Record<string, any>;
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, any>;
      }
    } catch {
      return null;
    }
  }
  return null;
}

function hasNonEmptySignature(val: unknown): boolean {
  if (!val) return false;
  if (Array.isArray(val)) return val.some((item) => typeof item === 'string' && item.trim() !== '');
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed || trimmed === '[]' || trimmed === 'null') return false;
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed.some((item) => typeof item === 'string' && item.trim() !== '');
    } catch {
      return true;
    }
    return true;
  }
  return false;
}

export function extractPraPengawasanMeta(agendaRow: any): {
  matriks: Record<string, any> | null;
  pra_pengawasan: PraPengawasanData | null;
  validasi_dlh: Record<string, any> | null;
  pra_pengawasan_status: PraStatus;
  is_final_bap: boolean;
} {
  const bapList = Array.isArray(agendaRow?.bap_pengawasans)
    ? agendaRow.bap_pengawasans
    : agendaRow?.bap_pengawasans
      ? [agendaRow.bap_pengawasans]
      : [];
  const bapRow = bapList.length > 0 ? bapList[0] : null;
  const matriks = safeParseJson(bapRow?.data_matriks_c);

  const pra = (matriks?.pra_pengawasan && typeof matriks.pra_pengawasan === 'object'
    ? matriks.pra_pengawasan
    : null) as PraPengawasanData | null;
  const validasi =
    matriks?.validasi_dlh && typeof matriks.validasi_dlh === 'object'
      ? matriks.validasi_dlh
      : null;

  const isPartialDraft =
    matriks?.sumber === 'android_partial' || matriks?.is_partial === true;

  const isFinal =
    (!isPartialDraft &&
      (Boolean(validasi?.validated_at) || matriks?.sumber === 'android')) ||
    hasNonEmptySignature(matriks?.ttd_tim) ||
    hasNonEmptySignature(bapRow?.ttd_tim) ||
    Boolean(agendaRow?.file_bap);

  let status: PraStatus = 'belum_diisi';
  if ((!isPartialDraft && validasi?.validated_at) || (pra && isFinal)) {
    status = 'sudah_divalidasi';
  } else if (pra?.submitted_at) {
    status = 'menunggu_validasi';
  }

  return {
    matriks,
    pra_pengawasan: pra,
    validasi_dlh: validasi,
    pra_pengawasan_status: status,
    is_final_bap: isFinal,
  };
}

const ALLOWED_COMPANY_IDENTITAS_KEYS = new Set<string>([
  'kbli',
  'tahun_operasi',
  'status_permodalan',
  'nilai_investasi',
  'alamat',
  'pj_nama',
  'pj_jabatan',
  'telepon',
  'koordinat',
  'luas_total',
  'luas_terbangun',
  'luas_bangunan',
  'luas_terbuka',
  'batas_utara',
  'batas_selatan',
  'batas_barat',
  'batas_timur',
  'kapasitas_produksi',
  'jenis_produk',
  'jumlah_karyawan',
  'shift_kerja',
  'bahan_baku_utama',
  'bahan_penolong',
  'proses_produksi',
  'energi',
  'pembuangan_air',
  'debit_inlet',
  'debit_outlet',
  'pengelolaan_sampah_umum',
  'pengelolaan_b3_umum',
  'sumber_air_bersih',
  'kapasitas_izin',
  'kapasitas_riil',
  'jumlah_pekerja',
  'hari_kerja_minggu',
  'shift_kerja_konstruksi',
  'teknologi_air_limbah',
  'volume_air_limbah',
  'penggunaan_air_liter',
  'pemanfaatan_air_tanah',
  'penggunaan_energi',
  'kapasitas_kegiatan',
  'jumlah_karyawan_pengunjung',
  'jumlah_pasien',
  'dokumen_dimiliki',
  'persetujuan_lingkungan',
]);

function cleanStringRecord(raw: unknown, maxLen = 1000): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!ALLOWED_COMPANY_IDENTITAS_KEYS.has(k)) continue;
    if (typeof v === 'string') {
      const trimmed = v.trim();
      if (trimmed !== '') {
        result[k] = trimmed.slice(0, maxLen);
      }
    } else if (typeof v === 'number' && Number.isFinite(v)) {
      result[k] = String(v);
    }
  }
  return result;
}

export function sanitizePraForPublic(pra: PraPengawasanData | null): PraPengawasanData | null {
  if (!pra) return null;
  return {
    submitted_at: pra.submitted_at,
    pengisi_nama: pra.pengisi_nama,
    pengisi_jabatan: pra.pengisi_jabatan,
    pengisi_telepon: pra.pengisi_telepon,
    catatan_perusahaan: pra.catatan_perusahaan,
    latitude: pra.latitude,
    longitude: pra.longitude,
    identitas: cleanStringRecord(pra.identitas),
    dokumen_izin: Array.isArray(pra.dokumen_izin) ? pra.dokumen_izin : [],
    checklist: Array.isArray(pra.checklist) ? pra.checklist : [],
    kepatuhan_bukti: Array.isArray(pra.kepatuhan_bukti)
      ? pra.kepatuhan_bukti.filter((item) => item && PUBLIC_KEPATUHAN_MAP.has(item.key))
      : [],
    status: pra.status === 'sudah_divalidasi' ? 'sudah_divalidasi' : 'menunggu_validasi',
  };
}

export function validatePraPengawasanSubmission(
  raw: unknown
): { ok: true; pengawasan_id: number; data: PraPengawasanData } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Format data pengisian mandiri tidak valid.' };
  }

  const body = raw as Record<string, unknown>;
  const pengawasanId = Number(body.pengawasan_id);
  if (!Number.isInteger(pengawasanId) || pengawasanId <= 0) {
    return { ok: false, error: 'Lokasi agenda pengawasan wajib dipilih.' };
  }

  const pengisiNama = typeof body.pengisi_nama === 'string' ? body.pengisi_nama.trim() : '';
  if (pengisiNama.length < 2 || pengisiNama.length > 150) {
    return { ok: false, error: 'Nama pengisi wajib diisi (minimal 2 karakter).' };
  }

  const pengisiJabatan = typeof body.pengisi_jabatan === 'string' ? body.pengisi_jabatan.trim() : '';
  if (pengisiJabatan.length < 2 || pengisiJabatan.length > 150) {
    return { ok: false, error: 'Jabatan pengisi wajib diisi (minimal 2 karakter).' };
  }

  const telRaw = typeof body.pengisi_telepon === 'string' ? body.pengisi_telepon.trim().replace(/[\s\-().]/g, '') : '';
  if (!/^\+?\d{8,20}$/.test(telRaw)) {
    return { ok: false, error: 'Nomor WhatsApp / telepon pengisi wajib valid (8 sampai 20 digit angka).' };
  }

  const catatanPerusahaan = typeof body.catatan_perusahaan === 'string' ? body.catatan_perusahaan.trim().slice(0, 2000) : '';
  const identitas = cleanStringRecord(body.identitas);
  if (!identitas.pj_nama) identitas.pj_nama = pengisiNama;
  if (!identitas.pj_jabatan) identitas.pj_jabatan = pengisiJabatan;
  if (!identitas.telepon) identitas.telepon = telRaw;

  const lat = typeof body.latitude === 'number' && Number.isFinite(body.latitude) ? body.latitude : null;
  const lng = typeof body.longitude === 'number' && Number.isFinite(body.longitude) ? body.longitude : null;
  if (lat !== null && lng !== null && !identitas.koordinat) {
    identitas.koordinat = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
  }

  const dokumenIzin = Array.isArray(body.dokumen_izin)
    ? body.dokumen_izin
        .filter((d): d is string => typeof d === 'string')
        .map((d) => d.trim())
        .filter(Boolean)
        .slice(0, 30)
    : [];

  const checklist: PraChecklistBabInput[] = [];
  if (Array.isArray(body.checklist)) {
    for (const babRaw of body.checklist) {
      if (!babRaw || typeof babRaw !== 'object') continue;
      const babObj = babRaw as Record<string, unknown>;
      const babName = typeof babObj.bab === 'string' ? babObj.bab.trim() : '';
      const rawItems = Array.isArray(babObj.items) ? babObj.items : [];
      const items: PraChecklistItemInput[] = [];
      for (const itemRaw of rawItems) {
        if (!itemRaw || typeof itemRaw !== 'object') continue;
        const it = itemRaw as Record<string, unknown>;
        const key = typeof it.key === 'string' ? it.key.trim() : '';
        const no = typeof it.no === 'string' ? it.no.trim() : '';
        const point = typeof it.point === 'string' ? it.point.trim() : '';
        if (!key || !point) continue;
        const stRaw = typeof it.status_mandiri === 'string' ? it.status_mandiri.trim() : '';
        const statusMandiri: PraChecklistItemInput['status_mandiri'] =
          stRaw === 'Ada' || stRaw === 'Tidak Ada' || stRaw === 'N/A' ? stRaw : '';
        items.push({
          key,
          no,
          point,
          status_mandiri: statusMandiri,
          kondisi: typeof it.kondisi === 'string' ? it.kondisi.trim().slice(0, 1000) : '',
          keterangan: typeof it.keterangan === 'string' ? it.keterangan.trim().slice(0, 1000) : '',
        });
      }
      if (babName && items.length > 0) {
        checklist.push({ bab: babName, items });
      }
    }
  }

  const kepatuhanBukti: PraKepatuhanEntry[] = [];
  if (Array.isArray(body.kepatuhan_bukti)) {
    for (const rawItem of body.kepatuhan_bukti) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const obj = rawItem as Record<string, unknown>;
      const key = typeof obj.key === 'string' ? obj.key.trim() : '';
      const def = PUBLIC_KEPATUHAN_MAP.get(key);
      if (!def) continue;
      const rawStatus = typeof obj.status === 'string' ? obj.status.trim() : '';
      const status: PraKepatuhanEntry['status'] =
        rawStatus === 'Ada' || rawStatus === 'Tidak Ada' || rawStatus === 'N/A' ? rawStatus : '';
      const rawUrl = typeof obj.bukti_url === 'string' ? obj.bukti_url.trim() : '';
      const safeUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl.slice(0, 1000) : '';
      const buktiNama = typeof obj.bukti_nama === 'string' ? obj.bukti_nama.trim().slice(0, 200) : '';
      const catatan = typeof obj.catatan === 'string' ? obj.catatan.trim().slice(0, 1000) : '';

      if (status || safeUrl || catatan) {
        kepatuhanBukti.push({
          key,
          bidang: def.bidang,
          label: def.pertanyaan,
          status,
          catatan,
          bukti_url: safeUrl,
          bukti_nama: buktiNama,
        });
      }
    }
  }

  return {
    ok: true,
    pengawasan_id: pengawasanId,
    data: {
      submitted_at: new Date().toISOString(),
      pengisi_nama: pengisiNama,
      pengisi_jabatan: pengisiJabatan,
      pengisi_telepon: telRaw,
      catatan_perusahaan: catatanPerusahaan,
      latitude: lat,
      longitude: lng,
      identitas,
      dokumen_izin: dokumenIzin,
      checklist,
      kepatuhan_bukti: kepatuhanBukti,
      status: 'menunggu_validasi',
    },
  };
}

export function validatePraCompleteness(
  data: PraPengawasanData,
  sector: SectorType
): { ok: true } | { ok: false; error: string } {
  const missingIdentity = getIdentityFieldsForSector(sector).filter(
    (f) => !(data.identitas[f.key] || '').trim()
  ).length;

  const missingOperational = getOperationalFieldsForSector(sector).filter(
    (f) => !(data.identitas[f.key] || '').trim()
  ).length;

  const filledKepatuhanKeys = new Set<string>();
  for (const entry of data.kepatuhan_bukti || []) {
    if (entry.status === 'Ada' || entry.status === 'Tidak Ada' || entry.status === 'N/A') {
      filledKepatuhanKeys.add(entry.key);
    }
  }
  const missingKepatuhan = PUBLIC_KEPATUHAN_ITEMS.filter(
    (it) => !filledKepatuhanKeys.has(it.key)
  ).length;

  const parts: string[] = [];
  if (missingIdentity > 0) parts.push(`${missingIdentity} kolom Identitas & Lokasi`);
  if (missingOperational > 0) parts.push(`${missingOperational} kolom Operasional`);
  if (missingKepatuhan > 0) parts.push(`${missingKepatuhan} butir Checklist Kewajiban`);

  if (parts.length > 0) {
    return {
      ok: false,
      error: `Semua isian wajib dilengkapi sebelum mengirim (${parts.join(', ')} belum diisi).`,
    };
  }

  return { ok: true };
}

export function mergePraIntoMatriks(
  existingMatriks: Record<string, any> | null,
  praData: PraPengawasanData
): Record<string, any> {
  const base = existingMatriks ? { ...existingMatriks } : {};
  const prevIdentitas = safeParseJson(base.identitas) || {};

  const mergedIdentitas = {
    ...praData.identitas,
    ...Object.fromEntries(Object.entries(prevIdentitas).filter(([, v]) => v !== '' && v !== null && v !== undefined)),
    // Allow pra-pengawasan operational & identity updates where filled
    ...praData.identitas,
  };

  // Preserve official DLH document numbering
  if (prevIdentitas.nomor_nota_dinas) mergedIdentitas.nomor_nota_dinas = prevIdentitas.nomor_nota_dinas;
  if (prevIdentitas.nomor_bap_urut) mergedIdentitas.nomor_bap_urut = prevIdentitas.nomor_bap_urut;
  if (prevIdentitas.nomor_bap) mergedIdentitas.nomor_bap = prevIdentitas.nomor_bap;

  const formattedChecklist = praData.checklist.map((bab) => ({
    bab: bab.bab,
    items: bab.items.map((it) => ({
      key: it.key,
      no: it.no,
      point: it.point,
      status_mandiri: it.status_mandiri,
      kondisi: it.kondisi || (it.status_mandiri ? `${it.status_mandiri}${it.keterangan ? ` - ${it.keterangan}` : ''}` : ''),
      keterangan: it.keterangan,
      poin: '',
    })),
  }));

  return {
    ...base,
    sumber: base.sumber && base.sumber !== 'pra_pengawasan' ? base.sumber : 'pra_pengawasan',
    identitas: mergedIdentitas,
    dokumen_izin: praData.dokumen_izin.length > 0 ? praData.dokumen_izin : (base.dokumen_izin || []),
    checklist: formattedChecklist.length > 0 ? formattedChecklist : (base.checklist || []),
    pra_pengawasan: praData,
  };
}

export type MobileBapSubmitMode = 'dokumentasi' | 'dokumen_draft' | 'final';

function dedupePhotosByPath(
  existing: unknown,
  incoming: unknown
): Array<{ path: string; keterangan: string }> {
  const result: Array<{ path: string; keterangan: string }> = [];
  const seen = new Set<string>();
  const pushList = (list: unknown) => {
    if (!Array.isArray(list)) return;
    for (const item of list) {
      if (!item || typeof item !== 'object') continue;
      const p = String((item as Record<string, unknown>).path || '').trim();
      if (!p || seen.has(p)) continue;
      seen.add(p);
      result.push({
        path: p,
        keterangan: String((item as Record<string, unknown>).keterangan || '').trim(),
      });
    }
  };
  pushList(existing);
  pushList(incoming);
  return result;
}

export function mergeValidasiIntoMatriks(
  existingMatriks: Record<string, any> | null,
  incomingMatriks: Record<string, any> | null,
  submitMode: MobileBapSubmitMode = 'final'
): Record<string, any> {
  const prev = existingMatriks || {};
  const next = incomingMatriks || {};
  const prevPra = safeParseJson(prev.pra_pengawasan);
  const existingIdentitas = safeParseJson(prev.identitas) || {};
  const nextIdentitas = safeParseJson(next.identitas) || safeParseJson(next.formData) || {};
  const prevFormData = safeParseJson(prev.formData) || {};
  const nextFormData = safeParseJson(next.formData) || {};

  const mergedPhotos = dedupePhotosByPath(prev.file_dokumentasi, next.file_dokumentasi);
  const mergedFormData = {
    ...prevFormData,
    ...nextFormData,
    latitude: nextFormData.latitude ?? prevFormData.latitude ?? null,
    longitude: nextFormData.longitude ?? prevFormData.longitude ?? null,
  };

  if (submitMode === 'dokumentasi') {
    const merged: Record<string, any> = {
      ...prev,
      formData: mergedFormData,
      identitas: { ...existingIdentitas, ...nextIdentitas },
      file_dokumentasi: mergedPhotos,
      dokumentasi_submitted_at: new Date().toISOString(),
      sumber: 'android_partial',
      is_partial: true,
    };
    if (prevPra) {
      merged.pra_pengawasan = prevPra;
    }
    return merged;
  }

  if (submitMode === 'dokumen_draft') {
    const nextValidasi = safeParseJson(next.validasi_dlh) || next.validasi_dlh;
    const merged: Record<string, any> = {
      ...prev,
      formData: mergedFormData,
      identitas: { ...existingIdentitas, ...nextIdentitas },
      file_dokumentasi: mergedPhotos,
      validasi_dlh: nextValidasi
        ? {
            ...(safeParseJson(prev.validasi_dlh) || {}),
            ...nextValidasi,
            validated_at: '',
          }
        : prev.validasi_dlh,
      dokumen_submitted_at: new Date().toISOString(),
      sumber: 'android_partial',
      is_partial: true,
    };
    if (prevPra) {
      merged.pra_pengawasan = prevPra;
    }
    return merged;
  }

  const merged: Record<string, any> = {
    ...prev,
    ...next,
    formData: mergedFormData,
    identitas: { ...existingIdentitas, ...nextIdentitas },
    file_dokumentasi: mergedPhotos,
    is_partial: false,
  };

  if (prevPra) {
    merged.pra_pengawasan = {
      ...prevPra,
      status: 'sudah_divalidasi',
    };
  }

  return merged;
}
