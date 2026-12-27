import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { isMobileApiKeyValid } from '@/lib/api-auth';
import { hashPassword, isPasswordHashed, verifyPassword } from '@/lib/password';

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
    if (!isMobileApiKeyValid(request)) {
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
      ? verifyPassword(rawPassword, userRecord.password)
      : verifyPassword(rawPassword, dummyPassword) && false;

    if (!userRecord || !isPasswordValid) {
      const elapsed = Date.now() - startTime;
      if (elapsed < 400) {
        await new Promise((r) => setTimeout(r, 400 - elapsed));
      }
      return NextResponse.json({ error: 'Nama pengguna atau kata sandi tidak sesuai.' }, { status: 401 });
    }

    if (!isPasswordHashed(userRecord.password)) {
      await supabase
        .from('users')
        .update({ password: hashPassword(rawPassword) })
        .eq('id', userRecord.id);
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
