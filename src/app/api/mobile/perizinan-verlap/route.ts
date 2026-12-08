import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import {
  mergeVerlapIntoPenandatanganHua,
  safeParseHuaObject,
  type VerlapSubmitMode,
} from '@/lib/verlap-perizinan';

export const dynamic = 'force-dynamic';

const getSupabaseAdmin = () =>
  createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

function isMobileAuthorized(request: Request): boolean {
  const apiKey = request.headers.get('x-api-key');
  return Boolean(apiKey && process.env.MOBILE_API_KEY && apiKey === process.env.MOBILE_API_KEY);
}

const JENIS_ACRONYM_MAP: Record<string, string> = {
  SPPL: 'SPPL',
  UKLUPL: 'UKLUPL',
  'UKL-UPL': 'UKLUPL',
  'Rincian Teknis dan Intergrasi Rincian Teknis Limbah B3 ke Persetujuan Lingkungan': 'RT.INT.LB3',
  'RINTEK LB3': 'RT.LB3',
  'PERTEK AIR LIMBAH': 'ST.AL',
  'PERTEK EMISI': 'ST.EM',
  'STANDAR TEKNIS AIR LIMBAH': 'ST.AL',
  'STANDAR TEKNIS EMISI': 'ST.EM',
  'Standar Teknis Air Limbah': 'ST.AL',
  'Standar Teknis Emisi': 'ST.EM',
  'Persetujuan Teknis Air Limbah': 'ST.AL',
  'Persetujuan Teknis Emisi': 'ST.EM',
  SLO: 'SLO',
  DPLH: 'DPLH',
  DELH: 'DELH',
  AMDAL: 'AMDAL',
  'Integrasi RINTEK LB3 ke Persetujuan Lingkungan': 'INT.LB3',
};

export async function GET(request: Request) {
  try {
    if (!isMobileAuthorized(request)) {
      return NextResponse.json({ error: 'Unauthorized Mobile App' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const idParam = searchParams.get('id');
    const supabase = getSupabaseAdmin();

    if (idParam) {
      const { data: doc, error } = await supabase
        .from('dokumens')
        .select('*')
        .eq('id', idParam)
        .maybeSingle();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      if (!doc) return NextResponse.json({ error: 'Dokumen perizinan tidak ditemukan' }, { status: 404 });

      const hua = safeParseHuaObject(doc.penandatangan_hua);
      const verlapData = hua.verlap_data && typeof hua.verlap_data === 'object' ? hua.verlap_data : {};

      return NextResponse.json(
        {
          data: {
            id: doc.id,
            no_urut: doc.no_urut,
            nama_kegiatan: doc.nama_kegiatan,
            nama_pemrakarsa: doc.nama_pemrakarsa,
            lokasi_kegiatan: doc.lokasi_kegiatan,
            jenis_dokumen: doc.jenis_dokumen,
            status_tahapan: doc.status_tahapan,
            tanggal_verlap: doc.tanggal_verlap,
            nomor_ba_verlap: doc.nomor_ba_verlap,
          },
          verlap_data: {
            penugasan_role: Array.isArray(verlapData.penugasan_role) ? verlapData.penugasan_role : [],
            latitude: verlapData.latitude ?? null,
            longitude: verlapData.longitude ?? null,
            fotos: Array.isArray(verlapData.fotos) ? verlapData.fotos : [],
            luas_bangunan: verlapData.luas_bangunan || '',
            luas_tanah: verlapData.luas_tanah || '',
            status_operasional: verlapData.status_operasional || '',
            batas_utara: verlapData.batas_utara || '',
            batas_timur: verlapData.batas_timur || '',
            batas_selatan: verlapData.batas_selatan || '',
            batas_barat: verlapData.batas_barat || '',
            poin_temuan: Array.isArray(verlapData.poin_temuan) ? verlapData.poin_temuan : [],
            ttd_tim: verlapData.ttd_tim || '',
            dokumentasi_submitted_at: verlapData.dokumentasi_submitted_at || null,
            verlap_submitted_at: verlapData.verlap_submitted_at || null,
            is_final_verlap: Boolean(verlapData.is_final_verlap),
          },
        },
        { status: 200, headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }

    const { data: rows, error } = await supabase
      .from('dokumens')
      .select('id, no_urut, nama_kegiatan, nama_pemrakarsa, lokasi_kegiatan, jenis_dokumen, status_tahapan, tanggal_verlap, nomor_ba_verlap, penandatangan_verlap, penandatangan_hua')
      .order('id', { ascending: false })
      .limit(100);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const active = (rows || [])
      .map((doc: any) => {
        const hua = safeParseHuaObject(doc.penandatangan_hua);
        const v = hua.verlap_data && typeof hua.verlap_data === 'object' ? hua.verlap_data : {};
        const penugasanRole = Array.isArray(v.penugasan_role) ? v.penugasan_role : [];
        const hasVerlapConfig = Boolean(doc.penandatangan_verlap) || penugasanRole.length > 0 || (doc.status_tahapan || '').toLowerCase().includes('verifikasi');
        return {
          id: doc.id,
          no_urut: doc.no_urut,
          nama_kegiatan: doc.nama_kegiatan,
          nama_pemrakarsa: doc.nama_pemrakarsa,
          lokasi_kegiatan: doc.lokasi_kegiatan,
          jenis_dokumen: doc.jenis_dokumen,
          status_tahapan: doc.status_tahapan,
          tanggal_verlap: doc.tanggal_verlap,
          nomor_ba_verlap: doc.nomor_ba_verlap,
          penugasan_role: penugasanRole,
          foto_count: Array.isArray(v.fotos) ? v.fotos.length : 0,
          has_gps: v.latitude != null && v.longitude != null,
          is_final_verlap: Boolean(v.is_final_verlap),
          _include: !v.is_final_verlap && hasVerlapConfig,
        };
      })
      .filter((item: any) => item._include)
      .map(({ _include, ...clean }: any) => clean);

    return NextResponse.json({ data: active }, { status: 200, headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!isMobileAuthorized(request)) {
      return NextResponse.json({ error: 'Unauthorized Mobile App' }, { status: 401 });
    }

    const body = await request.json();
    const { perizinanId, submitMode = 'final', verlapData = {} } = body || {};

    if (!perizinanId) {
      return NextResponse.json({ error: 'perizinanId wajib diisi' }, { status: 400 });
    }

    const normalizedMode: VerlapSubmitMode =
      submitMode === 'dokumentasi' || submitMode === 'verlap_draft' ? submitMode : 'final';

    const supabase = getSupabaseAdmin();
    const { data: doc, error: fetchErr } = await supabase
      .from('dokumens')
      .select('*')
      .eq('id', perizinanId)
      .maybeSingle();

    if (fetchErr) return NextResponse.json({ error: fetchErr.message }, { status: 500 });
    if (!doc) return NextResponse.json({ error: 'Dokumen perizinan tidak ditemukan' }, { status: 404 });

    const nextHua = mergeVerlapIntoPenandatanganHua(doc.penandatangan_hua, verlapData, normalizedMode);

    const updatePayload: Record<string, any> = {
      penandatangan_hua: nextHua,
    };

    if (normalizedMode === 'final') {
      const tgl = doc.tanggal_verlap || new Date().toISOString().split('T')[0];
      updatePayload.tanggal_verlap = tgl;
      updatePayload.status_tahapan =
        doc.jenis_dokumen === 'Integrasi RINTEK LB3 ke Persetujuan Lingkungan'
          ? 'Revisi Selesai'
          : 'Verlap Selesai';

      if (!doc.nomor_ba_verlap) {
        const tglObj = new Date(tgl);
        const bulan = tglObj.getMonth() + 1;
        const tahun = doc.tahun || tglObj.getFullYear().toString();
        const jenisAcronym = JENIS_ACRONYM_MAP[doc.jenis_dokumen as string] || doc.jenis_dokumen || 'SPPL';
        let currentSeq = doc.seq_verlap;
        if (parseInt(String(tahun), 10) >= 2027) {
          currentSeq = doc.no_urut || doc.id;
        } else if (!currentSeq) {
          const { data: maxDocs } = await supabase
            .from('dokumens')
            .select('seq_verlap')
            .eq('tahun', tahun)
            .not('seq_verlap', 'is', null)
            .order('seq_verlap', { ascending: false, nullsFirst: false })
            .limit(1);
          const maxSeq = maxDocs && maxDocs.length > 0 && maxDocs[0].seq_verlap ? maxDocs[0].seq_verlap : 48;
          currentSeq = maxSeq + 1;
        }
        const seqPadded = String(currentSeq).padStart(3, '0');
        updatePayload.nomor_ba_verlap = `600.4.5/${seqPadded}.${bulan}/17/BA.V.${jenisAcronym}/${tahun}`;
        updatePayload.seq_verlap = currentSeq;
      }
    }

    const { data: updated, error: updateErr } = await supabase
      .from('dokumens')
      .update(updatePayload)
      .eq('id', perizinanId)
      .select()
      .single();

    if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 500 });

    return NextResponse.json(
      {
        success: true,
        submitMode: normalizedMode,
        data: updated,
      },
      { status: 200 }
    );
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
