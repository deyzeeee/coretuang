import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_CATEGORIES } from '../src/db/categories.repo';
import { createDefaultWalletSeeds } from '../src/db/wallets.repo';
import { parseIndonesianAmount, parseNaturalTransactionOffline } from '../src/services/ai/nlp-parser';
import { parseSheetRowToTransaction, serializeTransactionToSheetRow } from '../src/services/sync/sheets-sync';
import { ensureTemporalPolyfill } from '../src/services/temporal-helpers';

describe('Indonesian NLP Parser & Google Sheets Row Mapper', () => {
  beforeAll(async () => {
    await ensureTemporalPolyfill();
  });

  it('parses shorthand Rupiah amounts accurately', () => {
    expect(parseIndonesianAmount('25rb')).toBe(25_000);
    expect(parseIndonesianAmount('1,5jt')).toBe(1_500_000);
    expect(parseIndonesianAmount('Rp 1.250.000')).toBe(1_250_000);
    expect(parseIndonesianAmount('cepek')).toBe(100_000);
  });

  it('parses expense and wallet transfer sentences with admin fee', () => {
    const wallets = createDefaultWalletSeeds();

    const coffee = parseNaturalTransactionOffline(
      'beli kopi susu 25rb pakai QRIS',
      DEFAULT_CATEGORIES,
      wallets,
      '2026-11-30'
    );
    expect(coffee?.type).toBe('expense');
    expect(coffee?.amount).toBe(25_000);
    expect(coffee?.categoryId).toBe('food_drink');
    expect(coffee?.walletId).toBe('qris');

    const transfer = parseNaturalTransactionOffline(
      'topup QRIS 200rb dari rekening bank biaya admin 1rb',
      DEFAULT_CATEGORIES,
      wallets,
      '2026-11-30'
    );
    expect(transfer?.type).toBe('transfer');
    expect(transfer?.amount).toBe(200_000);
    expect(transfer?.transferFee).toBe(1_000);
    expect(transfer?.walletId).toBe('bank_bca');
    expect(transfer?.toWalletId).toBe('qris');
  });

  it('round-trips TransactionRecord <-> Google Sheets A:M columns', () => {
    const wallets = createDefaultWalletSeeds();
    const catMap = new Map(DEFAULT_CATEGORIES.map((c) => [c.id, c]));
    const walMap = new Map(wallets.map((w) => [w.id, w]));

    const sampleTx = {
      id: 'tx-transfer-001',
      date: '2026-11-30',
      yearMonth: '2026-11',
      type: 'transfer' as const,
      amount: 350_000,
      transferFee: 2_500,
      categoryId: 'internal_transfer',
      walletId: 'bank_bca',
      toWalletId: 'qris',
      note: 'Top up saldo bulanan',
      source: 'ai_text' as const,
      createdAt: '2026-11-30T01:00:00Z',
      updatedAt: '2026-11-30T01:00:00Z',
      syncStatus: 'pending_push' as const
    };

    const row = serializeTransactionToSheetRow(sampleTx, catMap, walMap).map(String);
    expect(row).toHaveLength(13);
    expect(row[2]).toBe('Transfer');
    expect(row[6]).toBe('350000');
    expect(row[7]).toBe('2500');

    const parsedBack = parseSheetRowToTransaction(row, DEFAULT_CATEGORIES, wallets, 5);
    expect(parsedBack?.isDeleted).toBe(false);
    expect(parsedBack?.record.type).toBe('transfer');
    expect(parsedBack?.record.amount).toBe(350_000);
    expect(parsedBack?.record.transferFee).toBe(2_500);
    expect(parsedBack?.record.walletId).toBe('bank_bca');
    expect(parsedBack?.record.toWalletId).toBe('qris');
    expect(parsedBack?.record.sheetRowNumber).toBe(5);
  });
});
