import { Plus } from 'lucide-preact';
import type { WalletWithBalance } from '../../db/wallets.repo';
import { formatRupiah } from '../../services/temporal-helpers';
import { SketchIcon } from '../sketchy/SketchIcon';

interface WalletCarouselProps {
  wallets: WalletWithBalance[];
  onAddWallet: () => void;
  onEditWallet: (wallet: WalletWithBalance) => void;
}

export function WalletCarousel({
  wallets,
  onAddWallet,
  onEditWallet
}: WalletCarouselProps) {
  return (
    <section aria-label="Daftar dompet" style={{ marginBlockEnd: '1.15rem' }}>
      <div class="wallet-carousel">
        {wallets.map((w) => (
          <button
            key={w.id}
            type="button"
            onClick={() => onEditWallet(w)}
            class={`wallet-card stabilo-bg-${w.stabiloColor}`}
            style={{ textAlign: 'left', cursor: 'pointer', color: 'var(--ink)' }}
            aria-label={`Dompet ${w.name}, saldo ${formatRupiah(w.currentBalance)}`}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.84rem', fontWeight: 700 }}>
              <SketchIcon name={w.icon} size={17} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxInlineSize: '8.2rem' }}>
                {w.name}
              </span>
            </span>
            <div class="tabular-nums" style={{ fontFamily: 'var(--font-hand)', fontSize: '1.38rem', fontWeight: 700 }}>
              {formatRupiah(w.currentBalance)}
            </div>
          </button>
        ))}

        {/* Self-explanatory visual "+ Dompet" slot card */}
        <button
          type="button"
          onClick={onAddWallet}
          aria-label="Tambah dompet baru"
          style={{
            scrollSnapAlign: 'start',
            flex: '0 0 auto',
            inlineSize: '6.8rem',
            padding: '0.8rem',
            border: '2px dashed var(--ink)',
            borderRadius: '22px 10px 20px 12px / 11px 21px 10px 22px',
            backgroundColor: 'var(--paper-card)',
            color: 'var(--ink)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.2rem',
            cursor: 'pointer'
          }}
        >
          <Plus size={22} strokeWidth={2.5} aria-hidden="true" />
          <span style={{ fontFamily: 'var(--font-hand)', fontSize: '1rem', fontWeight: 700 }}>Dompet</span>
        </button>
      </div>
    </section>
  );
}
