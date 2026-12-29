import { AppTheme } from '../types/assistant';

export interface ThemeDefinition {
  id: AppTheme;
  label: string;
  subtitle: string;
  isLight: boolean;
  metaColor: string;
  swatch: string;
  dotColor: string;
}

export const APP_THEMES: ThemeDefinition[] = [
  {
    id: 'dark',
    label: 'Midnight Blue',
    subtitle: 'Dark navy & sky',
    isLight: false,
    metaColor: '#060b16',
    swatch: 'from-[#091633] via-[#0c234d] to-[#38bdf8]',
    dotColor: '#38bdf8',
  },
  {
    id: 'light',
    label: 'Snow Sky',
    subtitle: 'Clean white & blue',
    isLight: true,
    metaColor: '#f2f6fc',
    swatch: 'from-[#ffffff] via-[#e0f2fe] to-[#0284c7]',
    dotColor: '#e0f2fe',
  },
  {
    id: 'red',
    label: 'Crimson Noir',
    subtitle: 'Dark red & ruby',
    isLight: false,
    metaColor: '#140407',
    swatch: 'from-[#2b070e] via-[#881337] to-[#fb7185]',
    dotColor: '#f43f5e',
  },
  {
    id: 'pink',
    label: 'Velvet Rose',
    subtitle: 'Plum & blush pink',
    isLight: false,
    metaColor: '#170614',
    swatch: 'from-[#330d2d] via-[#9d174d] to-[#f472b6]',
    dotColor: '#ec4899',
  },
  {
    id: 'emerald',
    label: 'Emerald Forest',
    subtitle: 'Deep pine & mint',
    isLight: false,
    metaColor: '#04140e',
    swatch: 'from-[#052e20] via-[#047857] to-[#34d399]',
    dotColor: '#10b981',
  },
  {
    id: 'purple',
    label: 'Royal Amethyst',
    subtitle: 'Violet & lavender',
    isLight: false,
    metaColor: '#11061c',
    swatch: 'from-[#260d42] via-[#7e22ce] to-[#c084fc]',
    dotColor: '#a855f7',
  },
  {
    id: 'ocean',
    label: 'Deep Ocean',
    subtitle: 'Abyssal teal & aqua',
    isLight: false,
    metaColor: '#031317',
    swatch: 'from-[#062830] via-[#0f766e] to-[#2dd4bf]',
    dotColor: '#14b8a6',
  },
  {
    id: 'gold',
    label: 'Luxury Gold',
    subtitle: 'Onyx & royal gold',
    isLight: false,
    metaColor: '#120d04',
    swatch: 'from-[#261b08] via-[#a16207] to-[#facc15]',
    dotColor: '#eab308',
  },
  {
    id: 'sunset',
    label: 'Sunset Amber',
    subtitle: 'Dusk & fiery orange',
    isLight: false,
    metaColor: '#170a03',
    swatch: 'from-[#331405] via-[#c2410c] to-[#fb923c]',
    dotColor: '#f97316',
  },
  {
    id: 'cyan',
    label: 'Cyber Cyan',
    subtitle: 'Stealth & neon cyan',
    isLight: false,
    metaColor: '#03121a',
    swatch: 'from-[#072638] via-[#0891b2] to-[#22d3ee]',
    dotColor: '#06b6d4',
  },
  {
    id: 'indigo',
    label: 'Cosmic Indigo',
    subtitle: 'Space & nebula',
    isLight: false,
    metaColor: '#08091a',
    swatch: 'from-[#161942] via-[#4338ca] to-[#818cf8]',
    dotColor: '#6366f1',
  },
  {
    id: 'lime',
    label: 'Matrix Lime',
    subtitle: 'Carbon & bright lime',
    isLight: false,
    metaColor: '#091203',
    swatch: 'from-[#162b07] via-[#4d7c0f] to-[#a3e635]',
    dotColor: '#84cc16',
  },
  {
    id: 'coffee',
    label: 'Warm Mocha',
    subtitle: 'Espresso & caramel',
    isLight: false,
    metaColor: '#140c08',
    swatch: 'from-[#2b1a12] via-[#92400e] to-[#d97706]',
    dotColor: '#d97706',
  },
  {
    id: 'graphite',
    label: 'Obsidian Mono',
    subtitle: 'Pure dark & silver',
    isLight: false,
    metaColor: '#0d0f12',
    swatch: 'from-[#18181b] via-[#52525b] to-[#e4e4e7]',
    dotColor: '#a1a1aa',
  },
  {
    id: 'sakura',
    label: 'Sakura Light',
    subtitle: 'Pastel pink & white',
    isLight: true,
    metaColor: '#fdf2f6',
    swatch: 'from-[#fff5f8] via-[#fbcfe8] to-[#db2777]',
    dotColor: '#fbcfe8',
  },
  {
    id: 'mint',
    label: 'Fresh Mint',
    subtitle: 'Airy mint & emerald',
    isLight: true,
    metaColor: '#f0fdf7',
    swatch: 'from-[#f4fffa] via-[#a7f3d0] to-[#059669]',
    dotColor: '#a7f3d0',
  },
  {
    id: 'lavender',
    label: 'Soft Lavender',
    subtitle: 'Light lilac & violet',
    isLight: true,
    metaColor: '#f6f3ff',
    swatch: 'from-[#faf8ff] via-[#ddd6fe] to-[#7c3aed]',
    dotColor: '#ddd6fe',
  },
  {
    id: 'sand',
    label: 'Desert Sand',
    subtitle: 'Warm ivory & amber',
    isLight: true,
    metaColor: '#fbf7ef',
    swatch: 'from-[#fffcf5] via-[#fde68a] to-[#b45309]',
    dotColor: '#fde68a',
  },
];

export const LIGHT_THEME_IDS = new Set<AppTheme>(
  APP_THEMES.filter((t) => t.isLight).map((t) => t.id)
);

export const VALID_THEME_IDS = new Set<AppTheme>(APP_THEMES.map((t) => t.id));

export function getThemeDefinition(id?: string): ThemeDefinition {
  return APP_THEMES.find((t) => t.id === id) ?? APP_THEMES[0];
}
