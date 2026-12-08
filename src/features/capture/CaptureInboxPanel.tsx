import React, { useCallback, useEffect, useState } from 'react';
import { useI18n } from '../../lib/i18n';
import { useVault } from '../vault/VaultContext';
import {
  decryptCaptureMedia,
  deleteCaptureInboxItem,
  exportCaptureItemManifest,
  getCaptureInboxItems,
  moveCaptureInboxItemToCase,
  verifyCaptureChain,
} from '../../lib/storage';
import type { CaptureInboxItem, CaptureInboxMetadata, CaseRecord } from '../../types';
import { Badge, Banner, Button, Card, CardContent, CardHeader, CardTitle, Dialog } from '../../components';

export interface CaptureInboxPanelProps {
  activeCase: CaseRecord | null;
  onMergedToCase?: () => void;
}

export const CaptureInboxPanel: React.FC<CaptureInboxPanelProps> = ({
  activeCase,
  onMergedToCase,
}) => {
  const { t } = useI18n();
  const { activeKey, activePrivateKey } = useVault();

  const [items, setItems] = useState<Array<{ item: CaptureInboxItem; metadata: CaptureInboxMetadata }>>([]);
  const [chainValid, setChainValid] = useState<boolean | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewMeta, setPreviewMeta] = useState<CaptureInboxMetadata | null>(null);
  const [manifestJson, setManifestJson] = useState<string | null>(null);

  const loadInbox = useCallback(async () => {
    if (!activePrivateKey) return;
    try {
      const [loaded, chainRes] = await Promise.all([
        getCaptureInboxItems(activePrivateKey),
        verifyCaptureChain(),
      ]);
      setItems(loaded);
      setChainValid(chainRes.isValid);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load capture inbox.');
    }
  }, [activePrivateKey]);

  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const closePreview = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setPreviewMeta(null);
  };

  const handlePlay = async (captureId: string) => {
    if (!activePrivateKey) return;
    setErrorMsg(null);
    try {
      const { blob, metadata } = await decryptCaptureMedia(captureId, activePrivateKey);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      const url = URL.createObjectURL(blob);
      setPreviewUrl(url);
      setPreviewMeta(metadata);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to decrypt capture media.');
    }
  };

  const handleExportManifest = async (captureId: string) => {
    if (!activePrivateKey) return;
    setErrorMsg(null);
    try {
      const json = await exportCaptureItemManifest(captureId, activePrivateKey);
      setManifestJson(json);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to export manifest.');
    }
  };

  const handleDelete = async (captureId: string) => {
    if (!activePrivateKey) return;
    setErrorMsg(null);
    try {
      await deleteCaptureInboxItem(captureId, activePrivateKey);
      setStatusMsg(t('capture.inboxDeleted'));
      await loadInbox();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete inbox item.');
    }
  };

  const handleMoveToCase = async (captureId: string) => {
    if (!activeCase || !activeKey || !activePrivateKey) return;
    setErrorMsg(null);
    try {
      await moveCaptureInboxItemToCase(captureId, activeCase.id, activeKey, activePrivateKey);
      setStatusMsg(t('capture.inboxMoved'));
      await loadInbox();
      onMergedToCase?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to move item to case.');
    }
  };

  if (!activePrivateKey || items.length === 0) {
    return null;
  }

  return (
    <Card className="border-primary/30 bg-primary/5">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base font-bold">{t('capture.inboxTitle')}</CardTitle>
          {chainValid !== null && (
            <Badge variant={chainValid ? 'success' : 'danger'}>
              {chainValid ? t('capture.chainVerified') : t('capture.chainBroken')}
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {statusMsg && (
          <Banner variant="success" title={statusMsg} />
        )}
        {errorMsg && (
          <Banner variant="danger" title={errorMsg} />
        )}

        <div className="space-y-2">
          {items.map(({ item, metadata }) => (
            <div
              key={item.id}
              className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1 text-xs">
                <div className="flex items-center gap-2 font-semibold text-foreground">
                  <span className="uppercase">{metadata.mode}</span>
                  <span className="text-muted-foreground">
                    {new Date(metadata.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="font-mono text-[11px] text-muted-foreground break-all">
                  Manifest SHA-256: {metadata.manifestHash}
                </p>
                {metadata.location && (
                  <p className="text-[11px] text-muted-foreground">
                    {t('capture.locationLabel')}: {metadata.location.latitude.toFixed(5)},{' '}
                    {metadata.location.longitude.toFixed(5)} (±{Math.round(metadata.location.accuracy)}m)
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Button type="button" size="sm" variant="outline" onClick={() => handlePlay(item.id)}>
                  {t('capture.playBtn')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleExportManifest(item.id)}
                >
                  {t('capture.exportManifestBtn')}
                </Button>
                {activeCase && (
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={() => handleMoveToCase(item.id)}
                  >
                    {t('capture.moveToCaseBtn')}
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  onClick={() => handleDelete(item.id)}
                >
                  {t('common.delete')}
                </Button>
              </div>
            </div>
          ))}
        </div>
      </CardContent>

      <Dialog
        isOpen={Boolean(previewUrl && previewMeta)}
        onClose={closePreview}
        title={t('capture.previewTitle')}
        maxWidth="md"
        footer={
          <Button type="button" onClick={closePreview}>
            {t('common.close')}
          </Button>
        }
      >
        {previewUrl && previewMeta && (
          <div className="space-y-2">
            {previewMeta.mode === 'audio' && (
              <audio src={previewUrl} controls className="w-full">
                <track kind="captions" />
              </audio>
            )}
            {previewMeta.mode === 'video' && (
              <video src={previewUrl} controls className="w-full rounded-lg">
                <track kind="captions" />
              </video>
            )}
            {previewMeta.mode === 'photo' && (
              <img src={previewUrl} alt="Captured evidence frame" className="w-full rounded-lg" />
            )}
          </div>
        )}
      </Dialog>

      <Dialog
        isOpen={Boolean(manifestJson)}
        onClose={() => setManifestJson(null)}
        title={t('capture.exportManifestBtn')}
        maxWidth="md"
        footer={
          <Button type="button" onClick={() => setManifestJson(null)}>
            {t('common.close')}
          </Button>
        }
      >
        <pre className="max-h-64 overflow-auto rounded-lg bg-surface p-3 text-[11px] font-mono text-foreground">
          {manifestJson}
        </pre>
      </Dialog>
    </Card>
  );
};
