import type { CategoryRecord, WalletRecord } from '../../db/schema';
import { todayPlainDate } from '../temporal-helpers';
import { callGeminiStructured } from './gemini-client';
import type { ParsedTransactionDraft } from './nlp-parser';

export interface CompressedReceiptResult {
  apiBase64: string;
  mimeType: string;
  thumbnailBlob: Blob;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(new Error('Gagal memuat file gambar struk.', { cause: err }));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Gagal mengompresi gambar struk.'));
          return;
        }
        resolve(blob);
      },
      type,
      quality
    );
  });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const base64 = res.split(',')[1] ?? '';
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Gagal membaca byte gambar struk.'));
    reader.readAsDataURL(blob);
  });
}

export async function compressReceiptImage(file: File): Promise<CompressedReceiptResult> {
  const img = await loadImageElement(file);

  const renderScaled = async (maxDim: number, quality: number): Promise<Blob> => {
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D tidak tersedia.');
    ctx.drawImage(img, 0, 0, width, height);
    return canvasToBlob(canvas, 'image/webp', quality);
  };

  const [apiBlob, thumbnailBlob] = await Promise.all([
    renderScaled(1280, 0.82),
    renderScaled(320, 0.72)
  ]);

  const apiBase64 = await blobToBase64(apiBlob);
  return {
    apiBase64,
    mimeType: apiBlob.type || 'image/webp',
    thumbnailBlob
  };
}

export async function scanReceiptWithGemini(
  file: File,
  apiKey: string,
  categories: CategoryRecord[],
  wallets: WalletRecord[],
  userSignal?: AbortSignal
): Promise<{ draft: ParsedTransactionDraft; thumbnailBlob: Blob }> {
  const compressed = await compressReceiptImage(file);
  const today = todayPlainDate();

  const expenseCategories = categories
    .filter((c) => c.type === 'expense')
    .map((c) => `${c.id} (${c.name})`)
    .join(', ');
  const walletDesc = wallets.map((w) => `${w.id} (${w.name})`).join(', ');

  const result = await callGeminiStructured<{
    merchant: string;
    date: string;
    totalAmount: number;
    categoryId: string;
    walletId: string;
    itemsSummary: string;
  }>({
    apiKey,
    userSignal,
    timeoutMs: 30_000,
    systemInstruction: [
      `Kamu adalah pembaca foto struk belanja atau bukti pembayaran QRIS/transfer Indonesia.`,
      `Ekstrak total bayar akhir (integer Rupiah tanpa desimal), nama toko/merchant, tanggal struk YYYY-MM-DD (jika tidak terbaca gunakan ${today}),`,
      `pilih categoryId paling cocok dari [${expenseCategories}], pilih walletId dari [${walletDesc}], dan buat ringkasan singkat item belanja dalam Bahasa Indonesia.`
    ].join(' '),
    parts: [
      {
        inlineData: {
          mimeType: compressed.mimeType,
          data: compressed.apiBase64
        }
      },
      { text: 'Baca foto struk ini dan kembalikan JSON sesuai skema.' }
    ],
    responseSchema: {
      type: 'OBJECT',
      properties: {
        merchant: { type: 'STRING' },
        date: { type: 'STRING' },
        totalAmount: { type: 'INTEGER' },
        categoryId: { type: 'STRING' },
        walletId: { type: 'STRING' },
        itemsSummary: { type: 'STRING' }
      },
      required: ['merchant', 'date', 'totalAmount', 'categoryId', 'walletId', 'itemsSummary']
    }
  });

  const validCat = categories.some((c) => c.id === result.categoryId) ? result.categoryId : 'groceries';
  const validWallet = wallets.some((w) => w.id === result.walletId) ? result.walletId : (wallets[0]?.id ?? 'cash');
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(result.date) ? result.date : today;

  return {
    thumbnailBlob: compressed.thumbnailBlob,
    draft: {
      type: 'expense',
      amount: Math.max(1, Math.round(result.totalAmount)),
      categoryId: validCat,
      walletId: validWallet,
      merchant: result.merchant?.trim() || undefined,
      note: result.itemsSummary?.trim() || `Struk ${result.merchant || 'Belanja'}`,
      date: validDate,
      confidence: 'high'
    }
  };
}
