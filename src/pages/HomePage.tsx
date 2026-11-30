import { useId, useState } from 'preact/hooks';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Camera,
  SendHorizontal,
  Sparkles
} from 'lucide-preact';
import type { TransactionType } from '../db/schema';
import { addTransaction } from '../db/transactions.repo';
import type { WalletWithBalance } from '../db/wallets.repo';
import { parseNaturalTransactionOffline, parseNaturalTransactionsWithGemini } from '../services/ai/nlp-parser';
import { formatRupiah } from '../services/temporal-helpers';
import {
  activeTabSignal,
  categoriesSignal,
  isOnlineSignal,
  monthlySummaryComputed,
  reloadFinanceState,
  selectedYearMonthSignal,
  showToast,
  totalNetWorthComputed,
  transactionsSignal,
  walletsSignal,
  walletsWithBalanceComputed
} from '../state/finance.signals';
import { resolveUsableApiKey } from '../state/security.signals';
import { activeThemeSignal } from '../styles/themes';
import type { QuickEntryMode } from '../components/transactions/QuickEntryDialog';
import { RoughDonutChart } from '../components/sketchy/RoughDonutChart';
import { ThemeMascotDoodle, ThemeMiniStamp } from '../components/sketchy/ThemeDoodles';
import { StabiloBadge } from '../components/sketchy/StabiloBadge';
import { TransactionDayGroup } from '../components/transactions/TransactionDayGroup';
import { WalletCarousel } from '../components/wallets/WalletCarousel';
import { WalletFormDialog } from '../components/wallets/WalletFormDialog';

interface HomePageProps {
  onOpenEntry: (mode: QuickEntryMode, txType?: TransactionType) => void;
}

export function HomePage({ onOpenEntry }: HomePageProps) {
  const quickId = useId();
  const [quickText, setQuickText] = useState('');
  const [quickBusy, setQuickBusy] = useState(false);

  const [walletDialogOpen, setWalletDialogOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<WalletWithBalance | null>(null);

  const activeTheme = activeThemeSignal.value;
  const totalNetWorth = totalNetWorthComputed.value;
  const walletsWithBalance = walletsWithBalanceComputed.value;
  const summary = monthlySummaryComputed.value;
  const categories = categoriesSignal.value;
  const wallets = walletsSignal.value;
  const ym = selectedYearMonthSignal.value;
  const monthTransactions = transactionsSignal.value.filter((tx) => tx.yearMonth === ym);

  const handleQuickNaturalAdd = async (e: Event) => {
    e.preventDefault();
    if (!quickText.trim()) return;
    setQuickBusy(true);
    try {
      const apiKey = await resolveUsableApiKey();
      if (apiKey && isOnlineSignal.value) {
        const aiItems = await parseNaturalTransactionsWithGemini(quickText, apiKey, categories, wallets);
        if (aiItems.length > 0) {
          for (const d of aiItems) {
            await addTransaction({ ...d, source: 'ai_text' });
          }
          setQuickText('');
          await reloadFinanceState();
          showToast('Tersimpan', 'good');
          return;
        }
      }

      const offlineDraft = parseNaturalTransactionOffline(quickText, categories, wallets);
      if (!offlineDraft) {
        showToast('Contoh: kopi 25rb QRIS', 'warn');
        return;
      }
      await addTransaction({ ...offlineDraft, source: 'ai_text' });
      setQuickText('');
      await reloadFinanceState();
      showToast('Tersimpan', 'good');
    } catch {
      const fallback = parseNaturalTransactionOffline(quickText, categories, wallets);
      if (fallback) {
        await addTransaction({ ...fallback, source: 'ai_text' });
        setQuickText('');
        await reloadFinanceState();
        showToast('Tersimpan', 'good');
      } else {
        showToast('Gagal membaca nominal', 'warn');
      }
    } finally {
      setQuickBusy(false);
    }
  };

  return (
    <div>
      <h1 id="page-main-heading" tabIndex={-1} class="sr-only-heading">
        Beranda
      </h1>

      {/* Hero Card with Animal / Nature Hand-Drawn Mascot & Washi Tape */}
      <section
        class="sketch-card sketch-card--taped"
        style={{
          marginBlockStart: '0.35rem',
          marginBlockEnd: '0.9rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem'
        }}
      >
        <div style={{ minInlineSize: 0 }}>
          <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
            Total Saldo
          </div>
          <div
            class="tabular-nums"
            style={{
              fontFamily: 'var(--font-hand)',
              fontSize: '2.2rem',
              fontWeight: 700,
              marginBlock: '0.05rem 0.6rem'
            }}
          >
            <span class="stabilo-mark" style={{ '--mark-color': 'var(--theme-accent)' } as Record<string, string>}>
              {formatRupiah(totalNetWorth)}
            </span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
            <StabiloBadge color="mint">
              <ArrowDownLeft size={14} strokeWidth={2.5} aria-hidden="true" />
              <span class="tabular-nums">{formatRupiah(summary.totalIncome)}</span>
            </StabiloBadge>
            <StabiloBadge color="coral">
              <ArrowUpRight size={14} strokeWidth={2.5} aria-hidden="true" />
              <span class="tabular-nums">{formatRupiah(summary.totalExpense)}</span>
            </StabiloBadge>
          </div>
        </div>

        <div style={{ flexShrink: 0 }}>
          <ThemeMascotDoodle theme={activeTheme} size={84} />
        </div>
      </section>

      {/* Self-explanatory 4-Button Visual Workflow Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '0.45rem',
          marginBlockEnd: '0.9rem'
        }}
      >
        <button
          type="button"
          class="sketch-btn sketch-btn--coral"
          style={{ flexDirection: 'column', gap: '0.1rem', padding: '0.45rem 0.3rem', fontSize: '0.95rem' }}
          onClick={() => onOpenEntry('manual', 'expense')}
        >
          <ArrowUpRight size={19} strokeWidth={2.4} aria-hidden="true" />
          <span>Keluar</span>
        </button>

        <button
          type="button"
          class="sketch-btn sketch-btn--mint"
          style={{ flexDirection: 'column', gap: '0.1rem', padding: '0.45rem 0.3rem', fontSize: '0.95rem' }}
          onClick={() => onOpenEntry('manual', 'income')}
        >
          <ArrowDownLeft size={19} strokeWidth={2.4} aria-hidden="true" />
          <span>Masuk</span>
        </button>

        <button
          type="button"
          class="sketch-btn sketch-btn--sky"
          style={{ flexDirection: 'column', gap: '0.1rem', padding: '0.45rem 0.3rem', fontSize: '0.95rem' }}
          onClick={() => onOpenEntry('manual', 'transfer')}
          disabled={wallets.length < 2}
        >
          <ArrowLeftRight size={19} strokeWidth={2.4} aria-hidden="true" />
          <span>Pindah</span>
        </button>

        <button
          type="button"
          class="sketch-btn sketch-btn--lavender"
          style={{ flexDirection: 'column', gap: '0.1rem', padding: '0.45rem 0.3rem', fontSize: '0.95rem' }}
          onClick={() => onOpenEntry('ai_receipt', 'expense')}
        >
          <Camera size={19} strokeWidth={2.4} aria-hidden="true" />
          <span>Struk</span>
        </button>
      </div>

      {/* Quick 1-Line Natural Entry */}
      <form
        onSubmit={handleQuickNaturalAdd}
        style={{ display: 'flex', gap: '0.45rem', marginBlockEnd: '1.1rem', alignItems: 'center' }}
      >
        <div style={{ position: 'relative', flex: 1 }}>
          <label for={quickId} class="visually-hidden">
            Ketik transaksi cepat
          </label>
          <Sparkles
            size={16}
            aria-hidden="true"
            style={{ position: 'absolute', insetInlineStart: '0.75rem', insetBlockStart: '0.9rem', color: 'var(--ink-muted)' }}
          />
          <input
            id={quickId}
            type="text"
            value={quickText}
            onInput={(e) => setQuickText(e.currentTarget.value)}
            placeholder="kopi 25rb QRIS..."
            class="sketch-input"
            style={{ paddingInlineStart: '2.2rem', fontSize: '0.92rem' }}
          />
        </div>
        <button
          type="submit"
          class="sketch-btn sketch-btn--yellow"
          disabled={quickBusy}
          aria-label="Kirim catatan cepat"
          style={{ paddingInline: '0.85rem', flexShrink: 0 }}
        >
          <SendHorizontal size={18} strokeWidth={2.3} aria-hidden="true" />
        </button>
      </form>

      {/* Custom Wallets Carousel (includes visual + Dompet card) */}
      <WalletCarousel
        wallets={walletsWithBalance}
        onAddWallet={() => {
          setEditingWallet(null);
          setWalletDialogOpen(true);
        }}
        onEditWallet={(w) => {
          setEditingWallet(w);
          setWalletDialogOpen(true);
        }}
      />

      {/* Sketchy Donut Breakdown */}
      <section class="sketch-card" style={{ marginBlockEnd: '1.15rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBlockEnd: '0.55rem' }}>
          <h2 style={{ fontSize: '1.25rem', display: 'inline-flex', alignItems: 'center', gap: '0.38rem' }}>
            <ThemeMiniStamp theme={activeTheme} size={18} />
            <span>Pengeluaran</span>
          </h2>
          <button
            type="button"
            onClick={() => {
              activeTabSignal.value = 'insights';
            }}
            class="stabilo-badge stabilo-bg-yellow"
            style={{ cursor: 'pointer' }}
            aria-label="Buka grafik insight lengkap"
          >
            <span>Detail</span>
            <ArrowRight size={13} aria-hidden="true" />
          </button>
        </div>

        <RoughDonutChart items={summary.byCategory} totalExpense={summary.totalExpense} />
      </section>

      {/* Recent Transactions */}
      <section aria-labelledby="recent-heading">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBlockEnd: '0.5rem' }}>
          <h2 id="recent-heading" style={{ fontSize: '1.25rem' }}>
            Terbaru
          </h2>
          {monthTransactions.length > 5 && (
            <button
              type="button"
              onClick={() => {
                activeTabSignal.value = 'ledger';
              }}
              class="stabilo-badge"
              style={{ cursor: 'pointer' }}
            >
              <span>Semua ({monthTransactions.length})</span>
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          )}
        </div>

        <TransactionDayGroup
          transactions={monthTransactions}
          categories={categories}
          wallets={wallets}
          limit={5}
        />
      </section>

      <WalletFormDialog
        open={walletDialogOpen}
        editingWallet={editingWallet}
        canArchive={walletsWithBalance.length > 1}
        onClose={() => setWalletDialogOpen(false)}
      />
    </div>
  );
}
