/**
 * Extracts the numeric sequence from a generated perizinan letter number such as:
 * "600.4.5/012.1/17/BA.P.UKLUPL/2027" -> 12
 * Returns null if the string does not match the target year.
 */
export function extractSeqForYear(nomor: string | null | undefined, targetYear: string): number | null {
  if (!nomor || typeof nomor !== 'string') return null;
  const trimmed = nomor.trim();
  if (!trimmed.endsWith(`/${targetYear}`)) return null;
  const match = trimmed.match(/^600\.4\.5\/(\d+)\.\d+\//);
  if (!match) return null;
  const parsed = parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Computes the next independent sequence number (starting at 1) for a target year
 * across all existing letter numbers in that stage.
 */
export function computeNextSeqForYear(
  existingNomors: Array<string | null | undefined>,
  targetYear: string
): number {
  let maxSeq = 0;
  for (const nomor of existingNomors) {
    const seq = extractSeqForYear(nomor, targetYear);
    if (seq !== null && seq > maxSeq) maxSeq = seq;
  }
  return maxSeq + 1;
}
