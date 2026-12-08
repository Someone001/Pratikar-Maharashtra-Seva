import React, { useCallback, useEffect, useState } from 'react';
import { useI18n } from '../../lib/i18n';
import { useVault } from '../vault/VaultContext';
import {
  decryptCaptureMedia,
  deleteCaptureInboxItem,
  getCaptureChunksByCaptureId,
  getCaptureInboxItems,
  getCases,
  moveCaptureInboxItemToCase,
  verifyCaptureChain,
} from '../../lib/storage';
import type { CaptureInboxItem, CaptureInboxMetadata, CaseRecord } from '../../types';
import {
  Badge,
  Banner,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  Select,
} from '../../components';

export interface CaptureInboxPanelProps {
  activeCase: CaseRecord | null;
  onMergedToCase?: () => void;
  showWhenEmpty?: boolean;
}

function formatDuration(ms?: number): string {
  if (!ms || ms <= 0) return '—';
  const totalSec = Math.max(1, Math.round(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const CaptureInboxPanel: React.FC<CaptureInboxPanelProps> = ({
  activeCase,
  onMergedToCase,
  showWhenEmpty = false,
}) => {
  const { t } = useI18n();
  const { activeKey, activePrivateKey } = useVault();

  const [items, setItems] = useState<Array<{ item: CaptureInboxItem; metadata: CaptureInboxMetadata }>>([]);
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<string>(activeCase?.id ?? '');
  const [chainValid, setChainValid] = useState<boolean | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewMeta, setPreviewMeta] = useState<CaptureInboxMetadata | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const loadInbox = useCallback(async () => {
    if (!activePrivateKey || !activeKey) return;
    try {
      const [loaded, chainRes, allCases] = await Promise.all([
        getCaptureInboxItems(activePrivateKey),
        verifyCaptureChain(),
        getCases(activeKey),
      ]);
      setItems(loaded);
      setChainValid(chainRes.isValid);
      setCases(allCases);
      if (!selectedCaseId && (activeCase?.id || allCases[0]?.id)) {
        setSelectedCaseId(activeCase?.id ?? allCases[0]?.id ?? '');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load capture inbox.');
    }
  }, [activePrivateKey, activeKey, activeCase, selectedCaseId]);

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

  const handleExportEncrypted = async (item: CaptureInboxItem) => {
    if (!activePrivateKey) return;
    setErrorMsg(null);
    try {
      const chunks = await getCaptureChunksByCaptureId(item.id);
      const encryptedContainer = {
        format: 'pratikar_encrypted_capture_v1',
        exportedAt: new Date().toISOString(),
        item,
        chunks,
      };
      const blob = new Blob([JSON.stringify(encryptedContainer)], {
        type: 'application/octet-stream',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `notes-capture-${new Date().toISOString().slice(0, 10)}.dat`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setStatusMsg(t('capture.exportEncryptedSuccess'));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to export encrypted capture.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!activePrivateKey || !deleteTargetId) return;
    setErrorMsg(null);
    try {
      await deleteCaptureInboxItem(deleteTargetId, activePrivateKey);
      setDeleteTargetId(null);
      setStatusMsg(t('capture.inboxDeleted'));
      await loadInbox();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete inbox item.');
    }
  };

  const handleMoveToCase = async (captureId: string) => {
    const targetCaseId = selectedCaseId || activeCase?.id;
    if (!targetCaseId || !activeKey || !activePrivateKey) return;
    setErrorMsg(null);
    try {
      await moveCaptureInboxItemToCase(captureId, targetCaseId, activeKey, activePrivateKey);
      setStatusMsg(t('capture.inboxMoved'));
      await loadInbox();
      onMergedToCase?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to move item to case.');
    }
  };

  if (!activePrivateKey || (!showWhenEmpty && items.length === 0)) {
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
        {statusMsg && <Banner variant="success" title={statusMsg} />}
        {errorMsg && <Banner variant="danger" title={errorMsg} />}

        {items.length > 0 && cases.length > 0 && (
          <Select
            label={t('capture.selectCaseLabel')}
            value={selectedCaseId}
            onChange={(e) => setSelectedCaseId(e.target.value)}
            options={cases.map((c) => ({ value: c.id, label: c.nickname }))}
          />
        )}

        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">
            {t('capture.emptyInbox')}
          </p>
        ) : (
          <div className="space-y-2.5">
            {items.map(({ item, metadata }) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3"
              >
                <div className="space-y-1 text-xs">
                  <div className="flex flex-wrap items-center gap-2 font-semibold text-foreground">
                    <Badge variant="default">{metadata.mode.toUpperCase()}</Badge>
                    <span>{new Date(metadata.createdAt).toLocaleString()}</span>
                    {metadata.location && (
                      <Badge variant="info">{t('capture.locationBadge')}</Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-4 text-muted-foreground">
                    <span>
                      {t('capture.durationLabel')}: {formatDuration(metadata.durationMs)}
                    </span>
                    <span>
                      {t('capture.sizeLabel')}: {formatBytes(metadata.totalBytes)}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-muted-foreground break-all">
                    SHA-256: {metadata.manifestHash}
                  </p>
                  {metadata.location && (
                    <p className="text-[11px] text-muted-foreground">
                      {t('capture.locationLabel')}: {metadata.location.latitude.toFixed(5)},{' '}
                      {metadata.location.longitude.toFixed(5)} (±{Math.round(metadata.location.accuracy)}m)
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="min-h-[44px]"
                    onClick={() => handlePlay(item.id)}
                  >
                    {t('capture.playBtn')}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="min-h-[44px]"
                    onClick={() => handleExportEncrypted(item)}
                  >
                    {t('capture.exportEncryptedBtn')}
                  </Button>
                  {(selectedCaseId || activeCase) && (
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      className="min-h-[44px]"
                      onClick={() => handleMoveToCase(item.id)}
                    >
                      {t('capture.moveToCaseBtn')}
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    className="min-h-[44px]"
                    onClick={() => setDeleteTargetId(item.id)}
                  >
                    {t('common.delete')}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      {/* Play / View Modal */}
      <Dialog
        isOpen={Boolean(previewUrl && previewMeta)}
        onClose={closePreview}
        title={t('capture.previewTitle')}
        maxWidth="md"
        footer={
          <Button type="button" className="min-h-[48px]" onClick={closePreview}>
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

      {/* Delete Confirmation Modal */}
      <Dialog
        isOpen={Boolean(deleteTargetId)}
        onClose={() => setDeleteTargetId(null)}
        title={t('capture.deleteConfirmTitle')}
        maxWidth="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              className="min-h-[48px]"
              onClick={() => setDeleteTargetId(null)}
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="button"
              variant="danger"
              className="min-h-[48px]"
              onClick={handleConfirmDelete}
            >
              {t('common.delete')}
            </Button>
          </div>
        }
      >
        <p className="text-sm text-muted-foreground">{t('capture.deleteConfirmBody')}</p>
      </Dialog>
    </Card>
  );
};
