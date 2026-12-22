import React from 'react';
import { SubTab } from '../types';
import SubTabBar from './SubTabBar';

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
    <SubTabBar
      layout="grid"
      activeId={activeSubTab}
      onChange={(id) => setActiveSubTab(id as SubTab)}
      items={tabs.map((st) => ({
        id: st,
        label: labels[st] || st,
      }))}
    />
  );
};

export default SubTabNav;
