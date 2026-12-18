import {
  AppPageDestination,
  AppSettings,
  DashboardConfig,
  DashboardLayoutStyle,
  DashboardTileAccent,
  DashboardTileConfig,
  Tab,
} from '../types';

export type AdvancedSubToolKey = 'thermal' | 'tape' | 'cam' | 'vision' | 'receiving' | 'labor' | 'library';

export interface DashboardLayoutStyleMeta {
  id: DashboardLayoutStyle;
  label: string;
  description: string;
}

export const DASHBOARD_LAYOUT_STYLES: DashboardLayoutStyleMeta[] = [
  { id: 'grid-2x2', label: '2×2 Field Grid', description: 'Balanced large thumb tiles' },
  { id: 'list-compact', label: 'Compact Rows', description: 'Full-width horizontal cards' },
  { id: 'hero-plus-grid', label: 'Hero + Grid', description: 'Primary tile full-width on top' },
  { id: 'bento-3col', label: '3-Column Bento', description: 'Dense quick-launch grid' },
];

export interface AppDestinationMeta {
  target: AppPageDestination;
  label: string;
  subtitle: string;
  group: 'Tradesman' | 'Management';
  defaultAccent: DashboardTileAccent;
}

export const APP_PAGE_DESTINATIONS: AppDestinationMeta[] = [
  { target: 'layout', label: 'Layouts', subtitle: '21 Patterns & 3D', group: 'Tradesman', defaultAccent: 'orange' },
  { target: 'insulation', label: 'Take-Off', subtitle: 'Pipe & Fittings', group: 'Tradesman', defaultAccent: 'indigo' },
  { target: 'advanced', label: 'Field Tools', subtitle: 'Thermal, Tape & Cam', group: 'Tradesman', defaultAccent: 'cyan' },
  { target: 'notepad', label: 'Notepad', subtitle: 'Notes, Photo & Audio', group: 'Tradesman', defaultAccent: 'emerald' },
  { target: 'thermal', label: 'Thermal Calc', subtitle: 'ASTM C680 & Dew Point', group: 'Tradesman', defaultAccent: 'rose' },
  { target: 'tape', label: 'Field Tape', subtitle: 'Wrap & Circumference', group: 'Tradesman', defaultAccent: 'cyan' },
  { target: 'cam', label: 'Cam Measure', subtitle: 'Photo Pipe Sizing', group: 'Tradesman', defaultAccent: 'indigo' },
  { target: 'plates', label: 'Data Plates', subtitle: 'Valve & Spec Scanner', group: 'Tradesman', defaultAccent: 'amber' },
  { target: 'guide', label: 'Trade Library', subtitle: 'Offline Reference', group: 'Tradesman', defaultAccent: 'slate' },
  { target: 'projects', label: 'Projects & BOM', subtitle: 'Cut Lists & Rollup', group: 'Management', defaultAccent: 'indigo' },
  { target: 'receiving', label: 'Receiving', subtitle: 'Carton Manifest & Audit', group: 'Management', defaultAccent: 'cyan' },
  { target: 'labor', label: 'Labor & Crew', subtitle: 'Hours & Cost Estimator', group: 'Management', defaultAccent: 'amber' },
  { target: 'settings', label: 'Settings', subtitle: 'Units, Theme & Backup', group: 'Management', defaultAccent: 'slate' },
];

export const DEFAULT_DASHBOARD_TILES: DashboardTileConfig[] = [
  { id: 'tile-layout', label: 'Layouts', subtitle: '21 Patterns & 3D', target: 'layout', accent: 'orange', enabled: true },
  { id: 'tile-takeoff', label: 'Take-Off', subtitle: 'Pipe & Fittings', target: 'insulation', accent: 'indigo', enabled: true },
  { id: 'tile-field', label: 'Field Tools', subtitle: 'Thermal, Tape & Cam', target: 'advanced', accent: 'cyan', enabled: true },
  { id: 'tile-notepad', label: 'Notepad', subtitle: 'Notes, Photo & Audio', target: 'notepad', accent: 'emerald', enabled: true },
];

export const DEFAULT_DASHBOARD_CONFIG: DashboardConfig = {
  layoutStyle: 'grid-2x2',
  tiles: DEFAULT_DASHBOARD_TILES,
};

const VALID_STYLES = new Set<DashboardLayoutStyle>(['grid-2x2', 'list-compact', 'hero-plus-grid', 'bento-3col']);
const VALID_TARGETS = new Set<AppPageDestination>(APP_PAGE_DESTINATIONS.map((d) => d.target));
const VALID_ACCENTS = new Set<DashboardTileAccent>(['orange', 'indigo', 'cyan', 'emerald', 'amber', 'rose', 'slate']);

export function resolveDashboardConfig(settings?: Partial<AppSettings> | null): DashboardConfig {
  const raw = settings?.dashboard;
  if (!raw || !Array.isArray(raw.tiles) || raw.tiles.length === 0) {
    return {
      layoutStyle: DEFAULT_DASHBOARD_CONFIG.layoutStyle,
      tiles: DEFAULT_DASHBOARD_TILES.map((t) => ({ ...t })),
    };
  }
  const layoutStyle: DashboardLayoutStyle = VALID_STYLES.has(raw.layoutStyle)
    ? raw.layoutStyle
    : DEFAULT_DASHBOARD_CONFIG.layoutStyle;

  const tiles: DashboardTileConfig[] = raw.tiles
    .filter((t): t is DashboardTileConfig => Boolean(t && VALID_TARGETS.has(t.target)))
    .map((t, idx) => {
      const meta = APP_PAGE_DESTINATIONS.find((d) => d.target === t.target);
      return {
        id: t.id || `tile-${idx + 1}`,
        label: (t.label || meta?.label || 'Tool').trim(),
        subtitle: (t.subtitle ?? meta?.subtitle ?? '').trim(),
        target: t.target,
        accent: VALID_ACCENTS.has(t.accent) ? t.accent : (meta?.defaultAccent || 'indigo'),
        enabled: t.enabled !== false,
      };
    });

  if (tiles.length === 0) {
    return {
      layoutStyle,
      tiles: DEFAULT_DASHBOARD_TILES.map((t) => ({ ...t })),
    };
  }

  return { layoutStyle, tiles };
}

export function resolveDestinationNav(target: AppPageDestination): {
  tab: Tab;
  subTool?: AdvancedSubToolKey;
} {
  switch (target) {
    case 'layout':
      return { tab: Tab.LAYOUT };
    case 'insulation':
      return { tab: Tab.INSULATION };
    case 'notepad':
      return { tab: Tab.NOTEPAD };
    case 'projects':
      return { tab: Tab.PROJECTS };
    case 'settings':
      return { tab: Tab.SETTINGS };
    case 'thermal':
      return { tab: Tab.ADVANCED, subTool: 'thermal' };
    case 'tape':
      return { tab: Tab.ADVANCED, subTool: 'tape' };
    case 'cam':
      return { tab: Tab.ADVANCED, subTool: 'cam' };
    case 'plates':
      return { tab: Tab.ADVANCED, subTool: 'vision' };
    case 'guide':
      return { tab: Tab.ADVANCED, subTool: 'library' };
    case 'receiving':
      return { tab: Tab.ADVANCED, subTool: 'receiving' };
    case 'labor':
      return { tab: Tab.ADVANCED, subTool: 'labor' };
    case 'advanced':
    default:
      return { tab: Tab.ADVANCED };
  }
}
