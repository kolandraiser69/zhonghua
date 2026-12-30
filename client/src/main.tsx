import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './styles/tokens.css';
import './styles/fonts.css';
import './styles/base.css';
import './ui/ui.css';
import './screens/screens.css';
import './games/games.css';
import './games/boards.css';
import './games/mahjong.css';

const root = document.getElementById('root');
if (!root) throw new Error('root fehlt');
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
