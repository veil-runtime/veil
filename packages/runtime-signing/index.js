'use strict';

const crypto = require('node:crypto');

function text(value, name, max = 256) {
  if (typeof value !== 'string' || !value || value.length > max) throw new Error(`Invalid signing ${name}`);
  return value;
}
function date(value, name) {
  const parsed = Date.parse(text(value, name, 64));
  if (!Number.isFinite(parsed)) throw new Error(`Invalid signing ${name}`);
  return parsed;
}

function createSigner(options) {
  if (!options || typeof options !== 'object') throw new Error('Signer options are required');
  const keyId = text(options.keyId, 'key id');
  const privateKey = crypto.createPrivateKey(options.privateKey);
  const owner = text(options.owner, 'key owner');
  const purpose = text(options.purpose, 'key purpose');
  return Object.freeze({
    keyId,
    algorithm: 'Ed25519',
    sign(recordHash, signedAt = new Date().toISOString()) {
      text(recordHash, 'record hash', 128); date(signedAt, 'signed time');
      const signature = crypto.sign(null, Buffer.from(recordHash, 'utf8'), privateKey).toString('base64');
      return Object.freeze({ algorithm: 'Ed25519', keyId, recordHash, signature, signedAt, owner, purpose });
    },
  });
}

function verifySignature(recordHash, envelope, trustAnchors, options = {}) {
  const failures = [];
  if (typeof recordHash !== 'string' || !envelope || typeof envelope !== 'object' || envelope.algorithm !== 'Ed25519' || envelope.recordHash !== recordHash) {
    return { valid: false, status: 'malformed', failures: ['Malformed signature envelope'] };
  }
  const anchor = trustAnchors && trustAnchors[envelope.keyId];
  if (!anchor || !anchor.publicKey) return { valid: false, status: 'unknown-key', failures: ['Key is not in host trust anchors'] };
  const signedAt = date(envelope.signedAt, 'signed time');
  const now = options.now === undefined ? Date.now() : date(options.now, 'verification time');
  if (anchor.notBefore && signedAt < date(anchor.notBefore, 'not-before')) failures.push('Signature predates key activation');
  if (anchor.notAfter && signedAt > date(anchor.notAfter, 'not-after')) failures.push('Signature postdates key expiry');
  if (anchor.revokedAt && signedAt >= date(anchor.revokedAt, 'revocation time')) failures.push('Key was revoked at signing time');
  let cryptographicallyValid = false;
  try { cryptographicallyValid = crypto.verify(null, Buffer.from(recordHash, 'utf8'), crypto.createPublicKey(anchor.publicKey), Buffer.from(envelope.signature, 'base64')); }
  catch { failures.push('Malformed signature'); }
  if (!cryptographicallyValid) failures.push('Signature verification failed');
  if (failures.some(item => item === 'Key was revoked at signing time' || item === 'Signature predates key activation' || item === 'Signature postdates key expiry')) {
    return { valid: false, status: failures.includes('Key was revoked at signing time') ? 'revoked-at-issue' : 'invalid-time', failures };
  }
  if (anchor.revokedAt && now >= date(anchor.revokedAt, 'revocation time')) return {
    valid: cryptographicallyValid, status: cryptographicallyValid ? 'valid-historical-currently-revoked' : 'invalid', failures,
  };
  return { valid: cryptographicallyValid, status: cryptographicallyValid ? 'valid-current' : 'invalid', failures };
}

module.exports = { createSigner, verifySignature };
