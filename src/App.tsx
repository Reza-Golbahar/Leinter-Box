import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AllCardsPage } from './pages/AllCardsPage';
import { DeckFlashcardsPage } from './pages/DeckFlashcardsPage';
import { DecksPage } from './pages/DecksPage';
import { SettingsPage } from './pages/SettingsPage';
import { StudySessionPage } from './pages/StudySessionPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<DecksPage />} />
          <Route path="decks/:deckId" element={<DeckFlashcardsPage />} />
          <Route path="study" element={<StudySessionPage />} />
          <Route path="study/:deckId" element={<StudySessionPage />} />
          <Route path="cards" element={<AllCardsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;