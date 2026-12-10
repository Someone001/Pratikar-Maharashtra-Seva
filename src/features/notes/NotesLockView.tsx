import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from '../../lib/i18n';
import { useVault } from '../vault/VaultContext';
import { PanicButton } from '../../components/PanicButton';
import { evaluatePassphraseStrength } from '../../lib/passphrase';
import {
  capturePhotoFrame,
  startMediaCapture,
  type ActiveRecordingController,
} from '../../lib/capture';

const SYSTEM_FONT = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

export const NotesLockView: React.FC = () => {
  const { t, language, setLanguage } = useI18n();
  const { isInitialized, notesMode, initVault, unlock, wipe, triggerQuickExit } = useVault();

  // First-run two-password setup
  const [forceSetup, setForceSetup] = useState(false);
  const logoTapTimesRef = useRef<number[]>([]);
  const [mainPass, setMainPass] = useState('');
  const [notesPass, setNotesPass] = useState('');
  const [setupError, setSetupError] = useState<string | null>(null);

  // Login state
  const [passcode, setPasscode] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  // Quick capture state
  const [activeMode, setActiveMode] = useState<'audio' | 'video' | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const controllerRef = useRef<ActiveRecordingController | null>(null);

  useEffect(() => {
    document.title = 'Notes';
  }, []);

  useEffect(() => {
    const abortActive = () => {
      if (controllerRef.current) {
        controllerRef.current.abort();
        controllerRef.current = null;
        setActiveMode(null);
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

  const showBriefSaved = () => {
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  const mainStrength = mainPass ? evaluatePassphraseStrength(mainPass) : null;
  const notesStrength = notesPass ? evaluatePassphraseStrength(notesPass) : null;

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSetupError(null);
    if (mainPass.trim().length < 6 || notesPass.trim().length < 6) {
      setSetupError(t('notesApp.passcodeMinHint'));
      return;
    }
    if (mainPass === notesPass) {
      setSetupError(t('notesApp.passMustDiffer'));
      return;
    }
    setIsBusy(true);
    if (forceSetup && isInitialized) {
      await wipe();
    }
    await initVault(mainPass, notesPass);
    setForceSetup(false);
    setIsBusy(false);
    setMainPass('');
    setNotesPass('');
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim() || isBusy) return;
    setLoginError(null);
    setIsBusy(true);
    const ok = await unlock(passcode);
    setIsBusy(false);
    setPasscode('');
    if (!ok) {
      setLoginError(t('notesApp.invalidPassword'));
    }
  };

  const handleVoiceOrVideo = async (kind: 'audio' | 'video') => {
    setSavedNotice(false);
    if (activeMode) return;
    try {
      const controller = await startMediaCapture({
        mode: kind,
        onChunkSaved: () => {
          // Chunks saved quietly
        },
        onError: () => {
          setActiveMode(null);
          controllerRef.current = null;
        },
      });
      controllerRef.current = controller;
      setActiveMode(kind);
    } catch {
      setActiveMode(null);
      controllerRef.current = null;
    }
  };

  const handleStopRecording = async () => {
    if (!controllerRef.current) return;
    setIsBusy(true);
    try {
      await controllerRef.current.stop();
      showBriefSaved();
    } finally {
      controllerRef.current = null;
      setActiveMode(null);
      setIsBusy(false);
    }
  };

  const handlePhotoNote = async () => {
    setSavedNotice(false);
    setIsBusy(true);
    try {
      await capturePhotoFrame({});
      showBriefSaved();
    } catch {
      // Ignore camera unavailable error quietly
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      style={{ fontFamily: SYSTEM_FONT }}
      className="min-h-screen bg-[#FAF6EE] text-[#1C1917] px-4 py-6"
    >
      <div className="mx-auto max-w-md space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              onClick={() => {
                if (!isInitialized) return;
                const now = Date.now();
                const recent = logoTapTimesRef.current.filter((ts) => now - ts <= 1500);
                recent.push(now);
                if (recent.length >= 3) {
                  logoTapTimesRef.current = [];
                  setForceSetup(true);
                } else {
                  logoTapTimesRef.current = recent;
                }
              }}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF3C7] text-xl border border-[#F59E0B]/40"
            >
              📝
            </span>
            <h1 className="text-xl font-semibold text-[#1C1917]">{t('notesApp.appTitle')}</h1>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex gap-1" role="group" aria-label="Language">
              {(['en', 'mr', 'hi'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLanguage(code)}
                  className={`min-h-[40px] rounded-lg px-2.5 text-base font-medium border transition-colors ${
                    language === code
                      ? 'bg-[#FEF3C7] border-[#D97706] text-[#92400E] font-semibold'
                      : 'bg-[#FFFDF7] border-[#E7DEC8] text-[#57534E]'
                  }`}
                >
                  {code === 'en' ? 'EN' : code === 'mr' ? 'म' : 'हि'}
                </button>
              ))}
            </div>

            {!notesMode ? (
              <PanicButton />
            ) : (
              <button
                type="button"
                onClick={() => void triggerQuickExit()}
                className="min-h-[40px] rounded-lg bg-[#1C1917] px-3 text-base font-semibold text-white"
              >
                {t('notesApp.exitBtn')}
              </button>
            )}
          </div>
        </header>

        <main className="space-y-5">
          {!isInitialized || forceSetup ? (
            <section className="rounded-2xl border border-[#E7DEC8] bg-[#FFFDF7] p-6 space-y-4">
              <div className="space-y-1">
                <h2 className="text-xl font-semibold text-[#1C1917]">
                  {t('notesApp.createPasswordsTitle')}
                </h2>
                <p className="text-base text-[#57534E]">{t('notesApp.twoPassNote')}</p>
              </div>

              <form onSubmit={handleSetupSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="setup-main-pass"
                    className="block text-base font-medium text-[#1C1917]"
                  >
                    {t('notesApp.mainPassLabel')}
                  </label>
                  <input
                    id="setup-main-pass"
                    type="password"
                    value={mainPass}
                    onChange={(e) => setMainPass(e.target.value)}
                    placeholder="••••••"
                    autoComplete="new-password"
                    className="w-full min-h-[48px] rounded-xl border border-[#D6CCBA] bg-white px-4 py-2.5 text-base text-[#1C1917]"
                  />
                  {mainStrength && (
                    <p className="text-sm text-[#57534E]">{t(mainStrength.feedbackKey)}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="setup-notes-pass"
                    className="block text-base font-medium text-[#1C1917]"
                  >
                    {t('notesApp.notesPassLabel')}
                  </label>
                  <input
                    id="setup-notes-pass"
                    type="password"
                    value={notesPass}
                    onChange={(e) => setNotesPass(e.target.value)}
                    placeholder="••••••"
                    autoComplete="new-password"
                    className="w-full min-h-[48px] rounded-xl border border-[#D6CCBA] bg-white px-4 py-2.5 text-base text-[#1C1917]"
                  />
                  {notesStrength && (
                    <p className="text-sm text-[#57534E]">{t(notesStrength.feedbackKey)}</p>
                  )}
                </div>

                {setupError && (
                  <p role="alert" className="text-base font-medium text-[#B91C1C]">
                    {setupError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full min-h-[48px] rounded-xl bg-[#D97706] hover:bg-[#B45309] px-5 py-3 text-base font-semibold text-white transition-colors disabled:opacity-60"
                >
                  {isBusy ? t('notesApp.openingBtn') : t('notesApp.savePasscodesBtn')}
                </button>
              </form>
            </section>
          ) : (
            <section className="rounded-2xl border border-[#E7DEC8] bg-[#FFFDF7] p-6 space-y-4">
              <div className="space-y-1">
                <h2 className="text-xl font-semibold text-[#1C1917]">
                  {t('notesApp.lockedTitle')}
                </h2>
                <p className="text-base text-[#57534E]">{t('notesApp.lockedSubtitle')}</p>
              </div>

              <form onSubmit={handleUnlockSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="notes-passcode-input"
                    className="block text-base font-medium text-[#1C1917]"
                  >
                    {t('notesApp.passcodeLabel')}
                  </label>
                  <input
                    id="notes-passcode-input"
                    type="password"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="••••••"
                    autoComplete="current-password"
                    className="w-full min-h-[48px] rounded-xl border border-[#D6CCBA] bg-white px-4 py-2.5 text-base text-[#1C1917]"
                  />
                  {loginError && (
                    <p role="alert" className="text-base font-medium text-[#B91C1C]">
                      {loginError}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full min-h-[48px] rounded-xl bg-[#D97706] hover:bg-[#B45309] px-5 py-3 text-base font-semibold text-white transition-colors disabled:opacity-60"
                >
                  {isBusy ? t('notesApp.openingBtn') : t('notesApp.openBtn')}
                </button>
              </form>
            </section>
          )}

          {isInitialized && (
            <section className="rounded-2xl border border-[#E7DEC8] bg-[#FFFDF7] p-5 space-y-3">
              <h3 className="text-base font-semibold text-[#1C1917]">
                {t('notesApp.quickNotesTitle')}
              </h3>

              {savedNotice && (
                <p
                  role="status"
                  className="rounded-lg bg-[#FEF3C7] px-3 py-2 text-base font-medium text-[#92400E]"
                >
                  {t('notesApp.savedBrief')}
                </p>
              )}

              {activeMode ? (
                <button
                  type="button"
                  onClick={handleStopRecording}
                  disabled={isBusy}
                  className="w-full min-h-[48px] rounded-xl bg-[#B91C1C] px-4 py-3 text-base font-semibold text-white"
                >
                  {t('notesApp.stopBtn')}
                </button>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleVoiceOrVideo('audio')}
                    disabled={isBusy}
                    className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-xl border border-[#E7DEC8] bg-[#FAF6EE] px-2 py-2 text-base font-medium text-[#1C1917] hover:bg-[#FEF3C7]"
                  >
                    <span aria-hidden="true">🎙️</span>
                    <span>{t('notesApp.voiceNoteBtn')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handlePhotoNote()}
                    disabled={isBusy}
                    className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-xl border border-[#E7DEC8] bg-[#FAF6EE] px-2 py-2 text-base font-medium text-[#1C1917] hover:bg-[#FEF3C7]"
                  >
                    <span aria-hidden="true">📷</span>
                    <span>{t('notesApp.photoNoteBtn')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleVoiceOrVideo('video')}
                    disabled={isBusy}
                    className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-xl border border-[#E7DEC8] bg-[#FAF6EE] px-2 py-2 text-base font-medium text-[#1C1917] hover:bg-[#FEF3C7]"
                  >
                    <span aria-hidden="true">🎥</span>
                    <span>{t('notesApp.videoNoteBtn')}</span>
                  </button>
                </div>
              )}
            </section>
          )}
        </main>
      </div>
    </div>
  );
};
