import { ArrowLeftRight, ArrowRight, Receipt, Sparkles, Trash2 } from 'lucide-preact';
import type { CategoryRecord, TransactionRecord, WalletRecord } from '../../db/schema';
import { softDeleteTransaction } from '../../db/transactions.repo';
import { reloadFinanceState, showToast } from '../../state/finance.signals';
import { formatPlainDateId, formatRupiah } from '../../services/temporal-helpers';
import { activeThemeSignal } from '../../styles/themes';
import { SketchIcon } from '../sketchy/SketchIcon';
import { ThemeEmptyScene, ThemeMiniStamp } from '../sketchy/ThemeDoodles';
import { StabiloBadge } from '../sketchy/StabiloBadge';

interface TransactionDayGroupProps {
  transactions: TransactionRecord[];
  categories: CategoryRecord[];
  wallets: WalletRecord[];
  limit?: number;
}

export function TransactionDayGroup({
  transactions,
  categories,
  wallets,
  limit
}: TransactionDayGroupProps) {
  const activeTheme = activeThemeSignal.value;
  const sliced = limit ? transactions.slice(0, limit) : transactions;
  if (sliced.length === 0) {
    return (
      <div class="sketch-card sketch-card--subtle">
        <ThemeEmptyScene theme={activeTheme} label="Belum ada catatan" />
      </div>
    );
  }

  const catMap = new Map(categories.map((c) => [c.id, c]));
  const walletMap = new Map(wallets.map((w) => [w.id, w]));

  const groupedByDate = Object.groupBy(sliced, (tx) => tx.date);
  const dates = Object.keys(groupedByDate).toSorted((a, b) => b.localeCompare(a));

  const handleDelete = async (id: string) => {
    await softDeleteTransaction(id);
    await reloadFinanceState();
    showToast('Dihapus', 'info');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
      {dates.map((isoDate) => {
        const dayItems = groupedByDate[isoDate] ?? [];
        const dayExpense = dayItems.reduce(
          (acc, tx) =>
            acc +
            (tx.type === 'expense' ? tx.amount : tx.type === 'transfer' ? (tx.transferFee ?? 0) : 0),
          0
        );

        return (
          <section key={isoDate} class="sketch-card" style={{ padding: '0.85rem 0.95rem' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                gap: '0.5rem',
                paddingBlockEnd: '0.45rem',
                marginBlockEnd: '0.55rem',
                borderBlockEnd: '1.5px dashed var(--paper-ruled)'
              }}
            >
              <h3 style={{ fontSize: '1.12rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <ThemeMiniStamp theme={activeTheme} size={16} />
                <span>{formatPlainDateId(isoDate)}</span>
              </h3>
              {dayExpense > 0 && (
                <span class="tabular-nums" style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                  -{formatRupiah(dayExpense)}
                </span>
              )}
            </div>

            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {dayItems.map((tx) => {
                const cat = catMap.get(tx.categoryId);
                const fromW = walletMap.get(tx.walletId);
                const toW = tx.toWalletId ? walletMap.get(tx.toWalletId) : undefined;

                return (
                  <li
                    key={tx.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.6rem'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minInlineSize: 0 }}>
                      <span
                        class={`stabilo-bg-${tx.type === 'transfer' ? 'sky' : (cat?.stabiloColor ?? 'yellow')}`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          inlineSize: '2.1rem',
                          blockSize: '2.1rem',
                          borderRadius: '50%',
                          border: '1.5px solid var(--ink)',
                          flexShrink: 0
                        }}
                      >
                        <SketchIcon name={tx.type === 'transfer' ? 'arrow-left-right' : (cat?.icon ?? 'sticky-note')} size={16} />
                      </span>

                      <div style={{ minInlineSize: 0 }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            fontWeight: 600,
                            fontSize: '0.9rem',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{tx.note}</span>
                          {tx.source === 'ai_receipt' && <Receipt size={13} aria-hidden="true" />}
                          {tx.source === 'ai_text' && <Sparkles size={13} aria-hidden="true" />}
                        </div>

                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                          {tx.type === 'transfer' ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', fontWeight: 600 }}>
                              {fromW?.name ?? tx.walletId} <ArrowRight size={12} aria-hidden="true" /> {toW?.name ?? tx.toWalletId}
                              {tx.transferFee ? ` (+${formatRupiah(tx.transferFee)})` : ''}
                            </span>
                          ) : (
                            <span>
                              {cat?.name ?? tx.categoryId} • {fromW?.name ?? tx.walletId}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                      <StabiloBadge
                        color={tx.type === 'income' ? 'mint' : tx.type === 'transfer' ? 'sky' : 'coral'}
                      >
                        {tx.type === 'transfer' && <ArrowLeftRight size={12} aria-hidden="true" />}
                        <span class="tabular-nums">
                          {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                          {formatRupiah(tx.amount)}
                        </span>
                      </StabiloBadge>

                      <button
                        type="button"
                        onClick={() => void handleDelete(tx.id)}
                        aria-label={`Hapus ${tx.note}`}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--ink-faint)',
                          padding: '0.25rem',
                          cursor: 'pointer'
                        }}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
