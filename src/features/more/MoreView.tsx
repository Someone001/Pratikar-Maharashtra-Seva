import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../../lib/i18n';
import { Button, Card, CardContent } from '../../components';

export const MoreView: React.FC = () => {
  const { t } = useI18n();
  const navigate = useNavigate();

  const items = [
    { to: '/evidence', title: t('more.evidenceTitle'), desc: t('more.evidenceDesc'), icon: '🛡️' },
    { to: '/reports', title: t('more.reportsTitle'), desc: t('more.reportsDesc'), icon: '⏱️' },
    { to: '/documents', title: t('more.documentsTitle'), desc: t('more.documentsDesc'), icon: '📄' },
    { to: '/helplines', title: t('more.helplinesTitle'), desc: t('more.helplinesDesc'), icon: '📞' },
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
                className="min-h-[52px] justify-start text-left gap-3"
                onClick={() => navigate(item.to)}
              >
                <span className="text-xl" aria-hidden="true">
                  {item.icon}
                </span>
                <div>
                  <span className="block text-sm font-semibold text-foreground">{item.title}</span>
                  <span className="block text-xs text-muted-foreground font-normal">
                    {item.desc}
                  </span>
                </div>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <p className="text-xs text-muted-foreground text-center pt-2">
        {t('app.disclaimerNotice')}
      </p>
    </div>
  );
};
