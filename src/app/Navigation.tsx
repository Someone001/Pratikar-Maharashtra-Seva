import React from 'react';
import { NavLink } from 'react-router-dom';
import { useI18n } from '../lib/i18n';
import { useVault } from '../features/vault/VaultContext';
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

  const navLinks: Array<{ to: string; label: string; icon: 'home' | 'help' | 'cases' | 'more' }> = [
    { to: '/', label: t('nav.home'), icon: 'home' },
    { to: '/guided', label: t('nav.getHelp'), icon: 'help' },
    { to: '/cases', label: t('nav.cases'), icon: 'cases' },
    { to: '/more', label: t('nav.more'), icon: 'more' },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-background">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 px-4 py-2.5">
          {/* Non-interactive Brand / Title */}
          <div className="flex min-h-[48px] items-center gap-2.5 px-1">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground font-semibold text-base">
              {isCamouflage ? 'N' : 'प्र'}
            </div>
            <div>
              <span className="font-semibold tracking-tight text-strong text-base block">
                {isCamouflage ? 'Notes' : t('app.nativeName')}
              </span>
            </div>
          </div>

          {/* Right side controls: Lock (white with black border) + Quick Exit (solid black) */}
          <div className="flex flex-wrap items-center gap-2">
            {isInitialized && isUnlocked && (
              <button
                type="button"
                onClick={() => lock(true)}
                title={t('nav.lockVault')}
                aria-label={t('nav.lockVault')}
                className="inline-flex min-h-[48px] items-center gap-1.5 rounded-lg border border-strong bg-background px-3 py-2 text-base font-semibold text-strong hover:bg-surface transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <svg className="h-4 w-4 text-strong" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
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
