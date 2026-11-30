import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { ensureTemporalPolyfill } from './services/temporal-helpers';
import { initAccessibleFormValidation } from './services/form-validation';
import { initializeFinanceData } from './state/finance.signals';
import { initializeSecurityState } from './state/security.signals';
import { activeThemeSignal, applySketchTheme } from './styles/themes';
import { App } from './app';

import './styles/tokens.css';
import './styles/sketchy.css';
import './styles/animations.css';

async function bootstrap() {
  applySketchTheme(activeThemeSignal.value);
  // Conditionally load Temporal & Popover polyfills only when missing natively
  await ensureTemporalPolyfill();
  if (typeof HTMLElement !== 'undefined' && !Object.hasOwn(HTMLElement.prototype, 'popover')) {
    await import('@oddbird/popover-polyfill');
  }

  initAccessibleFormValidation(document);
  await Promise.all([initializeSecurityState(), initializeFinanceData()]);

  registerSW({ immediate: true });

  const container = document.getElementById('app');
  if (container) {
    render(<App />, container);
  }
}

void bootstrap();
