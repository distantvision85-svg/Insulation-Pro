
import React, { useState, useMemo } from 'react';
import { Project, SavedItem, ProjectSubTab, ProjectSpec } from '../../types';
import { ICONS } from '../../constants';
import { developProjectSpec } from '../../services/geminiService';
import { 
  ArrowLeft, 
  Plus, 
  Layout, 
  Layers, 
  FileText, 
  Settings, 
  Sparkles, 
  ClipboardList, 
  Activity, 
  Download, 
  ShoppingBag, 
  ScrollText,
  Calculator,
  DollarSign,
  Clock,
  Weight,
  TrendingUp,
  ChevronRight
} from 'lucide-react';

interface ProjectListProps {
  projects: Project[];
  onCreateProject: (name: string, client: string, initialSpec?: ProjectSpec) => void;
  onDeleteProject: (projectId: string) => void;
  onUpdateStatus: (projectId: string, status: Project['status']) => void;
  onUpdateSpec?: (projectId: string, spec: ProjectSpec) => void;
  onAddLog?: (projectId: string, message: string) => void;
}

const ProjectList: React.FC<ProjectListProps> = ({ projects, onCreateProject, onDeleteProject, onUpdateStatus, onUpdateSpec, onAddLog }) => {
  const [navStack, setNavStack] = useState<{
    mode: 'list' | 'project' | 'item';
    projectId?: string;
    itemId?: string;
  }>({ mode: 'list' });

  const [activeProjectTab, setActiveProjectTab] = useState<ProjectSubTab>(ProjectSubTab.MATERIALS);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectClient, setNewProjectClient] = useState('');
  const [devInput, setDevInput] = useState('');
  const [isDeveloping, setIsDeveloping] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  // Calculator State
  const [laborRate, setLaborRate] = useState(65);
  const [complexity, setComplexity] = useState(1.2);
  const [totalFootage, setTotalFootage] = useState(0);

  const selectedProject = projects.find(p => p.id === navStack.projectId);

  const filteredProjects = useMemo(() => {
    return projects.filter(p => showArchived ? p.status === 'archived' : p.status !== 'archived');
  }, [projects, showArchived]);

  const bomSummary = useMemo(() => {
    if (!selectedProject) return null;
    let totalSqFt = 0;
    let totalRollFt = 0;
    selectedProject.items.forEach(item => {
      const areaRes = item.results.find(r => r.label === 'Total Area');
      const rollRes = item.results.find(r => r.label.includes('Rolls'));
      if (areaRes) totalSqFt += parseFloat(areaRes.value as string) || 0;
      if (rollRes) totalRollFt += parseFloat(rollRes.value as string) || 0;
    });
    return { totalSqFt, totalRollFt, itemCount: selectedProject.items.length };
  }, [selectedProject]);

  const projectEstimates = useMemo(() => {
    if (!bomSummary) return null;
    const hours = (bomSummary.totalSqFt * 0.15 * complexity); // 0.15 hrs per sqft baseline
    const laborCost = hours * laborRate;
    const materialCost = bomSummary.totalSqFt * 4.5; // $4.50 per sqft baseline
    return { hours, laborCost, materialCost, total: laborCost + materialCost };
  }, [bomSummary, laborRate, complexity]);

  const handleCreate = () => {
    if (!newProjectName.trim()) return;
    onCreateProject(newProjectName.trim(), newProjectClient.trim() || 'General Client');
    resetForm();
  };

  const resetForm = () => {
    setNewProjectName('');
    setNewProjectClient('');
    setIsModalOpen(false);
  };

  const goBack = () => {
    if (navStack.mode === 'item') setNavStack(prev => ({ ...prev, mode: 'project', itemId: undefined }));
    else if (navStack.mode === 'project') setNavStack({ mode: 'list' });
  };

  if (navStack.mode === 'list') {
    return (
      <div className="flex flex-col h-full bg-slate-50 animate-in fade-in duration-500">
        <header className="bg-slate-900 px-6 pt-12 pb-10 rounded-b-[48px] text-white shadow-2xl relative overflow-hidden">
           <div className="relative z-10 flex justify-between items-center">
             <div>
               <h1 className="text-3xl font-black tracking-tight leading-none">Job Dashboard</h1>
               <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mt-2">Industrial Field Engineering</p>
             </div>
             <button onClick={() => setIsModalOpen(true)} className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-xl active:scale-90 transition-all">
                <Plus className="w-7 h-7" />
             </button>
           </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 py-6 space-y-4 pb-24 no-scrollbar">
          {filteredProjects.map(p => (
            <button key={p.id} onClick={() => setNavStack({ mode: 'project', projectId: p.id })} className="w-full text-left bg-white p-6 rounded-[32px] border border-slate-200 shadow-sm flex flex-col gap-5 hover:border-indigo-400 transition-all active:scale-[0.98]">
              <div className="flex justify-between items-start">
                 <div className="flex-1 overflow-hidden pr-4">
                    <h3 className="text-lg font-black text-slate-900 uppercase truncate leading-tight">{p.name}</h3>
                    <p className="text-[9px] font-bold text-slate-400 uppercase mt-1.5">{p.client}</p>
                 </div>
                 <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400"><Layout className="w-5 h-5" /></div>
              </div>
              <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                 <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-600 rounded-full transition-all duration-700" style={{ width: `${p.progress}%` }}></div>
                 </div>
                 <span className="text-[10px] font-black text-slate-900">{p.progress}%</span>
              </div>
            </button>
          ))}
        </main>

        {isModalOpen && (
          <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-[100] flex items-end sm:items-center justify-center p-4">
             <div className="bg-white w-full max-w-sm rounded-[48px] p-8 space-y-6 animate-in slide-in-from-bottom-20">
                <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Establish Project</h3>
                <div className="space-y-4">
                   <input autoFocus value={newProjectName} onChange={e => setNewProjectName(e.target.value)} placeholder="Project ID" className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 font-bold outline-none focus:ring-2 focus:ring-indigo-500" />
                   <input value={newProjectClient} onChange={e => setNewProjectClient(e.target.value)} placeholder="Client Name" className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 font-bold outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>
                <button onClick={handleCreate} disabled={!newProjectName} className="w-full py-5 bg-indigo-600 text-white rounded-[24px] font-black uppercase tracking-widest text-xs shadow-xl active:scale-95 transition-all">
                   Initialize Project
                </button>
                <button onClick={resetForm} className="w-full py-2 text-[10px] font-black text-slate-400 uppercase tracking-widest">Cancel</button>
             </div>
          </div>
        )}
      </div>
    );
  }

  if (navStack.mode === 'project' && selectedProject) {
    const p = selectedProject;
    return (
      <div className="flex flex-col h-full bg-slate-50 animate-in slide-in-from-right duration-300">
        <header className="bg-white border-b border-slate-200 sticky top-0 z-[60]">
          <div className="p-4 flex items-center gap-4">
            <button onClick={goBack} className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center text-slate-500 active:bg-slate-200 transition-colors"><ArrowLeft className="w-4 h-4" /></button>
            <div className="overflow-hidden">
               <h2 className="text-lg font-black text-slate-900 uppercase truncate tracking-tight leading-none">{p.name}</h2>
               <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mt-1">{p.client}</p>
            </div>
          </div>
          <div className="flex px-4 overflow-x-auto no-scrollbar gap-1">
            {[
              { id: ProjectSubTab.MATERIALS, label: 'Take-off', icon: <Layers className="w-3.5 h-3.5" /> },
              { id: ProjectSubTab.BOM, label: 'BOM / Shop', icon: <ShoppingBag className="w-3.5 h-3.5" /> },
              { id: ProjectSubTab.DEVELOP, label: 'Costing Lab', icon: <Calculator className="w-3.5 h-3.5" /> },
              { id: ProjectSubTab.LOGS, label: 'Journal', icon: <FileText className="w-3.5 h-3.5" /> }
            ].map(tab => (
              <button key={tab.id} onClick={() => setActiveProjectTab(tab.id)} className={`flex-none flex items-center gap-2 px-5 py-5 text-[10px] font-black uppercase tracking-widest transition-all border-b-4 ${activeProjectTab === tab.id ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-400'}`}>
                {tab.icon} {tab.label}
              </button>
            ))}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 space-y-4 pb-32 no-scrollbar">
          {activeProjectTab === ProjectSubTab.DEVELOP && (
            <div className="space-y-6 animate-in fade-in duration-500">
              {/* Project Estimator Calculator */}
              <div className="bg-slate-900 rounded-[48px] p-8 text-white shadow-2xl space-y-8 relative overflow-hidden border border-white/5">
                <div className="flex justify-between items-center relative z-10">
                   <div>
                     <h3 className="text-xl font-black uppercase tracking-tight">Project Budget Lab</h3>
                     <p className="text-[9px] font-black text-indigo-400 uppercase tracking-[0.2em] mt-1">Advanced Estimation Engine</p>
                   </div>
                   <TrendingUp className="w-8 h-8 text-indigo-500 opacity-40" />
                </div>

                <div className="grid grid-cols-1 gap-6">
                   <div className="space-y-3">
                      <div className="flex justify-between px-1">
                         <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Shop Labor Rate</label>
                         <span className="text-[10px] font-black text-indigo-400">${laborRate}/hr</span>
                      </div>
                      <input type="range" min="40" max="150" value={laborRate} onChange={e => setLaborRate(parseInt(e.target.value))} className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500" />
                   </div>
                   
                   <div className="space-y-3">
                      <div className="flex justify-between px-1">
                         <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Job Complexity Factor</label>
                         <span className="text-[10px] font-black text-amber-400">x{complexity.toFixed(1)}</span>
                      </div>
                      <input type="range" min="1" max="3" step="0.1" value={complexity} onChange={e => setComplexity(parseFloat(e.target.value))} className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500" />
                   </div>
                </div>

                <div className="bg-white/5 rounded-[32px] p-6 border border-white/5 space-y-4">
                   <div className="flex justify-between items-center">
                      <div className="flex items-center gap-3">
                         <Clock className="w-4 h-4 text-slate-400" />
                         <span className="text-[10px] font-black uppercase text-slate-400">Est. Labor Time</span>
                      </div>
                      <span className="text-xl font-black tabular-nums">{projectEstimates?.hours.toFixed(1)} <small className="text-[10px] opacity-60">HRS</small></span>
                   </div>
                   <div className="flex justify-between items-center">
                      <div className="flex items-center gap-3">
                         <DollarSign className="w-4 h-4 text-emerald-500" />
                         <span className="text-[10px] font-black uppercase text-slate-400">Est. Project Total</span>
                      </div>
                      <span className="text-xl font-black text-emerald-500 tabular-nums">${projectEstimates?.total.toLocaleString(undefined, {minimumFractionDigits: 0, maximumFractionDigits: 0})}</span>
                   </div>
                </div>

                <button 
                  onClick={async () => {
                    setIsDeveloping(true);
                    const prompt = `Calculate detailed specs for project: ${p.name}. Metal Area: ${bomSummary?.totalSqFt} sqft. Complexity: ${complexity}. Labor Rate: ${laborRate}.`;
                    const spec = await developProjectSpec(prompt);
                    if (spec && onUpdateSpec) onUpdateSpec(p.id, spec);
                    setIsDeveloping(false);
                  }}
                  className="w-full py-5 bg-indigo-600 text-white rounded-3xl font-black uppercase tracking-[0.2em] text-[10px] shadow-xl active:scale-95 transition-all flex items-center justify-center gap-3"
                >
                  {isDeveloping ? <Activity className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  Generate AI Engineering Spec
                </button>
              </div>

              {p.developmentSpec && (
                <div className="space-y-4 animate-in slide-in-from-bottom-6">
                   <SpecSection title="Project Velocity Plan" items={p.developmentSpec.recommendedSystems} icon={<Settings className="text-indigo-400" />} />
                   <SpecSection title="Component Checklist" items={p.developmentSpec.materialChecklist} icon={<ClipboardList className="text-cyan-400" />} />
                </div>
              )}
            </div>
          )}

          {activeProjectTab === ProjectSubTab.MATERIALS && (
            <div className="space-y-3 animate-in fade-in">
              {p.items.length === 0 ? (
                <div className="text-center py-24 opacity-30 uppercase text-[10px] font-black tracking-widest flex flex-col items-center gap-4">
                  <Calculator className="w-12 h-12" />
                  No Calculations Recorded
                </div>
              ) : p.items.map(item => (
                <button key={item.id} onClick={() => setNavStack(prev => ({ ...prev, mode: 'item', itemId: item.id }))} className="w-full text-left bg-white p-5 rounded-[32px] border border-slate-200 flex items-center gap-4 active:scale-98 transition-all hover:border-indigo-500 shadow-sm">
                   <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-xl ${item.type === 'insulation' ? 'bg-indigo-50 text-indigo-600' : 'bg-cyan-50 text-cyan-600'}`}>
                     {item.type === 'insulation' ? <Layers className="w-6 h-6" /> : <Layout className="w-6 h-6" />}
                   </div>
                   <div className="flex-1 overflow-hidden">
                     <h4 className="text-sm font-black text-slate-900 uppercase truncate">{item.name}</h4>
                     <p className="text-[9px] text-slate-400 font-bold uppercase mt-1">{new Date(item.timestamp).toLocaleDateString()} • {item.type}</p>
                   </div>
                   <ChevronRight className="w-4 h-4 text-slate-300" />
                </button>
              ))}
            </div>
          )}

          {activeProjectTab === ProjectSubTab.BOM && bomSummary && (
            <div className="space-y-6 animate-in fade-in">
               <div className="bg-slate-900 p-8 rounded-[40px] text-white shadow-2xl space-y-6 relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-8 opacity-10"><ScrollText className="w-24 h-24" /></div>
                  <h3 className="text-xl font-black uppercase tracking-tight">Shop Procurement BOM</h3>
                  <div className="grid grid-cols-2 gap-4">
                     <div className="bg-white/10 p-5 rounded-3xl border border-white/10">
                        <span className="block text-[8px] font-black uppercase opacity-60 mb-1">Total Fabric Area</span>
                        <span className="text-xl font-black tabular-nums">{bomSummary.totalSqFt.toFixed(1)} <small className="text-[10px] opacity-60">SQ FT</small></span>
                     </div>
                     <div className="bg-white/10 p-5 rounded-3xl border border-white/10">
                        <span className="block text-[8px] font-black uppercase opacity-60 mb-1">Total Roll Stock</span>
                        <span className="text-xl font-black tabular-nums">{bomSummary.totalRollFt.toFixed(1)} <small className="text-[10px] opacity-60">LIN FT</small></span>
                     </div>
                  </div>
               </div>

               <div className="space-y-3">
                  {p.items.map(item => (
                    <div key={item.id} className="bg-white p-5 rounded-[32px] border border-slate-200 flex justify-between items-center shadow-sm">
                       <div className="flex items-center gap-4">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${item.type === 'insulation' ? 'bg-indigo-50 text-indigo-600' : 'bg-cyan-50 text-cyan-600'}`}>
                            {item.type === 'insulation' ? <Layers className="w-5 h-5" /> : <Layout className="w-5 h-5" />}
                          </div>
                          <div>
                            <p className="text-xs font-black uppercase text-slate-900">{item.name}</p>
                            <p className="text-[9px] font-bold text-slate-400 uppercase">{item.type}</p>
                          </div>
                       </div>
                       <div className="text-right">
                          <p className="text-sm font-black text-indigo-600">{item.results.find(r => r.label === 'Total Area' || r.label === 'Stretchout')?.value}</p>
                       </div>
                    </div>
                  ))}
               </div>

               <button className="w-full py-5 bg-indigo-600 text-white rounded-3xl font-black uppercase tracking-[0.2em] text-[10px] shadow-xl flex items-center justify-center gap-3 active:scale-95 transition-all">
                  <Download className="w-4 h-4" /> Export Fabrication List
               </button>
            </div>
          )}
        </main>
      </div>
    );
  }

  return null;
};

const SpecSection = ({ title, items, icon }: any) => (
  <div className="bg-white rounded-[40px] border border-slate-200 shadow-sm overflow-hidden">
    <div className="bg-slate-900 px-8 py-6 flex items-center gap-4">
       <div className="w-10 h-10 bg-white/5 rounded-xl flex items-center justify-center">{icon}</div>
       <h4 className="text-[10px] font-black text-white uppercase tracking-widest">{title}</h4>
    </div>
    <div className="p-8 space-y-3">
       {items.map((item: string, i: number) => (
         <div key={i} className="flex gap-4">
            <span className="text-indigo-400 font-black">•</span>
            <p className="text-xs font-bold text-slate-600 uppercase leading-relaxed">{item}</p>
         </div>
       ))}
    </div>
  </div>
);

export default ProjectList;
