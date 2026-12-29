import '@fontsource-variable/inter';
import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import App from '@/app/App';
import '@/styles/index.css';

const PRERENDERED_PATHS = new Set(['/', '/pricing', '/privacy', '/terms']);

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element #root not found');
}

const normalizedPath = window.location.pathname.replace(/\/+$/, '') || '/';
const hasPrerenderedMarkup =
  rootElement.innerHTML.trim().length > 0 &&
  !rootElement.innerHTML.includes('<!--app-html-->');

if (hasPrerenderedMarkup && PRERENDERED_PATHS.has(normalizedPath)) {
  hydrateRoot(
    rootElement,
    <StrictMode>
      <App />
    </StrictMode>,
  );
} else {
  createRoot(rootElement).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
