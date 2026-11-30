import { useEffect, useId, useState } from 'preact/hooks';
import { Archive, Check } from 'lucide-preact';
import type { StabiloColor, WalletKind } from '../../db/schema';
import { createWallet, updateWallet, type WalletWithBalance } from '../../db/wallets.repo';
import { reloadFinanceState, showToast } from '../../state/finance.signals';
import { SketchDialog } from '../sketchy/SketchDialog';
import { SketchIcon, WALLET_ICON_OPTIONS } from '../sketchy/SketchIcon';

const COLOR_CHOICES: Array<{ id: StabiloColor; label: string }> = [
  { id: 'yellow', label: 'Kuning' },
  { id: 'mint', label: 'Mint' },
  { id: 'sky', label: 'Biru' },
  { id: 'peach', label: 'Persik' },
  { id: 'lavender', label: 'Ungu' },
  { id: 'coral', label: 'Koral' }
];

interface WalletFormDialogProps {
  open: boolean;
  editingWallet: WalletWithBalance | null;
  canArchive: boolean;
  onClose: () => void;
}

export function WalletFormDialog({ open, editingWallet, canArchive, onClose }: WalletFormDialogProps) {
  const nameId = useId();
  const kindId = useId();
  const balId = useId();

  const [name, setName] = useState('');
  const [kind, setKind] = useState<WalletKind>('cash');
  const [icon, setIcon] = useState<string>('wallet');
  const [color, setColor] = useState<StabiloColor>('yellow');
  const [initialBalance, setInitialBalance] = useState('0');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editingWallet) {
      setName(editingWallet.name);
      setKind(editingWallet.kind);
      setIcon(editingWallet.icon);
      setColor(editingWallet.stabiloColor);
      setInitialBalance(String(editingWallet.initialBalance));
    } else {
      setName('');
      setKind('ewallet');
      setIcon('wallet');
      setColor('mint');
      setInitialBalance('0');
    }
  }, [editingWallet, open]);

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const parsedBal = parseInt(initialBalance.replace(/[^\d-]/g, ''), 10) || 0;
      if (editingWallet) {
        await updateWallet(editingWallet.id, {
          name,
          kind,
          icon,
          stabiloColor: color,
          initialBalance: parsedBal
        });
        showToast(`Dompet "${name.trim()}" disimpan`, 'good');
      } else {
        await createWallet({
          name,
          kind,
          icon,
          stabiloColor: color,
          initialBalance: parsedBal
        });
        showToast(`Dompet "${name.trim()}" dibuat`, 'good');
      }
      await reloadFinanceState();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!editingWallet || !canArchive) return;
    await updateWallet(editingWallet.id, { isArchived: true });
    await reloadFinanceState();
    showToast(`Dompet "${editingWallet.name}" diarsipkan`, 'info');
    onClose();
  };

  return (
    <SketchDialog
      open={open}
      title={editingWallet ? 'Dompet' : 'Dompet Baru'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit}>
        <div class="field-group">
          <label for={nameId} class="field-label">
            Nama
          </label>
          <input
            id={nameId}
            name="walletName"
            type="text"
            required
            maxLength={36}
            value={name}
            onInput={(e) => setName(e.currentTarget.value)}
            placeholder="GoPay, BCA, Celengan..."
            class="sketch-input"
          />
          <div class="error-msg">Nama dompet wajib diisi.</div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
          <div class="field-group">
            <label for={kindId} class="field-label">
              Jenis
            </label>
            <select
              id={kindId}
              value={kind}
              onChange={(e) => setKind(e.currentTarget.value as WalletKind)}
              class="sketch-select"
            >
              <option value="cash">Tunai</option>
              <option value="ewallet">QRIS / E-Wallet</option>
              <option value="bank">Bank</option>
              <option value="saving">Tabungan</option>
              <option value="other">Lainnya</option>
            </select>
          </div>

          <div class="field-group">
            <label for={balId} class="field-label">
              Saldo Awal
            </label>
            <input
              id={balId}
              type="text"
              inputMode="numeric"
              value={initialBalance}
              onInput={(e) => setInitialBalance(e.currentTarget.value.replace(/[^\d-]/g, ''))}
              class="sketch-input tabular-nums"
            />
          </div>
        </div>

        <fieldset style={{ border: 'none', padding: 0, margin: '0 0 0.85rem 0' }}>
          <legend class="field-label" style={{ marginBlockEnd: '0.35rem' }}>
            Ikon
          </legend>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            {WALLET_ICON_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setIcon(opt.id)}
                class="stabilo-badge"
                style={{
                  cursor: 'pointer',
                  padding: '0.4rem 0.65rem',
                  background: icon === opt.id ? 'var(--theme-accent)' : 'var(--paper-card)',
                  boxShadow: icon === opt.id ? '1.5px 2px 0 var(--ink)' : 'none'
                }}
                aria-label={opt.label}
              >
                <SketchIcon name={opt.id} size={17} />
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset style={{ border: 'none', padding: 0, margin: '0 0 1.1rem 0' }}>
          <legend class="field-label" style={{ marginBlockEnd: '0.35rem' }}>
            Warna
          </legend>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {COLOR_CHOICES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setColor(c.id)}
                class={`stabilo-bg-${c.id}`}
                aria-label={`Warna ${c.label}`}
                aria-pressed={color === c.id}
                style={{
                  inlineSize: '2.2rem',
                  blockSize: '2.2rem',
                  borderRadius: '50%',
                  border: color === c.id ? '2.5px solid var(--ink)' : '1.5px solid var(--ink)',
                  boxShadow: color === c.id ? '2px 2px 0 var(--ink)' : 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: 'var(--ink)'
                }}
              >
                {color === c.id && <Check size={15} strokeWidth={2.8} aria-hidden="true" />}
              </button>
            ))}
          </div>
        </fieldset>

        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.6rem', flexWrap: 'wrap' }}>
          {editingWallet && canArchive ? (
            <button type="button" class="sketch-btn sketch-btn--coral" onClick={() => void handleArchive()}>
              <Archive size={17} aria-hidden="true" /> Arsip
            </button>
          ) : (
            <span />
          )}
          <button type="submit" class="sketch-btn sketch-btn--mint" disabled={saving}>
            <Check size={18} aria-hidden="true" /> Simpan
          </button>
        </div>
      </form>
    </SketchDialog>
  );
}
