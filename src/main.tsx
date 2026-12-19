import { createRoot } from 'react-dom/client';

import './styles/theme.css';
import { App } from './App';
import { ContentErrorScreen } from './ui/ContentErrorScreen';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { validateAllContent } from './utils/contentSchema';

async function boot(): Promise<void> {
  const container = document.getElementById('root');
  if (!container) throw new Error('Root element missing');
  const root = createRoot(container);

  // §13.8 — content is validated before anything renders.
  const validation = validateAllContent();
  if (!validation.ok) {
    console.error('Content validation failed', validation.errors);
    root.render(<ContentErrorScreen errors={validation.errors} />);
    return;
  }

  // Physics is initialised by the game canvas, not at boot, so the menu never
  // pays for the Rapier wasm (§15.1 cold load).

  // §17 11.3 — the installable wrapper. Production only: a service worker in dev
  // would cache modules Vite is still rewriting.
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
        console.warn('Service worker registration failed; the game still runs.', error);
      });
    });
  }

  // No StrictMode: it double-invokes effects, which would create and dispose a
  // second Rapier world and invalidate the scene mount (§13.2).
  root.render(
    <ErrorBoundary label="Bharatverse">
      <App />
    </ErrorBoundary>,
  );
}

void boot();
