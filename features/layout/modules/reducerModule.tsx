
import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { DraftView } from '../../../types';
import { MetalSheet, FabLine, ProjectionLine, DimensionLine } from '../DraftingPrimitives';
import { DRAFTING_DATABASE } from '../DraftingDatabase';
import { PIPE_SIZES } from '../../../constants';
import { Ruler, ChevronDown, Thermometer, Box, Target, Layers, Settings2 } from 'lucide-react';

const COLORS = {
  HEADER: "#475569",     
  BRANCH_ARC: "#f97316", 
  INTERSECT: "#f43f5e",  
  PROJECTION: "#06b6d4", 
  TEXT_ORANGE: "#f97316",
  TEXT_CYAN: "#06b6d4",
  AXIS: "rgba(255, 255, 255, 0.25)",
};

export const ReducerModule: LayoutModule = {
  type: 'reducer',
  label: 'Eccentric / Concentric Reducer',
  procedure: DRAFTING_DATABASE['reducer'],
  
  calculate: (params) => {
    const d1 = params.mainDiameter || 10.75;
    const d2 = params.branchDiameter || 6.625;
    const h = params.height || 12;
    const off = params.offset || 0;
    const r1 = d1 / 2, r2 = d2 / 2, ordCount = params.ordinateCount || 24;
    
    let baseOrdinates = [];
    for (let i = 0; i <= ordCount; i++) {
      const phi = (i * 360 / ordCount) * Math.PI / 180;
      const dx = (r2 * Math.cos(phi) + off) - (r1 * Math.cos(phi));
      const dy = (r2 * Math.sin(phi)) - (r1 * Math.sin(phi));
      const trueLen = Math.sqrt(dx*dx + dy*dy + h*h);
      baseOrdinates.push({ index: i, label: (i % (ordCount/2)).toString(), value: trueLen + (params.beadCrimpAllowance || 0.5), phi });
    }

    return {
      results: [
        { label: 'Max True Length', value: Math.max(...baseOrdinates.map(o => o.value)).toFixed(3), unit: 'in' },
        { label: 'Stretchout', value: (Math.PI * d1 + (params.lap || 2)).toFixed(2), unit: 'in' }
      ],
      ordinates: baseOrdinates,
      validation: { isFeasible: d1 >= d2, metrics: [] }
    };
  },

  Inputs: ({ params, setParams }) => (
    <div className="space-y-3 pb-24 animate-in fade-in duration-500">
      <div className="bg-slate-900/50 backdrop-blur-md rounded-[32px] p-5 border border-white/5 shadow-xl">
        <div className="flex items-center gap-2 mb-4">
          <Box className="w-3 h-3 text-indigo-400" />
          <span className="text-[9px] font-black text-white uppercase tracking-widest">Interface Boundary</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Large NPS</label>
            <div className="relative">
              <select 
                value={PIPE_SIZES.find(s => Math.abs(s.ips - (params.mainDiameter - (params.insulationThickness||0)*2)) < 0.1)?.nominal || "Custom"} 
                onChange={e => {
                  const size = PIPE_SIZES.find(s => s.nominal === e.target.value); 
                  if(size) setParams({...params, mainDiameter: size.ips + (params.insulationThickness||1.5)*2});
                }} 
                className="w-full h-11 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none appearance-none focus:border-indigo-500"
              >
                {PIPE_SIZES.filter(s => s.ips > 0).map(s => <option key={s.nominal} value={s.nominal}>{s.nominal}" NPS</option>)}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-500 pointer-events-none" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Small NPS</label>
            <div className="relative">
              <select 
                value={PIPE_SIZES.find(s => Math.abs(s.ips - (params.branchDiameter - (params.insulationThickness||0)*2)) < 0.1)?.nominal || "Custom"} 
                onChange={e => {
                  const size = PIPE_SIZES.find(s => s.nominal === e.target.value); 
                  if(size) setParams({...params, branchDiameter: size.ips + (params.insulationThickness||1.5)*2});
                }} 
                className="w-full h-11 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none appearance-none focus:border-orange-500"
              >
                {PIPE_SIZES.filter(s => s.ips > 0).map(s => <option key={s.nominal} value={s.nominal}>{s.nominal}" NPS</option>)}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-500 pointer-events-none" />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-slate-900/50 backdrop-blur-md rounded-[32px] p-5 border border-white/5 shadow-xl">
        <div className="flex items-center gap-2 mb-4">
          <Thermometer className="w-3 h-3 text-cyan-400" />
          <span className="text-[9px] font-black text-white uppercase tracking-widest">Dimension Settings</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Height (in)</label>
            <input type="number" value={params.height} onChange={e => setParams({...params, height: parseFloat(e.target.value)})} className="w-full h-11 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Offset (X)</label>
            <input type="number" value={params.offset} onChange={e => setParams({...params, offset: parseFloat(e.target.value)})} className="w-full h-11 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
        </div>
      </div>
    </div>
  ),

  Renderer: ({ view, params, ordinates }) => {
    const d1 = params.mainDiameter || 10, h = params.height || 12;
    const scale = 110 / Math.max(d1, h, 15);
    if (view === DraftView.PATTERN) {
      const circWidth = 240;
      const sheetHeight = 110;
      return (
        <g transform="translate(0, 50)">
          <MetalSheet d={`M ${-circWidth/2} 0 L ${circWidth/2} 0 L ${circWidth/2} ${-sheetHeight} L ${-circWidth/2} ${-sheetHeight} Z`} />
          <path 
            d={ordinates.reduce((acc, o, i) => {
              const x = (i / (ordinates.length - 1)) * circWidth - circWidth/2;
              const y = -sheetHeight + (o.value * scale * 1.5);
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
