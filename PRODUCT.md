# BIDI DLH — Product Context

## Purpose
Web portal internal dan pelacakan publik untuk Dinas Lingkungan Hidup (DLH) Kabupaten Sragen (`https://bididlh.vercel.app`), yang mengelola empat alur kerja utama:
1. **Perizinan Lingkungan (`/perizinan/*`)**: Registrasi berkas (MPP & Amdalnet), Uji Administrasi, Verifikasi Lapangan, Pemeriksaan Substansi, Pengembalian/Penerimaan Perbaikan, Revisi, Finalisasi SK/RPD, Jilidan, Arsip, dan Pelacakan Publik via QR (`/perizinan/arus/[id]`).
2. **Pengawasan Lapangan (`/pengawasan/*`)**: Pembuatan agenda pengawasan, token petugas lapangan, pengisian Berita Acara Pemeriksaan (BAP), penilaian ketaatan, nota dinas, dan arsip dokumen.
3. **Pengaduan Masyarakat (`/pengaduan/*`)**: Penerimaan aduan, token verifikasi lapangan, tindak lanjut, dan halaman hasil publik (`/pengaduan/hasil/[token]`).
4. **Hotline WhatsApp, Peta Sebaran & Arsip (`/hotline`, `/peta`, `/arsip/*`)**: Dashboard chat WhatsApp terintegrasi, peta sebaran lokasi Leaflet, serta arsip surat masuk, surat keluar, nota dinas, dan kegiatan bidang.

## Audience & Usage Scene
- Petugas DLH & MPP (desktop kantor dan tablet/HP lapangan) dalam mode **Operate** yang mengutamakan kejelasan status, kecepatan input, dan hasil cetak dokumen Word/PDF yang rapi.
- Masyarakat / pemohon izin untuk melacak progres dokumen lewat QR code.
