export type AppFontId =
  | 'jakarta'
  | 'lucida-handwriting'
  | 'candara'
  | 'times-new-roman'
  | 'inter'
  | 'poppins'
  | 'roboto'
  | 'open-sans'
  | 'montserrat'
  | 'lato'
  | 'nunito'
  | 'raleway'
  | 'ubuntu'
  | 'quicksand'
  | 'georgia'
  | 'garamond'
  | 'palatino'
  | 'merriweather'
  | 'playfair'
  | 'lora'
  | 'dancing-script'
  | 'pacifico'
  | 'caveat'
  | 'great-vibes'
  | 'comic-sans'
  | 'jetbrains-mono'
  | 'courier-new'
  | 'noto-nastaliq';

export interface FontDefinition {
  id: AppFontId;
  label: string;
  category: 'Modern' | 'Handwriting' | 'Classic' | 'Mono' | 'Urdu';
  cssFamily: string;
  sample: string;
}

export const APP_FONTS: FontDefinition[] = [
  {
    id: 'jakarta',
    label: 'Plus Jakarta Sans',
    category: 'Modern',
    cssFamily: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    sample: 'Clean Default UI',
  },
  {
    id: 'lucida-handwriting',
    label: 'Lucida Handwriting',
    category: 'Handwriting',
    cssFamily: '"Lucida Handwriting", "Apple Chancery", "Dancing Script", cursive',
    sample: 'Graceful script style',
  },
  {
    id: 'candara',
    label: 'Candara',
    category: 'Modern',
    cssFamily: '"Candara", "Optima", "Nunito", ui-sans-serif, sans-serif',
    sample: 'Smooth warm humanist',
  },
  {
    id: 'times-new-roman',
    label: 'Times New Roman',
    category: 'Classic',
    cssFamily: '"Times New Roman", Times, Georgia, serif',
    sample: 'Timeless formal serif',
  },
  {
    id: 'inter',
    label: 'Inter',
    category: 'Modern',
    cssFamily: '"Inter", ui-sans-serif, system-ui, sans-serif',
    sample: 'Sharp digital clarity',
  },
  {
    id: 'poppins',
    label: 'Poppins',
    category: 'Modern',
    cssFamily: '"Poppins", ui-sans-serif, sans-serif',
    sample: 'Rounded geometric look',
  },
  {
    id: 'roboto',
    label: 'Roboto',
    category: 'Modern',
    cssFamily: '"Roboto", ui-sans-serif, sans-serif',
    sample: 'Classic Android font',
  },
  {
    id: 'open-sans',
    label: 'Open Sans',
    category: 'Modern',
    cssFamily: '"Open Sans", ui-sans-serif, sans-serif',
    sample: 'Friendly readable text',
  },
  {
    id: 'montserrat',
    label: 'Montserrat',
    category: 'Modern',
    cssFamily: '"Montserrat", ui-sans-serif, sans-serif',
    sample: 'Modern bold elegance',
  },
  {
    id: 'lato',
    label: 'Lato',
    category: 'Modern',
    cssFamily: '"Lato", ui-sans-serif, sans-serif',
    sample: 'Balanced clean prose',
  },
  {
    id: 'nunito',
    label: 'Nunito',
    category: 'Modern',
    cssFamily: '"Nunito", ui-sans-serif, sans-serif',
    sample: 'Soft rounded mobile',
  },
  {
    id: 'raleway',
    label: 'Raleway',
    category: 'Modern',
    cssFamily: '"Raleway", ui-sans-serif, sans-serif',
    sample: 'Stylish airy strokes',
  },
  {
    id: 'ubuntu',
    label: 'Ubuntu',
    category: 'Modern',
    cssFamily: '"Ubuntu", ui-sans-serif, sans-serif',
    sample: 'Distinctive tech vibe',
  },
  {
    id: 'quicksand',
    label: 'Quicksand',
    category: 'Modern',
    cssFamily: '"Quicksand", ui-sans-serif, sans-serif',
    sample: 'Light playful rounded',
  },
  {
    id: 'georgia',
    label: 'Georgia',
    category: 'Classic',
    cssFamily: 'Georgia, "Times New Roman", serif',
    sample: 'Crisp editorial serif',
  },
  {
    id: 'garamond',
    label: 'Garamond',
    category: 'Classic',
    cssFamily: '"EB Garamond", Garamond, Georgia, serif',
    sample: 'Refined classic book',
  },
  {
    id: 'palatino',
    label: 'Palatino Linotype',
    category: 'Classic',
    cssFamily: '"Palatino Linotype", "Book Antiqua", Palatino, serif',
    sample: 'Warm literary style',
  },
  {
    id: 'merriweather',
    label: 'Merriweather',
    category: 'Classic',
    cssFamily: '"Merriweather", Georgia, serif',
    sample: 'Easy reading serif',
  },
  {
    id: 'playfair',
    label: 'Playfair Display',
    category: 'Classic',
    cssFamily: '"Playfair Display", Georgia, serif',
    sample: 'Luxury high-contrast',
  },
  {
    id: 'lora',
    label: 'Lora',
    category: 'Classic',
    cssFamily: '"Lora", Georgia, serif',
    sample: 'Contemporary classic',
  },
  {
    id: 'dancing-script',
    label: 'Dancing Script',
    category: 'Handwriting',
    cssFamily: '"Dancing Script", "Lucida Handwriting", cursive',
    sample: 'Flowing cursive ink',
  },
  {
    id: 'pacifico',
    label: 'Pacifico',
    category: 'Handwriting',
    cssFamily: '"Pacifico", "Brush Script MT", cursive',
    sample: 'Bold brush script',
  },
  {
    id: 'caveat',
    label: 'Caveat',
    category: 'Handwriting',
    cssFamily: '"Caveat", "Comic Sans MS", cursive',
    sample: 'Casual pen notes',
  },
  {
    id: 'great-vibes',
    label: 'Great Vibes',
    category: 'Handwriting',
    cssFamily: '"Great Vibes", "Lucida Handwriting", cursive',
    sample: 'Royal calligraphy',
  },
  {
    id: 'comic-sans',
    label: 'Comic Neue / Comic',
    category: 'Handwriting',
    cssFamily: '"Comic Neue", "Comic Sans MS", cursive',
    sample: 'Friendly casual print',
  },
  {
    id: 'jetbrains-mono',
    label: 'JetBrains Mono',
    category: 'Mono',
    cssFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
    sample: 'Clean developer code',
  },
  {
    id: 'courier-new',
    label: 'Courier New',
    category: 'Mono',
    cssFamily: '"Courier New", Courier, monospace',
    sample: 'Typewriter classic',
  },
  {
    id: 'noto-nastaliq',
    label: 'Noto Nastaliq Urdu',
    category: 'Urdu',
    cssFamily: '"Noto Nastaliq Urdu", "Jameel Noori Nastaleeq", "Plus Jakarta Sans", serif',
    sample: 'خوبصورت اردو خط',
  },
];

export const VALID_FONT_IDS = new Set<AppFontId>(APP_FONTS.map((f) => f.id));

export function getFontDefinition(id?: string): FontDefinition {
  return APP_FONTS.find((f) => f.id === id) ?? APP_FONTS[0];
}
