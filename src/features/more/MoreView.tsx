import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../../lib/i18n';
import { Button, Card, CardContent } from '../../components';

function MoreIcon({ kind }: { kind: 'inbox' | 'helplines' | 'settings' }) {
  const cls = 'h-5 w-5 text-primary shrink-0';
  if (kind === 'inbox') {
    return (
      <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-4l-2 3h-4l-2-3H4" />
      </svg>
    );
  }
  if (kind === 'helplines') {
    return (
      <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
      </svg>
    );
  }
  return (
    <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  );
}

export const MoreView: React.FC = () => {
  const { t } = useI18n();
  const navigate = useNavigate();

  const items: Array<{ to: string; title: string; kind: 'inbox' | 'helplines' | 'settings' }> = [
    { to: '/inbox', title: t('more.inboxTitle'), kind: 'inbox' },
    { to: '/helplines', title: t('more.helplinesTitle'), kind: 'helplines' },
    { to: '/settings', title: t('more.settingsTitle'), kind: 'settings' },
  ];

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{t('more.title')}</h1>
        <p className="text-base text-muted-foreground">{t('more.subtitle')}</p>
      </div>

      <div className="space-y-3">
        {items.map((item) => (
          <Card key={item.to} className="border-border">
            <CardContent className="p-3">
              <Button
                type="button"
                variant="outline"
                fullWidth
                className="min-h-[52px] justify-between px-4 text-left text-base"
                onClick={() => navigate(item.to)}
              >
                <span className="flex items-center gap-3">
                  <MoreIcon kind={item.kind} />
                  <span className="font-semibold text-foreground">{item.title}</span>
                </span>
                <svg className="h-5 w-5 text-muted-foreground shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <details className="rounded-lg border border-border bg-surface p-4 text-base text-muted-foreground">
        <summary className="cursor-pointer font-semibold text-foreground">
          {t('about.title')}
        </summary>
        <div className="mt-3 space-y-2.5 leading-relaxed text-base">
          <p>{t('about.securityBody')}</p>
          <p>{t('about.legalBody')}</p>
          <p>{t('about.limitsBody')}</p>
          <p>{t('about.verifyBody')}</p>
          <p className="text-sm text-muted-foreground">
            Build: {typeof __APP_BUILD_VERSION__ !== 'undefined' ? __APP_BUILD_VERSION__ : 'dev'}
          </p>
        </div>
      </details>
    </div>
  );
};
