import { test } from "node:test";
import assert from "node:assert/strict";
import { hashPassword, verifyPassword } from "./password-hash.mts";

test("correct password verifies, wrong one does not", async () => {
  const stored = await hashPassword("correct horse battery staple");
  assert.match(stored, /^scrypt\$32768\$8\$3\$/);
  assert.equal(await verifyPassword("correct horse battery staple", stored), true);
  assert.equal(await verifyPassword("correct horse battery stapl", stored), false);
});

test("same password gets a different salt each time", async () => {
  const a = await hashPassword("another long passphrase");
  const b = await hashPassword("another long passphrase");
  assert.notEqual(a, b);
});

test("malformed stored hash is rejected, not thrown", async () => {
  assert.equal(await verifyPassword("whatever-password", "plaintext"), false);
});

test("short passwords are refused at hashing time", async () => {
  await assert.rejects(hashPassword("short"));
});
