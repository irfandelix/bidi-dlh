import { NextResponse } from 'next/server';
import { getOrCreateFolder, uploadFileToDrive } from '@/lib/gdrive_pengawasan';
import { isApiAuthorized, unauthorizedResponse } from '@/lib/api-auth';

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const ALLOWED_MIME_PREFIXES = ['image/', 'application/pdf'];

export async function POST(request: Request) {
  try {
    if (!(await isApiAuthorized(request))) return unauthorizedResponse();
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const folderName = formData.get('folderName') as string;

    if (!file) {
      return NextResponse.json({ error: 'Tidak ada file yang diunggah' }, { status: 400 });
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: 'Ukuran file melebihi batas 15 MB' }, { status: 400 });
    }
    if (file.type && !ALLOWED_MIME_PREFIXES.some((p) => file.type.startsWith(p))) {
      return NextResponse.json({ error: 'Format file tidak diizinkan' }, { status: 400 });
    }
    if (!folderName) {
      return NextResponse.json({ error: 'Nama folder spesifik aduan tidak diberikan' }, { status: 400 });
    }

    const PENGADUAN_ROOT_ID = process.env.GOOGLE_DRIVE_FOLDER_ID_PENGADUAN || 'Pengaduan';

    // 1. Dapatkan atau buat folder spesifik aduan di dalam Folder Pengaduan Utama
    // sanitize folder name to avoid invalid characters
    const safeFolderName = folderName.replace(/[^a-zA-Z0-9 -]/g, '').substring(0, 50);
    const spesifikAduanFolderId = await getOrCreateFolder(`Aduan - ${safeFolderName}`, PENGADUAN_ROOT_ID);

    // 2. Siapkan file buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // 3. Upload file ke GDrive
    const fileExt = file.name.split('.').pop();
    const fileName = `${Math.random().toString(36).substring(2, 10)}_${file.name}`;
    const mimeType = file.type || 'application/octet-stream';
    
    const driveFileId = await uploadFileToDrive(buffer, fileName, spesifikAduanFolderId, mimeType);
    
    // 4. Return link GDrive
    const publicUrl = driveFileId;

    return NextResponse.json({ url: publicUrl, id: driveFileId }, { status: 200 });
  } catch (error: any) {
    console.error('Pengaduan Upload API error:', error);
    return NextResponse.json({ error: error.message || 'Terjadi kesalahan server saat upload' }, { status: 500 });
  }
}
