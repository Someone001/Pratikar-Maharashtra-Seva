import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import type { Vault } from '../../types';
import { createVault, unlockVault } from '../../lib/crypto';
import { abortAllActiveCaptures, stopAllActiveCapturesAndSave } from '../../lib/capture';
import {
  getVaultMetadata,
  hasVault,
  saveVaultMetadata,
  migrateVaultV1ToV2,
  logAuditEvent,
  wipeAllData,
  getSettings,
} from '../../lib/storage';

import {
  applyDocumentBranding,
  isNotesModeActive,
  setNotesModeActive,
} from '../../lib/notesMode';

export interface VaultContextType {
  isInitialized: boolean;
  isUnlocked: boolean;
  isNotesUnlocked: boolean;
  notesMode: boolean;
  setNotesMode: (active: boolean) => void;
  activeKey: CryptoKey | null;
  activePrivateKey: CryptoKey | null;
  activeSlotIndex: 0 | 1 | null;
  initVault: (passphrase: string, alternatePassphrase?: string) => Promise<boolean>;
  unlock: (passphrase: string) => Promise<boolean>;
  lock: (broadcast?: boolean) => void;
  triggerQuickExit: () => Promise<void>;
  wipe: () => Promise<void>;
  isLoading: boolean;
  isStorageAvailable: boolean;
  isCorruptVault: boolean;
  startFresh: () => Promise<void>;
}

const VaultContext = createContext<VaultContextType | null>(null);

const BROADCAST_CHANNEL_NAME = 'pratikar_vault_channel';

export const VaultProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isInitialized, setIsInitialized] = useState<boolean>(false);
  const [activeKey, setActiveKey] = useState<CryptoKey | null>(null);
  const [activePrivateKey, setActivePrivateKey] = useState<CryptoKey | null>(null);
  const [activeSlotIndex, setActiveSlotIndex] = useState<0 | 1 | null>(null);
  const [isNotesUnlocked, setIsNotesUnlocked] = useState<boolean>(false);
  const [notesMode, setNotesModeState] = useState<boolean>(() => isNotesModeActive());
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isStorageAvailable, setIsStorageAvailable] = useState<boolean>(true);
  const [isCorruptVault, setIsCorruptVault] = useState<boolean>(false);

  const setNotesMode = useCallback((active: boolean) => {
    setNotesModeActive(active);
    setNotesModeState(active);
  }, []);

  useEffect(() => {
    const active = isNotesModeActive();
    if (active) {
      setNotesModeActive(true);
      setNotesModeState(true);
    } else {
      applyDocumentBranding(false);
    }
  }, []);

  const idleTimerRef = useRef<number | null>(null);
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);

  const lock = useCallback((broadcast = true) => {
    try {
      if (idleTimerRef.current) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
    } catch {
      // Ignore timer cleanup errors
    }

    try {
      void stopAllActiveCapturesAndSave().catch(() => {
        abortAllActiveCaptures();
      });
    } catch {
      // Ignore capture cleanup errors
    }

    setActiveKey(null);
    setActivePrivateKey(null);
    setActiveSlotIndex(null);
    setIsNotesUnlocked(false);

    try {
      void logAuditEvent('lock').catch(() => {});
    } catch {
      // Ignore audit log errors
    }

    try {
      if (typeof window !== 'undefined') {
        const targetHash = isNotesModeActive() ? '#/notes' : '#/';
        if (window.location.hash !== targetHash) {
          window.location.hash = targetHash;
        }
      }
    } catch {
      // Ignore navigation errors
    }

    if (broadcast && broadcastChannelRef.current) {
      try {
        broadcastChannelRef.current.postMessage({ type: 'LOCK' });
      } catch {
        // BroadcastChannel may fail in restricted sandboxes
      }
    }
  }, []);

  const triggerQuickExit = useCallback(async () => {
    lock(true);
    let destination = 'https://www.google.com';
    try {
      const settings = await getSettings();
      if (settings.quickExitUrl) {
        destination = settings.quickExitUrl;
      }
    } catch {
      // Fallback destination on storage error
    }
    window.location.replace(destination);
  }, [lock]);

  const resetIdleTimer = useCallback(async () => {
    if (idleTimerRef.current) {
      window.clearTimeout(idleTimerRef.current);
    }
    if (!activeKey && !isNotesUnlocked) return;

    try {
      const settings = await getSettings();
      const minutes = settings.autoLockMinutes ?? 5;
      if (minutes <= 0) {
        return; // 'never' selected
      }
      idleTimerRef.current = window.setTimeout(() => {
        lock(true);
      }, minutes * 60 * 1000);
    } catch {
      // Default fallback 5 minutes
      idleTimerRef.current = window.setTimeout(() => {
        lock(true);
      }, 5 * 60 * 1000);
    }
  }, [activeKey, isNotesUnlocked, lock]);

  // Set up BroadcastChannel for multi-tab lock
  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
        bc.onmessage = (event) => {
          if (event.data?.type === 'LOCK') {
            lock(false);
          } else if (event.data?.type === 'WIPE') {
            abortAllActiveCaptures();
            setActiveKey(null);
            setActivePrivateKey(null);
            setActiveSlotIndex(null);
            setIsInitialized(false);
          }
        };
        broadcastChannelRef.current = bc;
      } catch {
        // Fallback for environments without BroadcastChannel
      }
    }

    return () => {
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.close();
      }
    };
  }, [lock]);

  // Global Double-Escape key listener for Panic / Quick Exit
  useEffect(() => {
    let lastEscapeTime = 0;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const openDialog = document.querySelector('dialog[open]');
        // If a modal dialog is open, let the first Escape close the dialog
        if (openDialog) {
          return;
        }

        const now = Date.now();
        if (now - lastEscapeTime < 500) {
          triggerQuickExit();
        }
        lastEscapeTime = now;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [triggerQuickExit]);

  // Load vault initialization state on mount
  useEffect(() => {
    hasVault()
      .then((exists) => {
        setIsInitialized(exists);
        setIsStorageAvailable(true);
        setIsCorruptVault(false);
      })
      .catch((err) => {
        if (err instanceof Error && err.message === 'CORRUPT_VAULT_HEADER') {
          setIsCorruptVault(true);
          setIsStorageAvailable(true);
        } else {
          setIsStorageAvailable(false);
        }
        setIsInitialized(false);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, []);

  // Set up idle tracking and pagehide listeners when unlocked (real space or Notes app)
  useEffect(() => {
    if (!activeKey && !isNotesUnlocked) return;

    resetIdleTimer();

    const handleUserActivity = () => {
      resetIdleTimer();
    };
    const handleVisibilityChange = () => {
      // Auto-lock when tab is hidden or backgrounded
      if (document.visibilityState === 'hidden') {
        lock(true);
      }
    };
    const handlePageHide = () => {
      lock(true);
    };
    const handlePageShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        lock(true);
      }
    };
    const handleFreezeOrResume = () => {
      lock(true);
    };

    window.addEventListener('mousemove', handleUserActivity);
    window.addEventListener('keydown', handleUserActivity);
    window.addEventListener('touchstart', handleUserActivity);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('pageshow', handlePageShow);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('freeze', handleFreezeOrResume);
    document.addEventListener('resume', handleFreezeOrResume);

    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      window.removeEventListener('mousemove', handleUserActivity);
      window.removeEventListener('keydown', handleUserActivity);
      window.removeEventListener('touchstart', handleUserActivity);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('pageshow', handlePageShow);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('freeze', handleFreezeOrResume);
      document.removeEventListener('resume', handleFreezeOrResume);
    };
  }, [activeKey, isNotesUnlocked, resetIdleTimer, lock]);

  const initVault = async (
    passphrase: string,
    alternatePassphrase?: string,
  ): Promise<boolean> => {
    try {
      const { vault, key, privateKey } = await createVault(passphrase, alternatePassphrase);
      await saveVaultMetadata(vault);
      setActiveKey(key);
      setActivePrivateKey(privateKey);
      setActiveSlotIndex(0);
      setIsInitialized(true);
      await logAuditEvent('unlock');
      return true;
    } catch (err) {
      console.error('Failed to initialize vault:', err);
      return false;
    }
  };

  const unlock = async (passphrase: string): Promise<boolean> => {
    try {
      const vault: Vault | null = await getVaultMetadata();
      if (!vault) return false;

      const result = await unlockVault(passphrase, vault);
      if (!result) {
        return false;
      }

      if (result.slotIndex === 1) {
        setActiveKey(null);
        setActivePrivateKey(null);
        setActiveSlotIndex(1);
        setIsNotesUnlocked(true);
        return true;
      }

      const { key, slotIndex } = result;
      let { privateKey } = result;
      if (vault.version === 1) {
        const migrated = await migrateVaultV1ToV2(vault, key);
        privateKey = migrated.privateKey;
      }

      setIsNotesUnlocked(false);
      setActiveKey(key);
      setActivePrivateKey(privateKey);
      setActiveSlotIndex(slotIndex);
      await logAuditEvent('unlock');
      return true;
    } catch (err) {
      console.error('Failed to unlock vault:', err);
      return false;
    }
  };

  const wipe = async (): Promise<void> => {
    abortAllActiveCaptures();
    if (idleTimerRef.current) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    if (broadcastChannelRef.current) {
      try {
        broadcastChannelRef.current.postMessage({ type: 'WIPE' });
      } catch {
        // Ignore broadcast error
      }
    }
    await wipeAllData();
    try {
      localStorage.removeItem('pratikar_notes_app_v1');
    } catch {
      // Ignore storage error
    }
    setActiveKey(null);
    setActivePrivateKey(null);
    setActiveSlotIndex(null);
    setIsNotesUnlocked(false);
    setIsInitialized(false);
    setIsCorruptVault(false);
  };

  const startFresh = async (): Promise<void> => {
    await wipe();
  };

  const isUnlocked = activeKey !== null;

  return (
    <VaultContext.Provider
      value={{
        isInitialized,
        isUnlocked,
        isNotesUnlocked,
        notesMode,
        setNotesMode,
        activeKey,
        activePrivateKey,
        activeSlotIndex,
        initVault,
        unlock,
        lock,
        triggerQuickExit,
        wipe,
        isLoading,
        isStorageAvailable,
        isCorruptVault,
        startFresh,
      }}
    >
      {children}
    </VaultContext.Provider>
  );
};

export function useVault(): VaultContextType {
  const ctx = useContext(VaultContext);
  if (!ctx) {
    throw new Error('useVault must be used within a VaultProvider');
  }
  return ctx;
}

