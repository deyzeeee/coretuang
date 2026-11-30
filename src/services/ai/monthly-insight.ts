import type { CategoryRecord, MonthlyInsightRecord, StabiloColor, TransactionRecord } from '../../db/schema';
import { computeMonthlySummary } from '../../db/transactions.repo';
import { saveMonthlyInsight } from '../../db/insights.repo';
import { formatRupiah, formatYearMonthId, nowInstantIso, previousYearMonth } from '../temporal-helpers';
import { callGeminiStructured } from './gemini-client';

const STABILO_ROTATION: StabiloColor[] = ['yellow', 'mint', 'peach', 'sky', 'lavender', 'coral'];

export function buildLocalInsightFallback(
  transactions: TransactionRecord[],
  categories: CategoryRecord[],
  yearMonth: string
): MonthlyInsightRecord {
  const current = computeMonthlySummary(transactions, categories, yearMonth);
  const prevYm = previousYearMonth(yearMonth);
  const prev = computeMonthlySummary(transactions, categories, prevYm);

  const topCat = current.byCategory[0];
  const diffExpense = current.totalExpense - prev.totalExpense;
  const monthLabel = formatYearMonthId(yearMonth);

  let summaryText = `Pada ${monthLabel}, total pengeluaran tercatat ${formatRupiah(current.totalExpense)} dengan pemasukan ${formatRupiah(current.totalIncome)}.`;
  if (topCat) {
    summaryText += ` Pos terbesar ada di "${topCat.name}" (${topCat.percentage}% dari pengeluaran).`;
  }
  if (prev.totalExpense > 0) {
    summaryText +=
      diffExpense <= 0
        ? ` Kabar baik: pengeluaranmu lebih hemat ${formatRupiah(Math.abs(diffExpense))} dibanding bulan lalu!`
        : ` Pengeluaran naik ${formatRupiah(diffExpense)} dibanding bulan sebelumnya.`;
  }

  const highlights: MonthlyInsightRecord['highlights'] = [
    {
      label: 'Arus Kas Bersih',
      value: formatRupiah(current.netCashflow, true),
      tone: current.netCashflow >= 0 ? 'good' : 'warn'
    },
    {
      label: 'Pos Terbesar',
      value: topCat ? `${topCat.name} (${topCat.percentage}%)` : 'Belum ada data',
      tone: 'info'
    },
    {
      label: 'Mutasi Antar-Dompet',
      value: formatRupiah(current.totalTransferVolume),
      tone: 'info'
    }
  ];

  const prevMap = new Map(prev.byCategory.map((c) => [c.categoryId, c.amount]));
  const items = current.byCategory.slice(0, 5).map((cat, idx) => ({
    label: cat.name,
    amount: cat.amount,
    prevAmount: prevMap.get(cat.categoryId) ?? 0,
    color: cat.stabiloColor ?? STABILO_ROTATION[idx % STABILO_ROTATION.length]
  }));

  return {
    yearMonth,
    generatedAt: nowInstantIso(),
    summaryText,
    highlights,
    chartSpec: {
      kind: prev.totalExpense > 0 ? 'month_comparison' : 'category_share',
      items
    }
  };
}

export async function generateMonthlyInsightWithAi(
  transactions: TransactionRecord[],
  categories: CategoryRecord[],
  yearMonth: string,
  apiKey: string | null,
  userSignal?: AbortSignal
): Promise<MonthlyInsightRecord> {
  const baseLocal = buildLocalInsightFallback(transactions, categories, yearMonth);
  if (!apiKey) {
    await saveMonthlyInsight(baseLocal);
    return baseLocal;
  }

  const current = computeMonthlySummary(transactions, categories, yearMonth);
  const prevYm = previousYearMonth(yearMonth);
  const prev = computeMonthlySummary(transactions, categories, prevYm);

  const compactPayload = {
    bulan: formatYearMonthId(yearMonth),
    totalPemasukan: current.totalIncome,
    totalPengeluaran: current.totalExpense,
    totalPengeluaranBulanLalu: prev.totalExpense,
    arusKasBersih: current.netCashflow,
    rincianKategori: current.byCategory.map((c) => ({
      nama: c.name,
      nominal: c.amount,
      porsiPersen: c.percentage,
      anggaran: c.monthlyBudget ?? null,
      bulanLalu: prev.byCategory.find((p) => p.categoryId === c.categoryId)?.amount ?? 0
    }))
  };

  const aiResult = await callGeminiStructured<{
    summaryText: string;
    highlights: Array<{ label: string; value: string; tone: 'good' | 'warn' | 'info' }>;
  }>({
    apiKey,
    userSignal,
    systemInstruction: [
      'Kamu adalah penasihat keuangan pribadi yang hangat, ringkas, dan suportif.',
      'Buat ringkasan insight keuangan bulanan (2-3 kalimat padat dalam Bahasa Indonesia santai tapi jelas) dan tepat 3 poin highlight singkat berdasarkan agregat JSON berikut.',
      'Jangan menghakimi, berikan saran praktis yang spesifik pada kategori pengeluaran terbesar atau perubahan dari bulan lalu.'
    ].join(' '),
    parts: [{ text: JSON.stringify(compactPayload) }],
    responseSchema: {
      type: 'OBJECT',
      properties: {
        summaryText: { type: 'STRING' },
        highlights: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              label: { type: 'STRING' },
              value: { type: 'STRING' },
              tone: { type: 'STRING', enum: ['good', 'warn', 'info'] }
            },
            required: ['label', 'value', 'tone']
          }
        }
      },
      required: ['summaryText', 'highlights']
    }
  });

  const enriched: MonthlyInsightRecord = {
    ...baseLocal,
    generatedAt: nowInstantIso(),
    summaryText: aiResult.summaryText || baseLocal.summaryText,
    highlights: aiResult.highlights?.length ? aiResult.highlights.slice(0, 3) : baseLocal.highlights
  };

  await saveMonthlyInsight(enriched);
  return enriched;
}
