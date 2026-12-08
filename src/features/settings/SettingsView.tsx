import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useI18n } from '../../lib/i18n';
import { useVault } from '../vault/VaultContext';
import {
  getSettings,
  saveSettings,
  getProtectedSettings,
  saveProtectedSettings,
  changeVaultPassphrase,
  updateAlternatePassphrase,
  loadDemoCase,
  removeDemoCase,
} from '../../lib/storage';
import {
  BACKUP_MIN_PASSWORD_LENGTH,
  exportVaultBackup,
  getNeutralBackupFilename,
  importVaultBackup,
  type BackupChainReport,
  type BackupProgress,
} from '../../lib/backup';
import type { Language, PlaintextSettings, TextSize } from '../../types';
import { evaluatePassphraseStrength } from '../../lib/passphrase';
import { PwaInstallCard } from '../pwa/PwaInstallCard';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  RadioGroup,
  Checkbox,
  Field,
  Select,
  Dialog,
  Banner,
  HoldToDeleteButton,
  LineIcon,
} from '../../components';

export interface SettingsViewProps {
  onSettingsChanged?: (settings: PlaintextSettings) => void;
  onNavigateHome?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  onSettingsChanged,
  onNavigateHome,
}) => {
  const { t, language, setLanguage } = useI18n();
  const { wipe, activeKey, activePrivateKey, activeSlotIndex, isInitialized, notesMode, setNotesMode } =
    useVault();
  const location = useLocation();
  const navigate = useNavigate();

  const [settings, setSettings] = useState<PlaintextSettings>({
    language: 'en',
    textSize: 'normal',
    highContrast: false,
    reducedMotion: false,
    camouflageMode: false,
    autoLockMinutes: 5,
    quickExitUrl: 'https://www.google.com',
    devanagariNumerals: false,
  });

  // Modals for Backup & Emergency Delete
  const [isBackupOpen, setIsBackupOpen] = useState(false);
  const [isWipeOpen, setIsWipeOpen] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [isWiping, setIsWiping] = useState(false);
  const cancelWipeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isWipeOpen) {
      window.setTimeout(() => {
        cancelWipeBtnRef.current?.focus();
      }, 0);
    }
  }, [isWipeOpen]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('backup') === '1') {
      setIsBackupOpen(true);
    }
  }, [location.search]);

  // Backup state
  const [exportBackupPass, setExportBackupPass] = useState('');
  const [confirmExportBackupPass, setConfirmExportBackupPass] = useState('');
  const [importBackupPass, setImportBackupPass] = useState('');
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [importFile, setImportFile] = useState<File | null>(null);
  const [backupProgress, setBackupProgress] = useState<BackupProgress | null>(null);
  const [backupChainReports, setBackupChainReports] = useState<BackupChainReport[]>([]);
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  // Advanced state (Change passphrase, Alternate password, Demo)
  const [isChangePassOpen, setIsChangePassOpen] = useState(false);
  const [newPassphrase, setNewPassphrase] = useState('');
  const [confirmNewPassphrase, setConfirmNewPassphrase] = useState('');
  const [passphraseStatus, setPassphraseStatus] = useState<string | null>(null);
  const [isChangingPass, setIsChangingPass] = useState(false);

  const [isAltPassOpen, setIsAltPassOpen] = useState(false);
  const [realPassForAlt, setRealPassForAlt] = useState('');
  const [altPassphrase, setAltPassphrase] = useState('');
  const [confirmAltPassphrase, setConfirmAltPassphrase] = useState('');
  const [altPassStatus, setAltPassStatus] = useState<string | null>(null);
  const [isUpdatingAltPass, setIsUpdatingAltPass] = useState(false);

  const [demoStatus, setDemoStatus] = useState<string | null>(null);

  useEffect(() => {
    void getSettings().then((s) => setSettings(s));
  }, []);

  const updateSetting = async <K extends keyof PlaintextSettings>(
    key: K,
    val: PlaintextSettings[K],
  ) => {
    const updated = { ...settings, [key]: val };
    setSettings(updated);
    await saveSettings(updated);
    onSettingsChanged?.(updated);

    if (key === 'highContrast') {
      if (val) document.documentElement.setAttribute('data-contrast', 'high');
      else document.documentElement.removeAttribute('data-contrast');
    }
    if (key === 'textSize') {
      document.documentElement.setAttribute('data-text-size', String(val));
    }
    if (key === 'reducedMotion') {
      document.documentElement.setAttribute('data-reduced-motion', String(val));
    }
    if (key === 'camouflageMode') {
      document.title = val ? 'Notes' : `${t('app.name')} | ${t('app.nativeName')}`;
    }
  };

  const handleExportBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeKey || !activePrivateKey || activeSlotIndex !== 0) return;
    setBackupStatus(null);

    if (exportBackupPass.length < BACKUP_MIN_PASSWORD_LENGTH) {
      setBackupStatus(t('backup.passwordTooShort'));
      return;
    }
    if (exportBackupPass !== confirmExportBackupPass) {
      setBackupStatus(t('backup.passwordMismatch'));
      return;
    }

    setIsExporting(true);
    setBackupProgress({ phase: 'preparing', current: 0, total: 1 });
    try {
      const backupBytes = await exportVaultBackup({
        key: activeKey,
        privateKey: activePrivateKey,
        slotIndex: activeSlotIndex,
        backupPassword: exportBackupPass,
        onProgress: setBackupProgress,
      });

      const blob = new Blob([backupBytes], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = getNeutralBackupFilename();
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      const currentProt = await getProtectedSettings(activeKey);
      await saveProtectedSettings(
        { ...currentProt, lastBackupAt: new Date().toISOString() },
        activeKey,
      );

      setBackupStatus(t('backup.exportSuccess'));
      setExportBackupPass('');
      setConfirmExportBackupPass('');
    } catch (err) {
      setBackupStatus((err as Error).message || t('backup.exportFailed'));
    } finally {
      setIsExporting(false);
      setBackupProgress(null);
    }
  };

  const handleRestoreBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile || !activeKey || !activePrivateKey || activeSlotIndex !== 0) return;

    setIsRestoring(true);
    setBackupStatus(null);
    setBackupChainReports([]);
    setBackupProgress({ phase: 'decrypting', current: 0, total: 1 });

    try {
      const bytes = new Uint8Array(await importFile.arrayBuffer());
      const res = await importVaultBackup({
        bytes,
        backupPassword: importBackupPass,
        key: activeKey,
        privateKey: activePrivateKey,
        slotIndex: activeSlotIndex,
        mode: importMode,
        onProgress: setBackupProgress,
      });
      setBackupChainReports(res.chainReports);
      setBackupStatus(
        `${t('backup.importSuccess')} (${res.casesCount} cases, ${res.evidenceCount} proof, ${res.captureCount} recordings)`,
      );
      setImportBackupPass('');
      setImportFile(null);
    } catch (err) {
      setBackupStatus((err as Error).message || t('backup.importFailed'));
    } finally {
      setIsRestoring(false);
      setBackupProgress(null);
    }
  };

  const handleChangePassphrase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeKey) return;
    setPassphraseStatus(null);

    if (newPassphrase.length < 6) {
      setPassphraseStatus(t('privateSpace.passError'));
      return;
    }
    if (newPassphrase !== confirmNewPassphrase) {
      setPassphraseStatus(t('onboarding.passphraseMismatch'));
      return;
    }

    setIsChangingPass(true);
    try {
      await changeVaultPassphrase(activeKey, newPassphrase);
      setPassphraseStatus('Password updated.');
      setTimeout(() => {
        setIsChangePassOpen(false);
        setNewPassphrase('');
        setConfirmNewPassphrase('');
        setPassphraseStatus(null);
      }, 1200);
    } catch {
      setPassphraseStatus('Could not update password. Please try again.');
    } finally {
      setIsChangingPass(false);
    }
  };

  const handleUpdateAlternatePassphrase = async (e: React.FormEvent) => {
    e.preventDefault();
    setAltPassStatus(null);

    if (altPassphrase.length < 8) {
      setAltPassStatus(t('decoy.passphraseTooShort'));
      return;
    }
    if (altPassphrase !== confirmAltPassphrase) {
      setAltPassStatus(t('decoy.passphraseMismatch'));
      return;
    }
    if (altPassphrase === realPassForAlt) {
      setAltPassStatus(t('decoy.mustDiffer'));
      return;
    }

    setIsUpdatingAltPass(true);
    try {
      await updateAlternatePassphrase(realPassForAlt, altPassphrase);
      setAltPassStatus(t('decoy.updatedSuccess'));
      setRealPassForAlt('');
      setAltPassphrase('');
      setConfirmAltPassphrase('');
    } catch {
      setAltPassStatus(t('decoy.realPassRequiredError'));
    } finally {
      setIsUpdatingAltPass(false);
    }
  };

  const handleRemoveAlternatePassphrase = async () => {
    setAltPassStatus(null);
    if (!realPassForAlt) {
      setAltPassStatus(t('decoy.realPassRequiredError'));
      return;
    }
    setIsUpdatingAltPass(true);
    try {
      await updateAlternatePassphrase(realPassForAlt, null);
      setAltPassStatus(t('decoy.removedSuccess'));
      setRealPassForAlt('');
    } catch {
      setAltPassStatus(t('decoy.realPassRequiredError'));
    } finally {
      setIsUpdatingAltPass(false);
    }
  };

  const handleConfirmWipe = async () => {
    setIsWiping(true);
    try {
      await wipe();
      setIsWipeOpen(false);
      window.location.hash = notesMode ? '#/notes' : '#/';
    } finally {
      setIsWiping(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-foreground">{t('settings.title')}</h1>
        <p className="text-base text-muted-foreground">{t('settings.subtitle')}</p>
      </div>

      {/* Only 4 visible interactive controls: Language, Lock time, Backup, Emergency delete */}
      <Card className="border-border">
        <CardContent className="space-y-4 pt-4">
          <Select
            label={t('settings.language')}
            value={language}
            onChange={(e) => {
              const lang = e.target.value as Language;
              setLanguage(lang);
              void updateSetting('language', lang);
            }}
            options={[
              { value: 'en', label: 'English' },
              { value: 'mr', label: 'मराठी (Marathi)' },
              { value: 'hi', label: 'हिन्दी (Hindi)' },
            ]}
          />

          <Select
            label={t('settings.lockTimeLabel')}
            value={String(settings.autoLockMinutes ?? 5)}
            onChange={(e) => void updateSetting('autoLockMinutes', Number(e.target.value))}
            options={[
              { value: '1', label: '1 minute' },
              { value: '5', label: '5 minutes' },
              { value: '15', label: '15 minutes' },
              { value: '-1', label: 'Never' },
            ]}
          />

          <Button
            type="button"
            variant="outline"
            fullWidth
            className="min-h-[52px] justify-start gap-3 text-base"
            onClick={() => setIsBackupOpen(true)}
          >
            <LineIcon name="save" />
            <span>{t('settings.backupBtn')}</span>
          </Button>

          <Button
            type="button"
            variant="danger"
            fullWidth
            className="min-h-[52px] justify-start gap-3 text-base"
            onClick={() => setIsWipeOpen(true)}
          >
            <span>{t('settings.emergencyDeleteBtn')}</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            fullWidth
            className="min-h-[52px] justify-start gap-3 text-base"
            onClick={() => navigate('/about')}
          >
            <span>{t('settings.aboutPratikarBtn')}</span>
          </Button>
        </CardContent>
      </Card>

      {/* Everything else moved under collapsed Advanced */}
      <details
        open={showAdvanced}
        onToggle={(e) => setShowAdvanced(e.currentTarget.open)}
        className="rounded-card border border-border bg-card p-4 shadow-card"
      >
        <summary className="cursor-pointer text-base font-bold text-foreground">
          {t('settings.advancedTitle')}
        </summary>
        {showAdvanced && (
          <div className="mt-4 space-y-4">
            <RadioGroup
              name="textSize"
              label={t('settings.textSize')}
              value={settings.textSize}
              onChange={(val) => void updateSetting('textSize', val as TextSize)}
              options={[
                { value: 'normal', label: '100%' },
                { value: 'large', label: '120%' },
                { value: 'xlarge', label: '140%' },
              ]}
            />

            <Checkbox
              label={t('settings.highContrast')}
              checked={settings.highContrast}
              onChange={(e) => void updateSetting('highContrast', e.target.checked)}
            />
            <Checkbox
              label={t('settings.reducedMotion')}
              checked={settings.reducedMotion}
              onChange={(e) => void updateSetting('reducedMotion', e.target.checked)}
            />
            <Checkbox
              label={t('settings.camouflage')}
              checked={settings.camouflageMode}
              onChange={(e) => {
                const checked = e.target.checked;
                setNotesMode(checked);
                void updateSetting('camouflageMode', checked);
              }}
            />

            <Field
              label="Quick Exit URL"
              value={settings.quickExitUrl || 'https://www.google.com'}
              onChange={(e) => void updateSetting('quickExitUrl', e.target.value)}
              placeholder="https://www.google.com"
            />

            {isInitialized && activeSlotIndex === 0 && (
              <div className="flex flex-wrap gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setIsChangePassOpen(true)}>
                  <LineIcon name="key" />
                  <span>{t('settings.changePassBtn')}</span>
                </Button>
              </div>
            )}

            {activeKey && (
              <div className="flex flex-wrap gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={async () => {
                    await loadDemoCase(activeKey);
                    setDemoStatus('Fake sample data loaded for demo.');
                    onNavigateHome?.();
                  }}
                >
                  <span>Try with sample data</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={async () => {
                    await removeDemoCase(activeKey);
                    setDemoStatus('Sample data erased.');
                  }}
                >
                  <span>Erase sample data</span>
                </Button>
                {demoStatus && <p className="text-base text-primary w-full">{demoStatus}</p>}
              </div>
            )}

            <PwaInstallCard />
          </div>
        )}
      </details>

      {/* Modal: Backup Export & Import */}
      <Dialog
        isOpen={isBackupOpen}
        onClose={() => setIsBackupOpen(false)}
        title={t('settings.backupBtn')}
      >
        <div className="space-y-6">
          {!isInitialized || activeSlotIndex !== 0 || !activeKey || !activePrivateKey ? (
            <p className="text-base text-muted-foreground">
              Save a case or lock your private space first to create an encrypted backup.
            </p>
          ) : (
            <>
              <form onSubmit={handleExportBackup} className="space-y-3">
                <CardHeader className="p-0">
                  <CardTitle className="text-base font-bold">{t('backup.exportTitle')}</CardTitle>
                </CardHeader>
                <Banner variant="warning" title={t('backup.downloadsWarningTitle')}>
                  {t('backup.downloadsWarningBody')}
                </Banner>
                <Field
                  label={t('backup.exportPasswordLabel')}
                  type="password"
                  required
                  value={exportBackupPass}
                  onChange={(e) => setExportBackupPass(e.target.value)}
                  placeholder={t('backup.passwordPlaceholder')}
                  hint={`${t('backup.strengthLabel')}: ${evaluatePassphraseStrength(exportBackupPass).level}`}
                />
                <Field
                  label={t('backup.confirmPasswordLabel')}
                  type="password"
                  required
                  value={confirmExportBackupPass}
                  onChange={(e) => setConfirmExportBackupPass(e.target.value)}
                  placeholder={t('backup.confirmPasswordPlaceholder')}
                />
                <Button type="submit" fullWidth isLoading={isExporting} className="min-h-[48px]">
                  <span aria-hidden="true">⬇️</span>
                  <span>{t('backup.exportBtn')}</span>
                </Button>
              </form>

              <form onSubmit={handleRestoreBackup} className="space-y-3 border-t border-border pt-4">
                <CardTitle className="text-base font-bold">{t('backup.importTitle')}</CardTitle>
                <input
                  type="file"
                  accept=".dat"
                  onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
                  disabled={isRestoring}
                  className="text-base text-foreground"
                />
                <Field
                  label={t('backup.importPasswordLabel')}
                  type="password"
                  required
                  value={importBackupPass}
                  onChange={(e) => setImportBackupPass(e.target.value)}
                  placeholder={t('backup.passwordPlaceholder')}
                />
                <RadioGroup
                  name="importMode"
                  label={t('backup.importModeLabel')}
                  value={importMode}
                  onChange={(val) => setImportMode(val as 'merge' | 'replace')}
                  options={[
                    { value: 'merge', label: t('backup.modeMerge') },
                    { value: 'replace', label: t('backup.modeReplace') },
                  ]}
                />
                <Button
                  type="submit"
                  variant="outline"
                  fullWidth
                  disabled={!importFile || !importBackupPass}
                  isLoading={isRestoring}
                  className="min-h-[48px]"
                >
                  <span aria-hidden="true">⬆️</span>
                  <span>{t('backup.importBtn')}</span>
                </Button>
              </form>

              {backupProgress && (
                <p className="text-base text-muted-foreground">
                  {backupProgress.phase}: {backupProgress.current} / {backupProgress.total}
                </p>
              )}
              {backupStatus && <p className="text-base text-primary">{backupStatus}</p>}
              {backupChainReports.map((rep) => (
                <p key={rep.caseId} className={rep.isValid ? 'text-success' : 'text-danger'}>
                  {rep.caseNickname}: {rep.summary}
                </p>
              ))}
            </>
          )}
        </div>
      </Dialog>

      {/* Modal: Safer Emergency Delete */}
      <Dialog
        isOpen={isWipeOpen}
        onClose={() => {
          setIsWipeOpen(false);
        }}
        title={t('settings.emergencyDeleteBtn')}
      >
        <div className="space-y-4">
          <Banner variant="warning" title={t('vault.wipeDialogTitle')}>
            {t('vault.wipeDialogBody')}
          </Banner>

          <ul className="list-disc pl-5 space-y-1 text-base text-foreground">
            <li>{t('vault.wipeItemSpace')}</li>
            <li>{t('vault.wipeItemCases')}</li>
            <li>{t('vault.wipeItemRecordings')}</li>
            <li>{t('vault.wipeItemSettings')}</li>
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setIsWipeOpen(false);
                setIsBackupOpen(true);
              }}
            >
              {t('vault.backUpFirstBtn')}
            </Button>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                ref={cancelWipeBtnRef}
                type="button"
                variant="outline"
                onClick={() => setIsWipeOpen(false)}
              >
                {t('common.cancel')}
              </Button>
              <HoldToDeleteButton
                label={t('vault.holdToDeleteBtn')}
                holdingText={(sec) => t('vault.holdProgress', { seconds: sec })}
                cancelledAnnouncement={t('vault.holdCancelled')}
                isLoading={isWiping}
                onConfirm={handleConfirmWipe}
              />
            </div>
          </div>
        </div>
      </Dialog>

      {/* Modal: Change Password */}
      <Dialog
        isOpen={isChangePassOpen}
        onClose={() => setIsChangePassOpen(false)}
        title="Change Password"
      >
        <form onSubmit={handleChangePassphrase} className="space-y-4">
          <Field
            label="New password"
            type="password"
            required
            value={newPassphrase}
            onChange={(e) => setNewPassphrase(e.target.value)}
          />
          <Field
            label="Confirm new password"
            type="password"
            required
            value={confirmNewPassphrase}
            onChange={(e) => setConfirmNewPassphrase(e.target.value)}
          />
          {passphraseStatus && <p className="text-base text-primary">{passphraseStatus}</p>}
          <Button type="submit" isLoading={isChangingPass}>
            {t('common.save')}
          </Button>
        </form>
      </Dialog>

      {/* Modal: Alternate Password */}
      <Dialog
        isOpen={isAltPassOpen}
        onClose={() => setIsAltPassOpen(false)}
        title={t('decoy.manageTitle')}
      >
        <form onSubmit={handleUpdateAlternatePassphrase} className="space-y-4">
          <Field
            label={t('decoy.realPassLabel')}
            type="password"
            required
            value={realPassForAlt}
            onChange={(e) => setRealPassForAlt(e.target.value)}
          />
          <Field
            label={t('decoy.newLabel')}
            type="password"
            value={altPassphrase}
            onChange={(e) => setAltPassphrase(e.target.value)}
          />
          <Field
            label={t('decoy.confirmLabel')}
            type="password"
            value={confirmAltPassphrase}
            onChange={(e) => setConfirmAltPassphrase(e.target.value)}
          />
          {altPassStatus && <p className="text-base text-primary">{altPassStatus}</p>}
          <div className="flex justify-between gap-2">
            <Button
              type="button"
              variant="danger"
              isLoading={isUpdatingAltPass}
              onClick={handleRemoveAlternatePassphrase}
            >
              {t('decoy.removeBtn')}
            </Button>
            <Button type="submit" isLoading={isUpdatingAltPass}>
              {t('decoy.saveBtn')}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};
