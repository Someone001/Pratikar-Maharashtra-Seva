import React from 'react';
import { Navigation } from './Navigation';
import { useI18n } from '../lib/i18n';

export interface LayoutProps {
  children: React.ReactNode;
  isCamouflage: boolean;
}

export const Layout: React.FC<LayoutProps> = ({ children, isCamouflage }) => {
  const { t } = useI18n();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Navigation isCamouflage={isCamouflage} />

      <main className="flex-1 pb-6 pt-4 sm:pt-6">
        <div className="mx-auto max-w-6xl px-4">{children}</div>
      </main>

      <footer className="no-print border-t border-border bg-surface pt-5 pb-24 text-center text-sm text-muted-foreground">
        <div className="mx-auto max-w-6xl px-4 space-y-1.5">
          <p className="font-semibold text-foreground">
            {t('app.name')} • {t('app.nativeName')}
          </p>
          <p className="max-w-xl mx-auto leading-relaxed">{t('app.disclaimerNotice')}</p>
          <p className="max-w-xl mx-auto text-sm leading-relaxed text-muted-foreground">{t('app.tamperNotice')}</p>
        </div>
      </footer>
    </div>
  );
};
