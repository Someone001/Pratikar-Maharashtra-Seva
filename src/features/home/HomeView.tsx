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
import { usePwa } from '../pwa/PwaContext';
import { Button, Card, CardContent, ShieldLogo } from '../../components';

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
  const { isOfflineReady } = usePwa();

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
    <div className="mx-auto max-w-xl space-y-5 py-2">
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <ShieldLogo className="h-10 w-10 shrink-0" />
          <p className="text-xl font-bold tracking-tight text-strong leading-snug">
            {t('app.name') === t('app.nativeName')
              ? t('app.name')
              : `${t('app.name')} • ${t('app.nativeName')}`}
          </p>
        </div>
        <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-strong leading-snug">
          {t('home.title')}
        </h1>
        <p className="text-base text-muted-foreground leading-relaxed">{t('home.reassure')}</p>
      </div>

      {/* Three large actions only, one primary hero CTA, >=16px text */}
      <div className="space-y-4">
        {/* Navy Hero Card */}
        <section
          aria-label={t('home.getHelpTitle')}
          className="rounded-card p-6 text-white shadow-card space-y-4"
          style={{ background: 'linear-gradient(180deg, #0F1F4D 0%, #0A1633 100%)' }}
        >
          <div className="space-y-2">
            <span className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white">
              {t('home.hoursTag')}
            </span>
            <h2 className="text-[22px] sm:text-2xl font-bold tracking-tight text-white leading-snug">
              {t('home.getHelpTitle')}
            </h2>
            <p className="text-base text-white/90 leading-relaxed">{t('home.getHelpDesc')}</p>
          </div>

          <Button
            type="button"
            variant="hero"
            size="lg"
            fullWidth
            className="min-h-[52px] justify-between px-5 text-base"
            rightIcon={
              <svg className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6l6 6-6 6" />
              </svg>
            }
            onClick={() => {
              if (onNavigateGuided) onNavigateGuided();
              else window.location.hash = '#/guided';
            }}
          >
            {t('home.getHelpTitle')}
          </Button>

          {isOfflineReady && (
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white">
                <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                <span>{t('home.offlineReadyPill')}</span>
              </span>
            </div>
          )}
        </section>

        {/* Action 2: Record proof */}
        <button
          type="button"
          onClick={() => navigateWithPrivateSpace('capture')}
          className="flex w-full items-center justify-between gap-4 rounded-card border border-border bg-card p-5 text-left shadow-card hover:bg-surface/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <div className="space-y-1 min-w-0">
            <span className="block text-lg font-bold text-strong leading-snug">
              {t('home.quickCaptureTitle')}
            </span>
            <span className="block text-base font-normal text-muted-foreground leading-relaxed">
              {t('home.quickCaptureDesc')}
            </span>
          </div>
          <svg className="h-6 w-6 text-strong shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3zm5 11a5 5 0 01-10 0M12 19v4m-4 0h8" />
          </svg>
        </button>

        {/* Action 3: My cases */}
        <button
          type="button"
          onClick={() => navigateWithPrivateSpace('cases')}
          className="flex w-full items-center justify-between gap-4 rounded-card border border-border bg-card p-5 text-left shadow-card hover:bg-surface/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <div className="space-y-1 min-w-0">
            <span className="block text-lg font-bold text-strong leading-snug">
              {t('home.myCasesTitle')} {isInitialized ? `(${caseCount})` : ''}
            </span>
            <span className="block text-base font-normal text-muted-foreground leading-relaxed">
              {t('home.myCasesDesc')}
            </span>
          </div>
          <svg className="h-6 w-6 text-strong shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
          </svg>
        </button>
      </div>

      {isUnlocked && !notesMode && (
        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-card p-4 shadow-card">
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
