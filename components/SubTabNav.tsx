import React from 'react';
import { SubTab } from '../types';

interface SubTabNavProps {
  activeSubTab: SubTab;
  setActiveSubTab: (tab: SubTab) => void;
  labels?: Partial<Record<SubTab, string>>;
}

const SubTabNav: React.FC<SubTabNavProps> = ({ activeSubTab, setActiveSubTab, labels = {} }) => {
  const tabs = [SubTab.INPUT, SubTab.RESULTS, SubTab.DRAWING];
  if (labels[SubTab.GUIDE] || activeSubTab === SubTab.GUIDE) tabs.push(SubTab.GUIDE);
  if (labels[SubTab.PROCEDURE] || activeSubTab === SubTab.PROCEDURE) tabs.push(SubTab.PROCEDURE);

  return (
    <div className="flex bg-slate-900/95 backdrop-blur-md border-b border-white/10 sticky top-0 z-30 px-2 gap-1">
      {tabs.map((st) => {
        const isActive = activeSubTab === st;
        return (
          <button
            key={st}
            type="button"
            onClick={() => setActiveSubTab(st)}
            className={`flex-1 min-h-[44px] py-2.5 px-2 text-[11px] font-black uppercase tracking-wider transition-all border-b-2 rounded-t-xl ${
              isActive
                ? 'border-orange-500 text-white bg-orange-500/15'
                : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/5'
            }`}
          >
            {labels[st] || st}
          </button>
        );
      })}
    </div>
  );
};

export default SubTabNav;