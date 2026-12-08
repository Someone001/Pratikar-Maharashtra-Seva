import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useI18n } from '../lib/i18n';
import { useVault } from '../features/vault/VaultContext';
import { usePwa } from '../features/pwa/PwaContext';
import { PanicButton } from '../components/PanicButton';

export interface NavigationProps {
  isCamouflage?: boolean;
}

type NavIconName = 'home' | 'removal' | 'proof' | 'helplines' | 'more';

function NavIcon({ name }: { name: NavIconName }) {
  const cls = 'h-5 w-5 shrink-0';
  if (name === 'home') {
    return (
      <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1v-9.5z" />
      </svg>
    );
  }
  if (name === 'removal') {
    return (
      <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    );
  }
  if (name === 'proof') {
    return (
      <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 4v5c0 4.5-3 8.5-7 9.5-4-1-7-5-7-9.5V7l7-4z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 12.5l1.75 1.75L14.75 10.5" />
      </svg>
    );
  }
  if (name === 'helplines') {
    return (
      <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
      </svg>
    );
  }
  return (
    <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  );
}

export const Navigation: React.FC<NavigationProps> = ({ isCamouflage = false }) => {
  const { t } = useI18n();
  const { isUnlocked, isInitialized, lock } = useVault();
  const { canInstall, isInstalled, isIosSafari, triggerInstall } = usePwa();
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  const navLinks: Array<{ to: string; label: string; icon: NavIconName }> = [
    { to: '/', label: t('nav.home'), icon: 'home' },
    { to: '/wizard', label: t('nav.removalRequest'), icon: 'removal' },
    { to: '/evidence', label: t('nav.proofList'), icon: 'proof' },
    { to: '/helplines', label: t('nav.helplinesShort'), icon: 'helplines' },
    { to: '/more', label: t('nav.more'), icon: 'more' },
  ];

  const handleInstallClick = async () => {
    if (canInstall) {
      await triggerInstall('notes');
      setShowInstallGuide(false);
    } else {
      setShowInstallGuide((prev) => !prev);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-card">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 px-3 py-2">
          {/* Non-interactive Brand / Title */}
          <div className="flex min-h-[40px] items-center gap-2 px-1">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy text-white font-bold text-base">
              {isCamouflage ? 'N' : 'प्र'}
            </div>
            <span className="font-bold tracking-tight text-strong text-base">
              {isCamouflage ? 'Notes' : t('app.nativeName')}
            </span>
          </div>

          {/* Right side controls: Install (Notes) [hidden when standalone] + Lock + Quick Exit */}
          <div className="relative flex flex-wrap items-center gap-1.5">
            {isInitialized && isUnlocked && (
              <>
                {!isInstalled && (
                  <button
                    type="button"
                    onClick={() => void handleInstallClick()}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-primary bg-card px-2.5 py-1.5 text-sm font-bold text-primary hover:bg-primary-tint transition-colors"
                  >
                    <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5 5-5M12 15V3" />
                    </svg>
                    <span>{t('nav.installNotesBtn')}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => lock(true)}
                  title={t('nav.lockVault')}
                  aria-label={t('nav.lockVault')}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-sm font-bold text-strong hover:bg-surface transition-colors"
                >
                  <svg className="h-4 w-4 text-strong shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  <span>{t('nav.lockVault')}</span>
                </button>
              </>
            )}

            <PanicButton variant="warm" className="min-h-[40px] px-2.5 py-1.5 text-sm" />

            {showInstallGuide && isInitialized && isUnlocked && !isInstalled && (
              <div
                role="dialog"
                aria-label={t('nav.installNotesBtn')}
                className="absolute right-0 top-full mt-2 w-72 rounded-card border border-border bg-card p-4 shadow-card space-y-2 z-50"
              >
                {isIosSafari ? (
                  <div className="space-y-1.5 text-sm text-foreground">
                    <p>{t('pwa.iosStepGuide')}</p>
                    <p className="text-muted-foreground">{t('pwa.iosInstallInsideWarning')}</p>
                  </div>
                ) : (
                  <p className="text-sm text-foreground">{t('pwa.manualInstallHint')}</p>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Thumb-reachable Bottom Navigation Bar (48px+ targets) */}
      <nav
        aria-label="Main Navigation"
        className="no-print fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-card pb-safe"
      >
        <div className="mx-auto grid max-w-4xl grid-cols-5 min-h-[4rem]">
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={({ isActive }) =>
                `relative flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-1 px-1 py-1.5 text-center transition-colors ${
                  isActive
                    ? 'text-strong font-bold'
                    : 'text-muted-foreground font-normal hover:text-strong'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 left-1/2 h-1 w-8 -translate-x-1/2 rounded-b-full bg-strong"
                    />
                  )}
                  <NavIcon name={link.icon} />
                  <span className="max-w-full text-[11px] sm:text-xs leading-tight break-words">
                    {link.label}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </>
  );
};
