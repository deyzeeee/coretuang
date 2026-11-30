import { getDb, type CategoryRecord } from './schema';

export const DEFAULT_CATEGORIES: CategoryRecord[] = [
  { id: 'food_drink', name: 'Makan & Ngopi', type: 'expense', icon: 'coffee', stabiloColor: 'yellow', monthlyBudget: 1500000 },
  { id: 'transport', name: 'Transport & Bensin', type: 'expense', icon: 'car', stabiloColor: 'sky', monthlyBudget: 600000 },
  { id: 'groceries', name: 'Belanja Harian', type: 'expense', icon: 'shopping-bag', stabiloColor: 'mint', monthlyBudget: 1200000 },
  { id: 'bills', name: 'Tagihan & Kuota', type: 'expense', icon: 'zap', stabiloColor: 'lavender', monthlyBudget: 800000 },
  { id: 'lifestyle', name: 'Hiburan & Hobi', type: 'expense', icon: 'sparkles', stabiloColor: 'peach', monthlyBudget: 500000 },
  { id: 'health', name: 'Kesehatan', type: 'expense', icon: 'heart-pulse', stabiloColor: 'coral' },
  { id: 'admin_fee', name: 'Biaya Admin', type: 'expense', icon: 'receipt', stabiloColor: 'lavender' },
  { id: 'other_expense', name: 'Lainnya', type: 'expense', icon: 'sticky-note', stabiloColor: 'yellow' },
  { id: 'salary', name: 'Gaji & Upah', type: 'income', icon: 'briefcase', stabiloColor: 'mint' },
  { id: 'freelance', name: 'Bonus & Sampingan', type: 'income', icon: 'coins', stabiloColor: 'yellow' },
  { id: 'other_income', name: 'Pemasukan Lain', type: 'income', icon: 'gift', stabiloColor: 'sky' },
  { id: 'internal_transfer', name: 'Pindah Saldo', type: 'system', icon: 'arrow-left-right', stabiloColor: 'sky' }
];

export async function ensureDefaultCategories(): Promise<CategoryRecord[]> {
  const db = await getDb();
  const existing = await db.getAll('categories');
  if (existing.length > 0) {
    return existing;
  }
  const tx = db.transaction('categories', 'readwrite');
  for (const cat of DEFAULT_CATEGORIES) {
    await tx.store.put(cat);
  }
  await tx.done;
  return DEFAULT_CATEGORIES;
}

export async function listCategories(): Promise<CategoryRecord[]> {
  const db = await getDb();
  return db.getAll('categories');
}

export async function upsertCategory(category: CategoryRecord): Promise<void> {
  const db = await getDb();
  await db.put('categories', category);
}
