import { useEffect, useRef } from 'preact/hooks';
import rough from 'roughjs';
import type { MonthlyInsightRecord, StabiloColor } from '../../db/schema';
import { formatRupiah } from '../../services/temporal-helpers';
import { activeThemeSignal } from '../../styles/themes';
import { ThemeEmptyScene } from './ThemeDoodles';

const STABILO_HEX: Record<StabiloColor, string> = {
  yellow: '#FACC15',
  mint: '#34D399',
  peach: '#FB923C',
  coral: '#FB7185',
  lavender: '#C084FC',
  sky: '#38BDF8'
};

interface RoughBarComparisonProps {
  spec: MonthlyInsightRecord['chartSpec'];
}

export function RoughBarComparison({ spec }: RoughBarComparisonProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const activeTheme = activeThemeSignal.value;

  useEffect(() => {
    const draw = () => {
      const canvas = canvasRef.current;
      const wrapper = wrapperRef.current;
      if (!canvas || !wrapper) return;

      const items = spec.items;
      if (items.length === 0) return;

      const rootStyles = getComputedStyle(document.documentElement);
      const inkColor = rootStyles.getPropertyValue('--ink').trim() || '#2B2A27';
      const mutedColor = rootStyles.getPropertyValue('--ink-muted').trim() || '#625D52';

      const cssWidth = Math.max(260, wrapper.clientWidth);
      const rowBlock = spec.kind === 'month_comparison' ? 52 : 38;
      const cssHeight = items.length * rowBlock + 18;
      const dpr = window.devicePixelRatio || 1;

      canvas.width = Math.round(cssWidth * dpr);
      canvas.height = Math.round(cssHeight * dpr);
      canvas.style.height = `${cssHeight}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cssWidth, cssHeight);

      const rc = rough.canvas(canvas);
      const maxVal = Math.max(
        10_000,
        ...items.flatMap((i) => [i.amount, i.prevAmount ?? 0])
      );

      const labelWidth = Math.min(130, Math.round(cssWidth * 0.34));
      const valuePad = 92;
      const maxBarWidth = Math.max(50, cssWidth - labelWidth - valuePad);

      items.forEach((item, idx) => {
        const yTop = 10 + idx * rowBlock;

        ctx.fillStyle = inkColor;
        ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.textBaseline = 'middle';
        const shortLabel = item.label.length > 15 ? `${item.label.slice(0, 14)}…` : item.label;
        ctx.fillText(shortLabel, 4, yTop + 12);

        const barW = Math.max(10, (item.amount / maxVal) * maxBarWidth);
        rc.rectangle(labelWidth, yTop, barW, 20, {
          seed: (idx + 1) * 29,
          roughness: 1.3,
          stroke: inkColor,
          strokeWidth: 1.5,
          fill: STABILO_HEX[item.color] ?? '#FACC15',
          fillStyle: activeTheme === 'ocean' ? 'zigzag-line' : 'hachure',
          fillWeight: 2,
          hachureGap: 5.5
        });

        ctx.fillStyle = inkColor;
        ctx.font = '700 12px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText(formatRupiah(item.amount), labelWidth + barW + 8, yTop + 11);

        if (spec.kind === 'month_comparison' && (item.prevAmount ?? 0) > 0) {
          const prevW = Math.max(8, ((item.prevAmount ?? 0) / maxVal) * maxBarWidth);
          rc.rectangle(labelWidth, yTop + 24, prevW, 12, {
            seed: (idx + 1) * 43,
            roughness: 1.2,
            stroke: mutedColor,
            strokeWidth: 1.1,
            fill: '#D6CEBC',
            fillStyle: 'cross-hatch',
            hachureGap: 6
          });
          ctx.fillStyle = mutedColor;
          ctx.font = '500 11px "Plus Jakarta Sans", system-ui, sans-serif';
          ctx.fillText(`Lalu: ${formatRupiah(item.prevAmount ?? 0)}`, labelWidth + prevW + 8, yTop + 31);
        }
      });
    };

    draw();
    const ro = new ResizeObserver(() => draw());
    if (wrapperRef.current) ro.observe(wrapperRef.current);
    return () => ro.disconnect();
  }, [spec, activeTheme]);

  if (spec.items.length === 0) {
    return <ThemeEmptyScene theme={activeTheme} label="Belum ada data kategori" />;
  }

  return (
    <div ref={wrapperRef} style={{ inlineSize: '100%' }}>
      <canvas
        ref={canvasRef}
        style={{ inlineSize: '100%', display: 'block' }}
        role="img"
        aria-label="Grafik batang sketsa rincian pengeluaran per kategori"
      />
    </div>
  );
}
