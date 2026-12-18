import React, { useState } from 'react';
import {
  AppPageDestination,
  AppSettings,
  DashboardTileAccent,
  DashboardTileConfig,
  FeatureFlags,
  GlobalPipeSpecs,
  Project,
  Tab,
} from '../../types';
import { resolveDashboardConfig } from '../../utils/dashboardConfig';
import {
  Briefcase,
  Settings,
  Zap,
  HardHat,
  Flame,
  Snowflake,
  Thermometer,
  Scissors,
  StickyNote,
  ChevronDown,
  Calculator,
  PackageCheck,
  Ruler,
  Camera,
  ScanLine,
  BookOpen,
  Sliders,
} from 'lucide-react';

interface CoverPageProps {
  onNavigate: (tab: Tab, managementSubTool?: 'receiving' | 'labor') => void;
  onNavigateDestination: (target: AppPageDestination) => void;
  projects: Project[];
  activeProject?: Project | null;
  pipeSpecs: GlobalPipeSpecs;
  settings: AppSettings;
  features?: Partial<FeatureFlags>;
}

const ACCENT_STYLES: Record<DashboardTileAccent, { iconBg: string; borderHover: string; subtitle: string }> = {
  orange: { iconBg: 'bg-orange-500/20 text-orange-400 border-orange-500/30', borderHover: 'hover:border-orange-500/50', subtitle: 'text-orange-300/80' },
  indigo: { iconBg: 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30', borderHover: 'hover:border-indigo-500/50', subtitle: 'text-indigo-300/80' },
  cyan: { iconBg: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30', borderHover: 'hover:border-cyan-500/50', subtitle: 'text-cyan-300/80' },
  emerald: { iconBg: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30', borderHover: 'hover:border-emerald-500/50', subtitle: 'text-emerald-300/80' },
  amber: { iconBg: 'bg-amber-500/20 text-amber-400 border-amber-500/30', borderHover: 'hover:border-amber-500/50', subtitle: 'text-amber-300/80' },
  rose: { iconBg: 'bg-rose-500/20 text-rose-400 border-rose-500/30', borderHover: 'hover:border-rose-500/50', subtitle: 'text-rose-300/80' },
  slate: { iconBg: 'bg-slate-500/20 text-slate-300 border-slate-500/30', borderHover: 'hover:border-slate-400/50', subtitle: 'text-slate-400' },
};

function getTileIcon(target: AppPageDestination) {
  switch (target) {
    case 'layout': return <Scissors className="w-5 h-5" />;
    case 'insulation': return <Thermometer className="w-5 h-5" />;
    case 'advanced': return <Zap className="w-5 h-5" />;
    case 'notepad': return <StickyNote className="w-5 h-5" />;
    case 'projects': return <Briefcase className="w-5 h-5" />;
    case 'receiving': return <PackageCheck className="w-5 h-5" />;
    case 'labor': return <Calculator className="w-5 h-5" />;
    case 'settings': return <Settings className="w-5 h-5" />;
    case 'thermal': return <Flame className="w-5 h-5" />;
    case 'tape': return <Ruler className="w-5 h-5" />;
    case 'cam': return <Camera className="w-5 h-5" />;
    case 'plates': return <ScanLine className="w-5 h-5" />;
    case 'guide': return <BookOpen className="w-5 h-5" />;
    default: return <Zap className="w-5 h-5" />;
  }
}

const CoverPage: React.FC<CoverPageProps> = ({
  onNavigate,
  onNavigateDestination,
  projects,
  activeProject,
  pipeSpecs,
  settings,
}) => {
  const activeJobs = projects.filter(p => p.status === 'active').length;
  const [mgmtOpen, setMgmtOpen] = useState(false);

  const dashboard = resolveDashboardConfig(settings);
  const enabledTiles = dashboard.tiles.filter((t) => t.enabled);
  const layoutStyle = dashboard.layoutStyle;

  const gridContainerClass =
    layoutStyle === 'list-compact'
      ? 'grid grid-cols-1 gap-2.5'
      : layoutStyle === 'bento-3col'
        ? 'grid grid-cols-2 sm:grid-cols-3 gap-2.5'
        : 'grid grid-cols-2 gap-3';

  const renderTile = (tile: DashboardTileConfig, index: number) => {
    const style = ACCENT_STYLES[tile.accent] || ACCENT_STYLES.indigo;
    const isHero = layoutStyle === 'hero-plus-grid' && index === 0;
    const isCompactRow = layoutStyle === 'list-compact';

    return (
      <button
        key={tile.id}
        type="button"
        onClick={() => onNavigateDestination(tile.target)}
        className={`group text-left bg-slate-900/90 border border-white/10 ${style.borderHover} rounded-2xl transition-all active:scale-[0.98] shadow-lg ${
          isHero
            ? 'col-span-2 p-5 flex items-center gap-4 min-h-[96px]'
            : isCompactRow
              ? 'p-4 flex items-center gap-4 min-h-[68px]'
              : 'p-4 flex flex-col justify-between gap-3 min-h-[118px]'
        }`}
      >
        <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${style.iconBg}`}>
          {getTileIcon(tile.target)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-black text-white tracking-tight leading-snug truncate">
            {tile.label}
          </div>
          {tile.subtitle && (
            <div className={`text-xs font-medium mt-0.5 truncate ${style.subtitle}`}>
              {tile.subtitle}
            </div>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="flex flex-col min-h-full bg-slate-950 text-white overflow-y-auto no-scrollbar animate-in fade-in duration-500 relative">
      <div className="absolute top-0 left-0 w-full h-72 ip-hero-backdrop pointer-events-none" />

      <div className="relative z-10 flex-1 flex flex-col justify-between px-4 sm:px-6 pt-20 pb-8 gap-5">
        {/* Clean Title Header */}
        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10">
            <HardHat className="w-3.5 h-3.5 text-orange-400" />
            <span className="text-xs font-bold text-slate-300">
              {pipeSpecs.nominal}&quot; {pipeSpecs.material} • {pipeSpecs.thickness}&quot; Spec
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight leading-none">
            INSULATION <span className="text-orange-500">PRO</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 max-w-md">
            Sheet-metal layout patterns, take-offs, thermal tools, and offline job notes.
          </p>
        </div>

        {/* Active Job & Quick Resume Cockpit Strip */}
        <div className="bg-slate-900/90 border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-2.5 shadow-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider leading-none">
                Active Job
              </div>
              <div className="text-xs sm:text-sm font-black text-white truncate mt-0.5">
                {activeProject ? `${activeProject.name} (${activeProject.items?.length || 0} items)` : 'No Active Job Selected'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateDestination('notepad')}
              className="min-h-[38px] px-2.5 rounded-xl bg-slate-800 border border-white/10 text-xs font-bold text-slate-200 flex items-center gap-1 active:scale-95 transition-all"
            >
              <StickyNote className="w-3.5 h-3.5 text-orange-400" />
              Notes
            </button>
            <button
              type="button"
              onClick={() => onNavigateDestination('projects')}
              className="min-h-[38px] px-2.5 rounded-xl ip-seg-active text-xs font-black flex items-center gap-1 active:scale-95 transition-all"
            >
              <Briefcase className="w-3.5 h-3.5" />
              BOM
            </button>
          </div>
        </div>

        {/* Customizable Primary Tradesman Dashboard */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-black uppercase tracking-wider text-orange-400">
              Tradesman Tools
            </span>
            <button
              type="button"
              onClick={() => onNavigateDestination('settings')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-300 active:scale-95 transition-all"
            >
              <Sliders className="w-3.5 h-3.5 text-orange-400" />
              Customize Tiles
            </button>
          </div>

          <div className={gridContainerClass}>
            {enabledTiles.map((tile, idx) => renderTile(tile, idx))}
          </div>
        </div>

        {/* Management & Estimating Drawer (Buried One Level Below) */}
        <div className="space-y-2.5 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={() => setMgmtOpen((v) => !v)}
            className="w-full min-h-[52px] px-4 py-3 rounded-2xl bg-slate-900/80 border border-white/10 hover:border-indigo-500/40 flex items-center justify-between transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                <Briefcase className="w-4 h-4" />
              </div>
              <div className="text-left">
                <div className="text-xs font-black text-slate-100 uppercase tracking-wider">
                  Management &amp; Estimating
                </div>
                <div className="text-[11px] text-slate-400">
                  {activeJobs} active {activeJobs === 1 ? 'job' : 'jobs'} • BOM, Receiving &amp; Labor
                </div>
              </div>
            </div>
            <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${mgmtOpen ? 'rotate-180' : ''}`} />
          </button>

          {mgmtOpen && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 animate-in fade-in">
              <button
                type="button"
                onClick={() => onNavigate(Tab.PROJECTS)}
                className="min-h-[56px] p-3.5 rounded-xl bg-slate-900 border border-white/10 hover:border-indigo-500/40 flex items-center gap-3 text-left active:scale-[0.98] transition-all"
              >
                <Briefcase className="w-5 h-5 text-indigo-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-black text-white truncate">Projects &amp; BOM</div>
                  <div className="text-[11px] text-slate-400 truncate">Orders &amp; Rollup</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate(Tab.ADVANCED, 'receiving')}
                className="min-h-[56px] p-3.5 rounded-xl bg-slate-900 border border-white/10 hover:border-cyan-500/40 flex items-center gap-3 text-left active:scale-[0.98] transition-all"
              >
                <PackageCheck className="w-5 h-5 text-cyan-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-black text-white truncate">Receiving</div>
                  <div className="text-[11px] text-slate-400 truncate">Manifest Audit</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate(Tab.ADVANCED, 'labor')}
                className="min-h-[56px] p-3.5 rounded-xl bg-slate-900 border border-white/10 hover:border-amber-500/40 flex items-center gap-3 text-left active:scale-[0.98] transition-all"
              >
                <Calculator className="w-5 h-5 text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-black text-white truncate">Labor &amp; Crew</div>
                  <div className="text-[11px] text-slate-400 truncate">Hours &amp; Cost</div>
                </div>
              </button>
            </div>
          )}

          <div className="flex items-center justify-between pt-2 text-[11px] text-slate-500">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1"><Flame className="w-3.5 h-3.5 text-orange-500" /> High Temp</span>
              <span className="inline-flex items-center gap-1"><Snowflake className="w-3.5 h-3.5 text-blue-400" /> Cryo</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(Tab.SETTINGS)}
              className="inline-flex items-center gap-1.5 text-slate-400 hover:text-white font-semibold"
            >
              <Settings className="w-3.5 h-3.5" /> Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CoverPage;