import { PUBLIC_KEPATUHAN_MAP, type BidangKepatuhan } from './kepatuhan-public.ts';

export type TingkatPelanggaran = 'ringan' | 'sedang' | 'berat' | 'umum';
export type JenisDenda =
  | 'tetap'
  | 'paksaan_pemerintah'
  | 'persen_investasi'
  | 'perhitungan_baku_mutu';

export interface SanksiRule {
  key: string;
  bidang: BidangKepatuhan;
  tingkat: TingkatPelanggaran;
  pelanggaran_label: string;
  jenis_denda: JenisDenda;
  nominal_denda: number; // IDR
  persen_investasi?: number;
  paksaan_pemerintah: boolean;
  sanksi_label: string;
}

export const PENALTY_RULES: SanksiRule[] = [
  // 1. Dokumen Lingkungan
  {
    key: 'dok_1',
    bidang: 'dokumen',
    tingkat: 'umum',
    pelanggaran_label: 'Terdapat kondisi eksisting yang tidak sesuai dengan dokumen lingkungan',
    jenis_denda: 'persen_investasi',
    nominal_denda: 0,
    persen_investasi: 2.5,
    paksaan_pemerintah: true,
    sanksi_label: 'Paksaan Pemerintah + Denda 2,5% x nilai investasi kegiatan yang tidak terlingkup',
  },
  {
    key: 'dok_2',
    bidang: 'dokumen',
    tingkat: 'umum',
    pelanggaran_label: 'Tidak melakukan pemantauan dan pengelolaan lingkungan hidup',
    jenis_denda: 'paksaan_pemerintah',
    nominal_denda: 0,
    paksaan_pemerintah: true,
    sanksi_label: 'Sanksi Administratif Paksaan Pemerintah',
  },
  {
    key: 'dok_3',
    bidang: 'dokumen',
    tingkat: 'umum',
    pelanggaran_label: 'Tidak menyusun dan menyampaikan laporan pelaksanaan RKL-RPL/UKL-UPL via SIMPEL',
    jenis_denda: 'paksaan_pemerintah',
    nominal_denda: 0,
    paksaan_pemerintah: true,
    sanksi_label: 'Sanksi Administratif Paksaan Pemerintah',
  },

  // 2. Pengendalian Pencemaran Air - Ringan
  {
    key: 'air_r1',
    bidang: 'air',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak melengkapi titik penaatan dengan nama dan titik koordinat',
    jenis_denda: 'tetap',
    nominal_denda: 1_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 1.000.000',
  },
  {
    key: 'air_r2',
    bidang: 'air',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak melengkapi titik pembuangan Air Limbah (outfall) dengan nama dan titik koordinat',
    jenis_denda: 'tetap',
    nominal_denda: 1_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 1.000.000',
  },
  {
    key: 'air_r3',
    bidang: 'air',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak melengkapi titik pemantauan pada air permukaan/air tanah/tanah dengan nama dan titik koordinat',
    jenis_denda: 'tetap',
    nominal_denda: 1_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 1.000.000',
  },
  {
    key: 'air_r4',
    bidang: 'air',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak menggunakan metode pemantauan sesuai standar untuk pemantauan Air Limbah manual',
    jenis_denda: 'tetap',
    nominal_denda: 5_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 5.000.000',
  },
  {
    key: 'air_r5',
    bidang: 'air',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak memiliki penanggung jawab pengendalian pencemaran air bersertifikat kompetensi',
    jenis_denda: 'tetap',
    nominal_denda: 5_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 5.000.000',
  },
  {
    key: 'air_r6',
    bidang: 'air',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak memiliki operator IPAL yang memiliki sertifikat kompetensi',
    jenis_denda: 'tetap',
    nominal_denda: 5_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 5.000.000',
  },
  {
    key: 'air_r7',
    bidang: 'air',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak memiliki dan tidak melakukan sistem manajemen lingkungan',
    jenis_denda: 'tetap',
    nominal_denda: 5_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 5.000.000',
  },
  {
    key: 'air_r8',
    bidang: 'air',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak melaporkan kewajiban pengendalian pencemaran air',
    jenis_denda: 'tetap',
    nominal_denda: 5_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 5.000.000',
  },
  {
    key: 'air_r9',
    bidang: 'air',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak memiliki Surat Kelayakan Operasional Pemenuhan Baku Mutu Air Limbah',
    jenis_denda: 'paksaan_pemerintah',
    nominal_denda: 0,
    paksaan_pemerintah: true,
    sanksi_label: 'Sanksi Administratif Paksaan Pemerintah',
  },

  // 2. Pengendalian Pencemaran Air - Sedang
  {
    key: 'air_s1',
    bidang: 'air',
    tingkat: 'sedang',
    pelanggaran_label: 'Proses pengolahan Air Limbah tidak sesuai dengan Persetujuan Teknis',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'air_s2',
    bidang: 'air',
    tingkat: 'sedang',
    pelanggaran_label: 'Parameter yang dipantau tidak sesuai dengan Persetujuan Teknis',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'air_s3',
    bidang: 'air',
    tingkat: 'sedang',
    pelanggaran_label: 'Frekuensi pemantauan tidak sesuai dengan Persetujuan Teknis',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'air_s4',
    bidang: 'air',
    tingkat: 'sedang',
    pelanggaran_label: 'Tidak memiliki Persetujuan Teknis pemenuhan Baku Mutu Air Limbah (bagi yang wajib)',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'air_s5',
    bidang: 'air',
    tingkat: 'sedang',
    pelanggaran_label: 'Tidak membuang Air Limbah pada titik pembuangan (outfall) yang ditetapkan',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'air_s6',
    bidang: 'air',
    tingkat: 'sedang',
    pelanggaran_label: 'Tidak melakukan pemantauan mutu Air Limbah pada titik penaatan yang ditetapkan',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'air_s7',
    bidang: 'air',
    tingkat: 'sedang',
    pelanggaran_label: 'Tidak memiliki titik penaatan',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'air_s8',
    bidang: 'air',
    tingkat: 'sedang',
    pelanggaran_label: 'Tidak melakukan pemantauan pada air permukaan/air tanah/tanah',
    jenis_denda: 'tetap',
    nominal_denda: 10_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 10.000.000',
  },
  {
    key: 'air_s9',
    bidang: 'air',
    tingkat: 'sedang',
    pelanggaran_label: 'Tidak memiliki sistem tanggap darurat pencemaran air',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'air_s10',
    bidang: 'air',
    tingkat: 'sedang',
    pelanggaran_label: 'Tidak melakukan perubahan Persetujuan Teknis sesuai berita acara verifikasi',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'air_s11',
    bidang: 'air',
    tingkat: 'sedang',
    pelanggaran_label: 'Tidak menggunakan laboratorium teregistrasi dalam pemantauan Air Limbah manual',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'air_s12',
    bidang: 'air',
    tingkat: 'sedang',
    pelanggaran_label: 'Tidak memasang alat pemantauan Air Limbah otomatis bagi yang diwajibkan',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'air_s13',
    bidang: 'air',
    tingkat: 'sedang',
    pelanggaran_label: 'Pengolahan Air Limbah bocor dan/atau overflow',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'air_s14',
    bidang: 'air',
    tingkat: 'sedang',
    pelanggaran_label: 'Tidak memisahkan saluran Air Limbah dengan saluran limpasan air hujan',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'air_s15',
    bidang: 'air',
    tingkat: 'sedang',
    pelanggaran_label: 'Tidak memiliki alat ukur debit Air Limbah',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'air_s16',
    bidang: 'air',
    tingkat: 'sedang',
    pelanggaran_label: 'Melakukan pengenceran Air Limbah dalam upaya penaatan batas kadar',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },

  // 2. Pengendalian Pencemaran Air - Berat
  {
    key: 'air_b1',
    bidang: 'air',
    tingkat: 'berat',
    pelanggaran_label: 'Tidak melakukan pengolahan Air Limbah',
    jenis_denda: 'tetap',
    nominal_denda: 25_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 25.000.000',
  },
  {
    key: 'air_b2',
    bidang: 'air',
    tingkat: 'berat',
    pelanggaran_label: 'Pengolahan dan saluran Air Limbah tidak kedap air',
    jenis_denda: 'tetap',
    nominal_denda: 25_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 25.000.000',
  },
  {
    key: 'air_b3',
    bidang: 'air',
    tingkat: 'berat',
    pelanggaran_label: 'Membuang Air Limbah sekaligus dalam 1 saat atau pelepasan dadakan',
    jenis_denda: 'tetap',
    nominal_denda: 25_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 25.000.000',
  },
  {
    key: 'air_b4',
    bidang: 'air',
    tingkat: 'berat',
    pelanggaran_label: 'Membuang Air Limbah di luar titik penaatan',
    jenis_denda: 'tetap',
    nominal_denda: 25_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 25.000.000',
  },
  {
    key: 'air_b5',
    bidang: 'air',
    tingkat: 'berat',
    pelanggaran_label: 'Melakukan aplikasi Air Limbah di luar area yang ditetapkan dalam Persetujuan Teknis',
    jenis_denda: 'tetap',
    nominal_denda: 25_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 25.000.000',
  },
  {
    key: 'air_b6',
    bidang: 'air',
    tingkat: 'berat',
    pelanggaran_label: 'Menyampaikan data palsu',
    jenis_denda: 'tetap',
    nominal_denda: 25_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 25.000.000',
  },
  {
    key: 'air_b7',
    bidang: 'air',
    tingkat: 'berat',
    pelanggaran_label: 'Tidak memenuhi dosis, frekuensi, dan rotasi dalam Pertek pemanfaatan Air Limbah ke tanah',
    jenis_denda: 'tetap',
    nominal_denda: 25_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 25.000.000',
  },
  {
    key: 'air_b8',
    bidang: 'air',
    tingkat: 'berat',
    pelanggaran_label: 'Tidak memenuhi baku mutu air limbah',
    jenis_denda: 'perhitungan_baku_mutu',
    nominal_denda: 0,
    paksaan_pemerintah: true,
    sanksi_label: 'Paksaan Pemerintah + Denda sesuai hasil perhitungan parameter melebihi BM',
  },

  // 3. Pengendalian Pencemaran Udara - Ringan
  {
    key: 'uda_r1',
    bidang: 'udara',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak melakukan inventarisasi, identifikasi, penamaan, titik koordinat, dan pengkodean sumber Emisi',
    jenis_denda: 'tetap',
    nominal_denda: 5_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 5.000.000',
  },
  {
    key: 'uda_r2',
    bidang: 'udara',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak menyusun rencana pemantauan mutu Emisi',
    jenis_denda: 'tetap',
    nominal_denda: 5_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 5.000.000',
  },
  {
    key: 'uda_r3',
    bidang: 'udara',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak memiliki kebijakan pengendalian pencemaran udara',
    jenis_denda: 'tetap',
    nominal_denda: 5_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 5.000.000',
  },
  {
    key: 'uda_r4',
    bidang: 'udara',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak melakukan evaluasi hasil pemantauan Emisi',
    jenis_denda: 'tetap',
    nominal_denda: 5_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 5.000.000',
  },
  {
    key: 'uda_r5',
    bidang: 'udara',
    tingkat: 'ringan',
    pelanggaran_label: 'Peralatan pengendali Emisi tidak sesuai spesifikasi teknis',
    jenis_denda: 'tetap',
    nominal_denda: 5_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 5.000.000',
  },
  {
    key: 'uda_r6',
    bidang: 'udara',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak memiliki tenaga kerja bersertifikat kompetensi pengendalian pencemaran udara',
    jenis_denda: 'tetap',
    nominal_denda: 5_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 5.000.000',
  },
  {
    key: 'uda_r7',
    bidang: 'udara',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak menyusun rencana penggunaan sumber daya untuk mendorong efisiensi energi',
    jenis_denda: 'tetap',
    nominal_denda: 5_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 5.000.000',
  },
  {
    key: 'uda_r8',
    bidang: 'udara',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak melakukan pendokumentasian hasil pemantauan udara ambien dan Emisi',
    jenis_denda: 'tetap',
    nominal_denda: 5_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 5.000.000',
  },
  {
    key: 'uda_r9',
    bidang: 'udara',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak melaporkan hasil pemantauan pengendalian pencemaran udara melalui sistem informasi LH',
    jenis_denda: 'tetap',
    nominal_denda: 5_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 5.000.000',
  },
  {
    key: 'uda_r10',
    bidang: 'udara',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak menyampaikan laporan pelaksanaan penanggulangan pencemaran udara',
    jenis_denda: 'tetap',
    nominal_denda: 5_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 5.000.000',
  },
  {
    key: 'uda_r11',
    bidang: 'udara',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak melakukan perhitungan beban Emisi',
    jenis_denda: 'tetap',
    nominal_denda: 5_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 5.000.000',
  },
  {
    key: 'uda_r12',
    bidang: 'udara',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak menaati Baku Mutu Emisi alat transportasi nonjalan dan/atau alat berat',
    jenis_denda: 'tetap',
    nominal_denda: 5_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 5.000.000',
  },
  {
    key: 'uda_r13',
    bidang: 'udara',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak memiliki persetujuan teknis pembuangan emisi',
    jenis_denda: 'paksaan_pemerintah',
    nominal_denda: 0,
    paksaan_pemerintah: true,
    sanksi_label: 'Sanksi Administratif berupa Paksaan Pemerintah',
  },
  {
    key: 'uda_r14',
    bidang: 'udara',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak memiliki SLO Pemenuhan Baku Mutu Emisi',
    jenis_denda: 'paksaan_pemerintah',
    nominal_denda: 0,
    paksaan_pemerintah: true,
    sanksi_label: 'Sanksi Administratif berupa Paksaan Pemerintah',
  },

  // 3. Pengendalian Pencemaran Udara - Sedang
  {
    key: 'uda_s1',
    bidang: 'udara',
    tingkat: 'sedang',
    pelanggaran_label: 'Tidak melakukan pengambilan sampel ambien sesuai titik lokasi pemantauan',
    jenis_denda: 'tetap',
    nominal_denda: 10_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 10.000.000',
  },
  {
    key: 'uda_s2',
    bidang: 'udara',
    tingkat: 'sedang',
    pelanggaran_label: 'Tidak melakukan perbaikan teknis sesuai perencanaan pengelolaan Emisi',
    jenis_denda: 'tetap',
    nominal_denda: 10_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 10.000.000',
  },
  {
    key: 'uda_s3',
    bidang: 'udara',
    tingkat: 'sedang',
    pelanggaran_label: 'Tidak memenuhi syarat teknis pengambilan sampel Emisi (lubang sampel, tangga, pagar, platform)',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'uda_s4',
    bidang: 'udara',
    tingkat: 'sedang',
    pelanggaran_label: 'Tidak memiliki alat pengendali Emisi sesuai peraturan',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'uda_s5',
    bidang: 'udara',
    tingkat: 'sedang',
    pelanggaran_label: 'Tidak melakukan pemantauan udara ambien dan Emisi secara berkala',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'uda_s6',
    bidang: 'udara',
    tingkat: 'sedang',
    pelanggaran_label: 'Tidak memiliki sistem tanggap darurat pencemaran udara',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'uda_s7',
    bidang: 'udara',
    tingkat: 'sedang',
    pelanggaran_label: 'Tidak memiliki perencanaan sarana dan prasarana pemantauan Emisi',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'uda_s8',
    bidang: 'udara',
    tingkat: 'sedang',
    pelanggaran_label: 'Tidak melakukan pengukuran Emisi manual oleh laboratorium teregistrasi Menteri/Kepala',
    jenis_denda: 'tetap',
    nominal_denda: 10_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 10.000.000',
  },
  {
    key: 'uda_s9',
    bidang: 'udara',
    tingkat: 'sedang',
    pelanggaran_label: 'Tidak melakukan pengukuran Emisi otomatis (CEMS) terkalibrasi bagi yang diwajibkan',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'uda_s10',
    bidang: 'udara',
    tingkat: 'sedang',
    pelanggaran_label: 'Tidak mengintegrasikan CEMS otomatis ke sistem informasi Lingkungan Hidup',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'uda_s11',
    bidang: 'udara',
    tingkat: 'sedang',
    pelanggaran_label: 'Tidak memenuhi ketentuan teknis udara dalam Perizinan Berusaha terkait Persetujuan Lingkungan',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'uda_s12',
    bidang: 'udara',
    tingkat: 'sedang',
    pelanggaran_label: 'Membuang Emisi secara langsung atau pelepasan dadakan',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'uda_s13',
    bidang: 'udara',
    tingkat: 'sedang',
    pelanggaran_label: 'Menambahkan udara ke cerobong setelah alat pengendali di luar proses operasi',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'uda_s14',
    bidang: 'udara',
    tingkat: 'sedang',
    pelanggaran_label: 'Tidak melakukan uji gangguan (kebisingan/getaran/bau)',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },
  {
    key: 'uda_s15',
    bidang: 'udara',
    tingkat: 'sedang',
    pelanggaran_label: 'Melepas Emisi tidak sesuai kuota Emisi yang dimiliki',
    jenis_denda: 'tetap',
    nominal_denda: 15_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 15.000.000',
  },

  // 3. Pengendalian Pencemaran Udara - Berat
  {
    key: 'uda_b1',
    bidang: 'udara',
    tingkat: 'berat',
    pelanggaran_label: 'Membuang Emisi nonfugitive tidak melalui cerobong',
    jenis_denda: 'tetap',
    nominal_denda: 25_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 25.000.000',
  },
  {
    key: 'uda_b2',
    bidang: 'udara',
    tingkat: 'berat',
    pelanggaran_label: 'Tidak melakukan internalisasi biaya pengendalian pencemaran udara',
    jenis_denda: 'tetap',
    nominal_denda: 25_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 25.000.000',
  },
  {
    key: 'uda_b3',
    bidang: 'udara',
    tingkat: 'berat',
    pelanggaran_label: 'Tidak melaksanakan penanggulangan pencemaran udara saat terjadi pencemaran',
    jenis_denda: 'tetap',
    nominal_denda: 25_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 25.000.000',
  },
  {
    key: 'uda_b4',
    bidang: 'udara',
    tingkat: 'berat',
    pelanggaran_label: 'Tidak melakukan pemulihan sesuai sumber Emisi yang dihasilkan',
    jenis_denda: 'tetap',
    nominal_denda: 25_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 25.000.000',
  },
  {
    key: 'uda_b5',
    bidang: 'udara',
    tingkat: 'berat',
    pelanggaran_label: 'Tidak menaati ketentuan Baku Mutu Emisi yang ditetapkan',
    jenis_denda: 'perhitungan_baku_mutu',
    nominal_denda: 0,
    paksaan_pemerintah: true,
    sanksi_label: 'Disesuaikan dengan hasil perhitungan Baku Mutu Emisi',
  },

  // 4. Pengelolaan Limbah B3 - Ringan
  {
    key: 'lb3_r1',
    bidang: 'lb3',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak memenuhi standar penyimpanan Limbah B3 terintegrasi NIB (wajib SPPL)',
    jenis_denda: 'tetap',
    nominal_denda: 5_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 5.000.000',
  },
  {
    key: 'lb3_r2',
    bidang: 'lb3',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak memenuhi rincian teknis penyimpanan Limbah B3 dalam Persetujuan Lingkungan',
    jenis_denda: 'tetap',
    nominal_denda: 5_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 5.000.000',
  },
  {
    key: 'lb3_r3',
    bidang: 'lb3',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak memenuhi ketentuan peralatan penanggulangan darurat TPS Limbah B3',
    jenis_denda: 'tetap',
    nominal_denda: 5_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 5.000.000',
  },
  {
    key: 'lb3_r4',
    bidang: 'lb3',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak memenuhi ketentuan pengemasan Limbah B3',
    jenis_denda: 'tetap',
    nominal_denda: 5_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 5.000.000',
  },
  {
    key: 'lb3_r5',
    bidang: 'lb3',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak mengajukan perubahan rincian teknis penyimpanan Limbah B3',
    jenis_denda: 'tetap',
    nominal_denda: 5_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 5.000.000',
  },
  {
    key: 'lb3_r6',
    bidang: 'lb3',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak melakukan identifikasi Limbah B3 yang dihasilkan',
    jenis_denda: 'tetap',
    nominal_denda: 5_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 5.000.000',
  },
  {
    key: 'lb3_r7',
    bidang: 'lb3',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak memiliki TPS LB3',
    jenis_denda: 'paksaan_pemerintah',
    nominal_denda: 0,
    paksaan_pemerintah: true,
    sanksi_label: 'Sanksi Administratif berupa Paksaan Pemerintah',
  },
  {
    key: 'lb3_r8',
    bidang: 'lb3',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak memiliki Rincian Teknis Penyimpanan Limbah B3 terintegrasi Persetujuan Lingkungan',
    jenis_denda: 'paksaan_pemerintah',
    nominal_denda: 0,
    paksaan_pemerintah: true,
    sanksi_label: 'Sanksi Administratif berupa Paksaan Pemerintah',
  },
  {
    key: 'lb3_r9',
    bidang: 'lb3',
    tingkat: 'ringan',
    pelanggaran_label: 'Tidak memiliki sistem tanggap darurat berupa program kedaruratan pengelolaan Limbah B3',
    jenis_denda: 'paksaan_pemerintah',
    nominal_denda: 0,
    paksaan_pemerintah: true,
    sanksi_label: 'Sanksi Administratif berupa Paksaan Pemerintah',
  },

  // 4. Pengelolaan Limbah B3 - Sedang
  {
    key: 'lb3_s1',
    bidang: 'lb3',
    tingkat: 'sedang',
    pelanggaran_label: 'Melakukan pencampuran Limbah B3 yang disimpan',
    jenis_denda: 'tetap',
    nominal_denda: 10_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 10.000.000',
  },
  {
    key: 'lb3_s2',
    bidang: 'lb3',
    tingkat: 'sedang',
    pelanggaran_label: 'Melakukan penyimpanan Limbah B3 melebihi jangka waktu penyimpanan',
    jenis_denda: 'tetap',
    nominal_denda: 10_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 10.000.000',
  },
  {
    key: 'lb3_s3',
    bidang: 'lb3',
    tingkat: 'sedang',
    pelanggaran_label: 'Tidak menyusun dan menyampaikan laporan penyimpanan Limbah B3',
    jenis_denda: 'tetap',
    nominal_denda: 10_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 10.000.000',
  },

  // 4. Pengelolaan Limbah B3 - Berat
  {
    key: 'lb3_b1',
    bidang: 'lb3',
    tingkat: 'berat',
    pelanggaran_label: 'Tidak melakukan penyimpanan Limbah B3 di tempat penyimpanan Limbah B3',
    jenis_denda: 'tetap',
    nominal_denda: 25_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 25.000.000',
  },
  {
    key: 'lb3_b2',
    bidang: 'lb3',
    tingkat: 'berat',
    pelanggaran_label: 'Tidak melakukan pencatatan nama dan jumlah Limbah B3 yang dihasilkan',
    jenis_denda: 'tetap',
    nominal_denda: 25_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 25.000.000',
  },
  {
    key: 'lb3_b3',
    bidang: 'lb3',
    tingkat: 'berat',
    pelanggaran_label: 'Menyerahkan Limbah B3 kepada pihak pengumpul/pemanfaat/pengolah/penimbun yang tidak berizin',
    jenis_denda: 'tetap',
    nominal_denda: 25_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 25.000.000',
  },
  {
    key: 'lb3_b4',
    bidang: 'lb3',
    tingkat: 'berat',
    pelanggaran_label: 'Tidak melakukan penyimpanan Limbah B3 sesuai ketentuan penyimpanan Limbah B3',
    jenis_denda: 'tetap',
    nominal_denda: 25_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 25.000.000',
  },
  {
    key: 'lb3_b5',
    bidang: 'lb3',
    tingkat: 'berat',
    pelanggaran_label: 'Penghasil Limbah B3 mengumpulkan Limbah B3 yang tidak dihasilkannya',
    jenis_denda: 'tetap',
    nominal_denda: 25_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 25.000.000',
  },
  {
    key: 'lb3_b6',
    bidang: 'lb3',
    tingkat: 'berat',
    pelanggaran_label: 'Tidak melaksanakan pemulihan fungsi LH terhadap fasilitas penyimpanan tidak dioperasionalkan',
    jenis_denda: 'tetap',
    nominal_denda: 25_000_000,
    paksaan_pemerintah: false,
    sanksi_label: 'Denda Administratif Rp 25.000.000',
  },

  // 5. Limbah Non-B3 & Sampah Domestik
  {
    key: 'smp_1',
    bidang: 'sampah',
    tingkat: 'umum',
    pelanggaran_label: 'Tidak melakukan pembatasan timbulan sampah',
    jenis_denda: 'paksaan_pemerintah',
    nominal_denda: 0,
    paksaan_pemerintah: true,
    sanksi_label: 'Sanksi Administratif berupa Paksaan Pemerintah',
  },
  {
    key: 'smp_2',
    bidang: 'sampah',
    tingkat: 'umum',
    pelanggaran_label: 'Tidak melakukan pendauran ulang sampah',
    jenis_denda: 'paksaan_pemerintah',
    nominal_denda: 0,
    paksaan_pemerintah: true,
    sanksi_label: 'Sanksi Administratif berupa Paksaan Pemerintah',
  },
  {
    key: 'smp_3',
    bidang: 'sampah',
    tingkat: 'umum',
    pelanggaran_label: 'Tidak melakukan pemanfaatan kembali sampah',
    jenis_denda: 'paksaan_pemerintah',
    nominal_denda: 0,
    paksaan_pemerintah: true,
    sanksi_label: 'Sanksi Administratif berupa Paksaan Pemerintah',
  },
  {
    key: 'smp_4',
    bidang: 'sampah',
    tingkat: 'umum',
    pelanggaran_label: 'Tidak melakukan pemilahan sampah',
    jenis_denda: 'paksaan_pemerintah',
    nominal_denda: 0,
    paksaan_pemerintah: true,
    sanksi_label: 'Sanksi Administratif berupa Paksaan Pemerintah',
  },
  {
    key: 'smp_5',
    bidang: 'sampah',
    tingkat: 'umum',
    pelanggaran_label: 'Tidak memiliki tempat penampungan sampah sementara',
    jenis_denda: 'paksaan_pemerintah',
    nominal_denda: 0,
    paksaan_pemerintah: true,
    sanksi_label: 'Sanksi Administratif berupa Paksaan Pemerintah',
  },
  {
    key: 'smp_6',
    bidang: 'sampah',
    tingkat: 'umum',
    pelanggaran_label: 'Tidak melakukan pengelolaan sampah secara umum dan pencatatan timbulan sampah',
    jenis_denda: 'paksaan_pemerintah',
    nominal_denda: 0,
    paksaan_pemerintah: true,
    sanksi_label: 'Sanksi Administratif berupa Paksaan Pemerintah',
  },
];

export interface KepatuhanSubmissionInput {
  key: string;
  status?: string;
  catatan?: string;
  bukti_url?: string;
  bukti_nama?: string;
}

export interface ValidasiLapanganInput {
  key: string;
  status_validasi?: string; // 'Benar' / 'Sesuai' / 'Tidak Sesuai' / 'Tidak Terbukti' / 'N/A'
  catatan_koreksi?: string;
}

export interface CalculatedViolationItem {
  key: string;
  bidang: BidangKepatuhan;
  bidang_label: string;
  tingkat: TingkatPelanggaran;
  pelanggaran_label: string;
  jenis_denda: JenisDenda;
  sanksi_label: string;
  nominal_denda: number;
  paksaan_pemerintah: boolean;
  status_usaha: string;
  bukti_url: string;
  bukti_nama: string;
  status_verifikasi_lapangan: string;
  catatan_verifikasi: string;
  sumber_penetapan: 'verifikasi_pengawas' | 'isian_mandiri';
}

export interface DendaCalculationSummary {
  total_denda_tetap: number;
  total_denda_investasi: number;
  total_denda_parameter_bm: number;
  total_estimasi_denda: number;
  jumlah_butir_denda: number;
  jumlah_paksaan_pemerintah: number;
  jumlah_perlu_cek_bukti: number;
  butir_terkena: CalculatedViolationItem[];
  butir_perlu_verifikasi: Array<{
    key: string;
    bidang_label: string;
    pertanyaan: string;
    alasan: string;
  }>;
}

function isNonCompliantStatus(status: string): boolean {
  const s = status.trim().toLowerCase();
  return (
    s === 'tidak ada' ||
    s === 'tidak' ||
    s === 'tidak sesuai' ||
    s === 'tidak terbukti'
  );
}

function isCompliantStatus(status: string): boolean {
  const s = status.trim().toLowerCase();
  return s === 'ada' || s === 'ya' || s === 'benar' || s === 'sesuai' || s === 'terbukti';
}

export function calculateDendaPermen62026(params: {
  kepatuhanMandiri: KepatuhanSubmissionInput[];
  validasiLapangan?: ValidasiLapanganInput[];
  overrideNonCompliantKeys?: string[];
  overrideCompliantKeys?: string[];
  nilaiInvestasiTambahan?: number;
  dendaBakuMutuTambahan?: number;
  isIndustri?: boolean;
}): DendaCalculationSummary {
  const mandiriMap = new Map(
    (params.kepatuhanMandiri || []).map((it) => [it.key, it])
  );
  const validasiMap = new Map(
    (params.validasiLapangan || []).map((it) => [it.key, it])
  );
  const overrideFailSet = new Set(params.overrideNonCompliantKeys || []);
  const overridePassSet = new Set(params.overrideCompliantKeys || []);

  const violations: CalculatedViolationItem[] = [];
  const needVerification: DendaCalculationSummary['butir_perlu_verifikasi'] = [];

  let totalTetap = 0;
  let totalInvestasi = 0;
  let countPaksaan = 0;

  for (const rule of PENALTY_RULES) {
    const m = mandiriMap.get(rule.key);
    const v = validasiMap.get(rule.key);
    const pub = PUBLIC_KEPATUHAN_MAP.get(rule.key);

    const statusUsaha = (m?.status || '').trim();
    const statusVerif = (v?.status_validasi || '').trim();
    const buktiUrl = (m?.bukti_url || '').trim();
    const buktiNama = (m?.bukti_nama || '').trim();

    let isViolated = false;
    let sumber: 'verifikasi_pengawas' | 'isian_mandiri' = 'isian_mandiri';

    if (overrideFailSet.has(rule.key)) {
      isViolated = true;
      sumber = 'verifikasi_pengawas';
    } else if (overridePassSet.has(rule.key)) {
      isViolated = false;
      sumber = 'verifikasi_pengawas';
    } else if (statusVerif) {
      sumber = 'verifikasi_pengawas';
      isViolated = isNonCompliantStatus(statusVerif);
    } else {
      isViolated = isNonCompliantStatus(statusUsaha);
    }

    if (!isViolated && isCompliantStatus(statusUsaha) && !buktiUrl && !statusVerif) {
      needVerification.push({
        key: rule.key,
        bidang_label: pub?.bidang_label || rule.bidang,
        pertanyaan: pub?.pertanyaan || rule.pelanggaran_label,
        alasan: 'Perusahaan memilih Ada tetapi belum melampirkan file bukti dan belum diverifikasi di lapangan.',
      });
    }

    if (!isViolated) continue;

    let itemNominal = rule.nominal_denda;
    if (rule.jenis_denda === 'persen_investasi') {
      const inv = params.isIndustri !== false ? Number(params.nilaiInvestasiTambahan || 0) : 0;
      if (Number.isFinite(inv) && inv > 0 && rule.persen_investasi) {
        itemNominal = Math.round((inv * rule.persen_investasi) / 100);
        totalInvestasi += itemNominal;
      }
    } else if (rule.jenis_denda === 'tetap') {
      totalTetap += rule.nominal_denda;
    }

    if (rule.paksaan_pemerintah) {
      countPaksaan += 1;
    }

    violations.push({
      key: rule.key,
      bidang: rule.bidang,
      bidang_label: pub?.bidang_label || rule.bidang,
      tingkat: rule.tingkat,
      pelanggaran_label: rule.pelanggaran_label,
      jenis_denda: rule.jenis_denda,
      sanksi_label: rule.sanksi_label,
      nominal_denda: itemNominal,
      paksaan_pemerintah: rule.paksaan_pemerintah,
      status_usaha: statusUsaha || 'Belum Diisi',
      bukti_url: buktiUrl,
      bukti_nama: buktiNama,
      status_verifikasi_lapangan: statusVerif || 'Belum Diverifikasi',
      catatan_verifikasi: (v?.catatan_koreksi || m?.catatan || '').trim(),
      sumber_penetapan: sumber,
    });
  }

  const dendaBM = Math.max(0, Math.round(Number(params.dendaBakuMutuTambahan || 0) || 0));
  return {
    total_denda_tetap: totalTetap,
    total_denda_investasi: totalInvestasi,
    total_denda_parameter_bm: dendaBM,
    total_estimasi_denda: totalTetap + totalInvestasi + dendaBM,
    jumlah_butir_denda: violations.filter((v) => v.nominal_denda > 0 || v.jenis_denda !== 'paksaan_pemerintah').length,
    jumlah_paksaan_pemerintah: countPaksaan,
    jumlah_perlu_cek_bukti: needVerification.length,
    butir_terkena: violations,
    butir_perlu_verifikasi: needVerification,
  };
}
