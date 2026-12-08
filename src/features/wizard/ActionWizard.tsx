import React, { useState, useEffect } from 'react';
import { useI18n } from '../../lib/i18n';
import { useVault } from '../vault/VaultContext';
import { getLinksByCase, saveReport } from '../../lib/storage';
import type { CaseRecord, LinkRecord, ReportRecord } from '../../types';
import platformsData from '../../data/platforms.json';
import { generate24HourComplaint } from '../../lib/templates';
import {
  Banner,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  Select,
} from '../../components';

export interface ActionWizardProps {
  activeCase: CaseRecord | null;
  onNavigateToEvidence?: () => void;
  onNavigateToReports?: () => void;
  onNavigateToSummary?: () => void;
}

function detectPlatformFromUrl(rawUrl: string): string | null {
  const lower = rawUrl.toLowerCase();
  if (lower.includes('instagram.com') || lower.includes('instagr.am')) return 'instagram';
  if (lower.includes('facebook.com') || lower.includes('fb.com')) return 'facebook';
  if (lower.includes('x.com') || lower.includes('twitter.com')) return 'x-twitter';
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'youtube';
  if (lower.includes('t.me') || lower.includes('telegram.')) return 'telegram';
  if (lower.includes('whatsapp.com') || lower.includes('wa.me')) return 'whatsapp';
  if (lower.includes('snapchat.com')) return 'snapchat';
  if (lower.includes('reddit.com')) return 'reddit';
  return null;
}

export const ActionWizard: React.FC<ActionWizardProps> = ({
  activeCase,
  onNavigateToReports,
}) => {
  const { t, language } = useI18n();
  const { activeKey } = useVault();

  // 0: Link & App (auto-detect), 1: Confirm & Copy/Share, 2: Done ("You're done, here's what happens next")
  const [step, setStep] = useState(0);
  const [selectedPlatformId, setSelectedPlatformId] = useState<string>('instagram');
  const [customLink, setCustomLink] = useState('');
  const [links, setLinks] = useState<LinkRecord[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!activeCase || !activeKey) return;
    getLinksByCase(activeCase.id, activeKey).then(setLinks);
    if (activeCase.platforms[0]) {
      setSelectedPlatformId(activeCase.platforms[0]);
    }
  }, [activeCase, activeKey]);

  const handleLinkChange = (val: string) => {
    setCustomLink(val);
    const detected = detectPlatformFromUrl(val);
    if (detected) {
      setSelectedPlatformId(detected);
    }
  };

  const selectedPlatform =
    platformsData.find((p) => p.id === selectedPlatformId) || platformsData[0];

  const draftCase: CaseRecord = activeCase ?? {
    id: 'draft-case',
    nickname: 'Quick Takedown',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    mode: 'self',
    situation: ['threatened'],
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

  const handleCopyAndFinish = async () => {
    try {
      await navigator.clipboard.writeText(complaintNotice);
      setCopied(true);
    } catch {
      setCopied(false);
    }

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

    setStep(2);
  };

  // Map to Steps 4 and 5 of the 5-step guided flow
  const displayStep = step === 0 ? 4 : 5;
  const progressPct = Math.round((displayStep / 5) * 100);

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-base font-semibold text-muted-foreground">
          <span>{t('guided.stepOf', { current: displayStep, total: 5 })}</span>
          <span>{progressPct}%</span>
        </div>
        <div className="h-2 w-full rounded-full bg-surface overflow-hidden">
          <div className="h-full bg-primary transition-all" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      {/* Step 1: Link & Auto-Detected App */}
      {step === 0 && (
        <Card className="border-border shadow-md">
          <CardHeader>
            <CardTitle className="text-xl font-bold">{t('wizard.stepLinkTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-base text-muted-foreground">{t('wizard.stepLinkBody')}</p>
            <Field
              label={t('wizard.linkLabel')}
              value={customLink}
              onChange={(e) => handleLinkChange(e.target.value)}
              placeholder="https://instagram.com/..."
            />
            <Select
              label={t('wizard.stepPlatformTitle')}
              value={selectedPlatformId}
              onChange={(e) => setSelectedPlatformId(e.target.value)}
              options={platformsData.map((p) => ({ value: p.id, label: p.displayName }))}
            />
            <Button
              type="button"
              fullWidth
              size="lg"
              className="min-h-[52px] text-base"
              onClick={() => setStep(1)}
            >
              <span aria-hidden="true">→</span>
              <span>{t('wizard.nextBtn')}</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Confirm & Copy / Send */}
      {step === 1 && (
        <Card className="border-border shadow-md">
          <CardHeader>
            <CardTitle className="text-xl font-bold">{t('wizard.stepReviewTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <pre className="max-h-56 overflow-auto rounded-lg border border-border bg-surface p-3 text-base whitespace-pre-wrap font-sans text-foreground">
              {complaintNotice}
            </pre>
            <Button
              type="button"
              fullWidth
              size="lg"
              className="min-h-[52px] text-base"
              onClick={handleCopyAndFinish}
            >
              <span aria-hidden="true">📋</span>
              <span>{t('wizard.copyNoticeBtn')}</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="min-h-[48px] text-base"
              onClick={() => setStep(0)}
            >
              <span aria-hidden="true">←</span>
              <span>{t('common.back')}</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Done Screen */}
      {step === 2 && (
        <Card className="border-primary/30 shadow-md">
          <CardHeader>
            <CardTitle className="text-xl font-bold">{t('wizard.doneTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Banner variant="success" title={copied ? t('common.copied') : t('wizard.timerStartedTitle')}>
              <span className="text-base">{t('wizard.doneBody')}</span>
            </Banner>

            <Button
              type="button"
              fullWidth
              size="lg"
              className="min-h-[52px] text-base"
              onClick={() => {
                if (onNavigateToReports) onNavigateToReports();
                else window.location.hash = '#/reports';
              }}
            >
              <span aria-hidden="true">⏱️</span>
              <span>{t('wizard.notRemovedNextBtn')}</span>
            </Button>

            <Button
              type="button"
              fullWidth
              variant="outline"
              className="min-h-[48px] text-base"
              onClick={() => {
                window.location.hash = '#/';
              }}
            >
              <span aria-hidden="true">🏠</span>
              <span>{t('nav.home')}</span>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
