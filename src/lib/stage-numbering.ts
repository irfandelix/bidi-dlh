export interface ParsedSeqToken {
  base: number;
  suffix: number | null;
  token: string;
}

/**
 * Extracts the sequence token from a generated perizinan letter number such as:
 * - "600.4.5/001.1/17/BA.P.UKLUPL/2027"   -> { base: 1, suffix: null, token: "001" }
 * - "600.4.5/001.1.1/17/BA.P.UKLUPL/2027" -> { base: 1, suffix: 1, token: "001.1" }
 * - "600.4.5/190.2.12/17/RPD.AMDAL/2027"  -> { base: 190, suffix: 2, token: "190.2" }
 * Returns null if the string does not match the target year.
 */
export function extractSeqTokenForYear(
  nomor: string | null | undefined,
  targetYear: string
): ParsedSeqToken | null {
  if (!nomor || typeof nomor !== 'string') return null;
  const trimmed = nomor.trim();
  if (!trimmed.endsWith(`/${targetYear}`)) return null;
  const match = trimmed.match(/^600\.4\.5\/(\d+)(?:\.(\d+))?\.\d+\//);
  if (!match) return null;
  const base = parseInt(match[1], 10);
  if (!Number.isFinite(base) || base <= 0) return null;
  const suffix = match[2] !== undefined ? parseInt(match[2], 10) : null;
  const basePadded = String(base).padStart(3, '0');
  return {
    base,
    suffix: suffix !== null && Number.isFinite(suffix) ? suffix : null,
    token: suffix !== null ? `${basePadded}.${suffix}` : basePadded,
  };
}

/**
 * Resolves the sequence token following the document's register number (baseSeq).
 * - If the document already has a letter number for this year, reuses its token.
 * - If baseSeq is free in the target year, returns padded baseSeq (e.g. "001").
 * - If another document already uses baseSeq in the target year, appends ".1", ".2", etc.
 */
export function resolveRegisterSeqToken(
  baseSeq: number,
  existingNomors: Array<string | null | undefined>,
  targetYear: string,
  ownExistingNomor?: string | null
): string {
  const own = extractSeqTokenForYear(ownExistingNomor, targetYear);
  if (own) return own.token;

  const basePadded = String(baseSeq).padStart(3, '0');
  let baseTaken = false;
  let maxSuffix = 0;

  for (const nomor of existingNomors) {
    const parsed = extractSeqTokenForYear(nomor, targetYear);
    if (!parsed || parsed.base !== baseSeq) continue;
    if (parsed.suffix === null) {
      baseTaken = true;
    } else if (parsed.suffix > maxSuffix) {
      maxSuffix = parsed.suffix;
    }
  }

  if (!baseTaken && maxSuffix === 0) return basePadded;
  return `${basePadded}.${maxSuffix + 1}`;
}
