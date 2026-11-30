import { getDb, type CategoryRecord, type TransactionRecord, type WalletRecord } from '../../db/schema';
import { todayPlainDate } from '../temporal-helpers';

export interface FullBackupPayload {
  app: 'CoretUang';
  version: 1;
  exportedAt: string;
  wallets: WalletRecord[];
  categories: CategoryRecord[];
  transactions: Array<Omit<TransactionRecord, 'receiptThumb'>>;
}

function escapeCsvCell(value: string | number | undefined): string {
  if (value === undefined || value === null) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateTransactionsCsv(
  transactions: TransactionRecord[],
  categories: CategoryRecord[],
  wallets: WalletRecord[]
): string {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const walletMap = new Map(wallets.map((w) => [w.id, w.name]));

  const headers = [
    'ID',
    'Tanggal',
    'Tipe',
    'Kategori',
    'Dompet_Asal',
    'Dompet_Tujuan',
    'Nominal_Rp',
    'Biaya_Admin_Rp',
    'Catatan',
    'Toko_Merchant',
    'Sumber_Input',
    'Updated_At'
  ];

  const rows = transactions
    .filter((tx) => tx.syncStatus !== 'deleted_pending')
    .map((tx) => [
      tx.id,
      tx.date,
      tx.type === 'expense' ? 'Pengeluaran' : tx.type === 'income' ? 'Pemasukan' : 'Transfer',
      catMap.get(tx.categoryId) ?? tx.categoryId,
      walletMap.get(tx.walletId) ?? tx.walletId,
      tx.toWalletId ? (walletMap.get(tx.toWalletId) ?? tx.toWalletId) : '',
      tx.amount,
      tx.transferFee ?? 0,
      tx.note,
      tx.merchant ?? '',
      tx.source,
      tx.updatedAt
    ]);

  const lines = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(','));
  return '\uFEFF' + lines.join('\r\n');
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export async function exportJsonBackupFile(): Promise<void> {
  const db = await getDb();
  const [wallets, categories, rawTx] = await Promise.all([
    db.getAll('wallets'),
    db.getAll('categories'),
    db.getAll('transactions')
  ]);

  const cleanTx = rawTx
    .filter((tx) => tx.syncStatus !== 'deleted_pending')
    .map(({ receiptThumb: _thumb, ...rest }) => rest);

  const payload: FullBackupPayload = {
    app: 'CoretUang',
    version: 1,
    exportedAt: new Date().toISOString(),
    wallets,
    categories,
    transactions: cleanTx
  };

  triggerFileDownload(
    JSON.stringify(payload, null, 2),
    `coretuang-backup-${todayPlainDate()}.json`,
    'application/json;charset=utf-8'
  );
}

export async function importJsonBackupText(jsonText: string): Promise<{ importedTx: number; importedWallets: number }> {
  const parsed = JSON.parse(jsonText) as Partial<FullBackupPayload>;
  if (parsed.app !== 'CoretUang' || !Array.isArray(parsed.transactions)) {
    throw new Error('Format file cadangan JSON CoretUang tidak valid.');
  }

  const db = await getDb();
  let importedWallets = 0;
  let importedTx = 0;

  if (Array.isArray(parsed.categories)) {
    const txCat = db.transaction('categories', 'readwrite');
    for (const c of parsed.categories) {
      if (c?.id && c?.name) await txCat.store.put(c);
    }
    await txCat.done;
  }

  if (Array.isArray(parsed.wallets)) {
    const txWal = db.transaction('wallets', 'readwrite');
    for (const w of parsed.wallets) {
      if (w?.id && w?.name) {
        await txWal.store.put(w);
        importedWallets++;
      }
    }
    await txWal.done;
  }

  const txStore = db.transaction('transactions', 'readwrite');
  for (const item of parsed.transactions) {
    if (item?.id && item?.date && item?.amount > 0) {
      await txStore.store.put({
        ...item,
        syncStatus: 'pending_push'
      });
      importedTx++;
    }
  }
  await txStore.done;

  return { importedTx, importedWallets };
}
