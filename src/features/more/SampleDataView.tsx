import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../../lib/i18n';
import { useVault } from '../vault/VaultContext';
import { loadDemoCase } from '../../lib/storage';
import { PrivateSpacePrompt } from '../vault/PrivateSpacePrompt';
import { Button, Card, CardContent, CardHeader, CardTitle } from '../../components';

export const SampleDataView: React.FC = () => {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { activeKey, isInitialized } = useVault();
  const [isPromptOpen, setIsPromptOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleLoad = async (keyToUse: CryptoKey | null) => {
    if (!keyToUse) {
      setIsPromptOpen(true);
      return;
    }
    setIsLoading(true);
    try {
      await loadDemoCase(keyToUse);
      navigate('/cases');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Button
        type="button"
        variant="ghost"
        className="min-h-[48px]"
        onClick={() => navigate(-1)}
      >
        <span aria-hidden="true">←</span>
        <span>{t('common.back')}</span>
      </Button>

      <Card className="border-border shadow-md">
        <CardHeader>
          <CardTitle className="text-xl font-bold">{t('sample.title')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">{t('sample.body')}</p>
          <Button
            type="button"
            size="lg"
            fullWidth
            className="min-h-[52px]"
            isLoading={isLoading}
            onClick={() => handleLoad(isInitialized ? activeKey : null)}
          >
            <span aria-hidden="true">✨</span>
            <span>{t('sample.loadBtn')}</span>
          </Button>
        </CardContent>
      </Card>

      <PrivateSpacePrompt
        isOpen={isPromptOpen}
        onClose={() => setIsPromptOpen(false)}
        onUnlocked={() => {
          setIsPromptOpen(false);
          navigate('/cases');
        }}
      />
    </div>
  );
};
