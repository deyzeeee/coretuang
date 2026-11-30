import type { Temporal as TemporalNS } from 'temporal-polyfill';

const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember'
];

export async function ensureTemporalPolyfill(): Promise<void> {
  if (typeof (globalThis as { Temporal?: typeof TemporalNS }).Temporal === 'undefined') {
    const mod = await import('temporal-polyfill');
    (globalThis as { Temporal?: typeof TemporalNS }).Temporal = mod.Temporal;
  }
}

export function getTemporal(): typeof TemporalNS {
  const t = (globalThis as { Temporal?: typeof TemporalNS }).Temporal;
  if (!t) {
    throw new Error('Temporal belum diinisialisasi. Panggil ensureTemporalPolyfill() terlebih dahulu.');
  }
  return t;
}

export function todayPlainDate(): string {
  return getTemporal().Now.plainDateISO().toString();
}

export function currentYearMonth(): string {
  return getTemporal().Now.plainDateISO().toPlainYearMonth().toString();
}

export function toYearMonth(isoPlainDate: string): string {
  const pd = getTemporal().PlainDate.from(isoPlainDate);
  return pd.toPlainYearMonth().toString();
}

export function shiftYearMonth(ym: string, deltaMonths: number): string {
  const pym = getTemporal().PlainYearMonth.from(ym);
  return pym.add({ months: deltaMonths }).toString();
}

export function previousYearMonth(ym: string): string {
  return shiftYearMonth(ym, -1);
}

export function nowInstantIso(): string {
  return getTemporal().Now.instant().toString();
}

export function formatYearMonthId(ym: string): string {
  const pym = getTemporal().PlainYearMonth.from(ym);
  const monthName = INDONESIAN_MONTHS[pym.month - 1] ?? String(pym.month);
  return `${monthName} ${pym.year}`;
}

export function formatPlainDateId(isoPlainDate: string): string {
  const pd = getTemporal().PlainDate.from(isoPlainDate);
  const today = getTemporal().Now.plainDateISO();
  if (pd.equals(today)) {
    return `Hari ini, ${pd.day} ${INDONESIAN_MONTHS[pd.month - 1]?.slice(0, 3)}`;
  }
  const yesterday = today.subtract({ days: 1 });
  if (pd.equals(yesterday)) {
    return `Kemarin, ${pd.day} ${INDONESIAN_MONTHS[pd.month - 1]?.slice(0, 3)}`;
  }
  return pd.toLocaleString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0
});

export function formatRupiah(amount: number, showPlus = false): string {
  const formatted = rupiahFormatter.format(Math.abs(Math.round(amount)));
  if (amount < 0) return `-${formatted}`;
  if (showPlus && amount > 0) return `+${formatted}`;
  return formatted;
}
