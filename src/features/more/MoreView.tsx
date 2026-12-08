import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../../lib/i18n';
import { Button, Card, CardContent } from '../../components';

export const MoreView: React.FC = () => {
  const { t } = useI18n();
  const navigate = useNavigate();

  const items = [
    { to: '/inbox', title: t('more.inboxTitle'), icon: '📥' },
    { to: '/helplines', title: t('more.helplinesTitle'), icon: '📞' },
    { to: '/settings', title: t('more.settingsTitle'), icon: '⚙️' },
  ];

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-foreground">{t('more.title')}</h1>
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
                  <span className="text-xl" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span className="font-semibold text-foreground">{item.title}</span>
                </span>
                <span aria-hidden="true">→</span>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <details className="rounded-lg border border-border bg-surface/40 p-4 text-base text-muted-foreground">
        <summary className="cursor-pointer font-semibold text-foreground">
          {t('about.title')}
        </summary>
        <div className="mt-3 space-y-2.5 leading-relaxed text-base">
          <p>{t('about.securityBody')}</p>
          <p>{t('about.legalBody')}</p>
          <p>{t('about.limitsBody')}</p>
          <p>{t('about.verifyBody')}</p>
        </div>
      </details>
    </div>
  );
};
