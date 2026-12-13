import { createRoot } from 'react-dom/client';
import RAPIER from '@dimforge/rapier3d-compat';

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

  try {
    await RAPIER.init();
  } catch (error) {
    root.render(
      <ContentErrorScreen errors={[`Physics engine failed to initialise: ${String(error)}`]} />,
    );
    return;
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
