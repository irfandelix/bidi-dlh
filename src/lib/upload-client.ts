const DIRECT_UPLOAD_THRESHOLD_BYTES = 4 * 1024 * 1024;

export interface UploadResult {
  url: string;
  id?: string;
}

async function readUploadError(res: Response, fallback: string): Promise<string> {
  if (res.status === 413) {
    return `${fallback} Ukuran file melebihi batas server (~4,5 MB).`;
  }
  const errBody = await res.json().catch(() => null);
  if (errBody?.error) {
    return `${fallback} (${errBody.error})`;
  }
  return `${fallback} (HTTP ${res.status})`;
}

/**
 * Uploads a perizinan document. Files up to 4 MB go through /api/perizinan/upload
 * (Google Drive primary with Supabase fallback). Larger files bypass Vercel's ~4.5 MB
 * body limit using a Supabase Storage signed upload URL.
 */
export async function uploadPerizinanFile(
  file: File,
  folderName: string,
  extra?: { fixedFileName?: string; replaceUrl?: string; errorLabel?: string }
): Promise<UploadResult> {
  const errorLabel = extra?.errorLabel || 'Gagal mengunggah file.';

  if (file.size <= DIRECT_UPLOAD_THRESHOLD_BYTES) {
    const uploadData = new FormData();
    uploadData.append('file', file);
    uploadData.append('folderName', folderName);
    if (extra?.fixedFileName) uploadData.append('fixedFileName', extra.fixedFileName);
    if (extra?.replaceUrl) uploadData.append('replaceUrl', extra.replaceUrl);

    const res = await fetch('/api/perizinan/upload', {
      method: 'POST',
      body: uploadData,
    });
    if (!res.ok) {
      throw new Error(await readUploadError(res, errorLabel));
    }
    const result = await res.json();
    return { url: result.url || result.id, id: result.id };
  }

  const signRes = await fetch('/api/perizinan/upload/signed-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileName: file.name,
      folderName,
      fixedFileName: extra?.fixedFileName,
      contentType: file.type || 'application/octet-stream',
    }),
  });
  if (!signRes.ok) {
    throw new Error(await readUploadError(signRes, errorLabel));
  }

  const { signedUrl, publicUrl } = await signRes.json();
  if (!signedUrl || !publicUrl) {
    throw new Error(`${errorLabel} (Tautan upload tidak lengkap.)`);
  }

  const putRes = await fetch(signedUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
      'x-upsert': 'true',
    },
    body: file,
  });
  if (!putRes.ok) {
    throw new Error(await readUploadError(putRes, errorLabel));
  }

  return { url: publicUrl, id: publicUrl };
}
