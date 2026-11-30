import { useState } from 'preact/hooks';
import { unlockSessionWithPin } from '../../state/security.signals';
import { activeThemeSignal } from '../../styles/themes';
import { ThemeMascotDoodle } from '../sketchy/ThemeDoodles';
import { PinPadField } from './PinPadField';

export function AppLockOverlay() {
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const activeTheme = activeThemeSignal.value;

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    if (pin.length < 4) {
      setErrorMsg('PIN minimal terdiri dari 4 angka.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const ok = await unlockSessionWithPin(pin);
      if (!ok) {
        setErrorMsg('PIN tidak cocok. Coba periksa kembali angka PIN Anda.');
        setPin('');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <main
      style={{
        minBlockSize: '100dvh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.25rem'
      }}
    >
      <section class="sketch-card sketch-card--taped" style={{ inlineSize: 'min(100%, 24rem)', textAlign: 'center', padding: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBlockEnd: '0.3rem' }}>
          <ThemeMascotDoodle theme={activeTheme} size={86} />
        </div>

        <h1 style={{ fontSize: '1.85rem', marginBlockEnd: '0.9rem' }}>Buku Kas Terkunci</h1>

        <form onSubmit={handleSubmit} style={{ textAlign: 'left' }}>
          <PinPadField
            label="PIN"
            value={pin}
            onChange={(val) => {
              setPin(val);
              if (errorMsg) setErrorMsg(null);
            }}
          />

          {errorMsg && (
            <p
              role="alert"
              style={{
                color: 'var(--danger-ink)',
                background: 'var(--danger-bg)',
                border: '1.5px solid var(--danger-ink)',
                borderRadius: '10px',
                padding: '0.4rem 0.6rem',
                fontSize: '0.82rem',
                marginBlockEnd: '0.85rem'
              }}
            >
              {errorMsg}
            </p>
          )}

          <button type="submit" class="sketch-btn sketch-btn--mint" style={{ inlineSize: '100%' }} disabled={busy}>
            {busy ? '…' : 'Buka'}
          </button>
        </form>
      </section>
    </main>
  );
}
