import {
  ArrowLeftRight,
  Briefcase,
  Car,
  Coffee,
  Coins,
  CreditCard,
  Gift,
  HeartPulse,
  Landmark,
  PiggyBank,
  QrCode,
  Receipt,
  ShoppingBag,
  Sparkles,
  StickyNote,
  Wallet,
  Zap
} from 'lucide-preact';

const ICON_MAP = {
  coffee: Coffee,
  car: Car,
  'shopping-bag': ShoppingBag,
  zap: Zap,
  sparkles: Sparkles,
  'heart-pulse': HeartPulse,
  receipt: Receipt,
  'sticky-note': StickyNote,
  briefcase: Briefcase,
  coins: Coins,
  gift: Gift,
  'arrow-left-right': ArrowLeftRight,
  wallet: Wallet,
  'qr-code': QrCode,
  landmark: Landmark,
  'piggy-bank': PiggyBank,
  'credit-card': CreditCard
} as const;

export const WALLET_ICON_OPTIONS = [
  { id: 'wallet', label: 'Dompet' },
  { id: 'qr-code', label: 'QRIS' },
  { id: 'landmark', label: 'Bank' },
  { id: 'piggy-bank', label: 'Celengan' },
  { id: 'credit-card', label: 'Kartu' },
  { id: 'coins', label: 'Koin' }
] as const;

interface SketchIconProps {
  name: string;
  size?: number;
}

export function SketchIcon({ name, size = 18 }: SketchIconProps) {
  const IconComp = ICON_MAP[name as keyof typeof ICON_MAP] ?? StickyNote;
  return <IconComp size={size} strokeWidth={2.2} aria-hidden="true" />;
}
