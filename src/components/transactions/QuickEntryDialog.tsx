import { useEffect, useId, useRef, useState } from 'preact/hooks';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Camera,
  Check,
  PenLine,
  Sparkles
} from 'lucide-preact';
import type { TransactionType } from '../../db/schema';
import { addTransaction } from '../../db/transactions.repo';
import {
  categoriesSignal,
  isOnlineSignal,
  reloadFinanceState,
  showToast,
  walletsSignal
} from '../../state/finance.signals';
import { resolveUsableApiKey } from '../../state/security.signals';
import {
  parseNaturalTransactionOffline,
  parseNaturalTransactionsWithGemini,
  type ParsedTransactionDraft
} from '../../services/ai/nlp-parser';
import { scanReceiptWithGemini } from '../../services/ai/receipt-scanner';
import { formatRupiah, todayPlainDate } from '../../services/temporal-helpers';
import { SketchDialog } from '../sketchy/SketchDialog';
import { SketchIcon } from '../sketchy/SketchIcon';
import { SketchTransferArrow } from '../sketchy/ThemeDoodles';
import { StabiloBadge } from '../sketchy/StabiloBadge';

export type QuickEntryMode = 'manual' | 'ai_text' | 'ai_receipt';

interface QuickEntryDialogProps {
  open: boolean;
  initialMode?: QuickEntryMode;
  initialTxType?: TransactionType;
  onClose: () => void;
}

export function QuickEntryDialog({
  open,
  initialMode = 'manual',
  initialTxType = 'expense',
  onClose
}: QuickEntryDialogProps) {
  const categories = categoriesSignal.value;
  const wallets = walletsSignal.value;

  const [mode, setMode] = useState<QuickEntryMode>(initialMode);
  const [txType, setTxType] = useState<TransactionType>(initialTxType);
  const [amount, setAmount] = useState('');
  const [transferFee, setTransferFee] = useState('');
  const [categoryId, setCategoryId] = useState('food_drink');
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? 'cash');
  const [toWalletId, setToWalletId] = useState(wallets[1]?.id ?? '');
  const [date, setDate] = useState(todayPlainDate());
  const [note, setNote] = useState('');
  const [merchant, setMerchant] = useState('');
  const [receiptThumb, setReceiptThumb] = useState<Blob | undefined>(undefined);
  const [source, setSource] = useState<'manual' | 'ai_text' | 'ai_receipt'>('manual');

  const [nlpInput, setNlpInput] = useState('');
  const [aiDrafts, setAiDrafts] = useState<ParsedTransactionDraft[]>([]);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const toWalletSelectRef = useRef<HTMLSelectElement>(null);
  const amountId = useId();
  const feeId = useId();
  const dateId = useId();
  const noteId = useId();
  const walletSelectId = useId();
  const toWalletSelectId = useId();
  const nlpAreaId = useId();
  const receiptInputId = useId();

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setTxType(initialTxType);
    setAmount('');
    setTransferFee('');
    setNote('');
    setMerchant('');
    setReceiptThumb(undefined);
    setSource('manual');
    setDate(todayPlainDate());
    setAiDrafts([]);
    setAiError(null);

    const firstWallet = wallets[0]?.id ?? 'cash';
    const secondWallet = wallets.find((w) => w.id !== firstWallet)?.id ?? '';
    setWalletId(firstWallet);
    setToWalletId(secondWallet);

    const defaultCat =
      initialTxType === 'income'
        ? (categories.find((c) => c.type === 'income')?.id ?? 'salary')
        : (categories.find((c) => c.type === 'expense')?.id ?? 'food_drink');
    setCategoryId(defaultCat);
  }, [open, initialMode, initialTxType, wallets, categories]);

  const handleTxTypeSwitch = (next: TransactionType) => {
    setTxType(next);
    if (next === 'income') {
      setCategoryId(categories.find((c) => c.type === 'income')?.id ?? 'salary');
    } else if (next === 'expense') {
      setCategoryId(categories.find((c) => c.type === 'expense')?.id ?? 'food_drink');
    } else if (next === 'transfer') {
      if (!toWalletId || toWalletId === walletId) {
        setToWalletId(wallets.find((w) => w.id !== walletId)?.id ?? '');
      }
    }
  };

  const handleManualSubmit = async (e: Event) => {
    e.preventDefault();
    const numAmount = parseInt(amount.replace(/[^\d]/g, ''), 10);
    if (!Number.isFinite(numAmount) || numAmount <= 0) return;

    if (txType === 'transfer' && walletId === toWalletId) {
      toWalletSelectRef.current?.setCustomValidity('Dompet tujuan harus berbeda.');
      toWalletSelectRef.current?.reportValidity();
      return;
    }

    setSaving(true);
    try {
      const feeNum = transferFee ? parseInt(transferFee.replace(/[^\d]/g, ''), 10) : 0;
      await addTransaction({
        date,
        type: txType,
        amount: numAmount,
        transferFee: txType === 'transfer' && feeNum > 0 ? feeNum : undefined,
        categoryId: txType === 'transfer' ? 'internal_transfer' : categoryId,
        walletId,
        toWalletId: txType === 'transfer' ? toWalletId : undefined,
        note,
        merchant: merchant || undefined,
        source,
        receiptThumb
      });
      await reloadFinanceState();
      showToast('Tersimpan', 'good');
      onClose();
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  };

  const handleParseNlp = async (e: Event) => {
    e.preventDefault();
    if (!nlpInput.trim()) return;
    setAiBusy(true);
    setAiError(null);

    try {
      const apiKey = await resolveUsableApiKey();
      if (apiKey && isOnlineSignal.value) {
        const drafts = await parseNaturalTransactionsWithGemini(nlpInput, apiKey, categories, wallets);
        if (drafts.length > 0) {
          setAiDrafts(drafts);
          return;
        }
      }

      const localDraft = parseNaturalTransactionOffline(nlpInput, categories, wallets);
      if (!localDraft) {
        setAiError('Sebutkan nominal, misal: kopi 25rb QRIS');
        return;
      }
      setAiDrafts([localDraft]);
    } catch (err) {
      const fallback = parseNaturalTransactionOffline(nlpInput, categories, wallets);
      if (fallback) {
        setAiDrafts([fallback]);
      } else {
        setAiError(err instanceof Error ? err.message : 'Gagal memproses kalimat.');
      }
    } finally {
      setAiBusy(false);
    }
  };

  const handleSaveAllDrafts = async () => {
    if (aiDrafts.length === 0) return;
    setSaving(true);
    try {
      for (const d of aiDrafts) {
        await addTransaction({
          date: d.date,
          type: d.type,
          amount: d.amount,
          transferFee: d.transferFee,
          categoryId: d.categoryId,
          walletId: d.walletId,
          toWalletId: d.toWalletId,
          note: d.note,
          merchant: d.merchant,
          source: 'ai_text'
        });
      }
      await reloadFinanceState();
      showToast('Tersimpan', 'good');
      onClose();
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal menyimpan draf.');
    } finally {
      setSaving(false);
    }
  };

  const handleReceiptFile = async (file: File | undefined) => {
    if (!file) return;
    setAiError(null);
    setAiBusy(true);

    try {
      const apiKey = await resolveUsableApiKey();
      if (!apiKey) {
        setAiError('Isi Gemini API Key dulu di Setelan.');
        return;
      }
      if (!isOnlineSignal.value) {
        setAiError('Perlu koneksi internet.');
        return;
      }

      const { draft, thumbnailBlob } = await scanReceiptWithGemini(file, apiKey, categories, wallets);
      setTxType('expense');
      setAmount(String(draft.amount));
      setCategoryId(draft.categoryId);
      setWalletId(draft.walletId);
      setDate(draft.date);
      setNote(draft.note);
      setMerchant(draft.merchant ?? '');
      setReceiptThumb(thumbnailBlob);
      setSource('ai_receipt');
      setMode('manual');
      showToast('Struk terbaca', 'good');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal memindai struk.');
    } finally {
      setAiBusy(false);
    }
  };

  const filteredCategories = categories.filter((c) => c.type === txType);

  return (
    <SketchDialog open={open} title="Catat" onClose={onClose}>
      {/* Visual 3-Tab Switcher */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.4rem', marginBlockEnd: '0.95rem' }}>
        <button
          type="button"
          onClick={() => setMode('manual')}
          class="stabilo-badge"
          style={{
            justifyContent: 'center',
            cursor: 'pointer',
            padding: '0.42rem 0.5rem',
            background: mode === 'manual' ? 'var(--theme-accent)' : 'var(--paper-card)',
            boxShadow: mode === 'manual' ? '1.5px 2px 0 var(--ink)' : 'none',
            fontWeight: 700
          }}
        >
          <PenLine size={15} aria-hidden="true" /> Form
        </button>

        <button
          type="button"
          onClick={() => setMode('ai_text')}
          class="stabilo-badge"
          style={{
            justifyContent: 'center',
            cursor: 'pointer',
            padding: '0.42rem 0.5rem',
            background: mode === 'ai_text' ? 'var(--stabilo-mint)' : 'var(--paper-card)',
            boxShadow: mode === 'ai_text' ? '1.5px 2px 0 var(--ink)' : 'none',
            fontWeight: 700
          }}
        >
          <Sparkles size={15} aria-hidden="true" /> Kalimat
        </button>

        <button
          type="button"
          onClick={() => setMode('ai_receipt')}
          class="stabilo-badge"
          style={{
            justifyContent: 'center',
            cursor: 'pointer',
            padding: '0.42rem 0.5rem',
            background: mode === 'ai_receipt' ? 'var(--stabilo-lavender)' : 'var(--paper-card)',
            boxShadow: mode === 'ai_receipt' ? '1.5px 2px 0 var(--ink)' : 'none',
            fontWeight: 700
          }}
        >
          <Camera size={15} aria-hidden="true" /> Struk
        </button>
      </div>

      {aiError && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            color: 'var(--danger-ink)',
            background: 'var(--danger-bg)',
            border: '1.5px solid var(--danger-ink)',
            borderRadius: '10px',
            padding: '0.45rem 0.65rem',
            fontSize: '0.82rem',
            marginBlockEnd: '0.85rem'
          }}
        >
          <AlertCircle size={15} aria-hidden="true" />
          <span>{aiError}</span>
        </div>
      )}

      {mode === 'manual' && (
        <form onSubmit={handleManualSubmit}>
          {/* Visual Type Pills with Directional Icons */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.45rem', marginBlockEnd: '0.9rem' }}>
            <button
              type="button"
              onClick={() => handleTxTypeSwitch('expense')}
              class={`sketch-btn ${txType === 'expense' ? 'sketch-btn--coral' : ''}`}
              style={{ fontSize: '0.98rem', padding: '0.35rem 0.4rem' }}
            >
              <ArrowUpRight size={16} aria-hidden="true" /> Keluar
            </button>
            <button
              type="button"
              onClick={() => handleTxTypeSwitch('income')}
              class={`sketch-btn ${txType === 'income' ? 'sketch-btn--mint' : ''}`}
              style={{ fontSize: '0.98rem', padding: '0.35rem 0.4rem' }}
            >
              <ArrowDownLeft size={16} aria-hidden="true" /> Masuk
            </button>
            <button
              type="button"
              onClick={() => handleTxTypeSwitch('transfer')}
              class={`sketch-btn ${txType === 'transfer' ? 'sketch-btn--sky' : ''}`}
              style={{ fontSize: '0.98rem', padding: '0.35rem 0.4rem' }}
              disabled={wallets.length < 2}
            >
              <ArrowLeftRight size={16} aria-hidden="true" /> Pindah
            </button>
          </div>

          {/* Amount (+ Optional Fee for Transfer) */}
          <div style={{ display: 'grid', gridTemplateColumns: txType === 'transfer' ? '1.35fr 1fr' : '1fr', gap: '0.6rem' }}>
            <div class="field-group">
              <label for={amountId} class="field-label">
                Rp
              </label>
              <input
                id={amountId}
                type="text"
                inputMode="numeric"
                required
                pattern="[0-9.,]+"
                placeholder="25000"
                value={amount}
                onInput={(e) => setAmount(e.currentTarget.value.replace(/[^\d]/g, ''))}
                class="sketch-input tabular-nums"
                style={{ fontWeight: 700, fontSize: '1.2rem' }}
              />
              <div class="error-msg">Isi nominal.</div>
            </div>

            {txType === 'transfer' && (
              <div class="field-group">
                <label for={feeId} class="field-label">
                  Admin
                </label>
                <input
                  id={feeId}
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  value={transferFee}
                  onInput={(e) => setTransferFee(e.currentTarget.value.replace(/[^\d]/g, ''))}
                  class="sketch-input tabular-nums"
                />
              </div>
            )}
          </div>

          {/* Visual Left -> Right Transfer Flow Diagram */}
          {txType === 'transfer' ? (
            <div
              class="sketch-card sketch-card--subtle"
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr auto 1fr',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.65rem',
                marginBlockEnd: '0.85rem'
              }}
            >
              <div>
                <label for={walletSelectId} class="field-label" style={{ fontSize: '0.9rem' }}>
                  Dari
                </label>
                <select
                  id={walletSelectId}
                  value={walletId}
                  onChange={(e) => {
                    const nextW = e.currentTarget.value;
                    setWalletId(nextW);
                    toWalletSelectRef.current?.setCustomValidity('');
                    if (nextW === toWalletId) {
                      setToWalletId(wallets.find((w) => w.id !== nextW)?.id ?? '');
                    }
                  }}
                  class="sketch-select"
                  style={{ padding: '0.45rem' }}
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ paddingBlockStart: '1.1rem' }}>
                <SketchTransferArrow />
              </div>

              <div>
                <label for={toWalletSelectId} class="field-label" style={{ fontSize: '0.9rem' }}>
                  Ke
                </label>
                <select
                  ref={toWalletSelectRef}
                  id={toWalletSelectId}
                  value={toWalletId}
                  onChange={(e) => {
                    e.currentTarget.setCustomValidity('');
                    setToWalletId(e.currentTarget.value);
                  }}
                  class="sketch-select"
                  style={{ padding: '0.45rem' }}
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
              <div class="field-group">
                <label for={walletSelectId} class="field-label">
                  Dompet
                </label>
                <select
                  id={walletSelectId}
                  value={walletId}
                  onChange={(e) => setWalletId(e.currentTarget.value)}
                  class="sketch-select"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>

              <div class="field-group">
                <label for={dateId} class="field-label">
                  Tanggal
                </label>
                <input
                  id={dateId}
                  type="date"
                  required
                  value={date}
                  onInput={(e) => setDate(e.currentTarget.value)}
                  class="sketch-input"
                />
              </div>
            </div>
          )}

          {txType === 'transfer' && (
            <div class="field-group">
              <label for={dateId} class="field-label">
                Tanggal
              </label>
              <input
                id={dateId}
                type="date"
                required
                value={date}
                onInput={(e) => setDate(e.currentTarget.value)}
                class="sketch-input"
              />
            </div>
          )}

          {/* Visual Icon + Color Category Grid */}
          {txType !== 'transfer' && (
            <fieldset style={{ border: 'none', padding: 0, margin: '0 0 0.85rem 0' }}>
              <legend class="field-label" style={{ marginBlockEnd: '0.35rem' }}>
                Kategori
              </legend>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                {filteredCategories.map((c) => {
                  const selected = categoryId === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCategoryId(c.id)}
                      class={`stabilo-badge ${selected ? `stabilo-bg-${c.stabiloColor}` : ''}`}
                      style={{
                        cursor: 'pointer',
                        padding: '0.34rem 0.65rem',
                        boxShadow: selected ? '1.5px 2px 0 var(--ink)' : 'none',
                        fontWeight: selected ? 700 : 500
                      }}
                    >
                      <SketchIcon name={c.icon} size={15} />
                      <span>{c.name}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}

          <div class="field-group">
            <label for={noteId} class="field-label">
              Catatan
            </label>
            <input
              id={noteId}
              type="text"
              maxLength={120}
              value={note}
              onInput={(e) => setNote(e.currentTarget.value)}
              placeholder={txType === 'transfer' ? 'Top up...' : 'Kopi susu...'}
              class="sketch-input"
            />
          </div>

          <button type="submit" class="sketch-btn sketch-btn--mint" style={{ inlineSize: '100%' }} disabled={saving}>
            <Check size={18} aria-hidden="true" />
            {saving ? '…' : 'Simpan'}
          </button>
        </form>
      )}

      {mode === 'ai_text' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <form onSubmit={handleParseNlp}>
            <div class="field-group">
              <label for={nlpAreaId} class="field-label">
                Kalimat
              </label>
              <textarea
                id={nlpAreaId}
                rows={3}
                required
                value={nlpInput}
                onInput={(e) => setNlpInput(e.currentTarget.value)}
                placeholder="kopi 25rb QRIS"
                class="sketch-textarea"
              />
            </div>
            <button type="submit" class="sketch-btn sketch-btn--yellow" style={{ inlineSize: '100%' }} disabled={aiBusy}>
              <Sparkles size={17} aria-hidden="true" />
              {aiBusy ? '…' : 'Baca'}
            </button>
          </form>

          {aiDrafts.length > 0 && (
            <div class="sketch-card sketch-card--subtle" style={{ padding: '0.8rem' }}>
              <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 0.7rem 0', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {aiDrafts.map((d, idx) => {
                  const catName = categories.find((c) => c.id === d.categoryId)?.name ?? d.categoryId;
                  const fromName = wallets.find((w) => w.id === d.walletId)?.name ?? d.walletId;
                  const toName = d.toWalletId ? wallets.find((w) => w.id === d.toWalletId)?.name : undefined;
                  return (
                    <li
                      key={idx}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.5rem',
                        padding: '0.45rem 0.65rem',
                        background: 'var(--paper-card)',
                        border: '1.5px solid var(--ink)',
                        borderRadius: '12px'
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{d.note}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                          {d.type === 'transfer' ? `${fromName} -> ${toName}` : `${catName} • ${fromName}`}
                        </div>
                      </div>
                      <StabiloBadge color={d.type === 'income' ? 'mint' : d.type === 'transfer' ? 'sky' : 'yellow'}>
                        {formatRupiah(d.amount)}
                      </StabiloBadge>
                    </li>
                  );
                })}
              </ul>
              <button
                type="button"
                class="sketch-btn sketch-btn--mint"
                style={{ inlineSize: '100%' }}
                disabled={saving}
                onClick={() => void handleSaveAllDrafts()}
              >
                <Check size={18} aria-hidden="true" /> Simpan ({aiDrafts.length})
              </button>
            </div>
          )}
        </div>
      )}

      {mode === 'ai_receipt' && (
        <div class="sketch-card sketch-card--subtle" style={{ textAlign: 'center', padding: '1.5rem 1rem' }}>
          <label for={receiptInputId} class="sketch-btn sketch-btn--sky" style={{ display: 'inline-flex' }}>
            <Camera size={20} aria-hidden="true" />
            {aiBusy ? 'Memindai…' : 'Ambil Foto Struk'}
          </label>
          <input
            id={receiptInputId}
            type="file"
            accept="image/*"
            capture="environment"
            disabled={aiBusy}
            class="visually-hidden"
            onChange={(e) => {
              const file = e.currentTarget.files?.[0];
              void handleReceiptFile(file);
            }}
          />
        </div>
      )}
    </SketchDialog>
  );
}
