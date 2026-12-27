import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isApiAuthorized, unauthorizedResponse } from '@/lib/api-auth';

export async function POST(request: Request) {
  try {
    if (!(await isApiAuthorized(request))) return unauthorizedResponse();
    const supabase: any = await createClient();
    const body = await request.json();

    const tahun = new Date().getFullYear().toString();

    // Get max no_urut for this year
    const { data: urutList } = await supabase
      .from('dokumens')
      .select('no_urut')
      .eq('tahun', tahun)
      .order('no_urut', { ascending: false })
      .limit(1);
      
    const nextUrut = urutList && urutList.length > 0 ? ((urutList[0] as any).no_urut || 0) + 1 : 1;

    // Set default value for registration
    const bulan = new Date().getMonth() + 1;
    const noUrutPadded = String(nextUrut).padStart(3, '0');
    const jenisDokumen = body.jenis_dokumen || 'UKL-UPL';
    
    const jenisAcronym = ({
      'SPPL': 'SPPL', 'UKLUPL': 'UKLUPL', 'UKL-UPL': 'UKLUPL',
      'Rincian Teknis dan Intergrasi Rincian Teknis Limbah B3 ke Persetujuan Lingkungan': 'RT.INT.LB3',
      'RINTEK LB3': 'RT.LB3', 'PERTEK AIR LIMBAH': 'ST.AL', 'PERTEK EMISI': 'ST.EM',
      'STANDAR TEKNIS AIR LIMBAH': 'ST.AL', 'STANDAR TEKNIS EMISI': 'ST.EM',
      'Standar Teknis Air Limbah': 'ST.AL', 'Standar Teknis Emisi': 'ST.EM',
      'Standar Teknis Pemenuhan Baku Mutu Air Limbah': 'ST.AL', 'Standar Teknis Pemenuhan Baku Mutu Emisi': 'ST.EM',
      'STANDAR TEKNIS PEMENUHAN BAKU MUTU AIR LIMBAH': 'ST.AL', 'STANDAR TEKNIS PEMENUHAN BAKU MUTU EMISI': 'ST.EM',
      'Persetujuan Teknis Air Limbah': 'ST.AL', 'Persetujuan Teknis Emisi': 'ST.EM',
      'KAJIAN TEKNIS AIR LIMBAH': 'KT.AL', 'KAJIAN TEKNIS EMISI': 'KT.EM',
      'Kajian Teknis Air Limbah': 'KT.AL', 'Kajian Teknis Emisi': 'KT.EM',
      'Kajian Teknis Pemenuhan Baku Mutu Air Limbah': 'KT.AL', 'Kajian Teknis Pemenuhan Baku Mutu Emisi': 'KT.EM',
      'KAJIAN TEKNIS PEMENUHAN BAKU MUTU AIR LIMBAH': 'KT.AL', 'KAJIAN TEKNIS PEMENUHAN BAKU MUTU EMISI': 'KT.EM',
      'KT AL': 'KT.AL', 'KT EM': 'KT.EM', 'SLO': 'SLO', 'DPLH': 'DPLH', 
      'DELH': 'DELH', 'AMDAL': 'AMDAL',
      'Permohonan Arahan': 'ARH',
      'Integrasi RINTEK LB3 ke Persetujuan Lingkungan': 'INT.LB3',
      'INTEGRASI RINTEK LB3 KE PERSETUJUAN LINGKUNGAN': 'INT.LB3',
      'INTERGRASI RINTEK LB3 KE PERSETUJUAN LINGKUNGAN': 'INT.LB3',
      'Permohonan Integrasi RINTEK LB3': 'INT.LB3',
      'Permohonan Intergrasi RINTEK LB3': 'INT.LB3',
      'Permohonan Perubahan Dokumen Lingkungan': 'PDL',
      'Permohonan Perubahan Lingkungan': 'PPL'
    } as Record<string, string>)[jenisDokumen] || jenisDokumen;
    
    const dataToInsert = {
      ...body,
      status_tahapan: 'Uji Administrasi',
      tahun: tahun,
      no_urut: nextUrut,
      nomor_checklist: body.nomor_checklist || `600.4.5/${noUrutPadded}.${bulan}/17/REG.${jenisAcronym}/${tahun}`,
    };

    // Insert data to supabase (table: dokumens) with retry on concurrent no_urut collision (23505)
    let data: any = null;
    let lastError: any = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const attemptUrut = nextUrut + attempt;
      const attemptPadded = String(attemptUrut).padStart(3, '0');
      const payload = {
        ...dataToInsert,
        no_urut: attemptUrut,
        nomor_checklist: body.nomor_checklist || `600.4.5/${attemptPadded}.${bulan}/17/REG.${jenisAcronym}/${tahun}`,
      };
      const res = await supabase
        .from('dokumens')
        // @ts-ignore
        .insert([payload])
        .select()
        .single();
      if (!res.error) {
        data = res.data;
        lastError = null;
        break;
      }
      lastError = res.error;
      if (res.error.code !== '23505') break;
    }

    if (lastError) {
      console.error('Supabase error:', lastError);
      return NextResponse.json({ error: lastError.message }, { status: 400 });
    }

    return NextResponse.json({ message: 'Registrasi berhasil dibuat', data }, { status: 201 });

  } catch (error: any) {
    console.error('API error:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan pada server' }, { status: 500 });
  }
}
