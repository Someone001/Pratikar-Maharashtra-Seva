import React, { useState, useEffect, useCallback } from 'react';
import { useI18n } from '../../lib/i18n';
import { useVault } from '../vault/VaultContext';
import { getCaptureInboxCount, getCases } from '../../lib/storage';
import type { CaseRecord } from '../../types';
import { PrivateSpacePrompt } from '../vault/PrivateSpacePrompt';
import { Banner, Button, Card, CardContent } from '../../components';

export interface HomeViewProps {
  onSelectCase: (c: CaseRecord) => void;
  onNavigateNewCase: () => void;
  onNavigateHelplines: () => void;
  onNavigateEvidenceHasher: () => void;
  onNavigateGuided?: () => void;
  onNavigateCapture?: () => void;
  onNavigateCases?: () => void;
  onNavigateInbox?: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  onNavigateEvidenceHasher,
  onNavigateGuided,
  onNavigateCapture,
  onNavigateCases,
  onNavigateInbox,
}) => {
  const { t } = useI18n();
  const { activeKey, isInitialized } = useVault();

  const [caseCount, setCaseCount] = useState(0);
  const [inboxCount, setInboxCount] = useState(0);
  const [pendingRoute, setPendingRoute] = useState<'capture' | 'cases' | null>(null);

  const loadSummary = useCallback(async () => {
    if (!activeKey) return;
    try {
      const [allCases, count] = await Promise.all([
        getCases(activeKey),
        getCaptureInboxCount(),
      ]);
      setCaseCount(allCases.length);
      setInboxCount(count);
    } catch {
      // Non-fatal summary load error
    }
  }, [activeKey]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const navigateWithPrivateSpace = (target: 'capture' | 'cases') => {
    if (!isInitialized) {
      setPendingRoute(target);
      return;
    }
    if (target === 'capture') {
      if (onNavigateCapture) onNavigateCapture();
      else window.location.hash = '#/capture';
    } else {
      if (onNavigateCases) onNavigateCases();
      else window.location.hash = '#/cases';
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-6 py-2">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {t('home.title')}
        </h1>
        <p className="text-sm text-muted-foreground">{t('home.reassure')}</p>
      </div>

      {inboxCount > 0 && (
        <Banner variant="info" title={t('capture.inboxReadyTitle')}>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>
              {t('capture.inboxReadyBody')} ({inboxCount})
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="min-h-[48px]"
              onClick={onNavigateInbox ?? onNavigateEvidenceHasher}
            >
              <span aria-hidden="true">📥</span>
              <span>{t('capture.reviewInboxBtn')}</span>
            </Button>
          </div>
        </Banner>
      )}

      {/* Three large buttons only, one primary button, every button has icon + label */}
      <div className="space-y-3">
        <Card className="border-primary/40 bg-primary/10">
          <CardContent className="p-3">
            <Button
              type="button"
              size="lg"
              fullWidth
              className="min-h-[56px] justify-between px-4 text-left"
              onClick={() => {
                if (onNavigateGuided) onNavigateGuided();
                else window.location.hash = '#/guided';
              }}
            >
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="text-xl">🛡️</span>
                <div>
                  <span className="block text-base font-bold">{t('home.getHelpTitle')}</span>
                  <span className="block text-xs font-normal opacity-90">{t('home.getHelpDesc')}</span>
                </div>
              </div>
              <span aria-hidden="true" className="text-xl">→</span>
            </Button>
          </CardContent>
        </Card>

        <Card className="border-border">
          <CardContent className="p-3">
            <Button
              type="button"
              variant="outline"
              size="lg"
              fullWidth
              className="min-h-[56px] justify-between px-4 text-left"
              onClick={() => navigateWithPrivateSpace('capture')}
            >
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="text-xl">🎙️</span>
                <div>
                  <span className="block text-base font-semibold text-foreground">
                    {t('home.quickCaptureTitle')}
                  </span>
                  <span className="block text-xs font-normal text-muted-foreground">
                    {t('home.quickCaptureDesc')}
                  </span>
                </div>
              </div>
              <span aria-hidden="true" className="text-xl">→</span>
            </Button>
          </CardContent>
        </Card>

        <Card className="border-border">
          <CardContent className="p-3">
            <Button
              type="button"
              variant="outline"
              size="lg"
              fullWidth
              className="min-h-[56px] justify-between px-4 text-left"
              onClick={() => navigateWithPrivateSpace('cases')}
            >
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="text-xl">📁</span>
                <div>
                  <span className="block text-base font-semibold text-foreground">
                    {t('home.myCasesTitle')} {isInitialized ? `(${caseCount})` : ''}
                  </span>
                  <span className="block text-xs font-normal text-muted-foreground">
                    {t('home.myCasesDesc')}
                  </span>
                </div>
              </div>
              <span aria-hidden="true" className="text-xl">→</span>
            </Button>
          </CardContent>
        </Card>
      </div>

      <PrivateSpacePrompt
        isOpen={pendingRoute !== null}
        onClose={() => setPendingRoute(null)}
        onUnlocked={() => {
          const target = pendingRoute;
          setPendingRoute(null);
          if (target === 'capture') {
            if (onNavigateCapture) onNavigateCapture();
            else window.location.hash = '#/capture';
          } else if (target === 'cases') {
            if (onNavigateCases) onNavigateCases();
            else window.location.hash = '#/cases';
          }
        }}
      />
    </div>
  );
};
