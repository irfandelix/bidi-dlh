import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export async function isApiAuthorized(request: Request): Promise<boolean> {
  const apiKey = request.headers.get('x-api-key');
  if (apiKey && process.env.MOBILE_API_KEY && apiKey === process.env.MOBILE_API_KEY) {
    return true;
  }
  const cookieStore = await cookies();
  return Boolean(cookieStore.get('bidi_session')?.value);
}

export function unauthorizedResponse() {
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
}
