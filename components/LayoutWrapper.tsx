import React, { useState } from 'react';
import { FeatureFlags, Project, Tab } from '../types';
import { ICONS } from '../constants';
import {
  Home,
  Menu,
  X,
  Activity,
  ShieldCheck,
  Flame,
  Snowflake,
  HardHat,
  Briefcase,
  ChevronDown,
  Check,
  FolderPlus,
  StickyNote,
  PackageCheck,
  Calculator
} from 'lucide-react';

interface LayoutWrapperProps {
  children: React.ReactNode;
  activeTab: Tab;
  setActiveTab: (tab: Tab, managementSubTool?: 'receiving' | 'labor') => void;
  title: string;
  themeColor?: string;
  projects?: Project[];
  activeProjectId?: string;
  onSelectActiveProject?: (projectId: string) => void;
  features?: Partial<FeatureFlags>;
}

const LayoutWrapper: React.FC<LayoutWrapperProps> = ({
  children,
  activeTab,
  setActiveTab,
  title,
  themeColor = '#0f172a',
  projects = [],
  activeProjectId,
  onSelectActiveProject,
  features
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isMgmtExpanded, setIsMgmtExpanded] = useState(false);
  const [isProjectPickerOpen, setIsProjectPickerOpen] = useState(false);
  const isHome = activeTab === Tab.HOME;

  const activeProjects = projects.filter(p => p.status !== 'archived');
  const activeProject = activeProjects.find(p => p.id === activeProjectId) || activeProjects[0];

  // Primary Tradesman Navigation (top-level)
  const tradesNavItems = [
    { id: Tab.HOME, label: 'Home', icon: <Home className="w-5 h-5" />, enabled: true },
    { id: Tab.LAYOUT, label: 'Layouts', icon: ICONS.LAYOUT, enabled: features?.layoutLab !== false },
    { id: Tab.INSULATION, label: 'Take-Off', icon: ICONS.INSULATION, enabled: true },
    { id: Tab.ADVANCED, label: 'Field Tools', icon: ICONS.ADVANCED, enabled: features?.thermalAi !== false },
    { id: Tab.NOTEPAD, label: 'Notepad', icon: <StickyNote className="w-5 h-5" />, enabled: true },
  ].filter(item => item.enabled);

  const handleNav = (tab: Tab, managementSubTool?: 'receiving' | 'labor') => {
    setActiveTab(tab, managementSubTool);
    setIsMenuOpen(false);
  };

  return (
    <div className="flex flex-col h-[100dvh] w-full bg-slate-950 overflow-hidden relative">
      {/* Sidebar Navigation Drawer */}
      <div
        className={`fixed inset-0 z-[200] transition-opacity duration-300 ${isMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
      >
        <div
          className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
          onClick={() => setIsMenuOpen(false)}
        />
        <div
          className={`absolute inset-y-0 left-0 w-4/5 max-w-xs bg-slate-900 border-r border-white/10 shadow-2xl transition-transform duration-300 ease-out flex flex-col ${isMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}
        >
          <div className="p-6 pb-8 flex justify-between items-start border-b border-white/5 bg-slate-950/50">
            <div className="space-y-1">
              <h2 className="text-xl font-black text-white tracking-tighter uppercase leading-none">
                INSULATION <span className="text-orange-500">PRO</span>
              </h2>
              <div className="flex items-center gap-2">
                <HardHat className="w-3 h-3 text-slate-500" />
                <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Heat &amp; Frost v3.19.0</p>
              </div>
            </div>
            <button onClick={() => setIsMenuOpen(false)} className="p-2 bg-white/5 rounded-xl text-slate-400">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-2 no-scrollbar">
            <p className="px-2 pb-1 text-[8px] font-black uppercase tracking-[0.22em] text-orange-400/80">
              Tradesman Tools
            </p>
            {tradesNavItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center justify-between p-4 rounded-2xl transition-all duration-200 group ${isActive ? 'bg-orange-600 text-white shadow-lg shadow-orange-900/40' : 'text-slate-400 hover:bg-white/5'}`}
                >
                  <div className="flex items-center gap-4">
                    <div className={`${isActive ? 'text-white' : 'text-slate-500 group-hover:text-orange-400'}`}>
                      {item.icon}
                    </div>
                    <span className="text-[11px] font-black uppercase tracking-widest">{item.label}</span>
                  </div>
                  {isActive && <div className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />}
                </button>
              );
            })}

            {/* Management & Estimating Accordion (Buried One Level Below) */}
            <div className="pt-3 mt-3 border-t border-white/10 space-y-1.5">
              <button
                type="button"
                onClick={() => setIsMgmtExpanded((v) => !v)}
                className="w-full flex items-center justify-between px-3 py-3 rounded-2xl bg-white/5 hover:bg-white/10 text-slate-300 transition-all"
              >
                <div className="flex items-center gap-3">
                  <Briefcase className="w-4 h-4 text-indigo-400" />
                  <span className="text-[10px] font-black uppercase tracking-widest">Management &amp; PM</span>
                </div>
                <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isMgmtExpanded ? 'rotate-180' : ''}`} />
              </button>

              {isMgmtExpanded && (
                <div className="pl-2 space-y-1 animate-in fade-in">
                  <button
                    type="button"
                    onClick={() => handleNav(Tab.PROJECTS)}
                    className={`w-full flex items-center gap-3 p-3 rounded-xl text-left transition-all ${activeTab === Tab.PROJECTS ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-white/5'}`}
                  >
                    {ICONS.PROJECTS}
                    <span className="text-[10px] font-black uppercase tracking-widest">Projects &amp; BOM</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav(Tab.ADVANCED, 'receiving')}
                    className="w-full flex items-center gap-3 p-3 rounded-xl text-left text-slate-400 hover:bg-white/5 transition-all"
                  >
                    <PackageCheck className="w-4 h-4 text-cyan-400" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Material Receiving</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav(Tab.ADVANCED, 'labor')}
                    className="w-full flex items-center gap-3 p-3 rounded-xl text-left text-slate-400 hover:bg-white/5 transition-all"
                  >
                    <Calculator className="w-4 h-4 text-amber-400" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Labor &amp; Estimating</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav(Tab.SETTINGS)}
                    className={`w-full flex items-center gap-3 p-3 rounded-xl text-left transition-all ${activeTab === Tab.SETTINGS ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-white/5'}`}
                  >
                    {ICONS.SETTINGS}
                    <span className="text-[10px] font-black uppercase tracking-widest">Settings</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="p-6 bg-slate-950/50 border-t border-white/5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="w-3 h-3 text-orange-500" />
                <span className="text-[8px] font-black text-slate-500 uppercase">High Temp</span>
              </div>
              <div className="flex items-center gap-2">
                <Snowflake className="w-3 h-3 text-blue-500" />
                <span className="text-[8px] font-black text-slate-500 uppercase">Cryo</span>
              </div>
            </div>
            <div className="bg-white/5 p-4 rounded-xl border border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">MICA Standards</span>
              </div>
              <Activity className="w-3 h-3 text-orange-500 opacity-40" />
            </div>
          </div>
        </div>
      </div>

      {/* Active Project Switcher Modal */}
      {isProjectPickerOpen && (
        <div
          className="fixed inset-0 z-[220] bg-slate-950/80 backdrop-blur-md flex items-end sm:items-center justify-center p-4"
          onClick={() => setIsProjectPickerOpen(false)}
        >
          <div
            className="bg-slate-900 w-full max-w-sm rounded-[36px] border border-white/10 p-6 space-y-4 shadow-2xl animate-in slide-in-from-bottom-10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-white uppercase tracking-wider">Active Job</h3>
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                  Auto-saves drafts &amp; one-tap logs go here
                </p>
              </div>
              <button
                onClick={() => setIsProjectPickerOpen(false)}
                className="p-2 rounded-xl bg-white/5 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto no-scrollbar">
              {activeProjects.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6 font-bold uppercase">
                  No active jobs yet
                </p>
              ) : (
                activeProjects.map((proj) => {
                  const isCurrent = proj.id === activeProject?.id;
                  return (
                    <button
                      key={proj.id}
                      onClick={() => {
                        onSelectActiveProject?.(proj.id);
                        setIsProjectPickerOpen(false);
                      }}
                      className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                        isCurrent
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-white'
                          : 'bg-slate-800/70 border-white/5 text-slate-300 hover:border-white/20'
                      }`}
                    >
                      <div className="overflow-hidden">
                        <p className="text-xs font-black uppercase truncate">{proj.name}</p>
                        <p className="text-[9px] font-bold text-slate-400 uppercase truncate mt-0.5">
                          {proj.client} • {proj.items.length} items
                          {proj.specPreset?.thickness ? ` • ${proj.specPreset.thickness}" spec` : ''}
                        </p>
                      </div>
                      {isCurrent && (
                        <span className="w-7 h-7 rounded-xl bg-emerald-500 text-slate-950 flex items-center justify-center shrink-0">
                          <Check className="w-4 h-4" />
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>

            <button
              onClick={() => {
                setIsProjectPickerOpen(false);
                setActiveTab(Tab.PROJECTS);
              }}
              className="w-full py-3.5 rounded-2xl bg-indigo-600 text-white text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 active:scale-95 transition-all"
            >
              <FolderPlus className="w-4 h-4" /> Open Management / Jobs
            </button>
          </div>
        </div>
      )}

      {/* Main Header */}
      <header
        style={!isHome ? { backgroundColor: themeColor } : undefined}
        className={`shrink-0 z-50 transition-all duration-300 pt-[env(safe-area-inset-top)] ${isHome ? 'bg-slate-950/0 absolute top-0 left-0 right-0' : 'text-white border-b border-white/10 shadow-lg'}`}
      >
        <div className="w-full max-w-3xl mx-auto flex items-center justify-between gap-2 px-3 sm:px-6 py-2.5 sm:py-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={() => setIsMenuOpen(true)}
              className={`w-10 h-10 sm:w-11 sm:h-11 shrink-0 rounded-2xl flex items-center justify-center active:scale-90 transition-all border ${isHome ? 'bg-white/10 border-white/10 text-white backdrop-blur-md' : 'bg-white/10 border-white/10 text-slate-200'}`}
            >
              <Menu className="w-5 h-5" />
            </button>
            {!isHome && (
              <div className="min-w-0">
                <h1 className="text-sm sm:text-lg font-black tracking-tight uppercase leading-none truncate">{title}</h1>
                <p className="text-[8px] text-orange-400 font-bold uppercase tracking-[0.16em] sm:tracking-[0.2em] mt-1 truncate">Heat &amp; Frost Trade Utility</p>
              </div>
            )}
          </div>
          {!isHome && (
            <button
              type="button"
              onClick={() => setIsProjectPickerOpen(true)}
              title="Switch Active Job"
              className="max-w-[38%] sm:max-w-[46%] flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-2 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 active:scale-95 transition-all shrink-0"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 animate-pulse" />
              <Briefcase className="w-3.5 h-3.5 text-orange-400 shrink-0 hidden sm:block" />
              <span className="text-[10px] font-black uppercase tracking-wider text-white truncate">
                {activeProject ? activeProject.name : 'No Active Job'}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-300 shrink-0" />
            </button>
          )}
        </div>
      </header>

      <main className={`flex-1 overflow-y-auto bg-slate-950 no-scrollbar relative ${isHome ? 'pb-[env(safe-area-inset-bottom)]' : 'pb-0'}`}>
        <div className="w-full max-w-3xl mx-auto min-h-full h-full">
          {children}
        </div>
      </main>
    </div>
  );
};

export default LayoutWrapper;