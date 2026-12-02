import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import crypto from 'crypto';

function secureCompare(input: string, target: string): boolean {
  if (typeof input !== 'string' || typeof target !== 'string') return false;
  const hashInput = crypto.createHash('sha256').update(input, 'utf8').digest();
  const hashTarget = crypto.createHash('sha256').update(target, 'utf8').digest();
  return crypto.timingSafeEqual(hashInput, hashTarget);
}

function sanitizeIdentifier(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < 2 || trimmed.length > 60) return null;
  if (!/^[a-zA-Z0-9\s._@-]{2,60}$/.test(trimmed)) return null;
  return trimmed;
}

export async function POST(request: Request) {
  const startTime = Date.now();
  try {
    const apiKey = request.headers.get('x-api-key');
    if (apiKey !== process.env.MOBILE_API_KEY) {
      return NextResponse.json({ error: 'Unauthorized Mobile App' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const rawName = body?.name;
    const rawPassword = body?.password;

    if (typeof rawName !== 'string' || typeof rawPassword !== 'string' || !rawName.trim() || !rawPassword) {
      return NextResponse.json({ error: 'Nama pengguna dan kata sandi wajib diisi.' }, { status: 400 });
    }

    const cleanName = sanitizeIdentifier(rawName);
    if (!cleanName || rawPassword.length > 100) {
      return NextResponse.json({ error: 'Nama pengguna atau kata sandi tidak valid.' }, { status: 400 });
    }

    const supabase: any = createSupabaseAdmin(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    let userRecord: { id: number; name: string; username: string; password: string } | null = null;

    const { data: userByUsername, error: errUsername } = await supabase
      .from('users')
      .select('id, name, username, password')
      .eq('username', cleanName)
      .maybeSingle();

    if (errUsername) {
      return NextResponse.json({ error: 'Terjadi kendala koneksi sistem.' }, { status: 500 });
    }

    if (userByUsername) {
      userRecord = userByUsername;
    } else {
      const { data: userByName, error: errName } = await supabase
        .from('users')
        .select('id, name, username, password')
        .eq('name', cleanName)
        .maybeSingle();

      if (errName) {
        return NextResponse.json({ error: 'Terjadi kendala koneksi sistem.' }, { status: 500 });
      }
      if (userByName) {
        userRecord = userByName;
      }
    }

    const dummyPassword = 'DummyPassword123!@#';
    const isPasswordValid = userRecord
      ? secureCompare(rawPassword, userRecord.password)
      : secureCompare(rawPassword, dummyPassword) && false;

    if (!userRecord || !isPasswordValid) {
      const elapsed = Date.now() - startTime;
      if (elapsed < 400) {
        await new Promise((r) => setTimeout(r, 400 - elapsed));
      }
      return NextResponse.json({ error: 'Nama pengguna atau kata sandi tidak sesuai.' }, { status: 401 });
    }

    return NextResponse.json({
      user: {
        id: userRecord.id,
        name: userRecord.name,
        username: userRecord.username,
      },
    });
  } catch (error) {
    console.error('Mobile admin login error:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan sistem saat mencoba masuk.' }, { status: 500 });
  }
}
