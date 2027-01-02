import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { loadTranslator, pickLanguage } from './i18n/index.ts';
import { savedLanguage } from './storage.ts';
import { applyLook, applyMotion } from './theme.ts';
import { loadingThree } from './three/three.ts';
import './styles/tokens.css';
import './styles/fonts.css';
import './styles/base.css';
import './ui/press.css';
import './ui/ui.css';
import './screens/screens.css';
import './games/games.css';
import './games/boards.css';
import './games/mahjong.css';
import './games/more.css';
import './games/tables.css';
import './games/chips.css';
import './games/party.css';
import './games/points.css';
import './games/riddles.css';
import './games/feedback.css';
import './ui/looks.css';
import './three/three.css';
import './weeb/weeb.css';
import './folk/folk.css';
import './games/wide.css';

applyMotion();
const root = document.getElementById('root');
if (!root) throw new Error('root fehlt');
// Nach einem Update gibt es alte Spieldateien nicht mehr. Neu laden holt die neue Fassung.
window.addEventListener('vite:preloadError', () => {
  if (loadingThree()) return; // Der 3D-Tisch ist nur eine Zugabe, 2D läuft weiter.
  const last = Number(sessionStorage.getItem('zh:reload'));
  if (Date.now() - last < 60_000) return; // Hilft Neuladen nicht, sonst endlos.
  sessionStorage.setItem('zh:reload', String(Date.now()));
  location.reload();
});

const first = await loadTranslator(pickLanguage(savedLanguage(), navigator.languages));
applyLook(first.language);
createRoot(root).render(
  <StrictMode>
    <App first={first} />
  </StrictMode>,
);
