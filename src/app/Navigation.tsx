import React from 'react';
import { NavLink } from 'react-router-dom';
import { useI18n } from '../lib/i18n';
import { useVault } from '../features/vault/VaultContext';
import { PanicButton } from '../components/PanicButton';
import type { Language } from '../types';

export interface NavigationProps {
  isCamouflage: boolean;
}

export const Navigation: React.FC<NavigationProps> = ({ isCamouflage }) => {
  const { t, language, setLanguage } = useI18n();
  const { lock } = useVault();

  const navLinks = [
    { to: '/', label: t('nav.home'), icon: '🏠' },
    { to: '/guided', label: t('nav.getHelp'), icon: '🛡️' },
    { to: '/cases', label: t('nav.cases'), icon: '📁' },
    { to: '/more', label: t('nav.more'), icon: '☰' },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-2.5">
          {/* Brand / Logo */}
          <NavLink
            to="/"
            className="flex min-h-[48px] items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg px-1"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-sm shadow-sm">
              {isCamouflage ? '📝' : 'प्र'}
            </div>
            <div>
              <span className="font-bold tracking-tight text-foreground text-sm sm:text-base block">
                {isCamouflage ? 'Notes' : t('app.nativeName')}
              </span>
              {!isCamouflage && (
                <span className="text-[11px] text-muted-foreground block -mt-0.5">
                  {t('app.name')}
                </span>
              )}
            </div>
          </NavLink>

          {/* Right side controls: Language Switch + Lock + Quick Exit */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div
              className="flex items-center rounded-lg border border-border bg-surface p-0.5"
              role="group"
              aria-label="Select Language"
            >
              {(['en', 'hi', 'mr'] as const).map((l: Language) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLanguage(l)}
                  className={`min-h-[36px] px-2 py-1 text-xs font-semibold rounded transition-colors ${
                    language === l
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {l === 'en' ? 'EN' : l === 'hi' ? 'हिं' : 'मरा'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => lock(true)}
              title={t('nav.lockVault')}
              aria-label={t('nav.lockVault')}
              className="inline-flex min-h-[48px] items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground hover:bg-surface/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <svg className="h-4 w-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
              <span className="hidden sm:inline">{t('nav.lockVault')}</span>
            </button>

            <PanicButton />
          </div>
        </div>
      </header>

      {/* Thumb-reachable Bottom Navigation Bar (48px+ targets) */}
      <nav
        aria-label="Main Navigation"
        className="no-print fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-card/95 backdrop-blur-md pb-safe"
      >
        <div className="mx-auto grid max-w-4xl grid-cols-4 h-16">
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={({ isActive }) =>
                `flex min-h-[48px] flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors ${
                  isActive ? 'text-primary font-bold' : 'text-muted-foreground hover:text-foreground'
                }`
              }
            >
              <span className="text-base" aria-hidden="true">
                {link.icon}
              </span>
              <span>{link.label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </>
  );
};
