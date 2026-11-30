import { useEffect, useRef } from 'preact/hooks';
import { BookOpen, Home, Plus, Settings, Sparkles } from 'lucide-preact';
import { activeTabSignal, type ActiveTab } from '../../state/finance.signals';
import { activeThemeSignal } from '../../styles/themes';
import { ThemeFabCrown } from '../sketchy/ThemeDoodles';

interface IconDockProps {
  onOpenQuickEntry: () => void;
}

export function IconDock({ onOpenQuickEntry }: IconDockProps) {
  const dockRef = useRef<HTMLElement>(null);
  const current = activeTabSignal.value;
  const activeTheme = activeThemeSignal.value;

  // Fallback for browsers where CSS scroll-state container queries are not yet supported
  useEffect(() => {
    if (typeof CSS !== 'undefined' && CSS.supports?.('container-type', 'scroll-state')) {
      return;
    }
    const bar = dockRef.current;
    if (!bar) return;
    let lastY = window.scrollY;

    const onScroll = () => {
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const y = Math.max(0, Math.min(window.scrollY, maxScroll));
      if (y === lastY) return;
      bar.classList.toggle('is-hidden', y > lastY && y > 72);
      lastY = y;
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const switchTab = (next: ActiveTab) => {
    if (next === activeTabSignal.value) return;

    const applyUpdate = () => {
      activeTabSignal.value = next;
    };

    const docWithVT = document as Document & {
      startViewTransition?: (cb: () => void) => { finished: Promise<void> };
    };

    if (!docWithVT.startViewTransition) {
      applyUpdate();
      requestAnimationFrame(() => {
        document.getElementById('page-main-heading')?.focus();
      });
      return;
    }

    const transition = docWithVT.startViewTransition(() => {
      applyUpdate();
    });
    transition.finished.finally(() => {
      document.getElementById('page-main-heading')?.focus();
    });
  };

  return (
    <nav ref={dockRef} class="icon-dock" aria-label="Navigasi utama">
      <div class="icon-dock__bar">
        <button
          type="button"
          class="dock-item"
          aria-current={current === 'home' ? 'page' : undefined}
          onClick={() => switchTab('home')}
        >
          <Home size={19} strokeWidth={2.25} aria-hidden="true" />
          <span>Beranda</span>
        </button>

        <button
          type="button"
          class="dock-item"
          aria-current={current === 'ledger' ? 'page' : undefined}
          onClick={() => switchTab('ledger')}
        >
          <BookOpen size={19} strokeWidth={2.25} aria-hidden="true" />
          <span>Buku Kas</span>
        </button>

        <button
          type="button"
          class="dock-fab"
          onClick={onOpenQuickEntry}
          aria-label="Catat transaksi baru atau scan struk AI"
        >
          <ThemeFabCrown theme={activeTheme} />
          <Plus size={25} strokeWidth={2.7} aria-hidden="true" />
        </button>

        <button
          type="button"
          class="dock-item"
          aria-current={current === 'insights' ? 'page' : undefined}
          onClick={() => switchTab('insights')}
        >
          <Sparkles size={19} strokeWidth={2.25} aria-hidden="true" />
          <span>Insight AI</span>
        </button>

        <button
          type="button"
          class="dock-item"
          aria-current={current === 'settings' ? 'page' : undefined}
          onClick={() => switchTab('settings')}
        >
          <Settings size={19} strokeWidth={2.25} aria-hidden="true" />
          <span>Setelan</span>
        </button>
      </div>
    </nav>
  );
}
