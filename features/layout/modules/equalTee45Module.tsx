
import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { PIPE_SIZES } from '../../../constants';

const Colors = { 
  primary: "#06b6d4", 
  accent: "#f43f5e", 
  construct: "rgba(71, 105, 105, 0.4)", 
  fill: "rgba(6,182,212,0.06)", 
  white: "#f8fafc",
  axis: "rgba(148, 163, 184, 0.25)",
  fabrication: "#10b981" 
};

const Dims = { strokeThin: "0.6", strokeMed: "1.2", strokeBold: "2.2", tickSize: 4 };

const DimensionLine = ({ x1, y1, x2, y2, label, color, fontSize = 9, horizontal = false }: any) => {
  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2;
  return (
    <g className="dimension-line">
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth="1" />
      <line x1={x1 - (horizontal ? 0 : Dims.tickSize)} y1={y1 - (horizontal ? Dims.tickSize : 0)} x2={x1 + (horizontal ? 0 : Dims.tickSize)} y2={y1 + (horizontal ? Dims.tickSize : 0)} stroke={color} strokeWidth="1.2" />
      <line x1={x2 - (horizontal ? 0 : Dims.tickSize)} y1={y2 - (horizontal ? Dims.tickSize : 0)} x2={x2 + (horizontal ? 0 : Dims.tickSize)} y2={y2 + (horizontal ? Dims.tickSize : 0)} stroke={color} strokeWidth="1.2" />
      <rect x={midX - 25} y={midY - fontSize/1.1} width="50" height={fontSize * 1.6} fill="#0f172a" rx="4" />
      <text x={midX} y={midY + fontSize/3} textAnchor="middle" fontSize={fontSize} fill={color} fontWeight="900" letterSpacing="0.5">{label}</text>
    </g>
  );
};

export const EqualTee45Module: LayoutModule = {
  type: 'equal-tee-45',
  label: 'Lateral Tee (45° Standard)',
  procedure: {
    method: 'Parallel Line',
    steps: [
      { phase: 'Projection', title: "Projection Geometry", description: "Combine plan profile arcs with 45° elevation projections. The intersection path forms a lateral saddle." }
    ]
  },
  // Added validation property to satisfy LayoutModule interface
  calculate: (params) => {
    const od = params.mainDiameter;
    const r = od / 2;
    const angle = 45; 
    const rad = angle * Math.PI / 180;
    const ordCount = params.ordinateCount || 16;
    
    const results = [
      { label: 'Intersection Angle', value: '45.0', unit: 'deg' },
      { label: 'Branch Stretchout', value: (Math.PI * od).toFixed(3), unit: 'in' },
      { label: 'Long Heel Length', value: (od / Math.sin(rad)).toFixed(3), unit: 'in' }
    ];

    const ordinates = [];
    for (let i = 0; i <= ordCount; i++) {
      const theta = (i * 360) / ordCount;
      const phi = theta * Math.PI / 180;
      const alpha = rad;
      const val = (r / Math.sin(alpha)) + (r * Math.cos(phi) / Math.tan(alpha)) - (Math.sqrt(r*r - Math.pow(r*Math.sin(phi), 2)) / Math.sin(alpha));
      
      let label = "";
      const step = i % (ordCount/2);
      label = (step <= ordCount/4 ? step : ordCount/2 - step).toString();
      
      ordinates.push({ index: i, label, value: Math.abs(val) });
    }
    return { results, ordinates, validation: { isFeasible: true, metrics: [] } };
  },
  Inputs: ({ params, setParams, pipeSpecs, onPipeSpecsChange }) => (
    <div className="space-y-4">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 space-y-4 shadow-xl">
        <label className="block text-[10px] font-bold text-cyan-400 uppercase tracking-widest px-1">Main NPS</label>
        <select value={pipeSpecs.nominal} onChange={(e) => onPipeSpecsChange({ nominal: e.target.value })} className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 font-bold text-white outline-none">
          {PIPE_SIZES.map(s => <option key={s.nominal} value={s.nominal}>{s.nominal}" NPS</option>)}
        </select>
      </div>
    </div>
  ),
  Renderer: ({ view, params, ordinates }) => {
    const od = params.mainDiameter;
    const r = od / 2;
    const s = 140 / od;

    if (view === 'elevation') {
       return (
         <g transform="translate(0, 40)">
           <line x1="-120" y1="0" x2="120" y2="0" stroke={Colors.axis} strokeWidth="1" strokeDasharray="10 5" />
           <rect x={-100} y={-r*s} width={200} height={od*s} fill="none" stroke={Colors.construct} strokeWidth="1" strokeDasharray="5 3" />
           <g transform="rotate(-45)">
             <rect x="0" y={-r*s} width={150} height={od*s} fill={Colors.fill} stroke={Colors.primary} strokeWidth={Dims.strokeBold} />
           </g>
           <text x="80" y="-60" fontSize="10" fill={Colors.accent} fontWeight="black">45° LATERAL</text>
         </g>
       );
    }
    if (view === 'pattern') {
      const circ = 260;
      return (
        <g transform={`translate(${-circ/2}, 40)`}>
          <path d={ordinates.reduce((acc, ord, i) => {
            const x = (i / (ordinates.length - 1)) * circ;
            const y = -ord.value * s;
            return acc + (i === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`);
          }, "") + ` L ${circ} 0 L 0 0 Z`} fill={Colors.fill} stroke={Colors.accent} strokeWidth={Dims.strokeBold} />
          {ordinates.map((o, i) => {
            const x = (i / (ordinates.length - 1)) * circ;
            if (i % (ordinates.length/4) === 0) {
              return (
                <g key={i}>
                  <line x1={x} y1="0" x2={x} y2={-o.value*s} stroke={Colors.construct} strokeWidth="0.5" strokeDasharray="4 2" />
                  <text x={x} y="15" textAnchor="middle" fontSize="8" fill={Colors.white} fontWeight="black">{i}</text>
                </g>
              );
            }
            return null;
          })}
        </g>
      );
    }
    return null;
  }
};
