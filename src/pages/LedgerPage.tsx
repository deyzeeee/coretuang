import { useId, useState } from 'preact/hooks';
import { Filter, Search } from 'lucide-preact';
import type { TransactionType } from '../db/schema';
import {
  categoriesSignal,
  selectedYearMonthSignal,
  transactionsSignal,
  walletsSignal
} from '../state/finance.signals';
import { formatYearMonthId } from '../services/temporal-helpers';
import { TransactionDayGroup } from '../components/transactions/TransactionDayGroup';

export function LedgerPage() {
  const searchInputId = useId();
  const popoverId = useId();

  const [query, setQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | TransactionType>('all');
  const [filterWalletId, setFilterWalletId] = useState<string>('all');

  const ym = selectedYearMonthSignal.value;
  const categories = categoriesSignal.value;
  const wallets = walletsSignal.value;

  const filtered = transactionsSignal.value.filter((tx) => {
    if (tx.yearMonth !== ym) return false;
    if (filterType !== 'all' && tx.type !== filterType) return false;
    if (filterWalletId !== 'all' && tx.walletId !== filterWalletId && tx.toWalletId !== filterWalletId) {
      return false;
    }
    if (query.trim()) {
      const q = query.toLowerCase();
      const catName = categories.find((c) => c.id === tx.categoryId)?.name.toLowerCase() ?? '';
      const matchNote = tx.note.toLowerCase().includes(q);
      const matchMerchant = (tx.merchant ?? '').toLowerCase().includes(q);
      if (!matchNote && !matchMerchant && !catName.includes(q)) return false;
    }
    return true;
  });

  const activeFilterCount = (filterType !== 'all' ? 1 : 0) + (filterWalletId !== 'all' ? 1 : 0);
  const popoverTriggerProps = { popovertarget: popoverId } as Record<string, unknown>;
  const popoverContentProps = { popover: 'auto' } as Record<string, unknown>;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBlockEnd: '0.85rem' }}>
        <h1 id="page-main-heading" tabIndex={-1} style={{ fontSize: '1.65rem' }}>
          Buku Kas {ym ? formatYearMonthId(ym) : ''}
        </h1>
        <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
          {filtered.length} catatan
        </span>
      </div>

      {/* Semantic <search> landmark + native [popover] for secondary filters */}
      <search style={{ marginBlockEnd: '1rem' }}>
        <form
          onSubmit={(e) => e.preventDefault()}
          style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}
        >
          <div style={{ position: 'relative', flex: 1 }}>
            <label for={searchInputId} class="visually-hidden">
              Cari transaksi di bulan ini
            </label>
            <Search
              size={16}
              aria-hidden="true"
              style={{ position: 'absolute', insetInlineStart: '0.75rem', insetBlockStart: '0.9rem', color: 'var(--ink-muted)' }}
            />
            <input
              id={searchInputId}
              type="search"
              autoCorrect="off"
              autoCapitalize="none"
              spellcheck={false}
              value={query}
              onInput={(e) => setQuery(e.currentTarget.value)}
              placeholder="Cari kopi, bensin, toko…"
              class="sketch-input"
              style={{ paddingInlineStart: '2.2rem', fontSize: '0.92rem' }}
            />
          </div>

          <button
            type="button"
            class={`sketch-btn ${activeFilterCount > 0 ? 'sketch-btn--yellow' : ''}`}
            {...popoverTriggerProps}
          >
            <Filter size={16} aria-hidden="true" />
            Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </button>

          <div id={popoverId} class="sketch-popover" {...popoverContentProps}>
            <div style={{ fontFamily: 'var(--font-hand)', fontSize: '1.25rem', fontWeight: 700, marginBlockEnd: '0.6rem' }}>
              Saring Buku Kas
            </div>

            <div class="field-group">
              <label class="field-label" for="ledger-type-select">
                Tipe Transaksi
              </label>
              <select
                id="ledger-type-select"
                value={filterType}
                onChange={(e) => setFilterType(e.currentTarget.value as 'all' | TransactionType)}
                class="sketch-select"
              >
                <option value="all">Semua Tipe</option>
                <option value="expense">Pengeluaran Saja</option>
                <option value="income">Pemasukan Saja</option>
                <option value="transfer">Transfer Antar-Dompet</option>
              </select>
            </div>

            <div class="field-group">
              <label class="field-label" for="ledger-wallet-select">
                Dompet / Rekening
              </label>
              <select
                id="ledger-wallet-select"
                value={filterWalletId}
                onChange={(e) => setFilterWalletId(e.currentTarget.value)}
                class="sketch-select"
              >
                <option value="all">Semua Dompet</option>
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            {activeFilterCount > 0 && (
              <button
                type="button"
                class="sketch-btn sketch-btn--peach"
                style={{ inlineSize: '100%' }}
                onClick={() => {
                  setFilterType('all');
                  setFilterWalletId('all');
                }}
              >
                Reset Filter
              </button>
            )}
          </div>
        </form>
      </search>

      <TransactionDayGroup transactions={filtered} categories={categories} wallets={wallets} />
    </div>
  );
}
