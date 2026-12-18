import React, { useState } from 'react';
import { Tab, Project, GlobalPipeSpecs, FeatureFlags } from '../../types';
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
  PackageCheck
} from 'lucide-react';

interface CoverPageProps {
  onNavigate: (tab: Tab, managementSubTool?: 'receiving' | 'labor') => void;
  projects: Project[];
  pipeSpecs: GlobalPipeSpecs;
  features?: Partial<FeatureFlags>;
}

const CoverPage: React.FC<CoverPageProps> = ({ onNavigate, projects, pipeSpecs, features }) => {
  const activeJobs = projects.filter(p => p.status === 'active').length;
  const [mgmtOpen, setMgmtOpen] = useState(false);

  return (
    <div className="flex flex-col min-h-full bg-slate-950 text-white overflow-y-auto no-scrollbar animate-in fade-in duration-500 relative">
      {/* Dynamic Thermal Background Effects */}
      <div className="absolute top-0 left-0 w-full h-80 bg-gradient-to-br from-orange-600/15 via-transparent to-blue-600/15 pointer-events-none" />

      <div className="relative z-10 flex-1 flex flex-col justify-between px-5 sm:px-8 pt-20 pb-8 gap-5">
        {/* Clean Title Header */}
        <div className="space-y-2">
          <h1 className="text-5xl sm:text-6xl font-black tracking-tighter leading-[0.95]">
            INSULATION<br />
            <span className="text-orange-500">PRO</span>
          </h1>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-[0.2em] leading-relaxed max-w-xs">
            Heat &amp; Frost Tradesman Field &amp; Shop Utility
          </p>
        </div>

        {/* Primary Tradesman 2x2 Tool Grid */}
        <div className="space-y-2">
          <p className="text-[9px] font-black text-orange-400/90 uppercase tracking-[0.22em] px-1">
            Tradesman Tools
          </p>
          <div className="grid grid-cols-2 gap-3.5 sm:gap-5">
            {features?.layoutLab !== false && (
              <LauncherCard
                icon={<Scissors className="w-6 h-6 sm:w-7 sm:h-7" />}
                title="Layouts"
                subText="Patterns & 3D Cutaway"
                variant="orange"
                onClick={() => onNavigate(Tab.LAYOUT)}
              />
            )}
            <LauncherCard
              icon={<Thermometer className="w-6 h-6 sm:w-7 sm:h-7" />}
              title="Take-Off"
              subText="Pipe, Fittings & Specs"
              variant="blue"
              onClick={() => onNavigate(Tab.INSULATION)}
            />
            {features?.thermalAi !== false && (
              <LauncherCard
                icon={<Zap className="w-6 h-6 sm:w-7 sm:h-7" />}
                title="Field Tools"
                subText="Thermal, Tape, Cam & Guide"
                variant="slate"
                onClick={() => onNavigate(Tab.ADVANCED)}
              />
            )}
            <LauncherCard
              icon={<StickyNote className="w-6 h-6 sm:w-7 sm:h-7" />}
              title="Notepad"
              subText="Notes, Photo, Video, Audio"
              variant="emerald"
              onClick={() => onNavigate(Tab.NOTEPAD)}
            />
          </div>
        </div>

        {/* Current Station Metrics */}
        <div className="bg-white/5 border border-white/10 rounded-3xl p-4 sm:p-5 flex items-center justify-between backdrop-blur-sm">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 shrink-0 bg-slate-800 rounded-2xl flex items-center justify-center">
              <HardHat className="w-6 h-6 text-slate-300" />
            </div>
            <div className="min-w-0">
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Active Pipe Spec</p>
              <p className="text-sm font-black text-white uppercase truncate">
                {pipeSpecs.nominal}" NPS × {pipeSpecs.thickness}" @ {pipeSpecs.material}
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate(Tab.SETTINGS)}
            aria-label="Settings"
            className="w-11 h-11 shrink-0 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center active:scale-90 transition-all"
          >
            <Settings className="w-5 h-5 text-slate-300" />
          </button>
        </div>

        {/* Buried 1-Level-Below Management & Estimating Drawer */}
        <div className="bg-slate-900/80 border border-white/10 rounded-3xl overflow-hidden backdrop-blur-sm">
          <button
            type="button"
            onClick={() => setMgmtOpen((o) => !o)}
            className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-white/5 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-400/25 flex items-center justify-center text-indigo-300">
                <Briefcase className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[11px] font-black uppercase tracking-wider text-slate-200">
                  Management &amp; Estimating
                </p>
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                  {activeJobs} Active Jobs • BOM, Receiving &amp; Labor Costing
                </p>
              </div>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${mgmtOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {mgmtOpen && (
            <div className="px-4 pb-4 pt-1 grid grid-cols-1 sm:grid-cols-3 gap-2 border-t border-white/5 animate-in fade-in">
              <button
                type="button"
                onClick={() => onNavigate(Tab.PROJECTS)}
                className="p-3.5 rounded-2xl bg-white/5 hover:bg-indigo-600/20 border border-white/10 text-left flex items-center gap-3 active:scale-95 transition-all"
              >
                <Briefcase className="w-4 h-4 text-indigo-400 shrink-0" />
                <div className="min-w-0">
                  <span className="block text-[10px] font-black uppercase text-white truncate">Projects &amp; BOM</span>
                  <span className="block text-[8.5px] font-bold text-slate-400 truncate">Rollup &amp; Shop Packets</span>
                </div>
              </button>
              <button
                type="button"
                onClick={() => onNavigate(Tab.ADVANCED, 'receiving')}
                className="p-3.5 rounded-2xl bg-white/5 hover:bg-indigo-600/20 border border-white/10 text-left flex items-center gap-3 active:scale-95 transition-all"
              >
                <PackageCheck className="w-4 h-4 text-cyan-400 shrink-0" />
                <div className="min-w-0">
                  <span className="block text-[10px] font-black uppercase text-white truncate">Receiving</span>
                  <span className="block text-[8.5px] font-bold text-slate-400 truncate">Packing Slips &amp; Manifest</span>
                </div>
              </button>
              <button
                type="button"
                onClick={() => onNavigate(Tab.ADVANCED, 'labor')}
                className="p-3.5 rounded-2xl bg-white/5 hover:bg-indigo-600/20 border border-white/10 text-left flex items-center gap-3 active:scale-95 transition-all"
              >
                <Calculator className="w-4 h-4 text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <span className="block text-[10px] font-black uppercase text-white truncate">Labor &amp; Crew</span>
                  <span className="block text-[8.5px] font-bold text-slate-400 truncate">Man-Hours &amp; Estimating</span>
                </div>
              </button>
            </div>
          )}
        </div>

        {/* Clean Heat & Frost Emblem Footer */}
        <div className="pt-1 pb-2 flex items-center justify-center gap-7 opacity-80">
          <Flame className="w-7 h-7 text-orange-500" />
          <div className="w-px h-6 bg-white/20" />
          <Snowflake className="w-7 h-7 text-blue-400" />
        </div>
      </div>
    </div>
  );
};

interface LauncherCardProps {
  icon: React.ReactNode;
  title: string;
  subText: string;
  variant: 'orange' | 'blue' | 'slate' | 'emerald';
  onClick: () => void;
}

const LauncherCard: React.FC<LauncherCardProps> = ({ icon, title, subText, variant, onClick }) => {
  const styles = {
    orange: "from-orange-600/20 to-orange-600/5 border-orange-500/25 text-orange-400",
    blue: "from-blue-600/20 to-blue-600/5 border-blue-500/25 text-blue-400",
    slate: "from-slate-600/20 to-slate-600/5 border-white/10 text-slate-300",
    emerald: "from-emerald-600/20 to-emerald-600/5 border-emerald-500/25 text-emerald-400",
  };

  return (
    <button
      onClick={onClick}
      className={`bg-gradient-to-br ${styles[variant]} border rounded-3xl p-5 sm:p-6 text-left flex flex-col justify-between min-h-[140px] sm:min-h-[160px] shadow-2xl transition-all active:scale-95 group hover:border-white/25`}
    >
      <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/5 flex items-center justify-center transition-transform group-hover:scale-110 ${styles[variant]}`}>
        {icon}
      </div>
      <div className="space-y-0.5">
        <h3 className="text-sm sm:text-base font-black text-white uppercase tracking-tight">{title}</h3>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{subText}</p>
      </div>
    </button>
  );
};

export default CoverPage;