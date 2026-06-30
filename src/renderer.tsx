/**
 * This file is loaded by Vite and runs in the Electron "renderer" context.
 * It mounts the shared POS application (wrapped in the shared Providers).
 */

import './index.css';
import { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import { Providers } from '@qumra/shared/components/providers';
import App from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Providers>
      <App />
    </Providers>
  </StrictMode>,
);
