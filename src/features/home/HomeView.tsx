import React, { useState, useEffect, useCallback } from 'react';
import { useI18n } from '../../lib/i18n';
import { useVault } from '../vault/VaultContext';
import { getCases } from '../../lib/storage';
import type { CaseRecord } from '../../types';
import { PrivateSpacePrompt } from '../vault/PrivateSpacePrompt';
import { Button, Card, CardContent } from '../../components';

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
  onNavigateGuided,
  onNavigateCapture,
  onNavigateCases,
}) => {
  const { t } = useI18n();
  const { activeKey, isInitialized } = useVault();

  const [caseCount, setCaseCount] = useState(0);
  const [pendingRoute, setPendingRoute] = useState<'capture' | 'cases' | null>(null);

  const loadSummary = useCallback(async () => {
    if (!activeKey) return;
    try {
      const allCases = await getCases(activeKey);
      setCaseCount(allCases.length);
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
        <p className="text-base text-muted-foreground">{t('home.reassure')}</p>
      </div>

      {/* Three large buttons only, one primary button, every button has icon + label, >=16px text */}
      <div className="space-y-3">
        <Card className="border-primary/40 bg-primary/10">
          <CardContent className="p-3">
            <Button
              type="button"
              size="lg"
              fullWidth
              className="min-h-[56px] justify-between px-4 text-left text-base"
              onClick={() => {
                if (onNavigateGuided) onNavigateGuided();
                else window.location.hash = '#/guided';
              }}
            >
              <span className="flex items-center gap-3">
                <span aria-hidden="true" className="text-xl">🛡️</span>
                <span className="font-bold">{t('home.getHelpTitle')}</span>
              </span>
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
              className="min-h-[56px] justify-between px-4 text-left text-base"
              onClick={() => navigateWithPrivateSpace('capture')}
            >
              <span className="flex items-center gap-3">
                <span aria-hidden="true" className="text-xl">🎙️</span>
                <span className="font-semibold text-foreground">{t('home.quickCaptureTitle')}</span>
              </span>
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
              className="min-h-[56px] justify-between px-4 text-left text-base"
              onClick={() => navigateWithPrivateSpace('cases')}
            >
              <span className="flex items-center gap-3">
                <span aria-hidden="true" className="text-xl">📁</span>
                <span className="font-semibold text-foreground">
                  {t('home.myCasesTitle')} {isInitialized ? `(${caseCount})` : ''}
                </span>
              </span>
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
