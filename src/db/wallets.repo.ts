import { getDb, type StabiloColor, type TransactionRecord, type WalletKind, type WalletRecord } from './schema';
import { nowInstantIso } from '../services/temporal-helpers';

export interface CreateWalletInput {
  name: string;
  kind: WalletKind;
  icon: string;
  stabiloColor: StabiloColor;
  initialBalance: number;
}

export interface WalletWithBalance extends WalletRecord {
  currentBalance: number;
}

export function createDefaultWalletSeeds(): WalletRecord[] {
  const now = nowInstantIso();
  return [
    {
      id: 'cash',
      name: 'Dompet Tunai',
      kind: 'cash',
      icon: 'wallet',
      stabiloColor: 'yellow',
      initialBalance: 0,
      isArchived: false,
      sortOrder: 1,
      updatedAt: now,
      syncStatus: 'pending_push'
    },
    {
      id: 'qris',
      name: 'QRIS / E-Wallet',
      kind: 'ewallet',
      icon: 'qr-code',
      stabiloColor: 'mint',
      initialBalance: 0,
      isArchived: false,
      sortOrder: 2,
      updatedAt: now,
      syncStatus: 'pending_push'
    },
    {
      id: 'bank_bca',
      name: 'Rekening Bank',
      kind: 'bank',
      icon: 'landmark',
      stabiloColor: 'sky',
      initialBalance: 0,
      isArchived: false,
      sortOrder: 3,
      updatedAt: now,
      syncStatus: 'pending_push'
    }
  ];
}

export async function ensureDefaultWallets(): Promise<WalletRecord[]> {
  const db = await getDb();
  const existing = await db.getAll('wallets');
  if (existing.length > 0) {
    return existing.toSorted((a, b) => a.sortOrder - b.sortOrder);
  }
  const seeds = createDefaultWalletSeeds();
  const tx = db.transaction('wallets', 'readwrite');
  for (const w of seeds) {
    await tx.store.put(w);
  }
  await tx.done;
  return seeds;
}

export async function listWallets(includeArchived = false): Promise<WalletRecord[]> {
  const db = await getDb();
  const all = await db.getAll('wallets');
  const filtered = includeArchived ? all : all.filter((w) => !w.isArchived);
  return filtered.toSorted((a, b) => a.sortOrder - b.sortOrder);
}

export async function createWallet(input: CreateWalletInput): Promise<WalletRecord> {
  const db = await getDb();
  const existing = await db.getAll('wallets');
  const maxOrder = existing.reduce((max, w) => Math.max(max, w.sortOrder), 0);
  const record: WalletRecord = {
    id: crypto.randomUUID(),
    name: input.name.trim(),
    kind: input.kind,
    icon: input.icon,
    stabiloColor: input.stabiloColor,
    initialBalance: Math.round(input.initialBalance),
    isArchived: false,
    sortOrder: maxOrder + 1,
    updatedAt: nowInstantIso(),
    syncStatus: 'pending_push'
  };
  await db.put('wallets', record);
  return record;
}

export async function updateWallet(
  id: string,
  patch: Partial<Pick<WalletRecord, 'name' | 'kind' | 'icon' | 'stabiloColor' | 'initialBalance' | 'isArchived' | 'sortOrder'>>
): Promise<WalletRecord> {
  const db = await getDb();
  const current = await db.get('wallets', id);
  if (!current) {
    throw new Error(`Dompet dengan ID "${id}" tidak ditemukan.`);
  }
  const updated: WalletRecord = {
    ...current,
    ...patch,
    name: patch.name !== undefined ? patch.name.trim() : current.name,
    initialBalance: patch.initialBalance !== undefined ? Math.round(patch.initialBalance) : current.initialBalance,
    updatedAt: nowInstantIso(),
    syncStatus: 'pending_push'
  };
  await db.put('wallets', updated);
  return updated;
}

export function computeWalletBalances(
  wallets: WalletRecord[],
  transactions: TransactionRecord[]
): WalletWithBalance[] {
  const deltaMap = new Map<string, number>();
  for (const w of wallets) {
    deltaMap.set(w.id, w.initialBalance);
  }

  for (const tx of transactions) {
    if (tx.syncStatus === 'deleted_pending') continue;

    if (tx.type === 'income') {
      deltaMap.set(tx.walletId, (deltaMap.get(tx.walletId) ?? 0) + tx.amount);
    } else if (tx.type === 'expense') {
      deltaMap.set(tx.walletId, (deltaMap.get(tx.walletId) ?? 0) - tx.amount);
    } else if (tx.type === 'transfer') {
      const fee = tx.transferFee ?? 0;
      deltaMap.set(tx.walletId, (deltaMap.get(tx.walletId) ?? 0) - tx.amount - fee);
      if (tx.toWalletId) {
        deltaMap.set(tx.toWalletId, (deltaMap.get(tx.toWalletId) ?? 0) + tx.amount);
      }
    }
  }

  return wallets.map((w) => ({
    ...w,
    currentBalance: deltaMap.get(w.id) ?? w.initialBalance
  }));
}
