import React, { useState, useEffect, useCallback } from 'react';
import { HashRouter, Routes, Route, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useVault } from '../features/vault/VaultContext';
import { useI18n } from '../lib/i18n';
import { getSettings, getCases } from '../lib/storage';
import type { CaseRecord, PlaintextSettings } from '../types';
import { Layout } from './Layout';
import { LanguagePickerView } from '../features/onboarding/LanguagePickerView';
import { UnlockView } from '../features/vault/UnlockView';
import { DailyNotesView } from '../features/decoy/DailyNotesView';
import { SampleDataView } from '../features/more/SampleDataView';
import { HomeView } from '../features/home/HomeView';
import { NewCaseWizard } from '../features/cases/NewCaseWizard';
import { CaseDetailView } from '../features/cases/CaseDetailView';
import { ActionWizard } from '../features/wizard/ActionWizard';
import { CaseManager } from '../features/cases/CaseManager';
import { ReportsView } from '../features/reports/ReportsView';
import { EvidenceLedgerView } from '../features/evidence/EvidenceLedgerView';
import { PrintableSummary } from '../features/documents/PrintableSummary';
import { HelplinesView } from '../features/resources/HelplinesView';
import { SettingsView } from '../features/settings/SettingsView';
import { GuidedPathView } from '../features/guided/GuidedPathView';
import { MoreView } from '../features/more/MoreView';
import { QuickCaptureScreen } from '../features/capture/QuickCaptureScreen';
import { QuickCaptureInboxView } from '../features/capture/QuickCaptureInboxView';
import { NotesLockView } from '../features/notes/NotesLockView';
import { NotesAppView } from '../features/notes/NotesAppView';

// Case Detail Wrapper component that retrieves case by URL parameter
const CaseDetailRouteWrapper: React.FC<{ activeCase: CaseRecord | null; onSelectCase: (c: CaseRecord) => void }> = ({
  activeCase,
  onSelectCase,
}) => {
  const { id } = useParams<{ id: string }>();
  const { activeKey } = useVault();
  const navigate = useNavigate();
  const [loadedCase, setLoadedCase] = useState<CaseRecord | null>(activeCase);

  useEffect(() => {
    if (activeCase && activeCase.id === id) {
      setLoadedCase(activeCase);
      return;
    }
    if (!activeKey || !id) return;
    getCases(activeKey).then((cases) => {
      const found = cases.find((c) => c.id === id);
      if (found) {
        setLoadedCase(found);
        onSelectCase(found);
      } else {
        navigate('/cases');
      }
    });
  }, [id, activeKey, activeCase, onSelectCase, navigate]);

  if (!loadedCase) {
    return <div className="p-8 text-center text-xs text-muted-foreground">Loading case details...</div>;
  }

  return <CaseDetailView caseRecord={loadedCase} onBack={() => navigate('/cases')} />;
};

const AppContent: React.FC = () => {
  const {
    isInitialized,
    isUnlocked,
    isNotesUnlocked,
    notesMode,
    setNotesMode,
    activeKey,
    activeSlotIndex,
    isLoading,
    isCorruptVault,
    startFresh,
  } = useVault();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (location.pathname === '/notes' && !notesMode) {
      setNotesMode(true);
    }
  }, [location.pathname, notesMode, setNotesMode]);

  useEffect(() => {
    if (isUnlocked && location.pathname === '/notes') {
      navigate('/', { replace: true });
    }
  }, [isUnlocked, location.pathname, navigate]);

  // Redirect any direct inner-route visit while locked back to the lock screen
  useEffect(() => {
    if (isInitialized && !isUnlocked && !isNotesUnlocked) {
      const allowedPath = notesMode ? '/notes' : '/';
      if (location.pathname !== allowedPath) {
        navigate(allowedPath, { replace: true });
      }
    }
  }, [isInitialized, isUnlocked, isNotesUnlocked, notesMode, location.pathname, navigate]);

  const [hasChosenLanguage, setHasChosenLanguage] = useState<boolean>(() => {
    try {
      return localStorage.getItem('pratikar_lang_chosen') === '1';
    } catch {
      return false;
    }
  });

  // Reset language picker & activeCase when vault is wiped
  useEffect(() => {
    if (!isInitialized) {
      setActiveCase(null);
      try {
        if (localStorage.getItem('pratikar_lang_chosen') !== '1') {
          setHasChosenLanguage(false);
        }
      } catch {
        setHasChosenLanguage(false);
      }
    }
  }, [isInitialized]);

  const [activeCase, setActiveCase] = useState<CaseRecord | null>(null);
  const [settings, setSettings] = useState<PlaintextSettings>({
    language: 'en',
    textSize: 'normal',
    highContrast: false,
    reducedMotion: false,
    camouflageMode: false,
    autoLockMinutes: 5,
    quickExitUrl: 'https://www.google.com',
    devanagariNumerals: false,
  });

  const loadInitialSettings = useCallback(async () => {
    const s = await getSettings();
    setSettings(s);
    if (s.highContrast) {
      document.documentElement.setAttribute('data-contrast', 'high');
    }
    if (s.textSize !== 'normal') {
      document.documentElement.setAttribute('data-text-size', s.textSize);
    }
    if (s.reducedMotion) {
      document.documentElement.setAttribute('data-reduced-motion', 'true');
    }
    if (s.camouflageMode) {
      document.title = 'Notes';
    }
  }, []);

  const loadCases = useCallback(async () => {
    if (!activeKey) return;
    try {
      const allCases = await getCases(activeKey);
      if (allCases.length > 0 && (!activeCase || !allCases.some((c) => c.id === activeCase.id))) {
        setActiveCase(allCases[0] ?? null);
      }
    } catch (err) {
      console.error('Failed to load active case:', err);
    }
  }, [activeKey, activeCase]);

  useEffect(() => {
    loadInitialSettings();
  }, [loadInitialSettings]);

  useEffect(() => {
    if (isUnlocked && activeSlotIndex === 0) {
      loadCases();
    }
  }, [isUnlocked, activeSlotIndex, loadCases]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <div className="text-center space-y-2">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-xs text-muted-foreground">{t('common.loading')}</p>
        </div>
      </div>
    );
  }

  if (isCorruptVault || (!isInitialized && isUnlocked)) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 text-center space-y-4">
        <h1 className="text-xl font-bold text-foreground">{t('vault.corruptTitle')}</h1>
        <p className="text-sm text-muted-foreground">{t('vault.corruptBody')}</p>
        <button
          type="button"
          onClick={async () => {
            await startFresh();
            setHasChosenLanguage(false);
            navigate('/');
          }}
          className="min-h-[48px] rounded-lg bg-primary px-6 py-3 text-sm font-bold text-primary-foreground"
        >
          {t('vault.startFreshBtn')}
        </button>
      </div>
    );
  }

  if (notesMode && !isUnlocked) {
    if (isNotesUnlocked) {
      return <NotesAppView />;
    }
    return <NotesLockView />;
  }

  if (!isInitialized && !hasChosenLanguage) {
    return <LanguagePickerView onSelected={() => setHasChosenLanguage(true)} />;
  }

  if (isInitialized && !isUnlocked) {
    return <UnlockView />;
  }

  if (activeSlotIndex === 1) {
    return <DailyNotesView />;
  }

  return (
    <Layout isCamouflage={settings.camouflageMode}>
      <Routes>
        <Route
          path="/"
          element={
            <HomeView
              onSelectCase={(c) => {
                setActiveCase(c);
                navigate(`/case/${c.id}`);
              }}
              onNavigateNewCase={() => navigate('/cases/new')}
              onNavigateHelplines={() => navigate('/helplines')}
              onNavigateEvidenceHasher={() => navigate('/evidence')}
              onNavigateGuided={() => navigate('/guided')}
              onNavigateCapture={() => navigate('/capture')}
              onNavigateCases={() => navigate('/cases')}
              onNavigateInbox={() => navigate('/inbox')}
            />
          }
        />
        <Route
          path="/guided"
          element={
            <GuidedPathView
              onStartTakedown={() => navigate('/wizard')}
              onOpenCapture={() => navigate('/capture')}
            />
          }
        />
        <Route path="/capture" element={<QuickCaptureScreen />} />
        <Route path="/inbox" element={<QuickCaptureInboxView activeCase={activeCase} />} />
        <Route path="/more" element={<MoreView />} />
        <Route path="/sample" element={<SampleDataView />} />
        <Route
          path="/cases"
          element={
            <CaseManager
              activeCaseId={activeCase?.id || null}
              onSelectCase={(c) => {
                setActiveCase(c);
                navigate(`/case/${c.id}`);
              }}
            />
          }
        />
        <Route
          path="/cases/new"
          element={
            <NewCaseWizard
              onCaseCreated={(created) => {
                setActiveCase(created);
                navigate(`/case/${created.id}`);
              }}
              onCancel={() => navigate('/cases')}
            />
          }
        />
        <Route
          path="/case/:id"
          element={
            <CaseDetailRouteWrapper
              activeCase={activeCase}
              onSelectCase={(c) => setActiveCase(c)}
            />
          }
        />
        <Route
          path="/wizard"
          element={
            <ActionWizard
              activeCase={activeCase}
              onNavigateToEvidence={() => navigate('/evidence')}
              onNavigateToReports={() => navigate('/reports')}
              onNavigateToSummary={() => navigate('/documents')}
            />
          }
        />
        <Route path="/reports" element={<ReportsView activeCase={activeCase} />} />
        <Route path="/evidence" element={<EvidenceLedgerView activeCase={activeCase} />} />
        <Route path="/documents" element={<PrintableSummary activeCase={activeCase} />} />
        <Route path="/helplines" element={<HelplinesView />} />
        <Route
          path="/settings"
          element={
            <SettingsView
              onSettingsChanged={(updated) => {
                setSettings(updated);
              }}
              onNavigateHome={() => navigate('/')}
            />
          }
        />
        <Route
          path="*"
          element={
            <HomeView
              onSelectCase={(c) => {
                setActiveCase(c);
                navigate(`/case/${c.id}`);
              }}
              onNavigateNewCase={() => navigate('/cases/new')}
              onNavigateHelplines={() => navigate('/helplines')}
              onNavigateEvidenceHasher={() => navigate('/evidence')}
              onNavigateGuided={() => navigate('/guided')}
              onNavigateCapture={() => navigate('/capture')}
              onNavigateCases={() => navigate('/cases')}
              onNavigateInbox={() => navigate('/inbox')}
            />
          }
        />
        <Route
          path="/guided"
          element={
            <GuidedPathView
              onStartTakedown={() => navigate('/wizard')}
              onOpenCapture={() => navigate('/capture')}
            />
          }
        />
        <Route path="/capture" element={<QuickCaptureScreen />} />
        <Route path="/inbox" element={<QuickCaptureInboxView activeCase={activeCase} />} />
        <Route path="/more" element={<MoreView />} />
        <Route path="/sample" element={<SampleDataView />} />
      </Routes>
    </Layout>
  );
};

export const App: React.FC = () => {
  return (
    <HashRouter>
      <AppContent />
    </HashRouter>
  );
};
