export type VerlapSubmitMode = 'dokumentasi' | 'verlap_draft' | 'final';

export interface VerlapPhotoItem {
  url: string;
  keterangan: string;
}

export interface VerlapRoleAssignment {
  id?: number;
  nama: string;
  role: 'dokumentasi' | 'verlap_paraf' | 'lengkap';
}

export interface VerlapPerizinanData {
  penugasan_role?: VerlapRoleAssignment[];
  latitude?: number | null;
  longitude?: number | null;
  fotos?: VerlapPhotoItem[];
  luas_bangunan?: string;
  luas_tanah?: string;
  status_operasional?: string;
  batas_utara?: string;
  batas_timur?: string;
  batas_selatan?: string;
  batas_barat?: string;
  poin_temuan?: string[];
  ttd_tim?: string;
  dokumentasi_submitted_at?: string | null;
  verlap_submitted_at?: string | null;
  is_final_verlap?: boolean;
}

export function safeParseHuaObject(raw: any): Record<string, any> {
  if (!raw) return {};
  if (typeof raw === 'object' && !Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}

export function dedupeVerlapPhotos(
  existing: VerlapPhotoItem[] = [],
  incoming: VerlapPhotoItem[] = []
): VerlapPhotoItem[] {
  const byUrl = new Map<string, VerlapPhotoItem>();
  for (const item of [...existing, ...incoming]) {
    const url = String(item?.url || '').trim();
    if (!url) continue;
    byUrl.set(url, {
      url,
      keterangan: String(item?.keterangan || '').trim() || 'Dokumentasi Verifikasi Lapangan',
    });
  }
  return Array.from(byUrl.values());
}

export function mergeVerlapIntoPenandatanganHua(
  existingHuaRaw: any,
  incomingVerlap: Partial<VerlapPerizinanData> = {},
  submitMode: VerlapSubmitMode = 'final',
  nowIso: string = new Date().toISOString()
): Record<string, any> {
  const baseHua = safeParseHuaObject(existingHuaRaw);
  const prev: VerlapPerizinanData =
    baseHua.verlap_data && typeof baseHua.verlap_data === 'object' ? baseHua.verlap_data : {};

  const mergedFotos = dedupeVerlapPhotos(prev.fotos || [], incomingVerlap.fotos || []);
  const nextLat = incomingVerlap.latitude ?? prev.latitude ?? null;
  const nextLng = incomingVerlap.longitude ?? prev.longitude ?? null;

  if (submitMode === 'dokumentasi') {
    return {
      ...baseHua,
      verlap_data: {
        ...prev,
        latitude: nextLat,
        longitude: nextLng,
        fotos: mergedFotos,
        dokumentasi_submitted_at: mergedFotos.length > 0 ? nowIso : prev.dokumentasi_submitted_at || null,
        is_final_verlap: Boolean(prev.is_final_verlap),
      },
    };
  }

  const cleanTemuan = Array.isArray(incomingVerlap.poin_temuan)
    ? incomingVerlap.poin_temuan.map((s) => String(s || '').trim()).filter(Boolean)
    : prev.poin_temuan || [];

  const mergedVerlap: VerlapPerizinanData = {
    ...prev,
    penugasan_role:
      Array.isArray(incomingVerlap.penugasan_role) && incomingVerlap.penugasan_role.length > 0
        ? incomingVerlap.penugasan_role
        : prev.penugasan_role || [],
    latitude: nextLat,
    longitude: nextLng,
    fotos: mergedFotos,
    luas_bangunan: incomingVerlap.luas_bangunan ?? prev.luas_bangunan ?? '',
    luas_tanah: incomingVerlap.luas_tanah ?? prev.luas_tanah ?? '',
    status_operasional: incomingVerlap.status_operasional ?? prev.status_operasional ?? '',
    batas_utara: incomingVerlap.batas_utara ?? prev.batas_utara ?? '',
    batas_timur: incomingVerlap.batas_timur ?? prev.batas_timur ?? '',
    batas_selatan: incomingVerlap.batas_selatan ?? prev.batas_selatan ?? '',
    batas_barat: incomingVerlap.batas_barat ?? prev.batas_barat ?? '',
    poin_temuan: cleanTemuan,
    verlap_submitted_at: nowIso,
    dokumentasi_submitted_at:
      prev.dokumentasi_submitted_at || (mergedFotos.length > 0 ? nowIso : null),
    ttd_tim: submitMode === 'final' ? incomingVerlap.ttd_tim || prev.ttd_tim || '' : prev.ttd_tim || '',
    is_final_verlap: submitMode === 'final' ? true : Boolean(prev.is_final_verlap),
  };

  return {
    ...baseHua,
    verlap_data: mergedVerlap,
  };
}

export function buildVerlapFindingLines(v?: VerlapPerizinanData | null): Array<{ teks: string }> {
  if (!v) return [];
  const lines: string[] = [];

  const lb = String(v.luas_bangunan || '').trim();
  const lt = String(v.luas_tanah || '').trim();
  if (lb || lt) {
    const parts: string[] = [];
    if (lb) parts.push(`Luas Bangunan adalah ${lb} m2`);
    if (lt) parts.push(`Luas Tanah menurut PKKPR adalah ${lt} m2`);
    lines.push(parts.join(' dan '));
  }

  const statusOp = String(v.status_operasional || '').trim();
  if (statusOp) {
    lines.push(`Status Operasional: ${statusOp}`);
  }

  const u = String(v.batas_utara || '').trim();
  const t = String(v.batas_timur || '').trim();
  const s = String(v.batas_selatan || '').trim();
  const b = String(v.batas_barat || '').trim();
  if (u || t || s || b) {
    lines.push(
      `Sekeliling dari lokasi kegiatan: Utara: ${u || '-'} | Timur: ${t || '-'} | Selatan: ${s || '-'} | Barat: ${b || '-'}`
    );
  }

  for (const item of v.poin_temuan || []) {
    const clean = String(item || '').trim();
    if (clean) lines.push(clean);
  }

  if (v.latitude != null && v.longitude != null) {
    lines.push(`Titik Koordinat GPS: ${v.latitude}, ${v.longitude}`);
  }

  return lines.map((teks) => ({ teks }));
}

export interface VerlapPhotoGridRow {
  left_url: string;
  left_ket: string;
  right_url: string;
  right_ket: string;
}

export function pairVerlapPhotosForGrid(fotos: VerlapPhotoItem[] = []): VerlapPhotoGridRow[] {
  const valid = (fotos || []).filter((f) => String(f?.url || '').trim().length > 0);
  const rows: VerlapPhotoGridRow[] = [];
  for (let i = 0; i < valid.length; i += 2) {
    const left = valid[i];
    const right = valid[i + 1];
    rows.push({
      left_url: left.url,
      left_ket: left.keterangan || `Foto ${i + 1}`,
      right_url: right ? right.url : '',
      right_ket: right ? right.keterangan || `Foto ${i + 2}` : '',
    });
  }
  return rows;
}
