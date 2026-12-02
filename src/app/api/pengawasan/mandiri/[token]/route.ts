import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getTemplate } from '@/app/pengawasan/ba/isi/[id]/templates';
import { PUBLIC_KEPATUHAN_ITEMS } from '@/lib/kepatuhan-public';
import {
  extractPraPengawasanMeta,
  getIdentityFieldsForSector,
  getOperationalFieldsForSector,
  getSectorType,
  mergePraIntoMatriks,
  sanitizePraForPublic,
  validatePraCompleteness,
  validatePraPengawasanSubmission,
} from '@/lib/pra-pengawasan';

export const dynamic = 'force-dynamic';

function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

interface AgendaLocationRow {
  id: number;
  token: string;
  nama_kegiatan?: string | null;
  nama_pemrakarsa?: string | null;
  kategori?: string | null;
  alamat_lokasi?: string | null;
  file_bap?: string | null;
  bap_pengawasans?: Array<{ id: number; data_matriks_c?: unknown; ttd_tim?: unknown }> | { id: number; data_matriks_c?: unknown; ttd_tim?: unknown } | null;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const cleanToken = decodeURIComponent(token || '').trim().toUpperCase();
    if (!cleanToken) {
      return NextResponse.json({ error: 'Kode token wajib diisi.' }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('pengawasan_lapangans')
      .select(
        'id, token, nama_kegiatan, nama_pemrakarsa, kategori, alamat_lokasi, file_bap, bap_pengawasans(id, data_matriks_c, ttd_tim)'
      )
      .eq('token', cleanToken)
      .order('id', { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!data || data.length === 0) {
      return NextResponse.json(
        { error: 'Kode token agenda pengawasan tidak ditemukan.' },
        { status: 404 }
      );
    }

    const locations = (data as AgendaLocationRow[]).map((row) => {
      const meta = extractPraPengawasanMeta(row);
      const sector = getSectorType(row.kategori);
      const template = getTemplate(row.kategori || '');
      return {
        id: row.id,
        token: row.token,
        nama_kegiatan: row.nama_kegiatan,
        nama_pemrakarsa: row.nama_pemrakarsa,
        kategori: row.kategori,
        sector,
        alamat_lokasi: row.alamat_lokasi,
        pra_pengawasan_status: meta.pra_pengawasan_status,
        is_final_bap: meta.is_final_bap,
        pra_pengawasan: sanitizePraForPublic(meta.pra_pengawasan),
        identity_fields: getIdentityFieldsForSector(sector),
        operational_fields: getOperationalFieldsForSector(sector),
        checklist_template: template,
        kepatuhan_catalog: PUBLIC_KEPATUHAN_ITEMS,
      };
    });

    return NextResponse.json(
      { token: cleanToken, locations },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err: unknown) {
    console.error('GET /api/pengawasan/mandiri/[token] error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal memuat data agenda pengawasan.' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const cleanToken = decodeURIComponent(token || '').trim().toUpperCase();
    if (!cleanToken) {
      return NextResponse.json({ error: 'Kode token wajib diisi.' }, { status: 400 });
    }

    const rawBody = await request.json().catch(() => null);
    const validation = validatePraPengawasanSubmission(rawBody);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data: agendaRow, error: agendaErr } = await supabase
      .from('pengawasan_lapangans')
      .select('id, token, kategori, file_bap, bap_pengawasans(id, data_matriks_c, ttd_tim)')
      .eq('id', validation.pengawasan_id)
      .eq('token', cleanToken)
      .maybeSingle();

    if (agendaErr) {
      return NextResponse.json({ error: agendaErr.message }, { status: 500 });
    }
    if (!agendaRow) {
      return NextResponse.json(
        { error: 'Lokasi tidak cocok dengan token agenda ini.' },
        { status: 404 }
      );
    }

    const meta = extractPraPengawasanMeta(agendaRow);
    if (meta.is_final_bap) {
      return NextResponse.json(
        { error: 'Agenda ini sudah divalidasi atau difinalisasi tim pengawas DLH sehingga isian mandiri terkunci.' },
        { status: 409 }
      );
    }

    const typedAgenda = agendaRow as AgendaLocationRow;
    const sector = getSectorType(typedAgenda.kategori);
    const template = getTemplate(typedAgenda.kategori || '');
    const completenessCheck = validatePraCompleteness(validation.data, sector, template);
    if (!completenessCheck.ok) {
      return NextResponse.json({ error: completenessCheck.error }, { status: 400 });
    }

    const mergedMatriks = mergePraIntoMatriks(meta.matriks, validation.data);
    const existingBapList = Array.isArray(typedAgenda.bap_pengawasans)
      ? typedAgenda.bap_pengawasans
      : [];
    const existingBap = existingBapList.length > 0 ? existingBapList[0] : null;

    if (existingBap) {
      const { error: updBapErr } = await supabase
        .from('bap_pengawasans')
        .update({ data_matriks_c: mergedMatriks })
        .eq('id', existingBap.id);
      if (updBapErr) throw updBapErr;
    } else {
      const { error: insBapErr } = await supabase
        .from('bap_pengawasans')
        .insert({
          pengawasan_id: validation.pengawasan_id,
          data_matriks_c: mergedMatriks,
        });
      if (insBapErr) throw insBapErr;
    }

    if (validation.data.latitude !== null && validation.data.longitude !== null) {
      const { error: updAgendaErr } = await supabase
        .from('pengawasan_lapangans')
        .update({
          latitude: validation.data.latitude,
          longitude: validation.data.longitude,
        })
        .eq('id', validation.pengawasan_id);
      if (updAgendaErr) throw updAgendaErr;
    }

    return NextResponse.json(
      {
        success: true,
        pra_pengawasan: validation.data,
      },
      { status: 200 }
    );
  } catch (err: unknown) {
    console.error('POST /api/pengawasan/mandiri/[token] error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menyimpan data Pra-Pengawasan.' },
      { status: 500 }
    );
  }
}
