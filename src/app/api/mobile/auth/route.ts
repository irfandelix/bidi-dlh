import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { extractPraPengawasanMeta } from '@/lib/pra-pengawasan';

// Create a Supabase client with the Service Role Key to bypass RLS
const getSupabaseAdmin = () => {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
};

export async function POST(request: Request) {
  try {
    const apiKey = request.headers.get('x-api-key');
    if (apiKey !== process.env.MOBILE_API_KEY) {
      return NextResponse.json({ error: 'Unauthorized Mobile App' }, { status: 401 });
    }

    const { token } = await request.json();
    if (!token) {
      return NextResponse.json({ error: 'Token is required' }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const formattedToken = token.trim().toUpperCase();

    // 1. Check pengawasan_lapangans (mendukung 1 token untuk multi lokasi)
    const { data: pengawasanRows, error: wasErr } = await supabase
      .from('pengawasan_lapangans')
      .select('*, bap_pengawasans(id, data_matriks_c, ttd_tim)')
      .eq('token', formattedToken);

    if (wasErr) {
      return NextResponse.json({ error: wasErr.message }, { status: 500 });
    }

    let data: any = null;
    let items: any[] = [];
    let tipe = 'pengawasan';

    if (pengawasanRows && pengawasanRows.length > 0) {
      items = pengawasanRows.map((row: any) => {
        const meta = extractPraPengawasanMeta(row);
        const { bap_pengawasans: _rawBap, ...rest } = row;
        return {
          ...rest,
          pra_pengawasan_status: meta.pra_pengawasan_status,
          pra_pengawasan_submitted_at: meta.pra_pengawasan?.submitted_at || null,
          pra_pengawasan_pengisi: meta.pra_pengawasan?.pengisi_nama || null,
          penugasan_role: Array.isArray(meta.matriks?.penugasan_role) ? meta.matriks.penugasan_role : [],
        };
      });
      data = items[0];
    }

    // 2. Check pengaduans if not found
    if (!data) {
      const { data: aduanData, error: aduanError } = await supabase
        .from('pengaduans')
        .select('*')
        .eq('token', formattedToken)
        .maybeSingle();
      
      if (aduanError) {
        return NextResponse.json({ error: aduanError.message }, { status: 500 });
      }
      if (aduanData) {
        data = aduanData;
        items = [aduanData];
        tipe = 'pengaduan';
      }
    }

    if (!data) {
      return NextResponse.json({ error: 'Token tidak valid atau tidak ditemukan' }, { status: 404 });
    }

    data._bidi_type = tipe;
    
    return NextResponse.json({ data, items, type: tipe }, { status: 200 });

  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
