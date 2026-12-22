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

function result(fields) {
  return {
    valid: fields.currentlyTrusted === true,
    cryptographicallyValid: fields.cryptographicallyValid === true,
    historicallyValid: fields.historicallyValid === true,
    currentlyTrusted: fields.currentlyTrusted === true,
    status: fields.status,
    failures: fields.failures,
  };
}

function verifySignature(recordHash, envelope, trustAnchors, options = {}) {
  const failures = [];
  if (typeof recordHash !== 'string' || !envelope || typeof envelope !== 'object' || envelope.algorithm !== 'Ed25519' || envelope.recordHash !== recordHash) {
    return result({ status: 'malformed', failures: ['Malformed signature envelope'] });
  }
  const anchor = trustAnchors && trustAnchors[envelope.keyId];
  if (!anchor || !anchor.publicKey) return result({ status: 'unknown-key', failures: ['Key is not in host trust anchors'] });
  let signedAt;
  let now;
  try {
    signedAt = date(envelope.signedAt, 'signed time');
    now = options.now === undefined ? Date.now() : date(options.now, 'verification time');
  } catch (error) {
    return result({ status: 'malformed', failures: [error instanceof Error ? error.message : 'Malformed signature time'] });
  }
  if (anchor.notBefore && signedAt < date(anchor.notBefore, 'not-before')) failures.push('Signature predates key activation');
  if (anchor.notAfter && signedAt > date(anchor.notAfter, 'not-after')) failures.push('Signature postdates key expiry');
  if (anchor.revokedAt && signedAt >= date(anchor.revokedAt, 'revocation time')) failures.push('Key was revoked at signing time');
  let cryptographicallyValid = false;
  try { cryptographicallyValid = crypto.verify(null, Buffer.from(recordHash, 'utf8'), crypto.createPublicKey(anchor.publicKey), Buffer.from(envelope.signature, 'base64')); }
  catch { failures.push('Malformed signature'); }
  if (!cryptographicallyValid) failures.push('Signature verification failed');
  if (failures.some(item => item === 'Key was revoked at signing time' || item === 'Signature predates key activation' || item === 'Signature postdates key expiry')) {
    return result({
      cryptographicallyValid, status: failures.includes('Key was revoked at signing time') ? 'revoked-at-issue' : 'invalid-time', failures,
    });
  }
  const historicallyValid = cryptographicallyValid;
  const currentlyRevoked = Boolean(anchor.revokedAt && now >= date(anchor.revokedAt, 'revocation time'));
  const deactivated = Boolean(anchor.notAfter && now > date(anchor.notAfter, 'not-after'));
  if (!historicallyValid) return result({ cryptographicallyValid, status: 'invalid', failures });
  if (currentlyRevoked) return result({
    cryptographicallyValid, historicallyValid, status: 'valid-historical-currently-revoked', failures,
  });
  if (deactivated) return result({
    cryptographicallyValid, historicallyValid, status: 'valid-historical-deactivated', failures,
  });
  return result({
    cryptographicallyValid, historicallyValid, currentlyTrusted: true, status: 'valid-current', failures,
  });
}

module.exports = { createSigner, verifySignature };
