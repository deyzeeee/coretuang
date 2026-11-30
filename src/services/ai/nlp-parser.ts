import type { CategoryRecord, TransactionType, WalletRecord } from '../../db/schema';
import { todayPlainDate } from '../temporal-helpers';
import { callGeminiStructured } from './gemini-client';

export interface ParsedTransactionDraft {
  type: TransactionType;
  amount: number;
  transferFee?: number;
  categoryId: string;
  walletId: string;
  toWalletId?: string;
  note: string;
  merchant?: string;
  date: string;
  confidence: 'high' | 'heuristic';
}

const SLANG_AMOUNTS: Array<[RegExp, number]> = [
  [/\bgopek\b/i, 500_000],
  [/\bcepek\b/i, 100_000],
  [/\bgocap\b/i, 50_000],
  [/\bnocap\b/i, 20_000],
  [/\bceban\b/i, 10_000],
  [/\bgoceng\b/i, 5_000],
  [/\bseceng\b/i, 1_000]
];

export function parseIndonesianAmount(fragment: string): number | null {
  for (const [pattern, val] of SLANG_AMOUNTS) {
    if (pattern.test(fragment)) return val;
  }

  // Match e.g. 1,5jt | 1.5jt | 25rb | 25k | 1.250.000 | 25000
  const match = fragment.match(/(?:rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(jt|juta|rb|ribu|k)?\b/i);
  if (!match) return null;

  const rawNum = match[1];
  const unit = (match[2] ?? '').toLowerCase();

  if (unit === 'jt' || unit === 'juta') {
    const normalized = parseFloat(rawNum.replace(/\./g, '').replace(',', '.'));
    const decimalNormalized = rawNum.includes('.') && !rawNum.includes(',') && rawNum.split('.')[1]?.length !== 3
      ? parseFloat(rawNum)
      : normalized;
    return Math.round(decimalNormalized * 1_000_000);
  }

  if (unit === 'rb' || unit === 'ribu' || unit === 'k') {
    const normalized = rawNum.includes(',')
      ? parseFloat(rawNum.replace(/\./g, '').replace(',', '.'))
      : rawNum.includes('.') && rawNum.split('.')[1]?.length !== 3
        ? parseFloat(rawNum)
        : parseFloat(rawNum.replace(/\./g, ''));
    return Math.round(normalized * 1_000);
  }

  // Plain integer with optional thousand separators (e.g. 1.250.000 or 25000)
  const digitsOnly = rawNum.replace(/[.,]/g, '');
  const parsed = parseInt(digitsOnly, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function matchWalletByKeyword(fragment: string, wallets: WalletRecord[]): WalletRecord | undefined {
  const lower = fragment.toLowerCase();
  for (const w of wallets) {
    if (lower.includes(w.name.toLowerCase())) return w;
  }
  if (/\b(tunai|cash|dompet saku)\b/i.test(lower)) {
    return wallets.find((w) => w.kind === 'cash') ?? wallets[0];
  }
  if (/\b(qris|gopay|ovo|dana|shopeepay|linkaja|ewallet)\b/i.test(lower)) {
    return wallets.find((w) => w.kind === 'ewallet' || w.id === 'qris') ?? wallets[0];
  }
  if (/\b(bca|mandiri|bri|bni|jago|seabank|bank|rekening|debit|atm)\b/i.test(lower)) {
    return wallets.find((w) => w.kind === 'bank' || w.id === 'bank_bca') ?? wallets[0];
  }
  return undefined;
}

export function parseNaturalTransactionOffline(
  rawInput: string,
  categories: CategoryRecord[],
  wallets: WalletRecord[],
  fallbackDate = todayPlainDate()
): ParsedTransactionDraft | null {
  const text = rawInput.trim();
  if (!text) return null;

  // Extract optional admin fee first so it doesn't get confused with main amount
  let transferFee: number | undefined;
  let workingText = text;
  const feeMatch = workingText.match(/\b(?:biaya\s+admin|admin|fee)\s+((?:rp\.?\s*)?\d+(?:[.,]\d+)*\s*(?:rb|ribu|k)?)/i);
  if (feeMatch) {
    const parsedFee = parseIndonesianAmount(feeMatch[1]);
    if (parsedFee && parsedFee > 0) {
      transferFee = parsedFee;
    }
    workingText = workingText.replace(feeMatch[0], ' ').trim();
  }

  const amount = parseIndonesianAmount(workingText);
  if (!amount || amount <= 0) return null;

  const defaultWallet = wallets[0]?.id ?? 'cash';

  // Check Transfer intent: "transfer/pindah ... dari X ke Y", "top up Y ... dari X", "tarik tunai ... dari X"
  const isTransferKeyword = /\b(transfer|tf|pindah\s+saldo|top\s*up|topup|tarik\s+tunai)\b/i.test(workingText);
  if (isTransferKeyword && wallets.length >= 2) {
    let fromWallet: WalletRecord | undefined;
    let toWallet: WalletRecord | undefined;

    const fromToMatch = workingText.match(/\bdari\s+([a-z0-9\s/_-]+?)\s+ke\s+([a-z0-9\s/_-]+)/i);
    const topupMatch = workingText.match(/\b(?:top\s*up|topup)\s+([a-z0-9]+).*?\bdari\s+([a-z0-9]+)/i);
    const tarikTunaiMatch = /\btarik\s+tunai\b/i.test(workingText);

    if (fromToMatch) {
      fromWallet = matchWalletByKeyword(fromToMatch[1], wallets);
      toWallet = matchWalletByKeyword(fromToMatch[2], wallets);
    } else if (topupMatch) {
      toWallet = matchWalletByKeyword(topupMatch[1], wallets);
      fromWallet = matchWalletByKeyword(topupMatch[2], wallets);
    } else if (tarikTunaiMatch) {
      fromWallet = wallets.find((w) => w.kind === 'bank') ?? wallets[0];
      toWallet = wallets.find((w) => w.kind === 'cash' && w.id !== fromWallet?.id) ?? wallets[1];
    }

    if (!fromWallet) fromWallet = wallets[0];
    if (!toWallet || toWallet.id === fromWallet.id) {
      toWallet = wallets.find((w) => w.id !== fromWallet!.id) ?? wallets[1];
    }

    return {
      type: 'transfer',
      amount,
      transferFee,
      categoryId: 'internal_transfer',
      walletId: fromWallet.id,
      toWalletId: toWallet.id,
      note: text.charAt(0).toUpperCase() + text.slice(1),
      date: fallbackDate,
      confidence: 'heuristic'
    };
  }

  // Check Income vs Expense
  const isIncome = /\b(gaji|gajian|bonus|thr|pemasukan|terima\s+uang|dibayar|komisi|freelance|cair)\b/i.test(workingText);
  const type: TransactionType = isIncome ? 'income' : 'expense';
  const matchedWallet = matchWalletByKeyword(workingText, wallets);

  let categoryId = isIncome ? 'other_income' : 'other_expense';
  if (isIncome) {
    if (/\b(gaji|gajian|upah|thr)\b/i.test(workingText)) categoryId = 'salary';
    else if (/\b(bonus|freelance|komisi|proyek|sampingan)\b/i.test(workingText)) categoryId = 'freelance';
  } else {
    if (/\b(kopi|ngopi|makan|sarapan|nasi|mie|ayam|bakso|sate|teh|jajan|minum|warteg|resto|gofood|grabfood)\b/i.test(workingText)) {
      categoryId = 'food_drink';
    } else if (/\b(bensin|pertalite|pertamax|ojek|gojek|grab|maxim|parkir|tol|krl|mrt|transjakarta|kereta)\b/i.test(workingText)) {
      categoryId = 'transport';
    } else if (/\b(belanja|sayur|buah|beras|indomaret|alfamart|supermarket|pasar|sabun|deterjen|galon|gas)\b/i.test(workingText)) {
      categoryId = 'groceries';
    } else if (/\b(listrik|pln|token|wifi|internet|pulsa|kuota|pdam|air|bpjs|langganan|netflix|spotify)\b/i.test(workingText)) {
      categoryId = 'bills';
    } else if (/\b(nonton|bioskop|game|buku|hobi|nongkrong|jalan|liburan)\b/i.test(workingText)) {
      categoryId = 'lifestyle';
    } else if (/\b(obat|apotek|dokter|klinik|vitamin|rs)\b/i.test(workingText)) {
      categoryId = 'health';
    }
  }

  // Ensure chosen category exists in user's list
  if (!categories.some((c) => c.id === categoryId)) {
    categoryId = categories.find((c) => c.type === type)?.id ?? categoryId;
  }

  const cleanedNote = workingText
    .replace(/(?:rp\.?\s*)?\d+(?:[.,]\d+)*\s*(?:jt|juta|rb|ribu|k)?\b/gi, '')
    .replace(/\b(pakai|pake|via|dengan|dari|ke)\s+(qris|gopay|ovo|dana|tunai|cash|bca|mandiri|bri|bni)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    type,
    amount,
    categoryId,
    walletId: matchedWallet?.id ?? defaultWallet,
    note: cleanedNote
      ? cleanedNote.charAt(0).toUpperCase() + cleanedNote.slice(1)
      : text.charAt(0).toUpperCase() + text.slice(1),
    date: fallbackDate,
    confidence: 'heuristic'
  };
}

export async function parseNaturalTransactionsWithGemini(
  rawInput: string,
  apiKey: string,
  categories: CategoryRecord[],
  wallets: WalletRecord[],
  userSignal?: AbortSignal
): Promise<ParsedTransactionDraft[]> {
  const today = todayPlainDate();
  const catDesc = categories
    .filter((c) => c.type !== 'system')
    .map((c) => `${c.id} (${c.name} - ${c.type})`)
    .join(', ');
  const walletDesc = wallets.map((w) => `${w.id} (${w.name} - ${w.kind})`).join(', ');

  const systemInstruction = [
    `Kamu adalah asisten pencatat keuangan pribadi Indonesia.`,
    `Tanggal hari ini (ISO PlainDate): ${today}.`,
    `Daftar categoryId valid: ${catDesc}, atau internal_transfer khusus untuk transfer antar dompet.`,
    `Daftar walletId valid: ${walletDesc}.`,
    `Ekstrak satu atau beberapa transaksi dari kalimat pengguna. Pahami singkatan Rupiah: rb/ribu/k = x1000, jt/juta = x1000000.`,
    `Jika pengguna memindahkan uang antar dompet/rekening (misal topup e-wallet atau tarik tunai), gunakan type="transfer", isi walletId (asal), toWalletId (tujuan berbeda), dan transferFee jika ada biaya admin.`
  ].join(' ');

  const result = await callGeminiStructured<{
    items: Array<{
      type: TransactionType;
      amount: number;
      transferFee?: number;
      categoryId: string;
      walletId: string;
      toWalletId?: string;
      note: string;
      merchant?: string;
      date: string;
    }>;
  }>({
    apiKey,
    systemInstruction,
    parts: [{ text: rawInput }],
    userSignal,
    responseSchema: {
      type: 'OBJECT',
      properties: {
        items: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              type: { type: 'STRING', enum: ['expense', 'income', 'transfer'] },
              amount: { type: 'INTEGER' },
              transferFee: { type: 'INTEGER' },
              categoryId: { type: 'STRING' },
              walletId: { type: 'STRING' },
              toWalletId: { type: 'STRING' },
              note: { type: 'STRING' },
              merchant: { type: 'STRING' },
              date: { type: 'STRING' }
            },
            required: ['type', 'amount', 'categoryId', 'walletId', 'note', 'date']
          }
        }
      },
      required: ['items']
    }
  });

  const defaultWallet = wallets[0]?.id ?? 'cash';
  return (result.items ?? [])
    .filter((item) => item.amount > 0)
    .map((item) => {
      const validWallet = wallets.some((w) => w.id === item.walletId) ? item.walletId : defaultWallet;
      let validToWallet =
        item.type === 'transfer' && item.toWalletId && wallets.some((w) => w.id === item.toWalletId)
          ? item.toWalletId
          : undefined;
      if (item.type === 'transfer' && (!validToWallet || validToWallet === validWallet) && wallets.length >= 2) {
        validToWallet = wallets.find((w) => w.id !== validWallet)?.id;
      }

      const validCat =
        item.type === 'transfer'
          ? 'internal_transfer'
          : categories.some((c) => c.id === item.categoryId)
            ? item.categoryId
            : item.type === 'income'
              ? 'other_income'
              : 'other_expense';

      const validDate = /^\d{4}-\d{2}-\d{2}$/.test(item.date) ? item.date : today;

      return {
        type: item.type,
        amount: Math.round(item.amount),
        transferFee: item.transferFee && item.transferFee > 0 ? Math.round(item.transferFee) : undefined,
        categoryId: validCat,
        walletId: validWallet,
        toWalletId: validToWallet,
        note: item.note || 'Catatan AI',
        merchant: item.merchant || undefined,
        date: validDate,
        confidence: 'high' as const
      };
    });
}
