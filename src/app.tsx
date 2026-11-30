import { useEffect, useState } from 'preact/hooks';
import type { TransactionType } from './db/schema';
import {
  activeTabSignal,
  toastMessageSignal
} from './state/finance.signals';
import { isAppLockedSignal } from './state/security.signals';
import { AppLockOverlay } from './components/security/AppLockOverlay';
import { TopPaperHeader } from './components/layout/TopPaperHeader';
import { IconDock } from './components/layout/IconDock';
import { QuickEntryDialog, type QuickEntryMode } from './components/transactions/QuickEntryDialog';
import { HomePage } from './pages/HomePage';
import { LedgerPage } from './pages/LedgerPage';
import { InsightsPage } from './pages/InsightsPage';
import { SettingsPage } from './pages/SettingsPage';

export function App() {
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickMode, setQuickMode] = useState<QuickEntryMode>('manual');
  const [quickTxType, setQuickTxType] = useState<TransactionType>('expense');

  const isLocked = isAppLockedSignal.value;
  const activeTab = activeTabSignal.value;
  const toast = toastMessageSignal.value;

  // Handle PWA Manifest Shortcut Query Params (?action=quick-add | transfer | scan-receipt)
  useEffect(() => {
    const params = new URL(window.location.href).searchParams;
    const action = params.get('action');
    if (!action) return;

    if (action === 'quick-add') {
      setQuickMode('manual');
      setQuickTxType('expense');
      setQuickOpen(true);
    } else if (action === 'transfer') {
      setQuickMode('manual');
      setQuickTxType('transfer');
      setQuickOpen(true);
    } else if (action === 'scan-receipt') {
      setQuickMode('ai_receipt');
      setQuickTxType('expense');
      setQuickOpen(true);
    }

    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete('action');
    window.history.replaceState({}, '', cleanUrl.toString());
  }, []);

  if (isLocked) {
    return <AppLockOverlay />;
  }

  return (
    <>
      {toast && (
        <div
          role="status"
          aria-live="polite"
          class={`sketch-toast ${
            toast.tone === 'good'
              ? 'stabilo-bg-mint'
              : toast.tone === 'warn'
                ? 'stabilo-bg-coral'
                : 'stabilo-bg-yellow'
          }`}
        >
          {toast.text}
        </div>
      )}

      <div class="app-shell">
        <TopPaperHeader />

        <main>
          {activeTab === 'home' && (
            <HomePage
              onOpenEntry={(mode, txType = 'expense') => {
                setQuickMode(mode);
                setQuickTxType(txType);
                setQuickOpen(true);
              }}
            />
          )}
          {activeTab === 'ledger' && <LedgerPage />}
          {activeTab === 'insights' && <InsightsPage />}
          {activeTab === 'settings' && <SettingsPage />}
        </main>
      </div>

      <IconDock
        onOpenQuickEntry={() => {
          setQuickMode('manual');
          setQuickTxType('expense');
          setQuickOpen(true);
        }}
      />

      <QuickEntryDialog
        open={quickOpen}
        initialMode={quickMode}
        initialTxType={quickTxType}
        onClose={() => setQuickOpen(false)}
      />
    </>
  );
}
