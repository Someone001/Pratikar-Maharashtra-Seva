import React, { useState, useEffect, useCallback } from 'react';
import { useI18n } from '../../lib/i18n';
import { useVault } from '../vault/VaultContext';
import {
  getCaptureInboxCount,
  getCases,
  getProtectedSettings,
  getReportsByCase,
  saveProtectedSettings,
} from '../../lib/storage';
import { formatLastBackupLabel, shouldShowBackupReminder } from '../../lib/backupReminder';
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
  const { activeKey, isInitialized, isUnlocked, notesMode } = useVault();

  const [caseCount, setCaseCount] = useState(0);
  const [pendingRoute, setPendingRoute] = useState<'capture' | 'cases' | null>(null);
  const [lastBackupAt, setLastBackupAt] = useState<string | undefined>(undefined);
  const [showReminder, setShowReminder] = useState(false);

  const loadSummary = useCallback(async () => {
    if (!activeKey) return;
    try {
      const [allCases, protectedSettings, inboxCount] = await Promise.all([
        getCases(activeKey),
        getProtectedSettings(activeKey),
        getCaptureInboxCount(),
      ]);
      setCaseCount(allCases.length);
      setLastBackupAt(protectedSettings.lastBackupAt);

      let hasReport = false;
      for (const c of allCases) {
        const reps = await getReportsByCase(c.id, activeKey);
        if (reps.length > 0) {
          hasReport = true;
          break;
        }
      }

      const shouldShow = shouldShowBackupReminder({
        hasRecordingOrReport: inboxCount > 0 || hasReport,
        lastBackupAt: protectedSettings.lastBackupAt,
        lastReminderShownAt: protectedSettings.lastBackupReminderAt,
      });
      setShowReminder(shouldShow);
    } catch {
      // Non-fatal summary load error
    }
  }, [activeKey]);

  const handleDismissReminder = async () => {
    setShowReminder(false);
    if (!activeKey) return;
    try {
      const current = await getProtectedSettings(activeKey);
      await saveProtectedSettings(
        { ...current, lastBackupReminderAt: new Date().toISOString() },
        activeKey,
      );
    } catch {
      // Ignore non-fatal save error
    }
  };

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
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          {t('home.title')}
        </h1>
        <p className="text-base text-muted-foreground">{t('home.reassure')}</p>
      </div>

      {/* Three large buttons only, one primary button, every button has icon + label, >=16px text */}
      <div className="space-y-3">
        <Card className="border-primary-border bg-primary-tint">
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
                <svg className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 4v5c0 4.5-3 8.5-7 9.5-4-1-7-5-7-9.5V7l7-4z" />
                </svg>
                <span className="font-semibold">{t('home.getHelpTitle')}</span>
              </span>
              <svg className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </Button>
          </CardContent>
        </Card>

        <Card className="border-border">
          <CardContent className="p-3">
            <Button
              type="button"
              variant="secondary"
              size="lg"
              fullWidth
              className="min-h-[56px] justify-between px-4 text-left text-base"
              onClick={() => navigateWithPrivateSpace('capture')}
            >
              <span className="flex items-center gap-3">
                <svg className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3zm5 11a5 5 0 01-10 0M12 19v4m-4 0h8" />
                </svg>
                <span className="font-semibold">{t('home.quickCaptureTitle')}</span>
              </span>
              <svg className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </Button>
          </CardContent>
        </Card>

        <Card className="border-border">
          <CardContent className="p-3">
            <Button
              type="button"
              variant="secondary"
              size="lg"
              fullWidth
              className="min-h-[56px] justify-between px-4 text-left text-base"
              onClick={() => navigateWithPrivateSpace('cases')}
            >
              <span className="flex items-center gap-3">
                <svg className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
                </svg>
                <span className="font-semibold">
                  {t('home.myCasesTitle')} {isInitialized ? `(${caseCount})` : ''}
                </span>
              </span>
              <svg className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </Button>
          </CardContent>
        </Card>
      </div>

      {isUnlocked && !notesMode && (
        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-4 py-3">
            <p className="text-base text-muted-foreground">
              {t('backup.lastBackupLabel', {
                when: formatLastBackupLabel(lastBackupAt, {
                  never: t('backup.never'),
                  today: t('backup.today'),
                  daysAgo: (days) => t('backup.daysAgo', { count: days }),
                }),
              })}
            </p>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                window.location.hash = '#/settings?backup=1';
              }}
            >
              <span>{t('backup.backUpNowBtn')}</span>
            </Button>
          </div>

          {showReminder && (
            <Card variant="accent" role="region" aria-label={t('backup.reminderTitle')}>
              <CardContent className="space-y-3 p-0">
                <p className="text-base font-semibold text-foreground">
                  {t('backup.reminderTitle')}
                </p>
                <p className="text-base text-muted-foreground">{t('backup.reminderBody')}</p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    onClick={() => {
                      window.location.hash = '#/settings?backup=1';
                    }}
                  >
                    <span>{t('backup.backUpNowBtn')}</span>
                  </Button>
                  <Button type="button" variant="ghost" onClick={handleDismissReminder}>
                    <span>{t('backup.dismissBtn')}</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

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
