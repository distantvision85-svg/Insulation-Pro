import React from 'react';
import {
  AppPageDestination,
  AppSettings,
  DashboardLayoutStyle,
  DashboardTileAccent,
  DashboardTileConfig,
} from '../../types';
import { APP_THEMES, resolveAppTheme } from '../../utils/appThemes';
import {
  APP_PAGE_DESTINATIONS,
  DASHBOARD_LAYOUT_STYLES,
  DEFAULT_DASHBOARD_CONFIG,
  resolveDashboardConfig,
} from '../../utils/dashboardConfig';
import {
  ArrowDown,
  ArrowUp,
  LayoutGrid,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  Trash2,
} from 'lucide-react';

interface DashboardCustomizerSectionProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
}

const ACCENTS: { id: DashboardTileAccent; swatch: string; label: string }[] = [
  { id: 'orange', swatch: 'bg-orange-500', label: 'Orange' },
  { id: 'indigo', swatch: 'bg-indigo-500', label: 'Indigo' },
  { id: 'cyan', swatch: 'bg-cyan-500', label: 'Cyan' },
  { id: 'emerald', swatch: 'bg-emerald-500', label: 'Emerald' },
  { id: 'amber', swatch: 'bg-amber-500', label: 'Amber' },
  { id: 'rose', swatch: 'bg-rose-500', label: 'Rose' },
  { id: 'slate', swatch: 'bg-slate-500', label: 'Slate' },
];

const DashboardCustomizerSection: React.FC<DashboardCustomizerSectionProps> = ({
  settings,
  setSettings,
}) => {
  const dashboard = resolveDashboardConfig(settings);
  const activeTheme = resolveAppTheme(settings);

  const commitDashboard = (next: { layoutStyle?: DashboardLayoutStyle; tiles?: DashboardTileConfig[] }) => {
    setSettings((prev) => ({
      ...prev,
      dashboard: {
        layoutStyle: next.layoutStyle ?? dashboard.layoutStyle,
        tiles: next.tiles ?? dashboard.tiles,
      },
    }));
  };

  const updateTile = (id: string, patch: Partial<DashboardTileConfig>) => {
    const nextTiles = dashboard.tiles.map((t) => (t.id === id ? { ...t, ...patch } : t));
    commitDashboard({ tiles: nextTiles });
  };

  const handleChangeTarget = (id: string, target: AppPageDestination) => {
    const meta = APP_PAGE_DESTINATIONS.find((d) => d.target === target);
    const nextTiles = dashboard.tiles.map((t) => {
      if (t.id !== id) return t;
      return {
        ...t,
        target,
        label: meta ? meta.label : t.label,
        subtitle: meta ? meta.subtitle : t.subtitle,
        accent: meta ? meta.defaultAccent : t.accent,
      };
    });
    commitDashboard({ tiles: nextTiles });
  };

  const moveTile = (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= dashboard.tiles.length) return;
    const next = [...dashboard.tiles];
    const [item] = next.splice(index, 1);
    next.splice(targetIdx, 0, item);
    commitDashboard({ tiles: next });
  };

  const addTile = () => {
    if (dashboard.tiles.length >= 8) return;
    const usedTargets = new Set(dashboard.tiles.map((t) => t.target));
    const nextMeta =
      APP_PAGE_DESTINATIONS.find((d) => !usedTargets.has(d.target)) || APP_PAGE_DESTINATIONS[0];
    const newTile: DashboardTileConfig = {
      id: `tile-${Date.now().toString(36)}`,
      label: nextMeta.label,
      subtitle: nextMeta.subtitle,
      target: nextMeta.target,
      accent: nextMeta.defaultAccent,
      enabled: true,
    };
    commitDashboard({ tiles: [...dashboard.tiles, newTile] });
  };

  const removeTile = (id: string) => {
    if (dashboard.tiles.length <= 1) return;
    commitDashboard({ tiles: dashboard.tiles.filter((t) => t.id !== id) });
  };

  const resetDefaults = () => {
    commitDashboard({
      layoutStyle: DEFAULT_DASHBOARD_CONFIG.layoutStyle,
      tiles: DEFAULT_DASHBOARD_CONFIG.tiles.map((t) => ({ ...t })),
    });
  };

  const tradesTargets = APP_PAGE_DESTINATIONS.filter((d) => d.group === 'Tradesman');
  const mgmtTargets = APP_PAGE_DESTINATIONS.filter((d) => d.group === 'Management');

  return (
    <div className="space-y-4">
      {/* Global Piping & Salamander Theme Engine */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div>
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
            Piping &amp; Salamander Global Theme
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Applies app-wide across headers, cards, controls, bottom nav, and status bar.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {APP_THEMES.map((theme) => {
            const isSelected = activeTheme.id === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() =>
                  setSettings((prev) => ({
                    ...prev,
                    appTheme: theme.id,
                    uiTheme: theme.mode,
                    themeColor: theme.statusBarColor,
                  }))
                }
                className={`p-3 rounded-xl border text-left transition-all active:scale-[0.98] space-y-1.5 ${
                  isSelected
                    ? 'border-orange-500 ring-1 ring-orange-500 bg-orange-50/40'
                    : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-slate-900 truncate">{theme.name}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    {theme.swatches.map((hex, i) => (
                      <span
                        key={i}
                        style={{ backgroundColor: hex }}
                        className="w-4 h-4 rounded-full border border-black/20"
                      />
                    ))}
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">{theme.tagline}</p>
                <div className="flex items-center gap-1.5 pt-0.5">
                  <span className="px-2 py-0.5 rounded-md bg-slate-200/80 text-slate-700 text-[10px] font-bold">
                    {theme.category}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-200/80 text-slate-700 text-[10px] font-bold">
                    {theme.mode === 'daylight' ? <Sun className="w-3 h-3 text-amber-600" /> : <Moon className="w-3 h-3 text-indigo-600" />}
                    {theme.mode === 'daylight' ? 'Daylight' : 'Dark'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Dashboard Tiles & Layout Style Customizer */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <LayoutGrid className="w-4 h-4 text-orange-500" />
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                Dashboard Tiles &amp; Layout
              </h3>
              <p className="text-xs text-slate-500">
                Pick a home layout style and point each tile to any page in the app.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetDefaults}
            className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 active:scale-95 transition-all"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>

        {/* 4 Selectable Layout Styles */}
        <div className="grid grid-cols-2 gap-2">
          {DASHBOARD_LAYOUT_STYLES.map((style) => {
            const active = dashboard.layoutStyle === style.id;
            return (
              <button
                key={style.id}
                type="button"
                onClick={() => commitDashboard({ layoutStyle: style.id })}
                className={`p-3 rounded-xl border text-left transition-all active:scale-95 ${
                  active
                    ? 'bg-orange-50 border-orange-500 ring-1 ring-orange-500'
                    : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className={`text-xs font-black ${active ? 'text-orange-700' : 'text-slate-800'}`}>
                  {style.label}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">{style.description}</div>
              </button>
            );
          })}
        </div>

        {/* Per-Tile Destination & Accent Editor */}
        <div className="space-y-2.5">
          {dashboard.tiles.map((tile, idx) => (
            <div
              key={tile.id}
              className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={tile.enabled}
                    onChange={(e) => updateTile(tile.id, { enabled: e.target.checked })}
                    className="w-4 h-4 accent-orange-600 rounded"
                    aria-label={`Enable ${tile.label}`}
                  />
                  <span className="text-xs font-black text-slate-800">Tile #{idx + 1}</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveTile(idx, -1)}
                    className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-600 flex items-center justify-center disabled:opacity-30"
                    aria-label="Move tile up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === dashboard.tiles.length - 1}
                    onClick={() => moveTile(idx, 1)}
                    className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-600 flex items-center justify-center disabled:opacity-30"
                    aria-label="Move tile down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={dashboard.tiles.length <= 1}
                    onClick={() => removeTile(tile.id)}
                    className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-rose-500 flex items-center justify-center disabled:opacity-30"
                    aria-label="Remove tile"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    Opens Page
                  </label>
                  <select
                    value={tile.target}
                    onChange={(e) => handleChangeTarget(tile.id, e.target.value as AppPageDestination)}
                    className="w-full h-10 bg-white border border-slate-200 rounded-lg px-2.5 text-xs font-bold text-slate-800"
                  >
                    <optgroup label="Tradesman Tools">
                      {tradesTargets.map((d) => (
                        <option key={d.target} value={d.target}>{d.label}</option>
                      ))}
                    </optgroup>
                    <optgroup label="Management & PM">
                      {mgmtTargets.map((d) => (
                        <option key={d.target} value={d.target}>{d.label}</option>
                      ))}
                    </optgroup>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    Tile Label
                  </label>
                  <input
                    type="text"
                    value={tile.label}
                    onChange={(e) => updateTile(tile.id, { label: e.target.value })}
                    className="w-full h-10 bg-white border border-slate-200 rounded-lg px-2.5 text-xs font-bold text-slate-800"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-[11px] font-bold text-slate-500">Accent</span>
                <div className="flex items-center gap-1.5">
                  {ACCENTS.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => updateTile(tile.id, { accent: acc.id })}
                      title={acc.label}
                      className={`w-6 h-6 rounded-full ${acc.swatch} transition-transform ${
                        tile.accent === acc.id ? 'ring-2 ring-offset-2 ring-slate-900 scale-110' : 'opacity-65 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={addTile}
          disabled={dashboard.tiles.length >= 8}
          className="w-full min-h-[44px] rounded-xl bg-slate-900 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-40 active:scale-95 transition-all"
        >
          <Plus className="w-4 h-4" /> Add Dashboard Tile ({dashboard.tiles.length}/8)
        </button>
      </section>
    </div>
  );
};

export default DashboardCustomizerSection;
