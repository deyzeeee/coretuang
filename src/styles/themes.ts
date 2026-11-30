import { signal } from '@preact/signals';

export type SketchThemeId = 'cat' | 'forest' | 'ocean' | 'fox';

export interface SketchThemeOption {
  id: SketchThemeId;
  name: string;
  swatchBg: string;
  swatchAccent: string;
}

export const SKETCH_THEMES: SketchThemeOption[] = [
  { id: 'cat', name: 'Kucing', swatchBg: '#FCF9F2', swatchAccent: '#FEF08A' },
  { id: 'forest', name: 'Alam', swatchBg: '#F3F8F2', swatchAccent: '#BBF7D0' },
  { id: 'ocean', name: 'Laut', swatchBg: '#F2F7FC', swatchAccent: '#BAE6FD' },
  { id: 'fox', name: 'Hutan', swatchBg: '#FBF5F1', swatchAccent: '#FED7AA' }
];

const STORAGE_KEY = 'coretuang_sketch_theme';

function readInitialTheme(): SketchThemeId {
  if (typeof localStorage === 'undefined') return 'cat';
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === 'cat' || saved === 'forest' || saved === 'ocean' || saved === 'fox') {
    return saved;
  }
  return 'cat';
}

export const activeThemeSignal = signal<SketchThemeId>(readInitialTheme());

export function applySketchTheme(theme: SketchThemeId): void {
  activeThemeSignal.value = theme;
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.sketchTheme = theme;
  }
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, theme);
  }
}
