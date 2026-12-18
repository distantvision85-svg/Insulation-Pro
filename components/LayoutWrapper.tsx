import React, { useState } from 'react';
import { FeatureFlags, Project, Tab, UiThemeMode } from '../types';
import { ICONS } from '../constants';
import { AdvancedSubToolKey } from '../utils/dashboardConfig';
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
  Calculator,
  Sun,
  Moon
} from 'lucide-react';

interface LayoutWrapperProps {
  children: React.ReactNode;
  activeTab: Tab;
  setActiveTab: (tab: Tab, subTool?: AdvancedSubToolKey) => void;
  title: string;
  themeColor?: string;
  uiTheme?: UiThemeMode;
  onToggleUiTheme?: () => void;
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
  uiTheme = 'daylight',
  onToggleUiTheme,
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
    { id: Tab.HOME, label: 'Home', shortLabel: 'Home', icon: <Home className="w-5 h-5" />, enabled: true },
    { id: Tab.LAYOUT, label: 'Layouts', shortLabel: 'Layouts', icon: ICONS.LAYOUT, enabled: features?.layoutLab !== false },
    { id: Tab.INSULATION, label: 'Take-Off', shortLabel: 'Take-Off', icon: ICONS.INSULATION, enabled: true },
    { id: Tab.ADVANCED, label: 'Field Tools', shortLabel: 'Field', icon: ICONS.ADVANCED, enabled: features?.thermalAi !== false },
    { id: Tab.NOTEPAD, label: 'Notepad', shortLabel: 'Notepad', icon: <StickyNote className="w-5 h-5" />, enabled: true },
  ].filter(item => item.enabled);

  // Persistent thumb-reachable 4-tab Tradesman bottom bar (never includes Management)
  const bottomTradesTabs = tradesNavItems.filter(item => item.id !== Tab.HOME);

  const handleNav = (tab: Tab, subTool?: AdvancedSubToolKey) => {
    setActiveTab(tab, subTool);
    setIsMenuOpen(false);
  };

  return (
    <div
      data-ui-theme={uiTheme}
      className="flex flex-col h-[100dvh] w-full bg-slate-950 overflow-hidden relative"
    >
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
          <div className="p-5 pb-6 flex justify-between items-start border-b border-white/10 bg-slate-950/50">
            <div className="space-y-1">
              <h2 className="text-xl font-black text-white tracking-tight uppercase leading-none">
                INSULATION <span className="text-orange-500">PRO</span>
              </h2>
              <div className="flex items-center gap-2">
                <HardHat className="w-3.5 h-3.5 text-slate-400" />
                <p className="text-[11px] font-bold text-slate-400 tracking-wide">Heat &amp; Frost v3.20.0</p>
              </div>
            </div>
            <button onClick={() => setIsMenuOpen(false)} className="w-11 h-11 bg-white/5 rounded-xl text-slate-300 flex items-center justify-center">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-1.5 no-scrollbar">
            <p className="px-2 pb-1 text-[11px] font-black uppercase tracking-wider text-orange-400">
              Tradesman Tools
            </p>
            {tradesNavItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNav(item.id)}
                  className={`w-full min-h-[48px] flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-200 group ${isActive ? 'bg-orange-600 text-white shadow-lg shadow-orange-900/40' : 'text-slate-300 hover:bg-white/5'}`}
                >
                  <div className="flex items-center gap-3.5">
                    <div className={`${isActive ? 'text-white' : 'text-slate-400 group-hover:text-orange-400'}`}>
                      {item.icon}
                    </div>
                    <span className="text-xs font-bold tracking-wide">{item.label}</span>
                  </div>
                  {isActive && <div className="w-2 h-2 bg-white rounded-full" />}
                </button>
              );
            })}

            {/* Management & Estimating Accordion (Buried One Level Below) */}
            <div className="pt-3 mt-3 border-t border-white/10 space-y-1.5">
              <button
                type="button"
                onClick={() => setIsMgmtExpanded((v) => !v)}
                className="w-full min-h-[48px] flex items-center justify-between px-4 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 transition-all"
              >
                <div className="flex items-center gap-3">
                  <Briefcase className="w-4 h-4 text-indigo-400" />
                  <span className="text-xs font-bold tracking-wide">Management &amp; PM</span>
                </div>
                <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isMgmtExpanded ? 'rotate-180' : ''}`} />
              </button>

              {isMgmtExpanded && (
                <div className="pl-2 space-y-1 animate-in fade-in">
                  <button
                    type="button"
                    onClick={() => handleNav(Tab.PROJECTS)}
                    className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all ${activeTab === Tab.PROJECTS ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-white/5'}`}
                  >
                    {ICONS.PROJECTS}
                    <span className="text-xs font-bold">Projects &amp; BOM</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav(Tab.ADVANCED, 'receiving')}
                    className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-slate-300 hover:bg-white/5 transition-all"
                  >
                    <PackageCheck className="w-4 h-4 text-cyan-400" />
                    <span className="text-xs font-bold">Material Receiving</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav(Tab.ADVANCED, 'labor')}
                    className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-slate-300 hover:bg-white/5 transition-all"
                  >
                    <Calculator className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-bold">Labor &amp; Estimating</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav(Tab.SETTINGS)}
                    className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all ${activeTab === Tab.SETTINGS ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-white/5'}`}
                  >
                    {ICONS.SETTINGS}
                    <span className="text-xs font-bold">Settings &amp; Dashboard</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="p-4 bg-slate-950/50 border-t border-white/10 space-y-3">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
              <div className="flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-orange-500" />
                <span>High Temp</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Snowflake className="w-3.5 h-3.5 text-blue-400" />
                <span>Cryo</span>
              </div>
            </div>
            <div className="bg-white/5 px-3.5 py-2.5 rounded-xl border border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <span className="text-[11px] font-bold text-slate-300">MICA Standards</span>
              </div>
              <Activity className="w-3.5 h-3.5 text-orange-500 opacity-60" />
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
            className="bg-slate-900 w-full max-w-sm rounded-2xl border border-white/10 p-5 space-y-4 shadow-2xl animate-in slide-in-from-bottom-10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-white uppercase tracking-wider">Active Job</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Auto-saves drafts &amp; one-tap logs go here
                </p>
              </div>
              <button
                onClick={() => setIsProjectPickerOpen(false)}
                className="w-10 h-10 rounded-xl bg-white/5 text-slate-300 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto no-scrollbar">
              {activeProjects.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6 font-bold">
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
                      className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                        isCurrent
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-white'
                          : 'bg-slate-800/70 border-white/5 text-slate-300 hover:border-white/20'
                      }`}
                    >
                      <div className="overflow-hidden">
                        <p className="text-xs font-black truncate">{proj.name}</p>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {proj.client} • {proj.items.length} items
                          {proj.specPreset?.thickness ? ` • ${proj.specPreset.thickness}" spec` : ''}
                        </p>
                      </div>
                      {isCurrent && (
                        <span className="w-7 h-7 rounded-lg bg-emerald-500 text-slate-950 flex items-center justify-center shrink-0">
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
              className="w-full min-h-[46px] py-3 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 active:scale-95 transition-all"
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
        <div className="w-full max-w-3xl mx-auto flex items-center justify-between gap-2 px-3 sm:px-6 py-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setIsMenuOpen(true)}
              aria-label="Open navigation menu"
              className={`w-11 h-11 shrink-0 rounded-xl flex items-center justify-center active:scale-90 transition-all border ${isHome ? 'bg-white/10 border-white/15 text-white backdrop-blur-md' : 'bg-white/10 border-white/10 text-slate-100'}`}
            >
              <Menu className="w-5 h-5" />
            </button>
            {!isHome && (
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-black tracking-tight leading-none truncate">{title}</h1>
                <p className="text-[11px] text-orange-400 font-semibold mt-0.5 truncate">Heat &amp; Frost Trade Utility</p>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onToggleUiTheme && (
              <button
                type="button"
                onClick={onToggleUiTheme}
                title={uiTheme === 'dark' ? 'Switch to Daylight High-Contrast' : 'Switch to Dark Field Mode'}
                aria-label="Toggle field theme"
                className="w-11 h-11 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-slate-100 flex items-center justify-center active:scale-95 transition-all"
              >
                {uiTheme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-cyan-300" />}
              </button>
            )}
            {!isHome && (
              <button
                type="button"
                onClick={() => setIsProjectPickerOpen(true)}
                title="Switch Active Job"
                className="max-w-[155px] sm:max-w-[220px] min-h-[44px] flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 active:scale-95 transition-all shrink-0"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                <span className="text-xs font-bold text-white truncate">
                  {activeProject ? activeProject.name : 'No Job'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto bg-slate-950 no-scrollbar relative">
        <div className="w-full max-w-3xl mx-auto min-h-full h-full">
          {children}
        </div>
      </main>

      {/* One-Handed Persistent Tradesman Bottom Navigation Bar */}
      {!isHome && (
        <nav
          aria-label="Tradesman quick navigation"
          className="shrink-0 z-50 bg-slate-950/95 backdrop-blur-md border-t border-white/10 pb-[env(safe-area-inset-bottom)]"
        >
          <div
            style={{ gridTemplateColumns: `repeat(${bottomTradesTabs.length}, minmax(0, 1fr))` }}
            className="w-full max-w-3xl mx-auto grid px-1.5 py-1 gap-1"
          >
            {bottomTradesTabs.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`min-h-[52px] rounded-xl flex flex-col items-center justify-center gap-1 px-1 py-1.5 transition-all active:scale-95 ${
                    isActive
                      ? 'bg-orange-600/20 text-orange-400 border border-orange-500/30'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <span className={isActive ? 'text-orange-400' : 'text-slate-400'}>{item.icon}</span>
                  <span className="text-[11px] font-bold leading-none truncate">{item.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};

export default LayoutWrapper;