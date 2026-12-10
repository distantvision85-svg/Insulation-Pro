
import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { PIPE_SIZES } from '../../../constants';
import { DraftView } from '../../../types';
import { MetalSheet, FabLine, ProjectionLine, DimensionLine } from '../DraftingPrimitives';
import { DRAFTING_DATABASE } from '../DraftingDatabase';
import { Ruler, ChevronDown, Activity, Layers, Scissors, Target } from 'lucide-react';

const COLORS = {
  HEADER: "#475569",     
  BRANCH_ARC: "#f97316", 
  INTERSECT: "#f43f5e",  
  PROJECTION: "#06b6d4", 
  TEXT_ORANGE: "#f97316",
  TEXT_CYAN: "#06b6d4",
  AXIS: "rgba(255, 255, 255, 0.25)",
};

const getPipeOD = (nominal: string) => {
  const size = PIPE_SIZES.find(s => s.nominal === nominal);
  return size?.ips || 0;
};

export const BullheadTeeModule: LayoutModule = {
  type: 'bullhead-tee',
  label: 'Expert Bullhead Junction',
  procedure: DRAFTING_DATABASE['tee'],
  
  calculate: (params) => {
    const mNom = params.mainNominal || "6";
    const bNom = params.branchNominal || "8";
    const insul = params.insulationThickness || 1.5;
    
    const mainOD = getPipeOD(mNom) + (insul * 2);
    const branchOD = getPipeOD(bNom) + (insul * 2);

    const mainR = mainOD / 2;
    const branchR = branchOD / 2;
    const ordCount = params.ordinateCount || 24;
    const lap = params.lap || 2;
    
    const ordinates = [];
    for (let i = 0; i <= ordCount; i++) {
      const phi = (i * 360 / ordCount) * Math.PI / 180;
      const x = branchR * Math.cos(phi);
      // For bullheads, if branch is larger, we need to handle the overlap carefully
      const safeX = Math.min(mainR - 0.001, Math.abs(x));
      const h = mainR - Math.sqrt(Math.pow(mainR, 2) - Math.pow(safeX, 2));
      
      ordinates.push({ index: i, label: (i+1).toString(), value: h + (params.beadCrimpAllowance || 0.5), phi });
    }

    return {
      results: [
        { label: 'Bull Branch OD (Insulated)', value: branchOD.toFixed(3), unit: 'in' },
        { label: 'Header Run OD (Insulated)', value: mainOD.toFixed(3), unit: 'in' },
        { label: 'Saddle Depth (Max)', value: Math.max(...ordinates.map(o => o.value)).toFixed(3), unit: 'in' },
        { label: 'Fabrication Stretchout', value: (Math.PI * branchOD + lap).toFixed(2), unit: 'in' }
      ],
      ordinates,
      validation: {
        isFeasible: true,
        metrics: [
           { id: 'ratio', label: 'Flow Geometry', status: branchOD > mainOD ? 'pass' : 'warn', message: 'Standard bullheads utilize larger branches for distribution.' }
        ]
      }
    };
  },

  Inputs: ({ params, setParams }) => (
    <div className="space-y-6 pb-20 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="bg-slate-900 p-6 rounded-[40px] border border-white/5 shadow-2xl space-y-6">
        <div className="flex items-center gap-2 px-1">
          <Target className="w-4 h-4 text-indigo-400" />
          <label className="text-[10px] font-black text-white uppercase tracking-widest">Main Station Header</label>
        </div>
        <div className="relative">
          <select 
            value={params.mainNominal || "6"} 
            onChange={e => setParams({...params, mainNominal: e.target.value})} 
            className="w-full bg-slate-800 p-4 rounded-2xl font-black text-white border border-white/5 appearance-none focus:border-indigo-600 outline-none"
          >
            {PIPE_SIZES.filter(s => s.ips > 0).map(s => <option key={s.nominal} value={s.nominal}>{s.nominal}" NPS</option>)}
          </select>
          <ChevronDown className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none w-4 h-4" />
        </div>
      </div>

      <div className="bg-slate-900 p-6 rounded-[40px] border border-white/5 shadow-2xl space-y-6">
        <div className="flex items-center gap-2 px-1">
          <Layers className="w-4 h-4 text-orange-400" />
          <label className="text-[10px] font-black text-white uppercase tracking-widest">Bull Branch Pipe</label>
        </div>
        <div className="relative">
          <select 
            value={params.branchNominal || "8"} 
            onChange={e => setParams({...params, branchNominal: e.target.value})} 
            className="w-full bg-slate-800 p-4 rounded-2xl font-black text-white border border-white/5 appearance-none focus:border-orange-600 outline-none"
          >
            {PIPE_SIZES.filter(s => s.ips > 0).map(s => <option key={s.nominal} value={s.nominal}>{s.nominal}" NPS</option>)}
          </select>
          <ChevronDown className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none w-4 h-4" />
        </div>
      </div>

      <div className="bg-slate-900 p-6 rounded-[40px] border border-white/5 shadow-2xl space-y-5">
         <div className="flex items-center gap-2 px-1">
            <Scissors className="w-4 h-4 text-emerald-400" />
            <h4 className="text-[10px] font-black text-white uppercase tracking-widest">Seam Control</h4>
         </div>
         <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="space-y-1">
              <label className="text-[7px] font-black text-slate-500 uppercase ml-2">Lap Allowance</label>
              <select value={params.lap || 2} onChange={e => setParams({...params, lap: parseFloat(e.target.value)})} className="w-full bg-slate-800 p-3 rounded-2xl font-black text-white border border-white/5 text-[10px]">
                 {[1, 1.5, 2, 2.5, 3].map(v => <option key={v} value={v}>{v.toFixed(1)}" Lap</option>)}
              </select>
            </div>
            <div className="text-right flex flex-col justify-end">
              <p className="text-[9px] font-black text-indigo-400 uppercase tracking-widest">Expert Mode</p>
            </div>
         </div>
      </div>
    </div>
  ),

  Renderer: ({ view, params, ordinates }) => {
    const mOD = getPipeOD(params.mainNominal || "6") + 2 * (params.insulationThickness || 1.5);
    const bOD = getPipeOD(params.branchNominal || "8") + 2 * (params.insulationThickness || 1.5);
    const scale = 110 / Math.max(mOD, bOD, 12);
    const rM = (mOD / 2) * scale, rB = (bOD / 2) * scale;

    if (view === DraftView.PROFILE) {
      return (
        <g transform="translate(0, 30)">
          <circle cx={0} cy={0} r={rM} fill="none" stroke={COLORS.HEADER} strokeWidth="2.5" />
          <rect x={-rB} y={-rM - 80} width={rB*2} height={80} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="2" />
          <ProjectionLine x1={-80} y1={0} x2={80} y2={0} type="axis" />
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      const circWidth = 240;
      const sheetHeight = 110;
      return (
        <g transform="translate(0, 50)">
          <MetalSheet d={`M ${-circWidth/2} 0 L ${circWidth/2} 0 L ${circWidth/2} ${-sheetHeight} L ${-circWidth/2} ${-sheetHeight} Z`} />
          <path 
            d={ordinates.reduce((acc, o, i) => {
              const x = (i / (ordinates.length - 1)) * circWidth - circWidth/2;
              const y = -sheetHeight + (o.value * scale * 3);
              return acc + (i === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`);
            }, "")} 
            fill="none" stroke={COLORS.INTERSECT} strokeWidth="4" filter="url(#glow)"
          />
        </g>
      );
    }
    return null;
  }
};
