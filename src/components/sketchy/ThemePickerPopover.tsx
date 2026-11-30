import { useId } from 'preact/hooks';
import { Palette } from 'lucide-preact';
import { activeThemeSignal, applySketchTheme, SKETCH_THEMES } from '../../styles/themes';
import { ThemeMascotDoodle } from './ThemeDoodles';

export function ThemePickerPopover() {
  const popoverId = useId();
  const current = activeThemeSignal.value;

  const triggerProps = { popovertarget: popoverId } as Record<string, unknown>;
  const popoverProps = { popover: 'auto' } as Record<string, unknown>;

  return (
    <>
      <button
        type="button"
        class="sketch-icon-btn"
        style={{ backgroundColor: 'var(--theme-accent)' }}
        aria-label="Pilih tema ilustrasi buku kas"
        {...triggerProps}
      >
        <Palette size={18} strokeWidth={2.3} aria-hidden="true" />
      </button>

      <div id={popoverId} class="sketch-popover" style={{ inlineSize: 'min(90dvw, 19.5rem)' }} {...popoverProps}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '0.6rem'
          }}
        >
          {SKETCH_THEMES.map((t) => {
            const selected = current === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => applySketchTheme(t.id)}
                aria-pressed={selected}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.2rem',
                  padding: '0.55rem 0.4rem',
                  backgroundColor: t.swatchBg,
                  border: selected ? '2.5px solid var(--ink)' : '1.5px dashed var(--ink-faint)',
                  borderRadius: '16px 8px 15px 9px',
                  boxShadow: selected ? '2px 3px 0 var(--ink)' : 'none',
                  cursor: 'pointer',
                  color: 'var(--ink)'
                }}
              >
                <ThemeMascotDoodle theme={t.id} size={52} />
                <span style={{ fontFamily: 'var(--font-hand)', fontSize: '1.05rem', fontWeight: 700 }}>
                  {t.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
