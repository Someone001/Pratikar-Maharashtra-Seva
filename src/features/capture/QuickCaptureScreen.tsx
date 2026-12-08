import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../../lib/i18n';
import { QuickCapturePanel } from './QuickCapturePanel';
import { Button } from '../../components';

export const QuickCaptureScreen: React.FC = () => {
  const { t } = useI18n();
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Button
        type="button"
        variant="ghost"
        className="min-h-[48px]"
        onClick={() => navigate('/')}
      >
        ← {t('common.back')}
      </Button>
      <QuickCapturePanel />
    </div>
  );
};
