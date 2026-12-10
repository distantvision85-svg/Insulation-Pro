import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { DraftView } from '../../../types';
import { MetalSheet, FabLine, ProjectionLine, DimensionLine } from '../DraftingPrimitives';
import { DRAFTING_DATABASE } from '../DraftingDatabase';
import { Ruler, Box, ChevronDown, Layers, Activity } from 'lucide-react';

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

export const SquareToRoundModule: LayoutModule = {
  type: 'square-to-round',
  label: 'Square to Round Transition',
  procedure: DRAFTING_DATABASE['square-to-round'] || {
    method: 'Triangulation',
    steps: [
      { phase: 'Descriptive', title: "Base Geometry", description: "Draft the square base and circular top." },
      { phase: 'Projection', title: "True Lengths", description: "Calculate true distance from base corners to top circular points." }
    ]
  },

  calculate: (params) => {
    const baseW = params.sideLength || 10;
    const baseL = params.sideWidth || 10;
    const topD = params.branchDiameter || 6;
    const h = params.height || 12;
    const offX = params.offset || 0;
    const r = topD / 2;
    const ordCount = 12; 
    const ordinates = [];

    for (let i = 0; i <= ordCount; i++) {
      const phi = (i * 360 / ordCount) * Math.PI / 180;
      const tx = r * Math.cos(phi) + offX;
      const ty = r * Math.sin(phi);
      let cx = (i <= 3 || i >= 9) ? baseW/2 : -baseW/2;
      let cy = (i >= 3 && i <= 9) ? baseL/2 : -baseL/2;
      const trueLen = Math.sqrt(Math.pow(cx - tx, 2) + Math.pow(cy - ty, 2) + Math.pow(h, 2));
      ordinates.push({ index: i, label: i.toString(), value: trueLen, phi });
    }

    return {
      results: [
        { label: 'Max Corner-Point TL', value: Math.max(...ordinates.map(o => o.value)).toFixed(3), unit: 'in' },
        { label: 'Base Perimeter', value: (baseW * 2 + baseL * 2).toFixed(2), unit: 'in' },
        { label: 'Top Circumference', value: (Math.PI * topD).toFixed(2), unit: 'in' }
      ],
      ordinates,
      validation: { isFeasible: true, metrics: [] }
    };
  },

  Inputs: ({ params, setParams }) => (
    <div className="space-y-6 pb-20 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="bg-slate-900 p-6 rounded-[40px] border border-white/5 shadow-2xl space-y-6">
        <div className="flex items-center gap-2 px-1">
          <Box className="w-4 h-4 text-indigo-400" />
          <label className="text-[10px] font-black text-white uppercase tracking-widest">Base Plane</label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Width (X)</label>
            <input type="number" value={params.sideLength} onChange={e => setParams({...params, sideLength: parseFloat(e.target.value)})} className="w-full bg-slate-800 p-4 rounded-2xl text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Length (Y)</label>
            <input type="number" value={params.sideWidth} onChange={e => setParams({...params, sideWidth: parseFloat(e.target.value)})} className="w-full bg-slate-800 p-4 rounded-2xl text-white border border-white/5 outline-none" />
          </div>
        </div>
      </div>
      <div className="bg-slate-900 p-6 rounded-[40px] border border-white/5 shadow-2xl space-y-6">
        <div className="flex items-center gap-2 px-1">
          <Layers className="w-4 h-4 text-cyan-400" />
          <label className="text-[10px] font-black text-white uppercase tracking-widest">Top Interface</label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Top OD</label>
            <input type="number" value={params.branchDiameter} onChange={e => setParams({...params, branchDiameter: parseFloat(e.target.value)})} className="w-full bg-slate-800 p-4 rounded-2xl text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Height</label>
            <input type="number" value={params.height} onChange={e => setParams({...params, height: parseFloat(e.target.value)})} className="w-full bg-slate-800 p-4 rounded-2xl text-white border border-white/5 outline-none" />
          </div>
        </div>
      </div>
    </div>
  ),

  Renderer: ({ view, params, ordinates }) => {
    const baseW = params.sideLength || 10, h = params.height || 12;
    const scale = 110 / Math.max(baseW, h, 15);
    const sW = baseW * scale, sH = h * scale;

    if (view === DraftView.PATTERN) {
      const circWidth = 240;
      return (
        <g transform="translate(0, 60)">
          <MetalSheet d={`M -120 0 L 120 0 L 120 -80 L -120 -80 Z`} />
          <path 
            d={ordinates.reduce((acc, o, i) => {
              const x = (i / (ordinates.length - 1)) * circWidth - circWidth/2;
              const y = -o.value * scale * 0.8;
              return acc + (i === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`);
            }, "")} 
            fill="none" stroke={COLORS.INTERSECT} strokeWidth="3" filter="url(#glow)"
          />
          <text x={0} y={30} textAnchor="middle" fontSize="10" fill={COLORS.TEXT_ORANGE} fontWeight="black" className="uppercase tracking-[0.2em]">Triangulated Flat Pattern</text>
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const cos30 = Math.cos(Math.PI / 6), sin30 = Math.sin(Math.PI / 6);
      const isoX = (x: number, y: number, z: number) => (x - z) * cos30;
      const isoY = (x: number, y: number, z: number) => -y + (x + z) * sin30;
      const r2 = (params.branchDiameter || 6) / 2 * scale;
      const sOff = (params.offset || 0) * scale;
      const buildPath = (pts: {x:number, y:number}[]) => pts.map((p, i) => (i === 0 ? 'M' : 'L') + `${p.x} ${p.y}`).join(' ');
      
      const topPts = [];
      for(let i=0; i<=32; i++) {
        const phi = (i/32) * Math.PI * 2;
        topPts.push({ x: isoX(r2*Math.cos(phi) + sOff, sH, r2*Math.sin(phi)), y: isoY(r2*Math.cos(phi) + sOff, sH, r2*Math.sin(phi)) });
      }

      return (
        <g transform="translate(0, 30)">
          <path d={buildPath(topPts)} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="2" />
          <rect x={-sW/2} y={-10} width={sW} height={20} fill="none" stroke={COLORS.HEADER} strokeWidth="1.5" transform="rotate(30)" opacity="0.3" />
        </g>
      );
    }
    return null;
  }
};