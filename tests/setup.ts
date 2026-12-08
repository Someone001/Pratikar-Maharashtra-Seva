import '@testing-library/jest-dom';
import 'fake-indexeddb/auto';
import { vi } from 'vitest';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, vi.fn()],
    offlineReady: [false, vi.fn()],
    updateServiceWorker: vi.fn().mockResolvedValue(undefined),
  }),
}));

// Ensure Web Crypto API is accessible in jsdom test environment
if (!globalThis.crypto.subtle && globalThis.crypto) {
  // @ts-expect-error Node webcrypto fallback
  globalThis.crypto.subtle = globalThis.crypto.webcrypto?.subtle;
}
