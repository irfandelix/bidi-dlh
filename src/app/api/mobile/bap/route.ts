import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import {
  extractPraPengawasanMeta,
  mergeValidasiIntoMatriks,
  safeParseJson,
  type MobileBapSubmitMode,
} from '@/lib/pra-pengawasan';

const getSupabaseAdmin = () => {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
};

export async function GET(request: Request) {
  try {
    const apiKey = request.headers.get('x-api-key');
    if (apiKey !== process.env.MOBILE_API_KEY) {
      return NextResponse.json({ error: 'Unauthorized Mobile App' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Missing ID' }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data: agendaRow, error } = await supabase
      .from('pengawasan_lapangans')
      .select('*, bap_pengawasans(*)')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!agendaRow) {
      return NextResponse.json({ error: 'Agenda tidak ditemukan' }, { status: 404 });
    }

    const meta = extractPraPengawasanMeta(agendaRow);
    const bapList = Array.isArray((agendaRow as any).bap_pengawasans)
      ? (agendaRow as any).bap_pengawasans
      : [];
    const bapRow = bapList.length > 0 ? bapList[0] : null;

    return NextResponse.json(
      {
        data: bapRow,
        pra_pengawasan_status: meta.pra_pengawasan_status,
        pra_pengawasan: meta.pra_pengawasan,
        validasi_dlh: meta.validasi_dlh,
        identitas: meta.matriks?.identitas || meta.matriks?.formData || null,
        dokumen_izin: meta.matriks?.dokumen_izin || [],
        checklist: meta.matriks?.checklist || [],
        file_dokumentasi: Array.isArray(meta.matriks?.file_dokumentasi) ? meta.matriks.file_dokumentasi : [],
        formData: meta.matriks?.formData || null,
        dokumentasi_submitted_at: meta.matriks?.dokumentasi_submitted_at || null,
        dokumen_submitted_at: meta.matriks?.dokumen_submitted_at || null,
        penugasan_role: Array.isArray(meta.matriks?.penugasan_role) ? meta.matriks.penugasan_role : [],
      },
      { status: 200 }
    );
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const apiKey = request.headers.get('x-api-key');
    if (apiKey !== process.env.MOBILE_API_KEY) {
      return NextResponse.json({ error: 'Unauthorized Mobile App' }, { status: 401 });
    }

    const body = await request.json();
    const { agendaDataId, dbBapPayload } = body;
    const rawMode = typeof body.submitMode === 'string' ? body.submitMode : 'final';
    const submitMode: MobileBapSubmitMode =
      rawMode === 'dokumentasi' || rawMode === 'dokumen_draft' ? rawMode : 'final';
    if (!agendaDataId || !dbBapPayload || typeof dbBapPayload !== 'object') {
      return NextResponse.json({ error: 'agendaDataId dan dbBapPayload wajib diisi' }, { status: 400 });
    }
    const supabase = getSupabaseAdmin();

    // 1. Check existing bap_pengawasans so we preserve pra_pengawasan snapshot & merge cleanly
    const { data: existingBap, error: checkError } = await supabase
      .from('bap_pengawasans')
      .select('id, data_matriks_c, saran_masukan, ttd_tim')
      .eq('pengawasan_id', agendaDataId)
      .maybeSingle();

    if (checkError) throw checkError;

    const existingMatriks = safeParseJson(existingBap?.data_matriks_c);
    const mergedMatriks = mergeValidasiIntoMatriks(
      existingMatriks,
      safeParseJson(dbBapPayload.data_matriks_c) || dbBapPayload.data_matriks_c,
      submitMode
    );

    const statusKetaatan =
      submitMode === 'final'
        ? body.status_ketaatan || mergedMatriks?.validasi_dlh?.status_ketaatan || null
        : null;

    const agendaUpdates: Record<string, any> = {};
    if (typeof statusKetaatan === 'string' && statusKetaatan.trim() !== '') {
      agendaUpdates.status_ketaatan = statusKetaatan.trim();
    }
    const formDataLat = mergedMatriks?.formData?.latitude;
    const formDataLng = mergedMatriks?.formData?.longitude;
    if (typeof formDataLat === 'number' && typeof formDataLng === 'number') {
      agendaUpdates.latitude = formDataLat;
      agendaUpdates.longitude = formDataLng;
    }

    // 2. Update pengawasan_lapangans only when valid columns are provided
    if (Object.keys(agendaUpdates).length > 0) {
      const { error: dbError } = await supabase
        .from('pengawasan_lapangans')
        .update(agendaUpdates)
        .eq('id', agendaDataId);

      if (dbError) throw dbError;
    }

    const finalBapPayload =
      submitMode === 'final'
        ? {
            ...dbBapPayload,
            data_matriks_c: mergedMatriks,
          }
        : {
            pengawasan_id: agendaDataId,
            data_matriks_c: mergedMatriks,
            ...(existingBap ? {} : { saran_masukan: dbBapPayload.saran_masukan || '' }),
          };

    if (existingBap) {
      const { error: updateBapError } = await supabase
        .from('bap_pengawasans')
        .update(finalBapPayload)
        .eq('id', existingBap.id);
      if (updateBapError) throw updateBapError;
    } else {
      const { error: insertBapError } = await supabase
        .from('bap_pengawasans')
        .insert(finalBapPayload);
      if (insertBapError) throw insertBapError;
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
