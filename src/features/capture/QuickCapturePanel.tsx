import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '../../lib/i18n';
import {
  capturePhotoFrame,
  requestDeviceLocation,
  startMediaCapture,
  type ActiveRecordingController,
} from '../../lib/capture';
import { getCaptureInboxCount } from '../../lib/storage';
import type { CaptureLocation } from '../../types';
import { Banner, Button, Card, CardContent, CardHeader, CardTitle } from '../../components';

export const QuickCapturePanel: React.FC = () => {
  const { t } = useI18n();

  const [inboxCount, setInboxCount] = useState<number>(0);
  const [activeMode, setActiveMode] = useState<'audio' | 'video' | null>(null);
  const [chunkCount, setChunkCount] = useState<number>(0);
  const [isBusy, setIsBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Per-recording optional location toggle (OFF by default)
  const [includeLocation, setIncludeLocation] = useState(false);
  const [pendingLocation, setPendingLocation] = useState<CaptureLocation | undefined>(undefined);
  const [locationStatus, setLocationStatus] = useState<string | null>(null);

  const controllerRef = useRef<ActiveRecordingController | null>(null);

  const refreshCount = useCallback(async () => {
    const count = await getCaptureInboxCount();
    setInboxCount(count);
  }, []);

  useEffect(() => {
    void refreshCount();
  }, [refreshCount]);

  // Abort recording & release camera/mic tracks on pagehide, visibilitychange, or unmount
  useEffect(() => {
    const abortActive = () => {
      if (controllerRef.current) {
        controllerRef.current.abort();
        controllerRef.current = null;
        setActiveMode(null);
        setChunkCount(0);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        abortActive();
      }
    };

    window.addEventListener('pagehide', abortActive);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pagehide', abortActive);
      document.removeEventListener('visibilitychange', handleVisibility);
      abortActive();
    };
  }, []);

  const handleToggleLocation = async (checked: boolean) => {
    setIncludeLocation(checked);
    setLocationStatus(null);
    setErrorMessage(null);

    if (!checked) {
      setPendingLocation(undefined);
      return;
    }

    try {
      const loc = await requestDeviceLocation();
      setPendingLocation(loc);
      setLocationStatus(t('capture.locationReady'));
    } catch (err) {
      setIncludeLocation(false);
      setPendingLocation(undefined);
      setErrorMessage(err instanceof Error ? err.message : t('capture.locationDenied'));
    }
  };

  const handleStartRecording = async (mode: 'audio' | 'video') => {
    if (activeMode || isBusy) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setIsBusy(true);
    setChunkCount(0);

    try {
      const controller = await startMediaCapture({
        mode,
        location: includeLocation ? pendingLocation : undefined,
        onChunkSaved: (count) => setChunkCount(count),
        onError: (err) => setErrorMessage(err.message),
      });
      controllerRef.current = controller;
      setActiveMode(mode);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : t('capture.startFailed'));
    } finally {
      setIsBusy(false);
    }
  };

  const handleStopRecording = async () => {
    const controller = controllerRef.current;
    if (!controller) return;
    setIsBusy(true);
    setErrorMessage(null);

    try {
      await controller.stop();
      controllerRef.current = null;
      setActiveMode(null);
      setChunkCount(0);
      setStatusMessage(t('capture.savedToInbox'));
      await refreshCount();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : t('capture.stopFailed'));
    } finally {
      setIsBusy(false);
    }
  };

  const handleTakePhoto = async () => {
    if (activeMode || isBusy) return;
    setIsBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      await capturePhotoFrame({
        location: includeLocation ? pendingLocation : undefined,
      });
      setStatusMessage(t('capture.savedToInbox'));
      await refreshCount();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : t('capture.photoFailed'));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Card className="border-border/80 bg-card/90 shadow-md">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base font-bold">{t('capture.title')}</CardTitle>
          <span
            data-testid="capture-inbox-count"
            className="rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-semibold text-primary"
          >
            {t('capture.inboxCountLabel')}: {inboxCount}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">{t('capture.subtitle')}</p>
      </CardHeader>

      <CardContent className="space-y-3 pt-2">
        <Banner variant="warning" title={t('capture.noIntimateTitle')}>
          {t('capture.noIntimateBody')}
        </Banner>

        {/* Capture Buttons (Locked Screen: buttons + count only) */}
        {!activeMode ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={isBusy}
              onClick={() => handleStartRecording('audio')}
            >
              {t('capture.audioDiscreetBtn')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={isBusy}
              onClick={() => handleStartRecording('video')}
            >
              {t('capture.videoBtn')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={isBusy}
              onClick={handleTakePhoto}
            >
              {t('capture.photoBtn')}
            </Button>
          </div>
        ) : (
          <div className="rounded-lg border border-danger/40 bg-danger/10 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-danger">
              <span>
                {activeMode === 'audio'
                  ? t('capture.recordingAudio')
                  : t('capture.recordingVideo')}
              </span>
              <span>
                {t('capture.chunksSaved')}: {chunkCount}
              </span>
            </div>
            <Button
              type="button"
              variant="danger"
              fullWidth
              isLoading={isBusy}
              onClick={handleStopRecording}
            >
              {t('capture.stopBtn')}
            </Button>
          </div>
        )}

        {/* Per-recording optional location toggle (OFF by default) */}
        <div className="rounded-lg border border-border bg-surface/40 p-2.5 space-y-1">
          <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={includeLocation}
              disabled={Boolean(activeMode)}
              onChange={(e) => handleToggleLocation(e.target.checked)}
              className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
            />
            <span>{t('capture.locationToggle')}</span>
          </label>
          <p className="text-[11px] text-muted-foreground pl-6">{t('capture.locationNote')}</p>
          {locationStatus && (
            <p className="text-[11px] text-success pl-6" role="status">
              {locationStatus}
            </p>
          )}
        </div>

        {/* Device behavior & storage warnings */}
        <ul className="space-y-1 text-[11px] text-muted-foreground list-disc pl-4">
          <li>{t('capture.backgroundWarning')}</li>
          <li>{t('capture.storageWarning')}</li>
          <li>{t('capture.loginRequiredNote')}</li>
        </ul>

        {statusMessage && (
          <p className="text-xs font-medium text-success" role="status">
            {statusMessage}
          </p>
        )}
        {errorMessage && (
          <p className="text-xs font-medium text-danger" role="alert">
            {errorMessage}
          </p>
        )}
      </CardContent>
    </Card>
  );
};
