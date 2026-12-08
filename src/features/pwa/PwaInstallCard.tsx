import React, { useState } from 'react';
import { useI18n } from '../../lib/i18n';
import { useVault } from '../vault/VaultContext';
import { usePwa, type InstallIdentity } from './PwaContext';
import { Badge, Banner, Button, Card, CardContent, CardHeader, CardTitle, RadioGroup } from '../../components';

export const PwaInstallCard: React.FC = () => {
  const { t } = useI18n();
  const { isUnlocked } = useVault();
  const {
    isOfflineReady,
    isUpdateAvailable,
    canInstall,
    isInstalled,
    isIosSafari,
    installIdentity,
    setInstallIdentity,
    triggerInstall,
    applyUpdate,
  } = usePwa();

  const [updateNote, setUpdateNote] = useState<string | null>(null);

  const handleApplyUpdate = async () => {
    setUpdateNote(null);
    const res = await applyUpdate(isUnlocked);
    if (res === 'locked_required') {
      setUpdateNote(t('pwa.lockBeforeUpdate'));
    }
  };

  if (!isOfflineReady && !isUpdateAvailable && (!canInstall || isInstalled) && !isIosSafari) {
    return null;
  }

  return (
    <Card className="border-border/80 bg-card/90 shadow-sm">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm font-bold">{t('pwa.cardTitle')}</CardTitle>
          {isOfflineReady && (
            <Badge variant="success">{t('pwa.readyOffline')}</Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-3 pt-1">
        {isUpdateAvailable && (
          <Banner variant="info" title={t('pwa.updateAvailable')}>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-xs">
                {isUnlocked ? t('pwa.lockBeforeUpdate') : t('pwa.updateSafeReady')}
              </span>
              <Button
                type="button"
                size="sm"
                variant="primary"
                disabled={isUnlocked}
                onClick={handleApplyUpdate}
              >
                {t('pwa.applyUpdateBtn')}
              </Button>
            </div>
            {updateNote && <p className="text-xs text-warning mt-1">{updateNote}</p>}
          </Banner>
        )}

        {!isInstalled && canInstall && (
          <div className="space-y-3 rounded-lg border border-border bg-surface/40 p-3">
            <RadioGroup
              name="installIdentity"
              label={t('pwa.installAsLabel')}
              value={installIdentity}
              onChange={(val) => setInstallIdentity(val as InstallIdentity)}
              options={[
                { value: 'pratikar', label: t('pwa.installAsPratikar') },
                { value: 'notes', label: t('pwa.installAsNotes') },
              ]}
            />
            <Button type="button" size="sm" fullWidth onClick={() => triggerInstall()}>
              {t('pwa.installBtn')}
            </Button>
          </div>
        )}

        {!isInstalled && isIosSafari && (
          <div className="space-y-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-xs">
            <p className="font-semibold text-foreground">{t('pwa.iosTitle')}</p>
            <ol className="list-decimal pl-4 space-y-1 text-muted-foreground">
              <li>
                <span aria-hidden="true">⬆️ </span>
                {t('pwa.iosStep1')}
              </li>
              <li>
                <span aria-hidden="true">➕ </span>
                {t('pwa.iosStep2')}
              </li>
            </ol>
            <Banner variant="warning" title={t('pwa.iosStorageTitle')}>
              {t('pwa.iosStorageWarning')}
            </Banner>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
