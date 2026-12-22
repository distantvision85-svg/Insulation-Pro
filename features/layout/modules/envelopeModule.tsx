import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { DraftView } from '../../../types';
import { DimensionLine, DraftLabel, Wireframe3D } from '../DraftingPrimitives';
import { RawWireLine, Vec3, circleXZ } from '../../../utils/wireframe3d';
import NumericInput from '../../../components/NumericInput';
import { formatLapOption, getFlangeWidthOptions, getInsulationThicknessOptions, getLapOptions } from '../../../utils/units';
import { Box, CornerUpRight, Home, ShieldCheck } from 'lucide-react';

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

/* ============================================================================
 * 8. PITCHED ROOF / FLOOR PENETRATION FLASHING
 * ============================================================================ */
export const RoofFlashingModule: LayoutModule = {
  type: 'roof-flashing',
  label: 'Pitched Roof Flashing',
  procedure: {
    method: 'Parallel Line',
    authority: 'Daugherty (1922) / Neubecker (1922)',
    standardReference: 'Cylinder Cut by Pitched Plane (Roof Collar & Base)',
    steps: [
      { phase: 'Descriptive', title: 'Measure Insulated Pipe OD & Roof Pitch', description: 'Set finished pipe/stack OD and roof slope angle θ (e.g., 4:12 = 18.4°, 6:12 = 26.6°, 8:12 = 33.7°).' },
      { phase: 'Projection', title: 'Determine Elliptical Roof Hole', description: 'Hole minor axis = OD; major axis = OD / cos(θ). Collar drop at station φ is R·(1 − cos φ)·tan(θ).' },
      { phase: 'Development', title: 'Unfold Storm Collar & Base Plate', description: 'Transfer ordinates onto π·D stretchout with lap seam, roll collar to match pitch, and cut elliptical base opening.' },
    ],
  },

  calculate: (params) => {
    const insul = Math.max(0, params.insulationThickness ?? 1.5);
    const pipeOD = (params.mainDiameter || 6.625) + 2 * insul;
    const r = pipeOD / 2;
    const pitchDeg = Math.max(1, Math.min(60, params.angle || 26.6));
    const pitchRad = (pitchDeg * Math.PI) / 180;
    const lap = Math.max(0, params.lap ?? 2.0);
    const ordCount = params.ordinateCount || 12;
    const circ = Math.PI * pipeOD;
    const majorAxis = pipeOD / Math.cos(pitchRad);

    const ordinates = [];
    for (let i = 0; i <= ordCount; i++) {
      const phi = (i / ordCount) * Math.PI * 2;
      const drop = r * (1 - Math.cos(phi)) * Math.tan(pitchRad);
      ordinates.push({ index: i, label: i === ordCount ? '1' : `${i + 1}`, value: drop, chordValue: circ / ordCount });
    }

    return {
      results: [
        { label: 'Insulated Stack OD', value: pipeOD.toFixed(3), unit: 'in' },
        { label: 'Roof Pitch Angle', value: pitchDeg.toFixed(1), unit: 'deg' },
        { label: 'Roof Hole Major Axis', value: majorAxis.toFixed(3), unit: 'in' },
        { label: 'Roof Hole Minor Axis', value: pipeOD.toFixed(3), unit: 'in' },
        { label: 'Max Collar Drop', value: (pipeOD * Math.tan(pitchRad)).toFixed(3), unit: 'in' },
        { label: 'Stretchout (+Lap)', value: (circ + lap).toFixed(3), unit: 'in' },
      ],
      ordinates,
      validation: { isFeasible: pitchDeg > 0 && pitchDeg < 75, metrics: [] },
    };
  },

  Inputs: ({ params, setParams, settings }) => (
    <div className="space-y-4 pb-10 animate-in fade-in">
      <div className="bg-slate-900 p-6 rounded-[36px] border border-white/5 shadow-2xl space-y-4">
        <div className="flex items-center gap-2 px-1">
          <Home className="w-4 h-4 text-emerald-400" />
          <span className="text-[11px] font-black text-white uppercase tracking-widest">Roof Flashing Spec</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Pipe OD (in)</label>
            <NumericInput min={1} value={params.mainDiameter ?? 6.625} onChange={(v) => setParams({ ...params, mainDiameter: v })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Pitch (°)</label>
            <NumericInput min={1} max={60} value={params.angle ?? 26.6} onChange={(v) => setParams({ ...params, angle: v })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Insulation</label>
            <select value={params.insulationThickness ?? 1.5} onChange={(e) => setParams({ ...params, insulationThickness: parseFloat(e.target.value) })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none">
              {getInsulationThicknessOptions(params.insulationThickness ?? 1.5).map((v) => <option key={v} value={v}>{formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}</option>)}
            </select>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[{ l: '2:12', a: 9.5 }, { l: '4:12', a: 18.4 }, { l: '6:12', a: 26.6 }, { l: '8:12', a: 33.7 }, { l: '12:12', a: 45 }].map((p) => (
            <button key={p.l} type="button" onClick={() => setParams({ ...params, angle: p.a })} className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black border ${Math.abs((params.angle ?? 26.6) - p.a) < 1 ? 'bg-emerald-600 border-emerald-400 text-white' : 'bg-slate-800 border-white/5 text-slate-400'}`}>
              {p.l}
            </button>
          ))}
        </div>
      </div>
    </div>
  ),

  Renderer: ({ view, params, ordinates }) => {
    const insul = Math.max(0, params.insulationThickness ?? 1.5);
    const pipeOD = (params.mainDiameter || 6.625) + 2 * insul;
    const r = pipeOD / 2;
    const pitchDeg = Math.max(1, Math.min(60, params.angle || 26.6));
    const pitchRad = (pitchDeg * Math.PI) / 180;
    const lap = Math.max(0, params.lap ?? 2.0);
    const sc = 88 / Math.max(pipeOD * 1.8, 12);

    if (view === DraftView.ELEVATION) {
      const sr = r * sc;
      const drop = pipeOD * Math.tan(pitchRad) * sc;
      return (
        <g transform="translate(0, 18)">
          <line x1={-sr - 46} y1={-drop * 0.25} x2={sr + 46} y2={drop * 1.25} stroke={COLORS.HEADER} strokeWidth="2.4" />
          <path d={`M ${-sr} -56 L ${sr} -56 L ${sr} ${drop} L ${-sr} 0 Z`} fill="rgba(56,189,248,0.14)" stroke={COLORS.PROJECTION} strokeWidth="2" />
          <DraftLabel id="rf-lbl-1" x={0} y={drop + 26} text={`ROOF FLASHING • ${pitchDeg.toFixed(1)}° PITCH • OD ${pipeOD.toFixed(2)}"`} fontSize={7.2} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.PROFILE) {
      const major = pipeOD / Math.cos(pitchRad);
      return (
        <g transform="translate(0, 0)">
          <ellipse cx={0} cy={0} rx={(pipeOD / 2) * sc} ry={(major / 2) * sc} fill="rgba(249,115,22,0.1)" stroke={COLORS.BRANCH_ARC} strokeWidth="2.2" />
          <DraftLabel id="rf-lbl-2" x={0} y={(major / 2) * sc + 22} text={`BASE PLATE HOLE: ${pipeOD.toFixed(2)}" × ${major.toFixed(2)}"`} fontSize={7.2} color={COLORS.TEXT_ORANGE} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      const circ = Math.PI * pipeOD;
      const totalStretch = circ + lap;
      const maxD = Math.max(...ordinates.map((o) => o.value), 1);
      const collar = Math.max(maxD * 0.45, 3.0);
      const totalH = collar + maxD;
      const pxPerIn = Math.min(256 / Math.max(totalStretch, 1), 116 / Math.max(totalH, 1));
      const drawW = totalStretch * pxPerIn;
      const circW = circ * pxPerIn;
      const sx = -drawW / 2;
      const topY = -(totalH * pxPerIn) / 2;
      const pts = Array.from({ length: 65 }).map((_, s) => {
        const frac = s / 64;
        const drop = r * (1 - Math.cos(frac * Math.PI * 2)) * Math.tan(pitchRad);
        return { x: sx + frac * circW, y: topY + (collar + drop) * pxPerIn };
      });
      const bodyD = [`M ${sx.toFixed(1)} ${topY.toFixed(1)}`, `L ${(sx + drawW).toFixed(1)} ${topY.toFixed(1)}`, `L ${(sx + drawW).toFixed(1)} ${pts[pts.length - 1].y.toFixed(1)}`, ...pts.slice().reverse().map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`), 'Z'].join(' ');
      const lapPx = lap * pxPerIn;
      const lastY = pts[pts.length - 1]?.y ?? topY;
      const ordLen = Math.max(ordinates.length - 1, 1);
      return (
        <g transform="translate(0, 6)">
          <path d={bodyD} fill="rgba(56,189,248,0.1)" stroke={COLORS.HEADER} strokeWidth="1.5" />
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
                  <DraftLabel id={`rf-st-${i}`} x={x} y={topY - 6} text={o.label} fontSize={6.2} color={COLORS.TEXT_CYAN} textAnchor="middle" />
                )}
              </g>
            );
          })}
          <path d={pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')} fill="none" stroke={COLORS.INTERSECT} strokeWidth="2.4" />
          <DimensionLine x1={sx} y1={topY + totalH * pxPerIn + 14} x2={sx + circW} y2={topY + totalH * pxPerIn + 14} label={`π·D: ${circ.toFixed(2)}" (1:1)`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="rf-lbl-pat" x={0} y={topY + totalH * pxPerIn + 28} text={`COLLAR STRETCHOUT • W/ LAP ${totalStretch.toFixed(2)}"`} fontSize={6.8} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const h = Math.max(pipeOD * 1.2, 8);
      const rawLines: { pts3: Vec3[]; closed?: boolean; stroke: string; strokeWidth?: number }[] = [
        { pts3: circleXZ(0, h, 0, r, 28), closed: true, stroke: COLORS.HEADER, strokeWidth: 1.8 },
        { pts3: Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2; return [r * Math.cos(a), r * Math.cos(a) * Math.tan(pitchRad), r * Math.sin(a)] as Vec3; }), closed: true, stroke: COLORS.INTERSECT, strokeWidth: 2 },
      ];
      return <Wireframe3D rawLines={rawLines} title="3D Pitched Roof Flashing" subtitle={`OD ${pipeOD.toFixed(2)}" • Pitch ${pitchDeg.toFixed(1)}°`} />;
    }
    return null;
  },
};

/* ============================================================================
 * 9. REMOVABLE EXPANSION JOINT / BELLOWS COVER (MIL-STD-769)
 * ============================================================================ */
export const ExpansionJointModule: LayoutModule = {
  type: 'expansion-joint',
  label: 'Expansion Joint / Bellows',
  procedure: {
    method: 'Parallel Line',
    authority: 'MIL-STD-769 / UFGS 23 07 00',
    standardReference: 'Removable Bellows / Expansion Joint Pad & Wrapper',
    steps: [
      { phase: 'Descriptive', title: 'Determine Bellows OD, Length & Collar Lap', description: 'Include bellows convolution OD + 2 × insulation thickness + movement clearance. Extend collars 2"–3" past flanges.' },
      { phase: 'Development', title: 'Size Wrapper & 2 End Annular Rings', description: 'Wrapper width = π × Outer OD + closing flap lap. End rings match Outer OD to insulated Pipe OD.' },
      { phase: 'Fabrication', title: 'Space D-Rings / Lacing Hooks', description: 'Install stainless lacing hooks or D-rings 3"–4" OC along the seam and double-strap end collars.' },
    ],
  },

  calculate: (params) => {
    const insul = Math.max(0.5, params.insulationThickness ?? 2.0);
    const pipeOD = params.mainDiameter || 6.625;
    const bellowsOD = Math.max(pipeOD + 2, params.branchDiameter || pipeOD + 4.5);
    const coverOD = bellowsOD + 2 * insul;
    const coverLen = Math.max(6, (params.height || 12) + 6); // +3" collar each side
    const lap = Math.max(1.5, params.lap ?? 2.5);
    const flange = Math.max(0.5, params.beadCrimpAllowance ?? 0.625);
    const stretchout = Math.PI * coverOD + lap;
    const dRings = Math.max(4, Math.ceil(coverLen / 3.5) * 2);
    const sqFt = (stretchout * coverLen) / 144;

    return {
      results: [
        { label: 'Cover Outer OD', value: coverOD.toFixed(3), unit: 'in' },
        { label: 'Cover Total Length', value: coverLen.toFixed(3), unit: 'in' },
        { label: 'Wrapper Stretchout', value: stretchout.toFixed(3), unit: 'in' },
        { label: 'End Ring Cut OD', value: (coverOD + 2 * flange).toFixed(3), unit: 'in' },
        { label: 'Lacing Hooks / D-Rings', value: `${dRings}`, unit: 'ea' },
        { label: 'Jacket / Pad Area', value: sqFt.toFixed(2), unit: 'sq ft' },
      ],
      ordinates: [],
      validation: { isFeasible: coverOD > pipeOD, metrics: [] },
    };
  },

  Inputs: ({ params, setParams, settings }) => (
    <div className="space-y-4 pb-10 animate-in fade-in">
      <div className="bg-slate-900 p-6 rounded-[36px] border border-white/5 shadow-2xl space-y-4">
        <div className="flex items-center gap-2 px-1">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span className="text-[11px] font-black text-white uppercase tracking-widest">Expansion Joint Cover Spec</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Pipe OD (in)</label>
            <NumericInput min={1} value={params.mainDiameter ?? 6.625} onChange={(v) => setParams({ ...params, mainDiameter: v })} className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Bellows OD (in)</label>
            <NumericInput min={2} value={params.branchDiameter ?? 11.125} onChange={(v) => setParams({ ...params, branchDiameter: v })} className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Bellows L</label>
            <NumericInput min={4} value={params.height ?? 12} onChange={(v) => setParams({ ...params, height: v })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Flange</label>
            <select value={params.beadCrimpAllowance ?? 0.625} onChange={(e) => setParams({ ...params, beadCrimpAllowance: parseFloat(e.target.value) })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none">
              {getFlangeWidthOptions(params.beadCrimpAllowance ?? 0.625).map((v) => <option key={v} value={v}>{formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Insulation</label>
            <select value={params.insulationThickness ?? 2} onChange={(e) => setParams({ ...params, insulationThickness: parseFloat(e.target.value) })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none">
              {getInsulationThicknessOptions(params.insulationThickness ?? 2).filter((v) => v >= 0.5).map((v) => <option key={v} value={v}>{formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}</option>)}
            </select>
          </div>
        </div>
      </div>
    </div>
  ),

  Renderer: ({ view, params }) => {
    const insul = Math.max(0.5, params.insulationThickness ?? 2.0);
    const pipeOD = params.mainDiameter || 6.625;
    const bellowsOD = Math.max(pipeOD + 2, params.branchDiameter || pipeOD + 4.5);
    const coverOD = bellowsOD + 2 * insul;
    const coverLen = Math.max(6, (params.height || 12) + 6);
    const lap = Math.max(1.5, params.lap ?? 2.5);
    const sc = 96 / Math.max(coverOD, coverLen, 14);

    if (view === DraftView.ELEVATION) {
      const w = coverLen * sc, h = coverOD * sc, ph = pipeOD * sc;
      return (
        <g transform="translate(0, 0)">
          <rect x={-w / 2 - 22} y={-ph / 2} width={w + 44} height={ph} fill="rgba(148,163,184,0.14)" stroke={COLORS.HEADER} strokeWidth="1.5" />
          <rect x={-w / 2} y={-h / 2} width={w} height={h} fill="rgba(16,185,129,0.12)" stroke={COLORS.BEND} strokeWidth="2.2" rx="4" />
          <DraftLabel id="ej-lbl-1" x={0} y={h / 2 + 22} text={`EXPANSION JOINT COVER • Ø ${coverOD.toFixed(1)}" × L ${coverLen.toFixed(1)}"`} fontSize={7.2} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.PROFILE) {
      return (
        <g transform="translate(0, 0)">
          <circle cx={0} cy={0} r={(coverOD / 2) * sc} fill="rgba(16,185,129,0.12)" stroke={COLORS.BEND} strokeWidth="2.2" />
          <circle cx={0} cy={0} r={(pipeOD / 2) * sc} fill="#0f172a" stroke={COLORS.HEADER} strokeWidth="1.6" />
          <DraftLabel id="ej-lbl-2" x={0} y={(coverOD / 2) * sc + 22} text={`END RING: Ø ${coverOD.toFixed(2)}" OD / Ø ${pipeOD.toFixed(2)}" ID`} fontSize={7.2} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      const stretchout = Math.PI * coverOD + lap;
      const pSc = Math.min(230 / stretchout, 110 / coverLen);
      const pw = stretchout * pSc, ph = coverLen * pSc, lp = lap * pSc;
      return (
        <g transform="translate(0, 4)">
          <rect x={-pw / 2} y={-ph / 2} width={pw} height={ph} fill="rgba(56,189,248,0.1)" stroke={COLORS.HEADER} strokeWidth="1.8" />
          <rect x={pw / 2 - lp} y={-ph / 2} width={lp} height={ph} fill="rgba(249,115,22,0.16)" stroke={COLORS.BRANCH_ARC} strokeWidth="1.2" strokeDasharray="4 2" />
          <DimensionLine x1={-pw / 2} y1={ph / 2 + 16} x2={pw / 2} y2={ph / 2 + 16} label={`${stretchout.toFixed(2)}" (W/ LAP)`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="ej-lbl-pat" x={0} y={ph / 2 + 30} text={`WRAPPER BLANK: ${stretchout.toFixed(2)}" × ${coverLen.toFixed(2)}"`} fontSize={6.8} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const rawLines: RawWireLine[] = [
        { pts3: circleXZ(0, -coverLen / 2, 0, coverOD / 2, 28), closed: true, loftGroup: 'cover', stroke: COLORS.BEND, strokeWidth: 1.9 },
        { pts3: circleXZ(0, coverLen / 2, 0, coverOD / 2, 28), closed: true, loftGroup: 'cover', stroke: COLORS.BEND, strokeWidth: 1.9 },
        { pts3: circleXZ(0, -coverLen / 2 - 3, 0, pipeOD / 2, 24), closed: true, loftGroup: 'pipe', shadeTint: 'steel', stroke: COLORS.HEADER, strokeWidth: 1.5 },
        { pts3: circleXZ(0, coverLen / 2 + 3, 0, pipeOD / 2, 24), closed: true, loftGroup: 'pipe', shadeTint: 'steel', stroke: COLORS.HEADER, strokeWidth: 1.5 },
      ];
      return <Wireframe3D rawLines={rawLines} title="3D Expansion Joint Cover" subtitle={`OD ${coverOD.toFixed(1)}" × L ${coverLen.toFixed(1)}"`} />;
    }
    return null;
  },
};

/* ============================================================================
 * 10. RECTANGULAR DUCT ELBOW (Radius Throat & Heel Cheeks)
 * ============================================================================ */
export const DuctElbowModule: LayoutModule = {
  type: 'duct-elbow',
  label: 'Rect. Duct Elbow',
  procedure: {
    method: 'Parallel Line',
    authority: 'BCcampus Level 1 (CC-BY 4.0) / Daugherty (1922)',
    standardReference: 'Radiused Rectangular Duct Elbow (Cheeks, Throat & Heel)',
    steps: [
      { phase: 'Descriptive', title: 'Set Insulated Duct W × H & Throat Radius', description: 'Add 2 × insulation thickness to both duct width (in plane of bend) and depth. Specify inside throat radius r_t.' },
      { phase: 'Development', title: 'Compute Heel & Throat Wrapper Arcs', description: 'Throat arc = (θ/360) × 2π·r_t; Heel arc = (θ/360) × 2π·(r_t + W). Add corner seam allowances.' },
      { phase: 'Fabrication', title: 'Cut 2 Cheeks + Throat + Heel Wrappers', description: 'Cut two flat curved cheek plates, bend heel and throat wrappers along the exact arc radii, and Pittsburgh/drive-cleat corners.' },
    ],
  },

  calculate: (params) => {
    const insul = Math.max(0, params.insulationThickness ?? 1.5);
    const w = Math.max(4, (params.sideWidth || 16) + 2 * insul); // width in plane of turn
    const d = Math.max(4, (params.sideLength || 12) + 2 * insul); // depth
    const rThroat = Math.max(2, params.radius ?? params.height ?? Math.round(w / 2));
    const rHeel = rThroat + w;
    const angle = Math.max(15, Math.min(180, params.angle || 90));
    const frac = angle / 360;
    const throatLen = 2 * Math.PI * rThroat * frac;
    const heelLen = 2 * Math.PI * rHeel * frac;
    const seam = Math.max(0, params.beadCrimpAllowance ?? 0.625);

    return {
      results: [
        { label: 'Insulated Duct (W × D)', value: `${w.toFixed(2)} × ${d.toFixed(2)}`, unit: 'in' },
        { label: 'Throat Radius (r_t)', value: rThroat.toFixed(3), unit: 'in' },
        { label: 'Heel Radius (r_h)', value: rHeel.toFixed(3), unit: 'in' },
        { label: 'Throat Wrapper Length', value: throatLen.toFixed(3), unit: 'in' },
        { label: 'Heel Wrapper Length', value: heelLen.toFixed(3), unit: 'in' },
        { label: 'Seam Allowance (Ea)', value: seam.toFixed(3), unit: 'in' },
      ],
      ordinates: [],
      validation: { isFeasible: rThroat > 0 && w > 0, metrics: [] },
    };
  },

  Inputs: ({ params, setParams, settings }) => (
    <div className="space-y-4 pb-10 animate-in fade-in">
      <div className="bg-slate-900 p-6 rounded-[36px] border border-white/5 shadow-2xl space-y-4">
        <div className="flex items-center gap-2 px-1">
          <CornerUpRight className="w-4 h-4 text-orange-400" />
          <span className="text-[11px] font-black text-white uppercase tracking-widest">Rectangular Duct Elbow</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Width W (Turn Plane)</label>
            <NumericInput min={4} value={params.sideWidth ?? 16} onChange={(v) => setParams({ ...params, sideWidth: v })} className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Depth D (in)</label>
            <NumericInput min={4} value={params.sideLength ?? 12} onChange={(v) => setParams({ ...params, sideLength: v })} className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Throat R</label>
            <NumericInput min={2} value={params.radius ?? 8} onChange={(v) => setParams({ ...params, radius: v })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Angle</label>
            <select value={params.angle ?? 90} onChange={(e) => setParams({ ...params, angle: parseInt(e.target.value, 10) })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none">
              {[30, 45, 60, 90].map((v) => <option key={v} value={v}>{v}°</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Insulation</label>
            <select value={params.insulationThickness ?? 1.5} onChange={(e) => setParams({ ...params, insulationThickness: parseFloat(e.target.value) })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none">
              {getInsulationThicknessOptions(params.insulationThickness ?? 1.5).map((v) => <option key={v} value={v}>{formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}</option>)}
            </select>
          </div>
        </div>
      </div>
    </div>
  ),

  Renderer: ({ view, params }) => {
    const insul = Math.max(0, params.insulationThickness ?? 1.5);
    const w = Math.max(4, (params.sideWidth || 16) + 2 * insul);
    const d = Math.max(4, (params.sideLength || 12) + 2 * insul);
    const rT = Math.max(2, params.radius ?? Math.round(w / 2));
    const rH = rT + w;
    const angle = Math.max(15, Math.min(180, params.angle || 90));
    const rad = (angle * Math.PI) / 180;
    const sc = 96 / rH;

    if (view === DraftView.ELEVATION || view === DraftView.PROFILE) {
      const sT = rT * sc, sH = rH * sc;
      const dPath = `M ${sT} 0 L ${sH} 0 A ${sH} ${sH} 0 0 0 ${sH * Math.cos(rad)} ${-sH * Math.sin(rad)} L ${sT * Math.cos(rad)} ${-sT * Math.sin(rad)} A ${sT} ${sT} 0 0 1 ${sT} 0 Z`;
      return (
        <g transform={`translate(${-sH * 0.45}, ${sH * 0.45})`}>
          <path d={dPath} fill="rgba(249,115,22,0.14)" stroke={COLORS.BRANCH_ARC} strokeWidth="2.2" />
          <DraftLabel id="de-lbl-1" x={sH * 0.48} y={20} text={`CHEEK PLATE (${angle}°) • r_t=${rT.toFixed(1)}" • r_h=${rH.toFixed(1)}"`} fontSize={7.0} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      const tLen = 2 * Math.PI * rT * (angle / 360);
      const hLen = 2 * Math.PI * rH * (angle / 360);
      const seam = Math.max(0, params.beadCrimpAllowance ?? 0.625);
      const wrapH = d + 2 * seam;
      const pSc = Math.min(220 / hLen, 42 / wrapH);
      const sPx = seam * pSc;
      return (
        <g transform="translate(0, -10)">
          <rect x={-(hLen * pSc) / 2} y={-28} width={hLen * pSc} height={wrapH * pSc} fill="rgba(249,115,22,0.14)" stroke={COLORS.BRANCH_ARC} strokeWidth="1.8" />
          {sPx > 0.5 && (
            <>
              <line x1={-(hLen * pSc) / 2} y1={-28 + sPx} x2={(hLen * pSc) / 2} y2={-28 + sPx} stroke={COLORS.BEND} strokeWidth="0.9" strokeDasharray="3 2" />
              <line x1={-(hLen * pSc) / 2} y1={-28 + wrapH * pSc - sPx} x2={(hLen * pSc) / 2} y2={-28 + wrapH * pSc - sPx} stroke={COLORS.BEND} strokeWidth="0.9" strokeDasharray="3 2" />
            </>
          )}
          <DraftLabel id="de-lbl-h" x={0} y={-34} text={`HEEL WRAPPER: ${hLen.toFixed(2)}" × ${wrapH.toFixed(2)}" (INCL. SEAMS)`} fontSize={6.6} color={COLORS.TEXT_ORANGE} textAnchor="middle" />
          <rect x={-(tLen * pSc) / 2} y={24} width={tLen * pSc} height={wrapH * pSc} fill="rgba(56,189,248,0.14)" stroke={COLORS.PROJECTION} strokeWidth="1.8" />
          {sPx > 0.5 && (
            <>
              <line x1={-(tLen * pSc) / 2} y1={24 + sPx} x2={(tLen * pSc) / 2} y2={24 + sPx} stroke={COLORS.BEND} strokeWidth="0.9" strokeDasharray="3 2" />
              <line x1={-(tLen * pSc) / 2} y1={24 + wrapH * pSc - sPx} x2={(tLen * pSc) / 2} y2={24 + wrapH * pSc - sPx} stroke={COLORS.BEND} strokeWidth="0.9" strokeDasharray="3 2" />
            </>
          )}
          <DraftLabel id="de-lbl-t" x={0} y={18} text={`THROAT WRAPPER: ${tLen.toFixed(2)}" × ${wrapH.toFixed(2)}" (INCL. SEAMS)`} fontSize={6.6} color={COLORS.TEXT_CYAN} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const segs = 14;
      const frontT: Vec3[] = [], frontH: Vec3[] = [], backT: Vec3[] = [], backH: Vec3[] = [];
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * rad;
        frontT.push([rT * Math.cos(a), rT * Math.sin(a), d / 2]);
        frontH.push([rH * Math.cos(a), rH * Math.sin(a), d / 2]);
        backT.push([rT * Math.cos(a), rT * Math.sin(a), -d / 2]);
        backH.push([rH * Math.cos(a), rH * Math.sin(a), -d / 2]);
      }
      const rawLines: RawWireLine[] = [
        { pts3: frontT, stroke: COLORS.PROJECTION, strokeWidth: 1.7 },
        { pts3: frontH, stroke: COLORS.BRANCH_ARC, strokeWidth: 1.7 },
        { pts3: backT, stroke: COLORS.PROJECTION, strokeWidth: 1.7 },
        { pts3: backH, stroke: COLORS.BRANCH_ARC, strokeWidth: 1.7 },
      ];
      for (let i = 0; i <= segs; i++) {
        const isEnd = i === 0 || i === segs;
        rawLines.push({
          pts3: [frontT[i], frontH[i], backH[i], backT[i]],
          closed: true,
          loftGroup: 'duct-elbow',
          stroke: COLORS.HEADER,
          strokeWidth: isEnd ? 1.7 : 0.7,
          opacity: isEnd ? 0.95 : 0,
        });
      }
      return <Wireframe3D rawLines={rawLines} title={`3D ${angle}° Rect. Duct Elbow`} subtitle={`${w.toFixed(1)}" × ${d.toFixed(1)}" • r_t ${rT.toFixed(1)}"`} />;
    }
    return null;
  },
};
