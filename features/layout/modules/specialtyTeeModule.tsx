import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { DraftView } from '../../../types';
import { DimensionLine, DraftLabel, Wireframe3D } from '../DraftingPrimitives';
import { PIPE_SIZES } from '../../../constants';
import { Vec3, circleXZ, circleYZ } from '../../../utils/wireframe3d';
import NumericInput from '../../../components/NumericInput';
import { formatLapOption, getInsulationThicknessOptions, getLapOptions } from '../../../utils/units';
import { ArrowLeftRight, ChevronDown, Compass, GitBranch, Layers, Scissors } from 'lucide-react';

const COLORS = {
  HEADER: '#cbd5e1',
  BRANCH_ARC: '#f97316',
  INTERSECT: '#f43f5e',
  PROJECTION: '#38bdf8',
  TEXT_ORANGE: '#f97316',
  TEXT_CYAN: '#38bdf8',
  DIM: '#94a3b8',
  BEND: '#10b981',
  AXIS: 'rgba(255, 255, 255, 0.25)',
};

const getPipeOD = (nominal?: string, fallback = 6.625) => {
  const s = PIPE_SIZES.find((p) => p.nominal === nominal);
  return s?.ips || fallback;
};

/* ============================================================================
 * 1. OFFSET / ECCENTRIC BRANCH TEE (Non-Intersecting Centerlines)
 * ============================================================================ */
const OFFSET_TEE_PROCEDURE = {
  method: 'Parallel Line' as const,
  authority: 'Neubecker (1922) / Atkins / Daugherty (1922)',
  standardReference: 'Offset / Eccentric Branch Saddle Tee',
  steps: [
    {
      phase: 'Descriptive' as const,
      title: 'Establish Header, Branch & Eccentricity',
      description: 'Add 2 × insulation thickness to both header and branch pipe ODs. Set horizontal centerline offset e from the header axis.',
      technicalNote: 'Feasible while |e| + R_branch ≤ R_header (branch stays inside the header cylinder footprint).',
    },
    {
      phase: 'Projection' as const,
      title: 'Divide Branch Profile & Project Saddle Curve',
      description: 'Divide the branch circumference into equal stations (12 field default). At each angle φ, lateral distance from header axis is x = e + R_b·sin(φ).',
      technicalNote: 'Saddle drop: y(φ) = R_h − √(R_h² − (e + R_b·sin φ)²). Note the pattern is asymmetric left-to-right.',
    },
    {
      phase: 'Development' as const,
      title: 'Transfer to Line of Stretchout (π·D_b)',
      description: 'Step off π·D_b into equal divisions, add lap allowance, and drop each asymmetric ordinate downward from the top straight edge.',
    },
  ],
};

export const OffsetTeeModule: LayoutModule = {
  type: 'offset-tee',
  label: 'Offset / Eccentric Tee',
  procedure: OFFSET_TEE_PROCEDURE,

  calculate: (params) => {
    const insul = Math.max(0, params.insulationThickness ?? 1.5);
    const hdrOD = (params.mainDiameter || getPipeOD(params.mainNominal, 10.75)) + 2 * insul;
    const brOD = (params.branchDiameter || getPipeOD(params.branchNominal, 4.5)) + 2 * insul;
    const rH = hdrOD / 2;
    const rB = brOD / 2;
    const ecc = params.offset ?? 1.5;
    const lap = Math.max(0, params.lap ?? 2.0);
    const ordCount = params.ordinateCount || 12;
    const circ = Math.PI * brOD;
    const divStep = circ / ordCount;

    const ordinates = [];
    for (let i = 0; i <= ordCount; i++) {
      const phi = (i / ordCount) * Math.PI * 2;
      const lat = ecc + rB * Math.sin(phi);
      const inside = rH * rH - lat * lat;
      const drop = inside > 0 ? rH - Math.sqrt(inside) : rH;
      ordinates.push({
        index: i,
        label: i === ordCount ? '1' : `${i + 1}`,
        value: drop,
        chordValue: divStep,
      });
    }

    const maxDrop = Math.max(...ordinates.map((o) => o.value));
    const minDrop = Math.min(...ordinates.map((o) => o.value));
    const isFeasible = Math.abs(ecc) + rB <= rH + 0.001;

    return {
      results: [
        { label: 'Insulated Header OD', value: hdrOD.toFixed(3), unit: 'in' },
        { label: 'Insulated Branch OD', value: brOD.toFixed(3), unit: 'in' },
        { label: 'Centerline Offset (e)', value: ecc.toFixed(3), unit: 'in' },
        { label: 'Max Saddle Drop', value: maxDrop.toFixed(3), unit: 'in' },
        { label: 'Min Saddle Drop', value: minDrop.toFixed(3), unit: 'in' },
        { label: 'Division Step', value: divStep.toFixed(3), unit: 'in' },
        { label: 'Stretchout (+Lap)', value: (circ + lap).toFixed(3), unit: 'in' },
      ],
      ordinates,
      validation: {
        isFeasible,
        metrics: isFeasible
          ? []
          : [{ id: 'ecc', label: 'Header Clearance', status: 'fail', message: 'Offset + Branch R exceeds Header R — reduce offset or branch size.' }],
      },
    };
  },

  Inputs: ({ params, setParams, settings }) => {
    const hdrNom = params.mainNominal || '10';
    const brNom = params.branchNominal || '4';
    return (
      <div className="space-y-4 pb-10 animate-in fade-in">
        <div className="bg-slate-900 p-6 rounded-[36px] border border-white/5 shadow-2xl space-y-4">
          <div className="flex items-center gap-2 px-1">
            <ArrowLeftRight className="w-4 h-4 text-orange-400" />
            <span className="text-[11px] font-black text-white uppercase tracking-widest">Offset Branch Spec</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Header NPS</label>
              <div className="relative">
                <select
                  value={hdrNom}
                  onChange={(e) => {
                    const s = PIPE_SIZES.find((p) => p.nominal === e.target.value);
                    if (s) setParams({ ...params, mainNominal: s.nominal, mainDiameter: s.ips });
                  }}
                  className="w-full h-11 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 appearance-none outline-none"
                >
                  {PIPE_SIZES.filter((p) => p.ips > 0).map((p) => <option key={p.nominal} value={p.nominal}>{p.nominal}" NPS</option>)}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Branch NPS</label>
              <div className="relative">
                <select
                  value={brNom}
                  onChange={(e) => {
                    const s = PIPE_SIZES.find((p) => p.nominal === e.target.value);
                    if (s) setParams({ ...params, branchNominal: s.nominal, branchDiameter: s.ips });
                  }}
                  className="w-full h-11 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 appearance-none outline-none"
                >
                  {PIPE_SIZES.filter((p) => p.ips > 0).map((p) => <option key={p.nominal} value={p.nominal}>{p.nominal}" NPS</option>)}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Offset e (in)</label>
              <NumericInput value={params.offset ?? 1.5} onChange={(v) => setParams({ ...params, offset: v })} className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
            </div>
            <div className="space-y-1">
              <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Insulation</label>
              <select
                value={params.insulationThickness ?? 1.5}
                onChange={(e) => setParams({ ...params, insulationThickness: parseFloat(e.target.value) })}
                className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none"
              >
                {getInsulationThicknessOptions(params.insulationThickness ?? 1.5).map((v) => (
                  <option key={v} value={v}>{formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Lap</label>
              <select
                value={params.lap ?? settings?.defaultLap ?? 2}
                onChange={(e) => setParams({ ...params, lap: parseFloat(e.target.value) })}
                className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none"
              >
                {getLapOptions(settings, params.lap ?? settings?.defaultLap ?? 2).map((v) => (
                  <option key={v} value={v}>{formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>
    );
  },

  Renderer: ({ view, params, ordinates }) => {
    const insul = Math.max(0, params.insulationThickness ?? 1.5);
    const hdrOD = (params.mainDiameter || getPipeOD(params.mainNominal, 10.75)) + 2 * insul;
    const brOD = (params.branchDiameter || getPipeOD(params.branchNominal, 4.5)) + 2 * insul;
    const rH = hdrOD / 2;
    const rB = brOD / 2;
    const ecc = params.offset ?? 1.5;
    const lap = Math.max(0, params.lap ?? 2.0);
    const scale = 88 / Math.max(rH * 2, rB * 2 + Math.abs(ecc), 10);
    const sRH = rH * scale;
    const sRB = rB * scale;
    const sEcc = ecc * scale;

    if (view === DraftView.ELEVATION || view === DraftView.PROFILE) {
      const topY = -sRH - 46;
      const saddlePts = Array.from({ length: 25 }).map((_, i) => {
        const px = sEcc - sRB + (i / 24) * (2 * sRB);
        const inside = sRH * sRH - px * px;
        const py = inside > 0 ? -Math.sqrt(inside) : 0;
        return `${px.toFixed(1)},${py.toFixed(1)}`;
      });
      return (
        <g transform="translate(0, 24)">
          <circle cx={0} cy={0} r={sRH} fill="rgba(148,163,184,0.12)" stroke={COLORS.HEADER} strokeWidth="2" />
          <line x1={-sRH - 16} y1={0} x2={sRH + 16} y2={0} stroke={COLORS.AXIS} strokeWidth="0.9" strokeDasharray="5 3" />
          <line x1={0} y1={-sRH - 18} x2={0} y2={sRH + 16} stroke={COLORS.AXIS} strokeWidth="0.9" strokeDasharray="5 3" />
          <path d={`M ${sEcc - sRB} ${topY} L ${sEcc + sRB} ${topY} L ${saddlePts[saddlePts.length - 1].replace(',', ' ')} ${saddlePts.slice().reverse().map((pt) => `L ${pt.replace(',', ' ')}`).join(' ')} Z`} fill="rgba(249,115,22,0.14)" stroke={COLORS.BRANCH_ARC} strokeWidth="2" />
          <DimensionLine x1={0} y1={topY - 12} x2={sEcc} y2={topY - 12} label={`e: ${ecc.toFixed(2)}"`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="offtee-lbl-1" x={0} y={sRH + 24} text={`OFFSET TEE END VIEW • HDR Ø ${hdrOD.toFixed(2)}" • BR Ø ${brOD.toFixed(2)}"`} fontSize={7.2} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      const circ = Math.PI * brOD;
      const totalStretch = circ + lap;
      const maxDrop = Math.max(...ordinates.map((o) => o.value), 1);
      const collarH = Math.max(maxDrop * 0.65, 2.5);
      const totalH = collarH + maxDrop;
      const pxPerIn = Math.min(256 / Math.max(totalStretch, 1), 120 / Math.max(totalH, 1));
      const drawW = totalStretch * pxPerIn;
      const circW = circ * pxPerIn;
      const lapPx = lap * pxPerIn;
      const sx = -drawW / 2;
      const topY = -(totalH * pxPerIn) / 2;
      const ordLen = Math.max(ordinates.length - 1, 1);

      const curvePts = Array.from({ length: 65 }).map((_, s) => {
        const frac = s / 64;
        const phi = frac * Math.PI * 2;
        const lat = ecc + rB * Math.sin(phi);
        const inside = rH * rH - lat * lat;
        const drop = inside > 0 ? rH - Math.sqrt(inside) : rH;
        return { x: sx + frac * circW, y: topY + (collarH + drop) * pxPerIn };
      });
      const lastY = curvePts[curvePts.length - 1].y;
      const bodyD = [
        `M ${sx.toFixed(1)} ${topY.toFixed(1)}`,
        `L ${(sx + drawW).toFixed(1)} ${topY.toFixed(1)}`,
        `L ${(sx + drawW).toFixed(1)} ${lastY.toFixed(1)}`,
        ...curvePts.slice().reverse().map((pt) => `L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`),
        'Z',
      ].join(' ');

      return (
        <g transform="translate(0, 6)">
          <path d={bodyD} fill="rgba(56,189,248,0.09)" stroke={COLORS.HEADER} strokeWidth="1.5" />
          {lapPx > 0.5 && (
            <>
              <rect x={sx + circW} y={topY} width={lapPx} height={lastY - topY} fill="rgba(249,115,22,0.14)" />
              <line x1={sx + circW} y1={topY} x2={sx + circW} y2={lastY} stroke={COLORS.BRANCH_ARC} strokeWidth="1.2" strokeDasharray="4 2" />
            </>
          )}
          <path d={curvePts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ')} fill="none" stroke={COLORS.INTERSECT} strokeWidth="2.4" />
          {ordinates.map((o, i) => {
            const x = sx + (i / ordLen) * circW;
            const y = topY + (collarH + o.value) * pxPerIn;
            return (
              <g key={i}>
                <line x1={x} y1={topY} x2={x} y2={y} stroke={COLORS.PROJECTION} strokeWidth="0.6" opacity="0.55" />
                {(i % Math.max(1, Math.round(ordLen / 4)) === 0 || i === ordLen) && (
                  <DraftLabel id={`offtee-st-${i}`} x={x} y={topY - 6} text={o.label} fontSize={6.2} color={COLORS.TEXT_CYAN} textAnchor="middle" />
                )}
              </g>
            );
          })}
          <DimensionLine x1={sx} y1={topY + totalH * pxPerIn + 14} x2={sx + circW} y2={topY + totalH * pxPerIn + 14} label={`π·D: ${circ.toFixed(2)}" (1:1)`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="offtee-lbl-pat" x={0} y={topY + totalH * pxPerIn + 28} text={`ASYMMETRIC OFFSET TEE (${ordLen} DIVS) • e=${ecc.toFixed(2)}" • W/ LAP ${totalStretch.toFixed(2)}"`} fontSize={6.8} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const hLen = Math.max(hdrOD * 1.1, 10);
      const bTop = rH + Math.max(brOD * 0.9, 5);
      const rawLines: { pts3: Vec3[]; closed?: boolean; stroke: string; strokeWidth?: number; dash?: string; opacity?: number }[] = [
        { pts3: circleYZ(-hLen, 0, 0, rH, 28), closed: true, stroke: COLORS.HEADER, strokeWidth: 1.8 },
        { pts3: circleYZ(hLen, 0, 0, rH, 28), closed: true, stroke: COLORS.HEADER, strokeWidth: 1.8 },
        { pts3: circleXZ(0, bTop, ecc, rB, 24), closed: true, stroke: COLORS.BRANCH_ARC, strokeWidth: 1.9 },
      ];
      const saddle: Vec3[] = [];
      for (let i = 0; i <= 24; i++) {
        const phi = (i / 24) * Math.PI * 2;
        const x = rB * Math.cos(phi);
        const z = ecc + rB * Math.sin(phi);
        const y = Math.sqrt(Math.max(0, rH * rH - z * z));
        saddle.push([x, y, z]);
        if (i % 3 === 0) rawLines.push({ pts3: [[x, bTop, z], [x, y, z]], stroke: COLORS.PROJECTION, strokeWidth: 0.9, opacity: 0.7 });
      }
      rawLines.push({ pts3: saddle, closed: true, stroke: COLORS.INTERSECT, strokeWidth: 2 });
      return <Wireframe3D rawLines={rawLines} title="3D Offset Branch Tee" subtitle={`Header Ø ${hdrOD.toFixed(2)}" • Branch Ø ${brOD.toFixed(2)}" • e ${ecc.toFixed(2)}"`} />;
    }
    return null;
  },
};

/* ============================================================================
 * 2. TRUE Y / WYE & BREECHING (Symmetric Split)
 * ============================================================================ */
const TRUE_WYE_PROCEDURE = {
  method: 'Parallel Line' as const,
  authority: 'Kidder (1920) / Neubecker (1922) / NAVEDTRA 14251',
  standardReference: 'True Y / Wye & Breeching Split',
  steps: [
    {
      phase: 'Descriptive' as const,
      title: 'Set Common Pipe OD & Included Angle',
      description: 'Add 2 × insulation thickness to pipe OD and choose the included split angle θ (e.g., 60°, 90°, or 120°). Each leg miters at θ/2.',
    },
    {
      phase: 'Projection' as const,
      title: 'Establish V-Miter Cut Line',
      description: 'Both split legs meet on the vertical centerline at half-angle α = θ / 2. Miter drop at station φ is R·(1 + cos φ) / tan(90° − α) = R·(1 + cos φ)·cot(α/2)...',
      technicalNote: 'Exact miter cutback on each leg relative to its straight end: y(φ) = R·(1 − cos φ)·tan(θ / 4) for 2-way, or R·(1 + |sin φ|)·tan(θ / 2) for crotch.',
    },
    {
      phase: 'Development' as const,
      title: 'Unfold Each Identical Leg & Assemble',
      description: 'Cut identical leg patterns with lap allowance, roll into cylinders, match the crotch seam cleanly, and rivet/band.',
    },
  ],
};

export const TrueWyeModule: LayoutModule = {
  type: 'true-wye',
  label: 'True Y / Wye Breeching',
  procedure: TRUE_WYE_PROCEDURE,

  calculate: (params) => {
    const insul = Math.max(0, params.insulationThickness ?? 1.5);
    const pipeOD = (params.mainDiameter || getPipeOD(params.mainNominal, 6.625)) + 2 * insul;
    const r = pipeOD / 2;
    const incAngle = Math.max(20, Math.min(160, params.angle || 60));
    const miterDeg = incAngle / 2;
    const tanMiter = Math.tan((miterDeg * Math.PI) / 180);
    const lap = Math.max(0, params.lap ?? 2.0);
    const ordCount = params.ordinateCount || 12;
    const circ = Math.PI * pipeOD;
    const divStep = circ / ordCount;

    const ordinates = [];
    for (let i = 0; i <= ordCount; i++) {
      const phi = (i / ordCount) * Math.PI * 2;
      const cut = r * (1 - Math.cos(phi)) * tanMiter;
      ordinates.push({
        index: i,
        label: i === ordCount ? '1' : `${i + 1}`,
        value: cut,
        chordValue: divStep,
      });
    }

    const maxCut = 2 * r * tanMiter;
    return {
      results: [
        { label: 'Insulated OD', value: pipeOD.toFixed(3), unit: 'in' },
        { label: 'Included Split Angle', value: incAngle.toFixed(1), unit: 'deg' },
        { label: 'Half Miter Angle', value: miterDeg.toFixed(2), unit: 'deg' },
        { label: 'Max Crotch Cutback', value: maxCut.toFixed(3), unit: 'in' },
        { label: 'Division Step', value: divStep.toFixed(3), unit: 'in' },
        { label: 'Leg Stretchout (+Lap)', value: (circ + lap).toFixed(3), unit: 'in' },
      ],
      ordinates,
      validation: { isFeasible: true, metrics: [] },
    };
  },

  Inputs: ({ params, setParams, settings }) => (
    <div className="space-y-4 pb-10 animate-in fade-in">
      <div className="bg-slate-900 p-6 rounded-[36px] border border-white/5 shadow-2xl space-y-4">
        <div className="flex items-center gap-2 px-1">
          <GitBranch className="w-4 h-4 text-cyan-400" />
          <span className="text-[11px] font-black text-white uppercase tracking-widest">True Wye / Breeching Spec</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Pipe NPS</label>
            <select
              value={params.mainNominal || '6'}
              onChange={(e) => {
                const s = PIPE_SIZES.find((p) => p.nominal === e.target.value);
                if (s) setParams({ ...params, mainNominal: s.nominal, mainDiameter: s.ips });
              }}
              className="w-full h-11 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none"
            >
              {PIPE_SIZES.filter((p) => p.ips > 0).map((p) => <option key={p.nominal} value={p.nominal}>{p.nominal}" NPS</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Split Angle</label>
            <select
              value={params.angle || 60}
              onChange={(e) => setParams({ ...params, angle: parseInt(e.target.value, 10) })}
              className="w-full h-11 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none"
            >
              {[45, 60, 90, 120].map((v) => <option key={v} value={v}>{v}° Included</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Insulation</label>
            <select
              value={params.insulationThickness ?? 1.5}
              onChange={(e) => setParams({ ...params, insulationThickness: parseFloat(e.target.value) })}
              className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none"
            >
              {getInsulationThicknessOptions(params.insulationThickness ?? 1.5).map((v) => (
                <option key={v} value={v}>{formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Lap</label>
            <select
              value={params.lap ?? settings?.defaultLap ?? 2}
              onChange={(e) => setParams({ ...params, lap: parseFloat(e.target.value) })}
              className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none"
            >
              {getLapOptions(settings, params.lap ?? settings?.defaultLap ?? 2).map((v) => (
                <option key={v} value={v}>{formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}</option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  ),

  Renderer: ({ view, params, ordinates }) => {
    const insul = Math.max(0, params.insulationThickness ?? 1.5);
    const pipeOD = (params.mainDiameter || getPipeOD(params.mainNominal, 6.625)) + 2 * insul;
    const r = pipeOD / 2;
    const incAngle = Math.max(20, Math.min(160, params.angle || 60));
    const halfRad = ((incAngle / 2) * Math.PI) / 180;
    const lap = Math.max(0, params.lap ?? 2.0);
    const scale = 42 / Math.max(r, 4);
    const sr = r * scale;

    if (view === DraftView.ELEVATION || view === DraftView.PROFILE) {
      const legL = 72;
      const dx = legL * Math.sin(halfRad);
      const dy = legL * Math.cos(halfRad);
      const nx = Math.cos(halfRad) * sr;
      const ny = Math.sin(halfRad) * sr;
      return (
        <g transform="translate(0, 26)">
          {/* Trunk */}
          <rect x={-sr} y={0} width={sr * 2} height={46} fill="rgba(148,163,184,0.14)" stroke={COLORS.HEADER} strokeWidth="2" />
          {/* Left & Right Legs */}
          <path d={`M ${-sr} 0 L 0 0 L ${-dx + nx} ${-dy - ny} L ${-dx - nx} ${-dy + ny} Z`} fill="rgba(56,189,248,0.14)" stroke={COLORS.PROJECTION} strokeWidth="2" />
          <path d={`M ${sr} 0 L 0 0 L ${dx - nx} ${-dy - ny} L ${dx + nx} ${-dy + ny} Z`} fill="rgba(249,115,22,0.14)" stroke={COLORS.BRANCH_ARC} strokeWidth="2" />
          <line x1={0} y1={-40} x2={0} y2={52} stroke={COLORS.AXIS} strokeWidth="0.9" strokeDasharray="5 3" />
          <DraftLabel id="wye-lbl-elev" x={0} y={64} text={`TRUE WYE ${incAngle}° • OD ${pipeOD.toFixed(2)}" • MITER ${(incAngle / 2).toFixed(1)}°`} fontSize={7.2} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      const circ = Math.PI * pipeOD;
      const totalStretch = circ + lap;
      const maxVal = Math.max(...ordinates.map((o) => o.value), 1);
      const collar = Math.max(maxVal * 0.5, 2.5);
      const totalH = collar + maxVal;
      const pxPerIn = Math.min(256 / Math.max(totalStretch, 1), 116 / Math.max(totalH, 1));
      const drawW = totalStretch * pxPerIn;
      const circW = circ * pxPerIn;
      const sx = -drawW / 2;
      const topY = -(totalH * pxPerIn) / 2;
      const tanMiter = Math.tan(halfRad);
      const curvePts = Array.from({ length: 65 }).map((_, s) => {
        const frac = s / 64;
        const phi = frac * Math.PI * 2;
        const cut = r * (1 - Math.cos(phi)) * tanMiter;
        return { x: sx + frac * circW, y: topY + (collar + cut) * pxPerIn };
      });
      const lastY = curvePts[curvePts.length - 1].y;
      const bodyD = [
        `M ${sx.toFixed(1)} ${topY.toFixed(1)}`,
        `L ${(sx + drawW).toFixed(1)} ${topY.toFixed(1)}`,
        `L ${(sx + drawW).toFixed(1)} ${lastY.toFixed(1)}`,
        ...curvePts.slice().reverse().map((pt) => `L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`),
        'Z',
      ].join(' ');
      const lapPx = lap * pxPerIn;
      const ordLen = Math.max(ordinates.length - 1, 1);
      return (
        <g transform="translate(0, 6)">
          <path d={bodyD} fill="rgba(56,189,248,0.09)" stroke={COLORS.HEADER} strokeWidth="1.5" />
          {lapPx > 0.5 && (
            <>
              <rect x={sx + circW} y={topY} width={lapPx} height={Math.max(0, lastY - topY)} fill="rgba(249,115,22,0.14)" />
              <line x1={sx + circW} y1={topY} x2={sx + circW} y2={lastY} stroke={COLORS.BRANCH_ARC} strokeWidth="1.2" strokeDasharray="4 2" />
            </>
          )}
          {ordinates.map((o, i) => {
            const x = sx + (i / ordLen) * circW;
            const y = topY + (collar + o.value) * pxPerIn;
            return (
              <g key={i}>
                <line x1={x} y1={topY} x2={x} y2={y} stroke={COLORS.PROJECTION} strokeWidth="0.6" opacity="0.5" />
                {(i % Math.max(1, Math.round(ordLen / 4)) === 0 || i === ordLen) && (
                  <DraftLabel id={`wye-st-${i}`} x={x} y={topY - 6} text={o.label} fontSize={6.2} color={COLORS.TEXT_CYAN} textAnchor="middle" />
                )}
              </g>
            );
          })}
          <path d={curvePts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ')} fill="none" stroke={COLORS.INTERSECT} strokeWidth="2.4" />
          <DimensionLine x1={sx} y1={topY + totalH * pxPerIn + 14} x2={sx + circW} y2={topY + totalH * pxPerIn + 14} label={`π·D: ${circ.toFixed(2)}" (1:1)`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="wye-lbl-pat" x={0} y={topY + totalH * pxPerIn + 28} text={`WYE LEG PATTERN (CUT 2×) • STRETCHOUT ${totalStretch.toFixed(2)}"`} fontSize={6.8} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const h = Math.max(pipeOD * 1.1, 8);
      const rawLines: { pts3: Vec3[]; closed?: boolean; stroke: string; strokeWidth?: number; dash?: string; opacity?: number }[] = [
        { pts3: circleXZ(0, -h, 0, r, 24), closed: true, stroke: COLORS.HEADER, strokeWidth: 1.7 },
        { pts3: circleXZ(0, 0, 0, r, 24), closed: true, stroke: COLORS.INTERSECT, strokeWidth: 1.7 },
        { pts3: [[0, -h, 0], [0, 0, 0]], stroke: COLORS.AXIS, strokeWidth: 0.8, dash: '4 2' },
        { pts3: [[0, 0, 0], [h * Math.sin(halfRad), h * Math.cos(halfRad), 0]], stroke: COLORS.BRANCH_ARC, strokeWidth: 1.4, dash: '4 2' },
        { pts3: [[0, 0, 0], [-h * Math.sin(halfRad), h * Math.cos(halfRad), 0]], stroke: COLORS.PROJECTION, strokeWidth: 1.4, dash: '4 2' },
      ];
      return <Wireframe3D rawLines={rawLines} title={`3D True Wye (${incAngle}°)`} subtitle={`OD ${pipeOD.toFixed(2)}" • Miter ${(incAngle / 2).toFixed(1)}°`} />;
    }
    return null;
  },
};

/* ============================================================================
 * 3. PIPE-ON-A-CONE (Branch Cylinder Intersecting Tapered Cone)
 * ============================================================================ */
const PIPE_ON_CONE_PROCEDURE = {
  method: 'Parallel Line' as const,
  authority: 'Kidder (1920) / Atkins',
  standardReference: 'Branch Cylinder Intersecting Cone Frustum',
  steps: [
    {
      phase: 'Descriptive' as const,
      title: 'Define Cone Taper & Branch Size',
      description: 'Enter large cone diameter D₁, small diameter D₂, cone height H, and intersecting branch pipe OD.',
    },
    {
      phase: 'Projection' as const,
      title: 'Solve Ray-Cone Intersection Elements',
      description: 'At cone mid-elevation y_c, the local cone radius is r_c(y) = R₁ − (R₁ − R₂)·(y / H). Each branch station (x = r_b·cos φ, z = r_b·sin φ) hits the cone wall where x² + z² = r_c(y)².',
    },
    {
      phase: 'Development' as const,
      title: 'Unfold Branch Saddle Pattern',
      description: 'Plot the resulting tapered saddle drops perpendicular to the π·D_b Line of Stretchout, add lap, and cut.',
    },
  ],
};

export const PipeOnConeModule: LayoutModule = {
  type: 'pipe-on-cone',
  label: 'Pipe-on-a-Cone Junction',
  procedure: PIPE_ON_CONE_PROCEDURE,

  calculate: (params) => {
    const insul = Math.max(0, params.insulationThickness ?? 1.5);
    const d1 = (params.mainDiameter || 14) + 2 * insul;
    const d2 = Math.max(2, (params.branchDiameter || 6) + 2 * insul);
    const coneH = Math.max(4, params.height || 16);
    const brOD = Math.min(d2 * 0.9, Math.max(2, (params.sideWidth || 4.5) + 2 * insul));
    const r1 = d1 / 2;
    const r2 = d2 / 2;
    const rB = brOD / 2;
    const lap = Math.max(0, params.lap ?? 2.0);
    const ordCount = params.ordinateCount || 12;
    const circ = Math.PI * brOD;
    const divStep = circ / ordCount;

    const rMid = (r1 + r2) / 2;
    const slope = (r1 - r2) / coneH;
    const ordinates = [];
    for (let i = 0; i <= ordCount; i++) {
      const phi = (i / ordCount) * Math.PI * 2;
      const z = rB * Math.sin(phi);
      const yLocal = rB * Math.cos(phi);
      const coneRAtY = Math.max(r2 * 0.5, rMid - slope * yLocal);
      const drop = coneRAtY - Math.sqrt(Math.max(0, coneRAtY * coneRAtY - z * z));
      ordinates.push({
        index: i,
        label: i === ordCount ? '1' : `${i + 1}`,
        value: drop,
        chordValue: divStep,
      });
    }

    return {
      results: [
        { label: 'Cone Base OD (D₁)', value: d1.toFixed(3), unit: 'in' },
        { label: 'Cone Top OD (D₂)', value: d2.toFixed(3), unit: 'in' },
        { label: 'Branch OD', value: brOD.toFixed(3), unit: 'in' },
        { label: 'Max Saddle Drop', value: Math.max(...ordinates.map((o) => o.value)).toFixed(3), unit: 'in' },
        { label: 'Division Step', value: divStep.toFixed(3), unit: 'in' },
        { label: 'Stretchout (+Lap)', value: (circ + lap).toFixed(3), unit: 'in' },
      ],
      ordinates,
      validation: { isFeasible: d1 > d2 && brOD < d2, metrics: [] },
    };
  },

  Inputs: ({ params, setParams, settings }) => (
    <div className="space-y-4 pb-10 animate-in fade-in">
      <div className="bg-slate-900 p-6 rounded-[36px] border border-white/5 shadow-2xl space-y-4">
        <div className="flex items-center gap-2 px-1">
          <Compass className="w-4 h-4 text-emerald-400" />
          <span className="text-[11px] font-black text-white uppercase tracking-widest">Pipe-on-a-Cone Spec</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Cone D₁ Base (in)</label>
            <NumericInput min={4} value={params.mainDiameter ?? 14} onChange={(v) => setParams({ ...params, mainDiameter: v })} className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Cone D₂ Top (in)</label>
            <NumericInput min={2} value={params.branchDiameter ?? 6} onChange={(v) => setParams({ ...params, branchDiameter: v })} className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="space-y-1">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Branch OD</label>
            <NumericInput min={1} value={params.sideWidth ?? 4.5} onChange={(v) => setParams({ ...params, sideWidth: v })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Cone H (in)</label>
            <NumericInput min={4} value={params.height ?? 16} onChange={(v) => setParams({ ...params, height: v })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Insulation</label>
            <select
              value={params.insulationThickness ?? 1.5}
              onChange={(e) => setParams({ ...params, insulationThickness: parseFloat(e.target.value) })}
              className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none"
            >
              {getInsulationThicknessOptions(params.insulationThickness ?? 1.5).map((v) => (
                <option key={v} value={v}>{formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}</option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  ),

  Renderer: ({ view, params, ordinates }) => {
    const insul = Math.max(0, params.insulationThickness ?? 1.5);
    const d1 = (params.mainDiameter || 14) + 2 * insul;
    const d2 = Math.max(2, (params.branchDiameter || 6) + 2 * insul);
    const coneH = Math.max(4, params.height || 16);
    const brOD = Math.min(d2 * 0.9, Math.max(2, (params.sideWidth || 4.5) + 2 * insul));
    const r1 = d1 / 2;
    const r2 = d2 / 2;
    const rB = brOD / 2;
    const lap = Math.max(0, params.lap ?? 2.0);
    const scale = 96 / Math.max(d1, coneH, 12);
    const sr1 = r1 * scale;
    const sr2 = r2 * scale;
    const sh = coneH * scale;
    const srB = rB * scale;

    if (view === DraftView.ELEVATION || view === DraftView.PROFILE) {
      const midX = (sr1 + sr2) / 2;
      return (
        <g transform="translate(0, 34)">
          <path d={`M ${-sr1} 0 L ${sr1} 0 L ${sr2} ${-sh} L ${-sr2} ${-sh} Z`} fill="rgba(148,163,184,0.12)" stroke={COLORS.HEADER} strokeWidth="2" />
          <rect x={midX - 6} y={-sh / 2 - srB} width={52} height={srB * 2} fill="rgba(249,115,22,0.16)" stroke={COLORS.BRANCH_ARC} strokeWidth="2" />
          <line x1={0} y1={10} x2={0} y2={-sh - 12} stroke={COLORS.AXIS} strokeWidth="0.9" strokeDasharray="5 3" />
          <DraftLabel id="poc-lbl-1" x={0} y={24} text={`PIPE-ON-CONE • D₁ ${d1.toFixed(1)}" → D₂ ${d2.toFixed(1)}" • BR Ø ${brOD.toFixed(1)}"`} fontSize={7.2} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      const circ = Math.PI * brOD;
      const totalStretch = circ + lap;
      const maxD = Math.max(...ordinates.map((o) => o.value), 1);
      const collar = Math.max(maxD * 0.6, 2.5);
      const totalH = collar + maxD;
      const pxPerIn = Math.min(256 / Math.max(totalStretch, 1), 116 / Math.max(totalH, 1));
      const drawW = totalStretch * pxPerIn;
      const circW = circ * pxPerIn;
      const sx = -drawW / 2;
      const topY = -(totalH * pxPerIn) / 2;
      const ordLen = Math.max(ordinates.length - 1, 1);
      const pts = ordinates.map((o, i) => ({ x: sx + (i / ordLen) * circW, y: topY + (collar + o.value) * pxPerIn }));
      const bodyD = [`M ${sx.toFixed(1)} ${topY.toFixed(1)}`, `L ${(sx + drawW).toFixed(1)} ${topY.toFixed(1)}`, `L ${(sx + drawW).toFixed(1)} ${pts[pts.length - 1].y.toFixed(1)}`, ...pts.slice().reverse().map((pt) => `L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`), 'Z'].join(' ');
      const lapPx = lap * pxPerIn;
      const lastY = pts[pts.length - 1]?.y ?? topY;
      return (
        <g transform="translate(0, 6)">
          <path d={bodyD} fill="rgba(56,189,248,0.09)" stroke={COLORS.HEADER} strokeWidth="1.5" />
          {lapPx > 0.5 && (
            <>
              <rect x={sx + circW} y={topY} width={lapPx} height={Math.max(0, lastY - topY)} fill="rgba(249,115,22,0.14)" />
              <line x1={sx + circW} y1={topY} x2={sx + circW} y2={lastY} stroke={COLORS.BRANCH_ARC} strokeWidth="1.2" strokeDasharray="4 2" />
            </>
          )}
          {pts.map((pt, i) => (
            <g key={i}>
              <line x1={pt.x} y1={topY} x2={pt.x} y2={pt.y} stroke={COLORS.PROJECTION} strokeWidth="0.6" opacity="0.5" />
              {(i % Math.max(1, Math.round(ordLen / 4)) === 0 || i === ordLen) && (
                <DraftLabel id={`poc-st-${i}`} x={pt.x} y={topY - 6} text={ordinates[i]?.label || `${i + 1}`} fontSize={6.2} color={COLORS.TEXT_CYAN} textAnchor="middle" />
              )}
            </g>
          ))}
          <path d={pts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ')} fill="none" stroke={COLORS.INTERSECT} strokeWidth="2.4" />
          <DimensionLine x1={sx} y1={topY + totalH * pxPerIn + 14} x2={sx + circW} y2={topY + totalH * pxPerIn + 14} label={`π·D: ${circ.toFixed(2)}" (1:1)`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="poc-lbl-pat" x={0} y={topY + totalH * pxPerIn + 28} text={`BRANCH SADDLE PATTERN • W/ LAP ${totalStretch.toFixed(2)}"`} fontSize={6.8} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const rMid = (r1 + r2) / 2;
      const rawLines: { pts3: Vec3[]; closed?: boolean; stroke: string; strokeWidth?: number; opacity?: number }[] = [
        { pts3: circleXZ(0, 0, 0, r1, 28), closed: true, stroke: COLORS.HEADER, strokeWidth: 1.8 },
        { pts3: circleXZ(0, coneH, 0, r2, 28), closed: true, stroke: COLORS.HEADER, strokeWidth: 1.8 },
        { pts3: circleYZ(rMid + brOD * 0.7, coneH / 2, 0, rB, 22), closed: true, stroke: COLORS.BRANCH_ARC, strokeWidth: 1.9 },
      ];
      return <Wireframe3D rawLines={rawLines} title="3D Pipe-on-a-Cone" subtitle={`D₁ ${d1.toFixed(1)}" → D₂ ${d2.toFixed(1)}" • BR Ø ${brOD.toFixed(1)}"`} />;
    }
    return null;
  },
};
