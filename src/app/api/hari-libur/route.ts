import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isApiAuthorized, unauthorizedResponse } from '@/lib/api-auth';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: Request) {
  try {
    if (!(await isApiAuthorized(request))) return unauthorizedResponse();
    const { searchParams } = new URL(request.url);
    const year = searchParams.get('year') || String(new Date().getFullYear());

    const apis = [
      `https://api-hari-libur.vercel.app/api?year=${year}`,
      `https://tanggalmerah.upset.dev/api/holidays?year=${year}`,
      `https://dayoffapi.vercel.app/api?year=${year}`
    ];

    let holidays: string[] = [];

    for (const apiUrl of apis) {
      try {
        const response = await fetch(apiUrl, { 
          next: { revalidate: 86400 } // Cache for 24 hours
        });
        
        if (!response.ok) continue;

        const data = await response.json();
        
        if (apiUrl.includes('api-hari-libur')) {
          if (data && Array.isArray(data.data)) {
            holidays = data.data.map((d: any) => d.date);
            break;
          } else if (Array.isArray(data)) {
            holidays = data.map((d: any) => d.date);
            break;
          }
        } 
        else if (apiUrl.includes('tanggalmerah')) {
          if (Array.isArray(data)) {
            holidays = data.map((d: any) => d.holiday_date);
            break;
          }
        }
        else if (apiUrl.includes('dayoffapi')) {
          if (Array.isArray(data)) {
            holidays = data.filter((d: any) => d.is_national_holiday).map((d: any) => d.holiday_date);
            break;
          }
        }
      } catch {
        console.warn(`Failed to fetch from ${apiUrl}`);
      }
    }

    // Ambil libur manual dari Supabase
    let manual: string[] = [];
    try {
      const supabase = (await createClient()) as any;
      const { data: manualRows, error: manualError } = await supabase
        .from('hari_libur_manual')
        .select('tanggal')
        .gte('tanggal', `${year}-01-01`)
        .lte('tanggal', `${year}-12-31`)
        .order('tanggal', { ascending: true });

      if (!manualError && Array.isArray(manualRows)) {
        manual = manualRows.map((r: any) => r.tanggal);
      }
    } catch (dbErr) {
      console.warn('Gagal mengambil hari_libur_manual:', dbErr);
    }

    return NextResponse.json({ data: holidays, manual }, { status: 200 });
  } catch (error: any) {
    console.error('API Hari Libur Error:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!(await isApiAuthorized(request))) return unauthorizedResponse();
    const body = await request.json();
    const tanggal = typeof body?.tanggal === 'string' ? body.tanggal.trim() : '';
    const keterangan = typeof body?.keterangan === 'string' ? body.keterangan.trim() : null;

    if (!DATE_RE.test(tanggal)) {
      return NextResponse.json({ error: 'Format tanggal tidak valid (YYYY-MM-DD)' }, { status: 400 });
    }

    const supabase = (await createClient()) as any;
    const { data, error } = await supabase
      .from('hari_libur_manual')
      .upsert({ tanggal, keterangan }, { onConflict: 'tanggal' })
      .select('tanggal, keterangan')
      .single();

    if (error) throw error;

    return NextResponse.json({ data }, { status: 201 });
  } catch (error: any) {
    console.error('Error adding hari_libur_manual:', error);
    return NextResponse.json({ error: error.message || 'Gagal menyimpan hari libur manual' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    if (!(await isApiAuthorized(request))) return unauthorizedResponse();
    const { searchParams } = new URL(request.url);
    let tanggal = searchParams.get('tanggal')?.trim() || '';

    if (!tanggal) {
      const body = await request.json().catch(() => ({}));
      tanggal = typeof body?.tanggal === 'string' ? body.tanggal.trim() : '';
    }

    if (!DATE_RE.test(tanggal)) {
      return NextResponse.json({ error: 'Format tanggal tidak valid (YYYY-MM-DD)' }, { status: 400 });
    }

    const supabase = (await createClient()) as any;
    const { error } = await supabase
      .from('hari_libur_manual')
      .delete()
      .eq('tanggal', tanggal);

    if (error) throw error;

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: any) {
    console.error('Error deleting hari_libur_manual:', error);
    return NextResponse.json({ error: error.message || 'Gagal menghapus hari libur manual' }, { status: 500 });
  }
}
