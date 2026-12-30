import { NextResponse } from 'next/server';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { isApiAuthorized, unauthorizedResponse } from '@/lib/api-auth';

const BUCKET = 'arsip_dokumen';

function sanitizeSegment(value: string, fallback: string): string {
  const cleaned = value
    .replace(/\.\./g, '_')
    .replace(/[/\\?%*:|"<>]/g, '_')
    .trim();
  return cleaned || fallback;
}

export async function POST(request: Request) {
  if (!(await isApiAuthorized(request))) return unauthorizedResponse();

  try {
    const body = await request.json();
    const rawFileName = typeof body?.fileName === 'string' ? body.fileName.trim() : '';
    const rawFolderName = typeof body?.folderName === 'string' ? body.folderName.trim() : '';
    const rawFixedName = typeof body?.fixedFileName === 'string' ? body.fixedFileName.trim() : '';

    if (!rawFileName && !rawFixedName) {
      return NextResponse.json({ error: 'Nama file wajib diisi.' }, { status: 400 });
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/['"]/g, '');
    const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)?.replace(/['"]/g, '');

    if (!url || !key) {
      return NextResponse.json(
        { error: 'Konfigurasi Supabase Storage belum lengkap.' },
        { status: 500 }
      );
    }

    const cleanFolder = sanitizeSegment(rawFolderName, 'arsip_perizinan');
    const cleanName = sanitizeSegment(rawFixedName || rawFileName, 'dokumen.pdf');
    const storagePath = rawFixedName
      ? `${cleanFolder}/${cleanName}`
      : `${cleanFolder}/${Date.now()}_${cleanName}`;

    const supabase = createSupabaseClient(url, key);
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .createSignedUploadUrl(storagePath, { upsert: true });

    if (error || !data?.signedUrl) {
      console.error('Signed upload URL error:', error);
      return NextResponse.json(
        { error: error?.message || 'Gagal membuat tautan upload.' },
        { status: 500 }
      );
    }

    const { data: pubData } = supabase.storage.from(BUCKET).getPublicUrl(storagePath);

    return NextResponse.json({
      signedUrl: data.signedUrl,
      token: data.token,
      path: data.path,
      publicUrl: pubData.publicUrl,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Terjadi kesalahan server.';
    console.error('Signed upload URL route error:', error);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
