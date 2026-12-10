import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { PIPE_SIZES } from '../../../constants';
import { DraftView } from '../../../types';
import { MetalSheet, ProjectionLine } from '../DraftingPrimitives';
import { DRAFTING_DATABASE } from '../DraftingDatabase';
import { ChevronDown, Layers, Scissors, Target } from 'lucide-react';

const COLORS = {
  HEADER: "#475569",
  BRANCH_ARC: "#f97316",
  INTERSECT: "#f43f5e",
  PROJECTION: "#06b6d4",
  TEXT_ORANGE: "#f97316",
  TEXT_CYAN: "#06b6d4",
  DIM: "#94a3b8",
  AXIS: "rgba(255, 255, 255, 0.25)",
};

const getPipeOD = (nominal: string) => {
  const size = PIPE_SIZES.find(s => s.nominal === nominal);
  return size?.ips || 6.625;
};

export const BullheadTeeModule: LayoutModule = {
  type: 'bullhead-tee',
  label: 'Expert Bullhead Junction',
  procedure: DRAFTING_DATABASE['tee'],

  calculate: (params) => {
    const mNom = params.mainNominal || "6";
    const bNom = params.branchNominal || "8";
    const insul = params.insulationThickness ?? 1.5;

    const mainOD = getPipeOD(mNom) + (insul * 2);
    const branchOD = getPipeOD(bNom) + (insul * 2);

    const mainR = mainOD / 2;
    const branchR = branchOD / 2;
    const ordCount = params.ordinateCount || 24;
    const lap = params.lap ?? 2;

    const divStep = (Math.PI * branchOD) / ordCount;
    const bead = params.beadCrimpAllowance ?? 0.5;
    // Standard 45° mitered bullhead V-crotch: two opposing runs miter at 45° into the center bull branch
    const ordinates = [];
    for (let i = 0; i <= ordCount; i++) {
      const phi = ((i * 360) / ordCount) * (Math.PI / 180);
      // Symmetric V-crotch miter cutback along bull branch: valleys at 0°/180°, peaks at 90°/270°
      const vCut = branchR * (1 - Math.abs(Math.cos(phi)));
      ordinates.push({
        index: i,
        label: `${i}`,
        value: vCut + bead,
        phi,
        chordValue: divStep
      });
    }

    const runMiterCutback = mainOD; // 2 * mainR * tan(45°) = mainOD

    return {
      results: [
        { label: 'Bull Branch OD (Insul)', value: branchOD.toFixed(3), unit: 'in' },
        { label: 'Opposing Run OD (Insul)', value: mainOD.toFixed(3), unit: 'in' },
        { label: 'Branch V-Crotch Depth', value: Math.max(...ordinates.map(o => o.value)).toFixed(3), unit: 'in' },
        { label: 'Run 45° Miter Cutback', value: runMiterCutback.toFixed(3), unit: 'in' },
        { label: 'Division Step', value: divStep.toFixed(3), unit: 'in' },
        { label: 'Branch Stretchout', value: (Math.PI * branchOD + lap).toFixed(2), unit: 'in' }
      ],
      ordinates,
      validation: {
        isFeasible: true,
        metrics: [
          {
            id: 'ratio',
            label: '45° Mitered Bullhead',
            status: 'pass',
            message: branchOD !== mainOD
              ? 'Opposing runs miter at 45° into V-crotch; add concentric reducer collars if transitioning run OD to branch OD.'
              : 'Equal-OD 45° mitered bullhead V-crotch ready for direct 1:1 cutting.'
          }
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
            onChange={e => setParams({ ...params, mainNominal: e.target.value })}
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
            onChange={e => setParams({ ...params, branchNominal: e.target.value })}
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
          <h4 className="text-[10px] font-black text-white uppercase tracking-widest">Seam & Insulation</h4>
        </div>
        <div className="grid grid-cols-2 gap-3 pt-2">
          <div className="space-y-1">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-2">Lap Allowance</label>
            <div className="relative">
              <select value={params.lap ?? 1.5} onChange={e => setParams({ ...params, lap: parseFloat(e.target.value) })} className="w-full bg-slate-800 p-3 pr-8 rounded-2xl font-black text-white border border-white/5 text-[10px] appearance-none outline-none">
                {[0, 1, 1.5, 2, 2.5, 3].map(v => <option key={v} value={v}>{v.toFixed(1)}" Lap</option>)}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none w-3.5 h-3.5" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-2">Insulation (in)</label>
            <input type="number" step="0.5" value={params.insulationThickness ?? 1.5} onChange={e => setParams({ ...params, insulationThickness: parseFloat(e.target.value) || 0 })} className="w-full bg-slate-800 p-3 rounded-2xl font-black text-white border border-white/5 text-[10px] outline-none" />
          </div>
        </div>
      </div>
    </div>
  ),

  Renderer: ({ view, params, ordinates }) => {
    const mOD = getPipeOD(params.mainNominal || "6") + 2 * (params.insulationThickness ?? 1.5);
    const bOD = getPipeOD(params.branchNominal || "8") + 2 * (params.insulationThickness ?? 1.5);
    const scale = 95 / Math.max(mOD, bOD, 12);
    const rM = (mOD / 2) * scale;
    const rB = (bOD / 2) * scale;

    if (view === DraftView.ELEVATION) {
      return (
        <g transform="translate(0, 30)">
          {/* Left & Right Opposing Runs with 45° Mitered V-Crotch */}
          <path d={`M -110 ${-rM} L ${-rB} ${-rM} L 0 ${rM} L -110 ${rM} Z`} fill="rgba(71,85,105,0.22)" stroke={COLORS.HEADER} strokeWidth="2" />
          <path d={`M 110 ${-rM} L ${rB} ${-rM} L 0 ${rM} L 110 ${rM} Z`} fill="rgba(71,85,105,0.22)" stroke={COLORS.HEADER} strokeWidth="2" />
          {/* Center Bull Branch with 45° V-Crotch */}
          <path d={`M ${-rB} ${-rM - 70} L ${rB} ${-rM - 70} L ${rB} ${-rM} L 0 ${rM} L ${-rB} ${-rM} Z`} fill="rgba(249,115,22,0.14)" stroke={COLORS.BRANCH_ARC} strokeWidth="2" />
          <line x1={-rB} y1={-rM} x2={0} y2={rM} stroke={COLORS.INTERSECT} strokeWidth="2.5" strokeDasharray="5 2" />
          <line x1={rB} y1={-rM} x2={0} y2={rM} stroke={COLORS.INTERSECT} strokeWidth="2.5" strokeDasharray="5 2" />
          <line x1={-120} y1={0} x2={120} y2={0} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="6 3" />
          <text x={0} y={rM + 26} textAnchor="middle" fontSize="9" fill={COLORS.DIM} fontWeight="black" className="uppercase tracking-[0.2em]">45° Mitered Bullhead Elevation</text>
        </g>
      );
    }

    if (view === DraftView.PROFILE) {
      return (
        <g transform="translate(0, 30)">
          <circle cx={0} cy={0} r={rM} fill="none" stroke={COLORS.HEADER} strokeWidth="2.5" />
          <rect x={-rB} y={-rM - 75} width={rB * 2} height={75} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="2" />
          <ProjectionLine x1={-80} y1={0} x2={80} y2={0} type="axis" />
          <text x={0} y={rM + 26} textAnchor="middle" fontSize="9" fill={COLORS.DIM} fontWeight="black" className="uppercase tracking-[0.2em]">Bullhead Profile</text>
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      return (
        <g transform="translate(0, 25)">
          <ellipse cx={-75} cy={0} rx={12} ry={rM} fill="none" stroke={COLORS.HEADER} strokeWidth="1.5" />
          <ellipse cx={75} cy={0} rx={12} ry={rM} fill="none" stroke={COLORS.HEADER} strokeWidth="1.5" />
          <line x1={-75} y1={-rM} x2={75} y2={-rM} stroke={COLORS.HEADER} strokeWidth="1.5" />
          <line x1={-75} y1={rM} x2={75} y2={rM} stroke={COLORS.HEADER} strokeWidth="1.5" />
          <ellipse cx={0} cy={-rM - 60} rx={rB} ry={12} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="2" />
          <line x1={-rB} y1={-rM - 60} x2={-rB} y2={0} stroke={COLORS.BRANCH_ARC} strokeWidth="1.5" />
          <line x1={rB} y1={-rM - 60} x2={rB} y2={0} stroke={COLORS.BRANCH_ARC} strokeWidth="1.5" />
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      const circWidth = 250;
      const sheetHeight = 110;
      const lapAmt = Math.max(0, params.lap ?? 1.5);
      const totalStretch = Math.PI * bOD + lapAmt;
      const bodyPx = totalStretch > 0 ? circWidth * ((Math.PI * bOD) / totalStretch) : circWidth;
      const lapPx = circWidth - bodyPx;
      const maxVal = Math.max(...ordinates.map(o => o.value), 1);
      const startX = -circWidth / 2;
      const seamX = startX + bodyPx;
      return (
        <g transform="translate(0, 50)">
          <MetalSheet d={`M ${startX} 0 L ${startX + circWidth} 0 L ${startX + circWidth} ${-sheetHeight} L ${startX} ${-sheetHeight} Z`} />
          {lapPx > 1 && (
            <>
              <rect x={seamX} y={-sheetHeight} width={lapPx} height={sheetHeight} fill="rgba(249,115,22,0.12)" />
              <line x1={seamX} y1={0} x2={seamX} y2={-sheetHeight} stroke={COLORS.BRANCH_ARC} strokeWidth="1.2" strokeDasharray="4 2" />
            </>
          )}
          <path
            d={ordinates.reduce((acc, o, i) => {
              const x = startX + (i / Math.max(ordinates.length - 1, 1)) * bodyPx;
              const y = -(o.value / maxVal) * (sheetHeight * 0.8);
              return acc + (i === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`);
            }, "")}
            fill="none" stroke={COLORS.INTERSECT} strokeWidth="3.5" filter="url(#glow)"
          />
          <text x={0} y={24} textAnchor="middle" fontSize="9" fill={COLORS.TEXT_ORANGE} fontWeight="black" className="uppercase tracking-[0.2em]">45° Bullhead V-Crotch Pattern</text>
        </g>
      );
    }
    return null;
  }
};
