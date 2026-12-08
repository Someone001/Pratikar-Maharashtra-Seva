import React, { useEffect, useState } from 'react';
import { useI18n } from '../../lib/i18n';
import { useVault } from '../vault/VaultContext';
import {
  getSettings,
  saveSettings,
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
import type { PlaintextSettings, TextSize } from '../../types';
import { evaluatePassphraseStrength } from '../../lib/passphrase';
import { PwaInstallCard } from '../pwa/PwaInstallCard';
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  RadioGroup,
  Checkbox,
  Field,
  Select,
  Dialog,
  Banner,
} from '../../components';

export interface SettingsViewProps {
  onSettingsChanged?: (settings: PlaintextSettings) => void;
  onNavigateHome?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ onSettingsChanged, onNavigateHome }) => {
  const { t, language, setLanguage } = useI18n();
  const { wipe, activeKey, activePrivateKey, activeSlotIndex } = useVault();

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

  // Change Passphrase state
  const [isChangePassOpen, setIsChangePassOpen] = useState(false);
  const [newPassphrase, setNewPassphrase] = useState('');
  const [confirmNewPassphrase, setConfirmNewPassphrase] = useState('');
  const [passphraseStatus, setPassphraseStatus] = useState<string | null>(null);
  const [isChangingPass, setIsChangingPass] = useState(false);

  // Alternate Passphrase state
  const [isAltPassOpen, setIsAltPassOpen] = useState(false);
  const [realPassForAlt, setRealPassForAlt] = useState('');
  const [altPassphrase, setAltPassphrase] = useState('');
  const [confirmAltPassphrase, setConfirmAltPassphrase] = useState('');
  const [altPassStatus, setAltPassStatus] = useState<string | null>(null);
  const [isUpdatingAltPass, setIsUpdatingAltPass] = useState(false);

  // Backup & Restore (.dat)
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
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

  // Demo Case state
  const [demoStatus, setDemoStatus] = useState<string | null>(null);

  // Emergency Wipe state
  const [isWipeOpen, setIsWipeOpen] = useState(false);
  const [wipeConfirmWord, setWipeConfirmWord] = useState('');
  const [isWiping, setIsWiping] = useState(false);

  // Informational modals
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState(false);
  const [isSecurityModalOpen, setIsSecurityModalOpen] = useState(false);

  useEffect(() => {
    getSettings().then((s) => setSettings(s));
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
      if (val) {
        document.documentElement.setAttribute('data-contrast', 'high');
      } else {
        document.documentElement.removeAttribute('data-contrast');
      }
    }

    if (key === 'textSize') {
      document.documentElement.setAttribute('data-text-size', String(val));
    }

    if (key === 'reducedMotion') {
      document.documentElement.setAttribute('data-reduced-motion', String(val));
    }

    if (key === 'camouflageMode') {
      if (val) {
        document.title = 'Notes';
      } else {
        document.title = `${t('app.name')} | ${t('app.nativeName')}`;
      }
    }
  };

  // Change Passphrase
  const handleChangePassphrase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeKey) return;
    setPassphraseStatus(null);

    if (newPassphrase.length < 8) {
      setPassphraseStatus('New passphrase must be at least 8 characters long.');
      return;
    }
    if (newPassphrase !== confirmNewPassphrase) {
      setPassphraseStatus('Passphrase confirmation does not match.');
      return;
    }

    setIsChangingPass(true);
    try {
      await changeVaultPassphrase(activeKey, newPassphrase);
      setPassphraseStatus('Passphrase updated successfully! All records re-encrypted.');
      setTimeout(() => {
        setIsChangePassOpen(false);
        setNewPassphrase('');
        setConfirmNewPassphrase('');
        setPassphraseStatus(null);
      }, 1500);
    } catch (err) {
      console.error('Failed to change passphrase:', err);
      setPassphraseStatus('Failed to change passphrase. Please try again.');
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
      setAltPassphrase('');
      setConfirmAltPassphrase('');
    } catch {
      setAltPassStatus(t('decoy.realPassRequiredError'));
    } finally {
      setIsUpdatingAltPass(false);
    }
  };

  // Backup Export (.dat)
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

      setBackupStatus(t('backup.exportSuccess'));
      setExportBackupPass('');
      setConfirmExportBackupPass('');
      setIsExportModalOpen(false);
    } catch (err) {
      setBackupStatus((err as Error).message || t('backup.exportFailed'));
    } finally {
      setIsExporting(false);
      setBackupProgress(null);
    }
  };

  // Backup Restore (.dat)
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
        `${t('backup.importSuccess')} (${res.casesCount} cases, ${res.evidenceCount} evidence, ${res.captureCount} captures)`,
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

  // Demo Case Handlers
  const handleLoadDemo = async () => {
    if (!activeKey) return;
    setDemoStatus('Loading fictional demo case...');
    try {
      await loadDemoCase(activeKey);
      setDemoStatus('Demo case loaded successfully. Check your cases list!');
      onNavigateHome?.();
    } catch (err) {
      console.error(err);
      setDemoStatus('Failed to load demo data.');
    }
  };

  const handleRemoveDemo = async () => {
    if (!activeKey) return;
    setDemoStatus('Removing demo data...');
    try {
      await removeDemoCase(activeKey);
      setDemoStatus('Demo case removed cleanly.');
    } catch (err) {
      console.error(err);
      setDemoStatus('Failed to remove demo data.');
    }
  };

  // Emergency Wipe
  const handleConfirmWipe = async () => {
    if (wipeConfirmWord.trim().toUpperCase() !== 'DELETE') return;
    setIsWiping(true);
    try {
      await wipe();
      setIsWipeOpen(false);
      setWipeConfirmWord('');
      window.location.hash = '#/';
    } catch (e) {
      console.error(e);
    } finally {
      setIsWiping(false);
    }
  };

  const passStrength = evaluatePassphraseStrength(newPassphrase);

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-foreground">{t('settings.title')}</h1>
        <p className="text-sm text-muted-foreground">{t('settings.subtitle')}</p>
      </div>

      {/* Language Section */}
      <Card className="border-border">
        <CardHeader>
          <CardTitle className="text-base font-bold">{t('settings.languageTitle')}</CardTitle>
        </CardHeader>
        <CardContent>
          <RadioGroup
            name="language"
            label="Language Selection"
            value={language}
            onChange={(val) => {
              const lang = val as 'en' | 'hi' | 'mr';
              setLanguage(lang);
              updateSetting('language', lang);
            }}
            options={[
              { value: 'en', label: 'English' },
              { value: 'hi', label: 'हिंदी (Hindi)' },
              { value: 'mr', label: 'मराठी (Marathi)' },
            ]}
          />
        </CardContent>
      </Card>

      {/* Accessibility & Visual Sizing */}
      <Card className="border-border">
        <CardHeader>
          <CardTitle className="text-base font-bold">Accessibility &amp; Visual Sizing</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <RadioGroup
            name="textSize"
            label="Font Scale"
            value={settings.textSize}
            onChange={(val) => updateSetting('textSize', val as TextSize)}
            options={[
              { value: 'normal', label: '100% Standard Text Size' },
              { value: 'large', label: '115% Large Text Size' },
              { value: 'xlarge', label: '130% Extra Large Text Size' },
            ]}
          />

          <div className="space-y-3 pt-3 border-t border-border/40">
            <Checkbox
              label={t('settings.highContrastLabel')}
              checked={settings.highContrast}
              onChange={(e) => updateSetting('highContrast', e.target.checked)}
            />
            <Checkbox
              label={t('settings.reducedMotionLabel')}
              checked={settings.reducedMotion}
              onChange={(e) => updateSetting('reducedMotion', e.target.checked)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Auto-Lock & Panic Quick Exit (Section 8.11 & 8.12) */}
      <Card className="border-border">
        <CardHeader>
          <CardTitle className="text-base font-bold">Security, Auto-Lock &amp; Panic Exit</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Select
            label="Inactivity Auto-Lock Duration"
            value={String(settings.autoLockMinutes ?? 5)}
            onChange={(e) => updateSetting('autoLockMinutes', Number(e.target.value))}
            options={[
              { value: '1', label: '1 Minute (High Security)' },
              { value: '5', label: '5 Minutes (Recommended Default)' },
              { value: '15', label: '15 Minutes' },
              { value: '-1', label: 'Never (Recommended Against)' },
            ]}
          />

          <Field
            label="Quick-Exit Redirect URL"
            value={settings.quickExitUrl || 'https://www.google.com'}
            onChange={(e) => updateSetting('quickExitUrl', e.target.value)}
            placeholder="https://www.google.com"
            hint="Pressing Quick Exit (or hitting Escape twice) immediately wipes active encryption keys and redirects to this site."
          />

          <div className="pt-2">
            <Checkbox
              label="Disguise Mode (Neutral In-App Title)"
              checked={settings.camouflageMode}
              onChange={(e) => updateSetting('camouflageMode', e.target.checked)}
            />
            <p className="text-[11px] text-muted-foreground pt-1 pl-6">
              Changes browser tab title to &quot;Notes&quot;. Note: Installed PWA app icons on your home screen cannot be changed at runtime.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Vault Key Management & Backup */}
      <Card className="border-border">
        <CardHeader>
          <CardTitle className="text-base font-bold">Vault Credentials &amp; Encrypted Backup</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2.5">
            <Button variant="secondary" onClick={() => setIsChangePassOpen(true)}>
              🔑 Change Passphrase
            </Button>
            <Button variant="outline" onClick={() => setIsAltPassOpen(true)}>
              {t('decoy.manageBtn')}
            </Button>
            {activeSlotIndex === 0 && (
              <Button variant="outline" onClick={() => setIsExportModalOpen(true)}>
                {t('backup.exportBtn')}
              </Button>
            )}
          </div>

          {activeSlotIndex === 0 && (
            <form onSubmit={handleRestoreBackup} className="space-y-3 pt-3 border-t border-border/40">
              <span className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t('backup.importTitle')}
              </span>
              <input
                type="file"
                accept=".dat"
                onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
                disabled={isRestoring}
                className="text-xs text-foreground file:mr-4 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-surface file:text-foreground hover:file:bg-surface/80 cursor-pointer"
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
                size="sm"
                variant="outline"
                disabled={!importFile || !importBackupPass}
                isLoading={isRestoring}
              >
                {t('backup.importBtn')}
              </Button>
            </form>
          )}

          {backupProgress && (
            <div className="space-y-1" role="status">
              <p className="text-xs text-muted-foreground">
                {backupProgress.phase}: {backupProgress.current} / {backupProgress.total}
              </p>
              <div className="h-2 w-full rounded-full bg-surface overflow-hidden">
                <div
                  className="h-full bg-primary transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round((backupProgress.current / Math.max(1, backupProgress.total)) * 100),
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}

          {backupStatus && (
            <p className="text-xs text-primary font-medium" role="status">
              {backupStatus}
            </p>
          )}

          {backupChainReports.length > 0 && (
            <div className="space-y-1 rounded-lg border border-border bg-surface/40 p-3 text-xs">
              <p className="font-semibold text-foreground">{t('backup.chainReportTitle')}</p>
              {backupChainReports.map((rep) => (
                <p
                  key={rep.caseId}
                  className={rep.isValid ? 'text-success' : 'text-danger'}
                >
                  {rep.caseNickname}: {rep.summary}
                </p>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <PwaInstallCard />

      {/* Demo Mode (Section 20) */}
      <Card className="border-border">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-bold">Evaluator Demo Mode</CardTitle>
            <span className="text-xs font-mono text-muted-foreground">Section 20</span>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground leading-relaxed">
            Quickly test the complete statutory takedown workflow with fictional data (no real names, example.com links, pending countdown, and overdue escalation).
          </p>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="secondary" onClick={handleLoadDemo}>
              Load Demo Case
            </Button>
            <Button variant="ghost" onClick={handleRemoveDemo}>
              Remove Demo Data
            </Button>
          </div>
          {demoStatus && <p className="text-xs text-primary">{demoStatus}</p>}
        </CardContent>
      </Card>

      {/* About & Policies */}
      <Card className="border-border">
        <CardHeader>
          <CardTitle className="text-base font-bold">About &amp; Security Verification</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-xs text-muted-foreground">
          <p>
            <strong>Pratikar v1.0.0</strong> — Built in accordance with Rule 3(2)(b) of the IT Rules 2021 and the MeitY NCII SOP (issued 11 November 2025).
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button variant="outline" size="sm" onClick={() => setIsSecurityModalOpen(true)}>
              How Your Data is Protected
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setIsPrivacyModalOpen(true)}>
              Privacy Policy Statement
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Emergency Wipe Card */}
      <Card className="border-danger/40 bg-danger/5">
        <CardHeader>
          <CardTitle className="text-base font-bold text-danger">Emergency Data Purge</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Instantly and irreversibly delete all local cases, evidence ledgers, and settings from this device.
          </p>
          <Button variant="danger" onClick={() => setIsWipeOpen(true)}>
            Wipe All Data from This Device
          </Button>
        </CardContent>
      </Card>

      {/* Modal: Change Passphrase */}
      <Dialog
        isOpen={isChangePassOpen}
        onClose={() => setIsChangePassOpen(false)}
        title="Change Vault Passphrase"
        description="Re-encrypts all database records with a new PBKDF2/AES-GCM key."
      >
        <form onSubmit={handleChangePassphrase} className="space-y-4">
          <Field
            label="New Passphrase (min 8 characters)"
            type="password"
            required
            value={newPassphrase}
            onChange={(e) => setNewPassphrase(e.target.value)}
            placeholder="••••••••"
            hint="Tip: Using four random words provides maximum strength and memory retention."
          />

          {newPassphrase.length > 0 && (
            <div className="text-xs text-muted-foreground">
              Strength: <strong className="capitalize">{passStrength.level}</strong>
            </div>
          )}

          <Field
            label="Confirm New Passphrase"
            type="password"
            required
            value={confirmNewPassphrase}
            onChange={(e) => setConfirmNewPassphrase(e.target.value)}
            placeholder="••••••••"
          />

          {passphraseStatus && (
            <p className="text-xs font-medium text-primary">{passphraseStatus}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" type="button" onClick={() => setIsChangePassOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isChangingPass}>
              Update &amp; Re-encrypt All
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Modal: Double Confirmation Wipe */}
      <Dialog
        isOpen={isWipeOpen}
        onClose={() => setIsWipeOpen(false)}
        title="Confirm Irreversible Data Wipe"
        description="Permanently delete all cryptographic keys, records, and evidence on this device."
      >
        <div className="space-y-4">
          <Banner variant="danger" title="Warning: No Data Recovery">
            Once confirmed, this device&apos;s IndexedDB stores and encryption keys will be permanently destroyed.
          </Banner>

          <div className="space-y-2">
            <label htmlFor="settings-wipe-confirm-input" className="block text-xs font-semibold text-foreground/90 uppercase tracking-wider">
              Type &quot;DELETE&quot; to confirm:
            </label>
            <input
              id="settings-wipe-confirm-input"
              type="text"
              value={wipeConfirmWord}
              onChange={(e) => setWipeConfirmWord(e.target.value)}
              placeholder="DELETE"
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-danger"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="ghost"
              onClick={() => {
                setIsWipeOpen(false);
                setWipeConfirmWord('');
              }}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={wipeConfirmWord.trim().toUpperCase() !== 'DELETE'}
              isLoading={isWiping}
              onClick={handleConfirmWipe}
            >
              Permanently Delete Everything
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Modal: Privacy Statement */}
      <Dialog
        isOpen={isPrivacyModalOpen}
        onClose={() => setIsPrivacyModalOpen(false)}
        title="Privacy Statement"
        description="Our zero-knowledge commitment"
      >
        <div className="space-y-3 text-xs leading-relaxed text-foreground/90">
          <p>
            <strong>What is collected:</strong> Absolutely nothing is transmitted over the network. No telemetry, analytics, cookies, or remote logging.
          </p>
          <p>
            <strong>Where data lives:</strong> All cases, links, and evidence entries reside strictly within your local browser storage, protected by AES-GCM-256 encryption.
          </p>
          <p>
            <strong>Retention:</strong> Data persists solely on this device until you explicitly choose to wipe it or clear your browser site data.
          </p>
        </div>
      </Dialog>

      {/* Modal: Security Architecture */}
      <Dialog
        isOpen={isSecurityModalOpen}
        onClose={() => setIsSecurityModalOpen(false)}
        title="How Your Data is Protected"
        description="Cryptographic details"
      >
        <div className="space-y-3 text-xs leading-relaxed text-foreground/90">
          <p>
            • <strong>Key Derivation:</strong> PBKDF2-HMAC-SHA256 with 600,000 iterations and a 16-byte cryptographically random salt.
          </p>
          <p>
            • <strong>Encryption:</strong> AES-256-GCM with unique 12-byte initialization vectors (IV) for every record.
          </p>
          <p>
            • <strong>Tamper-Evident Ledger:</strong> SHA-256 hash chain with canonicalized JSON serialization for evidence integrity.
          </p>
        </div>
      </Dialog>

      {/* Modal: Alternate Password */}
      <Dialog
        isOpen={isAltPassOpen}
        onClose={() => {
          setIsAltPassOpen(false);
          setAltPassStatus(null);
        }}
        title={t('decoy.manageTitle')}
        description={t('decoy.manageDesc')}
      >
        <form onSubmit={handleUpdateAlternatePassphrase} className="space-y-4">
          <Field
            label={t('decoy.realPassLabel')}
            type="password"
            required
            value={realPassForAlt}
            onChange={(e) => setRealPassForAlt(e.target.value)}
            placeholder={t('decoy.realPassPlaceholder')}
          />
          <Field
            label={t('decoy.newLabel')}
            type="password"
            value={altPassphrase}
            onChange={(e) => setAltPassphrase(e.target.value)}
            placeholder={t('decoy.newPlaceholder')}
          />
          <Field
            label={t('decoy.confirmLabel')}
            type="password"
            value={confirmAltPassphrase}
            onChange={(e) => setConfirmAltPassphrase(e.target.value)}
            placeholder={t('decoy.confirmPlaceholder')}
          />

          {altPassStatus && (
            <p className="text-xs font-medium text-primary" role="status">
              {altPassStatus}
            </p>
          )}

          <div className="flex flex-wrap justify-between gap-2 pt-2">
            <Button
              type="button"
              variant="danger"
              size="sm"
              isLoading={isUpdatingAltPass}
              onClick={handleRemoveAlternatePassphrase}
            >
              {t('decoy.removeBtn')}
            </Button>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setIsAltPassOpen(false);
                  setAltPassStatus(null);
                }}
              >
                {t('common.cancel')}
              </Button>
              <Button type="submit" isLoading={isUpdatingAltPass}>
                {t('decoy.saveBtn')}
              </Button>
            </div>
          </div>
        </form>
      </Dialog>

      {/* Modal: Export Encrypted Backup */}
      <Dialog
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        title={t('backup.exportTitle')}
        description={t('backup.exportDesc')}
      >
        <form onSubmit={handleExportBackup} className="space-y-4">
          <Banner variant="warning" title={t('backup.downloadsWarningTitle')}>
            {t('backup.downloadsWarningBody')}
          </Banner>

          <p className="text-xs text-muted-foreground">{t('backup.memoryLimitNote')}</p>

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

          {backupProgress && (
            <div className="space-y-1" role="status">
              <p className="text-xs text-muted-foreground">
                {backupProgress.phase}: {backupProgress.current} / {backupProgress.total}
              </p>
              <div className="h-2 w-full rounded-full bg-surface overflow-hidden">
                <div
                  className="h-full bg-primary transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round((backupProgress.current / Math.max(1, backupProgress.total)) * 100),
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setIsExportModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" isLoading={isExporting}>
              {t('backup.exportBtn')}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};
