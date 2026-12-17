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
    <div
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
      className="grid w-full bg-slate-900/95 backdrop-blur-md border-b border-white/10 sticky top-0 z-30 px-1.5 sm:px-2 gap-1"
    >
      {tabs.map((st) => {
        const isActive = activeSubTab === st;
        return (
          <button
            key={st}
            type="button"
            onClick={() => setActiveSubTab(st)}
            className={`min-w-0 min-h-[44px] py-2 px-1 sm:px-2 flex items-center justify-center text-center text-[10px] sm:text-[11px] leading-tight font-black uppercase tracking-normal sm:tracking-wider transition-all border-b-2 rounded-t-xl ${
              isActive
                ? 'border-orange-500 text-white bg-orange-500/15'
                : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/5'
            }`}
          >
            <span className="line-clamp-2 break-words">{labels[st] || st}</span>
          </button>
        );
      })}
    </div>
  );
};

export default SubTabNav;
