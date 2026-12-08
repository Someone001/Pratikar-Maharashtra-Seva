import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useI18n } from '../lib/i18n';
import { useVault } from '../features/vault/VaultContext';
import { usePwa } from '../features/pwa/PwaContext';
import { PanicButton } from '../components/PanicButton';

export interface NavigationProps {
  isCamouflage?: boolean;
}

function NavIcon({ name }: { name: 'home' | 'help' | 'cases' | 'more' }) {
  const cls = 'h-5 w-5';
  if (name === 'home') {
    return (
      <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1v-9.5z" />
      </svg>
    );
  }
  if (name === 'help') {
    return (
      <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 4v5c0 4.5-3 8.5-7 9.5-4-1-7-5-7-9.5V7l7-4z" />
      </svg>
    );
  }
  if (name === 'cases') {
    return (
      <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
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
  const { canInstall, isInstalled, isIosSafari, setInstallIdentity, triggerInstall } = usePwa();
  const [installMenuOpen, setInstallMenuOpen] = useState(false);
  const [manualInstallNote, setManualInstallNote] = useState(false);

  const navLinks: Array<{ to: string; label: string; icon: 'home' | 'help' | 'cases' | 'more' }> = [
    { to: '/', label: t('nav.home'), icon: 'home' },
    { to: '/guided', label: t('nav.getHelp'), icon: 'help' },
    { to: '/cases', label: t('nav.cases'), icon: 'cases' },
    { to: '/more', label: t('nav.more'), icon: 'more' },
  ];

  const handleInstallPratikar = async () => {
    setInstallIdentity('pratikar');
    if (canInstall) {
      await triggerInstall();
      setInstallMenuOpen(false);
    } else {
      setManualInstallNote(true);
    }
  };

  const handleInstallNotes = () => {
    setInstallIdentity('notes');
    setInstallMenuOpen(false);
    window.location.hash = '#/notes';
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-background">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 px-3 py-2">
          {/* Non-interactive Brand / Title */}
          <div className="flex min-h-[40px] items-center gap-2 px-1">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-semibold text-base">
              {isCamouflage ? 'N' : 'प्र'}
            </div>
            <span className="font-semibold tracking-tight text-strong text-base">
              {isCamouflage ? 'Notes' : t('app.nativeName')}
            </span>
          </div>

          {/* Right side controls: Install + Lock + Quick Exit (~40px height, fits 360px cleanly) */}
          <div className="relative flex flex-wrap items-center gap-1.5">
            {isInitialized && isUnlocked && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setManualInstallNote(false);
                    setInstallMenuOpen((prev) => !prev);
                  }}
                  aria-expanded={installMenuOpen}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-primary bg-background px-2.5 py-1.5 text-sm font-semibold text-primary hover:bg-primary-tint transition-colors"
                >
                  <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5 5-5M12 15V3" />
                  </svg>
                  <span>{isInstalled ? t('pwa.installedStatus') : t('nav.installBtn')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => lock(true)}
                  title={t('nav.lockVault')}
                  aria-label={t('nav.lockVault')}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-strong bg-background px-2.5 py-1.5 text-sm font-semibold text-strong hover:bg-surface transition-colors"
                >
                  <svg className="h-4 w-4 text-strong shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  <span>{t('nav.lockVault')}</span>
                </button>
              </>
            )}

            <PanicButton className="min-h-[40px] px-2.5 py-1.5 text-sm" />

            {installMenuOpen && isInitialized && isUnlocked && (
              <div
                role="dialog"
                aria-label={t('nav.installBtn')}
                className="absolute right-0 top-full mt-2 w-72 rounded-lg border border-border bg-card p-3 shadow-sm space-y-2 z-50"
              >
                {isInstalled ? (
                  <p className="text-base font-medium text-foreground">{t('pwa.installedStatus')}</p>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleInstallNotes}
                      className="w-full min-h-[44px] rounded-lg border border-border bg-background px-3 py-2 text-left text-base font-semibold text-foreground hover:bg-surface"
                    >
                      {t('pwa.installAsNotes')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleInstallPratikar()}
                      className="w-full min-h-[44px] rounded-lg bg-primary px-3 py-2 text-left text-base font-semibold text-primary-foreground hover:bg-primary-hover"
                    >
                      {t('pwa.installAsPratikar')}
                    </button>
                    {isIosSafari && (
                      <div className="space-y-1 pt-1 text-sm text-muted-foreground">
                        <p>{t('pwa.iosStepGuide')}</p>
                        <p>{t('pwa.iosStorageWarning')}</p>
                      </div>
                    )}
                    {manualInstallNote && !isIosSafari && (
                      <p className="pt-1 text-sm text-muted-foreground">{t('pwa.manualInstallHint')}</p>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Thumb-reachable Bottom Navigation Bar (48px+ targets) */}
      <nav
        aria-label="Main Navigation"
        className="no-print fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-background pb-safe"
      >
        <div className="mx-auto grid max-w-4xl grid-cols-4 min-h-[4rem]">
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={({ isActive }) =>
                `flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-1 px-1 text-center text-base transition-colors border-t-2 ${
                  isActive
                    ? 'border-primary text-primary font-semibold bg-primary-tint/50'
                    : 'border-transparent text-muted-foreground font-normal hover:text-foreground'
                }`
              }
            >
              <NavIcon name={link.icon} />
              <span className="max-w-full truncate text-xs sm:text-sm">{link.label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </>
  );
};
