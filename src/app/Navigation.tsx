import React from 'react';
import { NavLink } from 'react-router-dom';
import { useI18n } from '../lib/i18n';
import { useVault } from '../features/vault/VaultContext';
import { PanicButton } from '../components/PanicButton';

export interface NavigationProps {
  isCamouflage: boolean;
}

export const Navigation: React.FC<NavigationProps> = ({ isCamouflage }) => {
  const { t } = useI18n();
  const { lock, isInitialized, isUnlocked } = useVault();

  const navLinks = [
    { to: '/', label: t('nav.home'), icon: '🏠' },
    { to: '/guided', label: t('nav.getHelp'), icon: '🛡️' },
    { to: '/cases', label: t('nav.cases'), icon: '📁' },
    { to: '/more', label: t('nav.more'), icon: '☰' },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 px-4 py-2.5">
          {/* Non-interactive Brand / Title */}
          <div className="flex min-h-[48px] items-center gap-2.5 px-1">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-base shadow-sm">
              {isCamouflage ? '📝' : 'प्र'}
            </div>
            <div>
              <span className="font-bold tracking-tight text-foreground text-base block">
                {isCamouflage ? 'Notes' : t('app.nativeName')}
              </span>
            </div>
          </div>

          {/* Right side controls: Lock (when private space is unlocked) + Quick Exit */}
          <div className="flex flex-wrap items-center gap-2">
            {isInitialized && isUnlocked && (
              <button
                type="button"
                onClick={() => lock(true)}
                title={t('nav.lockVault')}
                aria-label={t('nav.lockVault')}
                className="inline-flex min-h-[48px] items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 text-base font-medium text-foreground hover:bg-surface/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span aria-hidden="true">🔒</span>
                <span>{t('nav.lockVault')}</span>
              </button>
            )}

            <PanicButton />
          </div>
        </div>
      </header>

      {/* Thumb-reachable Bottom Navigation Bar (48px+ targets) */}
      <nav
        aria-label="Main Navigation"
        className="no-print fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-card/95 backdrop-blur-md pb-safe"
      >
        <div className="mx-auto grid max-w-4xl grid-cols-4 min-h-[4rem]">
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={({ isActive }) =>
                `flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-center text-base font-medium transition-colors ${
                  isActive ? 'text-primary font-bold' : 'text-muted-foreground hover:text-foreground'
                }`
              }
            >
              <span className="text-base" aria-hidden="true">
                {link.icon}
              </span>
              <span className="max-w-full truncate text-xs sm:text-sm">{link.label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </>
  );
};
