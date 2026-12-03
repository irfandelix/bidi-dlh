import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PUBLIC_KEPATUHAN_ITEMS,
  PUBLIC_KEPATUHAN_MAP,
} from '../kepatuhan-public.ts';
import {
  PENALTY_RULES,
  calculateDendaPermen62026,
} from '../kepatuhan-sanksi.ts';

test('PUBLIC_KEPATUHAN_ITEMS is strictly neutral and never exposes denda/sanksi/rupiah', () => {
  assert.ok(PUBLIC_KEPATUHAN_ITEMS.length >= 85, 'Expected full Permen 6/2026 checklist catalog');
  const forbidden = /\b(denda|sanksi|pelanggaran|rupiah)\b|rp\.?\s*\d/i;

  for (const item of PUBLIC_KEPATUHAN_ITEMS) {
    const serialized = JSON.stringify(item);
    assert.equal(
      forbidden.test(serialized),
      false,
      `Forbidden penalty term leaked in public item ${item.key}: ${serialized}`
    );
  }

  for (const rule of PENALTY_RULES) {
    assert.ok(
      PUBLIC_KEPATUHAN_MAP.has(rule.key),
      `Penalty rule ${rule.key} must have a matching neutral public checklist item`
    );
  }
});

test('calculateDendaPermen62026 computes fixed, investment 2.5%, Baku Mutu, and verification overrides', () => {
  const result = calculateDendaPermen62026({
    kepatuhanMandiri: [
      { key: 'dok_1', status: 'Tidak Ada', bukti_url: '' },
      { key: 'air_r1', status: 'Tidak Ada', bukti_url: '' },
      {
        key: 'air_r4',
        status: 'Ada',
        bukti_url: 'https://drive.google.com/file/d/fake/view',
        bukti_nama: 'lab.pdf',
      },
      { key: 'air_r5', status: 'Ada', bukti_url: '' },
    ],
    validasiLapangan: [
      {
        key: 'air_r4',
        status_validasi: 'Tidak Terbukti',
        catatan_koreksi: 'Hasil uji tidak terakreditasi KAN',
      },
    ],
    nilaiInvestasiTambahan: 100_000_000,
    dendaBakuMutuTambahan: 3_500_000,
  });

  // dok_1 = 2.5% * 100jt = 2.5jt (paksaan pemerintah)
  // air_r1 = 1jt tetap
  // air_r4 = 5jt tetap (overridden by Tidak Terbukti from Android officer)
  // denda BM = 3.5jt
  assert.equal(result.total_denda_tetap, 6_000_000);
  assert.equal(result.total_denda_investasi, 2_500_000);
  assert.equal(result.total_denda_parameter_bm, 3_500_000);
  assert.equal(result.total_estimasi_denda, 12_000_000);
  assert.equal(result.jumlah_paksaan_pemerintah, 1);
  assert.equal(result.jumlah_perlu_cek_bukti, 1);
  assert.equal(result.butir_perlu_verifikasi[0].key, 'air_r5');

  const r4 = result.butir_terkena.find((item) => item.key === 'air_r4');
  assert.ok(r4);
  assert.equal(r4.sumber_penetapan, 'verifikasi_pengawas');
});

test('calculateDendaPermen62026 respects supervisor overrideCompliantKeys and overrideNonCompliantKeys', () => {
  const result = calculateDendaPermen62026({
    kepatuhanMandiri: [
      { key: 'air_r1', status: 'Tidak Ada' },
      { key: 'air_r2', status: 'Ada', bukti_url: 'https://drive.google.com/file/d/ok/view' },
    ],
    overrideCompliantKeys: ['air_r1'],
    overrideNonCompliantKeys: ['air_r2'],
  });

  const keys = result.butir_terkena.map((it) => it.key);
  assert.deepEqual(keys, ['air_r2']);
  assert.equal(result.total_denda_tetap, 1_000_000);
});

test('calculateDendaPermen62026 applies 2.5% Nilai Investasi on dok_1 strictly for Industri sector', () => {
  const baseInput = {
    kepatuhanMandiri: [{ key: 'dok_1', status: 'Tidak Ada' }],
    nilaiInvestasiTambahan: 200_000_000,
  };

  const industriRes = calculateDendaPermen62026({ ...baseInput, isIndustri: true });
  assert.equal(industriRes.total_denda_investasi, 5_000_000);
  assert.equal(industriRes.total_estimasi_denda, 5_000_000);

  const nonIndustriRes = calculateDendaPermen62026({ ...baseInput, isIndustri: false });
  assert.equal(nonIndustriRes.total_denda_investasi, 0);
  assert.equal(nonIndustriRes.total_estimasi_denda, 0);
});
