import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractPraPengawasanMeta,
  getIdentityFieldsForSector,
  getOperationalFieldsForSector,
  getPraPublicUrl,
  mergePraIntoMatriks,
  mergeValidasiIntoMatriks,
  parseRupiahAmount,
  sanitizePraForPublic,
  validatePraCompleteness,
  validatePraPengawasanSubmission,
} from '../pra-pengawasan.ts';
import { PUBLIC_KEPATUHAN_ITEMS } from '../kepatuhan-public.ts';

test('getPraPublicUrl builds uppercase encoded token path', () => {
  assert.equal(
    getPraPublicUrl(' fyk-abc123 '),
    'https://bididlh.vercel.app/pengawasan/mandiri/FYK-ABC123'
  );
});

test('validatePraPengawasanSubmission normalizes valid self-assessment submission', () => {
  const res = validatePraPengawasanSubmission({
    pengawasan_id: 42,
    pengisi_nama: ' Sari Wulandari ',
    pengisi_jabatan: ' Penanggung Jawab IPAL ',
    pengisi_telepon: '0812-9988-7766',
    catatan_perusahaan: 'IPAL baru servis bulan lalu',
    latitude: -7.4281,
    longitude: 111.0189,
    identitas: { kbli: '86101', kapasitas_izin: '50 TT' },
    dokumen_izin: ['PKPLH', 'Rintek Penyimpanan Limbah B3'],
    checklist: [
      {
        bab: '2. Pemeriksaan Pengelolaan Air Limbah',
        items: [
          {
            key: 'air_sumber',
            no: 'a',
            point: 'Sumber limbah',
            status_mandiri: 'Ada',
            kondisi: 'Dari ruang perawatan & cuci',
            keterangan: 'Berfungsi normal',
          },
        ],
      },
    ],
  });

  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.pengawasan_id, 42);
    assert.equal(res.data.pengisi_telepon, '081299887766');
    assert.equal(res.data.status, 'menunggu_validasi');
    assert.equal(res.data.checklist[0].items[0].status_mandiri, 'Ada');
  }
});

test('extractPraPengawasanMeta keeps Pra-Pengawasan filled agenda active before DLH validation', () => {
  const row = {
    id: 42,
    bap_pengawasans: [
      {
        id: 7,
        ttd_tim: null,
        data_matriks_c: {
          sumber: 'pra_pengawasan',
          pra_pengawasan: {
            submitted_at: '2026-12-02T10:00:00Z',
            pengisi_nama: 'Sari',
          },
        },
      },
    ],
  };

  const meta = extractPraPengawasanMeta(row);
  assert.equal(meta.pra_pengawasan_status, 'menunggu_validasi');
  assert.equal(meta.is_final_bap, false);
});

test('mergeValidasiIntoMatriks preserves pra_pengawasan snapshot and marks status sudah_divalidasi', () => {
  const praCheck = validatePraPengawasanSubmission({
    pengawasan_id: 42,
    pengisi_nama: 'Sari',
    pengisi_jabatan: 'HSE',
    pengisi_telepon: '08123456789',
    identitas: { kbli: '86101' },
    dokumen_izin: ['PKPLH'],
    checklist: [],
  });
  assert.equal(praCheck.ok, true);
  if (!praCheck.ok) return;

  const afterPra = mergePraIntoMatriks(
    { identitas: { nomor_nota_dinas: '600.4.6/001.12/17/PW/2026' } },
    praCheck.data
  );
  assert.equal(afterPra.identitas.nomor_nota_dinas, '600.4.6/001.12/17/PW/2026');

  const afterValidasi = mergeValidasiIntoMatriks(afterPra, {
    sumber: 'android',
    validasi_dlh: {
      validated_at: '2026-12-02T12:00:00Z',
      status_validasi: 'Sesuai Seluruhnya',
      status_ketaatan: 'Taat',
    },
  });

  assert.equal(afterValidasi.pra_pengawasan.pengisi_nama, 'Sari');
  assert.equal(afterValidasi.pra_pengawasan.status, 'sudah_divalidasi');
  assert.equal(afterValidasi.validasi_dlh.status_ketaatan, 'Taat');
});

test('validatePraPengawasanSubmission and sanitizePraForPublic strip internal dinas keys', () => {
  const res = validatePraPengawasanSubmission({
    pengawasan_id: 99,
    pengisi_nama: 'Andi',
    pengisi_jabatan: 'HSE',
    pengisi_telepon: '081234567890',
    identitas: {
      kbli: '86101',
      nomor_nota_dinas: '600.4.6/033.12/17/PW/2026',
      nomor_bap: '600.4/033.12/BAP/17/2026',
      nomor_bap_urut: '033.12',
      waktu_pengawasan: '09:00',
      tim_tugas: 'Lukman Farid',
      riwayat_ketaatan: 'Taat',
      inspeksi_terakhir: '2025',
    },
    checklist: [],
  });

  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.data.identitas.kbli, '86101');
    assert.equal(res.data.identitas.nomor_nota_dinas, undefined);
    assert.equal(res.data.identitas.nomor_bap, undefined);
    assert.equal(res.data.identitas.waktu_pengawasan, undefined);
    assert.equal(res.data.identitas.tim_tugas, undefined);
    assert.equal(res.data.identitas.riwayat_ketaatan, undefined);

    const sanitized = sanitizePraForPublic({
      ...res.data,
      identitas: {
        ...res.data.identitas,
        nomor_nota_dinas: '600.4.6/033.12/17/PW/2026',
        tim_tugas: 'Lukman Farid',
      },
    });
    assert.equal(sanitized?.identitas.nomor_nota_dinas, undefined);
    assert.equal(sanitized?.identitas.tim_tugas, undefined);
  }
});

test('validatePraCompleteness blocks incomplete fields/checklist and passes when all filled', () => {
  const identityFields = getIdentityFieldsForSector('fasyankes');
  const operationalFields = getOperationalFieldsForSector('fasyankes');
  const fullIdentitas = Object.fromEntries(
    [...identityFields, ...operationalFields].map((f) => [f.key, '-'])
  );
  const template = [
    {
      bab: '2. Pemeriksaan Pengelolaan Air Limbah',
      items: [{ key: 'air_sumber', no: 'a', point: 'Sumber limbah' }],
    },
  ];

  const partial = validatePraPengawasanSubmission({
    pengawasan_id: 42,
    pengisi_nama: 'Sari',
    pengisi_jabatan: 'HSE',
    pengisi_telepon: '08123456789',
    identitas: fullIdentitas,
    dokumen_izin: [],
    checklist: [],
    kepatuhan_bukti: [],
  });
  assert.equal(partial.ok, true);
  if (!partial.ok) return;

  const failRes = validatePraCompleteness(partial.data, 'fasyankes', template);
  assert.equal(failRes.ok, false);
  if (!failRes.ok) {
    assert.match(failRes.error, /Pemeriksaan Lapangan/);
    assert.match(failRes.error, /Checklist Kewajiban/);
  }

  const complete = validatePraPengawasanSubmission({
    pengawasan_id: 42,
    pengisi_nama: 'Sari',
    pengisi_jabatan: 'HSE',
    pengisi_telepon: '08123456789',
    identitas: fullIdentitas,
    dokumen_izin: [],
    checklist: [
      {
        bab: '2. Pemeriksaan Pengelolaan Air Limbah',
        items: [
          {
            key: 'air_sumber',
            no: 'a',
            point: 'Sumber limbah',
            status_mandiri: 'Ada',
            kondisi: '',
            keterangan: 'Berfungsi',
          },
        ],
      },
    ],
    kepatuhan_bukti: PUBLIC_KEPATUHAN_ITEMS.map((item) => ({
      key: item.key,
      status: 'N/A',
      catatan: '',
      bukti_url: '',
      bukti_nama: '',
    })),
  });
  assert.equal(complete.ok, true);
  if (!complete.ok) return;

  const okRes = validatePraCompleteness(complete.data, 'fasyankes', template);
  assert.equal(okRes.ok, true);
});

test('nilai_investasi is included next to status_permodalan only for industri and parseRupiahAmount parses IDR strings', () => {
  const industriFields = getIdentityFieldsForSector('industri');
  const statusIdx = industriFields.findIndex((f) => f.key === 'status_permodalan');
  assert.ok(statusIdx >= 0);
  assert.equal(industriFields[statusIdx + 1]?.key, 'nilai_investasi');
  assert.equal(industriFields[statusIdx + 1]?.currency, true);

  for (const sector of ['fasyankes', 'perumahan', 'toko_modern', 'sppg', 'umum']) {
    const fields = getIdentityFieldsForSector(sector);
    assert.equal(
      fields.some((f) => f.key === 'nilai_investasi'),
      false,
      `nilai_investasi must not appear for ${sector}`
    );
  }

  assert.equal(parseRupiahAmount('Rp 500.000.000'), 500_000_000);
  assert.equal(parseRupiahAmount('1.250.000.000,00'), 1_250_000_000);
  assert.equal(parseRupiahAmount('-'), 0);
});
