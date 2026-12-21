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
  assert.equal(verifySignature('hash-1', envelope, { 'key-1': anchor }, { now: '2026-12-21T12:00:00.000Z' }).status, 'valid-current');
  assert.equal(verifySignature('hash-1', envelope, { 'key-1': anchor }, { now: '2026-12-23T00:00:00.000Z' }).status, 'valid-historical-currently-revoked');
  assert.equal(verifySignature('tampered', envelope, { 'key-1': anchor }).valid, false);
  assert.equal(verifySignature('hash-1', envelope, {}).status, 'unknown-key');
});
