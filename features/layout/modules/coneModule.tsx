import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { DraftView } from '../../../types';
import { MetalSheet, FabLine, ProjectionLine, DimensionLine } from '../DraftingPrimitives';
import { DRAFTING_DATABASE } from '../DraftingDatabase';
import { Ruler, Layers, ChevronDown } from 'lucide-react';

const COLORS = {
  HEADER: "#475569",     
  BRANCH_ARC: "#f97316", 
  INTERSECT: "#f43f5e",  
  PROJECTION: "#06b6d4", 
  TEXT_ORANGE: "#f97316",
  TEXT_CYAN: "#06b6d4",
  DIM: "#1e293b",
  AXIS: "rgba(255, 255, 255, 0.25)",
};

export const ConeModule: LayoutModule = {
  type: 'cone',
  label: 'Conical Bevel / Endcap',
  procedure: DRAFTING_DATABASE['cone'],
  
  calculate: (params) => {
    const d1 = params.mainDiameter || 10;
    const d2 = params.branchDiameter || 6;
    const h = params.height || 4;
    const bead = params.beadCrimpAllowance || 0.5;
    const lap = params.lap || 2;
    
    const r1 = d1 / 2, r2 = d2 / 2;
    const slant = Math.sqrt(Math.pow(h, 2) + Math.pow(r1 - r2, 2));
    
    // R = r1 * s / (r1 - r2)
    const largeR = (r1 - r2 === 0) ? 0 : (r1 * slant) / (r1 - r2);
    const smallR = largeR - slant;
    
    const circ = Math.PI * d1;
    const patternAngle = (largeR === 0) ? 0 : (circ / largeR) * (180 / Math.PI);
    const lapAngle = (largeR === 0) ? 0 : (lap / largeR) * (180 / Math.PI);

    return {
      results: [
        { label: 'True Slant Height', value: slant.toFixed(3), unit: 'in' },
        { label: 'Pattern Radius (R)', value: (largeR + bead).toFixed(3), unit: 'in' },
        { label: 'Pattern Radius (r)', value: smallR.toFixed(3), unit: 'in' },
        { label: 'Radial Arc Angle', value: (patternAngle + lapAngle).toFixed(1), unit: 'deg' }
      ],
      ordinates: [],
      validation: { isFeasible: r1 > r2, metrics: [] }
    };
  },

  Inputs: ({ params, setParams }) => (
    <div className="space-y-6 pb-20 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="bg-slate-900 p-6 rounded-[40px] border border-white/5 shadow-2xl space-y-6">
        <div className="flex items-center gap-2 px-1">
          <Ruler className="w-4 h-4 text-indigo-400" />
          <label className="text-[10px] font-black text-white uppercase tracking-widest">Conical Dimensions</label>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-2">Base Diameter (OD)</label>
            <input 
              type="number" 
              value={params.mainDiameter} 
              onChange={e => setParams({...params, mainDiameter: parseFloat(e.target.value)})} 
              className="w-full bg-slate-800 p-4 rounded-2xl font-black text-white border border-white/5 outline-none"
            />
          </div>
          <div className="space-y-2">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-2">Top Diameter (OD)</label>
            <input 
              type="number" 
              value={params.branchDiameter} 
              onChange={e => setParams({...params, branchDiameter: parseFloat(e.target.value)})} 
              className="w-full bg-slate-800 p-4 rounded-2xl font-black text-white border border-white/5 outline-none"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-2">Vertical Height</label>
            <input 
              type="number" 
              value={params.height} 
              onChange={e => setParams({...params, height: parseFloat(e.target.value)})} 
              className="w-full bg-slate-800 p-4 rounded-2xl font-black text-white border border-white/5 outline-none"
            />
          </div>
          <div className="space-y-2">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-2">Bead Allowance</label>
            <select 
              value={params.beadCrimpAllowance || 0.5} 
              onChange={e => setParams({...params, beadCrimpAllowance: parseFloat(e.target.value)})}
              className="w-full bg-slate-800 p-4 rounded-2xl font-black text-white border border-white/5 outline-none"
            >
              {[0, 0.25, 0.5, 0.75, 1.0].map(v => <option key={v} value={v}>{v.toFixed(2)}" Bead</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="bg-slate-900 p-6 rounded-[40px] border border-white/5 shadow-2xl space-y-6">
         <div className="flex items-center gap-2 px-1">
            <Layers className="w-4 h-4 text-cyan-400" />
            <h4 className="text-[10px] font-black text-white uppercase tracking-widest">Fabrication Spec</h4>
         </div>
         <div className="space-y-2">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-2">Vertical Seam Lap</label>
            <select 
              value={params.lap || 2.0} 
              onChange={e => setParams({...params, lap: parseFloat(e.target.value)})}
              className="w-full bg-slate-800 p-4 rounded-2xl font-black text-white border border-white/5 outline-none"
            >
              {[0.5, 1.0, 1.5, 2.0, 2.5, 3.0].map(v => <option key={v} value={v}>{v.toFixed(1)}" Overlap</option>)}
            </select>
         </div>
      </div>
    </div>
  ),

  Renderer: ({ view, params, results }) => {
    const d1 = params.mainDiameter || 10, d2 = params.branchDiameter || 6, h = params.height || 4;
    const beadAmt = params.beadCrimpAllowance || 0.5;
    const lapAmt = params.lap || 2;
    
    const scale = 120 / Math.max(d1, h, 15);
    const r1 = (d1 / 2) * scale, sh = h * scale;
    
    const slant = Math.sqrt(Math.pow(h, 2) + Math.pow((d1-d2)/2, 2));
    const largeR = (d1/2 === d2/2) ? 0 : ((d1/2) * slant) / ((d1-d2)/2);
    const smallR = largeR - slant;
    const pAngle = ( (Math.PI * d1) / (largeR || 1) ) * (180 / Math.PI);
    const lAngle = ( lapAmt / (largeR || 1) ) * (180 / Math.PI);

    const sLargeR = largeR * scale;
    const sSmallR = smallR * scale;
    const sBead = beadAmt * scale;

    if (view === DraftView.ELEVATION) {
      return (
        <g transform="translate(0, 30)">
          <line x1="-80" y1="0" x2="80" y2="0" stroke={COLORS.AXIS} strokeWidth="0.8" strokeDasharray="5 5" />
          <MetalSheet d={`M -${r1} 0 L ${r1} 0 L ${(d2/2)*scale} ${-sh} L -${(d2/2)*scale} ${-sh} Z`} />
          <DimensionLine x1={-r1} y1={15} x2={r1} y2={15} label={`D1: ${d1}"`} />
          <text x="0" y={25} textAnchor="middle" fontSize="10" fill={COLORS.HEADER} fontWeight="black" className="uppercase tracking-[0.2em]">Conical Projection</text>
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      const totalAngle = pAngle + lAngle;
      const radStart = (-90 - totalAngle/2) * Math.PI / 180;
      const radEnd = (-90 + totalAngle/2) * Math.PI / 180;
      const radLap = (-90 + totalAngle/2 - lAngle) * Math.PI / 180;
      
      const x1 = (sLargeR + sBead) * Math.cos(radStart), y1 = (sLargeR + sBead) * Math.sin(radStart);
      const x2 = (sLargeR + sBead) * Math.cos(radEnd), y2 = (sLargeR + sBead) * Math.sin(radEnd);
      const x3 = sSmallR * Math.cos(radEnd), y3 = sSmallR * Math.sin(radEnd);
      const x4 = sSmallR * Math.cos(radStart), y4 = sSmallR * Math.sin(radStart);

      return (
        <g transform="translate(0, 80)">
          <path d={`M ${x1} ${y1} A ${sLargeR+sBead} ${sLargeR+sBead} 0 0 1 ${x2} ${y2} L ${x3} ${y3} A ${sSmallR} ${sSmallR} 0 0 0 ${x4} ${y4} Z`} fill="rgba(6,182,212,0.05)" stroke={COLORS.INTERSECT} strokeWidth="2.5" filter="url(#glow)" />
          <path d={`M ${sLargeR * Math.cos(radStart)} ${sLargeR * Math.sin(radStart)} A ${sLargeR} ${sLargeR} 0 0 1 ${sLargeR * Math.cos(radEnd)} ${sLargeR * Math.sin(radEnd)}`} fill="none" stroke="#10b981" strokeWidth="1" strokeDasharray="4 2" />
          <line x1={sLargeR * Math.cos(radLap)} y1={sLargeR * Math.sin(radLap)} x2={sSmallR * Math.cos(radLap)} y2={sSmallR * Math.sin(radLap)} stroke="#3b82f6" strokeWidth="1" strokeDasharray="6 3" />
          
          <DimensionLine x1="0" y1="0" x2={x1} y2={y1} label={`R: ${(largeR + beadAmt).toFixed(2)}"`} />
        </g>
      );
    }
    return null;
  }
};