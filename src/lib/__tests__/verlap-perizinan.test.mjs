import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVerlapFindingLines,
  mergeVerlapIntoPenandatanganHua,
  pairVerlapPhotosForGrid,
} from '../verlap-perizinan.ts';

test('mergeVerlapIntoPenandatanganHua merges dokumentasi & verlap_draft without overwriting before final', () => {
  const baseHua = {
    email_pemrakarsa: 'klinik@example.com',
    jabatan_pemrakarsa: 'Direktur',
    verlap_data: {
      penugasan_role: [
        { id: 1, nama: 'Budi', role: 'dokumentasi' },
        { id: 2, nama: 'Siti', role: 'verlap_paraf' },
      ],
    },
  };

  const afterDok = mergeVerlapIntoPenandatanganHua(
    baseHua,
    {
      latitude: -7.412,
      longitude: 111.023,
      fotos: [
        { url: 'https://drive.google.com/file/d/f1/view', keterangan: 'Tampak depan' },
        { url: 'https://drive.google.com/file/d/f2/view', keterangan: 'IPAL' },
      ],
    },
    'dokumentasi',
    '2026-12-08T05:00:00Z'
  );

  assert.equal(afterDok.email_pemrakarsa, 'klinik@example.com');
  assert.equal(afterDok.verlap_data.is_final_verlap, false);
  assert.equal(afterDok.verlap_data.fotos.length, 2);
  assert.equal(afterDok.verlap_data.latitude, -7.412);

  const afterDraft = mergeVerlapIntoPenandatanganHua(
    afterDok,
    {
      luas_bangunan: '108',
      luas_tanah: '139',
      status_operasional: 'Klinik sudah beroperasional',
      batas_utara: 'Pemukiman',
      batas_timur: 'Jalan',
      batas_selatan: 'Pemukiman',
      batas_barat: 'Pemukiman',
      poin_temuan: ['Terdapat 5 Ruangan', 'Pengolahan Limbah menggunakan IPAL'],
    },
    'verlap_draft',
    '2026-12-08T05:05:00Z'
  );

  assert.equal(afterDraft.verlap_data.is_final_verlap, false);
  assert.equal(afterDraft.verlap_data.fotos.length, 2);
  assert.equal(afterDraft.verlap_data.latitude, -7.412);
  assert.equal(afterDraft.verlap_data.luas_bangunan, '108');

  const afterFinal = mergeVerlapIntoPenandatanganHua(
    afterDraft,
    {
      ttd_tim: 'data:image/png;base64,AAA',
    },
    'final',
    '2026-12-08T05:10:00Z'
  );

  assert.equal(afterFinal.verlap_data.is_final_verlap, true);
  assert.equal(afterFinal.verlap_data.ttd_tim, 'data:image/png;base64,AAA');
  assert.equal(afterFinal.verlap_data.fotos.length, 2);
});

test('buildVerlapFindingLines and pairVerlapPhotosForGrid format findings & 2-col grid', () => {
  const lines = buildVerlapFindingLines({
    luas_bangunan: '108',
    luas_tanah: '139',
    status_operasional: 'Klinik sudah beroperasional',
    batas_utara: 'Pemukiman',
    batas_timur: 'Jalan',
    batas_selatan: 'Pemukiman',
    batas_barat: 'Pemukiman',
    poin_temuan: ['Pengolahan Limbah menggunakan IPAL'],
    latitude: -7.412,
    longitude: 111.023,
  });
  assert.equal(lines.length, 5);
  assert.match(lines[0].teks, /108 m2/);
  assert.match(lines[2].teks, /Utara: Pemukiman/);

  const grid = pairVerlapPhotosForGrid([
    { url: 'u1', keterangan: 'k1' },
    { url: 'u2', keterangan: 'k2' },
    { url: 'u3', keterangan: 'k3' },
  ]);
  assert.equal(grid.length, 2);
  assert.equal(grid[0].left_url, 'u1');
  assert.equal(grid[0].right_url, 'u2');
  assert.equal(grid[1].left_url, 'u3');
  assert.equal(grid[1].right_url, '');
});
