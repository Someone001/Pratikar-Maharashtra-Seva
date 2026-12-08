import React, { useState, useEffect } from 'react';
import { useI18n } from '../../lib/i18n';
import { useVault } from '../vault/VaultContext';
import { getLinksByCase, saveReport } from '../../lib/storage';
import type { CaseRecord, LinkRecord, ReportRecord } from '../../types';
import platformsData from '../../data/platforms.json';
import { generate24HourComplaint } from '../../lib/templates';
import { generate24HourIcsFile, downloadIcsFile } from '../../lib/ics';
import {
  Banner,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CopyButton,
  Field,
} from '../../components';

export interface ActionWizardProps {
  activeCase: CaseRecord | null;
  onNavigateToEvidence?: () => void;
  onNavigateToReports?: () => void;
  onNavigateToSummary?: () => void;
}

const TOTAL_STEPS = 5;

export const ActionWizard: React.FC<ActionWizardProps> = ({
  activeCase,
  onNavigateToReports,
}) => {
  const { t, language } = useI18n();
  const { activeKey } = useVault();

  const [step, setStep] = useState(0); // 0: Platform, 1: Link, 2: Details, 3: Review, 4: Copy/Share
  const [selectedPlatformId, setSelectedPlatformId] = useState<string>('instagram');
  const [customLink, setCustomLink] = useState('');
  const [isThreat, setIsThreat] = useState(true);
  const [isShared, setIsShared] = useState(false);
  const [isMorphed, setIsMorphed] = useState(false);
  const [links, setLinks] = useState<LinkRecord[]>([]);
  const [timerStarted, setTimerStarted] = useState(false);

  useEffect(() => {
    if (!activeCase || !activeKey) return;
    getLinksByCase(activeCase.id, activeKey).then(setLinks);
    if (activeCase.platforms[0]) {
      setSelectedPlatformId(activeCase.platforms[0]);
    }
    setIsThreat(activeCase.situation.includes('threatened'));
    setIsShared(activeCase.situation.includes('shared'));
    setIsMorphed(activeCase.situation.includes('morphed'));
  }, [activeCase, activeKey]);

  const selectedPlatform =
    platformsData.find((p) => p.id === selectedPlatformId) || platformsData[0];

  const draftCase: CaseRecord = activeCase ?? {
    id: 'draft-case',
    nickname: 'Quick Takedown',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    mode: 'self',
    situation: [
      ...(isThreat ? (['threatened'] as const) : []),
      ...(isShared ? (['shared'] as const) : []),
      ...(isMorphed ? (['morphed'] as const) : []),
    ],
    platforms: [selectedPlatformId],
    demandsMade: { money: false, moreImages: false, other: false },
    offenderKnown: 'unknown',
    status: 'active',
  };

  const matchingLinks: LinkRecord[] = [
    ...links.filter((l) => l.platform.toLowerCase() === selectedPlatformId.toLowerCase()),
    ...(customLink.trim()
      ? [
          {
            id: 'temp-link',
            caseId: draftCase.id,
            url: customLink.trim(),
            platform: selectedPlatform?.displayName || selectedPlatformId,
            firstSeenAt: new Date().toISOString(),
            status: 'visible' as const,
          },
        ]
      : []),
  ];

  const complaint = generate24HourComplaint({
    caseRecord: draftCase,
    platformName: selectedPlatform?.displayName || 'Platform',
    links: matchingLinks,
    language,
    grievanceOfficerEmail: undefined,
  });
  const complaintNotice = `${complaint.subject}\n\n${complaint.body}`;

  const handleStartTimer = async () => {
    if (activeCase && activeKey) {
      const now = new Date();
      const due = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      const report: ReportRecord = {
        id: crypto.randomUUID(),
        caseId: activeCase.id,
        platform: selectedPlatform?.displayName || selectedPlatformId,
        channel: 'platform',
        submittedAt: now.toISOString(),
        dueAt: due.toISOString(),
        linkIds: matchingLinks.map((l) => l.id),
        outcome: 'pending',
        notes: 'Sent using Takedown Wizard',
      };
      await saveReport(report, activeKey);
    }
    setTimerStarted(true);
  };

  const handleDownloadIcs = () => {
    const ics = generate24HourIcsFile({
      platformName: selectedPlatform?.displayName || 'Platform',
      submittedAt: new Date(),
    });
    downloadIcsFile(`reminder-${selectedPlatformId}.ics`, ics);
  };

  const progressPct = Math.round(((step + 1) / TOTAL_STEPS) * 100);

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
          <span>{t('guided.stepOf', { current: step + 1, total: TOTAL_STEPS })}</span>
          <span>{progressPct}%</span>
        </div>
        <div className="h-2 w-full rounded-full bg-surface overflow-hidden">
          <div className="h-full bg-primary transition-all" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      {/* Step 1: Platform */}
      {step === 0 && (
        <Card className="border-border shadow-md">
          <CardHeader>
            <CardTitle className="text-xl font-bold">{t('wizard.stepPlatformTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">{t('wizard.stepPlatformBody')}</p>
            <div className="grid grid-cols-2 gap-2.5">
              {platformsData.slice(0, 6).map((p) => (
                <Button
                  key={p.id}
                  type="button"
                  variant={selectedPlatformId === p.id ? 'primary' : 'outline'}
                  className="min-h-[48px]"
                  onClick={() => setSelectedPlatformId(p.id)}
                >
                  {p.displayName}
                </Button>
              ))}
            </div>
            <Button
              type="button"
              fullWidth
              size="lg"
              className="min-h-[48px]"
              onClick={() => setStep(1)}
            >
              {t('wizard.nextBtn')}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Link */}
      {step === 1 && (
        <Card className="border-border shadow-md">
          <CardHeader>
            <CardTitle className="text-xl font-bold">{t('wizard.stepLinkTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">{t('wizard.stepLinkBody')}</p>
            <Field
              label={t('wizard.linkLabel')}
              value={customLink}
              onChange={(e) => setCustomLink(e.target.value)}
              placeholder="https://..."
            />
            <div className="flex gap-2">
              <Button type="button" variant="ghost" className="min-h-[48px]" onClick={() => setStep(0)}>
                ← {t('common.back')}
              </Button>
              <Button
                type="button"
                fullWidth
                size="lg"
                className="min-h-[48px]"
                onClick={() => setStep(2)}
              >
                {t('wizard.nextBtn')}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Details */}
      {step === 2 && (
        <Card className="border-border shadow-md">
          <CardHeader>
            <CardTitle className="text-xl font-bold">{t('wizard.stepDetailsTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">{t('wizard.stepDetailsBody')}</p>
            <div className="space-y-2">
              <label className="flex min-h-[48px] items-center gap-3 rounded-lg border border-border bg-surface/40 px-3 py-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={isThreat}
                  onChange={(e) => setIsThreat(e.target.checked)}
                  className="h-5 w-5 rounded border-border text-primary"
                />
                <span>{t('wizard.detailThreat')}</span>
              </label>
              <label className="flex min-h-[48px] items-center gap-3 rounded-lg border border-border bg-surface/40 px-3 py-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={isShared}
                  onChange={(e) => setIsShared(e.target.checked)}
                  className="h-5 w-5 rounded border-border text-primary"
                />
                <span>{t('wizard.detailShared')}</span>
              </label>
              <label className="flex min-h-[48px] items-center gap-3 rounded-lg border border-border bg-surface/40 px-3 py-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={isMorphed}
                  onChange={(e) => setIsMorphed(e.target.checked)}
                  className="h-5 w-5 rounded border-border text-primary"
                />
                <span>{t('wizard.detailMorphed')}</span>
              </label>
            </div>

            <div className="flex gap-2">
              <Button type="button" variant="ghost" className="min-h-[48px]" onClick={() => setStep(1)}>
                ← {t('common.back')}
              </Button>
              <Button
                type="button"
                fullWidth
                size="lg"
                className="min-h-[48px]"
                onClick={() => setStep(3)}
              >
                {t('wizard.nextBtn')}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 4: Review */}
      {step === 3 && (
        <Card className="border-border shadow-md">
          <CardHeader>
            <CardTitle className="text-xl font-bold">{t('wizard.stepReviewTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Banner variant="info" title={t('guided.lawTitle')}>
              {t('guided.lawOneLine')}
            </Banner>
            <pre className="max-h-56 overflow-auto rounded-lg border border-border bg-surface p-3 text-xs whitespace-pre-wrap font-sans text-foreground">
              {complaintNotice}
            </pre>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" className="min-h-[48px]" onClick={() => setStep(2)}>
                ← {t('common.back')}
              </Button>
              <Button
                type="button"
                fullWidth
                size="lg"
                className="min-h-[48px]"
                onClick={() => setStep(4)}
              >
                {t('wizard.nextBtn')}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 5: Copy / Share */}
      {step === 4 && (
        <Card className="border-primary/30 shadow-md">
          <CardHeader>
            <CardTitle className="text-xl font-bold">{t('wizard.stepSendTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">{t('wizard.stepSendBody')}</p>

            <CopyButton textToCopy={complaintNotice} label={t('wizard.copyNoticeBtn')} />

            <Button
              type="button"
              fullWidth
              size="lg"
              variant="primary"
              className="min-h-[48px]"
              onClick={handleStartTimer}
            >
              {t('wizard.start24hBtn')}
            </Button>

            {timerStarted && (
              <Banner variant="success" title={t('wizard.timerStartedTitle')}>
                <p>{t('wizard.timerStartedBody')}</p>
                {onNavigateToReports && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="mt-2 min-h-[48px] gap-2"
                    onClick={onNavigateToReports}
                  >
                    <span aria-hidden="true">⏱️</span>
                    <span>{t('wizard.notRemovedNextBtn')}</span>
                  </Button>
                )}
              </Banner>
            )}

            <Button
              type="button"
              fullWidth
              variant="outline"
              className="min-h-[48px]"
              onClick={handleDownloadIcs}
            >
              {t('wizard.reminderBtn')}
            </Button>

            <Button type="button" variant="ghost" className="min-h-[48px]" onClick={() => setStep(3)}>
              ← {t('common.back')}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
