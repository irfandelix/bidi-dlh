import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import fs from 'fs';
import path from 'path';
import { isApiAuthorized, unauthorizedResponse } from '@/lib/api-auth';
import { resolveSafeTemplatePath } from '@/lib/template-path';
import PizZip from 'pizzip';
import Docxtemplater from 'docxtemplater';
// @ts-ignore
import ImageModule from 'docxtemplater-image-module-free';
import QRCode from 'qrcode';
import { uploadFileToDrive } from '@/lib/gdrive';
import { getFileBufferFromDrive } from '@/lib/gdrive_pengawasan';
import { buildVerlapFindingLines, pairVerlapPhotosForGrid } from '@/lib/verlap-perizinan';

export async function POST(request: Request) {
  try {
    if (!(await isApiAuthorized(request))) return unauthorizedResponse();
    const body = await request.json();
    const { id, type, stage, target_revisi } = body;

    if (!id || !type || !stage) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // 1. Fetch document data from Supabase
    const supabase = await createClient();
    const { data: doc, error } = await supabase
      .from('dokumens')
      .select('*')
      .eq('id', id)
      .single() as any;

    if (error || !doc) {
      return NextResponse.json({ error: 'Data tidak ditemukan' }, { status: 404 });
    }

    // Prepare data for templating
    // Parse JSON string fields if they exist
    let tim_penilai: any[] = [];
    let petugas_jilidan: any = null;
    let petugas_penerima: any = null;
    
    try {
      let pIdsStr = '';
      if (stage === 'uji-administrasi' || stage === 'registrasi') pIdsStr = doc.penandatangan_uji_admin;
      else if (stage === 'verifikasi-lapangan') pIdsStr = doc.penandatangan_verlap;
      else if (stage === 'pemeriksaan-revisi') pIdsStr = doc.penandatangan_revisi;
      else pIdsStr = doc.penandatangan_pemeriksaan;

      let pIds: number[] = [];
      if (pIdsStr) {
        if (typeof pIdsStr === 'string') pIds = JSON.parse(pIdsStr);
        else if (Array.isArray(pIdsStr)) pIds = pIdsStr;
      }
      if (pIds.length > 0) {
        const { data: tpData } = await supabase.from('tim_penilais').select('*').in('id', pIds);
        if (tpData) tim_penilai = tpData;
      }
      
      // Always fetch petugas MPP automatically (urutan_hierarki 13)
      const { data: pData } = await supabase.from('tim_penilais').select('*').eq('urutan_hierarki', 13).limit(1).single();
      if (pData) {
        petugas_jilidan = pData;
      }
      
      // Fetch petugas penerima (for registrasi)
      if (doc.petugas_mpp_id) {
        const { data: pPenerimaData } = await supabase.from('tim_penilais').select('*').eq('id', doc.petugas_mpp_id).maybeSingle();
        petugas_penerima = pPenerimaData;
      }
      
      // Populate NIP from anggota_bidang for all tim_penilai members
      const { data: abDataResponse } = await supabase.from('anggota_bidang').select('nama, nip');
      const abData = (abDataResponse || []) as any[];
      if (abData.length > 0) {
        tim_penilai = tim_penilai.map(tp => {
          const match = abData.find((ab: any) => ab.nama === tp.nama);
          return { ...tp, nip: match?.nip || tp.nip || '-' };
        });
        if (petugas_jilidan) {
          const match = abData.find((ab: any) => ab.nama === petugas_jilidan.nama);
          petugas_jilidan.nip = match?.nip || petugas_jilidan.nip || '-';
        }
        if (petugas_penerima) {
          const match = abData.find((ab: any) => ab.nama === petugas_penerima.nama);
          petugas_penerima.nip = match?.nip || petugas_penerima.nip || '-';
        }
      }
    } catch (e) {}

    const terbilang = (angka: number): string => {
      const huruf = ["", "Satu", "Dua", "Tiga", "Empat", "Lima", "Enam", "Tujuh", "Delapan", "Sembilan", "Sepuluh", "Sebelas"];
      if (angka < 12) return huruf[angka];
      if (angka < 20) return terbilang(angka - 10) + " Belas";
      if (angka < 100) return terbilang(Math.floor(angka / 10)) + " Puluh " + terbilang(angka % 10);
      if (angka < 200) return "Seratus " + terbilang(angka - 100);
      if (angka < 1000) return terbilang(Math.floor(angka / 100)) + " Ratus " + terbilang(angka % 100);
      if (angka < 2000) return "Seribu " + terbilang(angka - 1000);
      if (angka < 1000000) return terbilang(Math.floor(angka / 1000)) + " Ribu " + terbilang(angka % 1000);
      return angka.toString();
    };

    let d = new Date();
    if (stage === 'uji-administrasi' && doc.tanggal_uji_berkas) d = new Date(doc.tanggal_uji_berkas);
    else if (stage === 'verifikasi-lapangan' && doc.tanggal_verlap) d = new Date(doc.tanggal_verlap);
    else if (stage === 'pemeriksaan-substansi' && doc.tanggal_pemeriksaan) d = new Date(doc.tanggal_pemeriksaan);
    else if (stage === 'pemeriksaan-revisi') {
      const revKe = target_revisi ? String(target_revisi) : (doc.revisi_ke || '1');
      const tglRev = doc[`tanggal_revisi_${revKe}`] || doc.tanggal_revisi_1 || doc.tanggal_revisi;
      if (tglRev) d = new Date(tglRev);
    }
    else if (stage === 'penerimaan-perbaikan') {
      const revKe = target_revisi ? String(target_revisi) : (doc.revisi_ke || '1');
      const tglPhp = doc[`tanggal_php_${revKe}`] || doc.tanggal_php_1;
      if (tglPhp) d = new Date(tglPhp);
    }
    else if (stage === 'pengembalian' && doc.tanggal_pengembalian) d = new Date(doc.tanggal_pengembalian);
    else if (stage === 'finalisasi' && doc.tanggal_risalah) d = new Date(doc.tanggal_risalah);
    const namaBulan = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    const namaHari = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
    
    // Sort tim_penilai by urutan_hierarki ascending
    tim_penilai.sort((a, b) => (a.urutan_hierarki || 99) - (b.urutan_hierarki || 99));

    // Handle extra empty rows for signatures
    let ekstra: any = {};
    try { if (doc.ekstra_baris) ekstra = typeof doc.ekstra_baris === 'string' ? JSON.parse(doc.ekstra_baris) : doc.ekstra_baris; } catch(e) {}
    try { if (doc.penandatangan_hua) ekstra = { ...ekstra, ...(typeof doc.penandatangan_hua === 'string' ? JSON.parse(doc.penandatangan_hua) : doc.penandatangan_hua) }; } catch(e) {}
    
    const tambahanKosong = parseInt(ekstra.tambahan_kolom_kosong || '0', 10);
    if (!isNaN(tambahanKosong) && tambahanKosong > 0 && stage === 'pemeriksaan-substansi') {
      const maxUrutan = tim_penilai.length > 0 ? Math.max(...tim_penilai.map(p => p.urutan_hierarki || 0)) : 0;
      for (let i = 0; i < tambahanKosong; i++) {
        tim_penilai.push({
          nama: '',
          jabatan: '',
          jabatan_dinas: '',
          urutan_hierarki: maxUrutan + i + 1
        });
      }
    }

    // Ketua tim is the one with urutan_hierarki === 3, or the first one if not found
    const ketuaIndex = tim_penilai.findIndex(p => p.urutan_hierarki === 3);
    const ketua_tim = ketuaIndex !== -1 ? tim_penilai[ketuaIndex] : (tim_penilai.length > 0 ? tim_penilai[0] : {});
    
    const cleanJabatan = (item: any) => {
        let j = item.jabatan || item.jabatan_dinas || item.kategori || '-';
        if (j.toLowerCase().startsWith('jabatan : ')) j = j.substring(10).trim();
        else if (j.toLowerCase().startsWith('jabatan: ')) j = j.substring(9).trim();
        return j;
    };

    const actualKetuaIndex = ketuaIndex !== -1 ? ketuaIndex : (tim_penilai.length > 0 ? 0 : -1);

    const tim_penilai_anggota = tim_penilai
        .filter((_, idx) => type === 'template_ba_uji_admin' ? true : idx !== actualKetuaIndex)
        .map((item, idx) => ({ 
            ...item, 
            nomor_urut: idx + 1, 
            nomor_urut_anggota: idx + 1,
            jabatan: cleanJabatan(item)
        }));

    const tim_penilai_lengkap = tim_penilai.map((item, idx) => ({ 
        ...item, 
        nomor_urut: idx + 1,
        jabatan: cleanJabatan(item)
    }));


    // Parse Checklist items for "persyaratan" table loop
    const defaultChecklistItems = [
      "Surat Permohonan Pemeriksaan Dokumen*", 
      "Pernyataan Pengelolaan dan Pemantauan Lingkungan (Bermaterai)*",
      "Dokumen Lingkungan*", 
      "Peta Tapak Proyek", 
      "Peta Pemantauan dan Pengelolaan",
      "Peta Siteplan di A3", 
      "PKKPR",
      "NIB (Untuk Swasta atau Perorangan)", 
      "Fotocopy Status Lahan (Sertifikat)", 
      "Fotocopy KTP Penanggungjawab Kegiatan", 
      "Foto Eksisting Lokasi Rencana Kegiatan Disertai dengan Titik Koordinat", 
      "Lembar Penapisan dari AMDALNET / Arahan dari Instansi Lingkungan Hidup", 
      "Surat Kuasa Pekerjaan dari Pemrakarsa ke Konsultan (Bermaterai)", 
      "Perizinan yang Sudah Dimiliki atau Izin yang Lama (Jika Ada)",
      "Perjanjian Pengangkutan Sampah (MOU)",
      "Perjanjian Pengangkutan Limbah B3 (MOU)",
      "Pemenuhan Standar Teknis Pemenuhan Baku Mutu Air Limbah", 
      "Pemenuhan Rincian Teknis Limbah B3 Sementara", 
      "Pemenuhan Standar Teknis Pemenuhan Baku Mutu Emisi", 
      "Pemenuhan Persetujuan Teknis Andalalin", 
      "Hasil Penapisan Kewajiban Pemenuhan Persetujuan Teknis", 
      "Bukti Upload Permohonan pada AMDALNET dan/atau SIDARLING"
    ];
    
    let chkStatusRaw = [];
    let chkNotes: any[] = [];
    try { if (doc.checklist_status) chkStatusRaw = typeof doc.checklist_status === 'string' ? JSON.parse(doc.checklist_status) : doc.checklist_status; } catch(e) {}
    try { if (doc.checklist_notes) chkNotes = typeof doc.checklist_notes === 'string' ? JSON.parse(doc.checklist_notes) : doc.checklist_notes; } catch(e) {}
    
    let chkStatus: any[] = [];
    if (chkStatusRaw && chkStatusRaw.length > 0 && typeof chkStatusRaw[0] === 'boolean') {
        chkStatus = chkStatusRaw.map((b: boolean) => ({ pl: b, pertek: false, rintek: false }));
    } else if (chkStatusRaw && chkStatusRaw.length > 0 && typeof chkStatusRaw[0] === 'object') {
        chkStatus = chkStatusRaw;
    } else {
        chkStatus = defaultChecklistItems.map(() => ({ pl: false, pertek: false, rintek: false }));
    }

    const checklistData: any = {};
    for (let i = 0; i < 22; i++) {
       let ada = ekstra?.keberadaan?.[i] === 'Ada';
       let tdkAda = ekstra?.keberadaan?.[i] === 'Tidak Ada';
       let sesuai = ekstra?.kesesuaian?.[i] === 'Sesuai';
       let tdkSesuai = ekstra?.kesesuaian?.[i] === 'Tidak Sesuai';
       let ket = ekstra?.keterangan_uji?.[i] || '';

       // Fallback to registrasi checklist if not explicitly saved in uji admin yet
       if (!ekstra?.keberadaan?.[i]) {
         const regItem = chkStatus[i];
         const isCheckedInReg = !!(regItem?.pl || regItem?.pertek || regItem?.rintek || regItem === true);
         if (isCheckedInReg) {
           ada = true;
           sesuai = true;
         } else if (chkStatus.length > 0) {
           tdkAda = true;
           tdkSesuai = true;
         }
         if (!ket && chkNotes[i]) {
           ket = chkNotes[i];
         }
       }

       checklistData[`ada_${i+1}`] = ada ? '✓' : '';
       checklistData[`tdk_ada_${i+1}`] = tdkAda ? '✓' : '';
       checklistData[`sesuai_${i+1}`] = sesuai ? '✓' : '';
       checklistData[`tdk_sesuai_${i+1}`] = tdkSesuai ? '✓' : '';
       checklistData[`ket_${i+1}`] = ket;
    }
    
    let keteranganCounter = 1;
    const keterangan_otomatis: any[] = [];
    
    // 1. Masukkan catatan dari tiap item checklist
    defaultChecklistItems.forEach((item_nama, index) => {
        const note = chkNotes[index] || '';
        if (typeof note === 'string' && note.trim()) {
            const trimmed = note.trim();
            const cleanItemName = item_nama.replace(/\*+$/, '').trim();
            const teks = /^disusulkan\b/i.test(trimmed)
              ? `${cleanItemName} ${trimmed.charAt(0).toLowerCase()}${trimmed.slice(1)}`
              : /disusulkan/i.test(trimmed) && !trimmed.toLowerCase().includes(cleanItemName.toLowerCase())
                ? `${cleanItemName}: ${trimmed}`
                : trimmed;
            keterangan_otomatis.push({ no: keteranganCounter++, teks_keterangan: teks });
        }
    });

    // 2. Masukkan keterangan tambahan (KETERANGAN TAMBAHAN UI)
    if (doc.keterangan && typeof doc.keterangan === 'string' && doc.keterangan.trim()) {
        keterangan_otomatis.push({ no: keteranganCounter++, teks_keterangan: doc.keterangan.trim() });
    }

    const persyaratan = defaultChecklistItems.map((item_nama, index) => {
      const st = chkStatus[index] || { pl: false, pertek: false, rintek: false };
      return {
        no: index + 1,
        item_nama: item_nama,
        ada_pl: st.pl ? 'V' : '-',
        ada_pertek: st.pertek ? 'V' : '-',
        ada_rintek: st.rintek ? 'V' : '-'
      };
    });

    const targetRevisi = target_revisi ? String(target_revisi) : doc.revisi_ke;

    let formattedJenisDokumen = doc.jenis_dokumen || '';
    formattedJenisDokumen = formattedJenisDokumen.replace(/RINTEK LB3/gi, 'Rincian Teknis Penyimpanan Limbah B3');
    formattedJenisDokumen = formattedJenisDokumen.replace(/PERTEK EMISI/gi, 'Standar Teknis Pemenuhan Baku Mutu Emisi');
    formattedJenisDokumen = formattedJenisDokumen.replace(/PERTEK AIR LIMBAH/gi, 'Standar Teknis Pemenuhan Baku Mutu Air Limbah');
    formattedJenisDokumen = formattedJenisDokumen.replace(/^Standar Teknis Emisi$/i, 'Standar Teknis Pemenuhan Baku Mutu Emisi');
    formattedJenisDokumen = formattedJenisDokumen.replace(/^Standar Teknis Air Limbah$/i, 'Standar Teknis Pemenuhan Baku Mutu Air Limbah');
    formattedJenisDokumen = formattedJenisDokumen.replace(/KAJIAN TEKNIS EMISI/gi, 'Kajian Teknis Pemenuhan Baku Mutu Emisi');
    formattedJenisDokumen = formattedJenisDokumen.replace(/KAJIAN TEKNIS AIR LIMBAH/gi, 'Kajian Teknis Pemenuhan Baku Mutu Air Limbah');
    formattedJenisDokumen = formattedJenisDokumen.replace(/^Kajian Teknis Emisi$/i, 'Kajian Teknis Pemenuhan Baku Mutu Emisi');
    formattedJenisDokumen = formattedJenisDokumen.replace(/^Kajian Teknis Air Limbah$/i, 'Kajian Teknis Pemenuhan Baku Mutu Air Limbah');

    let teks_persetujuan = formattedJenisDokumen;
    const lowerJenis = formattedJenisDokumen.toLowerCase();
    if (!lowerJenis.startsWith('persetujuan') && !lowerJenis.startsWith('standar teknis') && !lowerJenis.startsWith('rincian teknis') && !lowerJenis.startsWith('kajian teknis') && !lowerJenis.startsWith('surat kelayakan')) {
        teks_persetujuan = 'Persetujuan ' + formattedJenisDokumen;
    }

    const templateData = {
      ...doc,
      jenis_dokumen: formattedJenisDokumen,
      teks_persetujuan: teks_persetujuan,
      ...ekstra,
      ...checklistData,
      keterangan_otomatis: keterangan_otomatis,
      nama_kegiatan_upper: doc.nama_kegiatan?.toUpperCase() || '',
      lokasi_kegiatan_upper: doc.lokasi_kegiatan?.toUpperCase() || '',
      nama_pemrakarsa_upper: doc.nama_pemrakarsa?.toUpperCase() || '',
      alamat_pemrakarsa_upper: doc.alamat_pemrakarsa?.toUpperCase() || '',
      JENIS_DOKUMEN: formattedJenisDokumen.toUpperCase(),
      TEKS_PERSETUJUAN: teks_persetujuan.toUpperCase(),
      NAMA_KEGIATAN: doc.nama_kegiatan?.toUpperCase() || '-',
      LOKASI_KEGIATAN: doc.lokasi_kegiatan?.toUpperCase() || '-',
      persyaratan: persyaratan,
      no_urut: String(doc.no_urut || doc.id).padStart(3, '0'),
      tim_penilai: tim_penilai_lengkap,
      ketua_tim_nama: ketua_tim.nama || '-',
      ketua_tim_instansi: 'Dinas Lingkungan Hidup Kabupaten Sragen',
      ketua_tim_nip: ketua_tim.nip || '-',
      ketua_tim_jabatan: ketua_tim.jabatan || ketua_tim.jabatan_dinas || '-',
      tim_penilai_anggota: tim_penilai_anggota,
      tim_penilai_lengkap: tim_penilai_lengkap,
      hari_ini: new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
      hari_ini_nama: namaHari[d.getDay()],
      hari_ini_tanggal: d.getDate().toString(),
      hari_ini_tanggal_terbilang: terbilang(d.getDate()).replace(/\s+/g, ' ').trim(),
      hari_ini_bulan: namaBulan[d.getMonth()],
      hari_ini_tahun: d.getFullYear().toString(),
      hari_ini_tanggal_huruf: terbilang(d.getDate()).trim(),
      hari_ini_tahun_huruf: terbilang(d.getFullYear()).trim(),
      tahun: d.getFullYear().toString(),
      tahun_terbilang: terbilang(d.getFullYear()).replace(/\s+/g, ' ').trim(),
      email_pemrakarsa: ekstra.email_pemrakarsa || doc.email_pemrakarsa || '-',
      jabatan_pemrakarsa: ekstra.jabatan_pemrakarsa || doc.jabatan_pemrakarsa || 'Penanggungjawab Kegiatan',
      tanggal_masuk: doc.tanggal_masuk_dokumen ? new Date(doc.tanggal_masuk_dokumen).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
      tanggal_masuk_dokumen_format: doc.tanggal_masuk_dokumen ? new Date(doc.tanggal_masuk_dokumen).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
      tanggal_surat_permohonan_format: doc.tanggal_surat_permohonan ? new Date(doc.tanggal_surat_permohonan).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
      tanggal_pemeriksaan_format: doc.tanggal_pemeriksaan ? new Date(doc.tanggal_pemeriksaan).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
      nomor_php: (() => {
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
  'Permohonan Perubahan Lingkungan': 'PPL'
} as Record<string, string>)[doc.jenis_dokumen as string] || doc.jenis_dokumen;
        if (stage === 'pemeriksaan-revisi') {
          const revNo = doc[`nomor_revisi_${targetRevisi || '1'}`] || doc.nomor_revisi_1;
          if (revNo) return revNo;

          const tglObj = new Date();
          const seqUntukRevisi = doc.seq_pemeriksaan ?? ((doc.no_urut || doc.id) + 48);
          const seqPadded = String(seqUntukRevisi).padStart(3, '0');
          const kodeTahapan = doc.is_final_revisi ? 'BA.P.FINAL' : `BA.P.P${targetRevisi || '1'}`;
          return `600.4.5/${seqPadded}.${tglObj.getMonth()+1}/17/${kodeTahapan}.${jenisAcronym}/${doc.tahun || tglObj.getFullYear()}`;
        }
        const targetPhp = targetRevisi === '1' ? doc.nomor_php : doc[`nomor_php${parseInt(targetRevisi) - 1}`];
        if (targetPhp) return targetPhp;
        
        // Smart fallback for PHP
        const tglObj = new Date();
        const seqPadded = String(doc.no_urut || doc.id).padStart(3, '0');
        const kodeTahapan = targetRevisi === '1' ? 'PHP' : `PHP${parseInt(targetRevisi) - 1}`;
        return `600.4.5/${seqPadded}.${tglObj.getMonth()+1}/17/${kodeTahapan}.${jenisAcronym}/${doc.tahun || tglObj.getFullYear()}`;
      })(),
      nomor_revisi_1: doc[`nomor_revisi_${targetRevisi || '1'}`] || doc.nomor_revisi_1 || (() => {
        if(targetRevisi !== '1') return '';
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
  'Permohonan Perubahan Lingkungan': 'PPL'
} as Record<string, string>)[doc.jenis_dokumen as string] || doc.jenis_dokumen;
        const tglObj = new Date();
        const seqUntukRevisi = doc.seq_pemeriksaan ?? ((doc.no_urut || doc.id) + 48);
        const seqPadded = String(seqUntukRevisi).padStart(3, '0');
        return `600.4.5/${seqPadded}.${tglObj.getMonth()+1}/17/BA.P.P1.${jenisAcronym}/${doc.tahun || tglObj.getFullYear()}`;
      })(),
      tanggal_revisi_format: stage === 'penerimaan-perbaikan'
        ? (doc[`tanggal_php_${targetRevisi}`] 
            ? new Date(doc[`tanggal_php_${targetRevisi}`]).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) 
            : (doc.tanggal_php_1 ? new Date(doc.tanggal_php_1).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : ''))
        : (doc[`tanggal_revisi_${targetRevisi}`] 
            ? new Date(doc[`tanggal_revisi_${targetRevisi}`]).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) 
            : ''),
      tanggal_penyerahan_perbaikan_format: doc[`tanggal_php_${targetRevisi}`] 
        ? new Date(doc[`tanggal_php_${targetRevisi}`]).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) 
        : (doc.tanggal_php_1 ? new Date(doc.tanggal_php_1).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : ''),
      tanggal_masuk_dokumen_revisi: doc[`tanggal_php_${targetRevisi}`] 
        ? new Date(doc[`tanggal_php_${targetRevisi}`]).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) 
        : (doc.tanggal_php_1 ? new Date(doc.tanggal_php_1).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : ''),
      tanggal_revisi_1_format: doc.tanggal_revisi_1 ? new Date(doc.tanggal_revisi_1).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
      tanggal_revisi_2_format: doc.tanggal_revisi_2 ? new Date(doc.tanggal_revisi_2).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
      tanggal_revisi_3_format: doc.tanggal_revisi_3 ? new Date(doc.tanggal_revisi_3).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
      tanggal_revisi_4_format: doc.tanggal_revisi_4 ? new Date(doc.tanggal_revisi_4).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
      tanggal_revisi_5_format: doc.tanggal_revisi_5 ? new Date(doc.tanggal_revisi_5).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
      tanggal_php_1_format: doc.tanggal_php_1 ? new Date(doc.tanggal_php_1).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
      tanggal_php_2_format: doc.tanggal_php_2 ? new Date(doc.tanggal_php_2).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
      tanggal_php_3_format: doc.tanggal_php_3 ? new Date(doc.tanggal_php_3).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
      tanggal_php_4_format: doc.tanggal_php_4 ? new Date(doc.tanggal_php_4).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
      tanggal_php_5_format: doc.tanggal_php_5 ? new Date(doc.tanggal_php_5).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
      tanggal_pengembalian_format: doc.tanggal_pengembalian ? new Date(doc.tanggal_pengembalian).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
      tanggal_uji_berkas_format: doc.tanggal_uji_berkas ? new Date(doc.tanggal_uji_berkas).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
      tanggal_verlap_format: doc.tanggal_verlap ? new Date(doc.tanggal_verlap).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
      tanggal_risalah_format: doc.tanggal_risalah ? new Date(doc.tanggal_risalah).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
      tanggal_penyerahan_sk_format: doc.tanggal_penyerahan_sk ? new Date(doc.tanggal_penyerahan_sk).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
      tanggal_penerimaan_jilidan_format: doc.tanggal_penerimaan_jilidan ? new Date(doc.tanggal_penerimaan_jilidan).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
      // Aliases for old template variables
      telp_pemrakarsa: doc.telepon_pemrakarsa || '',
      telp_konsultan: doc.telepon_konsultan || '',
      // Petugas MPP / Jilidan
      nama_petugas_mpp: petugas_jilidan ? petugas_jilidan.nama : '-',
      jabatan_petugas_mpp: petugas_jilidan ? petugas_jilidan.jabatan_dinas : '-',
      nama_petugas_jilidan: petugas_jilidan ? petugas_jilidan.nama : '-',
      jabatan_petugas_jilidan: petugas_jilidan ? petugas_jilidan.jabatan_dinas : '-',
      
      // Arsip Perizinan specific lists
      revisiList: (() => {
        const list = [];
        if (doc.nomor_revisi) list.push({ key: '', nomor: doc.nomor_revisi, title: 'BA Pemeriksaan Revisi' });
        for (let i = 1; i <= 5; i++) {
          if (doc['nomor_revisi_' + i]) {
            list.push({ key: i, nomor: doc['nomor_revisi_' + i], title: 'BA Pemeriksaan Revisi ' + i });
          }
        }
        return list;
      })(),
      phpList: (() => {
        const list = [];
        if (doc.nomor_php) list.push({ key: '', nomor: doc.nomor_php, title: 'Penerimaan Perbaikan / PHP' });
        for (let i = 1; i <= 5; i++) {
          if (doc['nomor_php' + i]) {
            list.push({ key: i, nomor: doc['nomor_php' + i], title: 'Penerimaan Perbaikan / PHP ' + i });
          }
        }
        return list;
      })(),
      // Petugas Penerima (Registrasi)
      petugas_penerima: petugas_penerima ? petugas_penerima.nama : '-',
      // Amdalnet
      has_amdalnet: !!doc.nomor_registrasi_amdalnet
    };

    // 2. Read template file safely (prevent path traversal)
    const templatePath = resolveSafeTemplatePath(stage, type);
    if (!templatePath) {
      return NextResponse.json({ error: 'Parameter template tidak valid.' }, { status: 400 });
    }

    if (!fs.existsSync(templatePath)) {
      return NextResponse.json({ error: 'Template dokumen tidak ditemukan.' }, { status: 404 });
    }

    const content = fs.readFileSync(templatePath, 'binary');
    const zip = new PizZip(content);
    
    // 3. Render document & QR Code jika pada Tanda Terima Registrasi
    const modules: any[] = [];
    const finalTemplateData = { ...templateData };

    if (type === 'template_tanda_terima_registrasi' || type === 'tanda_terima_registrasi' || (stage === 'registrasi' && (type.includes('tanda_terima') || type.includes('Registrasi')))) {
      try {
        const host = request.headers.get('host') || 'bididlh.sragenkab.go.id';
        const proto = request.headers.get('x-forwarded-proto') || (host.includes('localhost') ? 'http' : 'https');
        const trackingUrl = `${proto}://${host}/perizinan/arus/${doc.id}`;

        const qrBuffer = await QRCode.toBuffer(trackingUrl, {
          width: 250,
          margin: 1,
          color: { dark: '#000000', light: '#ffffff' }
        });

        // 1. Bersihkan {%qr_code} dari document.xml jika ada agar TIDAK menempel di bawah tabel tanda tangan
        let docXml = zip.file('word/document.xml')?.asText() || '';
        if (docXml.includes('{%qr_code}')) {
          docXml = docXml.replace(/<w:tbl>[\s\S]*?\{%qr_code\}[\s\S]*?<\/w:tbl>/g, '');
        }

        // Pastikan footerReference rIdFooter1 ada di sectPr dan margin bawah cukup (1440 dxa)
        if (!docXml.includes('rIdFooter1')) {
          docXml = docXml.replace(/(<w:sectPr[^>]*>)/, '$1<w:footerReference w:type="default" r:id="rIdFooter1"/>');
        }
        docXml = docXml.replace(/w:bottom="\d+"/, 'w:bottom="1440"');
        zip.file('word/document.xml', docXml);

        // 2. Pastikan [Content_Types].xml mencantumkan footer1.xml
        let contentTypes = zip.file('[Content_Types].xml')?.asText() || '';
        if (!contentTypes.includes('footer1.xml')) {
          contentTypes = contentTypes.replace('</Types>', '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>');
          zip.file('[Content_Types].xml', contentTypes);
        }

        // 3. Pastikan word/_rels/document.xml.rels mencantumkan rIdFooter1
        let rels = zip.file('word/_rels/document.xml.rels')?.asText() || '';
        if (!rels.includes('rIdFooter1')) {
          rels = rels.replace('</Relationships>', '<Relationship Id="rIdFooter1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>');
          zip.file('word/_rels/document.xml.rels', rels);
        }

        // 4. Pastikan file word/footer1.xml terpasang rapi di catatan kaki halaman resmi
        let footerXml = zip.file('word/footer1.xml')?.asText();
        if (!footerXml || !footerXml.includes('{%qr_code}')) {
          footerXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" 
       xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" 
       xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" 
       xmlns:v="urn:schemas-microsoft-com:vml" 
       xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" 
       xmlns:w10="urn:schemas-microsoft-com:office:word" 
       xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml" 
       xmlns:w15="http://schemas.microsoft.com/office/word/2012/wordml" 
       xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" 
       xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
  <w:tbl>
    <w:tblPr>
      <w:tblW w:w="9026" w:type="dxa"/>
      <w:jc w:val="center"/>
      <w:tblBorders>
        <w:top w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>
        <w:left w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>
        <w:bottom w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>
        <w:right w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>
        <w:insideH w:val="none"/>
        <w:insideV w:val="single" w:sz="6" w:space="0" w:color="E2E8F0"/>
      </w:tblBorders>
      <w:tblCellMar>
        <w:top w:w="60" w:type="dxa"/>
        <w:left w:w="120" w:type="dxa"/>
        <w:bottom w:w="60" w:type="dxa"/>
        <w:right w:w="120" w:type="dxa"/>
      </w:tblCellMar>
    </w:tblPr>
    <w:tr>
      <w:trPr>
        <w:cantSplit/>
      </w:trPr>
      <w:tc>
        <w:tcPr>
          <w:tcW w:w="1500" w:type="dxa"/>
          <w:vAlign w:val="center"/>
          <w:shd w:val="clear" w:color="auto" w:fill="F8FAFC"/>
        </w:tcPr>
        <w:p>
          <w:pPr>
            <w:spacing w:after="0" w:before="0"/>
            <w:jc w:val="center"/>
          </w:pPr>
          <w:r>
            <w:t>{%qr_code}</w:t>
          </w:r>
        </w:p>
      </w:tc>
      <w:tc>
        <w:tcPr>
          <w:tcW w:w="7526" w:type="dxa"/>
          <w:vAlign w:val="center"/>
          <w:shd w:val="clear" w:color="auto" w:fill="F8FAFC"/>
        </w:tcPr>
        <w:p>
          <w:pPr>
            <w:spacing w:after="20" w:before="0"/>
          </w:pPr>
          <w:r>
            <w:rPr>
              <w:rFonts w:ascii="Arial" w:hAnsi="Arial"/>
              <w:b/>
              <w:sz w:val="17"/>
              <w:color w:val="1E293B"/>
            </w:rPr>
            <w:t>Catatan:</w:t>
          </w:r>
        </w:p>
        <w:p>
          <w:pPr>
            <w:spacing w:after="0" w:before="0"/>
          </w:pPr>
          <w:r>
            <w:rPr>
              <w:rFonts w:ascii="Arial" w:hAnsi="Arial"/>
              <w:i/>
              <w:sz w:val="16"/>
              <w:color w:val="475569"/>
            </w:rPr>
            <w:t>Pindai QR Code untuk melihat status dan perkembangan proses dokumen perizinan secara elektronik.</w:t>
          </w:r>
        </w:p>
      </w:tc>
    </w:tr>
  </w:tbl>
  <w:p>
    <w:pPr>
      <w:spacing w:after="0" w:before="0"/>
    </w:pPr>
  </w:p>
</w:ftr>`;
          zip.file('word/footer1.xml', footerXml);
        }

        const imageOptions = {
          centered: false,
          getImage: function(tagValue: string) {
            const base64Data = tagValue.startsWith('data:image/') ? tagValue.split(',')[1] : tagValue;
            return Buffer.from(base64Data, 'base64');
          },
          getSize: function() {
            return [60, 60];
          }
        };
        modules.push(new ImageModule(imageOptions));
        finalTemplateData.qr_code = qrBuffer.toString('base64');
      } catch (qrErr) {
        console.error('Error generating QR Code for perizinan tanda terima footer:', qrErr);
      }
    }

    if (stage === 'verifikasi-lapangan' && type === 'template_ba_verlap') {
      const verlapData = ekstra?.verlap_data || {};
      finalTemplateData.verlap_temuan = buildVerlapFindingLines(verlapData);
      finalTemplateData.verlap_foto_rows = pairVerlapPhotosForGrid(verlapData.fotos || []);

      const transparentPixel = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        'base64'
      );
      modules.push(
        new ImageModule({
          centered: true,
          getImage: async function (tagValue: string) {
            if (!tagValue || typeof tagValue !== 'string') return transparentPixel;
            if (tagValue.startsWith('data:image/')) {
              try {
                return Buffer.from(tagValue.split(',')[1] || tagValue, 'base64');
              } catch {
                return transparentPixel;
              }
            }
            let driveFileId = '';
            if (/^[a-zA-Z0-9_-]{25,55}$/.test(tagValue)) {
              driveFileId = tagValue;
            } else if (tagValue.includes('drive.google.com') || tagValue.includes('id=')) {
              const match = tagValue.match(/\/d\/([a-zA-Z0-9_-]+)/) || tagValue.match(/[?&]id=([a-zA-Z0-9_-]+)/);
              if (match && match[1]) driveFileId = match[1];
            }
            if (driveFileId) {
              try {
                const buf = await getFileBufferFromDrive(driveFileId);
                if (buf && buf.length > 0) return buf;
              } catch {
                try {
                  const resThumb = await fetch(`https://drive.google.com/thumbnail?id=${driveFileId}&sz=w800`);
                  if (resThumb.ok) return Buffer.from(await resThumb.arrayBuffer());
                } catch {}
              }
              return transparentPixel;
            }
            if (tagValue.startsWith('http://') || tagValue.startsWith('https://')) {
              try {
                const res = await fetch(tagValue);
                if (res.ok) return Buffer.from(await res.arrayBuffer());
              } catch {}
            }
            return transparentPixel;
          },
          getSize: function (_img: any, tagValue: string) {
            if (!tagValue) return [1, 1];
            return [220, 160];
          },
        })
      );
    }

    const docxtemplater = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
      modules,
      nullGetter: (part: any) => {
        return part.module ? "" : "-";
      }
    });

    // Replace empty strings with a dash so they render as "-" instead of blank space
    for (const key in finalTemplateData) {
      if (key !== 'qr_code' && key !== 'verlap_temuan' && key !== 'verlap_foto_rows') {
        if (finalTemplateData[key] === "" || finalTemplateData[key] === null || finalTemplateData[key] === undefined) {
          finalTemplateData[key] = "-";
        }
      }
    }

    await docxtemplater.renderAsync(finalTemplateData);

    const buf = docxtemplater.getZip().generate({
      type: 'nodebuffer',
      compression: 'DEFLATE',
    });

    const fileName = `${type}_${(doc.nama_kegiatan || 'kegiatan').replace(/\s+/g, '_')}_${(doc.nama_pemrakarsa || 'pemrakarsa').replace(/\s+/g, '_')}.docx`;

    // Upload to Google Drive
    try {
      const folderName = doc.nama_kegiatan || 'Dokumen Tanpa Nama Kegiatan';
      const fileUrl = await uploadFileToDrive(buf as Buffer, fileName, folderName);
      
      // Update DB with the URL
      const typeToColumnMap: Record<string, string> = {
        'checklist': 'file_checklist_url',
        'tanda_terima_registrasi': 'file_tanda_terima_url',
        'berita_acara': 'file_ba_word_url',
        'php': 'file_php_url',
        'tanda_terima_uji_admin': 'file_uji_admin_url',
        'template_ba_uji_admin': 'file_uji_admin_url',
        'template_ba_substansi': 'file_ba_substansi_url',
        'template_tanda_terima_perbaikan': 'file_penerimaan_url',
        'template_ba_pemeriksaan_revisi': 'file_php1_url',
      };
      
      const columnToUpdate = typeToUpdate(type, typeToColumnMap);
      if (columnToUpdate) {
        await supabase
          .from('dokumens')
          // @ts-ignore
          .update({ [columnToUpdate]: fileUrl })
          .eq('id', id);
      }
    } catch (uploadError) {
      console.error('Failed to upload to Google Drive:', uploadError);
    }

    // 4. Return the file as a response
    return new NextResponse(buf as any, {
      status: 200,
      headers: {
        'Content-Disposition': `attachment; filename="${type}_${(doc.nama_kegiatan || 'kegiatan').replace(/\\s+/g, '_')}_${(doc.nama_pemrakarsa || 'pemrakarsa').replace(/\\s+/g, '_')}.docx"`,
        'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      },
    });

  } catch (error: any) {
    console.error('Docx Generation Error:', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}

function typeToUpdate(type: string, map: Record<string, string>): string | undefined {
  return map[type];
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  const type = searchParams.get('type');
  const stage = searchParams.get('stage');
  const target_revisi = searchParams.get('target_revisi');
  
  if (!id || !type || !stage) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }

  // Reuse the exact same logic as POST by passing a fake request object
  const fakeRequest = new Request(request.url, {
    method: 'POST',
    body: JSON.stringify({ id, type, stage, target_revisi })
  });
  
  return POST(fakeRequest);
}
