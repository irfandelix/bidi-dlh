import { NextResponse } from 'next/server';
import { isApiAuthorized, unauthorizedResponse } from '@/lib/api-auth';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

type SearchResultItem = {
  id: number | string;
  module: 'Perizinan' | 'Pengawasan' | 'Pengaduan' | 'Nota Dinas';
  title: string;
  subtitle: string;
  badge: string;
  href: string;
};

export async function GET(request: Request) {
  if (!(await isApiAuthorized(request))) return unauthorizedResponse();
  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get('q') || '').trim();
    if (q.length < 2) {
      return NextResponse.json({ results: [] });
    }

    const supabase: any = await createClient();
    const safeQ = q.replace(/[%_,]/g, ' ').trim();
    const pattern = `%${safeQ}%`;

    const [perizinanRes, pengawasanRes, pengaduanRes, notaRes] = await Promise.all([
      supabase
        .from('dokumens')
        .select('id, no_urut, nama_kegiatan, nama_pemrakarsa, nomor_checklist, nomor_registrasi_amdalnet, status_tahapan')
        .or(`nama_kegiatan.ilike.${pattern},nama_pemrakarsa.ilike.${pattern},nomor_checklist.ilike.${pattern},nomor_registrasi_amdalnet.ilike.${pattern}`)
        .order('id', { ascending: false })
        .limit(5),
      supabase
        .from('pengawasan_lapangans')
        .select('id, token, nama_kegiatan, nama_usaha, nama_pemrakarsa, status_ketaatan, nomor_nota_dinas')
        .or(`nama_kegiatan.ilike.${pattern},nama_usaha.ilike.${pattern},nama_pemrakarsa.ilike.${pattern},token.ilike.${pattern},nomor_nota_dinas.ilike.${pattern}`)
        .order('id', { ascending: false })
        .limit(5),
      supabase
        .from('pengaduans')
        .select('id, token, nama_pelapor, perihal, lokasi_kejadian, status_tahapan')
        .or(`nama_pelapor.ilike.${pattern},perihal.ilike.${pattern},lokasi_kejadian.ilike.${pattern},token.ilike.${pattern}`)
        .order('id', { ascending: false })
        .limit(5),
      supabase
        .from('arsip_nota_dinas')
        .select('id, nama_nota, nomor_otomatis, dari_bagian, tanggal_nota')
        .or(`nama_nota.ilike.${pattern},nomor_otomatis.ilike.${pattern},dari_bagian.ilike.${pattern}`)
        .order('id', { ascending: false })
        .limit(5),
    ]);

    const results: SearchResultItem[] = [
      ...(perizinanRes.data || []).map((d: any) => ({
        id: `p-${d.id}`,
        module: 'Perizinan' as const,
        title: d.nama_kegiatan || 'Tanpa Nama Kegiatan',
        subtitle: `${d.nama_pemrakarsa || '-'} • ${d.nomor_checklist || d.nomor_registrasi_amdalnet || `#${d.no_urut || d.id}`}`,
        badge: d.status_tahapan || 'Registrasi',
        href: `/perizinan/cetak/${d.id}`,
      })),
      ...(pengawasanRes.data || []).map((w: any) => ({
        id: `w-${w.id}`,
        module: 'Pengawasan' as const,
        title: w.nama_usaha || w.nama_kegiatan || 'Agenda Pengawasan',
        subtitle: `${w.nama_pemrakarsa || '-'} • ${w.nomor_nota_dinas || w.token || `#${w.id}`}`,
        badge: w.status_ketaatan || 'Terjadwal',
        href: `/pengawasan/ba/isi/${w.id}`,
      })),
      ...(pengaduanRes.data || []).map((a: any) => ({
        id: `a-${a.id}`,
        module: 'Pengaduan' as const,
        title: a.perihal || a.nama_pelapor || 'Pengaduan',
        subtitle: `${a.nama_pelapor || '-'} • ${a.token || `#${a.id}`}`,
        badge: a.status_tahapan || 'Baru',
        href: `/pengaduan/detail/${a.id}`,
      })),
      ...(notaRes.data || []).map((n: any) => ({
        id: `n-${n.id}`,
        module: 'Nota Dinas' as const,
        title: n.nama_nota || 'Nota Dinas',
        subtitle: `${n.dari_bagian || '-'} • ${n.nomor_otomatis || '-'}`,
        badge: n.tanggal_nota || 'Arsip',
        href: '/arsip/nota-dinas',
      })),
    ];

    return NextResponse.json({ results });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Gagal mencari data', results: [] }, { status: 500 });
  }
}
