import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isApiAuthorized, unauthorizedResponse } from '@/lib/api-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    if (!(await isApiAuthorized(request))) return unauthorizedResponse();
    const supabase: any = await createClient();
    
    const { data, error } = await supabase
      .from('arsip_keluar')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Supabase error:', error);
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ data }, { status: 200 });
  } catch (error: any) {
    console.error('API error:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan pada server' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!(await isApiAuthorized(request))) return unauthorizedResponse();
    const supabase: any = await createClient();
    const body = await request.json();
    
    const { kode_klasifikasi, nomor_surat_keluar, tanggal_surat, tujuan, perihal, file_url, jumlah, status_surat } = body;
    
    if (!nomor_surat_keluar || !tanggal_surat || !tujuan || !perihal) {
      return NextResponse.json({ error: 'Data wajib belum lengkap diisi' }, { status: 400 });
    }

    const payload = {
      kode_klasifikasi,
      nomor_surat_keluar,
      tanggal_surat,
      tujuan,
      perihal,
      file_url,
      jumlah: jumlah || 1,
      status_surat: status_surat || 'Biasa'
    };

    const { data, error } = await supabase
      .from('arsip_keluar')
      .insert([payload])
      .select();

    if (error) {
      console.error('Supabase insert error:', error);
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ data: data[0] }, { status: 201 });
  } catch (error: any) {
    console.error('API error:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan pada server' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    if (!(await isApiAuthorized(request))) return unauthorizedResponse();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'ID surat wajib disertakan' }, { status: 400 });
    }

    const supabase: any = await createClient();
    const { error } = await supabase
      .from('arsip_keluar')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Supabase delete error:', error);
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: any) {
    console.error('API error:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan pada server' }, { status: 500 });
  }
}
