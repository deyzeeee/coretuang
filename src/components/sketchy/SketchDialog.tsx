import type { ComponentChildren } from 'preact';
import { useEffect, useId, useRef } from 'preact/hooks';
import { X } from 'lucide-preact';
import { activeThemeSignal } from '../../styles/themes';
import { ThemeMiniStamp } from './ThemeDoodles';

interface SketchDialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ComponentChildren;
}

export function SketchDialog({ open, title, onClose, children }: SketchDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      onClose();
    };
    dialog.addEventListener('close', handleClose);

    // Mandatory fallback for browsers without native <dialog closedby="any"> support (e.g. Safari)
    let cleanupBackdropFallback: (() => void) | undefined;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const handleBackdropClick = (event: MouseEvent) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const isDialogContent =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (!isDialogContent) {
          dialog.close();
        }
      };
      dialog.addEventListener('click', handleBackdropClick);
      cleanupBackdropFallback = () => dialog.removeEventListener('click', handleBackdropClick);
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      cleanupBackdropFallback?.();
    };
  }, [onClose]);

  const closedByProps = { closedby: 'any' } as Record<string, unknown>;
  const activeTheme = activeThemeSignal.value;

  return (
    <dialog ref={dialogRef} class="sketch-dialog" aria-labelledby={titleId} {...closedByProps}>
      <div
        aria-hidden="true"
        style={{
          inlineSize: '4.6rem',
          blockSize: '0.85rem',
          margin: '-0.55rem auto 0.55rem auto',
          background: 'var(--theme-tape)',
          border: '1.5px solid var(--ink)',
          borderRadius: '3px',
          transform: 'rotate(-1.5deg)'
        }}
      />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBlockEnd: '0.85rem' }}>
        <h2 id={titleId} style={{ fontSize: '1.45rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <ThemeMiniStamp theme={activeTheme} size={20} />
          <span class="stabilo-mark" style={{ '--mark-color': 'var(--theme-accent)' } as Record<string, string>}>{title}</span>
        </h2>
        <button type="button" class="sketch-icon-btn" onClick={() => dialogRef.current?.close()} aria-label="Tutup dialog">
          <X size={18} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
