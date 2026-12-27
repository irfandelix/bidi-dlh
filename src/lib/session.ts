const SESSION_VERSION = 'v1';

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('SESSION_SECRET or SUPABASE_SERVICE_ROLE_KEY must be set in production.');
    }
    return 'bidi-dlh-local-dev-secret';
  }
  return secret;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(input: string): Uint8Array | null {
  try {
    const base64 = input.replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4;
    const padded = pad ? base64 + '='.repeat(4 - pad) : base64;
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function signData(data: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return toBase64Url(new Uint8Array(sig));
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/** Creates an HMAC-SHA256 signed session token (`v1.<payload>.<signature>`). */
export async function createSignedSession(subject: string, secretOverride?: string): Promise<string> {
  const secret = secretOverride ?? getSessionSecret();
  const payload = toBase64Url(new TextEncoder().encode(subject));
  const body = `${SESSION_VERSION}.${payload}`;
  const sig = await signData(body, secret);
  return `${body}.${sig}`;
}

/** Verifies an HMAC-SHA256 signed session token and returns the username/subject, or null if invalid. */
export async function verifySignedSession(token: string | undefined | null, secretOverride?: string): Promise<string | null> {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== SESSION_VERSION) return null;
  const [, payload, providedSig] = parts;
  if (!payload || !providedSig) return null;

  let secret: string;
  try {
    secret = secretOverride ?? getSessionSecret();
  } catch {
    return null;
  }

  const expectedSig = await signData(`${parts[0]}.${payload}`, secret);
  if (!constantTimeEqual(providedSig, expectedSig)) return null;

  const decoded = fromBase64Url(payload);
  if (!decoded) return null;
  const subject = new TextDecoder().decode(decoded);
  return subject.length > 0 ? subject : null;
}
