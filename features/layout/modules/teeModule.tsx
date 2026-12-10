
import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { PIPE_SIZES } from '../../../constants';

const WHOLE_INCHES = Array.from({ length: 61 }, (_, i) => i);
const FRACTIONS = [
  { label: '0"', value: 0 },
  { label: '1/16"', value: 0.0625 },
  { label: '1/8"', value: 0.125 },
  { label: '1/4"', value: 0.25 },
  { label: '3/8"', value: 0.375 },
  { label: '1/2"', value: 0.5 },
  { label: '5/8"', value: 0.625 },
  { label: '3/4"', value: 0.75 },
  { label: '7/8"', value: 0.875 },
];

export const TeeModule: LayoutModule = {
  type: 'tee',
  label: '90° Saddle Tee (Expert)',
  procedure: {
    method: 'Parallel Line',
    steps: [
      { phase: 'Descriptive', title: "Branch Layout", description: "Draft the branch pipe stretchout. Use the ordinates to mark the saddle curve. Add lap for the vertical seam." },
      { phase: 'Descriptive', title: "Main Pipe Cutout", description: "The 'Hole-in-Main' (Eye) is developed using the Arc Width. Wrap the pattern around the main pipe header." },
      { phase: 'Projection', title: "Ordinate Transfer", description: "Project points from the side view intersection to the flat pattern to ensure a perfect fit between branch and header." },
      { phase: 'Fabrication', title: "Seam Placement", description: "Always place the branch seam at the heel (shortest point) for minimum material stress and easier welding/joining." }
    ]
  },
  // Added validation property to satisfy LayoutModule interface
  calculate: (params) => {
    const mainR = params.mainDiameter / 2;
    const branchR = (params.branchDiameter || 0) / 2;
    const ordCount = params.ordinateCount || 16;
    const lap = params.lap || 2;
    
    const branchCirc = Math.PI * (params.branchDiameter || 0);
    const stepAngle = 360 / ordCount;
    const stepOff = 2 * branchR * Math.sin((stepAngle / 2) * Math.PI / 180);

    const openingWidthArc = mainR * 2 * Math.asin(branchR / mainR);

    const results = [
      { label: 'Stretchout', value: (branchCirc + lap).toFixed(3), unit: 'in' },
      { label: 'Step-off (Chord)', value: stepOff.toFixed(4), unit: 'in' },
      { label: 'Opening Width (Arc)', value: openingWidthArc.toFixed(3), unit: 'in' },
      { label: 'Opening Height', value: (branchR * 2).toFixed(3), unit: 'in' }
    ];

    const ordinates = [];
    for (let i = 0; i <= ordCount; i++) {
      const angle = (i * 360) / ordCount;
      const radian = (angle * Math.PI) / 180;
      const h = Math.sqrt(Math.pow(mainR, 2) - Math.pow(branchR * Math.sin(radian), 2));
      const y = mainR - h;
      
      const segs = ordCount / 4;
      let lbl = i % (segs * 2);
      if (lbl > segs) lbl = (segs * 2) - lbl;
      
      ordinates.push({ index: i, label: lbl.toString(), value: parseFloat(y.toFixed(4)) });
    }

    return { results, ordinates, validation: { isFeasible: true, metrics: [] } };
  },
  Inputs: ({ params, setParams, pipeSpecs, onPipeSpecsChange }) => {
    const splitInches = (val: number) => {
      const whole = Math.floor(val || 0);
      const frac = (val || 0) - whole;
      const closestFrac = FRACTIONS.reduce((prev, curr) => 
        Math.abs(curr.value - frac) < Math.abs(prev.value - frac) ? curr : prev
      ).value;
      return { whole, frac: closestFrac };
    };

    const updateDim = (key: 'branchDiameter' | 'height', whole: number, frac: number) => {
      setParams({ ...params, [key]: whole + frac });
    };

    return (
      <div className="space-y-4">
        <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 space-y-6 shadow-xl">
          <h4 className="text-[10px] font-black text-cyan-400 uppercase tracking-widest px-1">Dimensional Selection</h4>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">Main Header OD</label>
              <select 
                value={pipeSpecs.nominal}
                onChange={(e) => onPipeSpecsChange({ nominal: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 font-bold text-white outline-none"
              >
                {PIPE_SIZES.map(s => <option key={s.nominal} value={s.nominal}>{s.nominal}" NPS ({s.ips}")</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">Branch Pipe OD</label>
              <div className="grid grid-cols-2 gap-2">
                <select 
                  value={splitInches(params.branchDiameter || 0).whole}
                  onChange={(e) => updateDim('branchDiameter', parseInt(e.target.value), splitInches(params.branchDiameter || 0).frac)}
                  className="bg-slate-800 border border-slate-700 rounded-xl p-3 font-bold text-white outline-none"
                >
                  {WHOLE_INCHES.map(i => <option key={i} value={i}>{i}"</option>)}
                </select>
                <select 
                  value={splitInches(params.branchDiameter || 0).frac}
                  onChange={(e) => updateDim('branchDiameter', splitInches(params.branchDiameter || 0).whole, parseFloat(e.target.value))}
                  className="bg-slate-800 border border-slate-700 rounded-xl p-3 font-bold text-white outline-none"
                >
                  {FRACTIONS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  },
  Renderer: ({ view, params, results, ordinates }) => {
    const mainD = params.mainDiameter;
    const branchD = params.branchDiameter || 0;
    const height = params.height || 10;
    const mainR = mainD / 2;
    const branchR = branchD / 2;

    const Colors = {
      primary: "#06b6d4", secondary: "#475569", accent: "#f43f5e", white: "#f8fafc", construction: "rgba(71, 85, 105, 0.4)"
    };

    const s = 170 / Math.max(mainD, branchD + height);
    const sMainR = mainR * s;
    const sBranchR = branchR * s;

    if (view === 'profile') {
      return (
        <g>
          <path d={`M -${sBranchR} 0 A ${sBranchR} ${sBranchR} 0 0 1 ${sBranchR} 0`} fill="none" stroke={Colors.primary} strokeWidth="3" />
          <line x1={-sBranchR-40} y1="0" x2={sBranchR+40} y2="0" stroke={Colors.secondary} strokeWidth="1" strokeDasharray="8 4" />
          <line x1="0" y1={-sBranchR-40} x2="0" y2="20" stroke={Colors.secondary} strokeWidth="1" strokeDasharray="8 4" />
          {[0, 30, 60, 90, 120, 150, 180].map((deg, i) => {
            const rad = deg * Math.PI / 180;
            const x = -sBranchR * Math.cos(rad);
            const y = -sBranchR * Math.sin(rad);
            return (
              <g key={deg}>
                <line x1={x} y1="0" x2={x} y2={y} stroke={Colors.construction} strokeWidth="0.8" />
                <circle cx={x} cy={y} r="3" fill={Colors.white} stroke={Colors.primary} strokeWidth="1.5" />
              </g>
            );
          })}
        </g>
      );
    }

    if (view === 'elevation') {
      return (
        <g transform="translate(0, 40)">
          <rect x={-sMainR*1.2} y={-sMainR} width={sMainR*2.4} height={sMainR} fill="none" stroke={Colors.secondary} strokeWidth="1.5" strokeDasharray="5 3" />
          <line x1={-sBranchR} y1={-sMainR-40} x2={-sBranchR} y2={0} stroke={Colors.primary} strokeWidth="2" />
          <line x1={sBranchR} y1={-sMainR-40} x2={sBranchR} y2={0} stroke={Colors.primary} strokeWidth="2" />
          <path 
            d={ordinates.reduce((acc, ord, i) => {
              const x = (i / (ordinates.length - 1)) * (sBranchR * 2) - sBranchR;
              const y = -sMainR + (ord.value * s);
              return acc + (i === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`);
            }, "")} 
            fill="none" stroke={Colors.accent} strokeWidth="4" strokeLinejoin="round"
          />
        </g>
      );
    }

    if (view === 'pattern') {
      const circ = 260;
      const points = ordinates.map((ord, i) => `${(i * circ) / (ordinates.length - 1)},${-ord.value * s * 2}`).join(' ');
      return (
        <g transform="translate(-130, 80)">
          <rect x="0" y="0" width={circ} height="100" fill="none" stroke={Colors.secondary} strokeWidth="1" strokeDasharray="5 3" />
          <polyline points={points} fill="none" stroke={Colors.accent} strokeWidth="5" strokeLinejoin="round" />
        </g>
      );
    }

    if (view === 'cutout') {
      const arcWidth = parseFloat(results.find(r => r.label.includes('Opening Width'))?.value as string || "0");
      const openingH = parseFloat(results.find(r => r.label.includes('Opening Height'))?.value as string || "0");
      const sW = arcWidth * s;
      const sH = openingH * s;
      
      const cutoutPoints = [];
      const ordCount = ordinates.length - 1;
      for (let i = 0; i <= ordCount; i++) {
          const angle = (i * 360) / ordCount;
          const radian = angle * Math.PI / 180;
          const x = branchR * Math.cos(radian);
          const theta = Math.asin(x / mainR);
          const arcX = mainR * theta;
          const y = branchR * Math.sin(radian);
          cutoutPoints.push(`${arcX * s},${y * s}`);
      }

      return (
        <g>
          <rect x="-110" y="-80" width="220" height="160" fill="none" stroke={Colors.secondary} strokeWidth="0.5" strokeDasharray="10 5" />
          <line x1="-130" y1="0" x2="130" y2="0" stroke={Colors.secondary} strokeWidth="1" strokeDasharray="5 2" />
          <line x1="0" y1="-100" x2="0" y2="100" stroke={Colors.secondary} strokeWidth="1" strokeDasharray="5 2" />
          <polygon points={cutoutPoints.join(' ')} fill="rgba(6,182,212,0.05)" stroke={Colors.accent} strokeWidth="4" />
          <g transform={`translate(0, ${sH/2 + 30})`}>
             <line x1={-sW/2} y1="0" x2={sW/2} y2="0" stroke={Colors.white} strokeWidth="1" />
             <line x1={-sW/2} y1="-5" x2={-sW/2} y2="5" stroke={Colors.white} strokeWidth="1" />
             <line x1={sW/2} y1="-5" x2={sW/2} y2="5" stroke={Colors.white} strokeWidth="1" />
             <text x="0" y="20" textAnchor="middle" fontSize="12" fontWeight="black" fill={Colors.white}>ARC WIDTH: {arcWidth}"</text>
          </g>
          <g transform={`translate(${sW/2 + 40}, 0)`}>
             <line x1="0" y1={-sH/2} x2="0" y2={sH/2} stroke={Colors.white} strokeWidth="1" />
             <line x1="-5" y1={-sH/2} x2="5" y2={-sH/2} stroke={Colors.white} strokeWidth="1" />
             <line x1="-5" y1={sH/2} x2="5" y2={sH/2} stroke={Colors.white} strokeWidth="1" />
             <text x="15" y="0" textAnchor="start" fontSize="12" fontWeight="black" fill={Colors.white} transform="rotate(90, 15, 0)">OPENING HT: {openingH}"</text>
          </g>
        </g>
      );
    }
    return null;
  }
};
