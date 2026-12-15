import React from 'react';
import { Tab, Project, GlobalPipeSpecs, FeatureFlags } from '../../types';
import {
  Briefcase,
  Settings,
  Zap,
  HardHat,
  Flame,
  Snowflake,
  Thermometer,
  Scissors
} from 'lucide-react';

interface CoverPageProps {
  onNavigate: (tab: Tab) => void;
  projects: Project[];
  pipeSpecs: GlobalPipeSpecs;
  features?: Partial<FeatureFlags>;
}

const CoverPage: React.FC<CoverPageProps> = ({ onNavigate, projects, pipeSpecs, features }) => {
  const activeJobs = projects.filter(p => p.status === 'active').length;

  return (
    <div className="flex flex-col min-h-full bg-slate-950 text-white overflow-y-auto no-scrollbar animate-in fade-in duration-500 relative">
      {/* Dynamic Thermal Background Effects */}
      <div className="absolute top-0 left-0 w-full h-80 bg-gradient-to-br from-orange-600/15 via-transparent to-blue-600/15 pointer-events-none" />

      <div className="relative z-10 flex-1 flex flex-col justify-between px-5 sm:px-8 pt-20 pb-8 gap-6">
        {/* Clean Title Header */}
        <div className="space-y-2">
          <h1 className="text-5xl sm:text-6xl font-black tracking-tighter leading-[0.95]">
            INSULATION<br />
            <span className="text-orange-500">PRO</span>
          </h1>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-[0.2em] leading-relaxed max-w-xs">
            Advanced Utility for Heat &amp; Frost Insulation Mechanics
          </p>
        </div>

        {/* Industrial Tool Grid */}
        <div className="grid grid-cols-2 gap-3.5 sm:gap-5">
          <LauncherCard
            icon={<Briefcase className="w-6 h-6 sm:w-7 sm:h-7" />}
            title="Job Dashboard"
            subText={`${activeJobs} Site Projects`}
            variant="slate"
            onClick={() => onNavigate(Tab.PROJECTS)}
          />
          <LauncherCard
            icon={<Thermometer className="w-6 h-6 sm:w-7 sm:h-7" />}
            title="Take-off Lab"
            subText="Material Estimate"
            variant="blue"
            onClick={() => onNavigate(Tab.INSULATION)}
          />
          {features?.layoutLab !== false && (
            <LauncherCard
              icon={<Scissors className="w-6 h-6 sm:w-7 sm:h-7" />}
              title="Fabricator"
              subText="Fitting Drafting"
              variant="orange"
              onClick={() => onNavigate(Tab.LAYOUT)}
            />
          )}
          {features?.thermalAi !== false && (
            <LauncherCard
              icon={<Zap className="w-6 h-6 sm:w-7 sm:h-7" />}
              title="Thermal AI"
              subText="Tech Library"
              variant="slate"
              onClick={() => onNavigate(Tab.ADVANCED)}
            />
          )}
        </div>

        {/* Current Station Metrics */}
        <div className="bg-white/5 border border-white/10 rounded-3xl p-4 sm:p-5 flex items-center justify-between backdrop-blur-sm">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 shrink-0 bg-slate-800 rounded-2xl flex items-center justify-center">
              <HardHat className="w-6 h-6 text-slate-300" />
            </div>
            <div className="min-w-0">
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Active Station</p>
              <p className="text-sm font-black text-white uppercase truncate">{pipeSpecs.nominal}" NPS @ {pipeSpecs.material}</p>
            </div>
          </div>
          <button
            onClick={() => onNavigate(Tab.SETTINGS)}
            aria-label="Station settings"
            className="w-11 h-11 shrink-0 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center active:scale-90 transition-all"
          >
            <Settings className="w-5 h-5 text-slate-300" />
          </button>
        </div>

        {/* Clean Heat & Frost Emblem Footer */}
        <div className="pt-2 pb-2 flex items-center justify-center gap-7 opacity-80">
          <Flame className="w-8 h-8 text-orange-500" />
          <div className="w-px h-7 bg-white/20" />
          <Snowflake className="w-8 h-8 text-blue-400" />
        </div>
      </div>
    </div>
  );
};

interface LauncherCardProps {
  icon: React.ReactNode;
  title: string;
  subText: string;
  variant: 'orange' | 'blue' | 'slate';
  onClick: () => void;
}

const LauncherCard: React.FC<LauncherCardProps> = ({ icon, title, subText, variant, onClick }) => {
  const styles = {
    orange: "from-orange-600/20 to-orange-600/5 border-orange-500/25 text-orange-400",
    blue: "from-blue-600/20 to-blue-600/5 border-blue-500/25 text-blue-400",
    slate: "from-slate-600/20 to-slate-600/5 border-white/10 text-slate-300",
  };

  return (
    <button
      onClick={onClick}
      className={`bg-gradient-to-br ${styles[variant]} border rounded-3xl p-5 sm:p-6 text-left flex flex-col justify-between min-h-[144px] sm:min-h-[164px] shadow-2xl transition-all active:scale-95 group hover:border-white/25`}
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