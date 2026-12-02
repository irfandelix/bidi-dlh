import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { safeParseJson } from '@/lib/pra-pengawasan';

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: 'ID Agenda tidak ditemukan' }, { status: 400 });
    }

    const body = await request.json();

    const supabase = await createClient();
    
    // 1. Cek apakah bap_pengawasans sudah ada agar pra_pengawasan & validasi_dlh tidak hilang
    const { data: existingBap } = await supabase
      .from('bap_pengawasans')
      .select('id, data_matriks_c')
      .eq('pengawasan_id', id)
      .maybeSingle();

    const prevMatriks = safeParseJson((existingBap as any)?.data_matriks_c) || {};
    const incomingBap = body.bap && typeof body.bap === 'object' ? { ...body.bap } : {};
    if (prevMatriks.pra_pengawasan && !incomingBap.pra_pengawasan) {
      incomingBap.pra_pengawasan = prevMatriks.pra_pengawasan;
    }
    if (prevMatriks.validasi_dlh && !incomingBap.validasi_dlh) {
      incomingBap.validasi_dlh = prevMatriks.validasi_dlh;
    }

    const hasSignature = Array.isArray(incomingBap.ttd_tim) && incomingBap.ttd_tim.some(Boolean);
    const pengawasanUpdate: Record<string, any> = {
      status_ketaatan: body.status_ketaatan,
    };
    if (hasSignature) {
      pengawasanUpdate.status_tahapan = 'Tindak Lanjut';
    }

    // 2. Update status ketaatan di pengawasan_lapangans
    const { error: errorPengawasan } = await supabase
      .from('pengawasan_lapangans')
      // @ts-ignore
      .update(pengawasanUpdate as any)
      .eq('id', id);

    if (errorPengawasan) throw errorPengawasan;

    const bapPayload = {
      pengawasan_id: id,
      data_matriks_c: incomingBap, // Simpan semua JSON payload kesini sebagai fallback
      total_skor: body.total_skor,
      rincian_skoring: incomingBap.rincian_skoring,
      saran_masukan: typeof incomingBap.saran === 'string' ? incomingBap.saran : JSON.stringify(incomingBap.saran),
      ttd_tim: typeof incomingBap.ttd_tim === 'string' ? incomingBap.ttd_tim : JSON.stringify(incomingBap.ttd_tim),
      paraf_tim: typeof incomingBap.paraf_tim === 'string' ? incomingBap.paraf_tim : JSON.stringify(incomingBap.paraf_tim),
      ttd_pemrakarsa: incomingBap.ttd_pemrakarsa,
      paraf_pemrakarsa: incomingBap.paraf_pemrakarsa,
    };

    let errorBap;
    if (existingBap) {
      // @ts-ignore
      const res = await supabase.from('bap_pengawasans').update(bapPayload as any).eq('id', existingBap.id);
      errorBap = res.error;
    } else {
      // @ts-ignore
      const res = await supabase.from('bap_pengawasans').insert(bapPayload as any);
      errorBap = res.error;
    }

    if (errorBap) throw errorBap;

    return NextResponse.json({ success: true });

  } catch (error: any) {
    console.error('BAP API Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
