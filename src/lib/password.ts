import crypto from 'crypto';

const SCRYPT_PREFIX = 'scrypt';
const KEY_LEN = 64;

/** Constant-time string comparison via SHA-256 digests (avoids length-based timing leaks). */
export function secureCompare(input: string, target: string): boolean {
  if (typeof input !== 'string' || typeof target !== 'string') return false;
  const hashInput = crypto.createHash('sha256').update(input, 'utf8').digest();
  const hashTarget = crypto.createHash('sha256').update(target, 'utf8').digest();
  return crypto.timingSafeEqual(hashInput, hashTarget);
}

/** Hashes a password using Node's built-in scrypt with a random 16-byte salt. */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, KEY_LEN).toString('hex');
  return `${SCRYPT_PREFIX}:${salt}:${derived}`;
}

export function isPasswordHashed(stored: string): boolean {
  return typeof stored === 'string' && stored.startsWith(`${SCRYPT_PREFIX}:`);
}

/** Verifies a password against either an `scrypt:<salt>:<hash>` value or a legacy plaintext value. */
export function verifyPassword(password: string, stored: string): boolean {
  if (typeof password !== 'string' || typeof stored !== 'string' || !stored) return false;
  if (isPasswordHashed(stored)) {
    const parts = stored.split(':');
    if (parts.length !== 3) return false;
    const [, salt, hashHex] = parts;
    if (!salt || !hashHex) return false;
    const expected = Buffer.from(hashHex, 'hex');
    const derived = crypto.scryptSync(password, salt, expected.length);
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }
  // Legacy plaintext compatibility: caller upgrades row to scrypt hash on login success.
  return secureCompare(password, stored);
}
