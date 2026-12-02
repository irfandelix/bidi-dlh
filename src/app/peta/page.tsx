'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';
import { 
  ArrowLeft, 
  Map as MapIcon, 
  MapPin, 
  Search, 
  Maximize2, 
  X, 
  Compass,
  AlertCircle
} from 'lucide-react';
import Script from 'next/script';
import LottieLoader from '@/components/LottieLoader';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('/')) {
    return escapeHtml(trimmed);
  }
  return null;
}

export default function PetaSebaranPage() {
  const supabase = createClient();
  const [lokasi, setLokasi] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Filter & Search states
  const [kategoriFilter, setKategoriFilter] = useState<'semua' | 'pengawasan' | 'perizinan' | 'pengaduan'>('semua');
  const [ketaatanFilter, setKetaatanFilter] = useState<'semua' | 'taat' | 'kurang_taat' | 'tidak_taat'>('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | number | null>(null);

  // Leaflet refs
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<any>(null);
  const markersLayerGroup = useRef<any>(null);
  const markersRef = useRef<{ [key: string]: any }>({});
  const [leafletLoaded, setLeafletLoaded] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  // 1. Fetch Data dari Database (Pengawasan, Perizinan, Pengaduan)
  useEffect(() => {
    const fetchLokasi = async () => {
      try {
        setLoading(true);

        // Fetch Pengawasan Lapangan
        const { data: pengawasanData, error: pengawasanError } = await supabase
          .from('pengawasan_lapangans')
          .select('id, nama_kegiatan, nama_pemrakarsa, lokasi_kegiatan, status_ketaatan, token, file_bap, latitude, longitude, kategori')
          .not('latitude', 'is', null)
          .not('longitude', 'is', null)
          .neq('latitude', '')
          .neq('longitude', '');

        if (pengawasanError) {
          console.warn('Pengawasan fetch error:', pengawasanError);
        }

        // Fetch Dokumens (Perizinan Terbit) via server API
        let dokumensData: any[] = [];
        try {
          const res = await fetch('/api/perizinan?mode=map');
          if (res.ok) {
            const { data } = await res.json();
            dokumensData = data || [];
          }
        } catch (e) {
          console.warn('Dokumens coords not ready:', e);
        }

        // Fetch Pengaduans (jika ada koordinat)
        let pengaduanData: any[] = [];
        try {
          const { data, error } = await supabase
            .from('pengaduans')
            .select('id, perihal, nama_pelapor, nama_terlapor, lokasi_aduan, token, latitude, longitude, kategori')
            .not('latitude', 'is', null)
            .not('longitude', 'is', null)
            .neq('latitude', '')
            .neq('longitude', '');
          if (!error && data) pengaduanData = data;
        } catch (e) {
          console.warn('Pengaduan coords not ready:', e);
        }

        const pengawasanList = (pengawasanData || []).map((item: any) => ({
          ...item,
          tipe: 'pengawasan',
          uniqueKey: `pengawasan-${item.id}`
        }));

        const perizinanList = (dokumensData || []).map((item: any) => ({
          ...item,
          tipe: 'perizinan',
          uniqueKey: `perizinan-${item.id}`
        }));

        const pengaduanList = (pengaduanData || []).map((item: any) => ({
          ...item,
          tipe: 'pengaduan',
          uniqueKey: `pengaduan-${item.id}`
        }));

        setLokasi([...pengawasanList, ...perizinanList, ...pengaduanList]);
        setFetchError(null);
      } catch (err) {
        console.error('Gagal memuat titik peta:', err);
        setFetchError('Gagal memuat data koordinat peta. Coba muat ulang halaman.');
      } finally {
        setLoading(false);
      }
    };

    fetchLokasi();
  }, []);

  // 2. Leaflet Script Ready Detection (Anti-Blank saat navigasi Next.js)
  useEffect(() => {
    if (typeof window !== 'undefined' && (window as any).L) {
      setLeafletLoaded(true);
    }
  }, []);

  // 3. Inisialisasi Peta Leaflet dengan Lifecycle Cleanup yang Aman
  useEffect(() => {
    if (!leafletLoaded || !mapContainerRef.current) return;
    const L = (window as any).L;
    if (!L) return;

    if (mapInstance.current) return;

    try {
      // Pusat Kabupaten Sragen [-7.4245, 111.0234]
      const map = L.map(mapContainerRef.current, {
        zoomControl: false,
        attributionControl: false
      }).setView([-7.4245, 111.0234], 11);

      // Custom Zoom Control di kanan atas
      L.control.zoom({ position: 'topright' }).addTo(map);

      // OpenStreetMap Tile Layer
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
      }).addTo(map);

      // LayerGroup untuk marker
      const layerGroup = L.layerGroup().addTo(map);
      markersLayerGroup.current = layerGroup;
      mapInstance.current = map;
      setMapReady(true);
    } catch (err) {
      console.error('Gagal menginisialisasi Leaflet Map:', err);
    }

    return () => {
      if (mapInstance.current) {
        mapInstance.current.remove();
        mapInstance.current = null;
        markersLayerGroup.current = null;
        setMapReady(false);
      }
    };
  }, [leafletLoaded]);

  // 4. Perhitungan Metrik Statistik
  const metrics = useMemo(() => {
    const total = lokasi.length;
    const pengawasan = lokasi.filter(l => l.tipe === 'pengawasan').length;
    const perizinan = lokasi.filter(l => l.tipe === 'perizinan').length;
    const pengaduan = lokasi.filter(l => l.tipe === 'pengaduan').length;

    const taat = lokasi.filter(l => l.tipe === 'pengawasan' && l.status_ketaatan === 'Taat').length;
    const kurangTaat = lokasi.filter(l => l.tipe === 'pengawasan' && (l.status_ketaatan === 'Kurang Taat' || l.status_ketaatan === 'Taat Bersyarat')).length;
    const tidakTaat = lokasi.filter(l => l.tipe === 'pengawasan' && l.status_ketaatan === 'Tidak Taat').length;

    return { total, pengawasan, perizinan, pengaduan, taat, kurangTaat, tidakTaat };
  }, [lokasi]);

  // 5. Data yang Difilter & Dicari
  const filteredLokasi = useMemo(() => {
    return lokasi.filter(item => {
      // Filter Kategori/Modul
      if (kategoriFilter !== 'semua' && item.tipe !== kategoriFilter) {
        return false;
      }

      // Filter Ketaatan (hanya aktif jika pengawasan)
      if (ketaatanFilter !== 'semua' && item.tipe === 'pengawasan') {
        if (ketaatanFilter === 'taat' && item.status_ketaatan !== 'Taat') return false;
        if (ketaatanFilter === 'kurang_taat' && item.status_ketaatan !== 'Kurang Taat' && item.status_ketaatan !== 'Taat Bersyarat') return false;
        if (ketaatanFilter === 'tidak_taat' && item.status_ketaatan !== 'Tidak Taat') return false;
      }

      // Filter Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const nama = (item.nama_kegiatan || item.perihal || '').toLowerCase();
        const pemrakarsa = (item.nama_pemrakarsa || item.nama_pelapor || '').toLowerCase();
        const terlapor = (item.nama_terlapor || '').toLowerCase();
        const lokasiText = (item.lokasi_kegiatan || item.lokasi_aduan || '').toLowerCase();
        const token = (item.token || '').toLowerCase();
        const kategori = (item.kategori || '').toLowerCase();

        return (
          nama.includes(q) ||
          pemrakarsa.includes(q) ||
          terlapor.includes(q) ||
          lokasiText.includes(q) ||
          token.includes(q) ||
          kategori.includes(q)
        );
      }

      return true;
    });
  }, [lokasi, kategoriFilter, ketaatanFilter, searchQuery]);

  // 6. Sinkronisasi Markers ke Leaflet saat Filter/Data Berubah
  useEffect(() => {
    if (!mapReady || !mapInstance.current || !markersLayerGroup.current) return;
    const L = (window as any).L;
    if (!L) return;

    markersLayerGroup.current.clearLayers();
    markersRef.current = {};

    filteredLokasi.forEach(item => {
      const lat = parseFloat(item.latitude);
      const lng = parseFloat(item.longitude);

      if (isNaN(lat) || isNaN(lng)) return;

      let markerColor = '#64748b';
      let badgeLabel = 'Pengawasan';

      if (item.tipe === 'pengawasan') {
        if (item.status_ketaatan === 'Taat') {
          markerColor = '#10b981';
          badgeLabel = 'Taat';
        } else if (item.status_ketaatan === 'Kurang Taat' || item.status_ketaatan === 'Taat Bersyarat') {
          markerColor = '#f59e0b';
          badgeLabel = 'Kurang Taat';
        } else if (item.status_ketaatan === 'Tidak Taat') {
          markerColor = '#ef4444';
          badgeLabel = 'Tidak Taat';
        } else {
          markerColor = '#94a3b8';
          badgeLabel = 'Belum Dinilai';
        }
      } else if (item.tipe === 'perizinan') {
        markerColor = '#10b981';
        badgeLabel = 'Perizinan Terbit';
      } else if (item.tipe === 'pengaduan') {
        markerColor = '#f97316';
        badgeLabel = 'Pengaduan';
      }

      const customIcon = L.divIcon({
        className: 'custom-pin-marker',
        html: `
          <div style="
            background-color: ${markerColor};
            width: 18px;
            height: 18px;
            border-radius: 50%;
            border: 3px solid #ffffff;
            box-shadow: 0 3px 6px rgba(0,0,0,0.35);
          "></div>
        `,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
        popupAnchor: [0, -11]
      });

      const gmapsUrl = `https://www.google.com/maps?q=${lat},${lng}`;
      const safeTitle = escapeHtml(item.nama_kegiatan || item.perihal || 'Kegiatan Tanpa Judul');
      const safeLokasi = escapeHtml(item.lokasi_kegiatan || item.lokasi_aduan || 'Lokasi tidak dicantumkan');
      const safeToken = item.token ? escapeHtml(item.token) : '';
      const safePemrakarsa = item.nama_pemrakarsa ? escapeHtml(item.nama_pemrakarsa) : '';
      const safePelapor = item.nama_pelapor ? escapeHtml(item.nama_pelapor) : '';
      const safeBapUrl = safeUrl(item.file_bap);

      const popupHtml = `
        <div style="font-family: inherit; width: 245px; padding: 2px;">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 6px;">
            <span style="font-size: 11px; font-weight: 700; background: ${markerColor}20; color: ${markerColor}; padding: 2px 8px; border-radius: 9999px; border: 1px solid ${markerColor}40;">
              ${escapeHtml(badgeLabel)}
            </span>
            ${safeToken ? `<span style="font-size: 11px; font-family: monospace; font-weight: 700; color: #475569; font-variant-numeric: tabular-nums;">${safeToken}</span>` : ''}
          </div>

          <h4 style="font-size: 13px; font-weight: 800; color: #0f172a; margin: 0 0 4px 0; line-height: 1.35;">
            ${safeTitle}
          </h4>

          <p style="font-size: 12px; font-weight: 500; color: #475569; margin: 0 0 8px 0; line-height: 1.35;">
            📍 ${safeLokasi}
          </p>

          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px; margin-bottom: 8px; font-size: 12px; line-height: 1.4;">
            ${safePemrakarsa ? `<div style="margin-bottom: 3px; color: #475569;"><strong>Pemrakarsa:</strong> <span style="color: #0f172a;">${safePemrakarsa}</span></div>` : ''}
            ${safePelapor ? `<div style="margin-bottom: 3px; color: #475569;"><strong>Pelapor:</strong> <span style="color: #0f172a;">${safePelapor}</span></div>` : ''}
            <div style="color: #475569;"><strong>Koordinat:</strong> <span style="font-family: monospace; color: #0f172a; font-variant-numeric: tabular-nums;">${lat.toFixed(5)}, ${lng.toFixed(5)}</span></div>
          </div>

          <div style="display: flex; gap: 6px; flex-direction: column;">
            <a href="${gmapsUrl}" target="_blank" rel="noopener noreferrer" style="
              display: flex;
              align-items: center;
              justify-content: center;
              gap: 4px;
              background: #0f172a;
              color: #ffffff;
              font-weight: 700;
              font-size: 12px;
              text-decoration: none;
              padding: 8px 10px;
              border-radius: 8px;
              text-align: center;
            ">
              🧭 Buka di Google Maps
            </a>

            ${safeBapUrl ? `
              <a href="${safeBapUrl}" target="_blank" rel="noopener noreferrer" style="
                display: block;
                background: #059669;
                color: #ffffff;
                font-weight: 700;
                font-size: 12px;
                text-decoration: none;
                padding: 8px 10px;
                border-radius: 8px;
                text-align: center;
              ">
                📄 Unduh Dokumen BAP
              </a>
            ` : ''}

            ${item.tipe === 'perizinan' ? `
              <a href="/perizinan/arsip/${escapeHtml(item.id)}" target="_blank" rel="noopener noreferrer" style="
                display: block;
                background: #059669;
                color: #ffffff;
                font-weight: 700;
                font-size: 12px;
                text-decoration: none;
                padding: 8px 10px;
                border-radius: 8px;
                text-align: center;
              ">
                📂 Buka Arsip Perizinan
              </a>
            ` : ''}

            ${item.tipe === 'pengaduan' ? `
              <a href="/pengaduan/detail/${escapeHtml(item.id)}" target="_blank" rel="noopener noreferrer" style="
                display: block;
                background: #ea580c;
                color: #ffffff;
                font-weight: 700;
                font-size: 12px;
                text-decoration: none;
                padding: 8px 10px;
                border-radius: 8px;
                text-align: center;
              ">
                🔍 Detail Pengaduan
              </a>
            ` : ''}
          </div>
        </div>
      `;

      const marker = L.marker([lat, lng], { icon: customIcon })
        .addTo(markersLayerGroup.current)
        .bindPopup(popupHtml);

      markersRef.current[item.uniqueKey] = marker;
    });
  }, [filteredLokasi, mapReady]);

  // Helper Fit All Bounds
  const handleFitAllBounds = () => {
    if (!mapInstance.current || filteredLokasi.length === 0) return;
    const L = (window as any).L;
    if (!L) return;

    const coords = filteredLokasi
      .map(item => [parseFloat(item.latitude), parseFloat(item.longitude)])
      .filter(([lat, lng]) => !isNaN(lat) && !isNaN(lng));

    if (coords.length > 0) {
      const bounds = L.latLngBounds(coords);
      mapInstance.current.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
    }
  };

  // Helper Fokus ke Salah Satu Titik dari Sidebar
  const handleFocusItem = (item: any) => {
    const lat = parseFloat(item.latitude);
    const lng = parseFloat(item.longitude);
    if (isNaN(lat) || isNaN(lng)) return;

    setSelectedId(item.uniqueKey);

    if (mapInstance.current) {
      mapInstance.current.flyTo([lat, lng], 15, { duration: 0.8 });
      const marker = markersRef.current[item.uniqueKey];
      if (marker) {
        marker.openPopup();
      }
    }
  };

  return (
    <div className="h-full w-full flex-1 flex flex-col p-3 sm:p-4 lg:p-5 min-h-0 overflow-y-auto lg:overflow-hidden">
      
      {/* Leaflet Stylesheet & Script */}
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      <Script 
        src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" 
        strategy="afterInteractive" 
        onLoad={() => setLeafletLoaded(true)} 
      />

      {/* Custom Styles */}
      <style dangerouslySetInnerHTML={{__html: `
        .leaflet-popup-content-wrapper {
          border-radius: 14px;
          border: 1px solid #cbd5e1;
          box-shadow: 0 15px 25px -5px rgba(0, 0, 0, 0.1);
          padding: 4px;
        }
        .leaflet-popup-content {
          margin: 8px 10px;
          line-height: 1.4;
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 5px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #f1f5f9;
          border-radius: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #cbd5e1;
          border-radius: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #94a3b8;
        }
      `}} />

      {/* TOP HEADER (Sleek & Compact) */}
      <div className="flex items-center justify-between gap-3 shrink-0 mb-3">
        
        {/* Tombol Kembali & Judul */}
        <div className="flex items-center gap-3 min-w-0">
          <Link 
            href="/" 
            aria-label="Kembali ke Beranda"
            className="w-11 h-11 rounded-xl bg-white text-slate-700 border border-slate-200 flex items-center justify-center shadow-xs hover:bg-slate-50 hover:text-slate-900 transition-colors shrink-0"
            title="Kembali ke Beranda"
          >
            <ArrowLeft size={18} />
          </Link>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <MapIcon size={20} />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-black tracking-tight text-slate-900 truncate">
                Peta Sebaran Ketaatan & Titik Lokasi
              </h1>
              <p className="text-xs font-medium text-slate-600 truncate">
                Kabupaten Sragen • Pengawasan, Perizinan, dan Pengaduan
              </p>
            </div>
          </div>
        </div>

        {/* Tombol Aksi Header */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleFitAllBounds}
            aria-label="Fokuskan peta ke seluruh titik yang ada"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[42px] bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs rounded-xl border border-slate-200 shadow-xs transition-colors"
            title="Fokuskan peta ke seluruh titik yang ada"
          >
            <Maximize2 size={14} />
            <span className="hidden sm:inline">Fokus Seluruh Titik</span>
          </button>
        </div>
      </div>

      {fetchError && (
        <div
          role="alert"
          className="mb-3 shrink-0 flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold"
        >
          <AlertCircle size={16} className="text-rose-600 shrink-0" />
          <span>{fetchError}</span>
        </div>
      )}

      {/* MAIN CONTAINER: SIDEBAR + MAP */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4 lg:overflow-hidden">
        
        {/* SIDEBAR FILTER & DAFTAR TITIK (Col 1-4) */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-3xl p-3.5 sm:p-4 shadow-sm flex flex-col min-h-[420px] lg:min-h-0 lg:h-full lg:overflow-hidden">
          
          {/* Top Controls: Metrik + Filter + Search (Shrink-0) */}
          <div className="shrink-0 space-y-2.5 mb-2">
            
            {/* Metrik Mini Ketaatan */}
            <div className="grid grid-cols-3 gap-1.5">
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl py-1.5 px-2 text-center">
                <span className="text-xs font-bold text-emerald-700 block">Taat</span>
                <span className="text-sm font-black text-emerald-800 tabular-nums">{metrics.taat}</span>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl py-1.5 px-2 text-center">
                <span className="text-xs font-bold text-amber-700 block">Kurang Taat</span>
                <span className="text-sm font-black text-amber-800 tabular-nums">{metrics.kurangTaat}</span>
              </div>
              <div className="bg-rose-50 border border-rose-200 rounded-xl py-1.5 px-2 text-center">
                <span className="text-xs font-bold text-rose-700 block">Tidak Taat</span>
                <span className="text-sm font-black text-rose-800 tabular-nums">{metrics.tidakTaat}</span>
              </div>
            </div>

            {/* Filter Modul Tabs */}
            <div>
              <span className="text-xs font-bold text-slate-500 block mb-1">
                Sumber Modul
              </span>
              <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setKategoriFilter('semua')}
                  className={`py-2 px-1.5 min-h-[38px] rounded-lg text-xs font-bold tabular-nums transition-colors ${
                    kategoriFilter === 'semua' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Semua ({metrics.total})
                </button>
                <button
                  type="button"
                  onClick={() => setKategoriFilter('pengawasan')}
                  className={`py-2 px-1.5 min-h-[38px] rounded-lg text-xs font-bold tabular-nums transition-colors ${
                    kategoriFilter === 'pengawasan' ? 'bg-sky-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Was ({metrics.pengawasan})
                </button>
                <button
                  type="button"
                  onClick={() => setKategoriFilter('perizinan')}
                  className={`py-2 px-1.5 min-h-[38px] rounded-lg text-xs font-bold tabular-nums transition-colors ${
                    kategoriFilter === 'perizinan' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Izin ({metrics.perizinan})
                </button>
                <button
                  type="button"
                  onClick={() => setKategoriFilter('pengaduan')}
                  className={`py-2 px-1.5 min-h-[38px] rounded-lg text-xs font-bold tabular-nums transition-colors ${
                    kategoriFilter === 'pengaduan' ? 'bg-orange-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Aduan ({metrics.pengaduan})
                </button>
              </div>
            </div>

            {/* Sub-Filter Ketaatan */}
            {(kategoriFilter === 'semua' || kategoriFilter === 'pengawasan') && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => setKetaatanFilter('semua')}
                  className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-bold border shrink-0 transition-colors ${
                    ketaatanFilter === 'semua' ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Semua
                </button>
                <button
                  type="button"
                  onClick={() => setKetaatanFilter('taat')}
                  className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-bold border shrink-0 transition-colors ${
                    ketaatanFilter === 'taat' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                  }`}
                >
                  Taat
                </button>
                <button
                  type="button"
                  onClick={() => setKetaatanFilter('kurang_taat')}
                  className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-bold border shrink-0 transition-colors ${
                    ketaatanFilter === 'kurang_taat' ? 'bg-amber-500 text-white border-amber-500' : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                  }`}
                >
                  Kurang
                </button>
                <button
                  type="button"
                  onClick={() => setKetaatanFilter('tidak_taat')}
                  className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-bold border shrink-0 transition-colors ${
                    ketaatanFilter === 'tidak_taat' ? 'bg-rose-600 text-white border-rose-600' : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
                  }`}
                >
                  Tidak
                </button>
              </div>
            )}

            {/* Search Input */}
            <div className="relative">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari usaha, kegiatan, lokasi..."
                aria-label="Cari titik lokasi"
                className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-xs font-semibold rounded-xl pl-9 pr-10 py-2.5 min-h-[42px] focus:bg-white focus:border-sky-500 focus:ring-2 focus:ring-sky-100 outline-none transition-all placeholder:text-slate-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors"
                >
                  <X size={14} />
                </button>
              )}
            </div>

          </div>

          {/* List Section: Flex-1 Min-h-0 with Internal Scrollbar */}
          <div className="flex-1 min-h-0 flex flex-col border-t border-slate-100 pt-2.5 overflow-hidden">
            <div className="flex items-center justify-between mb-2 shrink-0">
              <span className="text-xs font-bold text-slate-700 tabular-nums">
                Titik Terpilih ({filteredLokasi.length})
              </span>
              <span className="text-xs font-medium text-slate-500">Klik untuk fokus</span>
            </div>

            <div className="flex-1 min-h-[220px] lg:min-h-0 overflow-y-auto space-y-2 pr-1.5 custom-scrollbar">
              {loading ? (
                <div className="text-center py-8">
                  <LottieLoader size={60} text="MEMUAT KOORDINAT..." />
                </div>
              ) : filteredLokasi.length === 0 ? (
                <div className="p-6 text-center bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl space-y-1.5">
                  <MapPin size={20} className="mx-auto text-slate-400" />
                  <p className="text-xs font-bold text-slate-700">Tidak ada titik yang cocok</p>
                  <p className="text-xs text-slate-500 font-medium">
                    {searchQuery ? 'Coba ubah kata kunci pencarian.' : 'Belum ada data koordinat pada filter ini.'}
                  </p>
                </div>
              ) : (
                filteredLokasi.map((item) => {
                  const isSelected = selectedId === item.uniqueKey;
                  let colorClass = 'bg-slate-400';
                  let statusText = 'Belum Dinilai';

                  if (item.tipe === 'pengawasan') {
                    if (item.status_ketaatan === 'Taat') {
                      colorClass = 'bg-emerald-500';
                      statusText = 'Taat';
                    } else if (item.status_ketaatan === 'Kurang Taat' || item.status_ketaatan === 'Taat Bersyarat') {
                      colorClass = 'bg-amber-500';
                      statusText = 'Kurang Taat';
                    } else if (item.status_ketaatan === 'Tidak Taat') {
                      colorClass = 'bg-rose-500';
                      statusText = 'Tidak Taat';
                    }
                  } else if (item.tipe === 'perizinan') {
                    colorClass = 'bg-emerald-500';
                    statusText = 'Perizinan';
                  } else if (item.tipe === 'pengaduan') {
                    colorClass = 'bg-orange-500';
                    statusText = 'Aduan';
                  }

                  return (
                    <button
                      type="button"
                      key={item.uniqueKey}
                      onClick={() => handleFocusItem(item)}
                      className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-sky-600 bg-sky-50/70 shadow-xs'
                          : 'border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <span className={`w-2.5 h-2.5 rounded-full ${colorClass} border border-white shadow-xs shrink-0 mt-1`}></span>
                        <div className="flex-1 min-w-0">
                          <h2 className="text-xs font-bold text-slate-900 truncate leading-snug">
                            {item.nama_kegiatan || item.perihal || 'Kegiatan Tanpa Judul'}
                          </h2>
                          <p className="text-xs font-medium text-slate-500 truncate mt-0.5">
                            📍 {item.lokasi_kegiatan || item.lokasi_aduan || 'Lokasi belum dicantumkan'}
                          </p>
                          <div className="flex items-center justify-between mt-1.5 pt-1.5 border-t border-slate-100 text-xs font-semibold">
                            <span className="text-slate-500 font-mono">{item.kategori || item.tipe}</span>
                            <span className="font-bold text-slate-700">{statusText}</span>
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

        </div>

        {/* MAP CONTAINER (Col 5-12) */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-3xl p-2 sm:p-2.5 shadow-sm flex flex-col min-h-[420px] lg:min-h-0 lg:h-full relative overflow-hidden">
          
          {/* Petunjuk Floating Atas */}
          <div className="absolute top-4 left-4 z-[400] bg-white/95 border border-slate-200 px-3 py-1.5 rounded-xl shadow-sm pointer-events-none hidden sm:flex items-center gap-2 text-xs font-semibold text-slate-700">
            <Compass size={14} className="text-sky-600" />
            <span>Klik titik untuk membuka rincian & rute Google Maps</span>
          </div>

          {/* Wadah Peta Leaflet (100% Height & Flex) */}
          <div 
            ref={mapContainerRef} 
            id="map" 
            className="w-full h-full flex-1 min-h-[380px] lg:min-h-0 rounded-2xl z-0 overflow-hidden bg-slate-100"
          ></div>

        </div>

      </div>

    </div>
  );
}
