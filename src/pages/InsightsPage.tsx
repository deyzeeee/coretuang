import { useState } from 'preact/hooks';
import { BookOpenText, RefreshCw, Sparkles } from 'lucide-preact';
import {
  buildLocalInsightFallback,
  generateMonthlyInsightWithAi
} from '../services/ai/monthly-insight';
import { formatRupiah, formatYearMonthId } from '../services/temporal-helpers';
import {
  categoriesSignal,
  currentInsightSignal,
  isOnlineSignal,
  monthlySummaryComputed,
  selectedYearMonthSignal,
  showToast,
  transactionsSignal
} from '../state/finance.signals';
import { resolveUsableApiKey, vaultStatusSignal } from '../state/security.signals';
import { activeThemeSignal } from '../styles/themes';
import { RoughBarComparison } from '../components/sketchy/RoughBarComparison';
import { ThemeMascotDoodle } from '../components/sketchy/ThemeDoodles';

export function InsightsPage() {
  const [busy, setBusy] = useState(false);

  const ym = selectedYearMonthSignal.value;
  const transactions = transactionsSignal.value;
  const categories = categoriesSignal.value;
  const summary = monthlySummaryComputed.value;
  const hasApiKey = vaultStatusSignal.value.hasApiKey;
  const activeTheme = activeThemeSignal.value;

  const insight =
    currentInsightSignal.value ?? buildLocalInsightFallback(transactions, categories, ym);

  const handleGenerate = async () => {
    setBusy(true);
    try {
      const apiKey = isOnlineSignal.value ? await resolveUsableApiKey() : null;
      const updated = await generateMonthlyInsightWithAi(transactions, categories, ym, apiKey);
      currentInsightSignal.value = updated;
      showToast('Diperbarui', 'good');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat insight', 'warn');
    } finally {
      setBusy(false);
    }
  };

  const budgetedCategories = summary.byCategory.filter((c) => c.monthlyBudget && c.monthlyBudget > 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.05rem' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem' }}>
        <h1 id="page-main-heading" tabIndex={-1} style={{ fontSize: '1.6rem' }}>
          {ym ? formatYearMonthId(ym) : 'Insight'}
        </h1>

        <button
          type="button"
          class="sketch-btn sketch-btn--yellow"
          onClick={() => void handleGenerate()}
          disabled={busy}
        >
          {busy ? <RefreshCw size={16} aria-hidden="true" /> : <Sparkles size={16} aria-hidden="true" />}
          <span>{busy ? '…' : hasApiKey ? 'Analisis AI' : 'Segarkan'}</span>
        </button>
      </div>

      {/* Narrative Insight Card with Theme Mascot */}
      <section class="sketch-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBlockEnd: '0.85rem' }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontFamily: 'var(--font-hand)', fontSize: '1.25rem', fontWeight: 700, marginBlockEnd: '0.3rem' }}>
              <BookOpenText size={17} aria-hidden="true" />
              <span class="stabilo-mark" style={{ '--mark-color': 'var(--theme-accent)' } as Record<string, string>}>
                Ringkasan
              </span>
            </div>
            <p style={{ margin: 0, fontSize: '0.92rem', lineHeight: 1.55 }}>
              {insight.summaryText}
            </p>
          </div>
          <div style={{ flexShrink: 0 }}>
            <ThemeMascotDoodle theme={activeTheme} size={64} />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: '0.55rem' }}>
          {insight.highlights.map((h, i) => {
            const bg =
              h.tone === 'good'
                ? 'stabilo-bg-mint'
                : h.tone === 'warn'
                  ? 'stabilo-bg-coral'
                  : 'stabilo-bg-sky';
            return (
              <div
                key={i}
                class={bg}
                style={{
                  border: '1.5px solid var(--ink)',
                  borderRadius: '14px 6px 13px 7px',
                  padding: '0.5rem 0.65rem'
                }}
              >
                <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                  {h.label}
                </div>
                <div class="tabular-nums" style={{ fontFamily: 'var(--font-hand)', fontSize: '1.18rem', fontWeight: 700 }}>
                  {h.value}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Generative Rough.js Comparison Bar Chart */}
      <section class="sketch-card">
        <h2 style={{ fontSize: '1.25rem', marginBlockEnd: '0.6rem' }}>
          Kategori
        </h2>
        <RoughBarComparison spec={insight.chartSpec} />
      </section>

      {/* Envelope Budget Progress */}
      {budgetedCategories.length > 0 && (
        <section class="sketch-card">
          <h2 style={{ fontSize: '1.25rem', marginBlockEnd: '0.6rem' }}>
            Anggaran
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            {budgetedCategories.map((cat) => {
              const budget = cat.monthlyBudget ?? 1;
              const pct = Math.min(100, Math.round((cat.amount / budget) * 100));
              const barColor =
                cat.amount > budget
                  ? 'var(--stabilo-coral)'
                  : pct >= 80
                    ? 'var(--stabilo-yellow)'
                    : 'var(--stabilo-mint)';
              return (
                <div key={cat.categoryId}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBlockEnd: '0.2rem' }}>
                    <span style={{ fontWeight: 600 }}>{cat.name}</span>
                    <span class="tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                      {formatRupiah(cat.amount)} / {formatRupiah(budget)}
                    </span>
                  </div>
                  <div
                    style={{
                      blockSize: '14px',
                      border: '1.5px solid var(--ink)',
                      borderRadius: '10px',
                      background: 'var(--paper-subtle)',
                      overflow: 'hidden'
                    }}
                  >
                    <div
                      style={{
                        inlineSize: `${pct}%`,
                        blockSize: '100%',
                        background: barColor,
                        borderInlineEnd: pct > 0 && pct < 100 ? '1.5px solid var(--ink)' : 'none'
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
