import { AppSettings, AppThemeId, UiThemeMode } from '../types';

export interface AppThemeDefinition {
  id: AppThemeId;
  name: string;
  tagline: string;
  category: 'Salamander' | 'Piping';
  mode: UiThemeMode;
  statusBarColor: string;
  swatches: [string, string, string]; // [background, accent, secondary]
}

export const APP_THEMES: AppThemeDefinition[] = [
  {
    id: 'salamander-forge',
    name: 'Salamander Forge',
    tagline: 'Furnace charcoal + molten ember orange & gold',
    category: 'Salamander',
    mode: 'dark',
    statusBarColor: '#171210',
    swatches: ['#171210', '#ea580c', '#f59e0b'],
  },
  {
    id: 'salamander-ember',
    name: 'Salamander Ember',
    tagline: 'Daylight stone + burnt-ember orange & iron slate',
    category: 'Salamander',
    mode: 'daylight',
    statusBarColor: '#29211d',
    swatches: ['#faf6f1', '#c2410c', '#44403c'],
  },
  {
    id: 'aluminum-jacket',
    name: 'Aluminum Jacket',
    tagline: 'Brushed mill silver + blueprint slate & safety orange',
    category: 'Piping',
    mode: 'daylight',
    statusBarColor: '#1e293b',
    swatches: ['#f1f5f9', '#ea580c', '#334155'],
  },
  {
    id: 'refinery-piping',
    name: 'Refinery Piping',
    tagline: 'Carbon-steel rack + ASME steam yellow & process cyan',
    category: 'Piping',
    mode: 'dark',
    statusBarColor: '#0c131d',
    swatches: ['#0c131d', '#eab308', '#06b6d4'],
  },
  {
    id: 'copper-process',
    name: 'Copper Process',
    tagline: 'Boiler-room slate + oxidized copper & verdigris teal',
    category: 'Piping',
    mode: 'dark',
    statusBarColor: '#141214',
    swatches: ['#141214', '#d97706', '#14b8a6'],
  },
  {
    id: 'cryo-frost',
    name: 'Cryo Frost',
    tagline: 'Sub-zero navy + glacial ice cyan & frost white',
    category: 'Piping',
    mode: 'dark',
    statusBarColor: '#071324',
    swatches: ['#071324', '#0ea5e9', '#38bdf8'],
  },
  {
    id: 'sunlight-high-contrast',
    name: 'Sunlight 7:1',
    tagline: 'Pure white + jet black WCAG AAA outdoor glare mode',
    category: 'Piping',
    mode: 'daylight',
    statusBarColor: '#000000',
    swatches: ['#ffffff', '#000000', '#b43200'],
  },
];

export const DEFAULT_APP_THEME_ID: AppThemeId = 'salamander-forge';

export function resolveAppTheme(settings?: Partial<AppSettings> | null): AppThemeDefinition {
  const id = settings?.appTheme;
  if (id) {
    const found = APP_THEMES.find((t) => t.id === id);
    if (found) return found;
  }
  if (settings?.uiTheme === 'daylight') {
    return APP_THEMES.find((t) => t.id === 'aluminum-jacket') || APP_THEMES[0];
  }
  return APP_THEMES[0];
}

export function getNextAppThemeId(currentId: AppThemeId): AppThemeId {
  const idx = APP_THEMES.findIndex((t) => t.id === currentId);
  if (idx < 0) return APP_THEMES[0].id;
  return APP_THEMES[(idx + 1) % APP_THEMES.length].id;
}


export function getPairedOppositeThemeId(currentId: AppThemeId): AppThemeId {
  switch (currentId) {
    case 'sunlight-high-contrast':
    case 'salamander-ember':
      return 'salamander-forge';
    case 'aluminum-jacket':
      return 'refinery-piping';
    case 'salamander-forge':
    case 'refinery-piping':
    case 'copper-process':
    case 'cryo-frost':
    default:
      return 'sunlight-high-contrast';
  }
}

export function applyThemeToDocument(theme: AppThemeDefinition): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-app-theme', theme.id);
  document.documentElement.setAttribute('data-ui-theme', theme.mode);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', theme.statusBarColor);
  }
}
