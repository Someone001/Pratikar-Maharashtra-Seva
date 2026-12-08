import React, { useState } from 'react';
import { useI18n } from '../../lib/i18n';
import { useVault } from './VaultContext';
import { Button, Dialog, Field } from '../../components';

export interface PrivateSpacePromptProps {
  isOpen: boolean;
  onClose: () => void;
  onUnlocked: () => void;
}

const WORD_BANK = [
  'river',
  'temple',
  'blue',
  'shadow',
  'mango',
  'cloud',
  'stone',
  'garden',
  'silver',
  'cedar',
  'breeze',
  'lantern',
];

function suggestPassphrase(): string {
  const picks: string[] = [];
  for (let i = 0; i < 4; i++) {
    const idx = Math.floor(Math.random() * WORD_BANK.length);
    picks.push(WORD_BANK[idx] ?? 'river');
  }
  return picks.join(' ');
}

export const PrivateSpacePrompt: React.FC<PrivateSpacePromptProps> = ({
  isOpen,
  onClose,
  onUnlocked,
}) => {
  const { t } = useI18n();
  const { initVault } = useVault();

  const [mode, setMode] = useState<'pin' | 'passphrase'>('pin');
  const [secret, setSecret] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'pin' && !/^\d{6}$/.test(secret.trim())) {
      setError(t('privateSpace.pinError'));
      return;
    }
    if (mode === 'passphrase' && secret.trim().length < 8) {
      setError(t('privateSpace.passError'));
      return;
    }

    setIsSaving(true);
    const ok = await initVault(secret.trim());
    setIsSaving(false);

    if (ok) {
      setSecret('');
      onUnlocked();
    } else {
      setError(t('privateSpace.createError'));
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={t('privateSpace.title')}
      description={t('privateSpace.subtitle')}
      maxWidth="sm"
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant={mode === 'pin' ? 'primary' : 'outline'}
            className="min-h-[48px]"
            onClick={() => {
              setMode('pin');
              setSecret('');
              setError(null);
            }}
          >
            <span aria-hidden="true">🔢</span>
            <span>{t('privateSpace.pinTab')}</span>
          </Button>
          <Button
            type="button"
            variant={mode === 'passphrase' ? 'primary' : 'outline'}
            className="min-h-[48px]"
            onClick={() => {
              setMode('passphrase');
              setSecret(suggestPassphrase());
              setError(null);
            }}
          >
            <span aria-hidden="true">🔑</span>
            <span>{t('privateSpace.passTab')}</span>
          </Button>
        </div>

        <Field
          label={mode === 'pin' ? t('privateSpace.pinLabel') : t('privateSpace.passLabel')}
          type={mode === 'pin' ? 'tel' : 'text'}
          inputMode={mode === 'pin' ? 'numeric' : 'text'}
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          placeholder={mode === 'pin' ? '123456' : 'river temple blue shadow'}
          hint={t('privateSpace.strengthNote')}
          required
        />

        {error && (
          <p className="text-xs font-medium text-danger" role="alert">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" className="min-h-[48px]" onClick={onClose}>
            <span>{t('common.cancel')}</span>
          </Button>
          <Button type="submit" className="min-h-[48px]" isLoading={isSaving}>
            <span aria-hidden="true">🔒</span>
            <span>{t('privateSpace.saveBtn')}</span>
          </Button>
        </div>
      </form>
    </Dialog>
  );
};
