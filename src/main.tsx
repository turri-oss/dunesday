/**
 * React 19 entry point mounting App into #root.
 * Functional specs: ui:controls-and-game-canvas
 */

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
