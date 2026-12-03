export interface DriveOAuthCreds {
  clientId?: string;
  clientSecret?: string;
  refreshToken?: string;
  errorPrefix?: string;
}

const cleanEnv = (v?: string) => v?.replace(/['"]/g, '').trim() || '';

export function extractDriveFileId(urlOrId?: string | null): string | null {
  const raw = cleanEnv(urlOrId || '');
  if (!raw) return null;
  const pathMatch = raw.match(/\/(?:file\/d|d)\/([a-zA-Z0-9_-]+)/);
  if (pathMatch?.[1]) return pathMatch[1];
  const queryMatch = raw.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (queryMatch?.[1]) return queryMatch[1];
  if (/^[a-zA-Z0-9_-]{15,}$/.test(raw) && !raw.includes('://')) return raw;
  return null;
}

export async function getDriveAccessToken(
  creds: DriveOAuthCreds,
  fetchFn: typeof fetch = fetch
): Promise<string> {
  const clientId = cleanEnv(creds.clientId);
  const clientSecret = cleanEnv(creds.clientSecret);
  const refreshToken = cleanEnv(creds.refreshToken);

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error(
      creds.errorPrefix ||
        'Google Drive credentials are not fully configured in environment variables.'
    );
  }

  const res = await fetchFn('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    error?: string;
    error_description?: string;
  };
  if (!res.ok || !data.access_token) {
    throw new Error(
      `Google OAuth token failed (${res.status}): ${data.error_description || data.error || 'Unknown error'}`
    );
  }

  return data.access_token;
}

async function fetchDriveJson<T>(
  url: string,
  accessToken: string,
  init: RequestInit = {},
  fetchFn: typeof fetch = fetch
): Promise<T> {
  const res = await fetchFn(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init.headers || {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as T & {
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(
      `Google Drive API error (${res.status}): ${data?.error?.message || res.statusText}`
    );
  }
  return data;
}

export async function driveGetOrCreateFolder(
  creds: DriveOAuthCreds,
  folderName: string,
  parentFolderId?: string,
  fetchFn: typeof fetch = fetch
): Promise<string> {
  const targetParent = cleanEnv(parentFolderId);
  if (!targetParent) {
    throw new Error('Google Drive parent folder ID is not configured.');
  }

  const accessToken = await getDriveAccessToken(creds, fetchFn);
  const safeFolderName = folderName.replace(/'/g, "\\'");
  const q = `mimeType='application/vnd.google-apps.folder' and name='${safeFolderName}' and '${targetParent}' in parents and trashed=false`;
  const searchParams = new URLSearchParams({
    q,
    fields: 'files(id, name)',
    spaces: 'drive',
  });

  const listData = await fetchDriveJson<{ files?: Array<{ id?: string }> }>(
    `https://www.googleapis.com/drive/v3/files?${searchParams.toString()}`,
    accessToken,
    {},
    fetchFn
  );

  if (listData.files && listData.files.length > 0 && listData.files[0].id) {
    return listData.files[0].id;
  }

  const created = await fetchDriveJson<{ id?: string }>(
    'https://www.googleapis.com/drive/v3/files?fields=id',
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: folderName,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [targetParent],
      }),
    },
    fetchFn
  );

  if (!created.id) {
    throw new Error('Google Drive folder creation did not return an ID.');
  }
  return created.id;
}

export async function driveUploadBuffer(
  creds: DriveOAuthCreds,
  params: {
    fileBuffer: Buffer;
    fileName: string;
    folderId: string;
    mimeType: string;
    replaceFileId?: string;
  },
  fetchFn: typeof fetch = fetch
): Promise<string> {
  const accessToken = await getDriveAccessToken(creds, fetchFn);

  let targetFileId = cleanEnv(params.replaceFileId) || undefined;
  if (!targetFileId) {
    const safeFileName = params.fileName.replace(/'/g, "\\'");
    const searchParams = new URLSearchParams({
      q: `name='${safeFileName}' and '${params.folderId}' in parents and trashed=false`,
      fields: 'files(id)',
      spaces: 'drive',
    });

    const existing = await fetchDriveJson<{ files?: Array<{ id?: string }> }>(
      `https://www.googleapis.com/drive/v3/files?${searchParams.toString()}`,
      accessToken,
      {},
      fetchFn
    );
    targetFileId = existing.files?.[0]?.id;
  }

  const sendUpload = async (existingId?: string) => {
    const form = new FormData();
    const metadata = existingId
      ? { name: params.fileName }
      : { name: params.fileName, parents: [params.folderId] };

    form.append(
      'metadata',
      new Blob([JSON.stringify(metadata)], { type: 'application/json' })
    );
    form.append(
      'file',
      new Blob([new Uint8Array(params.fileBuffer)], { type: params.mimeType }),
      params.fileName
    );

    const uploadUrl = existingId
      ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingId)}?uploadType=multipart&fields=id,webViewLink`
      : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink';

    return fetchDriveJson<{ id?: string; webViewLink?: string }>(
      uploadUrl,
      accessToken,
      {
        method: existingId ? 'PATCH' : 'POST',
        body: form,
      },
      fetchFn
    );
  };

  let uploaded: { id?: string; webViewLink?: string };
  try {
    uploaded = await sendUpload(targetFileId);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    // If replaced file ID no longer exists in Drive, fall back to creating a fresh file
    if (targetFileId && msg.includes('(404)')) {
      uploaded = await sendUpload(undefined);
    } else {
      throw err;
    }
  }

  if (!uploaded.id) {
    throw new Error('Google Drive upload did not return a file ID.');
  }

  await fetchDriveJson<Record<string, unknown>>(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(uploaded.id)}/permissions`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'reader', type: 'anyone' }),
    },
    fetchFn
  );

  if (uploaded.webViewLink) {
    return uploaded.webViewLink;
  }

  const fileData = await fetchDriveJson<{ webViewLink?: string }>(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(uploaded.id)}?fields=webViewLink`,
    accessToken,
    {},
    fetchFn
  );

  if (!fileData.webViewLink) {
    throw new Error('Google Drive file does not have a webViewLink.');
  }
  return fileData.webViewLink;
}

export async function driveGetFileBuffer(
  creds: DriveOAuthCreds,
  fileId: string,
  fetchFn: typeof fetch = fetch
): Promise<Buffer> {
  if (fileId.startsWith('http://') || fileId.startsWith('https://')) {
    const res = await fetchFn(fileId);
    if (!res.ok) {
      throw new Error(`Gagal mengunduh file dari URL (${res.status}): ${res.statusText}`);
    }
    return Buffer.from(await res.arrayBuffer());
  }

  const accessToken = await getDriveAccessToken(creds, fetchFn);
  const res = await fetchFn(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    throw new Error(`Gagal mengunduh file dari Drive (${res.status}): ${res.statusText}`);
  }
  return Buffer.from(await res.arrayBuffer());
}
