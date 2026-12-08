import type {
  EncryptedPayload,
  HybridEncryptedPayload,
  KdfParams,
  Vault,
  VaultSlot,
  VaultV2,
} from '../types';

const VERIFIER_SENTINEL = 'PRATIKAR_VAULT_VERIFIED_V1';
export const DEFAULT_PBKDF2_ITERATIONS = 600000;
const PBKDF2_ITERATIONS = DEFAULT_PBKDF2_ITERATIONS;
export const RSA_MODULUS_BITS = 3072;
export const PKCS8_PADDED_SIZE = 2048;
export const SPKI_PUBLIC_KEY_BYTES = 422;
export const VERIFIER_CIPHERTEXT_BYTES = 42; // 26-byte sentinel + 16-byte AES-GCM tag

export interface UnlockResult {
  key: CryptoKey;
  privateKey: CryptoKey | null;
  slotIndex: 0 | 1;
}

export function bufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    const b = bytes[i];
    if (b !== undefined) {
      binary += String.fromCharCode(b);
    }
  }
  return btoa(binary);
}

export function base64ToBuffer(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function generateSalt(length = 16): Uint8Array {
  const salt = new Uint8Array(length);
  crypto.getRandomValues(salt);
  return salt;
}

export function generateIv(length = 12): Uint8Array {
  const iv = new Uint8Array(length);
  crypto.getRandomValues(iv);
  return iv;
}

export async function deriveKey(
  passphrase: string,
  salt: Uint8Array,
  iterations = PBKDF2_ITERATIONS,
): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const passphraseKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey'],
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    passphraseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptBytes(
  data: Uint8Array,
  key: CryptoKey,
): Promise<EncryptedPayload> {
  const iv = generateIv(12);
  const ciphertextBuffer = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
    },
    key,
    data,
  );

  return {
    iv: bufferToBase64(iv),
    ciphertext: bufferToBase64(ciphertextBuffer),
  };
}

export async function decryptBytes(
  payload: EncryptedPayload,
  key: CryptoKey,
): Promise<Uint8Array> {
  const iv = base64ToBuffer(payload.iv);
  const ciphertext = base64ToBuffer(payload.ciphertext);

  const decryptedBuffer = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv,
    },
    key,
    ciphertext,
  );

  return new Uint8Array(decryptedBuffer);
}

export async function encryptData(
  plaintext: string,
  key: CryptoKey,
): Promise<EncryptedPayload> {
  const encoded = new TextEncoder().encode(plaintext);
  return encryptBytes(encoded, key);
}

export async function decryptData(
  payload: EncryptedPayload,
  key: CryptoKey,
): Promise<string> {
  const decrypted = await decryptBytes(payload, key);
  return new TextDecoder().decode(decrypted);
}

export async function sha256Hex(data: string | ArrayBuffer | Uint8Array): Promise<string> {
  let buffer: ArrayBuffer;
  if (typeof data === 'string') {
    buffer = new TextEncoder().encode(data).buffer;
  } else if (data instanceof Uint8Array) {
    buffer = data.buffer as ArrayBuffer;
  } else {
    buffer = data;
  }

  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function constantTimeCompare(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

function padPkcs8(pkcs8: ArrayBuffer): Uint8Array {
  const raw = new Uint8Array(pkcs8);
  if (raw.byteLength + 4 > PKCS8_PADDED_SIZE) {
    throw new Error('PKCS8 private key exceeds fixed slot buffer size');
  }
  const padded = new Uint8Array(PKCS8_PADDED_SIZE);
  // Randomize padding bytes so encrypted slot size is strictly fixed
  crypto.getRandomValues(padded);
  const view = new DataView(padded.buffer);
  view.setUint32(0, raw.byteLength, false);
  padded.set(raw, 4);
  raw.fill(0);
  return padded;
}

function unpadPkcs8(padded: Uint8Array): Uint8Array {
  if (padded.byteLength !== PKCS8_PADDED_SIZE) {
    throw new Error('Invalid padded PKCS8 buffer size');
  }
  const view = new DataView(padded.buffer, padded.byteOffset, padded.byteLength);
  const len = view.getUint32(0, false);
  if (len === 0 || len + 4 > PKCS8_PADDED_SIZE) {
    throw new Error('Corrupted PKCS8 length prefix');
  }
  return padded.slice(4, 4 + len);
}

export async function importVaultPublicKey(publicKeyBase64: string): Promise<CryptoKey> {
  const spkiBytes = base64ToBuffer(publicKeyBase64);
  return crypto.subtle.importKey(
    'spki',
    spkiBytes,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt', 'wrapKey'],
  );
}

async function importVaultPrivateKey(pkcs8Bytes: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'pkcs8',
    pkcs8Bytes,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['decrypt', 'unwrapKey'],
  );
}

async function generateWrappedKeyPair(wrappingKey: CryptoKey): Promise<{
  publicKeyBase64: string;
  wrappedPrivateKey: EncryptedPayload;
  privateKey: CryptoKey;
}> {
  const keyPair = await crypto.subtle.generateKey(
    {
      name: 'RSA-OAEP',
      modulusLength: RSA_MODULUS_BITS,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['encrypt', 'decrypt', 'wrapKey', 'unwrapKey'],
  );

  const spkiBuffer = await crypto.subtle.exportKey('spki', keyPair.publicKey);
  const publicKeyBase64 = bufferToBase64(spkiBuffer);

  const pkcs8Buffer = await crypto.subtle.exportKey('pkcs8', keyPair.privateKey);
  const paddedPkcs8 = padPkcs8(pkcs8Buffer);
  new Uint8Array(pkcs8Buffer).fill(0);

  let wrappedPrivateKey: EncryptedPayload;
  let privateKey: CryptoKey;
  try {
    wrappedPrivateKey = await encryptBytes(paddedPkcs8, wrappingKey);
    const rawPkcs8 = unpadPkcs8(paddedPkcs8);
    try {
      privateKey = await importVaultPrivateKey(rawPkcs8);
    } finally {
      rawPkcs8.fill(0);
    }
  } finally {
    paddedPkcs8.fill(0);
  }

  return { publicKeyBase64, wrappedPrivateKey, privateKey };
}

export async function createVaultSlotFromKey(
  kdf: KdfParams,
  verifier: EncryptedPayload,
  key: CryptoKey,
): Promise<{ slot: VaultSlot; privateKey: CryptoKey }> {
  const { publicKeyBase64, wrappedPrivateKey, privateKey } = await generateWrappedKeyPair(key);
  return {
    slot: {
      kdf,
      verifier,
      publicKey: publicKeyBase64,
      wrappedPrivateKey,
    },
    privateKey,
  };
}

export async function hybridEncrypt(
  data: Uint8Array,
  publicKey: CryptoKey,
): Promise<HybridEncryptedPayload> {
  const itemKey = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt'],
  );
  const iv = generateIv(12);
  const ciphertextBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    itemKey,
    data,
  );
  const wrappedKeyBuffer = await crypto.subtle.wrapKey(
    'raw',
    itemKey,
    publicKey,
    { name: 'RSA-OAEP' },
  );

  return {
    wrappedKey: bufferToBase64(wrappedKeyBuffer),
    iv: bufferToBase64(iv),
    ciphertext: bufferToBase64(ciphertextBuffer),
  };
}

export async function hybridDecrypt(
  payload: HybridEncryptedPayload,
  privateKey: CryptoKey,
): Promise<Uint8Array> {
  const wrappedKeyBytes = base64ToBuffer(payload.wrappedKey);
  const ivBytes = base64ToBuffer(payload.iv);
  const ciphertextBytes = base64ToBuffer(payload.ciphertext);

  const itemKey = await crypto.subtle.unwrapKey(
    'raw',
    wrappedKeyBytes,
    privateKey,
    { name: 'RSA-OAEP' },
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );

  const decryptedBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: ivBytes },
    itemKey,
    ciphertextBytes,
  );

  return new Uint8Array(decryptedBuffer);
}

export interface LockedEncryptionSession {
  wrappedKey: string;
  encryptChunk: (data: Uint8Array) => Promise<EncryptedPayload>;
  destroy: () => void;
}

export async function createHybridEncryptionSession(
  publicKey: CryptoKey,
): Promise<LockedEncryptionSession> {
  let itemKey: CryptoKey | null = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt'],
  );

  const wrappedKeyBuffer = await crypto.subtle.wrapKey(
    'raw',
    itemKey,
    publicKey,
    { name: 'RSA-OAEP' },
  );
  const wrappedKey = bufferToBase64(wrappedKeyBuffer);

  return {
    wrappedKey,
    encryptChunk: async (data: Uint8Array): Promise<EncryptedPayload> => {
      if (!itemKey) {
        throw new Error('Encryption session has been destroyed.');
      }
      return encryptBytes(data, itemKey);
    },
    destroy: () => {
      itemKey = null;
    },
  };
}

export async function unwrapHybridKey(
  wrappedKey: string,
  privateKey: CryptoKey,
): Promise<CryptoKey> {
  const wrappedKeyBytes = base64ToBuffer(wrappedKey);
  return crypto.subtle.unwrapKey(
    'raw',
    wrappedKeyBytes,
    privateKey,
    { name: 'RSA-OAEP' },
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );
}

export function createRandomDummySlot(): VaultSlot {
  const randomSalt = new Uint8Array(16);
  const randomVerifierIv = new Uint8Array(12);
  const randomVerifierCiphertext = new Uint8Array(VERIFIER_CIPHERTEXT_BYTES);
  const randomPublicKey = new Uint8Array(SPKI_PUBLIC_KEY_BYTES);
  const randomWrappedIv = new Uint8Array(12);
  const randomWrappedCiphertext = new Uint8Array(PKCS8_PADDED_SIZE + 16);

  crypto.getRandomValues(randomSalt);
  crypto.getRandomValues(randomVerifierIv);
  crypto.getRandomValues(randomVerifierCiphertext);
  crypto.getRandomValues(randomPublicKey);
  crypto.getRandomValues(randomWrappedIv);
  crypto.getRandomValues(randomWrappedCiphertext);

  return {
    kdf: {
      name: 'PBKDF2',
      hash: 'SHA-256',
      iterations: PBKDF2_ITERATIONS,
      salt: bufferToBase64(randomSalt),
    },
    verifier: {
      iv: bufferToBase64(randomVerifierIv),
      ciphertext: bufferToBase64(randomVerifierCiphertext),
    },
    publicKey: bufferToBase64(randomPublicKey),
    wrappedPrivateKey: {
      iv: bufferToBase64(randomWrappedIv),
      ciphertext: bufferToBase64(randomWrappedCiphertext),
    },
  };
}

export async function createVaultSlot(
  passphrase: string,
): Promise<{ slot: VaultSlot; key: CryptoKey; privateKey: CryptoKey }> {
  const salt = generateSalt(16);
  const key = await deriveKey(passphrase, salt, PBKDF2_ITERATIONS);
  const verifier = await encryptData(VERIFIER_SENTINEL, key);

  const kdf: KdfParams = {
    name: 'PBKDF2',
    hash: 'SHA-256',
    iterations: PBKDF2_ITERATIONS,
    salt: bufferToBase64(salt),
  };

  const { slot, privateKey } = await createVaultSlotFromKey(kdf, verifier, key);
  return { slot, key, privateKey };
}

export async function createVault(
  passphrase: string,
  alternatePassphrase?: string,
): Promise<{ vault: VaultV2; key: CryptoKey; privateKey: CryptoKey }> {
  const primary = await createVaultSlot(passphrase);
  const secondarySlot =
    alternatePassphrase && alternatePassphrase.length > 0
      ? (await createVaultSlot(alternatePassphrase)).slot
      : createRandomDummySlot();

  const vault: VaultV2 = {
    version: 2,
    createdAt: new Date().toISOString(),
    slots: [primary.slot, secondarySlot],
  };

  return { vault, key: primary.key, privateKey: primary.privateKey };
}

export async function verifySlotPassphrase(
  passphrase: string,
  slot: VaultSlot,
): Promise<CryptoKey | null> {
  try {
    const salt = base64ToBuffer(slot.kdf.salt);
    const key = await deriveKey(passphrase, salt, slot.kdf.iterations);
    const decryptedSentinel = await decryptData(slot.verifier, key);
    if (constantTimeCompare(decryptedSentinel, VERIFIER_SENTINEL)) {
      return key;
    }
    return null;
  } catch {
    return null;
  }
}

export async function unlockVault(
  passphrase: string,
  vault: Vault,
): Promise<UnlockResult | null> {
  try {
    if (vault.version === 1) {
      const salt = base64ToBuffer(vault.kdf.salt);
      const key = await deriveKey(passphrase, salt, vault.kdf.iterations);
      const decryptedSentinel = await decryptData(vault.verifier, key);

      if (constantTimeCompare(decryptedSentinel, VERIFIER_SENTINEL)) {
        return { key, privateKey: null, slotIndex: 0 };
      }
      return null;
    }

    let matchedIndex: 0 | 1 | null = null;
    let matchedKey: CryptoKey | null = null;
    let matchedSlot: VaultSlot | null = null;

    // Always run PBKDF2 derivation and verifier check against BOTH slots
    for (let i = 0; i < vault.slots.length; i++) {
      const slot = vault.slots[i];
      if (!slot) continue;

      const key = await verifySlotPassphrase(passphrase, slot);
      if (key && matchedKey === null && (i === 0 || i === 1)) {
        matchedIndex = i;
        matchedKey = key;
        matchedSlot = slot;
      }
    }

    if (matchedIndex === null || !matchedKey || !matchedSlot) {
      return null;
    }

    const paddedPkcs8 = await decryptBytes(matchedSlot.wrappedPrivateKey, matchedKey);
    try {
      const pkcs8Bytes = unpadPkcs8(paddedPkcs8);
      try {
        const privateKey = await importVaultPrivateKey(pkcs8Bytes);
        return { key: matchedKey, privateKey, slotIndex: matchedIndex };
      } finally {
        pkcs8Bytes.fill(0);
      }
    } finally {
      paddedPkcs8.fill(0);
    }
  } catch {
    return null;
  }
}

