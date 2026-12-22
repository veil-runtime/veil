// Package-owned qualification for host-anchored Ed25519 verification.
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';

const requireFromRoot = createRequire(resolve(process.cwd(), 'package.json'));
const { createSigner, verifySignature } = requireFromRoot('./packages/runtime-signing/index.js') as any;

test('Ed25519 signing uses host trust anchors and supports historical revocation', () => {
  const keys = generateKeyPairSync('ed25519');
  const privateKey = keys.privateKey.export({ format: 'pem', type: 'pkcs8' });
  const publicKey = keys.publicKey.export({ format: 'pem', type: 'spki' });
  const signer = createSigner({ keyId: 'key-1', privateKey, owner: 'host', purpose: 'evidence-checkpoint' });
  const envelope = signer.sign('hash-1', '2026-12-21T00:00:00.000Z');
  const anchor = { publicKey, revokedAt: '2026-12-22T00:00:00.000Z' };
  const current = verifySignature('hash-1', envelope, { 'key-1': anchor }, { now: '2026-12-21T12:00:00.000Z' });
  assert.equal(current.status, 'valid-current');
  assert.equal(current.valid, true);
  assert.equal(current.currentlyTrusted, true);
  const revoked = verifySignature('hash-1', envelope, { 'key-1': anchor }, { now: '2026-12-23T00:00:00.000Z' });
  assert.equal(revoked.status, 'valid-historical-currently-revoked');
  assert.equal(revoked.valid, false);
  assert.equal(revoked.historicallyValid, true);
  assert.equal(revoked.currentlyTrusted, false);
  assert.equal(verifySignature('tampered', envelope, { 'key-1': anchor }).valid, false);
  assert.equal(verifySignature('hash-1', envelope, {}).status, 'unknown-key');
});

test('deactivated keys keep historical validity without current trust', () => {
  const keys = generateKeyPairSync('ed25519');
  const privateKey = keys.privateKey.export({ format: 'pem', type: 'pkcs8' });
  const publicKey = keys.publicKey.export({ format: 'pem', type: 'spki' });
  const signer = createSigner({ keyId: 'key-1', privateKey, owner: 'host', purpose: 'evidence-checkpoint' });
  const envelope = signer.sign('hash-1', '2026-12-21T00:00:00.000Z');
  const anchor = { publicKey, notAfter: '2026-12-22T00:00:00.000Z' };
  const during = verifySignature('hash-1', envelope, { 'key-1': anchor }, { now: '2026-12-21T12:00:00.000Z' });
  assert.equal(during.status, 'valid-current');
  assert.equal(during.currentlyTrusted, true);
  const after = verifySignature('hash-1', envelope, { 'key-1': anchor }, { now: '2026-12-23T00:00:00.000Z' });
  assert.equal(after.status, 'valid-historical-deactivated');
  assert.equal(after.historicallyValid, true);
  assert.equal(after.currentlyTrusted, false);
  assert.equal(after.valid, false);
  const late = signer.sign('hash-1', '2026-12-23T00:00:00.000Z');
  assert.equal(verifySignature('hash-1', late, { 'key-1': anchor }, { now: '2026-12-23T00:00:00.000Z' }).status, 'invalid-time');
  const missing = verifySignature('hash-1', { ...envelope, signedAt: undefined }, { 'key-1': anchor });
  assert.equal(missing.status, 'malformed');
  assert.equal(missing.valid, false);
});
