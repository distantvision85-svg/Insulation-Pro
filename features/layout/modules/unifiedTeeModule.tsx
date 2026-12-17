import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { DraftView } from '../../../types';
import { DimensionLine, DraftLabel, Wireframe3D } from '../DraftingPrimitives';
import { circleYZ, Vec3 } from '../../../utils/wireframe3d';
import { DRAFTING_DATABASE } from '../DraftingDatabase';
import { PIPE_SIZES } from '../../../constants';
import { formatLapOption, getInsulationThicknessOptions, getLapOptions } from '../../../utils/units';
import { ArrowLeftRight, Box, ChevronDown } from 'lucide-react';

const COLORS = {
  HEADER: "#cbd5e1",
  BRANCH_ARC: "#f97316",
  INTERSECT: "#38bdf8",
  PROJECTION: "#38bdf8",
  TEXT_ORANGE: "#f97316",
  TEXT_CYAN: "#38bdf8",
  AXIS: "rgba(255, 255, 255, 0.35)",
  DIM: "#cbd5e1",
  SHEET: "rgba(56, 189, 248, 0.08)"
};

/**
 * True saddle/lateral drop below the top crown of the main pipe (in inches)
 * for a given branch azimuth phi (0 = crown / station 1, PI/2 = side / station 5).
 */
function computeTeeDrop(phiRad: number, mainR: number, safeBranchR: number, angleDeg: number): number {
  const angleRad = (angleDeg * Math.PI) / 180;
  const sinA = Math.sin(angleRad);
  const cotA = Math.cos(angleRad) / sinA;
  const x = safeBranchR * Math.sin(phiRad);
  const ySurface = Math.sqrt(Math.max(0, mainR * mainR - x * x));
  return ((mainR - ySurface) / sinA) + (safeBranchR * (1 + Math.cos(phiRad)) * cotA);
}

/**
 * Maps quarter-circle index (0 = crown, quarter = deepest side) to textbook letter label
 * matching FIG. 96 / FIG. 97 / FIG. 99 (E at crown -> D/F -> C/G -> B/H -> A at deepest side).
 */
function getApparentMiterLetters(quarter: number): { left: string[]; right: string[] } {
  if (quarter === 4) {
    // Exact 16-division textbook sequence from FIG. 96 / FIG. 97 / FIG. 99
    return {
      left: ['E', 'D', 'C', 'B', 'A'],
      right: ['E', 'F', 'G', 'H', 'A'],
    };
  }
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const mid = quarter;
  const left: string[] = [];
  const right: string[] = [];
  for (let i = 0; i <= quarter; i++) {
    left.push(letters[Math.max(0, mid - i)] || String(mid - i));
    right.push(i === quarter ? 'A' : (letters[Math.min(letters.length - 1, mid + i)] || String(mid + i)));
  }
  return { left, right };
}

export const UnifiedTeeModule: LayoutModule = {
  type: 'tee',
  label: 'Universal Saddle Tee',
  procedure: DRAFTING_DATABASE['tee'],

  calculate: (params) => {
    const mainOD = params.mainDiameter ?? 6.625;
    const branchOD = params.branchDiameter ?? 4.5;
    const insul = Math.max(0, params.insulationThickness ?? 1.5);
    const lap = Math.max(0, params.lap ?? 1.5);
    const angleDeg = Math.min(90, Math.max(30, params.angle ?? 90));
    const ordCount = params.ordinateCount || 16;

    const fBranchOD = branchOD + (2 * insul);
    const fHeaderOD = mainOD + (2 * insul);

    const circumference = fBranchOD * Math.PI;
    const divStep = circumference / ordCount;
    const mainR = fHeaderOD / 2;
    const branchR = fBranchOD / 2;
    const safeBranchR = Math.min(branchR, mainR);

    const rawOrdinates: { index: number; label: string; value: number; phi: number; chordValue: number }[] = [];
    for (let i = 0; i <= ordCount; i++) {
      const phiRad = ((i * 360) / ordCount) * (Math.PI / 180);
      const h = computeTeeDrop(phiRad, mainR, safeBranchR, angleDeg);

      rawOrdinates.push({
        index: i,
        // Sequential textbook numbering matching FIG. 98: 1, 2, 3, ..., N, 1
        label: i === ordCount ? '1' : String(i + 1),
        value: Math.max(0, h),
        phi: phiRad,
        chordValue: divStep
      });
    }

    const minOrd = Math.min(...rawOrdinates.map(o => o.value));
    const finalOrdinates = rawOrdinates.map(o => ({ ...o, value: Math.max(0, o.value - minOrd) }));

    return {
      results: [
        { label: 'Total Stretchout', value: (circumference + lap).toFixed(3), unit: 'in' },
        { label: 'Division Step', value: divStep.toFixed(3), unit: 'in' },
        { label: 'Insulated Branch OD', value: fBranchOD.toFixed(3), unit: 'in' },
        { label: 'Insulated Header OD', value: fHeaderOD.toFixed(3), unit: 'in' },
        { label: `${angleDeg}° Max Cutback`, value: Math.max(...finalOrdinates.map(o => o.value)).toFixed(3), unit: 'in' }
      ],
      ordinates: finalOrdinates,
      validation: {
        isFeasible: fBranchOD <= fHeaderOD,
        metrics: fBranchOD > fHeaderOD
          ? [{ id: 'tee-ratio', label: 'Branch/Header', status: 'fail', message: 'Branch OD exceeds Header OD — use Bullhead Junction or reducing collar.' }]
          : []
      }
    };
  },

  Inputs: ({ params, setParams, pipeSpecs, settings }) => {
    const isCopper = pipeSpecs.material.toLowerCase().includes('copper');
    const getOd = (s: typeof PIPE_SIZES[number]) => (isCopper && s.cts > 0 ? s.cts : s.ips);
    const availableSizes = PIPE_SIZES.filter(s => getOd(s) > 0);
    const unitLabel = isCopper ? 'CTS' : 'NPS';

    return (
      <div className="space-y-4 pb-6 animate-in fade-in duration-500">
        <div className="bg-slate-900/80 backdrop-blur-md rounded-[32px] p-6 border border-white/5 shadow-2xl space-y-5">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <Box className="w-4 h-4 text-indigo-400" />
              <span className="text-[10px] font-black text-white uppercase tracking-widest">Pipe Dimensions ({unitLabel})</span>
            </div>
            <button
              type="button"
              onClick={() => setParams({
                ...params,
                mainDiameter: params.branchDiameter ?? pipeSpecs.od,
                branchDiameter: params.mainDiameter ?? pipeSpecs.od,
                mainNominal: params.branchNominal,
                branchNominal: params.mainNominal,
              })}
              className="px-2.5 py-1.5 rounded-xl bg-slate-800 border border-white/10 text-[9px] font-black text-slate-300 uppercase tracking-wider flex items-center gap-1.5 hover:border-indigo-500/50 active:scale-95 transition-all"
              title="Swap Header & Branch Sizes"
            >
              <ArrowLeftRight className="w-3 h-3 text-orange-400" /> Swap
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Header (Main)</label>
              <div className="relative">
                <select
                  value={availableSizes.find(s => Math.abs(getOd(s) - (params.mainDiameter ?? pipeSpecs.od)) < 0.02)?.nominal || availableSizes[0]?.nominal}
                  onChange={e => {
                    const size = availableSizes.find(s => s.nominal === e.target.value);
                    if (size) setParams({ ...params, mainDiameter: getOd(size) });
                  }}
                  className="w-full h-12 bg-slate-800 rounded-2xl px-4 pr-9 text-xs font-black text-white border border-white/5 outline-none appearance-none focus:border-indigo-500 transition-colors"
                >
                  {availableSizes.map(s => <option key={s.nominal} value={s.nominal}>{s.nominal}" {unitLabel}</option>)}
                </select>
                <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Branch (Tap)</label>
              <div className="relative">
                <select
                  value={availableSizes.find(s => Math.abs(getOd(s) - (params.branchDiameter ?? pipeSpecs.od)) < 0.02)?.nominal || availableSizes[0]?.nominal}
                  onChange={e => {
                    const size = availableSizes.find(s => s.nominal === e.target.value);
                    if (size) setParams({ ...params, branchDiameter: getOd(size) });
                  }}
                  className="w-full h-12 bg-slate-800 rounded-2xl px-4 pr-9 text-xs font-black text-white border border-white/5 outline-none appearance-none focus:border-orange-500 transition-colors"
                >
                  {availableSizes.map(s => <option key={s.nominal} value={s.nominal}>{s.nominal}" {unitLabel}</option>)}
                </select>
                <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              </div>
            </div>
          </div>

          <div className="p-4 bg-white/5 rounded-2xl border border-white/5 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="space-y-1">
              <label className="text-[7px] font-black text-slate-400 uppercase">Branch Angle</label>
              <div className="relative">
                <select
                  value={params.angle ?? 90}
                  onChange={e => setParams({ ...params, angle: parseInt(e.target.value, 10) })}
                  className="w-full bg-slate-800 rounded-lg px-2 py-1.5 pr-6 text-[10px] font-black text-white border border-white/10 outline-none appearance-none"
                >
                  {[90, 60, 45, 30].map(a => <option key={a} value={a}>{a}° {a === 90 ? 'Tee' : 'Lat'}</option>)}
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400 pointer-events-none" />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[7px] font-black text-slate-400 uppercase">Insulation</label>
              <div className="relative">
                <select
                  value={params.insulationThickness ?? 1.5}
                  onChange={e => setParams({ ...params, insulationThickness: parseFloat(e.target.value) })}
                  className="w-full bg-slate-800 p-2.5 pr-7 rounded-xl text-[11px] font-black text-white border border-white/10 appearance-none outline-none"
                >
                  {getInsulationThicknessOptions(params.insulationThickness ?? 1.5).map((v) => (
                    <option key={v} value={v}>
                      {formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none w-3.5 h-3.5" />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[7px] font-black text-slate-400 uppercase">Lap Size</label>
              <div className="relative">
                <select
                  value={params.lap ?? settings?.defaultLap ?? 1.5}
                  onChange={e => setParams({ ...params, lap: parseFloat(e.target.value) })}
                  className="w-full bg-slate-800 rounded-lg px-2 py-1.5 pr-6 text-[10px] font-black text-white border border-white/10 outline-none appearance-none"
                >
                  {getLapOptions(settings, params.lap ?? settings?.defaultLap ?? 1.5).map(v => (
                    <option key={v} value={v}>
                      {formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400 pointer-events-none" />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[7px] font-black text-slate-400 uppercase">Ordinates</label>
              <div className="relative">
                <select
                  value={params.ordinateCount || 16}
                  onChange={e => setParams({ ...params, ordinateCount: parseInt(e.target.value, 10) })}
                  className="w-full bg-slate-800 rounded-lg px-2 py-1.5 pr-6 text-[10px] font-black text-white border border-white/10 outline-none appearance-none"
                >
                  <option value={12}>12 Pt</option>
                  <option value={16}>16 Pt</option>
                  <option value={24}>24 Pt</option>
                  <option value={32}>32 Pt</option>
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400 pointer-events-none" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  },

  Renderer: ({ view, params, results, ordinates }) => {
    const mainOD = params.mainDiameter || 6.625;
    const branchOD = params.branchDiameter || 4.5;
    const insul = params.insulationThickness ?? 1.5;
    const angleDeg = Math.min(90, Math.max(30, params.angle ?? 90));

    const fBranchOD = branchOD + (2 * insul);
    const fHeaderOD = mainOD + (2 * insul);
    const mainR = fHeaderOD / 2;
    const branchR = fBranchOD / 2;
    const safeBranchR = Math.min(branchR, mainR);

    const ordCount = Math.max(4, ordinates.length - 1 || params.ordinateCount || 16);
    const quarter = Math.max(1, Math.round(ordCount / 4));
    const miterLetters = getApparentMiterLetters(quarter);

    // =========================================================================
    // FIG. 96 — SIDE ELEVATION + FULL CIRCULAR PROFILE + APPARENT MITER LINE
    // =========================================================================
    if (view === DraftView.PROFILE) {
      const rM = 52;
      const rB = Math.max(16, (safeBranchR / mainR) * rM);
      const cyMain = 60;
      const branchTopY = cyMain - rM - 44;
      const cyProfile = branchTopY - rB - 10;

      // Apparent miter arc along main pipe top surface
      const miterStartX = -rB;
      const miterEndX = rB;
      const miterEndY = cyMain - Math.sqrt(Math.max(0, rM * rM - rB * rB));

      // Station projections on the circular profile (FIG. 96 orientation: 1 bottom, 5 right, 9 top, 13 left)
      const labelStep = ordCount > 16 ? 2 : 1;

      return (
        <g transform="translate(0, 6)">
          {/* Main pipe full circular end section */}
          <circle cx={0} cy={cyMain} r={rM} fill="rgba(148,163,184,0.06)" stroke={COLORS.HEADER} strokeWidth="2" />
          <line x1={-rM - 16} y1={cyMain} x2={rM + 16} y2={cyMain} stroke={COLORS.AXIS} strokeWidth="0.9" strokeDasharray="8 4" />
          <line x1={0} y1={cyProfile - rB - 14} x2={0} y2={cyMain + rM + 10} stroke={COLORS.AXIS} strokeWidth="0.9" strokeDasharray="8 4" />

          {/* Branch pipe walls */}
          <line x1={-rB} y1={branchTopY} x2={-rB} y2={miterEndY} stroke={COLORS.HEADER} strokeWidth="2" />
          <line x1={rB} y1={branchTopY} x2={rB} y2={miterEndY} stroke={COLORS.HEADER} strokeWidth="2" />
          <line x1={-rB} y1={branchTopY} x2={rB} y2={branchTopY} stroke={COLORS.HEADER} strokeWidth="2" />

          {/* Full Circular Profile above branch (FIG. 96) */}
          <circle cx={0} cy={cyProfile} r={rB} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="1.8" />
          <line x1={-rB - 10} y1={cyProfile} x2={rB + 10} y2={cyProfile} stroke={COLORS.AXIS} strokeWidth="0.7" strokeDasharray="4 3" />

          {/* Vertical element lines from Profile (1..N) down to Apparent Miter Line */}
          {Array.from({ length: ordCount }).map((_, i) => {
            // FIG. 96: i=0 (1) at bottom (0, +rB), i=quarter (5) at right (+rB, 0), i=2q (9) at top, i=3q (13) at left
            const phi = (i / ordCount) * Math.PI * 2;
            const px = rB * Math.sin(phi);
            const py = cyProfile + rB * Math.cos(phi);
            const yInt = cyMain - Math.sqrt(Math.max(0, rM * rM - px * px));
            const showLbl = i % labelStep === 0;
            const lblX = px * 1.24;
            const lblY = cyProfile + rB * Math.cos(phi) * 1.24;

            return (
              <g key={`fig96-pt-${i}`}>
                {/* Drop projection lines from top half to bottom half through branch onto main pipe */}
                {i <= ordCount / 2 && (
                  <line x1={px} y1={cyProfile - Math.abs(rB * Math.cos(phi))} x2={px} y2={yInt} stroke={COLORS.PROJECTION} strokeWidth="0.75" strokeDasharray="3 2" opacity={0.75} />
                )}
                {i > ordCount / 2 && (
                  <line x1={px} y1={cyProfile - Math.abs(rB * Math.cos(phi))} x2={px} y2={yInt} stroke={COLORS.PROJECTION} strokeWidth="0.75" strokeDasharray="3 2" opacity={0.75} />
                )}
                <circle cx={px} cy={py} r="1.5" fill={COLORS.TEXT_ORANGE} />
                {showLbl && (
                  <text x={lblX} y={lblY + 2.5} textAnchor="middle" fontSize="6.8" fill={COLORS.TEXT_ORANGE} fontWeight="bold">
                    {i + 1}
                  </text>
                )}
              </g>
            );
          })}

          {/* Apparent Miter Line (orange highlight on main pipe top arc) */}
          <path
            d={`M ${miterStartX} ${miterEndY} A ${rM} ${rM} 0 0 1 ${miterEndX} ${miterEndY}`}
            fill="none"
            stroke={COLORS.TEXT_ORANGE}
            strokeWidth="3"
          />

          {/* Lettered Apparent Miter points (A..E..A) */}
          {Array.from({ length: quarter + 1 }).map((_, k) => {
            const phi = (k / quarter) * (Math.PI / 2);
            const x = rB * Math.sin(phi);
            const yInt = cyMain - Math.sqrt(Math.max(0, rM * rM - x * x));
            const leftChar = miterLetters.left[k];
            const rightChar = miterLetters.right[k];
            return (
              <g key={`fig96-miter-${k}`}>
                <circle cx={x} cy={yInt} r="2.2" fill={COLORS.HEADER} stroke={COLORS.TEXT_ORANGE} strokeWidth="1.2" />
                <text x={x + (k === 0 ? 0 : 6)} y={yInt + (k === 0 ? 11 : 10)} textAnchor="middle" fontSize="6.5" fill={COLORS.TEXT_CYAN} fontWeight="bold">
                  {rightChar}
                </text>
                {k > 0 && (
                  <>
                    <circle cx={-x} cy={yInt} r="2.2" fill={COLORS.HEADER} stroke={COLORS.TEXT_ORANGE} strokeWidth="1.2" />
                    <text x={-x - 6} y={yInt + 10} textAnchor="middle" fontSize="6.5" fill={COLORS.TEXT_CYAN} fontWeight="bold">
                      {leftChar}
                    </text>
                  </>
                )}
              </g>
            );
          })}

          <DraftLabel id="unifiedTee-lbl-prof-tag" x={0} y={cyProfile + 2} text="PROFILE" fontSize={6.5} color={COLORS.DIM} textAnchor="middle" />
          <DraftLabel id="unifiedTee-lbl-1" x={0} y={cyMain + rM + 18} text="FIG. 96 • SIDE ELEVATION (APPARENT MITER LINE)" fontSize={7.8} color={COLORS.HEADER} textAnchor="middle" />
          <DraftLabel id="unifiedTee-lbl-2" x={0} y={cyMain + rM + 29} text={`Header OD ${fHeaderOD.toFixed(2)}" • Branch OD ${fBranchOD.toFixed(2)}" • ${ordCount} Divs`} fontSize={6.8} color={COLORS.TEXT_CYAN} textAnchor="middle" />
        </g>
      );
    }

    // =========================================================================
    // FIG. 96 (SIDE) + FIG. 97 (FRONT ELEVATION & DEVELOPED MITER LINE)
    // =========================================================================
    if (view === DraftView.ELEVATION) {
      if (angleDeg < 90) {
        const scale = 115 / Math.max(fHeaderOD, fBranchOD * 1.5, 12);
        const rM = (fHeaderOD / 2) * scale;
        const rB = (fBranchOD / 2) * scale;
        const headerCenterY = 40;
        const headerRightX = Math.max(rB * 2.2, rM * 2.5);
        const rad = (angleDeg * Math.PI) / 180;
        const len = Math.max(rM * 2.1, 78);
        const dx = Math.cos(rad);
        const dy = -Math.sin(rad);
        const px = -dy;
        const py = dx;
        const topCx = dx * len;
        const topCy = dy * len;
        const xTopL = topCx - px * rB;
        const yTopL = topCy - py * rB;
        const xTopR = topCx + px * rB;
        const yTopR = topCy + py * rB;
        const safeRb = Math.min(rB, rM);
        const divSteps = Math.max(4, Math.min(8, quarter * 2));
        const projPts = Array.from({ length: divSteps + 1 }).map((_, idx) => {
          const theta = (idx / divSteps) * Math.PI;
          const u = -safeRb * Math.cos(theta);
          const z = safeRb * Math.sin(theta);
          const yInt = -Math.sqrt(Math.max(0, rM * rM - z * z));
          const t = (yInt - py * u) / Math.min(-0.15, dy);
          const ix = dx * t + px * u;
          const iy = yInt;
          const profX = topCx + px * u + dx * z;
          const profY = topCy + py * u + dy * z;
          const baseX = topCx + px * u;
          const baseY = topCy + py * u;
          return { idx: idx + 1, ix, iy, profX, profY, baseX, baseY };
        });
        // Smooth 48-step saddle curve
        const smoothPts = Array.from({ length: 49 }).map((_, s) => {
          const theta = (s / 48) * Math.PI;
          const u = -safeRb * Math.cos(theta);
          const z = safeRb * Math.sin(theta);
          const yInt = -Math.sqrt(Math.max(0, rM * rM - z * z));
          const t = (yInt - py * u) / Math.min(-0.15, dy);
          return { x: dx * t + px * u, y: yInt };
        });
        const saddleD = smoothPts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ');

        return (
          <g transform={`translate(-18, ${headerCenterY})`}>
            <rect x={-headerRightX} y={-rM} width={headerRightX * 2.3} height={rM * 2} fill="rgba(148,163,184,0.08)" stroke={COLORS.HEADER} strokeWidth="2" />
            <line x1={-headerRightX - 10} y1={0} x2={headerRightX * 1.3 + 10} y2={0} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="8 4" />
            <line x1={xTopL} y1={yTopL} x2={projPts[0].ix} y2={projPts[0].iy} stroke={COLORS.HEADER} strokeWidth="2" />
            <line x1={xTopR} y1={yTopR} x2={projPts[projPts.length - 1].ix} y2={projPts[projPts.length - 1].iy} stroke={COLORS.HEADER} strokeWidth="2" />
            <line x1={xTopL} y1={yTopL} x2={xTopR} y2={yTopR} stroke={COLORS.HEADER} strokeWidth="1.5" />
            <path d={`M ${xTopL} ${yTopL} A ${rB} ${rB} 0 0 1 ${xTopR} ${yTopR}`} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="2" />
            {projPts.map(pt => (
              <g key={`lat-proj-${pt.idx}`}>
                <line x1={pt.baseX} y1={pt.baseY} x2={pt.profX} y2={pt.profY} stroke={COLORS.BRANCH_ARC} strokeWidth="0.9" strokeDasharray="2 2" />
                <line x1={pt.baseX} y1={pt.baseY} x2={pt.ix} y2={pt.iy} stroke={COLORS.PROJECTION} strokeWidth="0.9" strokeDasharray="3 2" />
                <circle cx={pt.ix} cy={pt.iy} r="2" fill={COLORS.BRANCH_ARC} />
                <text x={pt.profX + dx * 8} y={pt.profY + dy * 8} fontSize="7.5" fill={COLORS.TEXT_ORANGE} fontWeight="bold" textAnchor="middle" alignmentBaseline="middle">
                  {pt.idx}
                </text>
              </g>
            ))}
            <path d={saddleD} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="2.8" />
            <line x1={0} y1={0} x2={topCx + dx * 18} y2={topCy + dy * 18} stroke={COLORS.PROJECTION} strokeWidth="1" strokeDasharray="6 3" />
            <DraftLabel id="unifiedTee-lbl-3" x={topCx * 0.45 + 26} y={topCy * 0.45 + 6} text={`${angleDeg}° LATERAL`} fontSize={9} color={COLORS.TEXT_ORANGE} />
            <DraftLabel id="unifiedTee-lbl-4" x={0} y={rM + 26} text={`${angleDeg}° Lateral Elevation & Profile`} fontSize={9} color={COLORS.DIM} textAnchor="middle" />
          </g>
        );
      }

      // 90° Tee: Side-by-side FIG. 96 (Side Elevation) -> FIG. 97 (Front Elevation) projection
      const rM = 40;
      const rB = Math.max(14, (safeBranchR / mainR) * rM);
      const cyMain = 46;
      const branchTopY = cyMain - rM - 42;
      const cyProfile = branchTopY - rB - 8;
      const cxSide = -74;
      const cxFront = 52;
      const frontHalfW = Math.max(rB + 26, 62);
      const miterSideEndY = cyMain - Math.sqrt(Math.max(0, rM * rM - rB * rB));

      // Smooth 64-step Developed Miter Line in FIG. 97 Front Elevation
      // Station 1 (theta=0) at left (-rB, crown); Station 5 (theta=PI/2) at center (0, deepest A); Station 9 (theta=PI) at right (+rB, crown)
      const devMiterD = Array.from({ length: 65 }).map((_, s) => {
        const theta = (s / 64) * Math.PI;
        const x = cxFront - rB * Math.cos(theta);
        const z = rB * Math.sin(theta);
        const y = cyMain - Math.sqrt(Math.max(0, rM * rM - z * z));
        return `${s === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      }).join(' ');

      const labelStep = ordCount > 16 ? 2 : 1;

      return (
        <g transform="translate(0, 6)">
          {/* --- LEFT: FIG. 96 SIDE ELEVATION --- */}
          <circle cx={cxSide} cy={cyMain} r={rM} fill="rgba(148,163,184,0.06)" stroke={COLORS.HEADER} strokeWidth="1.8" />
          <line x1={cxSide - rM - 8} y1={cyMain} x2={cxFront + frontHalfW + 8} y2={cyMain} stroke={COLORS.AXIS} strokeWidth="0.7" strokeDasharray="8 4" />
          <line x1={cxSide} y1={cyProfile - rB - 6} x2={cxSide} y2={cyMain + rM + 6} stroke={COLORS.AXIS} strokeWidth="0.7" strokeDasharray="6 4" />
          {/* Side branch walls */}
          <line x1={cxSide - rB} y1={branchTopY} x2={cxSide - rB} y2={miterSideEndY} stroke={COLORS.HEADER} strokeWidth="1.8" />
          <line x1={cxSide + rB} y1={branchTopY} x2={cxSide + rB} y2={miterSideEndY} stroke={COLORS.HEADER} strokeWidth="1.8" />
          <line x1={cxSide - rB} y1={branchTopY} x2={cxSide + rB} y2={branchTopY} stroke={COLORS.HEADER} strokeWidth="1.8" />
          {/* Side Profile circle */}
          <circle cx={cxSide} cy={cyProfile} r={rB} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="1.4" />

          {/* Apparent Miter Arc in FIG. 96 */}
          <path
            d={`M ${cxSide - rB} ${miterSideEndY} A ${rM} ${rM} 0 0 1 ${cxSide + rB} ${miterSideEndY}`}
            fill="none"
            stroke={COLORS.TEXT_ORANGE}
            strokeWidth="2.4"
          />

          {/* --- RIGHT: FIG. 97 FRONT ELEVATION --- */}
          <rect
            x={cxFront - frontHalfW}
            y={cyMain - rM}
            width={frontHalfW * 2}
            height={rM * 2}
            fill="rgba(148,163,184,0.06)"
            stroke={COLORS.HEADER}
            strokeWidth="1.8"
          />
          <line x1={cxFront} y1={cyProfile - rB - 8} x2={cxFront} y2={cyMain + rM + 8} stroke={COLORS.AXIS} strokeWidth="0.7" strokeDasharray="6 4" />
          {/* Front branch walls */}
          <line x1={cxFront - rB} y1={branchTopY} x2={cxFront - rB} y2={cyMain - rM} stroke={COLORS.HEADER} strokeWidth="1.8" />
          <line x1={cxFront + rB} y1={branchTopY} x2={cxFront + rB} y2={cyMain - rM} stroke={COLORS.HEADER} strokeWidth="1.8" />
          <line x1={cxFront - rB} y1={branchTopY} x2={cxFront + rB} y2={branchTopY} stroke={COLORS.HEADER} strokeWidth="1.8" />
          {/* Front Profile circle (rotated 90° relative to Side: 1 left, 5 bottom, 9 right, 13 top) */}
          <circle cx={cxFront} cy={cyProfile} r={rB} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="1.4" />
          <line x1={cxFront - rB - 8} y1={cyProfile} x2={cxFront + rB + 8} y2={cyProfile} stroke={COLORS.AXIS} strokeWidth="0.6" strokeDasharray="4 3" />

          {/* Horizontal projection lines from FIG. 96 Apparent Miter (E..A) -> FIG. 97 Developed Miter */}
          {Array.from({ length: quarter + 1 }).map((_, k) => {
            const phi = (k / quarter) * (Math.PI / 2);
            const zSide = rB * Math.sin(phi);
            const yLevel = cyMain - Math.sqrt(Math.max(0, rM * rM - zSide * zSide));
            const xFrontOffset = rB * Math.cos(phi);
            return (
              <g key={`elev-hproj-${k}`}>
                {/* Side profile drop onto apparent miter */}
                <line x1={cxSide + zSide} y1={cyProfile} x2={cxSide + zSide} y2={yLevel} stroke={COLORS.PROJECTION} strokeWidth="0.65" strokeDasharray="2 2" opacity={0.65} />
                {k > 0 && (
                  <line x1={cxSide - zSide} y1={cyProfile} x2={cxSide - zSide} y2={yLevel} stroke={COLORS.PROJECTION} strokeWidth="0.65" strokeDasharray="2 2" opacity={0.65} />
                )}
                {/* Horizontal transfer line across from FIG. 96 to FIG. 97 */}
                <line
                  x1={cxSide + zSide}
                  y1={yLevel}
                  x2={cxFront + xFrontOffset}
                  y2={yLevel}
                  stroke={COLORS.INTERSECT}
                  strokeWidth="0.8"
                  strokeDasharray="4 2"
                  opacity={0.75}
                />
                <circle cx={cxSide + zSide} cy={yLevel} r="1.7" fill={COLORS.TEXT_ORANGE} />
              </g>
            );
          })}

          {/* Vertical projection lines from FIG. 97 Profile (1..N) down to Developed Miter Line */}
          {Array.from({ length: ordCount }).map((_, i) => {
            // FIG. 97: i=0 (1) at left (-rB, 0), i=quarter (5) at bottom (0, +rB), i=2q (9) at right (+rB, 0), i=3q (13) at top (0, -rB)
            const phi = (i / ordCount) * Math.PI * 2;
            const px = cxFront - rB * Math.cos(phi);
            const py = cyProfile + rB * Math.sin(phi);
            const zDepth = Math.abs(rB * Math.sin(phi));
            const yMiter = cyMain - Math.sqrt(Math.max(0, rM * rM - zDepth * zDepth));
            const showLbl = i % labelStep === 0 && (ordCount <= 16 || i % 2 === 0);
            const lblX = cxFront - rB * Math.cos(phi) * 1.28;
            const lblY = cyProfile + rB * Math.sin(phi) * 1.28;

            return (
              <g key={`fig97-pt-${i}`}>
                {i <= ordCount / 2 && (
                  <>
                    <line x1={px} y1={cyProfile - Math.abs(rB * Math.sin(phi))} x2={px} y2={yMiter} stroke={COLORS.PROJECTION} strokeWidth="0.7" strokeDasharray="3 2" opacity={0.75} />
                    <circle cx={px} cy={yMiter} r="2" fill={COLORS.HEADER} stroke={COLORS.TEXT_ORANGE} strokeWidth="1.2" />
                  </>
                )}
                <circle cx={px} cy={py} r="1.3" fill={COLORS.TEXT_ORANGE} />
                {showLbl && (
                  <text x={lblX} y={lblY + 2} textAnchor="middle" fontSize="5.8" fill={COLORS.TEXT_ORANGE} fontWeight="bold">
                    {i + 1}
                  </text>
                )}
              </g>
            );
          })}

          {/* Smooth Developed Miter Line in FIG. 97 */}
          <path d={devMiterD} fill="none" stroke={COLORS.TEXT_ORANGE} strokeWidth="2.8" />

          <DraftLabel id="unifiedTee-lbl-fig96" x={cxSide} y={cyMain + rM + 15} text="FIG. 96 • SIDE" fontSize={7.2} color={COLORS.HEADER} textAnchor="middle" />
          <DraftLabel id="unifiedTee-lbl-fig97" x={cxFront} y={cyMain + rM + 15} text="FIG. 97 • FRONT ELEVATION" fontSize={7.2} color={COLORS.HEADER} textAnchor="middle" />
          <DraftLabel id="unifiedTee-lbl-6" x={0} y={cyMain + rM + 27} text="Apparent Miter (Left) → Developed Miter Line (Right)" fontSize={6.8} color={COLORS.TEXT_CYAN} textAnchor="middle" />
        </g>
      );
    }

    // =========================================================================
    // FIG. 98 (WHOLE PATTERN OF TEE) + FIG. 99 (OPENING IN PIPE)
    // =========================================================================
    if (view === DraftView.PATTERN) {
      const circWidth = 256;
      const maxH = Math.max(...ordinates.map(o => o.value), 0.001);
      const fullStretchout = parseFloat(results.find(r => r.label === 'Total Stretchout')?.value || "10");
      const lapVal = Math.max(0, params.lap ?? 1.5);

      const effectiveCirc = Math.max(0.1, fullStretchout - lapVal);
      const pxPerInch = circWidth / Math.max(0.1, fullStretchout);
      const circPx = effectiveCirc * pxPerInch;
      const lapPx = lapVal * pxPerInch;

      const leftX = -circWidth / 2;
      const seamX = leftX + circPx;
      const rightX = circWidth / 2;

      // FIG. 98 Vertical geometry: straight top edge -> Line of Stretchout -> downward saddle miter cut
      const topEdgeY = -108;
      const stretchY = -80;
      const miterTopY = -64;
      const rawDropPx = maxH * pxPerInch * 1.45;
      const saddleHeightPx = Math.min(54, Math.max(24, rawDropPx));
      const plotScale = saddleHeightPx / maxH;
      const miterBottomY = miterTopY + saddleHeightPx;

      // Compute minOrd to align smooth curve with ordinates
      const sampleCount = 96;
      const rawSamples = Array.from({ length: sampleCount + 1 }).map((_, s) => {
        const frac = s / sampleCount;
        const phi = frac * Math.PI * 2;
        return { frac, val: computeTeeDrop(phi, mainR, safeBranchR, angleDeg) };
      });
      const sampleMin = Math.min(...rawSamples.map(p => p.val));
      const smoothCurvePts = rawSamples.map(p => ({
        x: leftX + p.frac * circPx,
        y: miterTopY + Math.max(0, p.val - sampleMin) * plotScale
      }));

      const endY = smoothCurvePts[smoothCurvePts.length - 1].y;
      const startY = smoothCurvePts[0].y;

      // Smooth orange bottom saddle cut path (extends DOWNWARD at 5 & 13, HIGHEST at 1, 9, 1 — exact FIG. 98!)
      const saddleCurveD = smoothCurvePts
        .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
        .join(' ') + (lapPx > 0.5 ? ` L ${rightX.toFixed(1)} ${endY.toFixed(1)}` : '');

      // Closed polygon of the actual flat metal piece (straight top edge down to curved bottom saddle cut)
      const sheetBodyD = [
        `M ${leftX.toFixed(1)} ${topEdgeY.toFixed(1)}`,
        `L ${rightX.toFixed(1)} ${topEdgeY.toFixed(1)}`,
        `L ${rightX.toFixed(1)} ${endY.toFixed(1)}`,
        ...smoothCurvePts.slice().reverse().map(pt => `L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`),
        'Z'
      ].join(' ');

      // Unique horizontal projection levels from station drops (E -> A)
      const levelYs: number[] = [];
      for (let k = 0; k <= quarter; k++) {
        const ordVal = ordinates[k]?.value ?? 0;
        const ly = miterTopY + ordVal * plotScale;
        if (!levelYs.some(prev => Math.abs(prev - ly) < 1.2)) levelYs.push(ly);
      }

      const labelStep = ordCount > 16 ? 2 : 1;

      return (
        <g transform="translate(0, 0)">
          {/* Filled sheet metal body (FIG. 98 Whole Pattern of Tee) */}
          <path d={sheetBodyD} fill={COLORS.SHEET} stroke="none" />

          {/* Lap / Lock strip */}
          {lapPx > 0.5 && (
            <>
              <rect
                x={seamX}
                y={topEdgeY}
                width={lapPx}
                height={Math.max(1, endY - topEdgeY)}
                fill="url(#gridPattern)"
                opacity="0.3"
              />
              <line x1={seamX} y1={topEdgeY} x2={seamX} y2={endY} stroke={COLORS.HEADER} strokeWidth="1" strokeDasharray="4 2" />
              <DraftLabel id="unifiedTee-lbl-lap" x={seamX + lapPx / 2} y={topEdgeY + 13} text="LOCK" fontSize={6.5} color={COLORS.TEXT_ORANGE} textAnchor="middle" />
            </>
          )}

          {/* Horizontal dashed miter-level projection lines (from FIG. 96/97) */}
          {levelYs.map((ly, idx) => (
            <line
              key={`fig98-lvl-${idx}`}
              x1={leftX - 8}
              y1={ly}
              x2={rightX + 4}
              y2={ly}
              stroke={COLORS.AXIS}
              strokeWidth="0.65"
              strokeDasharray="4 3"
              opacity={0.7}
            />
          ))}

          {/* Straight top edge & vertical side edges of pattern */}
          <line x1={leftX} y1={topEdgeY} x2={rightX} y2={topEdgeY} stroke={COLORS.HEADER} strokeWidth="1.8" />
          <line x1={leftX} y1={topEdgeY} x2={leftX} y2={startY} stroke={COLORS.HEADER} strokeWidth="1.8" />
          <line x1={rightX} y1={topEdgeY} x2={rightX} y2={endY} stroke={COLORS.HEADER} strokeWidth="1.8" />

          {/* Line of Stretchout horizontal datum (FIG. 98) */}
          <line x1={leftX - 6} y1={stretchY} x2={rightX + 6} y2={stretchY} stroke={COLORS.TEXT_CYAN} strokeWidth="0.9" strokeDasharray="6 3" />

          {/* Vertical element lines & sequential station numbers 1..N..1 along Line of Stretchout */}
          {ordinates.map((o, i) => {
            const x = leftX + (i / (ordinates.length - 1)) * circPx;
            const y = miterTopY + o.value * plotScale;
            const showLbl = i === 0 || i === ordinates.length - 1 || i % labelStep === 0;

            return (
              <g key={`fig98-ord-${i}`}>
                <line x1={x} y1={topEdgeY} x2={x} y2={y} stroke={COLORS.PROJECTION} strokeWidth="0.65" opacity={0.55} />
                <circle cx={x} cy={y} r="1.9" fill={COLORS.HEADER} stroke={COLORS.TEXT_ORANGE} strokeWidth="1.1" />
                {showLbl && (
                  <text x={x} y={stretchY - 3.5} textAnchor="middle" fontSize={ordCount > 16 ? "6" : "6.8"} fill={COLORS.TEXT_CYAN} fontWeight="bold">
                    {o.label}
                  </text>
                )}
              </g>
            );
          })}

          {/* Smooth downward saddle miter cut curve (FIG. 98 bottom edge) */}
          <path d={saddleCurveD} fill="none" stroke={COLORS.TEXT_ORANGE} strokeWidth="2.8" filter="url(#glow)" />

          <DraftLabel id="unifiedTee-lbl-fig98-title" x={leftX + circPx / 2} y={topEdgeY - 7} text={`FIG. 98 • WHOLE PATTERN OF TEE (${ordCount} DIVS)`} fontSize={7.2} color={COLORS.HEADER} textAnchor="middle" />
          <DimensionLine id="unifiedTee-dim-stretch" x1={leftX} y1={miterBottomY + 13} x2={seamX} y2={miterBottomY + 13} label={`π·D: ${effectiveCirc.toFixed(2)}"`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="unifiedTee-lbl-7" x={0} y={miterBottomY + 25} text={`LINE OF STRETCHOUT • TOTAL ${fullStretchout.toFixed(2)}" (W/ LAP)`} fontSize={6.8} color={COLORS.DIM} textAnchor="middle" />

          {/* ================================================================= */}
          {/* FIG. 99 — OPENING IN PIPE (with vertical Line of Stretchout A-H-A) */}
          {/* ================================================================= */}
          {(() => {
            const angRad = (angleDeg * Math.PI) / 180;
            const sinA = Math.sin(angRad);
            const cotA = Math.cos(angRad) / sinA;
            const steps = 64;
            const rawPts = Array.from({ length: steps + 1 }).map((_, k) => {
              const phi = (k / steps) * Math.PI * 2;
              const z = safeBranchR * Math.sin(phi);
              const u = safeBranchR * Math.cos(phi);
              const arcY = mainR * Math.asin(Math.max(-1, Math.min(1, z / mainR)));
              const ySurf = Math.sqrt(Math.max(0, mainR * mainR - z * z));
              const axialX = (u / sinA) + ((mainR - ySurf) * cotA);
              return { x: axialX, y: arcY };
            });
            const minX = Math.min(...rawPts.map(p => p.x));
            const maxX = Math.max(...rawPts.map(p => p.x));
            const minY = Math.min(...rawPts.map(p => p.y));
            const maxY = Math.max(...rawPts.map(p => p.y));
            const openLen = Math.max(0.1, maxX - minX);
            const openArcW = Math.max(0.1, maxY - minY);
            const cxRaw = (minX + maxX) / 2;

            const availH = 74;
            const scOpen = Math.min(130 / openLen, availH / openArcW);
            const halfW = (openLen / 2) * scOpen;
            const halfH = (openArcW / 2) * scOpen;
            const cyOpen = miterBottomY + 38 + halfH;
            const stretchAxisX = -halfW - 18;

            const dOpen = rawPts
              .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${((p.x - cxRaw) * scOpen).toFixed(1)} ${(cyOpen + p.y * scOpen).toFixed(1)}`)
              .join(' ') + ' Z';

            // Station grid matching FIG. 99 (vertical Line of Stretchout A..E..A + vertical projections)
            const gridDivs = quarter;
            const horizRows = Array.from({ length: gridDivs * 2 + 1 }).map((_, idx) => {
              const k = idx - gridDivs; // -quarter .. +quarter
              const phi = (k / gridDivs) * (Math.PI / 2);
              const z = safeBranchR * Math.sin(phi);
              const arcY = mainR * Math.asin(Math.max(-1, Math.min(1, z / mainR)));
              const yPx = cyOpen + arcY * scOpen;
              const letter = k === 0
                ? miterLetters.left[0]
                : k < 0
                  ? miterLetters.right[Math.abs(k)]
                  : miterLetters.left[k];
              return { yPx, letter, idx };
            });

            const vertCols = Array.from({ length: gridDivs * 2 + 1 }).map((_, idx) => {
              const theta = (idx / (gridDivs * 2)) * Math.PI;
              const u = -safeBranchR * Math.cos(theta);
              const z = safeBranchR * Math.sin(theta);
              const ySurf = Math.sqrt(Math.max(0, mainR * mainR - z * z));
              const axialX = (u / sinA) + ((mainR - ySurf) * cotA);
              const arcY = mainR * Math.asin(Math.max(-1, Math.min(1, z / mainR)));
              return {
                xPx: (axialX - cxRaw) * scOpen,
                yTop: cyOpen - arcY * scOpen,
                yBot: cyOpen + arcY * scOpen,
                idx
              };
            });

            return (
              <g>
                {/* Vertical Line of Stretchout (FIG. 99 left edge) */}
                <line x1={stretchAxisX} y1={cyOpen - halfH - 4} x2={stretchAxisX} y2={cyOpen + halfH + 4} stroke={COLORS.TEXT_CYAN} strokeWidth="0.9" />
                <text
                  x={stretchAxisX - 9}
                  y={cyOpen}
                  textAnchor="middle"
                  fontSize="5.5"
                  fill={COLORS.DIM}
                  transform={`rotate(-90 ${stretchAxisX - 9} ${cyOpen})`}
                >
                  LINE OF STRETCHOUT
                </text>

                {/* Horizontal projection lines (A-B-C-D-E-F-G-H-A) */}
                {horizRows.map(r => (
                  <g key={`fig99-h-${r.idx}`}>
                    <line x1={stretchAxisX} y1={r.yPx} x2={halfW + 10} y2={r.yPx} stroke={COLORS.PROJECTION} strokeWidth="0.5" strokeDasharray="3 2" opacity={0.45} />
                    <text x={stretchAxisX + 4} y={r.yPx - 1.5} fontSize="5.5" fill={COLORS.TEXT_CYAN} fontWeight="bold">
                      {r.letter}
                    </text>
                  </g>
                ))}

                {/* Vertical projection lines from Front Elevation */}
                {vertCols.map(c => (
                  <line key={`fig99-v-${c.idx}`} x1={c.xPx} y1={cyOpen - halfH - 5} x2={c.xPx} y2={cyOpen + halfH + 5} stroke={COLORS.PROJECTION} strokeWidth="0.5" strokeDasharray="3 2" opacity={0.45} />
                ))}

                {/* Centerlines */}
                <line x1={-halfW - 10} y1={cyOpen} x2={halfW + 12} y2={cyOpen} stroke={COLORS.AXIS} strokeWidth="0.8" strokeDasharray="5 3" />
                <line x1={0} y1={cyOpen - halfH - 7} x2={0} y2={cyOpen + halfH + 7} stroke={COLORS.AXIS} strokeWidth="0.8" strokeDasharray="5 3" />

                {/* Smooth Opening Contour */}
                <path d={dOpen} fill="rgba(56,189,248,0.12)" stroke={COLORS.TEXT_CYAN} strokeWidth="2.2" />

                {/* Intersection dots */}
                {vertCols.map(c => (
                  <React.Fragment key={`fig99-dot-${c.idx}`}>
                    <circle cx={c.xPx} cy={c.yTop} r="1.5" fill={COLORS.TEXT_ORANGE} />
                    <circle cx={c.xPx} cy={c.yBot} r="1.5" fill={COLORS.TEXT_ORANGE} />
                  </React.Fragment>
                ))}

                <DraftLabel
                  id="unifiedTee-lbl-opening"
                  x={0}
                  y={cyOpen + halfH + 14}
                  text={`FIG. 99 • OPENING IN PIPE • L ${openLen.toFixed(2)}" × ARC W ${openArcW.toFixed(2)}"`}
                  fontSize={6.8}
                  color={COLORS.TEXT_CYAN}
                  textAnchor="middle"
                />
              </g>
            );
          })()}
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const angRad = (angleDeg * Math.PI) / 180;
      const Rm = fHeaderOD / 2;
      const Rb = Math.min(fBranchOD / 2, Rm);
      const halfL = Math.max(Rm * 2.6, fBranchOD * 1.6);
      const branchLen = Math.max(Rm * 2.2, 8);
      const hLeft = circleYZ(-halfL, 0, 0, Rm, 24);
      const hMid = circleYZ(0, 0, 0, Rm, 24);
      const hRight = circleYZ(halfL, 0, 0, Rm, 24);

      const dx = Math.cos(angRad);
      const dy = Math.sin(angRad);
      const px = -dy;
      const py = dx;

      const bTop: Vec3[] = [];
      const bSaddle: Vec3[] = [];
      const segs = 24;
      for (let i = 0; i < segs; i++) {
        const phi = (i / segs) * Math.PI * 2;
        const u = Rb * Math.cos(phi);
        const z = Rb * Math.sin(phi);
        bTop.push([dx * branchLen + px * u, dy * branchLen + py * u, z]);
        const yInt = Math.sqrt(Math.max(0, Rm * Rm - z * z));
        const t = (yInt - py * u) / Math.max(0.15, dy);
        bSaddle.push([dx * t + px * u, yInt, z]);
      }

      const rawLines: { pts3: Vec3[]; closed?: boolean; stroke: string; strokeWidth?: number; dash?: string; opacity?: number }[] = [
        { pts3: hLeft, closed: true, stroke: COLORS.HEADER, strokeWidth: 1.6 },
        { pts3: hMid, closed: true, stroke: COLORS.HEADER, strokeWidth: 0.8, dash: '3 2', opacity: 0.45 },
        { pts3: hRight, closed: true, stroke: COLORS.HEADER, strokeWidth: 1.6 },
        { pts3: bTop, closed: true, stroke: COLORS.BRANCH_ARC, strokeWidth: 1.8 },
        { pts3: bSaddle, closed: true, stroke: COLORS.TEXT_ORANGE, strokeWidth: 2.2 },
      ];
      for (let i = 0; i < 8; i++) {
        const idx = i * 3;
        rawLines.push({ pts3: [hLeft[idx], hRight[idx]], stroke: COLORS.HEADER, strokeWidth: 0.85, opacity: 0.65 });
        rawLines.push({ pts3: [bTop[idx], bSaddle[idx]], stroke: COLORS.PROJECTION, strokeWidth: 0.9, opacity: 0.75 });
      }
      return (
        <Wireframe3D
          rawLines={rawLines}
          title={`3D ${angleDeg}° ${angleDeg === 90 ? 'Saddle Tee (FIG. 95)' : 'Lateral'} Wireframe`}
          subtitle={`Header OD ${fHeaderOD.toFixed(2)}" • Branch OD ${fBranchOD.toFixed(2)}" • Insul ${insul.toFixed(1)}"`}
        />
      );
    }

    return null;
  }
};
