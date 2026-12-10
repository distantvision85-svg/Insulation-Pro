
import React from 'react';
import { Tab, Project, GlobalPipeSpecs } from '../../types';
import { 
  Briefcase, 
  Layers, 
  Ruler, 
  Calculator, 
  Settings, 
  Zap, 
  ShieldCheck, 
  ChevronRight,
  Activity,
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
}

const CoverPage: React.FC<CoverPageProps> = ({ onNavigate, projects, pipeSpecs }) => {
  const activeJobs = projects.filter(p => p.status === 'active').length;

  return (
    <div className="flex flex-col h-full bg-slate-950 text-white overflow-y-auto no-scrollbar animate-in fade-in duration-700">
      {/* Dynamic Thermal Background Effects */}
      <div className="absolute top-0 left-0 w-full h-96 bg-gradient-to-br from-orange-600/10 via-transparent to-blue-600/10 pointer-events-none" />

      {/* Rugged Header Section */}
      <div className="relative pt-20 pb-12 px-8">
        <div className="relative z-10 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex -space-x-1">
                <div className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
                <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse delay-75" />
              </div>
              <span className="text-[9px] font-black uppercase tracking-[0.3em] text-slate-500">Thermal Station 01</span>
            </div>
            <div className="px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/20 rounded-md">
               <span className="text-[7px] font-black text-emerald-500 uppercase">Field Sync Active</span>
            </div>
          </div>
          
          <div className="space-y-1">
            <h1 className="text-5xl font-black tracking-tighter leading-none">
              INSULATION<br />
              <span className="text-orange-500">PRO</span>
            </h1>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.25em] leading-relaxed max-w-[200px]">
              Advanced Utility for Heat & Frost Insulation Mechanics
            </p>
          </div>
        </div>
      </div>

      {/* Industrial Tool Grid */}
      <div className="px-8 grid grid-cols-2 gap-4 mb-8 relative z-10">
        <LauncherCard 
          icon={<Briefcase className="w-6 h-6" />}
          title="Job Dashboard"
          subText={`${activeJobs} Site Projects`}
          variant="slate"
          onClick={() => onNavigate(Tab.PROJECTS)}
        />
        <LauncherCard 
          icon={<Thermometer className="w-6 h-6" />}
          title="Take-off Lab"
          subText="Material Estimate"
          variant="blue"
          onClick={() => onNavigate(Tab.INSULATION)}
        />
        <LauncherCard 
          icon={<Scissors className="w-6 h-6" />}
          title="Fabricator"
          subText="Fitting Drafting"
          variant="orange"
          onClick={() => onNavigate(Tab.LAYOUT)}
        />
        <LauncherCard 
          icon={<Zap className="w-6 h-6" />}
          title="Thermal AI"
          subText="Tech Library"
          variant="slate"
          onClick={() => onNavigate(Tab.ADVANCED)}
        />
      </div>

      {/* Current Station Metrics */}
      <div className="px-8 mb-10 relative z-10">
        <div className="bg-white/5 border border-white/10 rounded-[40px] p-6 flex items-center justify-between backdrop-blur-sm">
          <div className="flex items-center gap-4">
             <div className="w-12 h-12 bg-slate-800 rounded-2xl flex items-center justify-center">
                <HardHat className="w-6 h-6 text-slate-400" />
             </div>
             <div>
                <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Active Station</p>
                <p className="text-xs font-black text-white uppercase">{pipeSpecs.nominal}" NPS @ {pipeSpecs.material}</p>
             </div>
          </div>
          <button onClick={() => onNavigate(Tab.SETTINGS)} className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center active:scale-90 transition-all">
            <Settings className="w-4 h-4 text-slate-500" />
          </button>
        </div>
      </div>

      {/* Standards Footer */}
      <div className="mt-auto pb-12 px-12 text-center opacity-40 grayscale flex flex-col items-center gap-4">
         <div className="flex gap-6">
            <Flame className="w-5 h-5" />
            <div className="w-px h-5 bg-white/20" />
            <Snowflake className="w-5 h-5" />
         </div>
         <div className="space-y-1">
           <p className="text-[9px] font-black uppercase tracking-[0.4em] text-white">Industrial Systems Group</p>
           <p className="text-[7px] font-bold uppercase tracking-widest text-slate-400">Compliance: SMACNA / MICA / ASTM</p>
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
    orange: "from-orange-600/20 to-orange-600/5 border-orange-500/20 text-orange-400",
    blue: "from-blue-600/20 to-blue-600/5 border-blue-500/20 text-blue-400",
    slate: "from-slate-600/20 to-slate-600/5 border-white/10 text-slate-400",
  };

  return (
    <button 
      onClick={onClick}
      className={`bg-gradient-to-br ${styles[variant]} border rounded-[36px] p-6 text-left space-y-4 shadow-2xl transition-all active:scale-95 group hover:border-white/20`}
    >
      <div className={`w-14 h-14 rounded-2xl bg-white/5 flex items-center justify-center transition-transform group-hover:scale-110 ${styles[variant]}`}>
        {icon}
      </div>
      <div>
        <h3 className="text-sm font-black text-white uppercase tracking-tight">{title}</h3>
        <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">{subText}</p>
      </div>
    </button>
  );
};

export default CoverPage;