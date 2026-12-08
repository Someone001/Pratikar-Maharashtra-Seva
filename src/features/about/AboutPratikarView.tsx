import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../../lib/i18n';
import channelsData from '../../data/channels.json';
import { Button, Card, CardContent, SafeExternalLink } from '../../components';

type SectionId =
  | 'canDo'
  | 'privacy'
  | 'howTo'
  | 'limits'
  | 'laws'
  | 'technical'
  | 'appInfo';

export const AboutPratikarView: React.FC = () => {
  const { t, language } = useI18n();
  const navigate = useNavigate();
  const [openSection, setOpenSection] = useState<SectionId | null>(null);

  const toggle = (id: SectionId) => {
    setOpenSection((prev) => (prev === id ? null : id));
  };

  const buildVersion =
    typeof __APP_BUILD_VERSION__ !== 'undefined' ? __APP_BUILD_VERSION__ : 'dev';

  const sections: Array<{ id: SectionId; title: string; content: React.ReactNode }> = [
    {
      id: 'canDo',
      title: t('about.secCanDoTitle'),
      content: (
        <ul className="list-disc pl-5 space-y-2 text-base text-foreground">
          <li>{t('about.canDo1')}</li>
          <li>{t('about.canDo2')}</li>
          <li>{t('about.canDo3')}</li>
          <li>{t('about.canDo4')}</li>
          <li>{t('about.canDo5')}</li>
          <li>{t('about.canDo6')}</li>
        </ul>
      ),
    },
    {
      id: 'privacy',
      title: t('about.secPrivacyTitle'),
      content: (
        <ul className="list-disc pl-5 space-y-2 text-base text-foreground">
          <li>{t('about.privacy1')}</li>
          <li>{t('about.privacy2')}</li>
          <li>{t('about.privacy3')}</li>
          <li>{t('about.privacy4')}</li>
        </ul>
      ),
    },
    {
      id: 'howTo',
      title: t('about.secHowToTitle'),
      content: (
        <ul className="list-disc pl-5 space-y-2 text-base text-foreground">
          <li>{t('about.howTo1')}</li>
          <li>{t('about.howTo2')}</li>
          <li>{t('about.howTo3')}</li>
          <li>{t('about.howTo4')}</li>
        </ul>
      ),
    },
    {
      id: 'limits',
      title: t('about.secLimitsTitle'),
      content: (
        <ul className="list-disc pl-5 space-y-2 text-base text-foreground">
          <li>{t('about.limit1')}</li>
          <li>{t('about.limit2')}</li>
          <li>{t('about.limit3')}</li>
          <li>{t('about.limit4')}</li>
          <li>{t('about.limit5')}</li>
        </ul>
      ),
    },
    {
      id: 'laws',
      title: t('about.secLawsTitle'),
      content: (
        <div className="space-y-3 text-base text-foreground">
          <p className="text-muted-foreground">{t('about.lawsIntro')}</p>
          <ul className="space-y-3">
            {channelsData.map((ch) => {
              const label =
                ch.name[language as keyof typeof ch.name] ?? ch.name.en;
              return (
                <li
                  key={ch.id}
                  className="rounded-lg border border-border bg-surface p-3 space-y-1"
                >
                  <p className="font-semibold text-foreground">{label}</p>
                  {ch.number && (
                    <p>
                      <a
                        href={`tel:${ch.number}`}
                        className="text-primary underline font-semibold"
                      >
                        {ch.number}
                      </a>
                    </p>
                  )}
                  {ch.url && (
                    <p className="break-all">
                      <SafeExternalLink
                        href={ch.url}
                        className="text-primary underline break-all"
                      >
                        {ch.url}
                      </SafeExternalLink>
                    </p>
                  )}
                  {'lastVerified' in ch && ch.lastVerified && (
                    <p className="text-sm text-muted-foreground">
                      {t('about.lastChecked', { date: ch.lastVerified })}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ),
    },
    {
      id: 'technical',
      title: t('about.secTechnicalTitle'),
      content: (
        <div className="space-y-2.5 text-base text-foreground">
          <p>{t('about.securityBody')}</p>
          <p>{t('about.legalBody')}</p>
          <p>{t('about.limitsBody')}</p>
          <p>{t('about.techDeps')}</p>
        </div>
      ),
    },
    {
      id: 'appInfo',
      title: t('about.secAppInfoTitle'),
      content: (
        <div className="space-y-2.5 text-base text-foreground">
          <p>
            <span className="font-semibold">{t('about.buildLabel')}:</span> {buildVersion}
          </p>
          <p>
            <span className="font-semibold">{t('about.licenseLabel')}:</span> MIT License
          </p>
          <p className="break-all">
            <span className="font-semibold">{t('about.repoLabel')}:</span>{' '}
            <SafeExternalLink
              href="https://github.com/Someone001/Pratikar-Maharashtra-Seva"
              className="text-primary underline break-all"
            >
              https://github.com/Someone001/Pratikar-Maharashtra-Seva
            </SafeExternalLink>
          </p>
        </div>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="ghost"
          className="min-h-[48px]"
          onClick={() => navigate('/settings')}
        >
          <span aria-hidden="true">←</span>
          <span>{t('common.back')}</span>
        </Button>
      </div>

      {/* Top plain-language summary (no technical terms) */}
      <Card className="border-border">
        <CardContent className="space-y-3 p-5">
          <h1 className="text-2xl font-semibold text-foreground">{t('about.pageTitle')}</h1>
          <p className="text-base text-foreground">{t('about.introWho')}</p>
          <p className="text-base text-foreground">{t('about.introWhat')}</p>
          <p className="rounded-lg border border-primary-border bg-primary-tint p-3 text-base font-medium text-foreground">
            {t('about.introNotLegal')}
          </p>
        </CardContent>
      </Card>

      {/* Collapsed sections (one open at a time) */}
      <div className="space-y-2.5">
        {sections.map((sec) => {
          const isOpen = openSection === sec.id;
          return (
            <div key={sec.id} className="rounded-lg border border-border bg-card">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggle(sec.id)}
                className="flex w-full min-h-[48px] items-center justify-between gap-3 px-4 py-3 text-left text-base font-semibold text-foreground hover:bg-surface rounded-lg transition-colors"
              >
                <span>{sec.title}</span>
                <svg
                  className={`h-5 w-5 shrink-0 text-muted-foreground transition-transform ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.75}
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {isOpen && <div className="border-t border-border px-4 py-4">{sec.content}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
};
