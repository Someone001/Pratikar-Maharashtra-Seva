import React, { useState } from 'react';
import { useI18n } from '../../lib/i18n';
import { usePwa } from './PwaContext';
import { Button } from '../../components';

export interface InstallButtonsProps {
  mode: 'pratikar' | 'notes';
  compact?: boolean;
}

export const InstallButtons: React.FC<InstallButtonsProps> = ({ mode, compact = false }) => {
  const { t } = useI18n();
  const { canInstall, isInstalled, isIosSafari, setInstallIdentity, triggerInstall } = usePwa();
  const [showManualHint, setShowManualHint] = useState(false);

  if (isInstalled) {
    return (
      <p className="text-base text-muted-foreground" role="status">
        {mode === 'notes' ? t('notesApp.installedStatus') : t('pwa.installedStatus')}
      </p>
    );
  }

  const handleInstallPratikar = async () => {
    setInstallIdentity('pratikar');
    if (canInstall) {
      await triggerInstall();
    } else {
      setShowManualHint(true);
    }
  };

  const handleInstallNotes = async () => {
    setInstallIdentity('notes');
    if (mode === 'notes' && canInstall) {
      await triggerInstall();
      return;
    }
    if (mode === 'pratikar') {
      window.location.hash = '#/notes';
      return;
    }
    setShowManualHint(true);
  };

  if (mode === 'notes') {
    return (
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => void handleInstallNotes()}
          className="w-full min-h-[48px] rounded-xl border border-[#D6CCBA] bg-[#FFFDF7] px-4 py-2.5 text-base font-medium text-[#1C1917] hover:bg-[#FEF3C7]"
        >
          {t('notesApp.addToHomeBtn')}
        </button>
        {isIosSafari && (
          <p className="text-base text-[#57534E]">{t('notesApp.iosInstallHint')}</p>
        )}
        {showManualHint && !isIosSafari && (
          <p className="text-base text-[#57534E]">{t('notesApp.manualInstallHint')}</p>
        )}
      </div>
    );
  }

  return (
    <div className={compact ? 'space-y-2' : 'space-y-3 rounded-lg border border-border bg-surface p-4'}>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" onClick={() => void handleInstallPratikar()}>
          {t('pwa.installAsPratikar')}
        </Button>
        <Button type="button" variant="outline" onClick={() => void handleInstallNotes()}>
          {t('pwa.installAsNotes')}
        </Button>
      </div>
      {!compact && <p className="text-base text-muted-foreground">{t('pwa.notesLookHint')}</p>}
      {isIosSafari && (
        <div className="space-y-1 text-base text-muted-foreground">
          <p>{t('pwa.iosStepGuide')}</p>
          <p>{t('pwa.iosStorageWarning')}</p>
        </div>
      )}
      {showManualHint && !isIosSafari && (
        <p className="text-base text-muted-foreground">{t('pwa.manualInstallHint')}</p>
      )}
    </div>
  );
};
