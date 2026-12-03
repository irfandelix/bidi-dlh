import test from 'node:test';
import assert from 'node:assert/strict';
import {
  driveGetFileBuffer,
  driveGetOrCreateFolder,
  driveUploadBuffer,
  extractDriveFileId,
  getDriveAccessToken,
} from '../gdrive-rest.ts';

const CREDS = {
  clientId: '"client-123"',
  clientSecret: "'secret-456'",
  refreshToken: 'refresh-789',
};

test('getDriveAccessToken strips quotes and exchanges refresh token', async () => {
  let calledUrl = '';
  let calledBody = '';
  const mockFetch = async (url, init) => {
    calledUrl = String(url);
    calledBody = String(init?.body || '');
    return new Response(JSON.stringify({ access_token: 'tok-abc' }), { status: 200 });
  };

  const token = await getDriveAccessToken(CREDS, mockFetch);
  assert.equal(token, 'tok-abc');
  assert.equal(calledUrl, 'https://oauth2.googleapis.com/token');
  assert.match(calledBody, /client_id=client-123/);
  assert.match(calledBody, /client_secret=secret-456/);
  assert.match(calledBody, /refresh_token=refresh-789/);
});

test('driveGetOrCreateFolder returns existing folder ID or creates one when missing', async () => {
  const createdRequests = [];
  const mockFetch = async (url, init = {}) => {
    const u = String(url);
    if (u.startsWith('https://oauth2.googleapis.com/token')) {
      return new Response(JSON.stringify({ access_token: 'tok-1' }), { status: 200 });
    }
    if (u.startsWith('https://www.googleapis.com/drive/v3/files?q=')) {
      if (u.includes('Existing')) {
        return new Response(JSON.stringify({ files: [{ id: 'fld-existing' }] }), { status: 200 });
      }
      return new Response(JSON.stringify({ files: [] }), { status: 200 });
    }
    if (u === 'https://www.googleapis.com/drive/v3/files?fields=id' && init.method === 'POST') {
      createdRequests.push(JSON.parse(String(init.body)));
      return new Response(JSON.stringify({ id: 'fld-created' }), { status: 200 });
    }
    throw new Error(`Unexpected URL: ${u}`);
  };

  const existingId = await driveGetOrCreateFolder(CREDS, 'Existing Folder', 'root-1', mockFetch);
  assert.equal(existingId, 'fld-existing');
  assert.equal(createdRequests.length, 0);

  const newId = await driveGetOrCreateFolder(CREDS, 'New Folder', 'root-1', mockFetch);
  assert.equal(newId, 'fld-created');
  assert.equal(createdRequests[0].name, 'New Folder');
  assert.deepEqual(createdRequests[0].parents, ['root-1']);
});

test('driveUploadBuffer uses POST for new file and PATCH for existing file, then sets public reader permission', async () => {
  const calls = [];
  const makeMockFetch = (existingFileId) => async (url, init = {}) => {
    const u = String(url);
    calls.push({ url: u, method: init.method || 'GET', body: init.body });
    if (u.startsWith('https://oauth2.googleapis.com/token')) {
      return new Response(JSON.stringify({ access_token: 'tok-2' }), { status: 200 });
    }
    if (u.startsWith('https://www.googleapis.com/drive/v3/files?q=')) {
      return new Response(
        JSON.stringify({ files: existingFileId ? [{ id: existingFileId }] : [] }),
        { status: 200 }
      );
    }
    if (u.startsWith('https://www.googleapis.com/upload/drive/v3/files')) {
      return new Response(
        JSON.stringify({
          id: existingFileId || 'file-new-1',
          webViewLink: `https://drive.google.com/file/d/${existingFileId || 'file-new-1'}/view`,
        }),
        { status: 200 }
      );
    }
    if (u.endsWith('/permissions')) {
      return new Response(JSON.stringify({ id: 'anyoneWithLink' }), { status: 200 });
    }
    throw new Error(`Unexpected URL: ${u}`);
  };

  const linkNew = await driveUploadBuffer(
    CREDS,
    { fileBuffer: Buffer.from('hello'), fileName: 'bukti.pdf', folderId: 'fld-1', mimeType: 'application/pdf' },
    makeMockFetch(null)
  );
  assert.equal(linkNew, 'https://drive.google.com/file/d/file-new-1/view');
  assert.equal(calls.find((c) => c.url.includes('/upload/drive/v3/files'))?.method, 'POST');
  assert.ok(calls.some((c) => c.url.includes('/file-new-1/permissions') && c.method === 'POST'));

  calls.length = 0;
  const linkUpdated = await driveUploadBuffer(
    CREDS,
    { fileBuffer: Buffer.from('v2'), fileName: 'bukti.pdf', folderId: 'fld-1', mimeType: 'application/pdf' },
    makeMockFetch('file-old-9')
  );
  assert.equal(linkUpdated, 'https://drive.google.com/file/d/file-old-9/view');
  const patchCall = calls.find((c) => c.url.includes('/upload/drive/v3/files/file-old-9'));
  assert.equal(patchCall?.method, 'PATCH');
});

test('driveGetFileBuffer downloads HTTP URLs directly and Drive file IDs with Bearer auth', async () => {
  const authHeaders = [];
  const mockFetch = async (url, init = {}) => {
    const u = String(url);
    if (u.startsWith('https://oauth2.googleapis.com/token')) {
      return new Response(JSON.stringify({ access_token: 'tok-dl' }), { status: 200 });
    }
    if (u === 'https://example.supabase.co/storage/v1/object/public/test.pdf') {
      return new Response(new Uint8Array([65, 66, 67]), { status: 200 });
    }
    if (u === 'https://www.googleapis.com/drive/v3/files/drive-id-1?alt=media') {
      authHeaders.push(init.headers?.Authorization);
      return new Response(new Uint8Array([88, 89]), { status: 200 });
    }
    throw new Error(`Unexpected URL: ${u}`);
  };

  const supaBuf = await driveGetFileBuffer(
    CREDS,
    'https://example.supabase.co/storage/v1/object/public/test.pdf',
    mockFetch
  );
  assert.equal(supaBuf.toString('utf8'), 'ABC');

  const driveBuf = await driveGetFileBuffer(CREDS, 'drive-id-1', mockFetch);
  assert.equal(driveBuf.toString('utf8'), 'XY');
  assert.equal(authHeaders[0], 'Bearer tok-dl');
});

test('extractDriveFileId and driveUploadBuffer replaceFileId overwrite directly without creating duplicates', async () => {
  assert.equal(
    extractDriveFileId('https://drive.google.com/file/d/1AbCdEfGhIjK/view?usp=sharing'),
    '1AbCdEfGhIjK'
  );
  assert.equal(
    extractDriveFileId('https://drive.google.com/open?id=9ZyXwVuTsRqP'),
    '9ZyXwVuTsRqP'
  );
  assert.equal(extractDriveFileId('https://example.supabase.co/storage/v1/object/public/x.pdf'), null);

  const calls = [];
  const mockFetch = async (url, init = {}) => {
    const u = String(url);
    calls.push({ url: u, method: init.method || 'GET' });
    if (u.startsWith('https://oauth2.googleapis.com/token')) {
      return new Response(JSON.stringify({ access_token: 'tok-rep' }), { status: 200 });
    }
    if (u.includes('/upload/drive/v3/files/1AbCdEfGhIjK')) {
      return new Response(
        JSON.stringify({
          id: '1AbCdEfGhIjK',
          webViewLink: 'https://drive.google.com/file/d/1AbCdEfGhIjK/view',
        }),
        { status: 200 }
      );
    }
    if (u.endsWith('/permissions')) {
      return new Response(JSON.stringify({ id: 'anyoneWithLink' }), { status: 200 });
    }
    throw new Error(`Unexpected URL: ${u}`);
  };

  const link = await driveUploadBuffer(
    CREDS,
    {
      fileBuffer: Buffer.from('revisi-2'),
      fileName: 'Berkas_Hasil_Revisi.pdf',
      folderId: 'fld-1',
      mimeType: 'application/pdf',
      replaceFileId: '1AbCdEfGhIjK',
    },
    mockFetch
  );
  assert.equal(link, 'https://drive.google.com/file/d/1AbCdEfGhIjK/view');
  assert.equal(calls.some((c) => c.url.includes('drive/v3/files?q=')), false);
  assert.equal(calls.find((c) => c.url.includes('/upload/drive/v3/files/1AbCdEfGhIjK'))?.method, 'PATCH');
});
