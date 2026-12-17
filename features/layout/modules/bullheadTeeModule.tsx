import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { PIPE_SIZES } from '../../../constants';
import { formatLapOption, getInsulationThicknessOptions, getLapOptions } from '../../../utils/units';
import { DraftView } from '../../../types';
import { DimensionLine, DraftLabel, MetalSheet, ProjectionLine, Wireframe3D } from '../DraftingPrimitives';
import { DRAFTING_DATABASE } from '../DraftingDatabase';
import { Vec3, circleXZ, circleYZ } from '../../../utils/wireframe3d';
import { ArrowLeftRight, ChevronDown, Layers, Scissors, Target } from 'lucide-react';

const COLORS = {
  HEADER: "#cbd5e1",
  BRANCH_ARC: "#f97316",
  INTERSECT: "#f43f5e",
  PROJECTION: "#38bdf8",
  TEXT_ORANGE: "#f97316",
  TEXT_CYAN: "#38bdf8",
  DIM: "#cbd5e1",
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

  Inputs: ({ params, setParams, settings }) => (
    <div className="space-y-6 pb-20 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="bg-slate-900 p-6 rounded-[40px] border border-white/5 shadow-2xl space-y-6">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-indigo-400" />
            <label className="text-[10px] font-black text-white uppercase tracking-widest">Main Station Header</label>
          </div>
          <button
            type="button"
            onClick={() => setParams({
              ...params,
              mainNominal: params.branchNominal || "8",
              branchNominal: params.mainNominal || "6",
            })}
            className="px-2.5 py-1.5 rounded-xl bg-slate-800 border border-white/10 text-[9px] font-black text-slate-300 uppercase tracking-wider flex items-center gap-1.5 hover:border-indigo-500/50 active:scale-95 transition-all"
            title="Swap Header & Bull Branch"
          >
            <ArrowLeftRight className="w-3 h-3 text-orange-400" /> Swap
          </button>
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
              <select value={params.lap ?? settings?.defaultLap ?? 1.5} onChange={e => setParams({ ...params, lap: parseFloat(e.target.value) })} className="w-full bg-slate-800 p-3 pr-8 rounded-2xl font-black text-white border border-white/5 text-[10px] appearance-none outline-none">
                {getLapOptions(settings, params.lap ?? settings?.defaultLap ?? 1.5).map(v => <option key={v} value={v}>{formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)} Lap</option>)}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none w-3.5 h-3.5" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-2">Insulation</label>
            <div className="relative">
              <select
                value={params.insulationThickness ?? 1.5}
                onChange={e => setParams({ ...params, insulationThickness: parseFloat(e.target.value) })}
                className="w-full bg-slate-800 p-3 pr-8 rounded-2xl font-black text-white border border-white/5 text-[10px] appearance-none outline-none"
              >
                {getInsulationThicknessOptions(params.insulationThickness ?? 1.5).map((v) => (
                  <option key={v} value={v}>
                    {formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none w-3.5 h-3.5" />
            </div>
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
      const topY = -rM - 54;
      return (
        <g transform="translate(0, 42)">
          {/* Left & Right Opposing Runs with 45° Mitered V-Crotch */}
          <path d={`M -110 ${-rM} L ${-rB} ${-rM} L 0 ${rM} L -110 ${rM} Z`} fill="rgba(148,163,184,0.14)" stroke={COLORS.HEADER} strokeWidth="2" />
          <path d={`M 110 ${-rM} L ${rB} ${-rM} L 0 ${rM} L 110 ${rM} Z`} fill="rgba(148,163,184,0.14)" stroke={COLORS.HEADER} strokeWidth="2" />
          {/* Center Bull Branch with 45° V-Crotch */}
          <path d={`M ${-rB} ${topY} L ${rB} ${topY} L ${rB} ${-rM} L 0 ${rM} L ${-rB} ${-rM} Z`} fill="rgba(249,115,22,0.14)" stroke={COLORS.BRANCH_ARC} strokeWidth="2" />
          {/* Branch Profile Semicircle & Projection Lines to V-Crotch */}
          <path d={`M ${-rB} ${topY} A ${rB} ${rB} 0 0 1 ${rB} ${topY}`} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="1.6" />
          {Array.from({ length: 7 }).map((_, idx) => {
            const ang = (idx / 6) * Math.PI;
            const px = -rB * Math.cos(ang);
            const py = topY - rB * Math.sin(ang);
            const frac = 1 - Math.abs(px) / Math.max(rB, 1);
            const vy = -rM + frac * (2 * rM);
            const lbl = idx <= 3 ? idx + 1 : 7 - idx;
            return (
              <g key={`bh-proj-${idx}`}>
                <line x1={px} y1={py} x2={px} y2={vy} stroke={COLORS.PROJECTION} strokeWidth="0.7" strokeDasharray="3 2" opacity={0.75} />
                <circle cx={px} cy={vy} r="1.8" fill={COLORS.TEXT_ORANGE} />
                <text x={px} y={py - 5} fontSize="6.5" fill={COLORS.TEXT_ORANGE} fontWeight="bold" textAnchor="middle">{lbl}</text>
              </g>
            );
          })}
          <line x1={-rB} y1={-rM} x2={0} y2={rM} stroke={COLORS.INTERSECT} strokeWidth="2.5" strokeDasharray="5 2" />
          <line x1={rB} y1={-rM} x2={0} y2={rM} stroke={COLORS.INTERSECT} strokeWidth="2.5" strokeDasharray="5 2" />
          <line x1={-120} y1={0} x2={120} y2={0} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="6 3" />
          <DimensionLine x1={-rB} y1={topY - rB - 18} x2={rB} y2={topY - rB - 18} label={`Branch: ${bOD.toFixed(2)}"`} color={COLORS.TEXT_ORANGE} />
          <DraftLabel id="bullheadTee-lbl-1" x={-106} y={-rM - 6} text={`Run OD: ${mOD.toFixed(2)}"`} fontSize={7} color={COLORS.DIM} />
          <DraftLabel id="bullheadTee-lbl-2" x={106} y={-rM - 6} text="45° Miter" fontSize={7} color={COLORS.DIM} textAnchor="end" />
          <DraftLabel id="bullheadTee-lbl-3" x={0} y={rM + 12} text="V-Crotch Apex" fontSize={7} color={COLORS.INTERSECT} textAnchor="middle" />
          <DraftLabel id="bullheadTee-lbl-4" x={0} y={rM + 28} text="45° Mitered Bullhead Elevation & Profile" fontSize={9} color={COLORS.DIM} textAnchor="middle" className="uppercase tracking-[0.2em]" />
        </g>
      );
    }

    if (view === DraftView.PROFILE) {
      return (
        <g transform="translate(0, 32)">
          <circle cx={0} cy={0} r={rM} fill="none" stroke={COLORS.HEADER} strokeWidth="2.5" />
          <rect x={-rB} y={-rM - 70} width={rB * 2} height={70} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="2" />
          <ProjectionLine x1={-80} y1={0} x2={80} y2={0} type="axis" />
          <ProjectionLine x1={0} y1={-rM - 78} x2={0} y2={rM + 12} type="axis" />
          <DimensionLine x1={-rB} y1={-rM - 80} x2={rB} y2={-rM - 80} label={`Branch OD: ${bOD.toFixed(2)}"`} color={COLORS.TEXT_ORANGE} />
          <DimensionLine x1={-rM} y1={rM + 12} x2={rM} y2={rM + 12} label={`Run OD: ${mOD.toFixed(2)}"`} color={COLORS.DIM} />
          <DraftLabel id="bullheadTee-lbl-5" x={0} y={rM + 32} text="Bullhead End Profile" fontSize={9} color={COLORS.DIM} textAnchor="middle" className="uppercase tracking-[0.2em]" />
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const rm = mOD / 2;
      const rb = bOD / 2;
      const hdrL = Math.max(mOD, bOD) * 1.15;
      const brTopY = rm + Math.max(mOD, bOD) * 1.05;
      const rawLines: { pts3: Vec3[]; closed?: boolean; stroke: string; strokeWidth?: number; dash?: string; opacity?: number }[] = [];

      // Opposing run end rings
      rawLines.push({ pts3: circleYZ(-hdrL, 0, 0, rm, 28), closed: true, stroke: COLORS.HEADER, strokeWidth: 1.8 });
      rawLines.push({ pts3: circleYZ(hdrL, 0, 0, rm, 28), closed: true, stroke: COLORS.HEADER, strokeWidth: 1.8 });

      // Left & right 45° miter curves on runs
      const leftMiter: Vec3[] = [];
      const rightMiter: Vec3[] = [];
      const segs = 28;
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const y = rm * Math.cos(a);
        const z = rm * Math.sin(a);
        const frac = (y + rm) / (2 * rm);
        leftMiter.push([-rb * frac, y, z]);
        rightMiter.push([rb * frac, y, z]);
      }
      rawLines.push({ pts3: leftMiter, closed: true, stroke: COLORS.INTERSECT, strokeWidth: 1.6, opacity: 0.9 });
      rawLines.push({ pts3: rightMiter, closed: true, stroke: COLORS.INTERSECT, strokeWidth: 1.6, opacity: 0.9 });

      // Longitudinal ribs along both opposing runs
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const y = rm * Math.cos(a);
        const z = rm * Math.sin(a);
        const frac = (y + rm) / (2 * rm);
        rawLines.push({ pts3: [[-hdrL, y, z], [-rb * frac, y, z]], stroke: COLORS.HEADER, strokeWidth: 1, opacity: 0.65 });
        rawLines.push({ pts3: [[hdrL, y, z], [rb * frac, y, z]], stroke: COLORS.HEADER, strokeWidth: 1, opacity: 0.65 });
      }

      // Bull branch top ring & V-crotch bottom ring
      rawLines.push({ pts3: circleXZ(0, brTopY, 0, rb, 28), closed: true, stroke: COLORS.BRANCH_ARC, strokeWidth: 2 });
      const vCrotch: Vec3[] = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const x = rb * Math.cos(a);
        const z = rb * Math.sin(a);
        const y = rm * (2 * Math.abs(Math.cos(a)) - 1);
        vCrotch.push([x, y, z]);
      }
      rawLines.push({ pts3: vCrotch, closed: true, stroke: COLORS.INTERSECT, strokeWidth: 1.8 });

      // Longitudinal ribs along bull branch
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const x = rb * Math.cos(a);
        const z = rb * Math.sin(a);
        const yBot = rm * (2 * Math.abs(Math.cos(a)) - 1);
        rawLines.push({ pts3: [[x, brTopY, z], [x, yBot, z]], stroke: COLORS.PROJECTION, strokeWidth: 1, opacity: 0.7 });
      }

      // Centerline axes
      rawLines.push({ pts3: [[-hdrL * 1.1, 0, 0], [hdrL * 1.1, 0, 0]], stroke: COLORS.AXIS, strokeWidth: 0.8, dash: '5 3' });
      rawLines.push({ pts3: [[0, -rm * 1.1, 0], [0, brTopY * 1.08, 0]], stroke: COLORS.AXIS, strokeWidth: 0.8, dash: '5 3' });

      return (
        <Wireframe3D
          rawLines={rawLines}
          title="3D Bullhead Wireframe"
          subtitle={`Run ${mOD.toFixed(2)}" • Branch ${bOD.toFixed(2)}" • 45° V-Crotch`}
        />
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
      const qLabels = ['0', 'Q1', 'Q2', 'Q3', 'End'];
      return (
        <g transform="translate(0, 50)">
          <MetalSheet d={`M ${startX} 0 L ${startX + circWidth} 0 L ${startX + circWidth} ${-sheetHeight} L ${startX} ${-sheetHeight} Z`} />
          {lapPx > 1 && (
            <>
              <rect x={seamX} y={-sheetHeight} width={lapPx} height={sheetHeight} fill="rgba(249,115,22,0.12)" />
              <line x1={seamX} y1={0} x2={seamX} y2={-sheetHeight} stroke={COLORS.BRANCH_ARC} strokeWidth="1.2" strokeDasharray="4 2" />
              <DraftLabel id="bullheadTee-lbl-6" x={seamX + lapPx / 2} y={-sheetHeight - 5} text={`LAP ${lapAmt.toFixed(1)}"`} fontSize={6.5} color={COLORS.TEXT_ORANGE} textAnchor="middle" />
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
          {ordinates.map((o, i) => {
            const ordLen = Math.max(ordinates.length - 1, 1);
            const step = Math.max(1, Math.floor(ordLen / 12));
            if (i % step !== 0 && i !== ordLen) return null;
            const x = startX + (i / ordLen) * bodyPx;
            const y = -(o.value / maxVal) * (sheetHeight * 0.8);
            const quarter = Math.max(1, Math.round(ordLen / 4));
            const cycle = i % ordLen;
            let qNum = 1;
            if (cycle <= quarter) qNum = cycle + 1;
            else if (cycle <= quarter * 2) qNum = (quarter * 2 - cycle) + 1;
            else if (cycle <= quarter * 3) qNum = (cycle - quarter * 2) + 1;
            else qNum = (ordLen - cycle) + 1;
            return (
              <g key={`bh-ord-${i}`}>
                <line x1={x} y1={-sheetHeight} x2={x} y2={0} stroke={COLORS.PROJECTION} strokeWidth="0.6" opacity={0.45} />
                <line x1={x - 2.5} y1={y} x2={x + 2.5} y2={y} stroke={COLORS.TEXT_ORANGE} strokeWidth="1.6" />
                <text x={x} y={10} textAnchor="middle" fontSize="7" fill={COLORS.TEXT_CYAN} fontWeight="bold">{qNum}</text>
              </g>
            );
          })}
          <DimensionLine id="bullheadTee-dim-stretch" x1={startX} y1={22} x2={seamX} y2={22} label={`π·D: ${(Math.PI * bOD).toFixed(2)}"`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="bullheadTee-lbl-7" x={startX} y={-sheetHeight - 5} text={`Max V-Cut: ${maxVal.toFixed(2)}"`} fontSize={7} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="bullheadTee-lbl-8" x={0} y={36} text={`LINE OF STRETCHOUT • TOTAL ${totalStretch.toFixed(2)}" (W/ LAP)`} fontSize={7.5} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }
    return null;
  }
};
