
import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { DraftView } from '../../../types';
import { MetalSheet, FabLine, ProjectionLine, DimensionLine } from '../DraftingPrimitives';
import { DRAFTING_DATABASE } from '../DraftingDatabase';
import { PIPE_SIZES } from '../../../constants';
import { Ruler, ChevronDown, MoveHorizontal, Target, Settings2, Activity } from 'lucide-react';

const COLORS = {
  HEADER: "#475569",     
  BRANCH_ARC: "#f97316", 
  INTERSECT: "#f43f5e",  
  PROJECTION: "#06b6d4", 
  TEXT_ORANGE: "#f97316",
  TEXT_CYAN: "#06b6d4",
  AXIS: "rgba(255, 255, 255, 0.25)",
};

export const OffsetModule: LayoutModule = {
  type: 'offset',
  label: 'Industrial Offset',
  procedure: DRAFTING_DATABASE['offset'] || {
    method: 'Parallel Line',
    steps: [
      { phase: 'Projection', title: 'Travel Path Determination', description: 'Calculate the true centerline length based on offset set and vertical run.' },
      { phase: 'Development', title: 'Double Miter Pattern', description: 'Apply miter cuts at each end to maintain parallel pipe runs.' }
    ]
  },

  calculate: (params) => {
    const pipeOD = params.mainDiameter || 6.625;
    const insul = params.insulationThickness || 1.5;
    const fOD = pipeOD + (2 * insul);
    const off = params.offset || 6;
    const h = params.height || 12;
    const hyp = Math.sqrt(off*off + h*h);
    const miterAngle = Math.atan(off/h) * (180/Math.PI) / 2;
    const ordCount = params.ordinateCount || 24;
    const r = fOD / 2;

    const ordinates = [];
    for (let i = 0; i <= ordCount; i++) {
      const phi = (i * 360 / ordCount) * Math.PI / 180;
      const y = r * Math.cos(phi) * Math.tan(miterAngle * Math.PI / 180);
      ordinates.push({ index: i, label: (i+1).toString(), value: y, phi });
    }

    return {
      results: [
        { label: 'Travel Center', value: hyp.toFixed(3), unit: 'in' },
        { label: 'Miter Angle', value: miterAngle.toFixed(2), unit: 'deg' },
        { label: 'Stretchout', value: (Math.PI * fOD + (params.lap || 2)).toFixed(2), unit: 'in' }
      ],
      ordinates,
      validation: { isFeasible: true, metrics: [] }
    };
  },

  Inputs: ({ params, setParams, pipeSpecs, onPipeSpecsChange }) => (
    <div className="space-y-3 pb-24 animate-in fade-in duration-500">
      <div className="bg-slate-900/50 backdrop-blur-md rounded-[32px] p-5 border border-white/5 shadow-xl">
        <div className="flex items-center gap-2 mb-4">
          <Target className="w-3 h-3 text-indigo-400" />
          <span className="text-[9px] font-black text-white uppercase tracking-widest">Pipe Blueprint</span>
        </div>
        <div className="grid grid-cols-1 gap-3">
          <div className="space-y-1">
            <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Nominal Size (NPS)</label>
            <div className="relative">
              <select 
                value={pipeSpecs.nominal} 
                onChange={e => onPipeSpecsChange({ nominal: e.target.value })}
                className="w-full h-11 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none appearance-none focus:border-indigo-500"
              >
                {PIPE_SIZES.filter(s => s.ips > 0).map(s => <option key={s.nominal} value={s.nominal}>{s.nominal}" NPS</option>)}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-500 pointer-events-none" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Total Offset</label>
              <input type="number" value={params.offset} onChange={e => setParams({...params, offset: parseFloat(e.target.value)})} className="w-full h-11 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
            </div>
            <div className="space-y-1">
              <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Vertical Run</label>
              <input type="number" value={params.height} onChange={e => setParams({...params, height: parseFloat(e.target.value)})} className="w-full h-11 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
            </div>
          </div>
        </div>
      </div>
    </div>
  ),

  Renderer: ({ view, params, ordinates }) => {
    const od = params.mainDiameter || 6.625;
    const scale = 110 / Math.max(od, 15);
    if (view === DraftView.PATTERN) {
      const circWidth = 240;
      const sheetHeight = 110;
      return (
        <g transform="translate(0, 50)">
          <MetalSheet d={`M ${-circWidth/2} 0 L ${circWidth/2} 0 L ${circWidth/2} ${-sheetHeight} L ${-circWidth/2} ${-sheetHeight} Z`} />
          <path 
            d={ordinates.reduce((acc, o, i) => {
              const x = (i / (ordinates.length - 1)) * circWidth - circWidth/2;
              const y = -sheetHeight/2 + (o.value * scale * 4);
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
