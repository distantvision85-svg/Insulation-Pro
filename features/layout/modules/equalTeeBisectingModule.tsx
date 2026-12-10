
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

export const EqualTeeBisectingModule: LayoutModule = {
  type: 'equal-tee-bisecting',
  label: 'Equal Tee (Bisecting Method)',
  procedure: {
    method: 'Parallel Line',
    steps: [
      { phase: 'Descriptive', title: "Bisection Setup", description: "Divide a 90° quadrant into equal parts (1-4). Project these to the main pipe boundary." },
      { phase: 'Development', title: "Symmetrical Repeat", description: "The pattern repeats every 90°. Use the 'Point' heights to mark the curve." }
    ]
  },
  // Added validation property to satisfy LayoutModule interface
  calculate: (params) => {
    const od = params.mainDiameter;
    const radius = od / 2;
    const segments = params.ordinateCount || 16;
    const lap = params.lap || 2;
    const startPoint = params.startNumber || 0;
    
    const quarterSegments = segments / 4;
    const anglePerSegment = 90 / quarterSegments;
    const C = 2 * radius * Math.sin((anglePerSegment / 2) * Math.PI / 180);

    const baseOrdinates = [];
    for (let i = 0; i <= segments; i++) {
      const angle = (i * 360) / segments;
      const normalizedAngle = Math.abs(((angle + 180) % 180) - 90);
      const rad = (90 - normalizedAngle) * Math.PI / 180;
      const h = radius * (1 - Math.cos(rad)); 
      const w = i * C; 
      let labelNum = i % (quarterSegments * 2);
      if (labelNum > quarterSegments) labelNum = (quarterSegments * 2) - labelNum;
      baseOrdinates.push({ index: i, label: labelNum.toString(), value: h, extra: w });
    }

    const shifted = [];
    for (let i = 0; i <= segments; i++) {
      const idx = (i + startPoint) % segments;
      const original = baseOrdinates[idx];
      shifted.push({ ...original, index: i, extra: i * C });
    }

    return { 
      results: [
        { label: 'Stretchout (+Lap)', value: (Math.PI * od + lap).toFixed(3), unit: 'in' },
        { label: 'Divider Step (C)', value: C.toFixed(4), unit: 'in' },
        { label: 'Saddle Depth', value: radius.toFixed(3), unit: 'in' }
      ], 
      ordinates: shifted,
      validation: { isFeasible: true, metrics: [] }
    };
  },
  Inputs: ({ params, setParams, pipeSpecs, onPipeSpecsChange }) => (
    <div className="space-y-4">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 space-y-4 shadow-xl">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="block text-[10px] font-bold text-cyan-400 uppercase tracking-widest px-1">Main NPS</label>
            <select value={pipeSpecs.nominal} onChange={(e) => onPipeSpecsChange({ nominal: e.target.value })} className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 font-bold text-white outline-none">
              {PIPE_SIZES.map(s => <option key={s.nominal} value={s.nominal}>{s.nominal}" NPS</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-[10px] font-bold text-cyan-400 uppercase tracking-widest px-1">Seam Lap</label>
            <input type="number" step="0.125" value={params.lap || 2} onChange={e => setParams({...params, lap: parseFloat(e.target.value)})} className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 font-bold text-white outline-none" />
          </div>
        </div>
      </div>
    </div>
  ),
  Renderer: ({ view, params, ordinates, results }) => {
    const od = params.mainDiameter;
    const r = od / 2;
    const s = 140 / od;

    if (view === 'profile') {
      const qr = r * s;
      return (
        <g transform="translate(-40, 40)">
          <path d={`M 0 -${qr} A ${qr} ${qr} 0 0 1 ${qr} 0 L 0 0 Z`} fill={Colors.fill} stroke={Colors.primary} strokeWidth={Dims.strokeBold} />
          <line x1="0" y1="0" x2={qr+30} y2="0" stroke={Colors.axis} strokeWidth="1" strokeDasharray="10 5" />
          <line x1="0" y1="0" x2="0" y2={-qr-30} stroke={Colors.axis} strokeWidth="1" strokeDasharray="10 5" />
          {[0, 22.5, 45, 67.5, 90].map((a, i) => {
            const rad = (90-a)*Math.PI/180;
            const px = qr*Math.cos(rad);
            const py = -qr*Math.sin(rad);
            return (
              <g key={i}>
                <line x1="0" y1="0" x2={px} y2={py} stroke={Colors.construct} strokeWidth="0.5" strokeDasharray="4 2" />
                <circle cx={px} cy={py} r="2.5" fill={Colors.accent} />
                <text x={px+8} y={py-8} fontSize="10" fill={Colors.white} fontWeight="black">{i}</text>
              </g>
            );
          })}
          <DimensionLine x1={0} y1={25} x2={qr} y2={25} label={`R: ${r}"`} color={Colors.white} horizontal />
        </g>
      );
    }
    if (view === 'pattern') {
      const circ = 260;
      const sCirc = circ;
      return (
        <g transform={`translate(${-sCirc/2}, 60)`}>
          <path d={ordinates.reduce((acc, o, i) => {
            const x = (i / (ordinates.length - 1)) * sCirc;
            const y = -o.value * s;
            return acc + (i === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`);
          }, "") + ` L ${sCirc} 0 L 0 0 Z`} fill={Colors.fill} stroke={Colors.accent} strokeWidth={Dims.strokeBold} />
          {ordinates.map((o, i) => {
             const x = (i / (ordinates.length - 1)) * sCirc;
             if (i % (ordinates.length/4) === 0) {
               return (
                 <g key={i}>
                   <line x1={x} y1="0" x2={x} y2={-o.value*s} stroke={Colors.construct} strokeWidth="0.5" strokeDasharray="4 2" />
                   <text x={x} y="15" textAnchor="middle" fontSize="8" fill={Colors.white} fontWeight="black">P{o.label}</text>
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
