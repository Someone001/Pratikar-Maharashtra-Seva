import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

export type InstallIdentity = 'pratikar' | 'notes';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface PwaContextType {
  isOfflineReady: boolean;
  isUpdateAvailable: boolean;
  canInstall: boolean;
  isInstalled: boolean;
  isIosSafari: boolean;
  installIdentity: InstallIdentity;
  setInstallIdentity: (identity: InstallIdentity) => void;
  triggerInstall: (identity?: InstallIdentity) => Promise<boolean>;
  applyUpdate: (isVaultUnlocked: boolean) => Promise<'applied' | 'locked_required'>;
}

const PwaContext = createContext<PwaContextType | null>(null);

function swapManifestLink(identity: InstallIdentity): void {
  if (typeof document === 'undefined') return;
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const targetHref =
    identity === 'notes'
      ? `${normalizedBase}manifest-notes.webmanifest`
      : `${normalizedBase}manifest.webmanifest`;

  let link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'manifest';
    document.head.appendChild(link);
  }
  link.href = targetHref;
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches === true ||
    nav.standalone === true
  );
}

function detectIosSafari(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent.toLowerCase();
  const isIos = /iphone|ipad|ipod/.test(ua);
  const isSafari = /safari/.test(ua) && !/crios|fxios|edgios/.test(ua);
  return isIos && isSafari && !detectStandalone();
}

export const PwaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOfflineReady, setIsOfflineReady] = useState(false);
  const [canInstall, setCanInstall] = useState(false);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => detectStandalone());
  const [isIosSafari] = useState<boolean>(() => detectIosSafari());
  const [installIdentity, setInstallIdentityState] = useState<InstallIdentity>('pratikar');

  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);

  const {
    needRefresh: [isUpdateAvailable],
    offlineReady: [swOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onOfflineReady() {
      setIsOfflineReady(true);
      if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
        void navigator.storage.persist().catch(() => {});
      }
    },
  });

  useEffect(() => {
    if (swOfflineReady) {
      setIsOfflineReady(true);
      if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
        void navigator.storage.persist().catch(() => {});
      }
    }
  }, [swOfflineReady]);

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      deferredPromptRef.current = e as BeforeInstallPromptEvent;
      setCanInstall(true);
    };

    const handleAppInstalled = () => {
      deferredPromptRef.current = null;
      setCanInstall(false);
      setIsInstalled(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const setInstallIdentity = useCallback((identity: InstallIdentity) => {
    setInstallIdentityState(identity);
    swapManifestLink(identity);
  }, []);

  const triggerInstall = useCallback(
    async (identity?: InstallIdentity): Promise<boolean> => {
      const chosen = identity ?? installIdentity;
      setInstallIdentityState(chosen);
      swapManifestLink(chosen);

      const promptEvent = deferredPromptRef.current;
      if (!promptEvent) return false;

      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === 'accepted') {
        deferredPromptRef.current = null;
        setCanInstall(false);
        setIsInstalled(true);
        return true;
      }
      return false;
    },
    [installIdentity],
  );

  const applyUpdate = useCallback(
    async (isVaultUnlocked: boolean): Promise<'applied' | 'locked_required'> => {
      if (isVaultUnlocked) {
        return 'locked_required';
      }
      await updateServiceWorker(true);
      return 'applied';
    },
    [updateServiceWorker],
  );

  return (
    <PwaContext.Provider
      value={{
        isOfflineReady,
        isUpdateAvailable,
        canInstall,
        isInstalled,
        isIosSafari,
        installIdentity,
        setInstallIdentity,
        triggerInstall,
        applyUpdate,
      }}
    >
      {children}
    </PwaContext.Provider>
  );
};

export function usePwa(): PwaContextType {
  const ctx = useContext(PwaContext);
  if (!ctx) {
    return {
      isOfflineReady: false,
      isUpdateAvailable: false,
      canInstall: false,
      isInstalled: false,
      isIosSafari: false,
      installIdentity: 'pratikar',
      setInstallIdentity: () => {},
      triggerInstall: async () => false,
      applyUpdate: async () => 'locked_required',
    };
  }
  return ctx;
}
