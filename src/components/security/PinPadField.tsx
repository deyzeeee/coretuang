import { useId, useState } from 'preact/hooks';
import { Eye, EyeOff } from 'lucide-preact';

interface PinPadFieldProps {
  label: string;
  value: string;
  onChange: (nextPin: string) => void;
  required?: boolean;
  hint?: string;
}

export function PinPadField({ label, value, onChange, required = true, hint }: PinPadFieldProps) {
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();
  const [revealed, setRevealed] = useState(false);

  return (
    <div class="field-group" style={{ '--pin-length': String(value.length) } as Record<string, string>}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
        <label for={inputId} class="field-label">
          {label}
        </label>
        <button
          type="button"
          onClick={() => setRevealed((r) => !r)}
          aria-pressed={revealed}
          aria-label={revealed ? 'Sembunyikan angka PIN' : 'Tampilkan angka PIN'}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.25rem',
            background: 'transparent',
            border: 'none',
            color: 'var(--ink-muted)',
            fontSize: '0.78rem',
            cursor: 'pointer'
          }}
        >
          {revealed ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
          <span>{revealed ? 'Tutup' : 'Lihat'}</span>
        </button>
      </div>

      {hint && (
        <span id={hintId} class="field-hint">
          {hint}
        </span>
      )}

      {/* Single accessible numeric input (preserves leading zeros like 0412 and paste support) */}
      <input
        id={inputId}
        name="pin"
        type={revealed ? 'text' : 'password'}
        inputMode="numeric"
        pattern="\d{4,6}"
        minLength={4}
        maxLength={6}
        required={required}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellcheck={false}
        enterKeyHint="done"
        value={value}
        aria-describedby={hint ? hintId : undefined}
        data-error={errorId}
        onInput={(e) => {
          const digits = (e.currentTarget.value ?? '').replace(/\D/g, '').slice(0, 6);
          e.currentTarget.value = digits;
          onChange(digits);
        }}
        class="sketch-input tabular-nums"
        style={{ textAlign: 'center', letterSpacing: '0.35em', fontWeight: 700 }}
        placeholder="4–6 angka"
      />
      <div id={errorId} class="error-msg">
        Masukkan 4 sampai 6 angka.
      </div>
    </div>
  );
}
