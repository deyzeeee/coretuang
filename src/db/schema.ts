import { openDB, type DBSchema, type IDBPDatabase } from 'idb';

export type TransactionType = 'expense' | 'income' | 'transfer';
export type SyncStatus = 'local_only' | 'pending_push' | 'synced' | 'deleted_pending';
export type StabiloColor = 'yellow' | 'mint' | 'peach' | 'coral' | 'lavender' | 'sky';
export type WalletKind = 'cash' | 'ewallet' | 'bank' | 'saving' | 'other';

export interface TransactionRecord {
  id: string;
  date: string; // ISO PlainDate YYYY-MM-DD
  yearMonth: string; // ISO PlainYearMonth YYYY-MM
  type: TransactionType;
  amount: number;
  transferFee?: number;
  categoryId: string;
  walletId: string;
  toWalletId?: string;
  note: string;
  merchant?: string;
  source: 'manual' | 'ai_text' | 'ai_receipt' | 'sheet_import';
  receiptThumb?: Blob;
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
  sheetRowNumber?: number;
}

export interface CategoryRecord {
  id: string;
  name: string;
  type: 'expense' | 'income' | 'system';
  icon: string;
  stabiloColor: StabiloColor;
  monthlyBudget?: number;
}

export interface WalletRecord {
  id: string;
  name: string;
  kind: WalletKind;
  icon: string;
  stabiloColor: StabiloColor;
  initialBalance: number;
  isArchived: boolean;
  sortOrder: number;
  updatedAt: string;
  syncStatus: SyncStatus;
}

export interface SecretVaultRecord {
  keyId: 'gemini_api_key' | 'pin_verifier';
  mode: 'device_key' | 'pin_pbkdf2';
  ciphertext: ArrayBuffer;
  iv: Uint8Array;
  salt?: Uint8Array;
  iterations?: number;
  deviceKey?: CryptoKey;
  lockAppOnBoot?: boolean;
}

export interface MonthlyInsightRecord {
  yearMonth: string;
  generatedAt: string;
  summaryText: string;
  highlights: Array<{
    label: string;
    value: string;
    tone: 'good' | 'warn' | 'info';
  }>;
  chartSpec: {
    kind: 'category_share' | 'month_comparison';
    items: Array<{
      label: string;
      amount: number;
      prevAmount?: number;
      color: StabiloColor;
    }>;
  };
}

export interface SyncMetaRecord {
  key: 'google_sheets_config';
  clientId?: string;
  spreadsheetId?: string;
  spreadsheetUrl?: string;
  lastSyncedAt?: string;
}

export interface CoretUangDB extends DBSchema {
  transactions: {
    key: string;
    value: TransactionRecord;
    indexes: {
      'by-yearMonth': string;
      'by-date': string;
      'by-syncStatus': SyncStatus;
    };
  };
  categories: {
    key: string;
    value: CategoryRecord;
  };
  wallets: {
    key: string;
    value: WalletRecord;
  };
  insights: {
    key: string;
    value: MonthlyInsightRecord;
  };
  vault: {
    key: SecretVaultRecord['keyId'];
    value: SecretVaultRecord;
  };
  sync_meta: {
    key: SyncMetaRecord['key'];
    value: SyncMetaRecord;
  };
}

const DB_NAME = 'coretuang_db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<CoretUangDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<CoretUangDB>> {
  if (!dbPromise) {
    dbPromise = openDB<CoretUangDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('transactions')) {
          const txStore = db.createObjectStore('transactions', { keyPath: 'id' });
          txStore.createIndex('by-yearMonth', 'yearMonth');
          txStore.createIndex('by-date', 'date');
          txStore.createIndex('by-syncStatus', 'syncStatus');
        }
        if (!db.objectStoreNames.contains('categories')) {
          db.createObjectStore('categories', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('wallets')) {
          db.createObjectStore('wallets', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('insights')) {
          db.createObjectStore('insights', { keyPath: 'yearMonth' });
        }
        if (!db.objectStoreNames.contains('vault')) {
          db.createObjectStore('vault', { keyPath: 'keyId' });
        }
        if (!db.objectStoreNames.contains('sync_meta')) {
          db.createObjectStore('sync_meta', { keyPath: 'key' });
        }
      }
    });
  }
  return dbPromise;
}

export async function resetDbForTests(): Promise<void> {
  if (dbPromise) {
    const db = await dbPromise;
    db.close();
    dbPromise = null;
  }
}
