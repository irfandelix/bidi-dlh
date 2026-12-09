import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { cookies } from 'next/headers';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { extractPraPengawasanMeta } from '@/lib/pra-pengawasan';

export const dynamic = 'force-dynamic';

async function isAuthorized(request: Request): Promise<boolean> {
  const apiKey = request.headers.get('x-api-key');
  if (apiKey && process.env.MOBILE_API_KEY && apiKey === process.env.MOBILE_API_KEY) {
    return true;
  }
  const cookieStore = await cookies();
  return Boolean(cookieStore.get('bidi_session')?.value);
}

export async function GET(request: Request) {
  try {
    if (!(await isAuthorized(request))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type'); // 'agenda', 'arsip', 'dashboard'

    // Agenda Hari Ini (termasuk yang sudah diisi Pra-Pengawasan Mandiri tetapi belum difinalisasi BAP)
    if (type === 'agenda') {
      const { data: agendaData, error: agendaError } = await supabase
        .from('pengawasan_lapangans')
        .select('*, bap_pengawasans(id, data_matriks_c, ttd_tim)')
        .order('tanggal_kunjungan', { ascending: false })
        .limit(120);

      if (agendaError) throw agendaError;

      const agendas = (agendaData || [])
        .map((item: any) => {
          const meta = extractPraPengawasanMeta(item);
          const { bap_pengawasans: _rawBap, ...rest } = item;
          return {
            ...rest,
            pra_pengawasan_status: meta.pra_pengawasan_status,
            pra_pengawasan_submitted_at: meta.pra_pengawasan?.submitted_at || null,
            pra_pengawasan_pengisi: meta.pra_pengawasan?.pengisi_nama || null,
            penugasan_role: Array.isArray(meta.matriks?.penugasan_role) ? meta.matriks.penugasan_role : [],
            _isFinalBap: meta.is_final_bap,
          };
        })
        .filter((item: any) => !item._isFinalBap)
        .map(({ _isFinalBap, ...clean }: any) => clean);

      return NextResponse.json({ data: agendas }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
    }

    if (type === 'arsip') {
      const { data, error } = await supabase
        .from('pengawasan_lapangans')
        .select('*, bap_pengawasans!inner(*)')
        .order('tanggal_kunjungan', { ascending: false });
        
      if (error) throw error;
      return NextResponse.json({ data });
    }

    if (type === 'dashboard') {
      // 1. Riwayat Terbaru (Has BAP)
      const { data: riwayatTerbaru, error: errRiwayat } = await supabase
        .from('pengawasan_lapangans')
        .select('*, bap_pengawasans!inner(*)')
        .order('tanggal_kunjungan', { ascending: false })
        .limit(10);
        
      if (errRiwayat) throw errRiwayat;

      // 2. Agenda Hari Ini (Where tanggal_kunjungan == today)
      const todayStr = new Date().toISOString().split('T')[0];
      const { data: agendaHariIni, error: errAgenda } = await supabase
        .from('pengawasan_lapangans')
        .select('*')
        .eq('tanggal_kunjungan', todayStr)
        .order('tanggal_kunjungan', { ascending: false });

      if (errAgenda) throw errAgenda;

      return NextResponse.json({ 
        data: {
          riwayatTerbaru: riwayatTerbaru || [],
          agendaHariIni: agendaHariIni || []
        }
      });
    }

    // Default: return all with BAP relationship and Pra-Pengawasan summary
    const { data, error } = await supabase
      .from('pengawasan_lapangans')
      .select('*, bap_pengawasans(*)')
      .order('tanggal_kunjungan', { ascending: false });
    if (error) throw error;

    const enriched = (data || []).map((item: any) => {
      const meta = extractPraPengawasanMeta(item);
      return {
        ...item,
        pra_pengawasan_status: meta.pra_pengawasan_status,
        pra_pengawasan_submitted_at: meta.pra_pengawasan?.submitted_at || null,
        pra_pengawasan_pengisi: meta.pra_pengawasan?.pengisi_nama || null,
        penugasan_role: Array.isArray(meta.matriks?.penugasan_role) ? meta.matriks.penugasan_role : [],
      };
    });

    return NextResponse.json({ data: enriched });
  } catch (error: any) {
    console.error('Error fetching pengawasan:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!(await isAuthorized(request))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabaseAdmin = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
    const body = await request.json();

    // Cek apakah request berupa multi-lokasi (body.items) atau single agenda
    const items = Array.isArray(body.items) && body.items.length > 0 
      ? body.items 
      : [{
          nama_kegiatan: body.nama_kegiatan,
          nama_pemrakarsa: body.nama_pemrakarsa,
          kategori: body.kategori,
          alamat_lokasi: body.alamat_lokasi,
          latitude: body.latitude,
          longitude: body.longitude,
          saksi: body.saksi
        }];
    
    // Generate 1 Token Bersama (Shared Token)
    let prefix = 'PGW';
    if (items.length === 1) {
      const kat = items[0].kategori;
      if (kat === 'Industri') prefix = 'IND';
      else if (kat === 'Fasyankes') prefix = 'FYK';
      else if (kat === 'Toko Modern') prefix = 'TOM';
      else if (kat === 'Perumahan') prefix = 'RMH';
      else if (kat === 'SPPG') prefix = 'MBG';
    }
    
    const randomStr = Math.random().toString(36).substring(2, 8).toUpperCase();
    const sharedToken = `${prefix}-${randomStr}`;

    // Integrasi dengan Nota Dinas pada Bagian Arsip
    let notaDinasId = body.nota_dinas_id || null;
    let nomorNotaDinas = body.nomor_nota_dinas || null;

    const tanggalNota = body.tanggal_kunjungan || new Date().toISOString().split('T')[0];
    const tahun = new Date(tanggalNota).getFullYear().toString();
    const bulan = new Date(tanggalNota).getMonth() + 1;

    if (!nomorNotaDinas) {
      // Auto-generate nomor urut nota dinas baru di arsip_nota_dinas
      const { data: lastDoc } = await supabaseAdmin
        .from('arsip_nota_dinas')
        .select('no_urut')
        .gte('tanggal_nota', `${tahun}-01-01`)
        .lte('tanggal_nota', `${tahun}-12-31`)
        .order('no_urut', { ascending: false })
        .limit(1);

      let nextUrut = 1;
      if (lastDoc && lastDoc.length > 0) {
        nextUrut = (lastDoc[0].no_urut || 0) + 1;
      }

      const urutStr = String(nextUrut).padStart(3, '0');
      nomorNotaDinas = `600.4.6/${urutStr}.${bulan}/17/PW/${tahun}`;

      // Ringkasan nama objek yang dikunjungi untuk judul nota dinas
      const ringkasanObjek = items.map((it: any) => it.nama_kegiatan || '-').join(', ');
      const namaNota = `Nota Dinas Pengawasan Lapangan - ${ringkasanObjek}`.substring(0, 240);

      // Simpan langsung ke arsip_nota_dinas agar tercatat di modul arsip
      const { data: insertedNota, error: notaErr } = await supabaseAdmin
        .from('arsip_nota_dinas')
        .insert([{
          no_urut: nextUrut,
          nama_nota: namaNota,
          tanggal_nota: tanggalNota,
          dari_bagian: 'Pengawasan',
          nomor_otomatis: nomorNotaDinas,
          file_url: null,
          pemohon_id: null,
          keterangan: `Terintegrasi otomatis dari Jadwal Pengawasan #${sharedToken} (${items.length} lokasi)`
        }])
        .select()
        .single();

      if (!notaErr && insertedNota) {
        notaDinasId = insertedNota.id;
        nomorNotaDinas = insertedNota.nomor_otomatis;
      } else if (notaErr) {
        console.error('Gagal mencatat arsip_nota_dinas otomatis:', notaErr);
      }
    }

    // Susun baris record pengawasan_lapangans (1 s.d. 5 lokasi)
    const recordsToInsert = items.map((it: any) => ({
      tanggal_kunjungan: tanggalNota,
      tim_tugas: body.tim_tugas,
      token: sharedToken,
      nomor_nota_dinas: nomorNotaDinas,
      nota_dinas_id: notaDinasId,
      kategori: it.kategori || 'Lainnya',
      nama_kegiatan: (it.nama_kegiatan || '').trim(),
      nama_pemrakarsa: (it.nama_pemrakarsa || '-').trim(),
      alamat_lokasi: (it.alamat_lokasi || it.lokasi_kegiatan || '').trim(),
      latitude: it.latitude || null,
      longitude: it.longitude || null,
      saksi: it.saksi || body.saksi || null
    }));

    const { data, error } = await supabaseAdmin
      .from('pengawasan_lapangans')
      .insert(recordsToInsert)
      .select();

    if (error) throw error;

    // Simpan pembagian role per petugas per lokasi ke bap_pengawasans.data_matriks_c
    const roleBapRows = (data || [])
      .map((row: any, idx: number) => {
        const rawRoles = Array.isArray(items[idx]?.penugasan_role) ? items[idx].penugasan_role : [];
        const cleanRoles = rawRoles
          .filter(
            (r: any) =>
              r &&
              typeof r.nama === 'string' &&
              r.nama.trim() &&
              ['dokumentasi', 'dokumen_paraf', 'lengkap'].includes(r.role)
          )
          .map((r: any) => ({ nama: r.nama.trim(), role: r.role }));
        if (cleanRoles.length === 0) return null;
        return {
          pengawasan_id: row.id,
          data_matriks_c: JSON.stringify({ penugasan_role: cleanRoles }),
          saran_masukan: '',
          ttd_tim: '[]',
        };
      })
      .filter(Boolean);

    if (roleBapRows.length > 0) {
      const { error: bapRoleErr } = await supabaseAdmin
        .from('bap_pengawasans')
        .insert(roleBapRows as any[]);
      if (bapRoleErr) {
        console.error('Gagal menyimpan penugasan_role ke bap_pengawasans:', bapRoleErr);
      }
    }

    return NextResponse.json({ 
      success: true, 
      token: sharedToken,
      nomor_nota_dinas: nomorNotaDinas,
      data 
    });
  } catch (error: any) {
    console.error('Error creating agenda:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    if (!(await isAuthorized(request))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'ID agenda wajib diisi' }, { status: 400 });
    }

    const supabaseAdmin = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const { error } = await supabaseAdmin
      .from('pengawasan_lapangans')
      .delete()
      .eq('id', id);

    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting agenda:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
