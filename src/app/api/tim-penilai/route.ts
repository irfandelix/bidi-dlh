import { NextResponse } from 'next/server';
import { isApiAuthorized, unauthorizedResponse } from '@/lib/api-auth';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  if (!(await isApiAuthorized(request))) return unauthorizedResponse();
  try {
    const { searchParams } = new URL(request.url);
    const hierarki = searchParams.get('hierarki');

    const supabase = await createClient();
    
    let query = supabase.from('tim_penilais').select('*');
    if (hierarki) {
      query = query.eq('urutan_hierarki', hierarki);
    }
    
    const { data, error } = await query;

    if (error) {
      console.error('Supabase error:', error);
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ data }, { status: 200 });
  } catch (error: any) {
    console.error('API error:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan pada server' }, { status: 500 });
  }
}
