import React, { useState } from 'react';
import { useI18n } from '../../lib/i18n';
import { Banner, Button, Card, CardContent, CardHeader, CardTitle, SafeExternalLink } from '../../components';

export interface GuidedPathViewProps {
  onStartTakedown: () => void;
  onOpenCapture: () => void;
}

export const GuidedPathView: React.FC<GuidedPathViewProps> = ({
  onStartTakedown,
  onOpenCapture,
}) => {
  const { t } = useI18n();
  const [step, setStep] = useState<'safety' | 'age' | 'minor' | 'action'>('safety');

  const stepNumber = step === 'safety' ? 1 : step === 'age' || step === 'minor' ? 2 : 3;
  const progressPct = Math.round((stepNumber / 3) * 100);

  return (
    <div className="mx-auto max-w-xl space-y-5">
      {/* Progress Indicator */}
      <div className="space-y-1.5" aria-label={t('guided.progressLabel')}>
        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
          <span>
            {t('guided.stepOf', { current: stepNumber, total: 3 })}
          </span>
          <span>{progressPct}%</span>
        </div>
        <div className="h-2 w-full rounded-full bg-surface overflow-hidden">
          <div
            className="h-full bg-primary transition-all"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {step === 'safety' && (
        <Card className="border-border shadow-md">
          <CardHeader>
            <CardTitle className="text-xl font-bold">{t('guided.safetyTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">{t('guided.safetyBody')}</p>
            <div className="space-y-3">
              <Button
                type="button"
                fullWidth
                size="lg"
                className="min-h-[48px]"
                onClick={() => setStep('age')}
              >
                {t('guided.safeYesBtn')}
              </Button>
              <a
                href="tel:112"
                className="flex min-h-[48px] w-full items-center justify-center rounded-lg border border-warning/50 bg-warning-surface/30 px-4 py-3 text-sm font-semibold text-warning hover:bg-warning-surface/50"
              >
                {t('guided.safeNoBtn')}
              </a>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 'age' && (
        <Card className="border-border shadow-md">
          <CardHeader>
            <CardTitle className="text-xl font-bold">{t('guided.ageTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">{t('guided.ageBody')}</p>
            <div className="space-y-3">
              <Button
                type="button"
                fullWidth
                size="lg"
                className="min-h-[48px]"
                onClick={() => setStep('action')}
              >
                {t('guided.ageAdultBtn')}
              </Button>
              <Button
                type="button"
                fullWidth
                size="lg"
                variant="outline"
                className="min-h-[48px]"
                onClick={() => setStep('minor')}
              >
                {t('guided.ageMinorBtn')}
              </Button>
            </div>
            <Button type="button" variant="ghost" className="min-h-[48px]" onClick={() => setStep('safety')}>
              ← {t('common.back')}
            </Button>
          </CardContent>
        </Card>
      )}

      {step === 'minor' && (
        <Card className="border-warning/60 shadow-md">
          <CardHeader>
            <CardTitle className="text-xl font-bold">{t('guided.minorTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">{t('guided.minorBody')}</p>
            <div className="space-y-2.5">
              <a
                href="tel:1098"
                className="flex min-h-[48px] items-center justify-between rounded-lg border border-border bg-surface px-4 py-3 text-sm font-semibold text-foreground hover:bg-surface/80"
              >
                <span>{t('onboarding.minorCall1098')}</span>
                <span className="text-primary">1098</span>
              </a>
              <SafeExternalLink
                href="https://cybercrime.gov.in"
                className="flex min-h-[48px] items-center justify-between rounded-lg border border-border bg-surface px-4 py-3 text-sm font-semibold text-foreground hover:bg-surface/80"
              >
                <span>{t('onboarding.minorVisitNcrp')}</span>
                <span className="text-primary underline">cybercrime.gov.in</span>
              </SafeExternalLink>
            </div>
            <Button type="button" variant="ghost" className="min-h-[48px]" onClick={() => setStep('age')}>
              ← {t('common.back')}
            </Button>
          </CardContent>
        </Card>
      )}

      {step === 'action' && (
        <Card className="border-primary/30 shadow-md">
          <CardHeader>
            <CardTitle className="text-xl font-bold">{t('guided.actionTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-2 rounded-lg border border-border bg-surface/50 p-4 text-sm text-foreground">
              <li>• {t('guided.rule1')}</li>
              <li>• {t('guided.rule2')}</li>
              <li>• {t('guided.rule3')}</li>
            </ul>

            <Banner variant="info" title={t('guided.lawTitle')}>
              {t('guided.lawOneLine')}
            </Banner>

            <div className="space-y-3 pt-1">
              <Button
                type="button"
                fullWidth
                size="lg"
                className="min-h-[48px]"
                onClick={onStartTakedown}
              >
                {t('guided.startTakedownBtn')}
              </Button>
              <Button
                type="button"
                fullWidth
                size="lg"
                variant="outline"
                className="min-h-[48px]"
                onClick={onOpenCapture}
              >
                {t('guided.saveEvidenceBtn')}
              </Button>
            </div>

            <Button type="button" variant="ghost" className="min-h-[48px]" onClick={() => setStep('age')}>
              ← {t('common.back')}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
