import { getDb, type CategoryRecord, type TransactionRecord, type TransactionType } from './schema';
import { nowInstantIso, toYearMonth } from '../services/temporal-helpers';

export interface CreateTransactionInput {
  date: string;
  type: TransactionType;
  amount: number;
  transferFee?: number;
  categoryId: string;
  walletId: string;
  toWalletId?: string;
  note: string;
  merchant?: string;
  source?: TransactionRecord['source'];
  receiptThumb?: Blob;
}

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  icon: string;
  stabiloColor: CategoryRecord['stabiloColor'];
  amount: number;
  percentage: number;
  monthlyBudget?: number;
}

export interface MonthlySummary {
  yearMonth: string;
  totalIncome: number;
  totalExpense: number;
  totalTransferVolume: number;
  netCashflow: number;
  byCategory: CategoryBreakdownItem[];
}

export async function listActiveTransactions(): Promise<TransactionRecord[]> {
  const db = await getDb();
  const all = await db.getAll('transactions');
  return all
    .filter((tx) => tx.syncStatus !== 'deleted_pending')
    .toSorted((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.createdAt.localeCompare(a.createdAt);
    });
}

export async function listAllTransactionsRaw(): Promise<TransactionRecord[]> {
  const db = await getDb();
  return db.getAll('transactions');
}

export async function addTransaction(input: CreateTransactionInput): Promise<TransactionRecord> {
  const cleanAmount = Math.round(Math.abs(input.amount));
  if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
    throw new Error('Nominal transaksi harus lebih dari Rp 0.');
  }

  if (input.type === 'transfer') {
    if (!input.toWalletId) {
      throw new Error('Dompet tujuan wajib dipilih untuk transaksi transfer.');
    }
    if (input.toWalletId === input.walletId) {
      throw new Error('Dompet asal dan dompet tujuan tidak boleh sama.');
    }
  }

  const now = nowInstantIso();
  const cleanFee =
    input.type === 'transfer' && input.transferFee && input.transferFee > 0
      ? Math.round(input.transferFee)
      : undefined;

  const record: TransactionRecord = {
    id: crypto.randomUUID(),
    date: input.date,
    yearMonth: toYearMonth(input.date),
    type: input.type,
    amount: cleanAmount,
    transferFee: cleanFee,
    categoryId: input.type === 'transfer' ? 'internal_transfer' : input.categoryId,
    walletId: input.walletId,
    toWalletId: input.type === 'transfer' ? input.toWalletId : undefined,
    note: input.note.trim() || (input.type === 'transfer' ? 'Pindah saldo dompet' : 'Catatan transaksi'),
    merchant: input.merchant?.trim() || undefined,
    source: input.source ?? 'manual',
    receiptThumb: input.receiptThumb,
    createdAt: now,
    updatedAt: now,
    syncStatus: 'pending_push'
  };

  const db = await getDb();
  await db.put('transactions', record);
  return record;
}

export async function updateTransaction(
  id: string,
  patch: Partial<CreateTransactionInput>
): Promise<TransactionRecord> {
  const db = await getDb();
  const existing = await db.get('transactions', id);
  if (!existing) {
    throw new Error('Transaksi tidak ditemukan.');
  }

  const nextType = patch.type ?? existing.type;
  const nextWalletId = patch.walletId ?? existing.walletId;
  const nextToWalletId = nextType === 'transfer' ? (patch.toWalletId ?? existing.toWalletId) : undefined;

  if (nextType === 'transfer') {
    if (!nextToWalletId || nextToWalletId === nextWalletId) {
      throw new Error('Pilih dompet tujuan yang berbeda dari dompet asal.');
    }
  }

  const nextDate = patch.date ?? existing.date;
  const updated: TransactionRecord = {
    ...existing,
    ...patch,
    type: nextType,
    date: nextDate,
    yearMonth: toYearMonth(nextDate),
    amount: patch.amount !== undefined ? Math.round(Math.abs(patch.amount)) : existing.amount,
    transferFee:
      nextType === 'transfer'
        ? patch.transferFee !== undefined
          ? Math.max(0, Math.round(patch.transferFee)) || undefined
          : existing.transferFee
        : undefined,
    walletId: nextWalletId,
    toWalletId: nextToWalletId,
    categoryId: nextType === 'transfer' ? 'internal_transfer' : (patch.categoryId ?? existing.categoryId),
    updatedAt: nowInstantIso(),
    syncStatus: 'pending_push'
  };

  await db.put('transactions', updated);
  return updated;
}

export async function softDeleteTransaction(id: string): Promise<void> {
  const db = await getDb();
  const existing = await db.get('transactions', id);
  if (!existing) return;

  if (!existing.sheetRowNumber && existing.syncStatus !== 'synced') {
    await db.delete('transactions', id);
    return;
  }

  await db.put('transactions', {
    ...existing,
    updatedAt: nowInstantIso(),
    syncStatus: 'deleted_pending'
  });
}

export function computeMonthlySummary(
  transactions: TransactionRecord[],
  categories: CategoryRecord[],
  yearMonth: string
): MonthlySummary {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const bucketTotals = new Map<string, number>();

  let totalIncome = 0;
  let totalExpense = 0;
  let totalTransferVolume = 0;

  for (const tx of transactions) {
    if (tx.syncStatus === 'deleted_pending' || tx.yearMonth !== yearMonth) continue;

    if (tx.type === 'income') {
      totalIncome += tx.amount;
    } else if (tx.type === 'expense') {
      totalExpense += tx.amount;
      bucketTotals.set(tx.categoryId, (bucketTotals.get(tx.categoryId) ?? 0) + tx.amount);
    } else if (tx.type === 'transfer') {
      totalTransferVolume += tx.amount;
      if (tx.transferFee && tx.transferFee > 0) {
        totalExpense += tx.transferFee;
        bucketTotals.set('admin_fee', (bucketTotals.get('admin_fee') ?? 0) + tx.transferFee);
      }
    }
  }

  const byCategory: CategoryBreakdownItem[] = [...bucketTotals.entries()]
    .map(([categoryId, amount]) => {
      const cat = catMap.get(categoryId);
      return {
        categoryId,
        name: cat?.name ?? categoryId,
        icon: cat?.icon ?? 'sticky-note',
        stabiloColor: cat?.stabiloColor ?? 'yellow',
        amount,
        percentage: totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0,
        monthlyBudget: cat?.monthlyBudget
      };
    })
    .toSorted((a, b) => b.amount - a.amount);

  return {
    yearMonth,
    totalIncome,
    totalExpense,
    totalTransferVolume,
    netCashflow: totalIncome - totalExpense,
    byCategory
  };
}
