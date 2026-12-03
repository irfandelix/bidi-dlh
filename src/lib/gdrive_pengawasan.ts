import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import {
  driveGetFileBuffer,
  driveGetOrCreateFolder,
  driveUploadBuffer,
  type DriveOAuthCreds,
} from './gdrive-rest';

const getCreds = (): DriveOAuthCreds => ({
  clientId: process.env.GOOGLE_DRIVE_CLIENT_ID_PENGAWASAN || process.env.GOOGLE_DRIVE_CLIENT_ID,
  clientSecret:
    process.env.GOOGLE_DRIVE_CLIENT_SECRET_PENGAWASAN || process.env.GOOGLE_DRIVE_CLIENT_SECRET,
  refreshToken:
    process.env.GOOGLE_DRIVE_REFRESH_TOKEN_PENGAWASAN || process.env.GOOGLE_DRIVE_REFRESH_TOKEN,
  errorPrefix:
    'Google Drive credentials for Pengawasan are not fully configured in environment variables.',
});

const ROOT_FOLDER_ID = process.env.GOOGLE_DRIVE_FOLDER_ID_PENGAWASAN?.replace(/['"]/g, '');

/**
 * Fallback upload to Supabase Storage if Google Drive is unavailable or fails.
 */
async function uploadToSupabaseFallback(
  fileBuffer: Buffer,
  fileName: string,
  mimeType: string,
  folderName?: string
): Promise<string> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/['"]/g, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)?.replace(/['"]/g, '');

  if (!url || !key) {
    throw new Error('Supabase Storage credentials are not configured.');
  }

  const supabase = createSupabaseClient(url, key);
  const cleanFolder = (folderName || 'pengawasan').replace(/[/\\?%*:|"<>]/g, '_').trim();
  const cleanName = fileName.replace(/[/\\?%*:|"<>]/g, '_').trim();
  const storagePath = `${cleanFolder}/${Date.now()}_${cleanName}`;
  const bucket = mimeType.startsWith('image/') ? 'dokumentasi' : 'arsip_bap';

  const { error } = await supabase.storage.from(bucket).upload(storagePath, fileBuffer, {
    contentType: mimeType,
    upsert: true,
  });

  if (error) {
    console.warn(`Upload to ${bucket} failed in Supabase, trying fallback bucket 'arsip_dokumen':`, error.message);
    const retry = await supabase.storage.from('arsip_dokumen').upload(storagePath, fileBuffer, {
      contentType: mimeType,
      upsert: true,
    });
    if (retry.error) {
      throw new Error(`Upload gagal di Google Drive dan Supabase: ${retry.error.message}`);
    }
    const { data: pubData } = supabase.storage.from('arsip_dokumen').getPublicUrl(storagePath);
    return pubData.publicUrl;
  }

  const { data: pubData } = supabase.storage.from(bucket).getPublicUrl(storagePath);
  return pubData.publicUrl;
}

export async function getOrCreateFolder(folderName: string, parentFolderId: string = ROOT_FOLDER_ID!): Promise<string> {
  try {
    return await driveGetOrCreateFolder(getCreds(), folderName, parentFolderId);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.warn('Google Drive getOrCreateFolder failed for pengawasan, using fallback identifier:', msg);
    return folderName.replace(/[/\\?%*:|"<>]/g, '_').trim() || 'default_folder';
  }
}

export async function uploadFileToDrive(
  fileBuffer: Buffer,
  fileName: string,
  folderId: string,
  mimeType: string = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
): Promise<string> {
  try {
    return await driveUploadBuffer(getCreds(), {
      fileBuffer,
      fileName,
      folderId,
      mimeType,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.warn('Google Drive upload failed for pengawasan, falling back to Supabase Storage:', msg);
    return await uploadToSupabaseFallback(fileBuffer, fileName, mimeType, folderId);
  }
}

export async function getFileBufferFromDrive(fileId: string): Promise<Buffer> {
  try {
    return await driveGetFileBuffer(getCreds(), fileId);
  } catch (error) {
    console.error('Error getting file buffer from Drive:', fileId, error);
    throw error;
  }
}
