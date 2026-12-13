import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';
import type { IPasswordHasher } from '../../application/ports';

const KEY_LENGTH = 64;
const SALT_BYTES = 16;
const FORMAT_PREFIX = 'scrypt';

function deriveKey(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, KEY_LENGTH, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

/** OWASP-compliant password hasher using Node.js native scrypt and constant-time comparison. */
export class ScryptPasswordHasher implements IPasswordHasher {
  async hash(plain: string): Promise<string> {
    const salt = randomBytes(SALT_BYTES).toString('hex');
    const derived = await deriveKey(plain, salt);
    return `${FORMAT_PREFIX}$${salt}$${derived.toString('hex')}`;
  }

  async verify(plain: string, storedHash: string): Promise<boolean> {
    const parts = storedHash.split('$');
    if (parts.length !== 3 || parts[0] !== FORMAT_PREFIX) {
      return false;
    }

    const [, salt, expectedHex] = parts;
    if (!salt || !expectedHex) {
      return false;
    }

    const expected = Buffer.from(expectedHex, 'hex');
    const actual = await deriveKey(plain, salt);
    if (actual.length !== expected.length) {
      return false;
    }

    return timingSafeEqual(actual, expected);
  }
}
