import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { driveGetOrCreateFolder, driveUploadBuffer, extractDriveFileId, type DriveOAuthCreds } from './gdrive-rest';

const getCreds = (): DriveOAuthCreds => ({
  clientId: process.env.GOOGLE_DRIVE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_DRIVE_CLIENT_SECRET,
  refreshToken: process.env.GOOGLE_DRIVE_REFRESH_TOKEN,
  errorPrefix: 'Google Drive credentials are not fully configured in environment variables.',
});

/**
 * Fallback upload to Supabase Storage if Google Drive is unavailable or fails.
 */
async function uploadToSupabaseFallback(
  fileBuffer: Buffer,
  fileName: string,
  mimeType: string,
  folderName?: string,
  deterministicPath: boolean = false
): Promise<string> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/['"]/g, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)?.replace(/['"]/g, '');

  if (!url || !key) {
    throw new Error('Supabase Storage credentials are not configured.');
  }

  const supabase = createSupabaseClient(url, key);
  const cleanFolder = (folderName || 'arsip_perizinan').replace(/[/\\?%*:|"<>]/g, '_').trim();
  const cleanName = fileName.replace(/[/\\?%*:|"<>]/g, '_').trim();
  const storagePath = deterministicPath
    ? `${cleanFolder}/${cleanName}`
    : `${cleanFolder}/${Date.now()}_${cleanName}`;
  const bucket = 'arsip_dokumen';

  const { error } = await supabase.storage.from(bucket).upload(storagePath, fileBuffer, {
    contentType: mimeType,
    upsert: true,
  });

  if (error) {
    console.warn('Upload with folder path failed in Supabase, trying root path:', error.message);
    const fallbackPath = `${Date.now()}_${cleanName}`;
    const retry = await supabase.storage.from(bucket).upload(fallbackPath, fileBuffer, {
      contentType: mimeType,
      upsert: true,
    });
    if (retry.error) {
      throw new Error(`Upload gagal di Google Drive dan Supabase: ${retry.error.message}`);
    }
    const { data: pubData } = supabase.storage.from(bucket).getPublicUrl(fallbackPath);
    return pubData.publicUrl;
  }

  const { data: pubData } = supabase.storage.from(bucket).getPublicUrl(storagePath);
  return pubData.publicUrl;
}

/**
 * Gets a folder by name inside a specific parent folder.
 * If it doesn't exist, creates it.
 */
export async function getOrCreateFolder(folderName: string, parentFolderId?: string): Promise<string> {
  const targetParent = parentFolderId || process.env.GOOGLE_DRIVE_FOLDER_ID?.replace(/['"]/g, '');

  try {
    return await driveGetOrCreateFolder(getCreds(), folderName, targetParent);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.warn('Google Drive getOrCreateFolder failed, using fallback folder identifier:', msg);
    return folderName.replace(/[/\\?%*:|"<>]/g, '_').trim() || 'default_folder';
  }
}

/**
 * Uploads a file (Buffer) to a specific Google Drive folder.
 * Overwrites the file if it already exists in that folder.
 * Automatically falls back to Supabase Storage if Google Drive encounters OAuth/permission/network errors.
 */
export async function uploadFileToDrive(
  fileBuffer: Buffer,
  fileName: string,
  folderName: string,
  mimeType: string = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  options?: { replaceUrlOrId?: string; deterministicPath?: boolean }
): Promise<string> {
  try {
    const folderId = await getOrCreateFolder(folderName);
    const replaceFileId = extractDriveFileId(options?.replaceUrlOrId) || undefined;
    return await driveUploadBuffer(getCreds(), {
      fileBuffer,
      fileName,
      folderId,
      mimeType,
      replaceFileId,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.warn('Google Drive upload failed, falling back to Supabase Storage:', msg);
    return await uploadToSupabaseFallback(
      fileBuffer,
      fileName,
      mimeType,
      folderName,
      Boolean(options?.deterministicPath)
    );
  }
}
