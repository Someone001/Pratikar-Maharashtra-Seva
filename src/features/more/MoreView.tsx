import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../../lib/i18n';
import { getCaptureInboxCount } from '../../lib/storage';
import { Badge, Button, Card, CardContent } from '../../components';

export const MoreView: React.FC = () => {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [inboxCount, setInboxCount] = useState(0);

  useEffect(() => {
    void getCaptureInboxCount().then(setInboxCount);
  }, []);

  const items = [
    {
      to: '/inbox',
      title: t('more.inboxTitle'),
      desc: t('more.inboxDesc'),
      icon: '📥',
      badge: inboxCount > 0 ? String(inboxCount) : undefined,
    },
    { to: '/evidence', title: t('more.evidenceTitle'), desc: t('more.evidenceDesc'), icon: '🛡️' },
    { to: '/reports', title: t('more.reportsTitle'), desc: t('more.reportsDesc'), icon: '⏱️' },
    { to: '/documents', title: t('more.documentsTitle'), desc: t('more.documentsDesc'), icon: '📄' },
    { to: '/helplines', title: t('more.helplinesTitle'), desc: t('more.helplinesDesc'), icon: '📞' },
    { to: '/sample', title: t('more.sampleTitle'), desc: t('more.sampleDesc'), icon: '✨' },
    { to: '/settings', title: t('more.settingsTitle'), desc: t('more.settingsDesc'), icon: '⚙️' },
  ];

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-foreground">{t('more.title')}</h1>
        <p className="text-sm text-muted-foreground">{t('more.subtitle')}</p>
      </div>

      <div className="space-y-3">
        {items.map((item) => (
          <Card key={item.to} className="border-border">
            <CardContent className="p-3">
              <Button
                type="button"
                variant="ghost"
                fullWidth
                className="min-h-[52px] justify-between text-left gap-3"
                onClick={() => navigate(item.to)}
              >
                <div className="flex items-center gap-3">
                  <span className="text-xl" aria-hidden="true">
                    {item.icon}
                  </span>
                  <div>
                    <span className="block text-sm font-semibold text-foreground">{item.title}</span>
                    <span className="block text-xs text-muted-foreground font-normal">
                      {item.desc}
                    </span>
                  </div>
                </div>
                {item.badge && <Badge variant="info">{item.badge}</Badge>}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <details className="rounded-lg border border-border bg-surface/40 p-4 text-xs text-muted-foreground">
        <summary className="cursor-pointer font-semibold text-foreground">
          {t('more.howItWorksTitle')}
        </summary>
        <p className="mt-2 leading-relaxed">{t('more.howItWorksBody')}</p>
      </details>

      <p className="text-xs text-muted-foreground text-center pt-2">
        {t('app.disclaimerNotice')}
      </p>
    </div>
  );
};
