import { NextResponse } from 'next/server';
import { isApiAuthorized, unauthorizedResponse } from '@/lib/api-auth';
import { uploadFileToDrive } from '@/lib/gdrive';

export async function POST(request: Request) {
  if (!(await isApiAuthorized(request))) return unauthorizedResponse();
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ error: 'Tidak ada file yang diunggah' }, { status: 400 });
    }

    // Siapkan file buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Upload file ke GDrive
    const fixedFileNameRaw = (formData.get('fixedFileName') as string | null)?.trim() || '';
    const replaceUrl = (formData.get('replaceUrl') as string | null)?.trim() || '';
    const sanitizedFixed = fixedFileNameRaw.replace(/[/\\?%*:|"<>]/g, '_').trim();
    const fileName = sanitizedFixed || `${Math.random().toString(36).substring(2, 10)}_${file.name}`;
    
    // Asumsikan mimeType sesuai dengan file
    const mimeType = file.type || 'application/octet-stream';

    // Ambil nama folder dari client, default ke 'Arsip Perizinan' jika tidak ada
    const folderName = formData.get('folderName') as string || 'Arsip Perizinan';
    
    const driveFileId = await uploadFileToDrive(buffer, fileName, folderName, mimeType, {
      replaceUrlOrId: replaceUrl || undefined,
      deterministicPath: Boolean(sanitizedFixed),
    });
    
    // Return link GDrive (view link)
    const publicUrl = driveFileId;

    return NextResponse.json({ url: publicUrl, id: driveFileId }, { status: 200 });
  } catch (error: any) {
    console.error('Perizinan Upload API error:', error);
    return NextResponse.json({ error: error.message || 'Terjadi kesalahan server saat upload' }, { status: 500 });
  }
}
