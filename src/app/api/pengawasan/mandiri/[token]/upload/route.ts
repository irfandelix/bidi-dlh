import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getOrCreateFolder, uploadFileToDrive } from '@/lib/gdrive_pengawasan';
import { extractPraPengawasanMeta } from '@/lib/pra-pengawasan';

export const dynamic = 'force-dynamic';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_PREFIXES = ['image/', 'application/pdf'];

function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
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

    const supabase = getSupabaseAdmin();
    const { data: rows, error } = await supabase
      .from('pengawasan_lapangans')
      .select('id, file_bap, bap_pengawasans(id, data_matriks_c, ttd_tim)')
      .eq('token', cleanToken);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!rows || rows.length === 0) {
      return NextResponse.json({ error: 'Token agenda tidak ditemukan.' }, { status: 404 });
    }

    const hasOpenLocation = rows.some((row: any) => !extractPraPengawasanMeta(row).is_final_bap);
    if (!hasOpenLocation) {
      return NextResponse.json(
        { error: 'Pengisian mandiri sudah ditutup karena telah ditindaklanjuti.' },
        { status: 409 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const itemKey = String(formData.get('itemKey') || 'bukti').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 30);

    if (!file || file.size <= 0) {
      return NextResponse.json({ error: 'Tidak ada file yang dipilih.' }, { status: 400 });
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: 'Ukuran file maksimal 10 MB.' }, { status: 400 });
    }
    if (file.type && !ALLOWED_MIME_PREFIXES.some((prefix) => file.type.startsWith(prefix))) {
      return NextResponse.json(
        { error: 'Hanya file gambar (JPG/PNG/WebP) atau dokumen PDF yang diizinkan.' },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const safeOrigName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
    const fileName = `${itemKey || 'bukti'}_${Date.now()}_${safeOrigName}`;
    const mimeType = file.type || 'application/octet-stream';

    const rootFolder = process.env.GOOGLE_DRIVE_FOLDER_ID_PENGAWASAN;
    const folderId = rootFolder
      ? await getOrCreateFolder(`Pra-Pengawasan-${cleanToken}`, rootFolder)
      : `Pra-Pengawasan-${cleanToken}`;

    const uploadedUrl = await uploadFileToDrive(buffer, fileName, folderId, mimeType);

    return NextResponse.json({
      url: uploadedUrl,
      name: file.name,
    });
  } catch (err: any) {
    console.error('POST /api/pengawasan/mandiri/[token]/upload error:', err);
    return NextResponse.json(
      { error: err?.message || 'Gagal mengunggah file bukti.' },
      { status: 500 }
    );
  }
}
