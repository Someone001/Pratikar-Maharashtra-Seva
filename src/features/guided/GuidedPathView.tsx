import React, { useState } from 'react';
import { useI18n } from '../../lib/i18n';
import { Banner, Button, Card, CardContent, CardHeader, CardTitle, LineIcon, SafeExternalLink } from '../../components';

export interface GuidedPathViewProps {
  onStartTakedown: () => void;
  onOpenCapture: () => void;
}

export const GuidedPathView: React.FC<GuidedPathViewProps> = ({
  onStartTakedown,
  onOpenCapture,
}) => {
  const { t } = useI18n();
  const [step, setStep] = useState<'situation' | 'age' | 'minor' | 'action'>('situation');

  const stepNumber = step === 'situation' ? 1 : step === 'age' || step === 'minor' ? 2 : 3;
  const progressPct = Math.round((stepNumber / 5) * 100);

  return (
    <div className="mx-auto max-w-xl space-y-5">
      {/* Progress Indicator */}
      <div className="space-y-1.5" aria-label={t('guided.progressLabel')}>
        <div className="flex items-center justify-between text-base font-semibold text-muted-foreground">
          <span>{t('guided.stepOf', { current: stepNumber, total: 5 })}</span>
          <span>{progressPct}%</span>
        </div>
        <div className="h-2 w-full rounded-full bg-surface overflow-hidden">
          <div className="h-full bg-primary transition-all" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      {/* Step 1: What is happening? (4 choices) */}
      {step === 'situation' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-xl font-bold">{t('guided.situationTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-base text-muted-foreground">{t('guided.situationBody')}</p>
            <Button
              type="button"
              fullWidth
              size="lg"
              className="min-h-[52px] justify-start gap-3 px-4 text-base"
              onClick={() => setStep('age')}
            >
              <LineIcon name="alert" />
              <span>{t('guided.choiceThreat')}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              fullWidth
              size="lg"
              className="min-h-[52px] justify-start gap-3 px-4 text-base"
              onClick={() => setStep('age')}
            >
              <LineIcon name="globe" />
              <span>{t('guided.choiceOnline')}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              fullWidth
              size="lg"
              className="min-h-[52px] justify-start gap-3 px-4 text-base"
              onClick={() => setStep('age')}
            >
              <LineIcon name="image" />
              <span>{t('guided.choiceFake')}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              fullWidth
              size="lg"
              className="min-h-[52px] justify-start gap-3 px-4 text-base"
              onClick={() => setStep('age')}
            >
              <LineIcon name="shield" />
              <span>{t('guided.choiceUnsure')}</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Age check */}
      {step === 'age' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-xl font-bold">{t('guided.ageTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-base text-muted-foreground">{t('guided.ageBody')}</p>
            <div className="space-y-3">
              <Button
                type="button"
                fullWidth
                size="lg"
                className="min-h-[52px] justify-start gap-3 px-4 text-base"
                onClick={() => setStep('action')}
              >
                <LineIcon name="user" />
                <span>{t('guided.ageAdultBtn')}</span>
              </Button>
              <Button
                type="button"
                fullWidth
                size="lg"
                variant="outline"
                className="min-h-[52px] justify-start gap-3 px-4 text-base"
                onClick={() => setStep('minor')}
              >
                <LineIcon name="users" />
                <span>{t('guided.ageMinorBtn')}</span>
              </Button>
            </div>
            <Button
              type="button"
              variant="ghost"
              className="min-h-[48px] text-base"
              onClick={() => setStep('situation')}
            >
              <span aria-hidden="true">←</span>
              <span>{t('common.back')}</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Under-18 calm screen */}
      {step === 'minor' && (
        <Card className="border-warning-border">
          <CardHeader>
            <CardTitle className="text-xl font-bold">{t('guided.minorTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-base text-muted-foreground">{t('guided.minorBody')}</p>
            <div className="space-y-2.5">
              <a
                href="tel:1098"
                className="flex min-h-[52px] items-center justify-between rounded-lg bg-primary px-4 py-3 text-base font-bold text-primary-foreground"
              >
                <span className="flex items-center gap-2">
                  <LineIcon name="phone" />
                  <span>{t('onboarding.minorCall1098')}</span>
                </span>
                <span>1098</span>
              </a>
              <SafeExternalLink
                href="https://cybercrime.gov.in"
                className="flex min-h-[52px] items-center justify-between rounded-lg border border-border bg-surface px-4 py-3 text-base font-bold text-foreground hover:bg-surface/80"
              >
                <span className="flex items-center gap-2">
                  <LineIcon name="globe" />
                  <span>{t('onboarding.minorVisitNcrp')}</span>
                </span>
                <span className="text-primary underline">cybercrime.gov.in</span>
              </SafeExternalLink>
            </div>
            <Button
              type="button"
              variant="ghost"
              className="min-h-[48px] text-base"
              onClick={() => setStep('age')}
            >
              <span aria-hidden="true">←</span>
              <span>{t('common.back')}</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Step 3: First actionable step */}
      {step === 'action' && (
        <Card className="border-primary-border">
          <CardHeader>
            <CardTitle className="text-xl font-bold">{t('guided.actionTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-2 rounded-lg border border-border bg-surface/50 p-4 text-base text-foreground">
              <li>• {t('guided.rule1')}</li>
              <li>• {t('guided.rule2')}</li>
              <li>• {t('guided.rule3')}</li>
            </ul>

            <Banner variant="info" title={t('guided.lawTitle')}>
              <span className="text-base">{t('guided.lawOneLine')}</span>
            </Banner>

            <div className="space-y-3 pt-1">
              <Button
                type="button"
                fullWidth
                size="lg"
                className="min-h-[52px] gap-2 text-base"
                onClick={onStartTakedown}
              >
                <LineIcon name="file" />
                <span>{t('guided.startTakedownBtn')}</span>
              </Button>
              <Button
                type="button"
                fullWidth
                size="lg"
                variant="outline"
                className="min-h-[52px] gap-2 text-base"
                onClick={onOpenCapture}
              >
                <LineIcon name="mic" />
                <span>{t('guided.saveEvidenceBtn')}</span>
              </Button>
            </div>

            <Button
              type="button"
              variant="ghost"
              className="min-h-[48px] text-base"
              onClick={() => setStep('age')}
            >
              <span aria-hidden="true">←</span>
              <span>{t('common.back')}</span>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
