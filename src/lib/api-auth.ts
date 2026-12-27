import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { verifySignedSession } from '@/lib/session';
import { secureCompare } from '@/lib/password';

export function isMobileApiKeyValid(request: Request): boolean {
  const apiKey = request.headers.get('x-api-key');
  const expected = process.env.MOBILE_API_KEY;
  if (!apiKey || !expected) return false;
  return secureCompare(apiKey, expected);
}

export async function isApiAuthorized(request: Request): Promise<boolean> {
  if (isMobileApiKeyValid(request)) {
    return true;
  }
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get('bidi_session')?.value;
  const subject = await verifySignedSession(sessionToken);
  return Boolean(subject);
}

export function unauthorizedResponse() {
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
}
