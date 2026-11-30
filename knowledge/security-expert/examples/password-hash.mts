// HISTORICAL: the shipped app uses Supabase Auth (ADR 0002/0003); kept as a reference for the pattern, not for this app.
// Worked example: hash and verify the owner/member password with scrypt.
// Follows OWASP Password Storage (scrypt N=2^15, r=8, p=3 minimum tier) — see ../docs/owasp-passwords-sessions-csrf.md
// Stored format: scrypt$<N>$<r>$<p>$<salt b64>$<hash b64>  (put it in ADMIN_PASSWORD_HASH, Functions scope, secret)
import { scrypt, randomBytes, timingSafeEqual } from "node:crypto";

const N = 2 ** 15, r = 8, p = 3, KEYLEN = 32;
// Node's default maxmem (32 MiB) is exactly 128*N*r; give headroom.
const MAXMEM = 128 * N * r * 2;

function scryptAsync(password: string, salt: Buffer, n: number, rr: number, pp: number): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, KEYLEN, { N: n, r: rr, p: pp, maxmem: MAXMEM }, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

export async function hashPassword(password: string): Promise<string> {
  if (password.length < 12) throw new Error("Password must be at least 12 characters");
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, N, r, p);
  return ["scrypt", N, r, p, salt.toString("base64"), key.toString("base64")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, n, rr, pp, saltB64, hashB64] = parts;
  const expected = Buffer.from(hashB64, "base64");
  const actual = await scryptAsync(password, Buffer.from(saltB64, "base64"), Number(n), Number(rr), Number(pp));
  // timingSafeEqual throws on length mismatch, so check length first (lengths are not secret).
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
