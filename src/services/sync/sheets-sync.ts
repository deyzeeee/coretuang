import { getDb, type CategoryRecord, type SyncMetaRecord, type TransactionRecord, type WalletRecord } from '../../db/schema';
import { nowInstantIso, toYearMonth } from '../temporal-helpers';

const SHEETS_BASE_URL = 'https://sheets.googleapis.com/v4/spreadsheets';

export const TRANSAKSI_HEADERS = [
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
  'Updated_At',
  'Status'
];

export function serializeTransactionToSheetRow(
  tx: TransactionRecord,
  categoriesById: Map<string, CategoryRecord>,
  walletsById: Map<string, WalletRecord>
): Array<string | number> {
  const tipeLabel =
    tx.type === 'expense' ? 'Pengeluaran' : tx.type === 'income' ? 'Pemasukan' : 'Transfer';
  const categoryName = categoriesById.get(tx.categoryId)?.name ?? tx.categoryId;
  const fromWalletName = walletsById.get(tx.walletId)?.name ?? tx.walletId;
  const toWalletName = tx.toWalletId ? (walletsById.get(tx.toWalletId)?.name ?? tx.toWalletId) : '';
  const statusLabel = tx.syncStatus === 'deleted_pending' ? 'DELETED' : 'ACTIVE';

  return [
    tx.id,
    tx.date,
    tipeLabel,
    categoryName,
    fromWalletName,
    toWalletName,
    tx.amount,
    tx.transferFee ?? 0,
    tx.note,
    tx.merchant ?? '',
    tx.source,
    tx.updatedAt,
    statusLabel
  ];
}

export function parseSheetRowToTransaction(
  row: string[],
  categories: CategoryRecord[],
  wallets: WalletRecord[],
  sheetRowNumber?: number
): { record: TransactionRecord; isDeleted: boolean } | null {
  const [
    id,
    date,
    tipeLabel,
    categoryLabel,
    fromWalletLabel,
    toWalletLabel,
    amountStr,
    feeStr,
    note,
    merchant,
    sourceRaw,
    updatedAt,
    statusRaw
  ] = row;

  if (!id || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return null;
  }

  const amount = parseInt(String(amountStr ?? '0').replace(/[^\d]/g, ''), 10);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const fee = parseInt(String(feeStr ?? '0').replace(/[^\d]/g, ''), 10);
  const type =
    tipeLabel === 'Pemasukan' ? 'income' : tipeLabel === 'Transfer' ? 'transfer' : 'expense';

  const catMatch =
    categories.find((c) => c.name.toLowerCase() === (categoryLabel ?? '').toLowerCase() || c.id === categoryLabel) ??
    categories.find((c) => c.type === (type === 'transfer' ? 'system' : type));

  const fromWallet =
    wallets.find((w) => w.name.toLowerCase() === (fromWalletLabel ?? '').toLowerCase() || w.id === fromWalletLabel) ??
    wallets[0];

  const toWallet =
    type === 'transfer' && toWalletLabel
      ? wallets.find((w) => w.name.toLowerCase() === toWalletLabel.toLowerCase() || w.id === toWalletLabel)
      : undefined;

  const isDeleted = String(statusRaw ?? 'ACTIVE').toUpperCase() === 'DELETED';
  const validUpdatedAt = updatedAt && !Number.isNaN(Date.parse(updatedAt)) ? updatedAt : nowInstantIso();

  return {
    isDeleted,
    record: {
      id,
      date,
      yearMonth: toYearMonth(date),
      type,
      amount,
      transferFee: type === 'transfer' && fee > 0 ? fee : undefined,
      categoryId: type === 'transfer' ? 'internal_transfer' : (catMatch?.id ?? 'other_expense'),
      walletId: fromWallet?.id ?? 'cash',
      toWalletId: type === 'transfer' ? toWallet?.id : undefined,
      note: note || 'Catatan Sheets',
      merchant: merchant || undefined,
      source:
        sourceRaw === 'ai_text' || sourceRaw === 'ai_receipt' || sourceRaw === 'manual'
          ? sourceRaw
          : 'sheet_import',
      createdAt: validUpdatedAt,
      updatedAt: validUpdatedAt,
      syncStatus: isDeleted ? 'deleted_pending' : 'synced',
      sheetRowNumber
    }
  };
}

async function sheetsFetch<T>(accessToken: string, path: string, init?: RequestInit): Promise<T> {
  const signal = AbortSignal.timeout(25_000);
  const res = await fetch(`${SHEETS_BASE_URL}${path}`, {
    ...init,
    signal,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {})
    }
  });
  if (!res.ok) {
    let msg = `Google Sheets API error (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) msg = errBody.error.message;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

export async function getSyncConfig(): Promise<SyncMetaRecord> {
  const db = await getDb();
  return (await db.get('sync_meta', 'google_sheets_config')) ?? { key: 'google_sheets_config' };
}

export async function saveSyncConfig(patch: Partial<Omit<SyncMetaRecord, 'key'>>): Promise<SyncMetaRecord> {
  const db = await getDb();
  const current = await getSyncConfig();
  const next: SyncMetaRecord = { ...current, ...patch, key: 'google_sheets_config' };
  await db.put('sync_meta', next);
  return next;
}

export async function createCoretUangSpreadsheet(accessToken: string): Promise<{
  spreadsheetId: string;
  spreadsheetUrl: string;
}> {
  const created = await sheetsFetch<{ spreadsheetId: string; spreadsheetUrl: string }>(accessToken, '', {
    method: 'POST',
    body: JSON.stringify({
      properties: { title: 'Buku Kas CoretUang' },
      sheets: [
        { properties: { title: 'Transaksi', gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: 'Dompet_Dan_Kategori', gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: 'Ringkasan_Rumus', gridProperties: { frozenRowCount: 1 } } }
      ]
    })
  });

  await sheetsFetch(accessToken, `/${created.spreadsheetId}/values:batchUpdate`, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data: [
        {
          range: 'Transaksi!A1:M1',
          values: [TRANSAKSI_HEADERS]
        },
        {
          range: 'Dompet_Dan_Kategori!A1:F1',
          values: [['Tipe_Master', 'ID', 'Nama', 'Jenis_Atau_Tipe', 'Warna_Stabilo', 'Saldo_Atau_Anggaran']]
        },
        {
          range: 'Ringkasan_Rumus!A1:B4',
          values: [
            ['Metrik Buku Kas', 'Total (Rp)'],
            ['Total Pemasukan Aktif', '=SUMIFS(Transaksi!G:G, Transaksi!C:C, "Pemasukan", Transaksi!M:M, "ACTIVE")'],
            ['Total Pengeluaran Aktif', '=SUMIFS(Transaksi!G:G, Transaksi!C:C, "Pengeluaran", Transaksi!M:M, "ACTIVE") + SUMIFS(Transaksi!H:H, Transaksi!M:M, "ACTIVE")'],
            ['Total Mutasi Transfer', '=SUMIFS(Transaksi!G:G, Transaksi!C:C, "Transfer", Transaksi!M:M, "ACTIVE")']
          ]
        }
      ]
    })
  });

  await saveSyncConfig({
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl
  });

  return created;
}

export async function syncWithGoogleSheets(
  accessToken: string,
  spreadsheetId: string
): Promise<{ pushed: number; pulled: number }> {
  const db = await getDb();
  const [categories, wallets, localTxs] = await Promise.all([
    db.getAll('categories'),
    db.getAll('wallets'),
    db.getAll('transactions')
  ]);

  const catMap = new Map(categories.map((c) => [c.id, c]));
  const walletMap = new Map(wallets.map((w) => [w.id, w]));

  // 1. Read remote rows from Transaksi!A2:M
  const remoteResp = await sheetsFetch<{ values?: string[][] }>(
    accessToken,
    `/${spreadsheetId}/values/Transaksi!A2:M`
  );
  const remoteRows = remoteResp.values ?? [];

  const remoteById = new Map<string, { rowNumber: number; parsed: ReturnType<typeof parseSheetRowToTransaction> }>();
  remoteRows.forEach((row, idx) => {
    const rowNumber = idx + 2;
    const parsed = parseSheetRowToTransaction(row, categories, wallets, rowNumber);
    if (parsed) {
      remoteById.set(parsed.record.id, { rowNumber, parsed });
    }
  });

  const localById = new Map(localTxs.map((t) => [t.id, t]));
  let pulled = 0;
  let pushed = 0;

  // 2. Reconcile remote -> local (Last-Write-Wins on updatedAt)
  const writeLocalTx = db.transaction('transactions', 'readwrite');
  for (const [id, remoteEntry] of remoteById.entries()) {
    const remoteRec = remoteEntry.parsed!.record;
    const isRemoteDeleted = remoteEntry.parsed!.isDeleted;
    const localRec = localById.get(id);

    if (!localRec) {
      if (!isRemoteDeleted) {
        await writeLocalTx.store.put(remoteRec);
        pulled++;
      }
    } else if (remoteRec.updatedAt > localRec.updatedAt) {
      if (isRemoteDeleted) {
        await writeLocalTx.store.delete(id);
      } else {
        await writeLocalTx.store.put(remoteRec);
      }
      pulled++;
    }
  }
  await writeLocalTx.done;

  // 3. Push dirty local records -> Sheets
  const refreshedLocal = await db.getAll('transactions');
  const updates: Array<{ range: string; values: Array<Array<string | number>> }> = [];
  const appends: Array<Array<string | number>> = [];
  const syncedIdsToMark: Array<{ id: string; shouldDeleteLocal: boolean; rowNumber?: number }> = [];

  for (const tx of refreshedLocal) {
    if (tx.syncStatus !== 'pending_push' && tx.syncStatus !== 'deleted_pending') continue;
    const rowValues = serializeTransactionToSheetRow(tx, catMap, walletMap);
    const existingRemote = remoteById.get(tx.id);

    if (existingRemote) {
      updates.push({
        range: `Transaksi!A${existingRemote.rowNumber}:M${existingRemote.rowNumber}`,
        values: [rowValues]
      });
      syncedIdsToMark.push({
        id: tx.id,
        shouldDeleteLocal: tx.syncStatus === 'deleted_pending',
        rowNumber: existingRemote.rowNumber
      });
    } else if (tx.syncStatus !== 'deleted_pending') {
      appends.push(rowValues);
      syncedIdsToMark.push({ id: tx.id, shouldDeleteLocal: false });
    } else {
      syncedIdsToMark.push({ id: tx.id, shouldDeleteLocal: true });
    }
    pushed++;
  }

  if (updates.length > 0) {
    await sheetsFetch(accessToken, `/${spreadsheetId}/values:batchUpdate`, {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: updates
      })
    });
  }

  if (appends.length > 0) {
    await sheetsFetch(accessToken, `/${spreadsheetId}/values/Transaksi!A:M:append?valueInputOption=USER_ENTERED`, {
      method: 'POST',
      body: JSON.stringify({ values: appends })
    });
  }

  // Sync Wallets & Categories master sheet snapshot
  const masterRows: Array<Array<string | number>> = [
    ['Tipe_Master', 'ID', 'Nama', 'Jenis_Atau_Tipe', 'Warna_Stabilo', 'Saldo_Atau_Anggaran'],
    ...wallets.map((w) => ['DOMPET', w.id, w.name, w.kind, w.stabiloColor, w.initialBalance]),
    ...categories.map((c) => ['KATEGORI', c.id, c.name, c.type, c.stabiloColor, c.monthlyBudget ?? 0])
  ];
  await sheetsFetch(accessToken, `/${spreadsheetId}/values/Dompet_Dan_Kategori!A1:F${masterRows.length}?valueInputOption=USER_ENTERED`, {
    method: 'PUT',
    body: JSON.stringify({ values: masterRows })
  });

  // Mark local items synced
  const finalizeTx = db.transaction('transactions', 'readwrite');
  for (const item of syncedIdsToMark) {
    if (item.shouldDeleteLocal) {
      await finalizeTx.store.delete(item.id);
    } else {
      const rec = await finalizeTx.store.get(item.id);
      if (rec) {
        await finalizeTx.store.put({
          ...rec,
          syncStatus: 'synced',
          sheetRowNumber: item.rowNumber ?? rec.sheetRowNumber
        });
      }
    }
  }
  await finalizeTx.done;

  await saveSyncConfig({ lastSyncedAt: nowInstantIso() });
  return { pushed, pulled };
}
