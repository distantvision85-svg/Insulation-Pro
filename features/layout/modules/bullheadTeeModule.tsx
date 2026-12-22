import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { PIPE_SIZES } from '../../../constants';
import { formatLapOption, getFlangeWidthOptions, getInsulationThicknessOptions, getLapOptions } from '../../../utils/units';
import { DraftView } from '../../../types';
import { DimensionLine, DraftLabel, ProjectionLine, Wireframe3D, ZoomText } from '../DraftingPrimitives';
import { DRAFTING_DATABASE } from '../DraftingDatabase';
import { RawWireLine, Vec3, circleXZ, circleYZ } from '../../../utils/wireframe3d';
import { ArrowLeftRight, ChevronDown, Layers, Scissors, Target } from 'lucide-react';

const COLORS = {
  HEADER: "#cbd5e1",
  BRANCH_ARC: "#f97316",
  INTERSECT: "#f43f5e",
  PROJECTION: "#38bdf8",
  TEXT_ORANGE: "#f97316",
  TEXT_CYAN: "#38bdf8",
  DIM: "#cbd5e1",
  AXIS: "rgba(255, 255, 255, 0.30)",
  SHEET: "rgba(56, 189, 248, 0.08)",
};

const getPipeOD = (nominal: string) => {
  const size = PIPE_SIZES.find(s => s.nominal === nominal);
  return size?.ips || 6.625;
};

export const BullheadTeeModule: LayoutModule = {
  type: 'bullhead-tee',
  label: 'Expert Bullhead Junction',
  procedure: DRAFTING_DATABASE['bullhead-tee'],

  calculate: (params) => {
    const mNom = params.mainNominal || "6";
    const bNom = params.branchNominal || "8";
    const insul = Math.max(0, params.insulationThickness ?? 1.5);

    const bareMainOD = (params.mainDiameter && params.mainDiameter > 0) ? params.mainDiameter : getPipeOD(mNom);
    const bareBranchOD = (params.branchDiameter && params.branchDiameter > 0) ? params.branchDiameter : getPipeOD(bNom);
    const mainOD = bareMainOD + (insul * 2);
    const branchOD = bareBranchOD + (insul * 2);

    const branchR = branchOD / 2;
    const ordCount = params.ordinateCount || 12;
    const lap = params.lap ?? 2;
    // Default 90° bullhead (45° miter bisector); custom intersection angle scales miter cut by tan(angle/2)
    const intersectionDeg = Math.max(30, Math.min(150, params.angle || 90));
    const miterFactor = Math.tan(((intersectionDeg / 2) * Math.PI) / 180);

    const divStep = (Math.PI * branchOD) / ordCount;
    const bead = params.beadCrimpAllowance ?? 0.5;
    // Mitered bullhead V-crotch (at 90° intersection -> 45° miter, tan(45°) = 1):
    // Shoulders (phi = 0°, 180°, stations 1 & N/2+1) are shortest;
    // Front/back centerline apex points (phi = 90°, 270°) drop deepest by branchR * tan(angle/2).
    const ordinates = [];
    for (let i = 0; i <= ordCount; i++) {
      const phi = ((i * 360) / ordCount) * (Math.PI / 180);
      const vCut = branchR * (1 - Math.abs(Math.cos(phi))) * miterFactor;
      ordinates.push({
        index: i,
        label: i === ordCount ? '1' : String(i + 1),
        value: vCut + bead,
        phi,
        chordValue: divStep
      });
    }

    const runMiterCutback = mainOD * miterFactor;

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
    <div className="space-y-4 pb-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="bg-slate-900 p-6 rounded-[40px] border border-white/5 shadow-2xl space-y-5">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-indigo-400" />
            <label className="text-[11px] font-black text-white uppercase tracking-widest">Main Station Header</label>
          </div>
          <button
            type="button"
            onClick={() => setParams({
              ...params,
              mainNominal: params.branchNominal || "8",
              branchNominal: params.mainNominal || "6",
            })}
            className="px-2.5 py-1.5 rounded-xl bg-slate-800 border border-white/10 text-[11px] font-black text-slate-300 uppercase tracking-wider flex items-center gap-1.5 hover:border-indigo-500/50 active:scale-95 transition-all"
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

      <div className="bg-slate-900 p-6 rounded-[40px] border border-white/5 shadow-2xl space-y-5">
        <div className="flex items-center gap-2 px-1">
          <Layers className="w-4 h-4 text-orange-400" />
          <label className="text-[11px] font-black text-white uppercase tracking-widest">Bull Branch Pipe</label>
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
          <h4 className="text-[11px] font-black text-white uppercase tracking-widest">Seam & Insulation</h4>
        </div>
        <div className="grid grid-cols-3 gap-2 pt-2">
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-2">Lap Allowance</label>
            <div className="relative">
              <select value={params.lap ?? settings?.defaultLap ?? 1.5} onChange={e => setParams({ ...params, lap: parseFloat(e.target.value) })} className="w-full bg-slate-800 p-3 pr-8 rounded-2xl font-black text-white border border-white/5 text-[11px] appearance-none outline-none">
                {getLapOptions(settings, params.lap ?? settings?.defaultLap ?? 1.5).map(v => <option key={v} value={v}>{formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)} Lap</option>)}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none w-3.5 h-3.5" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-2">Insulation</label>
            <div className="relative">
              <select
                value={params.insulationThickness ?? 1.5}
                onChange={e => setParams({ ...params, insulationThickness: parseFloat(e.target.value) })}
                className="w-full bg-slate-800 p-3 pr-8 rounded-2xl font-black text-white border border-white/5 text-[11px] appearance-none outline-none"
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
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-2">Flange / Bead</label>
            <div className="relative">
              <select
                value={params.beadCrimpAllowance ?? 0.5}
                onChange={e => setParams({ ...params, beadCrimpAllowance: parseFloat(e.target.value) })}
                className="w-full bg-slate-800 p-3 pr-7 rounded-2xl font-black text-white border border-white/5 text-[11px] appearance-none outline-none"
              >
                {getFlangeWidthOptions(params.beadCrimpAllowance ?? 0.5, true).map((v) => (
                  <option key={v} value={v}>
                    {formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none w-3.5 h-3.5" />
            </div>
          </div>
        </div>
      </div>
    </div>
  ),

  Renderer: ({ view, params, ordinates }) => {
    const mOD = getPipeOD(params.mainNominal || "6") + 2 * (params.insulationThickness ?? 1.5);
    const bOD = getPipeOD(params.branchNominal || "8") + 2 * (params.insulationThickness ?? 1.5);
    const ordCount = Math.max(4, ordinates.length - 1 || params.ordinateCount || 12);
    const halfDivs = Math.max(2, Math.round(ordCount / 2));
    const scale = 90 / Math.max(mOD, bOD, 12);
    const rM = (mOD / 2) * scale;
    const rB = (bOD / 2) * scale;

    // True 45° miter drop = rB (meets exactly at y = 0 centerline when rB === rM)
    // Clamped cleanly inside the run pipe if branch is dramatically larger than run
    const miterDropPx = Math.min(rB, rM * 1.75);
    const yApex = -rM + miterDropPx;

    if (view === DraftView.ELEVATION) {
      const topY = -rM - 48;
      const runHalfL = Math.max(rB + 42, 114);
      const labelStep = halfDivs <= 8 ? 1 : halfDivs <= 16 ? 2 : 4;

      return (
        <g transform="translate(0, 44)">
          {/* Left & Right Opposing Runs: 45° miter down to V-crotch apex, vertical butt seam below apex */}
          <path
            d={`M ${-runHalfL} ${-rM} L ${-rB} ${-rM} L 0 ${yApex} L 0 ${rM} L ${-runHalfL} ${rM} Z`}
            fill="rgba(148,163,184,0.12)"
            stroke={COLORS.HEADER}
            strokeWidth="1.9"
          />
          <path
            d={`M ${runHalfL} ${-rM} L ${rB} ${-rM} L 0 ${yApex} L 0 ${rM} L ${runHalfL} ${rM} Z`}
            fill="rgba(148,163,184,0.12)"
            stroke={COLORS.HEADER}
            strokeWidth="1.9"
          />

          {/* Center Bull Branch with true 45° V-Crotch */}
          <path
            d={`M ${-rB} ${topY} L ${rB} ${topY} L ${rB} ${-rM} L 0 ${yApex} L ${-rB} ${-rM} Z`}
            fill="rgba(249,115,22,0.13)"
            stroke={COLORS.BRANCH_ARC}
            strokeWidth="2"
          />

          {/* Branch Profile Semicircle & Vertical Element Projections to 45° V-Crotch */}
          <path d={`M ${-rB} ${topY} A ${rB} ${rB} 0 0 1 ${rB} ${topY}`} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="1.6" />
          {Array.from({ length: halfDivs + 1 }).map((_, idx) => {
            const ang = (idx / halfDivs) * Math.PI;
            const px = -rB * Math.cos(ang);
            const py = topY - rB * Math.sin(ang);
            const frac = 1 - Math.abs(px) / Math.max(rB, 1);
            const vy = -rM + frac * miterDropPx;
            const showLbl = idx === 0 || idx === halfDivs || idx % labelStep === 0;
            return (
              <g key={`bh-proj-${idx}`}>
                <line x1={px} y1={py} x2={px} y2={vy} stroke={COLORS.PROJECTION} strokeWidth="0.7" strokeDasharray="3 2" opacity={0.7} />
                <circle cx={px} cy={vy} r="1.7" fill={COLORS.TEXT_ORANGE} />
                {showLbl && (
                  <ZoomText x={px * 1.1} y={py - 5} fontSize="6.5" fill={COLORS.TEXT_ORANGE} fontWeight="bold" textAnchor="middle">
                    {idx + 1}
                  </ZoomText>
                )}
              </g>
            );
          })}

          {/* Highlighted 45° Miter Lines */}
          <line x1={-rB} y1={-rM} x2={0} y2={yApex} stroke={COLORS.INTERSECT} strokeWidth="2.6" />
          <line x1={rB} y1={-rM} x2={0} y2={yApex} stroke={COLORS.INTERSECT} strokeWidth="2.6" />
          <circle cx={0} cy={yApex} r="2.6" fill={COLORS.HEADER} stroke={COLORS.INTERSECT} strokeWidth="1.5" />

          {/* Run Centerline & Vertical Axis */}
          <line x1={-runHalfL - 10} y1={0} x2={runHalfL + 10} y2={0} stroke={COLORS.AXIS} strokeWidth="0.9" strokeDasharray="6 3" />
          <line x1={0} y1={topY - rB - 8} x2={0} y2={rM + 8} stroke={COLORS.AXIS} strokeWidth="0.8" strokeDasharray="6 3" />

          <DimensionLine x1={-rB} y1={topY - rB - 17} x2={rB} y2={topY - rB - 17} label={`Branch: ${bOD.toFixed(2)}"`} color={COLORS.TEXT_ORANGE} />
          <DraftLabel id="bullheadTee-lbl-1" x={-runHalfL + 4} y={-rM - 7} text={`Run OD: ${mOD.toFixed(2)}"`} fontSize={7} color={COLORS.DIM} />
          <DraftLabel id="bullheadTee-lbl-2" x={runHalfL - 4} y={-rM - 7} text="45° Miter" fontSize={7} color={COLORS.DIM} textAnchor="end" />
          <DraftLabel id="bullheadTee-lbl-3" x={0} y={yApex + 13} text="45° V-Crotch Apex" fontSize={6.8} color={COLORS.INTERSECT} textAnchor="middle" />
          <DraftLabel id="bullheadTee-lbl-4" x={0} y={rM + 22} text="45° MITERED BULLHEAD ELEVATION & PROFILE" fontSize={8} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.PROFILE) {
      const cyMain = 42;
      const topY = cyMain - rM - 48;
      const cyProf = topY - rB - 10;
      const labelStep = ordCount <= 16 ? 1 : ordCount <= 32 ? 2 : ordCount <= 64 ? 4 : 8;

      return (
        <g transform="translate(0, 12)">
          <circle cx={0} cy={cyMain} r={rM} fill="rgba(148,163,184,0.08)" stroke={COLORS.HEADER} strokeWidth="2" />
          <line x1={-rB} y1={topY} x2={-rB} y2={cyMain + yApex} stroke={COLORS.BRANCH_ARC} strokeWidth="2" />
          <line x1={rB} y1={topY} x2={rB} y2={cyMain + yApex} stroke={COLORS.BRANCH_ARC} strokeWidth="2" />
          <line x1={-rB} y1={topY} x2={rB} y2={topY} stroke={COLORS.BRANCH_ARC} strokeWidth="2" />
          {/* V-crotch apex depth line */}
          <line x1={-rB} y1={cyMain + yApex} x2={rB} y2={cyMain + yApex} stroke={COLORS.INTERSECT} strokeWidth="1.6" strokeDasharray="4 2" />
          {/* Full circular branch profile */}
          <circle cx={0} cy={cyProf} r={rB} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="1.6" />
          {Array.from({ length: ordCount }).map((_, i) => {
            const phi = (i / ordCount) * Math.PI * 2;
            const px = rB * Math.sin(phi);
            const py = cyProf + rB * Math.cos(phi);
            const showLbl = i % labelStep === 0;
            return (
              <g key={`bh-end-${i}`}>
                <circle cx={px} cy={py} r="1.4" fill={COLORS.TEXT_ORANGE} />
                {showLbl && (
                  <ZoomText x={px * 1.24} y={cyProf + rB * Math.cos(phi) * 1.24 + 2} fontSize="6" fill={COLORS.TEXT_ORANGE} fontWeight="bold" textAnchor="middle">
                    {i + 1}
                  </ZoomText>
                )}
              </g>
            );
          })}
          <ProjectionLine x1={-rM - 24} y1={cyMain} x2={rM + 24} y2={cyMain} type="axis" />
          <ProjectionLine x1={0} y1={cyProf - rB - 10} x2={0} y2={cyMain + rM + 10} type="axis" />
          <DimensionLine x1={-rM} y1={cyMain + rM + 14} x2={rM} y2={cyMain + rM + 14} label={`Run OD: ${mOD.toFixed(2)}"`} color={COLORS.DIM} />
          <DraftLabel id="bullheadTee-lbl-5" x={0} y={cyMain + rM + 30} text={`BULLHEAD END PROFILE • BRANCH OD ${bOD.toFixed(2)}"`} fontSize={7.5} color={COLORS.TEXT_CYAN} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const rm = mOD / 2;
      const rb = bOD / 2;
      const hdrL = Math.max(mOD, bOD) * 1.15;
      const brTopY = rm + Math.max(mOD, bOD) * 1.05;
      const drop3d = Math.min(rb, rm * 1.75);
      const rawLines: RawWireLine[] = [];

      // Opposing run end rings
      rawLines.push({ pts3: circleYZ(-hdrL, 0, 0, rm, 28), closed: true, loftGroup: 'run-left', stroke: COLORS.HEADER, strokeWidth: 1.8 });
      rawLines.push({ pts3: circleYZ(hdrL, 0, 0, rm, 28), closed: true, loftGroup: 'run-right', stroke: COLORS.HEADER, strokeWidth: 1.8 });

      // Left & right 45° miter curves on runs (above apex) + vertical butt below apex
      const leftMiter: Vec3[] = [];
      const rightMiter: Vec3[] = [];
      const segs = 28;
      const yApex3 = rm - drop3d;
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const y = rm * Math.cos(a);
        const z = rm * Math.sin(a);
        const xOff = y > yApex3 ? ((y - yApex3) / Math.max(drop3d, 0.1)) * rb : 0;
        leftMiter.push([-xOff, y, z]);
        rightMiter.push([xOff, y, z]);
      }
      rawLines.push({ pts3: leftMiter, closed: true, loftGroup: 'run-left', stroke: COLORS.INTERSECT, strokeWidth: 1.6, opacity: 0.9 });
      rawLines.push({ pts3: rightMiter, closed: true, loftGroup: 'run-right', stroke: COLORS.INTERSECT, strokeWidth: 1.6, opacity: 0.9 });

      // Longitudinal ribs along both opposing runs
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const y = rm * Math.cos(a);
        const z = rm * Math.sin(a);
        const xOff = y > yApex3 ? ((y - yApex3) / Math.max(drop3d, 0.1)) * rb : 0;
        rawLines.push({ pts3: [[-hdrL, y, z], [-xOff, y, z]], stroke: COLORS.HEADER, strokeWidth: 1, opacity: 0.65 });
        rawLines.push({ pts3: [[hdrL, y, z], [xOff, y, z]], stroke: COLORS.HEADER, strokeWidth: 1, opacity: 0.65 });
      }

      // Bull branch top ring & 45° V-crotch bottom ring
      rawLines.push({ pts3: circleXZ(0, brTopY, 0, rb, 28), closed: true, loftGroup: 'branch', stroke: COLORS.BRANCH_ARC, strokeWidth: 2 });
      const vCrotch: Vec3[] = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const x = rb * Math.cos(a);
        const z = rb * Math.sin(a);
        const y = rm - drop3d * (1 - Math.abs(Math.cos(a)));
        vCrotch.push([x, y, z]);
      }
      rawLines.push({ pts3: vCrotch, closed: true, loftGroup: 'branch', stroke: COLORS.INTERSECT, strokeWidth: 1.8 });

      // Longitudinal ribs along bull branch
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const x = rb * Math.cos(a);
        const z = rb * Math.sin(a);
        const yBot = rm - drop3d * (1 - Math.abs(Math.cos(a)));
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

    // =========================================================================
    // WHOLE PATTERN OF BULLHEAD BRANCH (Straight Top Edge, Downward V-Crotch)
    // =========================================================================
    if (view === DraftView.PATTERN) {
      const circWidth = 256;
      const lapAmt = Math.max(0, params.lap ?? 1.5);
      const effectiveCirc = Math.PI * bOD;
      const totalStretch = effectiveCirc + lapAmt;
      const pxPerInch = circWidth / Math.max(totalStretch, 0.1);
      const bodyPx = effectiveCirc * pxPerInch;
      const lapPx = lapAmt * pxPerInch;

      const leftX = -circWidth / 2;
      const seamX = leftX + bodyPx;
      const rightX = circWidth / 2;

      const minVal = Math.min(...ordinates.map(o => o.value), 0);
      const maxVal = Math.max(...ordinates.map(o => o.value), 1);
      const maxDrop = Math.max(maxVal - minVal, 0.001);

      const topEdgeY = -88;
      const stretchY = -58;
      const miterTopY = -42;
      const cutDepthPx = Math.min(76, Math.max(36, maxDrop * pxPerInch * 1.5));
      const plotScale = cutDepthPx / maxDrop;
      const miterBottomY = miterTopY + cutDepthPx;

      // Smooth 96-point downward V-crotch cut curve (shoulders 1 & mid HIGH, V-crotch ears DOWNWARD)
      const branchR = bOD / 2;
      const sampleCount = 96;
      const smoothPts = Array.from({ length: sampleCount + 1 }).map((_, s) => {
        const frac = s / sampleCount;
        const phi = frac * Math.PI * 2;
        const drop = branchR * (1 - Math.abs(Math.cos(phi)));
        return {
          x: leftX + frac * bodyPx,
          y: miterTopY + drop * plotScale
        };
      });
      const startY = smoothPts[0].y;
      const endY = smoothPts[smoothPts.length - 1].y;

      const cutCurveD = smoothPts
        .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
        .join(' ') + (lapPx > 0.5 ? ` L ${rightX.toFixed(1)} ${endY.toFixed(1)}` : '');

      const sheetBodyD = [
        `M ${leftX.toFixed(1)} ${topEdgeY.toFixed(1)}`,
        `L ${rightX.toFixed(1)} ${topEdgeY.toFixed(1)}`,
        `L ${rightX.toFixed(1)} ${endY.toFixed(1)}`,
        ...smoothPts.slice().reverse().map(pt => `L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`),
        'Z'
      ].join(' ');

      const quarter = Math.max(1, Math.round(ordCount / 4));
      const levelYs: number[] = [];
      for (let k = 0; k <= quarter; k++) {
        const drop = Math.max(0, (ordinates[k]?.value ?? minVal) - minVal);
        const ly = miterTopY + drop * plotScale;
        if (!levelYs.some(prev => Math.abs(prev - ly) < 1.2)) levelYs.push(ly);
      }

      const labelStep = ordCount <= 16 ? 1 : ordCount <= 32 ? 2 : ordCount <= 64 ? 4 : 8;

      return (
        <g transform="translate(0, 8)">
          {/* Filled sheet metal body */}
          <path d={sheetBodyD} fill={COLORS.SHEET} stroke="none" />

          {/* Lap / Lock strip */}
          {lapPx > 0.5 && (
            <>
              <rect
                x={seamX}
                y={topEdgeY}
                width={lapPx}
                height={Math.max(1, endY - topEdgeY)}
                fill="rgba(249,115,22,0.12)"
              />
              <line x1={seamX} y1={topEdgeY} x2={seamX} y2={endY} stroke={COLORS.BRANCH_ARC} strokeWidth="1.1" strokeDasharray="4 2" />
              <DraftLabel id="bullheadTee-lbl-6" x={seamX + lapPx / 2} y={topEdgeY + 13} text={`LAP`} fontSize={6.5} color={COLORS.TEXT_ORANGE} textAnchor="middle" />
            </>
          )}

          {/* Horizontal dashed depth projection lines */}
          {levelYs.map((ly, idx) => (
            <line
              key={`bh-lvl-${idx}`}
              x1={leftX - 6}
              y1={ly}
              x2={rightX + 4}
              y2={ly}
              stroke={COLORS.AXIS}
              strokeWidth="0.65"
              strokeDasharray="4 3"
              opacity={0.7}
            />
          ))}

          {/* Straight top & side edges */}
          <line x1={leftX} y1={topEdgeY} x2={rightX} y2={topEdgeY} stroke={COLORS.HEADER} strokeWidth="1.8" />
          <line x1={leftX} y1={topEdgeY} x2={leftX} y2={startY} stroke={COLORS.HEADER} strokeWidth="1.8" />
          <line x1={rightX} y1={topEdgeY} x2={rightX} y2={endY} stroke={COLORS.HEADER} strokeWidth="1.8" />

          {/* Line of Stretchout datum */}
          <line x1={leftX - 6} y1={stretchY} x2={rightX + 6} y2={stretchY} stroke={COLORS.TEXT_CYAN} strokeWidth="0.9" strokeDasharray="6 3" />

          {/* Vertical element lines & sequential station labels 1..N..1 */}
          {ordinates.map((o, i) => {
            const x = leftX + (i / Math.max(ordinates.length - 1, 1)) * bodyPx;
            const drop = Math.max(0, o.value - minVal);
            const y = miterTopY + drop * plotScale;
            const showLbl = i === 0 || i === ordinates.length - 1 || i % labelStep === 0;
            return (
              <g key={`bh-ord-${i}`}>
                <line x1={x} y1={topEdgeY} x2={x} y2={y} stroke={COLORS.PROJECTION} strokeWidth="0.65" opacity={0.5} />
                <circle cx={x} cy={y} r="1.8" fill={COLORS.HEADER} stroke={COLORS.INTERSECT} strokeWidth="1.1" />
                {showLbl && (
                  <ZoomText x={x} y={stretchY - 3.5} textAnchor="middle" fontSize={ordCount > 16 ? "6" : "6.8"} fill={COLORS.TEXT_CYAN} fontWeight="bold">
                    {o.label}
                  </ZoomText>
                )}
              </g>
            );
          })}

          {/* Smooth downward 45° V-crotch cut curve */}
          <path d={cutCurveD} fill="none" stroke={COLORS.INTERSECT} strokeWidth="2.8" filter="url(#glow)" />

          <DraftLabel id="bullheadTee-lbl-7" x={leftX + bodyPx / 2} y={topEdgeY - 8} text={`45° BULLHEAD BRANCH PATTERN (${ordCount} DIVS) • MAX V-CUT ${maxVal.toFixed(2)}"`} fontSize={6.8} color={COLORS.HEADER} textAnchor="middle" />
          <DimensionLine id="bullheadTee-dim-stretch" x1={leftX} y1={miterBottomY + 15} x2={seamX} y2={miterBottomY + 15} label={`π·D: ${effectiveCirc.toFixed(2)}"`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="bullheadTee-lbl-8" x={0} y={miterBottomY + 29} text={`LINE OF STRETCHOUT • TOTAL ${totalStretch.toFixed(2)}" (W/ ${lapAmt.toFixed(1)}" LAP)`} fontSize={7} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }
    return null;
  }
};
