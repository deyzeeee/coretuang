import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { resetDbForTests } from '../src/db/schema';
import { ensureDefaultCategories } from '../src/db/categories.repo';
import { computeWalletBalances, createWallet, ensureDefaultWallets, listWallets } from '../src/db/wallets.repo';
import { addTransaction, computeMonthlySummary, listActiveTransactions } from '../src/db/transactions.repo';
import { ensureTemporalPolyfill } from '../src/services/temporal-helpers';

describe('Custom Wallets, Transfers, and Monthly Summary', () => {
  beforeEach(async () => {
    await ensureTemporalPolyfill();
    await resetDbForTests();
    indexedDB = new IDBFactory();
  });

  it('accurately computes multi-wallet balances with custom wallet, transfer, and admin fee', async () => {
    const categories = await ensureDefaultCategories();
    await ensureDefaultWallets();

    const customSaving = await createWallet({
      name: 'Tabungan Jago',
      kind: 'saving',
      icon: 'piggy-bank',
      stabiloColor: 'lavender',
      initialBalance: 500_000
    });

    // Income into Bank: +3.000.000
    await addTransaction({
      date: '2026-11-10',
      type: 'income',
      amount: 3_000_000,
      categoryId: 'salary',
      walletId: 'bank_bca',
      note: 'Gaji masuk'
    });

    // Expense from QRIS: -25.000
    await addTransaction({
      date: '2026-11-11',
      type: 'expense',
      amount: 25_000,
      categoryId: 'food_drink',
      walletId: 'qris',
      note: 'Kopi susu'
    });

    // Transfer from Bank -> Tabungan Jago: 1.000.000 + admin fee 2.500
    await addTransaction({
      date: '2026-11-12',
      type: 'transfer',
      amount: 1_000_000,
      transferFee: 2_500,
      categoryId: 'internal_transfer',
      walletId: 'bank_bca',
      toWalletId: customSaving.id,
      note: 'Sisihkan tabungan'
    });

    const wallets = await listWallets();
    const txs = await listActiveTransactions();
    const balances = computeWalletBalances(wallets, txs);

    const bankBal = balances.find((w) => w.id === 'bank_bca')?.currentBalance;
    const qrisBal = balances.find((w) => w.id === 'qris')?.currentBalance;
    const jagoBal = balances.find((w) => w.id === customSaving.id)?.currentBalance;

    expect(bankBal).toBe(3_000_000 - 1_000_000 - 2_500);
    expect(qrisBal).toBe(-25_000);
    expect(jagoBal).toBe(500_000 + 1_000_000);

    // Monthly expense must ONLY count 25.000 + 2.500 fee = 27.500 (not the 1.000.000 transfer principal!)
    const summary = computeMonthlySummary(txs, categories, '2026-11');
    expect(summary.totalIncome).toBe(3_000_000);
    expect(summary.totalExpense).toBe(27_500);
    expect(summary.totalTransferVolume).toBe(1_000_000);
  });

  it('rejects transfers to the same wallet', async () => {
    await ensureDefaultWallets();
    await expect(
      addTransaction({
        date: '2026-11-15',
        type: 'transfer',
        amount: 100_000,
        categoryId: 'internal_transfer',
        walletId: 'cash',
        toWalletId: 'cash',
        note: 'Transfer invalid'
      })
    ).rejects.toThrow(/tidak boleh sama/i);
  });
});
