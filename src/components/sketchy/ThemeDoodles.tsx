import type { SketchThemeId } from '../../styles/themes';

/** Header brand emblem that transforms per theme (Cat, Sprout, Whale, Fox) */
export function ThemeBrandEmblem({ theme, size = 28 }: { theme: SketchThemeId; size?: number }) {
  if (theme === 'forest') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
        <circle cx="18" cy="19" r="14" fill="var(--theme-accent)" stroke="var(--ink)" stroke-width="2.2" />
        <path d="M18 28 V14" stroke="var(--ink)" stroke-width="2.2" stroke-linecap="round" />
        <path
          d="M18 21 C11 20, 9 13, 13 10 C17 11, 18 16, 18 21 Z"
          fill="#FFFDF8"
          stroke="var(--ink)"
          stroke-width="2"
          stroke-linejoin="round"
        />
        <path
          d="M18 17 C25 16, 27 9, 23 7 C19 8, 18 13, 18 17 Z"
          fill="var(--stabilo-yellow)"
          stroke="var(--ink)"
          stroke-width="2"
          stroke-linejoin="round"
        />
      </svg>
    );
  }

  if (theme === 'ocean') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
        <circle cx="18" cy="19" r="14" fill="var(--theme-accent)" stroke="var(--ink)" stroke-width="2.2" />
        <path
          d="M8 22 C8 14, 17 12, 23 15 C27 17, 28 20, 31 18 C30 23, 27 25, 24 25 H10 Z"
          fill="#FFFDF8"
          stroke="var(--ink)"
          stroke-width="2"
          stroke-linejoin="round"
        />
        <circle cx="14" cy="19" r="1.6" fill="var(--ink)" />
      </svg>
    );
  }

  if (theme === 'fox') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
        <path
          d="M7 15 L6 6 L14 11 H22 L30 6 L29 15 C29 24, 22 29, 18 31 C14 29, 7 24, 7 15 Z"
          fill="var(--theme-accent)"
          stroke="var(--ink)"
          stroke-width="2.2"
          stroke-linejoin="round"
        />
        <circle cx="14" cy="18" r="1.7" fill="var(--ink)" />
        <circle cx="22" cy="18" r="1.7" fill="var(--ink)" />
        <circle cx="18" cy="27" r="2.1" fill="var(--ink)" />
      </svg>
    );
  }

  // Cat emblem
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path
        d="M6 16 L8 6 L15 11 H21 L28 6 L30 16 C31 24, 25 30, 18 30 C11 30, 5 24, 6 16 Z"
        fill="var(--theme-accent)"
        stroke="var(--ink)"
        stroke-width="2.2"
        stroke-linejoin="round"
      />
      <circle cx="14" cy="19" r="1.7" fill="var(--ink)" />
      <circle cx="22" cy="19" r="1.7" fill="var(--ink)" />
      <path d="M16 23 Q18 25 20 23" stroke="var(--ink)" stroke-width="1.9" stroke-linecap="round" />
    </svg>
  );
}

/** Cute silhouette crown sitting atop the central '+' Dock FAB button! */
export function ThemeFabCrown({ theme }: { theme: SketchThemeId }) {
  const posStyle = {
    position: 'absolute',
    insetBlockStart: '-11px',
    insetInlineStart: '50%',
    transform: 'translateX(-50%)',
    pointerEvents: 'none'
  } as const;

  if (theme === 'forest') {
    // Two sprouting leaves on top of the FAB
    return (
      <svg width="34" height="16" viewBox="0 0 34 16" fill="none" aria-hidden="true" style={posStyle}>
        <path
          d="M17 15 C12 13, 6 9, 8 3 C14 3, 17 9, 17 15 Z"
          fill="var(--stabilo-mint)"
          stroke="var(--ink)"
          stroke-width="2"
          stroke-linejoin="round"
        />
        <path
          d="M17 15 C22 13, 28 9, 26 3 C20 3, 17 9, 17 15 Z"
          fill="var(--stabilo-yellow)"
          stroke="var(--ink)"
          stroke-width="2"
          stroke-linejoin="round"
        />
      </svg>
    );
  }

  if (theme === 'ocean') {
    // Little whale water spout droplets on top of the FAB
    return (
      <svg width="34" height="15" viewBox="0 0 34 15" fill="none" aria-hidden="true" style={posStyle}>
        <path
          d="M17 14 C16 7, 10 3, 6 6 M17 14 C18 7, 24 3, 28 6"
          stroke="var(--ink)"
          stroke-width="2.2"
          stroke-linecap="round"
        />
      </svg>
    );
  }

  if (theme === 'fox') {
    // Pointed woodland fox ears on top of the FAB
    return (
      <svg width="38" height="15" viewBox="0 0 38 15" fill="none" aria-hidden="true" style={posStyle}>
        <path
          d="M5 14 L8 2 L16 11 M22 11 L30 2 L33 14"
          fill="var(--stabilo-peach)"
          stroke="var(--ink)"
          stroke-width="2.2"
          stroke-linejoin="round"
        />
      </svg>
    );
  }

  // Cat ears peeking out of the FAB!
  return (
    <svg width="36" height="14" viewBox="0 0 36 14" fill="none" aria-hidden="true" style={posStyle}>
      <path
        d="M6 13 L9 2 L16 10 M20 10 L27 2 L30 13"
        fill="var(--theme-accent)"
        stroke="var(--ink)"
        stroke-width="2.2"
        stroke-linejoin="round"
      />
    </svg>
  );
}

/** Tiny hand-drawn stamp next to Daily Ledger Headers & Card Titles */
export function ThemeMiniStamp({ theme, size = 18 }: { theme: SketchThemeId; size?: number }) {
  if (theme === 'forest') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
        <path
          d="M5 19 C5 10, 14 5, 20 6 C19 13, 14 19, 5 19 Z"
          fill="var(--theme-accent)"
          stroke="var(--ink)"
          stroke-width="2"
          stroke-linejoin="round"
        />
        <path d="M5 19 L14 11" stroke="var(--ink)" stroke-width="1.8" stroke-linecap="round" />
      </svg>
    );
  }

  if (theme === 'ocean') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
        <path
          d="M3 14 Q7 9 12 14 T21 14 M5 18 Q9 14 13 18 T21 18"
          stroke="var(--ink)"
          stroke-width="2.1"
          stroke-linecap="round"
        />
        <circle cx="17" cy="7" r="3" fill="var(--theme-accent)" stroke="var(--ink)" stroke-width="1.8" />
      </svg>
    );
  }

  if (theme === 'fox') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
        <path
          d="M12 3 L14.5 9.5 L21 12 L14.5 14.5 L12 21 L9.5 14.5 L3 12 L9.5 9.5 Z"
          fill="var(--theme-accent)"
          stroke="var(--ink)"
          stroke-width="1.9"
          stroke-linejoin="round"
        />
      </svg>
    );
  }

  // Cat paw stamp
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
      <ellipse cx="12" cy="15.5" rx="5" ry="4" fill="var(--theme-accent)" stroke="var(--ink)" stroke-width="1.9" />
      <circle cx="6.5" cy="9.5" r="2" fill="var(--ink)" />
      <circle cx="10" cy="7.5" r="2" fill="var(--ink)" />
      <circle cx="14.2" cy="7.5" r="2" fill="var(--ink)" />
      <circle cx="17.5" cy="9.5" r="2" fill="var(--ink)" />
    </svg>
  );
}

/** Illustrated Empty State Scene per Theme (replaces plain boring "Kosong" text!) */
export function ThemeEmptyScene({ theme, label = 'Kosong' }: { theme: SketchThemeId; label?: string }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        paddingBlock: '1rem 0.65rem',
        gap: '0.35rem',
        color: 'var(--ink-muted)'
      }}
    >
      {theme === 'cat' && (
        // Curled sleeping cat scene
        <svg width="96" height="64" viewBox="0 0 96 64" fill="none" aria-hidden="true">
          <ellipse cx="48" cy="48" rx="34" ry="9" fill="var(--theme-accent)" opacity="0.5" />
          <path
            d="M24 44 C22 26, 44 20, 62 28 C72 32, 74 46, 62 48 C48 50, 26 50, 24 44 Z"
            fill="#FFFDF8"
            stroke="var(--ink)"
            stroke-width="2.2"
          />
          <path d="M29 33 L27 22 L36 28 M40 27 L46 20 L48 28" fill="#FFFDF8" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round" />
          <path d="M33 38 Q36 41 39 38 M62 46 C74 46, 78 36, 70 32" stroke="var(--ink)" stroke-width="2" stroke-linecap="round" />
          <path d="M62 14 H69 L63 20 H70" stroke="var(--ink-muted)" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      )}

      {theme === 'forest' && (
        // Little pot with sleeping seedling
        <svg width="96" height="64" viewBox="0 0 96 64" fill="none" aria-hidden="true">
          <ellipse cx="48" cy="54" rx="28" ry="6" fill="var(--theme-accent)" opacity="0.5" />
          <path d="M34 34 H62 L58 54 H38 Z" fill="var(--stabilo-peach)" stroke="var(--ink)" stroke-width="2.2" stroke-linejoin="round" />
          <path d="M48 34 V20" stroke="var(--ink)" stroke-width="2.2" stroke-linecap="round" />
          <path d="M48 24 C38 23, 35 15, 41 12 C46 13, 48 19, 48 24 Z" fill="var(--stabilo-mint)" stroke="var(--ink)" stroke-width="2" />
          <path d="M48 21 C57 20, 60 12, 55 10 C50 11, 48 16, 48 21 Z" fill="var(--stabilo-yellow)" stroke="var(--ink)" stroke-width="2" />
        </svg>
      )}

      {theme === 'ocean' && (
        // Peaceful paper boat / whale tail on calm sea
        <svg width="96" height="64" viewBox="0 0 96 64" fill="none" aria-hidden="true">
          <path d="M16 46 Q28 40 40 46 T64 46 T82 46" stroke="var(--ink)" stroke-width="2.2" stroke-linecap="round" />
          <path
            d="M48 44 C48 32, 44 26, 34 20 C42 20, 47 24, 48 29 C49 24, 54 20, 62 20 C52 26, 48 32, 48 44 Z"
            fill="var(--theme-accent)"
            stroke="var(--ink)"
            stroke-width="2.2"
            stroke-linejoin="round"
          />
        </svg>
      )}

      {theme === 'fox' && (
        // Crescent moon, stars & curled woodland tail
        <svg width="96" height="64" viewBox="0 0 96 64" fill="none" aria-hidden="true">
          <path
            d="M52 14 C40 16, 34 28, 40 40 C45 49, 57 52, 66 46 C55 47, 47 39, 47 28 C47 21, 49 17, 52 14 Z"
            fill="var(--theme-accent)"
            stroke="var(--ink)"
            stroke-width="2.2"
            stroke-linejoin="round"
          />
          <path d="M28 24 L30 28 L34 30 L30 32 L28 36 L26 32 L22 30 L26 28 Z" fill="var(--stabilo-lavender)" stroke="var(--ink)" stroke-width="1.7" />
        </svg>
      )}

      <span style={{ fontFamily: 'var(--font-hand)', fontSize: '1.08rem' }}>{label}</span>
    </div>
  );
}

export function SketchTransferArrow() {
  return (
    <svg width="38" height="22" viewBox="0 0 38 22" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path
        d="M3 12 C12 9, 23 9, 33 11"
        stroke="var(--ink)"
        stroke-width="2.3"
        stroke-linecap="round"
        stroke-dasharray="4 3"
      />
      <path
        d="M26 5 L34 11 L25 17"
        stroke="var(--ink)"
        stroke-width="2.4"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}

export function ThemeMascotDoodle({
  theme,
  size = 76
}: {
  theme: SketchThemeId;
  size?: number;
}) {
  if (theme === 'forest') {
    return (
      <svg width={size} height={size} viewBox="0 0 88 88" fill="none" aria-hidden="true">
        <circle cx="46" cy="46" r="30" fill="var(--stabilo-mint)" opacity="0.55" />
        <path
          d="M42 74 C42 56, 44 42, 46 24"
          stroke="var(--ink)"
          stroke-width="2.5"
          stroke-linecap="round"
        />
        <path
          d="M43 48 C24 46, 18 32, 26 24 C36 24, 43 36, 43 48 Z"
          fill="var(--stabilo-mint)"
          stroke="var(--ink)"
          stroke-width="2.3"
          stroke-linejoin="round"
        />
        <path
          d="M45 38 C62 34, 70 20, 62 14 C51 15, 45 26, 45 38 Z"
          fill="var(--stabilo-yellow)"
          stroke="var(--ink)"
          stroke-width="2.3"
          stroke-linejoin="round"
        />
        <path
          d="M60 73 V62 M51 62 C51 52, 69 52, 69 62 Z"
          fill="var(--stabilo-coral)"
          stroke="var(--ink)"
          stroke-width="2.2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <path d="M24 74 H70" stroke="var(--ink)" stroke-width="2.2" stroke-linecap="round" />
      </svg>
    );
  }

  if (theme === 'ocean') {
    return (
      <svg width={size} height={size} viewBox="0 0 88 88" fill="none" aria-hidden="true">
        <circle cx="45" cy="46" r="30" fill="var(--stabilo-sky)" opacity="0.55" />
        <path
          d="M38 28 C38 18, 30 14, 26 17 M38 28 C39 17, 47 14, 51 18"
          stroke="var(--ink)"
          stroke-width="2.1"
          stroke-linecap="round"
        />
        <path
          d="M18 54 C18 35, 36 28, 52 33 C63 37, 66 48, 75 43 C74 52, 69 57, 64 58 C56 62, 24 62, 18 54 Z"
          fill="var(--stabilo-sky)"
          stroke="var(--ink)"
          stroke-width="2.4"
          stroke-linejoin="round"
        />
        <circle cx="31" cy="46" r="2.3" fill="var(--ink)" />
        <path d="M27 52 Q32 55 37 52" stroke="var(--ink)" stroke-width="2" stroke-linecap="round" />
        <path
          d="M14 67 Q22 62 30 67 T46 67 T62 67 T76 67"
          stroke="var(--ink)"
          stroke-width="2.2"
          stroke-linecap="round"
        />
      </svg>
    );
  }

  if (theme === 'fox') {
    return (
      <svg width={size} height={size} viewBox="0 0 88 88" fill="none" aria-hidden="true">
        <circle cx="45" cy="47" r="29" fill="var(--stabilo-peach)" opacity="0.55" />
        <path
          d="M24 38 L20 17 L37 28 M64 38 L68 17 L51 28"
          fill="var(--stabilo-peach)"
          stroke="var(--ink)"
          stroke-width="2.4"
          stroke-linejoin="round"
        />
        <path
          d="M21 38 C21 27, 67 27, 67 38 C67 54, 52 65, 44 68 C36 65, 21 54, 21 38 Z"
          fill="var(--stabilo-peach)"
          stroke="var(--ink)"
          stroke-width="2.4"
          stroke-linejoin="round"
        />
        <path
          d="M23 48 Q34 46 44 67 Q54 46 65 48"
          fill="#FFFDF8"
          stroke="var(--ink)"
          stroke-width="2"
          stroke-linejoin="round"
        />
        <circle cx="35" cy="43" r="2.3" fill="var(--ink)" />
        <circle cx="53" cy="43" r="2.3" fill="var(--ink)" />
        <circle cx="44" cy="64" r="3" fill="var(--ink)" />
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 88 88" fill="none" aria-hidden="true">
      <circle cx="45" cy="47" r="29" fill="var(--stabilo-yellow)" opacity="0.6" />
      <path
        d="M23 58 V34 L31 19 L40 30 H48 L57 19 L65 34 V58"
        fill="#FFFDF8"
        stroke="var(--ink)"
        stroke-width="2.4"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <path d="M32 42 Q35 38 38 42 M50 42 Q53 38 56 42" stroke="var(--ink)" stroke-width="2.2" stroke-linecap="round" />
      <path d="M44 46 L41 50 M44 46 L47 50" stroke="var(--ink)" stroke-width="2" stroke-linecap="round" />
      <path d="M16 45 H25 M17 51 H25 M63 45 H72 M63 51 H71" stroke="var(--ink)" stroke-width="1.9" stroke-linecap="round" />
      <path d="M16 59 H72" stroke="var(--ink)" stroke-width="2.3" stroke-linecap="round" />
      <ellipse cx="33" cy="60" rx="6" ry="4" fill="var(--stabilo-peach)" stroke="var(--ink)" stroke-width="2" />
      <ellipse cx="55" cy="60" rx="6" ry="4" fill="var(--stabilo-peach)" stroke="var(--ink)" stroke-width="2" />
    </svg>
  );
}
