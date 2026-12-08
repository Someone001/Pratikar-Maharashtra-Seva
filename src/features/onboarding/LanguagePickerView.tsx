import React from 'react';
import { useI18n } from '../../lib/i18n';
import type { Language } from '../../types';
import { PanicButton } from '../../components/PanicButton';
import { Button, Card, CardContent, CardHeader, CardTitle } from '../../components';

export interface LanguagePickerViewProps {
  onSelected: () => void;
}

export const LanguagePickerView: React.FC<LanguagePickerViewProps> = ({ onSelected }) => {
  const { t, setLanguage } = useI18n();

  const pick = (lang: Language) => {
    setLanguage(lang);
    try {
      localStorage.setItem('pratikar_lang_chosen', '1');
    } catch {
      // Ignore storage errors in restricted sandboxes
    }
    onSelected();
  };

  return (
    <div className="mx-auto max-w-md px-4 py-8 space-y-6">
      <div className="flex justify-end">
        <PanicButton />
      </div>

      <Card className="border-border">
        <CardHeader className="text-left">
          <CardTitle className="text-2xl font-semibold">{t('langPicker.title')}</CardTitle>
          <p className="text-base text-muted-foreground pt-1">{t('langPicker.subtitle')}</p>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button
            type="button"
            size="lg"
            fullWidth
            className="min-h-[56px] justify-start gap-3 px-4 text-base"
            onClick={() => pick('en')}
          >
            <span>English</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="lg"
            fullWidth
            className="min-h-[56px] justify-start gap-3 px-4 text-base"
            onClick={() => pick('mr')}
          >
            <span>मराठी (Marathi)</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="lg"
            fullWidth
            className="min-h-[56px] justify-start gap-3 px-4 text-base"
            onClick={() => pick('hi')}
          >
            <span>हिन्दी (Hindi)</span>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};
