import { getDb, type MonthlyInsightRecord } from './schema';

export async function getMonthlyInsight(yearMonth: string): Promise<MonthlyInsightRecord | undefined> {
  const db = await getDb();
  return db.get('insights', yearMonth);
}

export async function saveMonthlyInsight(record: MonthlyInsightRecord): Promise<void> {
  const db = await getDb();
  await db.put('insights', record);
}
