import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../../lib/i18n';
import type { CaseRecord } from '../../types';
import { CaptureInboxPanel } from './CaptureInboxPanel';
import { Button } from '../../components';

export interface QuickCaptureInboxViewProps {
  activeCase: CaseRecord | null;
}

export const QuickCaptureInboxView: React.FC<QuickCaptureInboxViewProps> = ({ activeCase }) => {
  const { t } = useI18n();
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="ghost"
          className="min-h-[48px]"
          onClick={() => navigate(-1)}
        >
          ← {t('common.back')}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-[48px]"
          onClick={() => navigate('/capture')}
        >
          {t('home.quickCaptureTitle')}
        </Button>
      </div>

      <CaptureInboxPanel activeCase={activeCase} showWhenEmpty />
    </div>
  );
};
