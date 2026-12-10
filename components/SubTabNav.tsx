
import React from 'react';
import { SubTab } from '../types';

interface SubTabNavProps {
  activeSubTab: SubTab;
  setActiveSubTab: (tab: SubTab) => void;
  labels?: Partial<Record<SubTab, string>>;
}

const SubTabNav: React.FC<SubTabNavProps> = ({ activeSubTab, setActiveSubTab, labels = {} }) => {
  // Determine which tabs to show based on standard set plus whatever is provided in labels
  const tabs = [SubTab.INPUT, SubTab.RESULTS, SubTab.DRAWING];
  if (labels[SubTab.GUIDE] || activeSubTab === SubTab.GUIDE) tabs.push(SubTab.GUIDE);
  if (labels[SubTab.PROCEDURE] || activeSubTab === SubTab.PROCEDURE) tabs.push(SubTab.PROCEDURE);

  return (
    <div className="flex bg-white border-b border-slate-200 sticky top-0 z-30">
      {tabs.map((st) => (
        <button
          key={st}
          onClick={() => setActiveSubTab(st)}
          className={`flex-1 py-3 text-[10px] font-bold uppercase tracking-wider transition-all border-b-2 ${
            activeSubTab === st 
              ? 'border-indigo-600 text-indigo-600 bg-indigo-50/30' 
              : 'border-transparent text-slate-400'
          }`}
        >
          {labels[st] || st}
        </button>
      ))}
    </div>
  );
};

export default SubTabNav;