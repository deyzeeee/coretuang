import { ChevronLeft, ChevronRight, CloudUpload, Lock, WifiOff } from 'lucide-preact';
import {
  activeTabSignal,
  changeSelectedMonth,
  isOnlineSignal,
  pendingSyncCountComputed,
  selectedYearMonthSignal,
  showToast,
  syncConfigSignal
} from '../../state/finance.signals';
import { lockSessionNow, vaultStatusSignal } from '../../state/security.signals';
import { activeThemeSignal } from '../../styles/themes';
import { formatYearMonthId } from '../../services/temporal-helpers';
import { ThemeBrandEmblem } from '../sketchy/ThemeDoodles';
import { ThemePickerPopover } from '../sketchy/ThemePickerPopover';

export function TopPaperHeader() {
  const ym = selectedYearMonthSignal.value;
  const online = isOnlineSignal.value;
  const pendingCount = pendingSyncCountComputed.value;
  const hasConnectedSheet = Boolean(syncConfigSignal.value.spreadsheetId);
  const hasPin = vaultStatusSignal.value.hasPin;
  const activeTheme = activeThemeSignal.value;

  return (
    <header
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.6rem',
        paddingBlock: '0.35rem 0.85rem',
        borderBlockEnd: '2px dashed var(--paper-ruled)',
        marginBlockEnd: '1rem'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
        <ThemeBrandEmblem theme={activeTheme} size={30} />
        <span
          style={{
            fontFamily: 'var(--font-hand)',
            fontSize: '1.6rem',
            fontWeight: 700,
            lineHeight: 1
          }}
        >
          <span class="stabilo-mark" style={{ '--mark-color': 'var(--theme-accent)' } as Record<string, string>}>
            CoretUang
          </span>
        </span>

        {!online ? (
          <span class="stabilo-badge stabilo-bg-peach" aria-label="Mode tanpa internet">
            <WifiOff size={14} aria-hidden="true" />
          </span>
        ) : hasConnectedSheet && pendingCount > 0 ? (
          <button
            type="button"
            class="stabilo-badge stabilo-bg-sky"
            style={{ cursor: 'pointer' }}
            onClick={() => {
              activeTabSignal.value = 'settings';
            }}
            aria-label={`${pendingCount} catatan belum disinkronkan ke Google Sheets`}
          >
            <CloudUpload size={14} aria-hidden="true" />
            <span class="tabular-nums">{pendingCount}</span>
          </button>
        ) : null}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.38rem' }}>
        <button
          type="button"
          class="sketch-icon-btn"
          onClick={() => void changeSelectedMonth(-1)}
          aria-label="Bulan sebelumnya"
        >
          <ChevronLeft size={18} strokeWidth={2.4} aria-hidden="true" />
        </button>

        <span
          style={{
            fontFamily: 'var(--font-hand)',
            fontSize: '1.15rem',
            fontWeight: 700,
            minInlineSize: '7.1rem',
            textAlign: 'center'
          }}
        >
          {ym ? formatYearMonthId(ym) : '...'}
        </span>

        <button
          type="button"
          class="sketch-icon-btn"
          onClick={() => void changeSelectedMonth(1)}
          aria-label="Bulan berikutnya"
        >
          <ChevronRight size={18} strokeWidth={2.4} aria-hidden="true" />
        </button>

        <ThemePickerPopover />

        {hasPin && (
          <button
            type="button"
            class="sketch-icon-btn"
            onClick={() => {
              lockSessionNow();
              showToast('Buku kas dikunci', 'info');
            }}
            aria-label="Kunci buku kas"
          >
            <Lock size={17} strokeWidth={2.2} aria-hidden="true" />
          </button>
        )}
      </div>
    </header>
  );
}
