
import React, { useState, useMemo } from 'react';
import { SubTab, InsulationData, CalculationResult, Project, SavedItem, GlobalPipeSpecs } from '../../types';
import SubTabNav from '../../components/SubTabNav';
import { ICONS, PIPE_SYSTEMS, PIPE_MATERIALS, INSULATION_TYPES, JACKET_TYPES, PIPE_SIZES, FITTING_CHARTS } from '../../constants';
import { Scroll, PackageCheck } from 'lucide-react';

interface InsulationCalcProps {
  projects?: Project[];
  onSave?: (projectId: string, item: Omit<SavedItem, 'id' | 'timestamp'>) => void;
  pipeSpecs: GlobalPipeSpecs;
  onPipeSpecsChange: (specs: Partial<GlobalPipeSpecs>) => void;
}

type DrawingView = 'section' | 'isometric' | 'pattern';

const THICKNESS_OPTIONS = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0];
const OVERLAP_OPTIONS = [1, 2, 3];
const ROLL_WIDTHS = [36, 48];

const COMMON_FITTINGS = [
  { id: '90lr', label: '90° LR Elbow' },
  { id: '90sr', label: '90° SR Elbow' },
  { id: '45elbow', label: '45° Elbow' },
  { id: 'tee', label: 'Standard Tee' },
  { id: 'valve', label: 'Globe/Gate Valve' },
  { id: 'bevel', label: 'Bevel' },
  { id: 'endcap', label: 'End Cap' },
];

const InsulationCalc: React.FC<InsulationCalcProps> = ({ projects = [], onSave, pipeSpecs, onPipeSpecsChange }) => {
  const [activeSubTab, setActiveSubTab] = useState<SubTab>(SubTab.INPUT);
  const [drawingView, setDrawingView] = useState<DrawingView>('section');
  const [lapClock, setLapClock] = useState<number>(12);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [itemName, setItemName] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState(projects[0]?.id || '');

  const [data, setData] = useState<Omit<InsulationData, 'pipeOD' | 'nominalSize' | 'pipeMaterial'>>({
    thickness: 1.5,
    length: 100,
    layerCount: 1,
    overlap: 2,
    rollWidth: 36,
    pipeSystem: PIPE_SYSTEMS[0],
    insulationType: INSULATION_TYPES[0],
    jacketType: JACKET_TYPES[0],
    lapLength: 2,
    hemLength: 0.5,
    elbowRadius: 'LR',
    customRadius: 12,
    fittings: COMMON_FITTINGS.reduce<Record<string, number>>((acc, f) => ({ ...acc, [f.id]: 0 }), {})
  });

  const fullData: InsulationData = {
    ...data,
    pipeOD: pipeSpecs.od,
    nominalSize: pipeSpecs.nominal,
    pipeMaterial: pipeSpecs.material
  };

  const lookupFittingSize = (chartName: string) => {
    const chart = FITTING_CHARTS[chartName];
    if (!chart) return null;
    const nps = fullData.nominalSize;
    const thick = fullData.thickness.toString();
    if (chart[nps] && chart[nps][thick]) return chart[nps][thick];
    return "N/A";
  };

  const updateFittingCount = (id: string, delta: number) => {
    setData(prev => ({
      ...prev,
      fittings: {
        ...prev.fittings,
        [id]: Math.max(0, (prev.fittings?.[id] || 0) + delta)
      }
    }));
  };

  const results = useMemo<CalculationResult[]>(() => {
    const jacketOD = fullData.pipeOD + (fullData.thickness * 2 * fullData.layerCount);
    const circumference = Math.PI * jacketOD;
    const cutLength = circumference + fullData.overlap;
    const surfaceArea = (circumference * fullData.length) / 12;
    
    // Roll Estimation Logic: How many linear feet of metal roll do we need?
    // We assume each piece is 'rollWidth' wide. 
    // Number of pieces = Total Length / (rollWidth - endLap)
    const endLap = 2; // Standard 2" end lap for metal
    const effectiveWidth = (fullData.rollWidth - endLap) / 12;
    const piecesNeeded = Math.ceil(fullData.length / effectiveWidth);
    const rollLinearFeet = (piecesNeeded * cutLength) / 12;

    const totalFittings = (Object.values(fullData.fittings || {}) as number[]).reduce((a, b) => a + b, 0);
    const jacketSize = lookupFittingSize('SAFETYJACS');

    return [
      { label: 'Jacket OD', value: jacketOD.toFixed(3), unit: 'in' },
      { label: 'Jacket Size', value: jacketSize || '---', unit: '#' },
      { label: 'Circumference', value: circumference.toFixed(3), unit: 'in' },
      { label: 'Fabrication Cut', value: cutLength.toFixed(3), unit: 'in' },
      { label: 'Total Area', value: surfaceArea.toFixed(2), unit: 'sq ft' },
      { label: 'Metal Rolls Req.', value: rollLinearFeet.toFixed(1), unit: 'lin ft' },
    ];
  }, [fullData]);

  const handleSave = () => {
    if (onSave && selectedProjectId && itemName) {
      onSave(selectedProjectId, {
        name: itemName,
        type: 'insulation',
        parameters: fullData,
        results: results
      });
      setShowSaveDialog(false);
      setItemName('');
    }
  };

  const renderContent = () => {
    switch (activeSubTab) {
      case SubTab.INPUT:
        return (
          <div className="p-4 space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300 pb-24">
            <section className="space-y-3">
              <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">System & Piping</h3>
              <div className="bg-white p-5 rounded-3xl border border-slate-200 space-y-4 shadow-sm">
                <SelectField label="Pipe System" value={data.pipeSystem} options={PIPE_SYSTEMS} onChange={v => setData({...data, pipeSystem: v})} />
                <div className="grid grid-cols-2 gap-4">
                  <SelectField label="Nominal NPS" value={pipeSpecs.nominal} options={PIPE_SIZES.map(s => s.nominal)} onChange={v => onPipeSpecsChange({ nominal: v })} />
                  <div className="bg-indigo-50/30 p-3 rounded-2xl border border-indigo-100">
                    <label className="block text-[10px] font-bold text-indigo-600 uppercase tracking-widest mb-1.5 px-1">Linear Footage</label>
                    <input type="number" value={data.length} onChange={(e) => setData({...data, length: parseFloat(e.target.value) || 0})} className="w-full bg-white border border-slate-200 rounded-xl p-2 font-bold text-slate-800 outline-none" />
                  </div>
                </div>
              </div>
            </section>

            <section className="space-y-3">
              <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">Metal Jacketing Spec</h3>
              <div className="bg-white p-5 rounded-3xl border border-slate-200 space-y-4 shadow-sm">
                <div className="grid grid-cols-2 gap-4">
                  <SelectField label="Thickness (in)" value={data.thickness} options={THICKNESS_OPTIONS} onChange={v => setData({...data, thickness: parseFloat(v)})} />
                  <SelectField label="Roll Width" value={data.rollWidth} options={ROLL_WIDTHS} displayMap={{"36": "36\" (Standard)", "48": "48\" (Wide)"}} onChange={v => setData({...data, rollWidth: parseInt(v) as any})} />
                </div>
                <SelectField label="Jacket Material" value={data.jacketType} options={JACKET_TYPES} onChange={v => setData({...data, jacketType: v})} />
                <div className="grid grid-cols-2 gap-4">
                   <SelectField label="Lap (in)" value={data.overlap} options={OVERLAP_OPTIONS} onChange={v => setData({...data, overlap: parseFloat(v)})} />
                   <SelectField label="Layers" value={data.layerCount} options={[1, 2]} onChange={v => setData({...data, layerCount: parseInt(v)})} />
                </div>
              </div>
            </section>
          </div>
        );
      case SubTab.RESULTS:
        return (
          <div className="p-4 space-y-4 animate-in fade-in duration-300 pb-24">
            <div className="grid grid-cols-1 gap-3">
              {results.map((res, i) => (
                <div key={i} className={`flex justify-between items-center bg-white p-5 rounded-3xl border border-slate-200 shadow-sm ${res.label.includes('Rolls') ? 'bg-indigo-50 border-indigo-200' : ''}`}>
                  <div className="flex items-center gap-2">
                    {res.label.includes('Rolls') && <Scroll className="w-4 h-4 text-indigo-600" />}
                    <span className="text-slate-500 font-bold uppercase text-[10px] tracking-widest">{res.label}</span>
                  </div>
                  <span className={`text-lg font-black ${res.label.includes('Rolls') ? 'text-indigo-600' : 'text-slate-900'}`}>
                    {res.value} <small className="text-slate-400 font-medium text-xs uppercase">{res.unit}</small>
                  </span>
                </div>
              ))}
            </div>

            <div className="p-6 bg-slate-900 rounded-[32px] text-white shadow-xl space-y-3">
               <div className="flex items-center gap-2">
                 <PackageCheck className="w-4 h-4 text-emerald-400" />
                 <h4 className="text-[10px] font-black uppercase tracking-widest text-emerald-400">Procurement Summary</h4>
               </div>
               <p className="text-xs font-bold leading-relaxed opacity-80 uppercase">
                 This system requires {results.find(r => r.label.includes('Rolls'))?.value} linear feet of {data.rollWidth}" {data.jacketType} jacketing. Total area for thermal loss calcs is {results.find(r => r.label === 'Total Area')?.value} sq ft.
               </p>
            </div>

            <button onClick={() => setShowSaveDialog(true)} className="w-full bg-indigo-600 text-white font-black py-5 rounded-3xl flex items-center justify-center gap-3 shadow-xl active:scale-95 transition-all mt-4 text-xs uppercase tracking-[0.2em]">
              {ICONS.PLUS} Save Project Item
            </button>
          </div>
        );
      case SubTab.DRAWING:
        const jacketSize = lookupFittingSize('SAFETYJACS');
        const jacketOD = fullData.pipeOD + (fullData.thickness * 2 * fullData.layerCount);
        const cutLength = Math.PI * jacketOD + fullData.overlap;

        return (
          <div className="p-4 space-y-4 animate-in fade-in duration-300 pb-24">
            <div className="flex bg-white rounded-2xl p-1 shadow-sm border border-slate-200">
              {(['section', 'isometric', 'pattern'] as DrawingView[]).map((view) => (
                <button key={view} onClick={() => setDrawingView(view)} className={`flex-1 py-2 text-[10px] font-bold uppercase tracking-widest rounded-xl transition-all ${drawingView === view ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400'}`}>
                  {view}
                </button>
              ))}
            </div>

            <div className="w-full aspect-square bg-[#f8f9fa] rounded-[40px] border border-slate-200 flex items-center justify-center p-6 relative shadow-inner">
               <svg viewBox="0 0 200 200" className="w-full h-full">
                  {drawingView === 'section' && (
                    <g transform={`rotate(${(lapClock - 12) * 30}, 100, 100)`}>
                      <circle cx="100" cy="100" r="30" fill="#94a3b8" />
                      <circle cx="100" cy="100" r="45" fill="none" stroke="#4f46e5" strokeWidth="3" />
                      <path d="M 100 52 L 100 40" stroke="#4f46e5" strokeWidth="2" strokeLinecap="round" />
                    </g>
                  )}
                  {drawingView === 'pattern' && (
                    <g transform="translate(20, 50)">
                       <rect x="0" y="0" width="160" height="100" fill="#fff" stroke="#4f46e5" strokeWidth="2" />
                       <path d="M 10 0 L 10 100" stroke="#f43f5e" strokeWidth="1" strokeDasharray="4 2" />
                       <path d="M 150 0 L 150 100" stroke="#f43f5e" strokeWidth="1" strokeDasharray="4 2" />
                       <text x="80" y="55" textAnchor="middle" fontSize="10" fill="#4f46e5" fontWeight="black">CUT: {cutLength.toFixed(2)}"</text>
                       <text x="80" y="115" textAnchor="middle" fontSize="6" fill="#94a3b8" fontWeight="bold">HEM & OVERLAP ALLOWANCE INCL.</text>
                    </g>
                  )}
               </svg>
            </div>
          </div>
        );
      default: return null;
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50">
      <SubTabNav activeSubTab={activeSubTab} setActiveSubTab={setActiveSubTab} labels={{ [SubTab.GUIDE]: 'Fittings' }} />
      <div className="flex-1 overflow-y-auto no-scrollbar">{renderContent()}</div>
      {showSaveDialog && (
        <SaveDialog itemName={itemName} setItemName={setItemName} selectedProjectId={selectedProjectId} setSelectedProjectId={setSelectedProjectId} projects={projects} onSave={handleSave} onClose={() => setShowSaveDialog(false)} />
      )}
    </div>
  );
};

const SelectField = ({ label, value, options, onChange, displayMap }: any) => (
  <div className="flex-1">
    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 px-1">{label}</label>
    <select value={value} onChange={(e) => onChange(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-bold text-slate-700 outline-none appearance-none shadow-sm">
      {options.map((opt: any) => <option key={opt} value={opt}>{displayMap?.[opt] || opt + (typeof opt === 'number' ? '"' : '')}</option>)}
    </select>
  </div>
);

const SaveDialog = ({ itemName, setItemName, selectedProjectId, setSelectedProjectId, projects, onSave, onClose }: any) => (
  <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[200] flex items-end sm:items-center justify-center p-4">
    <div className="bg-white w-full max-w-sm rounded-[40px] overflow-hidden shadow-2xl animate-in slide-in-from-bottom-10">
      <div className="p-8 space-y-6">
        <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight">Archive Take-off</h3>
        <div className="space-y-4">
          <input autoFocus value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="e.g. Unit 4 Steam Line" className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-600" />
          <select value={selectedProjectId} onChange={(e) => setSelectedProjectId(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 font-bold text-slate-700">
            {projects.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <button onClick={onSave} disabled={!itemName || !selectedProjectId} className="w-full py-5 text-xs font-black uppercase tracking-widest bg-indigo-600 text-white rounded-[24px] shadow-xl active:scale-95 disabled:opacity-50 transition-all">
          Save To Project
        </button>
      </div>
    </div>
  </div>
);

export default InsulationCalc;
