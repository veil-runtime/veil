export interface SignatureEnvelope { readonly algorithm: 'Ed25519'; readonly keyId: string; readonly recordHash: string; readonly signature: string; readonly signedAt: string; readonly owner: string; readonly purpose: string; }
export interface Signer { readonly keyId: string; readonly algorithm: 'Ed25519'; sign(recordHash: string, signedAt?: string): SignatureEnvelope; }
export interface SignatureVerification {
  /** Current trust. Historical signatures remain `historicallyValid` after deactivation or revocation. */
  valid: boolean;
  cryptographicallyValid: boolean;
  historicallyValid: boolean;
  currentlyTrusted: boolean;
  status: string;
  failures: readonly string[];
}
export declare function createSigner(options: { keyId: string; privateKey: string | object; owner: string; purpose: string }): Signer;
export declare function verifySignature(recordHash: string, envelope: SignatureEnvelope, trustAnchors: Record<string, { publicKey: string | object; notBefore?: string; notAfter?: string; revokedAt?: string }>, options?: { now?: string }): SignatureVerification;
