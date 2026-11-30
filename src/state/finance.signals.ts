import { computed, signal } from '@preact/signals';
import type { CategoryRecord, MonthlyInsightRecord, SyncMetaRecord, TransactionRecord, WalletRecord } from '../db/schema';
import { ensureDefaultCategories, listCategories } from '../db/categories.repo';
import { computeWalletBalances, ensureDefaultWallets, listWallets, type WalletWithBalance } from '../db/wallets.repo';
import { computeMonthlySummary, listActiveTransactions, type MonthlySummary } from '../db/transactions.repo';
import { getMonthlyInsight } from '../db/insights.repo';
import { getSyncConfig } from '../services/sync/sheets-sync';
import { currentYearMonth, shiftYearMonth } from '../services/temporal-helpers';

export type ActiveTab = 'home' | 'ledger' | 'insights' | 'settings';

export const activeTabSignal = signal<ActiveTab>('home');
export const selectedYearMonthSignal = signal<string>('');
export const categoriesSignal = signal<CategoryRecord[]>([]);
export const walletsSignal = signal<WalletRecord[]>([]);
export const transactionsSignal = signal<TransactionRecord[]>([]);
export const currentInsightSignal = signal<MonthlyInsightRecord | null>(null);
export const syncConfigSignal = signal<SyncMetaRecord>({ key: 'google_sheets_config' });
export const isOnlineSignal = signal<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
export const toastMessageSignal = signal<{ text: string; tone: 'info' | 'good' | 'warn' } | null>(null);

let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function showToast(text: string, tone: 'info' | 'good' | 'warn' = 'info'): void {
  clearTimeout(toastTimer);
  toastMessageSignal.value = { text, tone };
  toastTimer = setTimeout(() => {
    toastMessageSignal.value = null;
  }, 3400);
}

export const walletsWithBalanceComputed = computed<WalletWithBalance[]>(() =>
  computeWalletBalances(walletsSignal.value, transactionsSignal.value)
);

export const totalNetWorthComputed = computed<number>(() =>
  walletsWithBalanceComputed.value.reduce((sum, w) => sum + w.currentBalance, 0)
);

export const monthlySummaryComputed = computed<MonthlySummary>(() =>
  computeMonthlySummary(
    transactionsSignal.value,
    categoriesSignal.value,
    selectedYearMonthSignal.value || currentYearMonth()
  )
);

export const pendingSyncCountComputed = computed<number>(() =>
  transactionsSignal.value.filter((t) => t.syncStatus === 'pending_push').length
);

export async function initializeFinanceData(): Promise<void> {
  if (!selectedYearMonthSignal.value) {
    selectedYearMonthSignal.value = currentYearMonth();
  }

  const [cats, wals, txs, syncCfg] = await Promise.all([
    ensureDefaultCategories(),
    ensureDefaultWallets(),
    listActiveTransactions(),
    getSyncConfig()
  ]);

  categoriesSignal.value = cats;
  walletsSignal.value = wals;
  transactionsSignal.value = txs;
  syncConfigSignal.value = syncCfg;

  const cachedInsight = await getMonthlyInsight(selectedYearMonthSignal.value);
  currentInsightSignal.value = cachedInsight ?? null;

  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => {
      isOnlineSignal.value = true;
    });
    window.addEventListener('offline', () => {
      isOnlineSignal.value = false;
    });
  }
}

export async function reloadFinanceState(): Promise<void> {
  const [cats, wals, txs, syncCfg] = await Promise.all([
    listCategories(),
    listWallets(false),
    listActiveTransactions(),
    getSyncConfig()
  ]);
  categoriesSignal.value = cats;
  walletsSignal.value = wals;
  transactionsSignal.value = txs;
  syncConfigSignal.value = syncCfg;

  const cachedInsight = await getMonthlyInsight(selectedYearMonthSignal.value);
  currentInsightSignal.value = cachedInsight ?? null;
}

export async function changeSelectedMonth(delta: number): Promise<void> {
  const next = shiftYearMonth(selectedYearMonthSignal.value, delta);
  selectedYearMonthSignal.value = next;
  const cachedInsight = await getMonthlyInsight(next);
  currentInsightSignal.value = cachedInsight ?? null;
}
