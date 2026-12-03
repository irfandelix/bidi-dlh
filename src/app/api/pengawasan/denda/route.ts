import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { isApiAuthorized, unauthorizedResponse } from '@/lib/api-auth';
import { calculateDendaPermen62026 } from '@/lib/kepatuhan-sanksi';
import { getSectorType, parseRupiahAmount, safeParseJson } from '@/lib/pra-pengawasan';

export const dynamic = 'force-dynamic';

function getSupabaseAdmin() {
  return createSupabaseAdmin(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

function secureComparePasscode(input: string, target: string): boolean {
  const hashInput = crypto.createHash('sha256').update(input, 'utf8').digest();
  const hashTarget = crypto.createHash('sha256').update(target, 'utf8').digest();
  return crypto.timingSafeEqual(hashInput, hashTarget);
}

export async function POST(request: Request) {
  try {
    if (!(await isApiAuthorized(request))) return unauthorizedResponse();

    const expectedPasscode = (process.env.PENGAWAS_PASSCODE || '').trim();
    if (!expectedPasscode) {
      return NextResponse.json(
        {
          error:
            'Passcode Tim Pengawas belum dikonfigurasi di server (tambahkan variabel PENGAWAS_PASSCODE pada .env.local dan Vercel).',
        },
        { status: 503 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Format permintaan tidak valid.' }, { status: 400 });
    }

    const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
    if (!passcode || !secureComparePasscode(passcode, expectedPasscode)) {
      return NextResponse.json(
        { error: 'Passcode Tim Pengawas tidak sesuai.' },
        { status: 403 }
      );
    }

    const pengawasanId = Number(body.pengawasan_id);
    if (!Number.isInteger(pengawasanId) || pengawasanId <= 0) {
      return NextResponse.json({ error: 'ID agenda pengawasan tidak valid.' }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data: agendaRow, error: agendaErr } = await supabase
      .from('pengawasan_lapangans')
      .select('id, token, nama_kegiatan, nama_pemrakarsa, kategori, bap_pengawasans(id, data_matriks_c)')
      .eq('id', pengawasanId)
      .maybeSingle();

    if (agendaErr) {
      return NextResponse.json({ error: agendaErr.message }, { status: 500 });
    }
    if (!agendaRow) {
      return NextResponse.json({ error: 'Agenda pengawasan tidak ditemukan.' }, { status: 404 });
    }

    const bapList = Array.isArray((agendaRow as any).bap_pengawasans)
      ? (agendaRow as any).bap_pengawasans
      : [];
    const bapRow = bapList.length > 0 ? bapList[0] : null;
    const matriks = safeParseJson(bapRow?.data_matriks_c) || {};
    const savedCalc = safeParseJson(matriks.kalkulasi_denda) || {};

    const kepatuhanMandiri = Array.isArray(matriks?.pra_pengawasan?.kepatuhan_bukti)
      ? matriks.pra_pengawasan.kepatuhan_bukti
      : [];
    const validasiLapangan = Array.isArray(matriks?.validasi_dlh?.validasi_kepatuhan)
      ? matriks.validasi_dlh.validasi_kepatuhan
      : [];

    const overrideNonCompliantKeys: string[] = Array.isArray(body.override_non_compliant_keys)
      ? body.override_non_compliant_keys.filter((x: unknown): x is string => typeof x === 'string')
      : Array.isArray(savedCalc.override_non_compliant_keys)
        ? savedCalc.override_non_compliant_keys
        : [];
    const overrideCompliantKeys: string[] = Array.isArray(body.override_compliant_keys)
      ? body.override_compliant_keys.filter((x: unknown): x is string => typeof x === 'string')
      : Array.isArray(savedCalc.override_compliant_keys)
        ? savedCalc.override_compliant_keys
        : [];

    const isIndustri = getSectorType((agendaRow as any).kategori) === 'industri';
    const reportedInvestasi = parseRupiahAmount(
      matriks?.pra_pengawasan?.identitas?.nilai_investasi ??
        matriks?.identitas?.nilai_investasi
    );

    const nilaiInvestasiTambahan = !isIndustri
      ? 0
      : body.nilai_investasi_tambahan !== undefined
        ? Number(body.nilai_investasi_tambahan) || 0
        : Number(savedCalc.nilai_investasi_tambahan || 0) > 0
          ? Number(savedCalc.nilai_investasi_tambahan)
          : reportedInvestasi;
    const dendaBakuMutuTambahan =
      body.denda_baku_mutu_tambahan !== undefined
        ? Number(body.denda_baku_mutu_tambahan) || 0
        : Number(savedCalc.denda_baku_mutu_tambahan || 0) || 0;

    const summary = calculateDendaPermen62026({
      kepatuhanMandiri,
      validasiLapangan,
      overrideNonCompliantKeys,
      overrideCompliantKeys,
      nilaiInvestasiTambahan,
      dendaBakuMutuTambahan,
      isIndustri,
    });

    if (body.save_kalkulasi === true && bapRow?.id) {
      const updatedMatriks = {
        ...matriks,
        kalkulasi_denda: {
          calculated_at: new Date().toISOString(),
          override_non_compliant_keys: overrideNonCompliantKeys,
          override_compliant_keys: overrideCompliantKeys,
          nilai_investasi_tambahan: nilaiInvestasiTambahan,
          denda_baku_mutu_tambahan: dendaBakuMutuTambahan,
          total_estimasi_denda: summary.total_estimasi_denda,
          jumlah_butir_denda: summary.jumlah_butir_denda,
          jumlah_paksaan_pemerintah: summary.jumlah_paksaan_pemerintah,
        },
      };
      const { error: updErr } = await supabase
        .from('bap_pengawasans')
        .update({ data_matriks_c: updatedMatriks })
        .eq('id', bapRow.id);
      if (updErr) throw updErr;
    }

    const fotoLapangan = Array.isArray(matriks?.file_dokumentasi)
      ? matriks.file_dokumentasi
      : Array.isArray(matriks?.dokumentasi)
        ? matriks.dokumentasi
        : [];

    return NextResponse.json({
      agenda: {
        id: (agendaRow as any).id,
        token: (agendaRow as any).token,
        nama_kegiatan: (agendaRow as any).nama_kegiatan,
        nama_pemrakarsa: (agendaRow as any).nama_pemrakarsa,
        kategori: (agendaRow as any).kategori,
      },
      pengisi_mandiri: matriks?.pra_pengawasan
        ? {
            pengisi_nama: matriks.pra_pengawasan.pengisi_nama || '-',
            pengisi_jabatan: matriks.pra_pengawasan.pengisi_jabatan || '-',
            submitted_at: matriks.pra_pengawasan.submitted_at || null,
          }
        : null,
      has_bap_row: Boolean(bapRow),
      is_industri: isIndustri,
      nilai_investasi_dilaporkan: reportedInvestasi,
      override_non_compliant_keys: overrideNonCompliantKeys,
      override_compliant_keys: overrideCompliantKeys,
      nilai_investasi_tambahan: nilaiInvestasiTambahan,
      denda_baku_mutu_tambahan: dendaBakuMutuTambahan,
      foto_lapangan: fotoLapangan,
      summary,
    });
  } catch (err: any) {
    console.error('POST /api/pengawasan/denda error:', err);
    return NextResponse.json(
      { error: err?.message || 'Gagal menghitung kalkulasi denda pengawasan.' },
      { status: 500 }
    );
  }
}
