import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isApiAuthorized, unauthorizedResponse } from '@/lib/api-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    if (!(await isApiAuthorized(request))) return unauthorizedResponse();
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const aktifOnly = searchParams.get('aktif_only');

    let query = supabase.from('tim_pengaduan').select('*').order('urutan_hierarki', { ascending: true });
    
    // tim_pengaduan doesn't have 'aktif' column, so we ignore aktifOnly filter for now
    // if (aktifOnly === 'true') {
    //   query = query.eq('aktif', true);
    // }

    const { data, error } = await query;

    if (error) throw error;

    return NextResponse.json({ data });
  } catch (error: any) {
    console.error('Error fetching tim_pengaduan:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!(await isApiAuthorized(request))) return unauthorizedResponse();
    const supabase = await createClient();
    const body = await request.json();

    const { data, error } = await (supabase.from('tim_pengaduan') as any)
      .insert([
        {
          nama: body.nama,
          nip: body.nip || null,
          pangkat_golongan: body.pangkat_golongan || null,
          jabatan_dinas: body.jabatan_dinas || null,
          kategori: body.kategori || null,
          urutan_hierarki: body.urutan_hierarki || 99,
          updated_at: new Date().toISOString()
        }
      ])
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ data }, { status: 201 });
  } catch (error: any) {
    console.error('Error inserting tim_pengaduan:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
