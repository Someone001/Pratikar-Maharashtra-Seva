export type Language = 'en' | 'hi' | 'mr';
export type TextSize = 'normal' | 'large' | 'xlarge';

export interface LocalizedString {
  en: string;
  hi: string;
  mr: string;
}

export interface KdfParams {
  name: 'PBKDF2';
  hash: 'SHA-256';
  iterations: number;
  salt: string; // Base64 encoded salt
}

export interface EncryptedPayload {
  iv: string; // Base64 encoded 12-byte IV
  ciphertext: string; // Base64 encoded ciphertext
}

export interface HybridEncryptedPayload {
  wrappedKey: string; // Base64 encoded RSA-OAEP wrapped AES-256-GCM key
  iv: string; // Base64 encoded 12-byte IV
  ciphertext: string; // Base64 encoded AES-256-GCM ciphertext
}

export interface VaultV1 {
  version: 1;
  kdf: KdfParams;
  verifier: EncryptedPayload;
  createdAt: string; // ISO 8601 UTC
}

export interface VaultSlot {
  kdf: KdfParams;
  verifier: EncryptedPayload;
  publicKey: string; // Base64 SPKI RSA-OAEP 3072-bit public key (plaintext)
  wrappedPrivateKey: EncryptedPayload; // AES-256-GCM encrypted fixed-length padded PKCS8 private key
}

export interface VaultV2 {
  version: 2;
  createdAt: string; // ISO 8601 UTC
  slots: VaultSlot[];
}

export type Vault = VaultV1 | VaultV2;

export interface PlaintextSettings {
  language: Language;
  textSize: TextSize;
  highContrast: boolean;
  reducedMotion: boolean;
  camouflageMode: boolean;
  autoLockMinutes: number; // 1, 5, 15, or -1 (never)
  quickExitUrl?: string; // default https://www.google.com
  devanagariNumerals?: boolean;
}

export type IncidentSituation =
  | 'shared'
  | 'threatened'
  | 'morphed'
  | 'fakeProfile'
  | 'other';

export type OffenderRelationship =
  | 'unknown'
  | 'expartner'
  | 'acquaintance'
  | 'stranger'
  | 'preferNot';

export interface CaseDemands {
  money: boolean;
  moreImages: boolean;
  other: boolean;
  notes?: string;
}

export interface ComplainantDetails {
  name?: string;
  phone?: string;
  email?: string;
}

export type CaseStatus = 'active' | 'resolved' | 'archived';

export interface CaseRecord {
  id: string; // UUID v4
  nickname: string;
  createdAt: string; // ISO 8601 UTC
  updatedAt: string;
  mode: 'self' | 'assisted';
  helperName?: string;
  situation: IncidentSituation[];
  platforms: string[];
  demandsMade: CaseDemands;
  offenderKnown: OffenderRelationship;
  identifiers?: string[];
  personalDetails?: ComplainantDetails;
  status: CaseStatus;
}

export type LinkStatus = 'visible' | 'removed' | 'unknown';

export interface LinkRecord {
  id: string;
  caseId: string;
  url: string;
  platform: string;
  firstSeenAt: string;
  notes?: string;
  status: LinkStatus;
}

export type ReportChannel =
  | 'platform'
  | 'followup'
  | 'escalation'
  | 'ncrp'
  | 'police';

export type ReportOutcome =
  | 'pending'
  | 'acknowledged'
  | 'removed'
  | 'partial'
  | 'rejected'
  | 'noResponse';

export interface ReportRecord {
  id: string;
  caseId: string;
  platform: string;
  channel: ReportChannel;
  submittedAt: string;
  sentAtMs?: number;
  referenceNumber?: string;
  linkIds: string[];
  dueAt: string; // Statutory 24-hour deadline
  dueAtMs?: number;
  outcome: ReportOutcome;
  outcomeAt?: string;
  notes?: string;
}

export type EvidenceType =
  | 'note'
  | 'link_seen'
  | 'threat_received'
  | 'report_submitted'
  | 'platform_reply'
  | 'file_hash'
  | 'outcome';

export interface EvidenceEntry {
  id: string;
  caseId: string;
  seq: number;
  createdAt: string; // ISO UTC
  tzOffsetMinutes: number;
  type: EvidenceType;
  fields: Record<string, unknown>;
  prevHash: string; // SHA-256 hex or "0" * 64 for genesis
  hash: string; // SHA-256 hex
}

export type AuditAction = 'unlock' | 'lock' | 'export' | 'import' | 'wipe';

export interface AuditEvent {
  id: string;
  type: AuditAction;
  timestamp: string; // ISO UTC
}

export type CaptureMode = 'audio' | 'video' | 'photo';

export interface CaptureLocation {
  latitude: number;
  longitude: number;
  accuracy: number;
  timestamp: number;
}

export interface CaptureInboxMetadata {
  mode: CaptureMode;
  mimeType: string;
  createdAt: string; // ISO UTC
  completedAt?: string; // ISO UTC
  durationMs?: number;
  totalBytes?: number;
  chunkCount: number;
  chunkHashes: string[]; // SHA-256 hex of each plaintext chunk
  manifestHash: string; // SHA-256 hex over chunkHashes
  location?: CaptureLocation;
}

export interface CaptureInboxItem {
  id: string;
  createdAt: string; // ISO UTC
  wrappedKey: string; // Base64 RSA-OAEP wrapped AES-256-GCM key for this recording's chunks
  encryptedMeta: HybridEncryptedPayload;
  status: 'recording' | 'complete';
}

export interface CaptureChunkRecord {
  id: string; // `${captureId}:${seq}`
  captureId: string;
  seq: number;
  iv: string; // Base64 unique 12-byte IV
  ciphertext: string; // Base64 AES-256-GCM ciphertext
  chunkHash: string; // SHA-256 hex of plaintext chunk
}

export interface CaptureChainEntry {
  id: string;
  seq: number;
  captureId: string;
  timestamp: string; // ISO UTC
  manifestHash: string;
  prevHash: string;
  entryHash: string;
}

export interface DecoyNote {
  id: string;
  title: string;
  body: string;
  done: boolean;
  updatedAt: string; // ISO UTC
}

