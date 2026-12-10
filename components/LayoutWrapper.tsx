import React, { useState } from 'react';
import { Tab } from '../types';
import { ICONS } from '../constants';
import { Home, Menu, X, Activity, ShieldCheck, Flame, Snowflake, HardHat } from 'lucide-react';

interface LayoutWrapperProps {
  children: React.ReactNode;
  activeTab: Tab;
  setActiveTab: (tab: Tab) => void;
  title: string;
  themeColor?: string;
}

const LayoutWrapper: React.FC<LayoutWrapperProps> = ({ children, activeTab, setActiveTab, title, themeColor = '#0f172a' }) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const isHome = activeTab === Tab.HOME;

  const navItems = [
    { id: Tab.HOME, label: 'Field Station', icon: <Home className="w-5 h-5" /> },
    { id: Tab.PROJECTS, label: 'Job Dashboard', icon: ICONS.PROJECTS },
    { id: Tab.INSULATION, label: 'Take-off Lab', icon: ICONS.INSULATION },
    { id: Tab.LAYOUT, label: 'Fitting Drafting', icon: ICONS.LAYOUT },
    { id: Tab.ADVANCED, label: 'Thermal AI Advisor', icon: ICONS.ADVANCED },
    { id: Tab.SETTINGS, label: 'Station Config', icon: ICONS.SETTINGS },
  ];

  const handleNav = (tab: Tab) => {
    setActiveTab(tab);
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
                <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Field Certified v2.8</p>
              </div>
            </div>
            <button onClick={() => setIsMenuOpen(false)} className="p-2 bg-white/5 rounded-xl text-slate-400">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-2 no-scrollbar">
            {navItems.map((item) => {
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

      {/* Main Header */}
      <header
        style={!isHome ? { backgroundColor: themeColor } : undefined}
        className={`shrink-0 z-50 transition-all duration-300 pt-[env(safe-area-inset-top)] ${isHome ? 'bg-slate-950/0 absolute top-0 left-0 right-0' : 'text-white border-b border-white/10 shadow-lg'}`}
      >
        <div className="w-full max-w-3xl mx-auto flex items-center justify-between px-4 sm:px-6 py-3">
          <div className="flex items-center gap-3.5">
            <button
              onClick={() => setIsMenuOpen(true)}
              className={`w-11 h-11 rounded-2xl flex items-center justify-center active:scale-90 transition-all border ${isHome ? 'bg-white/10 border-white/10 text-white backdrop-blur-md' : 'bg-white/10 border-white/10 text-slate-200'}`}
            >
              <Menu className="w-5 h-5" />
            </button>
            {!isHome && (
              <div>
                <h1 className="text-lg font-black tracking-tight uppercase leading-none">{title}</h1>
                <p className="text-[8px] text-orange-400 font-bold uppercase tracking-[0.2em] mt-1">Industrial Field Unit</p>
              </div>
            )}
          </div>
          {!isHome && (
            <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl flex items-center justify-center shadow-lg shadow-orange-900/20">
              <span className="text-xs font-black italic text-white">PRO</span>
            </div>
          )}
        </div>
      </header>

      <main className="flex-1 overflow-y-auto bg-slate-950 no-scrollbar relative pb-[env(safe-area-inset-bottom)]">
        <div className="w-full max-w-3xl mx-auto min-h-full h-full">
          {children}
        </div>
      </main>
    </div>
  );
};

export default LayoutWrapper;