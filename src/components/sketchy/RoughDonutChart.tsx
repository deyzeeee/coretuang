import { useEffect, useRef, useState } from 'preact/hooks';
import { AlertTriangle } from 'lucide-preact';
import rough from 'roughjs';
import type { CategoryBreakdownItem } from '../../db/transactions.repo';
import type { StabiloColor } from '../../db/schema';
import { formatRupiah } from '../../services/temporal-helpers';
import { activeThemeSignal } from '../../styles/themes';
import { SketchIcon } from './SketchIcon';
import { ThemeEmptyScene } from './ThemeDoodles';

const STABILO_HEX: Record<StabiloColor, string> = {
  yellow: '#FACC15',
  mint: '#34D399',
  peach: '#FB923C',
  coral: '#FB7185',
  lavender: '#C084FC',
  sky: '#38BDF8'
};

interface RoughDonutChartProps {
  items: CategoryBreakdownItem[];
  totalExpense: number;
}

export function RoughDonutChart({ items, totalExpense }: RoughDonutChartProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const activeTheme = activeThemeSignal.value;

  const activeItem = items.find((i) => i.categoryId === selectedId) ?? items[0] ?? null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const size = 190;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    const rootStyles = getComputedStyle(document.documentElement);
    const inkColor = rootStyles.getPropertyValue('--ink').trim() || '#2B2A27';
    const cardColor = rootStyles.getPropertyValue('--paper-card').trim() || '#FFFDF8';

    const rc = rough.canvas(canvas);
    const cx = size / 2;
    const cy = size / 2;
    const outerDiameter = 156;

    if (items.length > 0 && totalExpense > 0) {
      let currentAngle = -Math.PI / 2;
      items.forEach((item, index) => {
        const sliceAngle = Math.max(0.06, (item.amount / totalExpense) * Math.PI * 2);
        const endAngle = currentAngle + sliceAngle;
        const isSelected = activeItem?.categoryId === item.categoryId;
        const diameter = isSelected ? outerDiameter + 8 : outerDiameter;

        rc.arc(cx, cy, diameter, diameter, currentAngle, endAngle, true, {
          seed: (index + 1) * 19,
          roughness: 1.35,
          bowing: 1.2,
          stroke: inkColor,
          strokeWidth: isSelected ? 2.2 : 1.6,
          fill: STABILO_HEX[item.stabiloColor] ?? '#FACC15',
          fillStyle: activeTheme === 'ocean' ? 'zigzag-line' : 'hachure',
          fillWeight: 2.2,
          hachureGap: 5.5,
          hachureAngle: -41 + index * 27
        });

        currentAngle = endAngle;
      });
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 44, 0, Math.PI * 2);
    ctx.fillStyle = cardColor;
    ctx.fill();
    ctx.restore();

    rc.circle(cx, cy, 88, {
      seed: 99,
      roughness: 1.3,
      stroke: inkColor,
      strokeWidth: 1.8
    });
  }, [items, totalExpense, activeItem?.categoryId, activeTheme]);

  if (items.length === 0 || totalExpense <= 0) {
    return <ThemeEmptyScene theme={activeTheme} label="Belum ada pengeluaran" />;
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', alignItems: 'center' }}>
      <div style={{ position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
        <canvas
          ref={canvasRef}
          style={{ width: '190px', height: '190px', display: 'block' }}
          role="img"
          aria-label={`Diagram porsi pengeluaran bulanan, total ${formatRupiah(totalExpense)}`}
        />
        {activeItem && (
          <div
            style={{
              position: 'absolute',
              textAlign: 'center',
              maxInlineSize: '4.8rem',
              pointerEvents: 'none',
              lineHeight: 1.15
            }}
          >
            <div style={{ fontFamily: 'var(--font-hand)', fontSize: '1.15rem', fontWeight: 700 }}>
              {activeItem.percentage}%
            </div>
            <div style={{ fontSize: '0.68rem', color: 'var(--ink-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {activeItem.name}
            </div>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
        {items.slice(0, 5).map((item) => {
          const isSelected = activeItem?.categoryId === item.categoryId;
          const overBudget = item.monthlyBudget ? item.amount > item.monthlyBudget : false;
          return (
            <button
              key={item.categoryId}
              type="button"
              onClick={() => setSelectedId(item.categoryId)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
                padding: '0.42rem 0.65rem',
                background: isSelected ? `var(--stabilo-${item.stabiloColor})` : 'var(--paper-subtle)',
                border: isSelected ? '2px solid var(--ink)' : '1.5px dashed var(--ink-faint)',
                borderRadius: 'var(--radius-sketch-pill)',
                cursor: 'pointer',
                textAlign: 'left',
                color: 'var(--ink)'
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.84rem', fontWeight: 600 }}>
                <SketchIcon name={item.icon} size={15} />
                <span>{item.name}</span>
              </span>
              <span class="tabular-nums" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.82rem', fontWeight: 700 }}>
                <span>{formatRupiah(item.amount)}</span>
                {overBudget && <AlertTriangle size={14} aria-hidden="true" />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
