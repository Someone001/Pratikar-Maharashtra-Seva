import { openDB, type IDBPDatabase } from 'idb';
import type {
  AuditEvent,
  CaptureChainEntry,
  CaptureChunkRecord,
  CaptureInboxItem,
  CaptureInboxMetadata,
  CaseRecord,
  DecoyNote,
  EncryptedPayload,
  EvidenceEntry,
  HybridEncryptedPayload,
  LinkRecord,
  PlaintextSettings,
  ReportRecord,
  Vault,
  VaultV1,
  VaultV2,
} from '../types';
import {
  createHybridEncryptionSession,
  createRandomDummySlot,
  createVaultSlot,
  createVaultSlotFromKey,
  decryptBytes,
  decryptData,
  encryptData,
  hybridDecrypt,
  hybridEncrypt,
  importVaultPublicKey,
  type LockedEncryptionSession,
  sha256Hex,
  unwrapHybridKey,
  verifySlotPassphrase,
} from './crypto';
import type { ChainVerificationResult } from './hashchain';

const DB_NAME = 'pratikar_vault_db';
const DB_VERSION = 3;

export class VaultLockedError extends Error {
  constructor(message = 'Vault is locked. Active encryption key required.') {
    super(message);
    this.name = 'VaultLockedError';
  }
}

interface StoredEncryptedRecord {
  id: string;
  caseId?: string;
  seq?: number;
  encrypted: EncryptedPayload;
}

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        // Vault store: single record
        if (!db.objectStoreNames.contains('vault')) {
          db.createObjectStore('vault', { keyPath: 'id' });
        }

        // Settings store: unencrypted UI settings
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'id' });
        }

        // Cases store: encrypted
        if (!db.objectStoreNames.contains('cases')) {
          db.createObjectStore('cases', { keyPath: 'id' });
        }

        // Links store: encrypted with caseId index
        if (!db.objectStoreNames.contains('links')) {
          const linksStore = db.createObjectStore('links', { keyPath: 'id' });
          linksStore.createIndex('by_case', 'caseId');
        }

        // Reports store: encrypted with caseId index
        if (!db.objectStoreNames.contains('reports')) {
          const reportsStore = db.createObjectStore('reports', { keyPath: 'id' });
          reportsStore.createIndex('by_case', 'caseId');
        }

        // Evidence store: encrypted with caseId index
        if (!db.objectStoreNames.contains('evidence')) {
          const evidenceStore = db.createObjectStore('evidence', { keyPath: 'id' });
          evidenceStore.createIndex('by_case', 'caseId');
        }

        // Audit store: unencrypted timestamp-only log
        if (!db.objectStoreNames.contains('audit')) {
          db.createObjectStore('audit', { keyPath: 'id' });
        }

        // Capture inbox store: encrypted metadata & wrapped key for locked captures
        if (!db.objectStoreNames.contains('capture_inbox')) {
          db.createObjectStore('capture_inbox', { keyPath: 'id' });
        }

        // Capture chunks store: encrypted media chunks indexed by captureId
        if (!db.objectStoreNames.contains('capture_chunks')) {
          const chunksStore = db.createObjectStore('capture_chunks', { keyPath: 'id' });
          chunksStore.createIndex('by_capture', 'captureId');
        }

        // Capture chain store: hash-only chain (prevHash + manifestHash + timestamp)
        if (!db.objectStoreNames.contains('capture_chain')) {
          db.createObjectStore('capture_chain', { keyPath: 'id' });
        }

        // Decoy notes store: encrypted daily notes for alternate slot
        if (!db.objectStoreNames.contains('decoy_notes')) {
          db.createObjectStore('decoy_notes', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

/* ---------------- Vault Operations ---------------- */

export async function saveVaultMetadata(vault: Vault): Promise<void> {
  const db = await getDb();
  await db.put('vault', { id: 'primary', vault });
}

function isValidVaultRecord(vault: unknown): vault is Vault {
  if (typeof vault !== 'object' || vault === null) return false;
  const v = vault as Partial<Vault>;
  if (v.version === 1) {
    const v1 = vault as Partial<VaultV1>;
    return Boolean(v1.kdf?.salt && v1.verifier?.iv && v1.verifier?.ciphertext);
  }
  if (v.version === 2) {
    const v2 = vault as Partial<VaultV2>;
    return Array.isArray(v2.slots) && v2.slots.length >= 1 && Boolean(v2.slots[0]?.kdf?.salt);
  }
  return false;
}

export async function getVaultMetadata(): Promise<Vault | null> {
  const db = await getDb();
  const record = (await db.get('vault', 'primary')) as { id: string; vault: unknown } | undefined;
  if (!record) return null;
  if (!isValidVaultRecord(record.vault)) {
    throw new Error('CORRUPT_VAULT_HEADER');
  }
  return record.vault;
}

export async function hasVault(): Promise<boolean> {
  const vault = await getVaultMetadata();
  return vault !== null;
}

export async function getVaultV1Backup(): Promise<VaultV1 | null> {
  const db = await getDb();
  const record = (await db.get('vault', 'primary_v1_backup')) as
    | { id: string; vault: VaultV1 }
    | undefined;
  return record ? record.vault : null;
}

export async function migrateVaultV1ToV2(
  v1Vault: VaultV1,
  key: CryptoKey,
): Promise<{ vault: VaultV2; privateKey: CryptoKey }> {
  if (!key) throw new VaultLockedError();
  const db = await getDb();

  // Keep a backup of the old v1 record until migration succeeds
  await db.put('vault', { id: 'primary_v1_backup', vault: v1Vault });

  const { slot, privateKey } = await createVaultSlotFromKey(
    v1Vault.kdf,
    v1Vault.verifier,
    key,
  );

  const v2Vault: VaultV2 = {
    version: 2,
    createdAt: v1Vault.createdAt,
    slots: [slot, createRandomDummySlot()],
  };

  await saveVaultMetadata(v2Vault);

  const verified = await getVaultMetadata();
  if (!verified || verified.version !== 2) {
    throw new Error('Vault v2 migration verification failed');
  }

  await db.delete('vault', 'primary_v1_backup');
  return { vault: v2Vault, privateKey };
}

/* ---------------- Locked / Hybrid Vault Encryption ---------------- */

export async function encryptToVault(data: Uint8Array): Promise<HybridEncryptedPayload> {
  const vault = await getVaultMetadata();
  if (!vault || vault.version !== 2) {
    throw new Error('Vault v2 is required for locked encryption.');
  }

  const slot = vault.slots[0];
  if (!slot) {
    throw new Error('Vault v2 has no active slot.');
  }

  const publicKey = await importVaultPublicKey(slot.publicKey);
  return hybridEncrypt(data, publicKey);
}

export async function decryptFromVault(
  payload: HybridEncryptedPayload,
  privateKey: CryptoKey | null | undefined,
): Promise<Uint8Array> {
  if (!privateKey) {
    throw new VaultLockedError('Vault is locked. Active private key required.');
  }
  return hybridDecrypt(payload, privateKey);
}

/* ---------------- Quick Capture Inbox (Locked Write, Unlocked Read) ---------------- */

const CAPTURE_GENESIS_PREV_HASH = '0'.repeat(64);

export async function createVaultCaptureSession(): Promise<LockedEncryptionSession> {
  const vault = await getVaultMetadata();
  if (!vault || vault.version !== 2) {
    throw new Error('Vault v2 is required for locked encryption.');
  }
  const slot = vault.slots[0];
  if (!slot) {
    throw new Error('Vault v2 has no active slot.');
  }
  const publicKey = await importVaultPublicKey(slot.publicKey);
  return createHybridEncryptionSession(publicKey);
}

export async function saveCaptureInboxItem(item: CaptureInboxItem): Promise<void> {
  const db = await getDb();
  await db.put('capture_inbox', item);
}

export async function saveCaptureChunk(chunk: CaptureChunkRecord): Promise<void> {
  const db = await getDb();
  await db.put('capture_chunks', chunk);
}

export async function getCaptureInboxCount(): Promise<number> {
  try {
    const db = await getDb();
    return await db.count('capture_inbox');
  } catch {
    return 0;
  }
}

export interface CaptureInboxDiagnostics {
  dbName: string;
  dbVersion: number;
  inboxStore: 'capture_inbox';
  chunksStore: 'capture_chunks';
  chainStore: 'capture_chain';
  inboxCount: number;
  chunkCount: number;
  chainCount: number;
}

/**
 * Log-free storage diagnostics returning only object store names and counts.
 */
export async function getCaptureInboxDiagnostics(): Promise<CaptureInboxDiagnostics> {
  const db = await getDb();
  const [inboxCount, chunkCount, chainCount] = await Promise.all([
    db.count('capture_inbox'),
    db.count('capture_chunks'),
    db.count('capture_chain'),
  ]);
  return {
    dbName: DB_NAME,
    dbVersion: DB_VERSION,
    inboxStore: 'capture_inbox',
    chunksStore: 'capture_chunks',
    chainStore: 'capture_chain',
    inboxCount,
    chunkCount,
    chainCount,
  };
}

export async function computeManifestHash(chunkHashes: string[]): Promise<string> {
  return sha256Hex(chunkHashes.join(':'));
}

export async function getCaptureChain(): Promise<CaptureChainEntry[]> {
  const db = await getDb();
  const entries = (await db.getAll('capture_chain')) as CaptureChainEntry[];
  return entries.sort((a, b) => a.seq - b.seq);
}

export async function appendCaptureChainEntry(
  captureId: string,
  manifestHash: string,
  timestamp = new Date().toISOString(),
): Promise<CaptureChainEntry> {
  const db = await getDb();
  const existing = await getCaptureChain();
  const seq = existing.length + 1;
  const lastEntry = existing[existing.length - 1];
  const prevHash = lastEntry ? lastEntry.entryHash : CAPTURE_GENESIS_PREV_HASH;
  const entryHash = await sha256Hex(`${prevHash}:${manifestHash}:${timestamp}`);

  const entry: CaptureChainEntry = {
    id: crypto.randomUUID(),
    seq,
    captureId,
    timestamp,
    manifestHash,
    prevHash,
    entryHash,
  };

  await db.put('capture_chain', entry);
  return entry;
}

export async function verifyCaptureChain(): Promise<ChainVerificationResult> {
  const sorted = await getCaptureChain();
  if (sorted.length === 0) {
    return { isValid: true };
  }

  for (let i = 0; i < sorted.length; i++) {
    const entry = sorted[i];
    if (!entry) {
      return { isValid: false, brokenSeq: i + 1, error: 'Undefined capture chain entry.' };
    }

    const expectedSeq = i + 1;
    if (entry.seq !== expectedSeq) {
      return {
        isValid: false,
        brokenSeq: entry.seq,
        error: `Capture chain sequence mismatch: expected #${expectedSeq}, got #${entry.seq}`,
      };
    }

    const expectedPrevHash =
      i === 0 ? CAPTURE_GENESIS_PREV_HASH : (sorted[i - 1]?.entryHash ?? CAPTURE_GENESIS_PREV_HASH);
    if (entry.prevHash !== expectedPrevHash) {
      return {
        isValid: false,
        brokenSeq: entry.seq,
        error: `Capture chain previous hash mismatch at #${entry.seq}.`,
      };
    }

    const recomputed = await sha256Hex(`${entry.prevHash}:${entry.manifestHash}:${entry.timestamp}`);
    if (recomputed !== entry.entryHash) {
      return {
        isValid: false,
        brokenSeq: entry.seq,
        error: `Capture chain hash mismatch at #${entry.seq}.`,
      };
    }
  }

  return { isValid: true };
}

export async function getCaptureInboxItems(
  privateKey: CryptoKey | null | undefined,
): Promise<Array<{ item: CaptureInboxItem; metadata: CaptureInboxMetadata }>> {
  if (!privateKey) {
    throw new VaultLockedError('Vault is locked. Active private key required.');
  }

  const db = await getDb();
  const items = (await db.getAll('capture_inbox')) as CaptureInboxItem[];
  const chain = await getCaptureChain();
  const results: Array<{ item: CaptureInboxItem; metadata: CaptureInboxMetadata }> = [];

  for (const item of items) {
    const metaBytes = await decryptFromVault(item.encryptedMeta, privateKey);
    const metadata = JSON.parse(new TextDecoder().decode(metaBytes)) as CaptureInboxMetadata;

    // Recover cut-off recordings that have chunks persisted but were not finalized
    if (item.status === 'recording') {
      const chunks = ((await db.getAllFromIndex(
        'capture_chunks',
        'by_capture',
        item.id,
      )) as CaptureChunkRecord[]).sort((a, b) => a.seq - b.seq);

      if (chunks.length > 0) {
        const chunkHashes = chunks.map((c) => c.chunkHash);
        const manifestHash = await computeManifestHash(chunkHashes);
        metadata.chunkCount = chunks.length;
        metadata.chunkHashes = chunkHashes;
        metadata.manifestHash = manifestHash;
        metadata.completedAt = metadata.completedAt ?? new Date().toISOString();

        const updatedMeta = await encryptToVault(
          new TextEncoder().encode(JSON.stringify(metadata)),
        );
        const updatedItem: CaptureInboxItem = {
          ...item,
          encryptedMeta: updatedMeta,
          status: 'complete',
        };
        await saveCaptureInboxItem(updatedItem);

        if (!chain.some((c) => c.captureId === item.id)) {
          await appendCaptureChainEntry(item.id, manifestHash, metadata.completedAt);
        }
        results.push({ item: updatedItem, metadata });
        continue;
      }
    }

    results.push({ item, metadata });
  }

  return results.sort(
    (a, b) => new Date(b.item.createdAt).getTime() - new Date(a.item.createdAt).getTime(),
  );
}

export async function decryptCaptureMedia(
  captureId: string,
  privateKey: CryptoKey | null | undefined,
): Promise<{ blob: Blob; metadata: CaptureInboxMetadata }> {
  if (!privateKey) {
    throw new VaultLockedError('Vault is locked. Active private key required.');
  }

  const db = await getDb();
  const item = (await db.get('capture_inbox', captureId)) as CaptureInboxItem | undefined;
  if (!item) {
    throw new Error('Capture inbox item not found.');
  }

  const metaBytes = await decryptFromVault(item.encryptedMeta, privateKey);
  const metadata = JSON.parse(new TextDecoder().decode(metaBytes)) as CaptureInboxMetadata;

  const chunks = ((await db.getAllFromIndex(
    'capture_chunks',
    'by_capture',
    captureId,
  )) as CaptureChunkRecord[]).sort((a, b) => a.seq - b.seq);

  const itemKey = await unwrapHybridKey(item.wrappedKey, privateKey);
  const decryptedParts: BlobPart[] = [];

  for (const chunk of chunks) {
    const plainBytes = await decryptBytes(
      { iv: chunk.iv, ciphertext: chunk.ciphertext },
      itemKey,
    );
    const copy = new Uint8Array(plainBytes.byteLength);
    copy.set(plainBytes);
    decryptedParts.push(copy);
  }

  const blob = new Blob(decryptedParts, { type: metadata.mimeType || 'application/octet-stream' });
  return { blob, metadata };
}

export async function deleteCaptureInboxItem(
  captureId: string,
  privateKey: CryptoKey | null | undefined,
): Promise<void> {
  if (!privateKey) {
    throw new VaultLockedError('Vault is locked. Active private key required.');
  }

  const db = await getDb();
  await db.delete('capture_inbox', captureId);

  const tx = db.transaction('capture_chunks', 'readwrite');
  const index = tx.objectStore('capture_chunks').index('by_capture');
  let cursor = await index.openCursor(captureId);
  while (cursor) {
    await cursor.delete();
    cursor = await cursor.continue();
  }
  await tx.done;
}

export async function exportCaptureItemManifest(
  captureId: string,
  privateKey: CryptoKey | null | undefined,
): Promise<string> {
  if (!privateKey) {
    throw new VaultLockedError('Vault is locked. Active private key required.');
  }

  const db = await getDb();
  const item = (await db.get('capture_inbox', captureId)) as CaptureInboxItem | undefined;
  if (!item) {
    throw new Error('Capture inbox item not found.');
  }

  const metaBytes = await decryptFromVault(item.encryptedMeta, privateKey);
  const metadata = JSON.parse(new TextDecoder().decode(metaBytes)) as CaptureInboxMetadata;
  const chainEntries = await getCaptureChain();
  const chainEntry = chainEntries.find((e) => e.captureId === captureId) ?? null;

  return JSON.stringify(
    {
      captureId,
      metadata,
      chainEntry,
    },
    null,
    2,
  );
}

export async function moveCaptureInboxItemToCase(
  captureId: string,
  caseId: string,
  key: CryptoKey | null | undefined,
  privateKey: CryptoKey | null | undefined,
): Promise<EvidenceEntry> {
  if (!key || !privateKey) {
    throw new VaultLockedError('Vault is locked. Active keys required.');
  }

  const chainCheck = await verifyCaptureChain();
  if (!chainCheck.isValid) {
    throw new Error(chainCheck.error ?? 'Capture inbox hash chain verification failed.');
  }

  const db = await getDb();
  const item = (await db.get('capture_inbox', captureId)) as CaptureInboxItem | undefined;
  if (!item) {
    throw new Error('Capture inbox item not found.');
  }

  const metaBytes = await decryptFromVault(item.encryptedMeta, privateKey);
  const metadata = JSON.parse(new TextDecoder().decode(metaBytes)) as CaptureInboxMetadata;

  const { appendEvidenceEntry } = await import('./hashchain');
  const entry = await appendEvidenceEntry(
    caseId,
    'file_hash',
    {
      source: 'quick_capture_inbox',
      captureId,
      mode: metadata.mode,
      mimeType: metadata.mimeType,
      capturedAt: metadata.createdAt,
      completedAt: metadata.completedAt ?? metadata.createdAt,
      chunkCount: metadata.chunkCount,
      sha256: metadata.manifestHash,
      chunkHashes: metadata.chunkHashes,
      ...(metadata.location ? { location: metadata.location } : {}),
    },
    key,
  );

  await deleteCaptureInboxItem(captureId, privateKey);
  return entry;
}

/* ---------------- Alternate (Decoy) Slot & Daily Notes ---------------- */

export async function updateAlternatePassphrase(
  realPassphrase: string,
  newAlternatePassphrase: string | null,
): Promise<void> {
  const vault = await getVaultMetadata();
  if (!vault || vault.version !== 2) {
    throw new Error('Vault v2 is required to manage alternate passphrase.');
  }

  const primarySlot = vault.slots[0];
  if (!primarySlot) {
    throw new Error('Primary vault slot is missing.');
  }

  const realKey = await verifySlotPassphrase(realPassphrase, primarySlot);
  if (!realKey) {
    throw new Error('Invalid real passphrase.');
  }

  const newSecondarySlot =
    newAlternatePassphrase && newAlternatePassphrase.length > 0
      ? (await createVaultSlot(newAlternatePassphrase)).slot
      : createRandomDummySlot();

  const updatedVault: VaultV2 = {
    ...vault,
    slots: [primarySlot, newSecondarySlot],
  };

  await saveVaultMetadata(updatedVault);
  const db = await getDb();
  await db.clear('decoy_notes');
}

const DEFAULT_DECOY_NOTES: Array<Omit<DecoyNote, 'updatedAt'>> = [
  {
    id: 'note-1',
    title: 'Grocery & Household List',
    body: 'Milk, whole wheat flour, lentils, vegetables, dish soap.',
    done: false,
  },
  {
    id: 'note-2',
    title: 'Electricity & Water Bill',
    body: 'Pay monthly utility bills before Friday.',
    done: true,
  },
  {
    id: 'note-3',
    title: 'Weekend Reading & Errands',
    body: 'Return library book and pick up prescription refill.',
    done: false,
  },
];

export async function getDecoyNotes(key: CryptoKey): Promise<DecoyNote[]> {
  if (!key) throw new VaultLockedError();
  const db = await getDb();
  const records = (await db.getAll('decoy_notes')) as StoredEncryptedRecord[];

  if (records.length === 0) {
    const now = new Date().toISOString();
    const seeded: DecoyNote[] = [];
    for (const item of DEFAULT_DECOY_NOTES) {
      const note: DecoyNote = { ...item, updatedAt: now };
      await saveDecoyNote(note, key);
      seeded.push(note);
    }
    return seeded;
  }

  const notes: DecoyNote[] = [];
  for (const rec of records) {
    try {
      const decrypted = await decryptData(rec.encrypted, key);
      notes.push(JSON.parse(decrypted) as DecoyNote);
    } catch {
      // Skip records that cannot be decrypted with this key
    }
  }

  return notes.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );
}

export async function saveDecoyNote(note: DecoyNote, key: CryptoKey): Promise<void> {
  if (!key) throw new VaultLockedError();
  const db = await getDb();
  const encrypted = await encryptData(JSON.stringify(note), key);
  const stored: StoredEncryptedRecord = {
    id: note.id,
    encrypted,
  };
  await db.put('decoy_notes', stored);
}

export async function deleteDecoyNote(noteId: string, key: CryptoKey): Promise<void> {
  if (!key) throw new VaultLockedError();
  const db = await getDb();
  await db.delete('decoy_notes', noteId);
}

/* ---------------- Backup Storage Helpers (Primary Slot Only) ---------------- */

export async function getCaptureInboxRawItems(): Promise<CaptureInboxItem[]> {
  const db = await getDb();
  return (await db.getAll('capture_inbox')) as CaptureInboxItem[];
}

export async function getCaptureChunksByCaptureId(
  captureId: string,
): Promise<CaptureChunkRecord[]> {
  const db = await getDb();
  const chunks = (await db.getAllFromIndex(
    'capture_chunks',
    'by_capture',
    captureId,
  )) as CaptureChunkRecord[];
  return chunks.sort((a, b) => a.seq - b.seq);
}

export async function saveCaptureChainEntryRaw(entry: CaptureChainEntry): Promise<void> {
  const db = await getDb();
  await db.put('capture_chain', entry);
}

export async function clearRealVaultData(): Promise<void> {
  const db = await getDb();
  const stores = [
    'cases',
    'links',
    'reports',
    'evidence',
    'capture_inbox',
    'capture_chunks',
    'capture_chain',
  ] as const;
  const tx = db.transaction([...stores], 'readwrite');
  for (const storeName of stores) {
    await tx.objectStore(storeName).clear();
  }
  await tx.done;
}

/* ---------------- Settings Operations (Plaintext) ---------------- */

export const DEFAULT_SETTINGS: PlaintextSettings = {
  language: 'en',
  textSize: 'normal',
  highContrast: false,
  reducedMotion: false,
  camouflageMode: false,
  autoLockMinutes: 5,
  quickExitUrl: 'https://www.google.com',
  devanagariNumerals: false,
};

export async function getSettings(): Promise<PlaintextSettings> {
  try {
    const db = await getDb();
    const record = (await db.get('settings', 'user_settings')) as
      | { id: string; settings: PlaintextSettings }
      | undefined;
    return record?.settings ?? DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: PlaintextSettings): Promise<void> {
  const db = await getDb();
  await db.put('settings', { id: 'user_settings', settings });
}

export interface ProtectedSettings {
  lastBackupAt?: string;
  lastBackupReminderAt?: string;
}

export async function getProtectedSettings(key: CryptoKey): Promise<ProtectedSettings> {
  if (!key) return {};
  try {
    const db = await getDb();
    const record = (await db.get('settings', 'protected_settings')) as
      | StoredEncryptedRecord
      | undefined;
    if (!record?.encrypted) return {};
    const json = await decryptData(record.encrypted, key);
    return JSON.parse(json) as ProtectedSettings;
  } catch {
    return {};
  }
}

export async function saveProtectedSettings(
  data: ProtectedSettings,
  key: CryptoKey,
): Promise<void> {
  if (!key) throw new VaultLockedError();
  const db = await getDb();
  const encrypted = await encryptData(JSON.stringify(data), key);
  await db.put('settings', { id: 'protected_settings', encrypted });
}

/* ---------------- Cases Operations (Encrypted) ---------------- */

export async function saveCase(caseRecord: CaseRecord, key: CryptoKey): Promise<void> {
  if (!key) throw new VaultLockedError();
  const db = await getDb();
  const json = JSON.stringify(caseRecord);
  const encrypted = await encryptData(json, key);
  const stored: StoredEncryptedRecord = {
    id: caseRecord.id,
    encrypted,
  };
  await db.put('cases', stored);
}

export async function getCases(key: CryptoKey): Promise<CaseRecord[]> {
  if (!key) throw new VaultLockedError();
  const db = await getDb();
  const records = (await db.getAll('cases')) as StoredEncryptedRecord[];
  const cases: CaseRecord[] = [];

  for (const rec of records) {
    try {
      const decryptedJson = await decryptData(rec.encrypted, key);
      cases.push(JSON.parse(decryptedJson) as CaseRecord);
    } catch (err) {
      console.error(`Failed to decrypt case ${rec.id}:`, err);
    }
  }

  return cases.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function getCaseById(caseId: string, key: CryptoKey): Promise<CaseRecord | null> {
  if (!key) throw new VaultLockedError();
  const db = await getDb();
  const record = (await db.get('cases', caseId)) as StoredEncryptedRecord | undefined;
  if (!record) return null;
  const decryptedJson = await decryptData(record.encrypted, key);
  return JSON.parse(decryptedJson) as CaseRecord;
}

export async function deleteCase(caseId: string, _key: CryptoKey): Promise<void> {
  const db = await getDb();
  await db.delete('cases', caseId);

  // Cascade delete associated links, reports, evidence
  const tx = db.transaction(['links', 'reports', 'evidence'], 'readwrite');
  const linksIndex = tx.objectStore('links').index('by_case');
  let linkCursor = await linksIndex.openCursor(caseId);
  while (linkCursor) {
    await linkCursor.delete();
    linkCursor = await linkCursor.continue();
  }

  const reportsIndex = tx.objectStore('reports').index('by_case');
  let reportCursor = await reportsIndex.openCursor(caseId);
  while (reportCursor) {
    await reportCursor.delete();
    reportCursor = await reportCursor.continue();
  }

  const evidenceIndex = tx.objectStore('evidence').index('by_case');
  let evidenceCursor = await evidenceIndex.openCursor(caseId);
  while (evidenceCursor) {
    await evidenceCursor.delete();
    evidenceCursor = await evidenceCursor.continue();
  }

  await tx.done;
}

/* ---------------- Links Operations (Encrypted) ---------------- */

export async function saveLink(linkRecord: LinkRecord, key: CryptoKey): Promise<void> {
  if (!key) throw new VaultLockedError();
  const db = await getDb();
  const encrypted = await encryptData(JSON.stringify(linkRecord), key);
  const stored: StoredEncryptedRecord = {
    id: linkRecord.id,
    caseId: linkRecord.caseId,
    encrypted,
  };
  await db.put('links', stored);
}

export async function getLinksByCase(caseId: string, key: CryptoKey): Promise<LinkRecord[]> {
  if (!key) throw new VaultLockedError();
  const db = await getDb();
  const records = (await db.getAllFromIndex('links', 'by_case', caseId)) as StoredEncryptedRecord[];
  const links: LinkRecord[] = [];

  for (const rec of records) {
    try {
      const decrypted = await decryptData(rec.encrypted, key);
      links.push(JSON.parse(decrypted) as LinkRecord);
    } catch (err) {
      console.error(`Failed to decrypt link ${rec.id}:`, err);
    }
  }

  return links;
}

export async function deleteLink(linkId: string): Promise<void> {
  const db = await getDb();
  await db.delete('links', linkId);
}

/* ---------------- Reports Operations (Encrypted) ---------------- */

export async function saveReport(reportRecord: ReportRecord, key: CryptoKey): Promise<void> {
  if (!key) throw new VaultLockedError();
  const db = await getDb();
  const encrypted = await encryptData(JSON.stringify(reportRecord), key);
  const stored: StoredEncryptedRecord = {
    id: reportRecord.id,
    caseId: reportRecord.caseId,
    encrypted,
  };
  await db.put('reports', stored);
}

export async function getReportsByCase(caseId: string, key: CryptoKey): Promise<ReportRecord[]> {
  if (!key) throw new VaultLockedError();
  const db = await getDb();
  const records = (await db.getAllFromIndex('reports', 'by_case', caseId)) as StoredEncryptedRecord[];
  const reports: ReportRecord[] = [];

  for (const rec of records) {
    try {
      const decrypted = await decryptData(rec.encrypted, key);
      reports.push(JSON.parse(decrypted) as ReportRecord);
    } catch (err) {
      console.error(`Failed to decrypt report ${rec.id}:`, err);
    }
  }

  return reports.sort(
    (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
  );
}

/* ---------------- Evidence Operations (Encrypted) ---------------- */

export async function saveEvidenceEntry(entry: EvidenceEntry, key: CryptoKey): Promise<void> {
  if (!key) throw new VaultLockedError();
  const db = await getDb();
  const encrypted = await encryptData(JSON.stringify(entry), key);
  const stored: StoredEncryptedRecord = {
    id: entry.id,
    caseId: entry.caseId,
    seq: entry.seq,
    encrypted,
  };
  await db.put('evidence', stored);
}

export const saveEvidence = saveEvidenceEntry;

export async function getEvidenceByCase(caseId: string, key: CryptoKey): Promise<EvidenceEntry[]> {
  if (!key) throw new VaultLockedError();
  const db = await getDb();
  const records = (await db.getAllFromIndex('evidence', 'by_case', caseId)) as StoredEncryptedRecord[];
  const entries: EvidenceEntry[] = [];

  for (const rec of records) {
    try {
      const decrypted = await decryptData(rec.encrypted, key);
      entries.push(JSON.parse(decrypted) as EvidenceEntry);
    } catch (err) {
      console.error(`Failed to decrypt evidence ${rec.id}:`, err);
    }
  }

  return entries.sort((a, b) => a.seq - b.seq);
}

/* ---------------- Re-encrypt Vault (Passphrase Change) ---------------- */

export async function changeVaultPassphrase(
  oldKey: CryptoKey,
  newPassphrase: string,
): Promise<{ newKey: CryptoKey; newVault: Vault }> {
  if (!oldKey) throw new VaultLockedError();
  const db = await getDb();

  // 1. Fetch all records using old key
  const cases = await getCases(oldKey);
  const allLinks: LinkRecord[] = [];
  const allReports: ReportRecord[] = [];
  const allEvidence: EvidenceEntry[] = [];

  for (const c of cases) {
    const l = await getLinksByCase(c.id, oldKey);
    const r = await getReportsByCase(c.id, oldKey);
    const e = await getEvidenceByCase(c.id, oldKey);
    allLinks.push(...l);
    allReports.push(...r);
    allEvidence.push(...e);
  }

  // 2. Create new vault credentials with 600,000 iterations
  const { createVault } = await import('./crypto');
  const { vault: newVault, key: newKey } = await createVault(newPassphrase);

  // 3. Re-encrypt all records with new key
  for (const c of cases) {
    const encrypted = await encryptData(JSON.stringify(c), newKey);
    await db.put('cases', { id: c.id, encrypted });
  }

  for (const l of allLinks) {
    const encrypted = await encryptData(JSON.stringify(l), newKey);
    await db.put('links', { id: l.id, caseId: l.caseId, encrypted });
  }

  for (const r of allReports) {
    const encrypted = await encryptData(JSON.stringify(r), newKey);
    await db.put('reports', { id: r.id, caseId: r.caseId, encrypted });
  }

  for (const e of allEvidence) {
    const encrypted = await encryptData(JSON.stringify(e), newKey);
    await db.put('evidence', { id: e.id, caseId: e.caseId, seq: e.seq, encrypted });
  }

  // 4. Save new vault metadata
  await saveVaultMetadata(newVault);
  await logAuditEvent('unlock');

  return { newKey, newVault };
}

/* ---------------- Backup Export & Import ---------------- */

export interface BackupContainer {
  format: 'pratikar_encrypted_backup';
  schemaVersion: 1;
  createdAt: string;
  payload: EncryptedPayload;
}

export async function exportEncryptedBackup(key: CryptoKey): Promise<string> {
  if (!key) throw new VaultLockedError();
  const cases = await getCases(key);
  const links: LinkRecord[] = [];
  const reports: ReportRecord[] = [];
  const evidence: EvidenceEntry[] = [];

  for (const c of cases) {
    const l = await getLinksByCase(c.id, key);
    const r = await getReportsByCase(c.id, key);
    const e = await getEvidenceByCase(c.id, key);
    links.push(...l);
    reports.push(...r);
    evidence.push(...e);
  }

  const plainBackup = {
    cases,
    links,
    reports,
    evidence,
  };

  const encrypted = await encryptData(JSON.stringify(plainBackup), key);
  const container: BackupContainer = {
    format: 'pratikar_encrypted_backup',
    schemaVersion: 1,
    createdAt: new Date().toISOString(),
    payload: encrypted,
  };

  await logAuditEvent('export');
  return JSON.stringify(container, null, 2);
}

export async function importEncryptedBackup(
  key: CryptoKey,
  jsonString: string,
): Promise<{ casesCount: number; evidenceCount: number }> {
  if (!key) throw new VaultLockedError();

  let container: unknown;
  try {
    container = JSON.parse(jsonString);
  } catch {
    throw new Error('Invalid JSON file format.');
  }

  if (
    typeof container !== 'object' ||
    container === null ||
    (container as BackupContainer).format !== 'pratikar_encrypted_backup' ||
    (container as BackupContainer).schemaVersion !== 1
  ) {
    throw new Error('Unsupported or invalid backup format. Schema version must be 1.');
  }

  const validContainer = container as BackupContainer;
  let decrypted: string;
  try {
    decrypted = await decryptData(validContainer.payload, key);
  } catch {
    throw new Error('Failed to decrypt backup. The passphrase of this vault does not match the backup.');
  }

  const parsed = JSON.parse(decrypted) as {
    cases: CaseRecord[];
    links: LinkRecord[];
    reports: ReportRecord[];
    evidence: EvidenceEntry[];
  };

  if (!Array.isArray(parsed.cases) || !Array.isArray(parsed.evidence)) {
    throw new Error('Corrupted backup content structure.');
  }

  const db = await getDb();

  for (const c of parsed.cases) {
    await saveCase(c, key);
  }
  for (const l of parsed.links || []) {
    await saveLink(l, key);
  }
  for (const r of parsed.reports || []) {
    await saveReport(r, key);
  }
  for (const e of parsed.evidence || []) {
    const encrypted = await encryptData(JSON.stringify(e), key);
    await db.put('evidence', { id: e.id, caseId: e.caseId, seq: e.seq, encrypted });
  }

  await logAuditEvent('import');
  return {
    casesCount: parsed.cases.length,
    evidenceCount: parsed.evidence.length,
  };
}

/* ---------------- Demo Case (Section 20) ---------------- */

export const DEMO_CASE_ID = 'demo-case-pratikar-fictional-001';

export async function loadDemoCase(key: CryptoKey): Promise<CaseRecord> {
  if (!key) throw new VaultLockedError();
  const now = new Date();
  const submitted20hAgo = new Date(now.getTime() - 20 * 60 * 60 * 1000);
  const submitted30hAgo = new Date(now.getTime() - 30 * 60 * 60 * 1000);

  const demoCase: CaseRecord = {
    id: DEMO_CASE_ID,
    nickname: 'DEMO CASE - NOT REAL',
    createdAt: submitted30hAgo.toISOString(),
    updatedAt: now.toISOString(),
    mode: 'self',
    situation: ['threatened', 'morphed'],
    platforms: ['instagram', 'x'],
    demandsMade: {
      money: true,
      moreImages: true,
      other: false,
      notes: 'Demo extortion threat via anonymous handle. Demanded funds within 24h.',
    },
    offenderKnown: 'unknown',
    identifiers: ['@fictional_demo_handle', '+91 99999 00000'],
    personalDetails: {
      name: 'Sample Complainant (Demo)',
      email: 'demo@example.org',
    },
    status: 'active',
  };

  const demoLink1: LinkRecord = {
    id: 'demo-link-1',
    caseId: DEMO_CASE_ID,
    url: 'https://example.com/demo-post-1',
    platform: 'Instagram',
    firstSeenAt: submitted30hAgo.toISOString(),
    notes: 'Fictional demo URL for testing',
    status: 'visible',
  };

  const demoLink2: LinkRecord = {
    id: 'demo-link-2',
    caseId: DEMO_CASE_ID,
    url: 'https://example.org/demo-post-2',
    platform: 'X',
    firstSeenAt: submitted30hAgo.toISOString(),
    notes: 'Fictional demo URL for testing',
    status: 'visible',
  };

  // Pending report (4h remaining of 24h window)
  const demoReportPending: ReportRecord = {
    id: 'demo-report-pending',
    caseId: DEMO_CASE_ID,
    platform: 'Instagram',
    channel: 'platform',
    submittedAt: submitted20hAgo.toISOString(),
    dueAt: new Date(submitted20hAgo.getTime() + 24 * 60 * 60 * 1000).toISOString(),
    referenceNumber: 'IG-DEMO-REF-9876',
    linkIds: [demoLink1.id],
    outcome: 'pending',
    notes: 'Submitted via in-app reporting tool',
  };

  // Overdue report (submitted 30h ago, due 6h ago -> triggers escalation ladder!)
  const demoReportOverdue: ReportRecord = {
    id: 'demo-report-overdue',
    caseId: DEMO_CASE_ID,
    platform: 'X',
    channel: 'followup',
    submittedAt: submitted30hAgo.toISOString(),
    dueAt: new Date(submitted30hAgo.getTime() + 24 * 60 * 60 * 1000).toISOString(),
    referenceNumber: 'X-DEMO-TICKET-5432',
    linkIds: [demoLink2.id],
    outcome: 'noResponse',
    notes: 'Platform missed 24h deadline; requires Grievance Officer and GAC escalation.',
  };

  await saveCase(demoCase, key);
  await saveLink(demoLink1, key);
  await saveLink(demoLink2, key);
  await saveReport(demoReportPending, key);
  await saveReport(demoReportOverdue, key);

  // Add initial hash-chained evidence
  const { appendEvidenceEntry } = await import('./hashchain');
  await appendEvidenceEntry(
    DEMO_CASE_ID,
    'threat_received',
    {
      sender: '@fictional_demo_handle',
      messageText: 'Send payment or morphed image will be posted on social media (DEMO DATA)',
      receivedAt: submitted30hAgo.toISOString(),
    },
    key,
  );

  return demoCase;
}

export async function removeDemoCase(key: CryptoKey): Promise<void> {
  if (!key) throw new VaultLockedError();
  const db = await getDb();
  await db.delete('cases', DEMO_CASE_ID);

  // Clean associated links, reports, and evidence
  const links = (await db.getAllFromIndex('links', 'by_case', DEMO_CASE_ID)) as StoredEncryptedRecord[];
  for (const l of links) await db.delete('links', l.id);

  const reports = (await db.getAllFromIndex('reports', 'by_case', DEMO_CASE_ID)) as StoredEncryptedRecord[];
  for (const r of reports) await db.delete('reports', r.id);

  const evidence = (await db.getAllFromIndex('evidence', 'by_case', DEMO_CASE_ID)) as StoredEncryptedRecord[];
  for (const e of evidence) await db.delete('evidence', e.id);
}

/* ---------------- Audit Events (Unencrypted Timestamps Only) ---------------- */

export async function logAuditEvent(type: AuditEvent['type']): Promise<void> {
  try {
    const db = await getDb();
    const event: AuditEvent = {
      id: crypto.randomUUID(),
      type,
      timestamp: new Date().toISOString(),
    };
    await db.put('audit', event);
  } catch (err) {
    console.warn('Failed to record audit event:', err);
  }
}

export async function getAuditEvents(): Promise<AuditEvent[]> {
  try {
    const db = await getDb();
    return (await db.getAll('audit')) as AuditEvent[];
  } catch {
    return [];
  }
}

/* ---------------- Emergency Wipe ---------------- */

export async function wipeAllData(): Promise<void> {
  if (dbPromise) {
    try {
      const db = await dbPromise;
      // Clear all object stores first so no data remains even if deleteDatabase is blocked
      const storeNames = Array.from(db.objectStoreNames);
      if (storeNames.length > 0) {
        const tx = db.transaction(storeNames, 'readwrite');
        for (const name of storeNames) {
          await tx.objectStore(name).clear();
        }
        await tx.done;
      }
      db.close();
    } catch {
      // Proceed with deleteDatabase even if store clearing fails
    }
    dbPromise = null;
  }

  // Delete IndexedDB database completely (do NOT unregister SW or clear offline static cache)
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    req.onblocked = () => resolve();
  });

  // Clear local/session storage
  localStorage.clear();
  sessionStorage.clear();
}

