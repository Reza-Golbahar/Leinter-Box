import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { StatusBanner } from './components/StatusBanner';
import { useAppState } from './hooks/AppStateContext';
import { AppStateProvider } from './hooks/AppStateProvider';
import { AllCardsPage } from './pages/AllCardsPage';
import { DeckFlashcardsPage } from './pages/DeckFlashcardsPage';
import { DecksPage } from './pages/DecksPage';
import { SettingsPage } from './pages/SettingsPage';
import { StudySessionPage } from './pages/StudySessionPage';
import { WrittenQuizPage } from './pages/WrittenQuizPage';


function StorageNoticeBar() {
  const { storageNotice, dismissStorageNotice } = useAppState();
  if (!storageNotice) return null;

  return (
    <div style={{ maxWidth: 'var(--container-max)', margin: 'var(--space-3) auto 0', padding: '0 var(--space-4)' }}>
      <StatusBanner
        variant="warning"
        message={storageNotice}
        onDismiss={dismissStorageNotice}
      />
    </div>
  );
}

export function App() {
  return (
    <AppStateProvider>
      <BrowserRouter>
        <StorageNoticeBar />
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<DecksPage />} />
            <Route path="decks/:deckId" element={<DeckFlashcardsPage />} />
            <Route path="study" element={<StudySessionPage />} />
            <Route path="study/:deckId" element={<StudySessionPage />} />
            <Route path="cards" element={<AllCardsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
            <Route path="quiz/:deckId" element={<WrittenQuizPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppStateProvider>
  );
}

export default App;
