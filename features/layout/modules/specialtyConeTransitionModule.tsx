import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { DraftView } from '../../../types';
import { DimensionLine, DraftLabel, Wireframe3D } from '../DraftingPrimitives';
import { sampleObroundPoint, unfoldOvalToRoundPattern, unfoldReducerPattern } from '../../../utils/triangulation';
import { Vec3, circleXZ } from '../../../utils/wireframe3d';
import NumericInput from '../../../components/NumericInput';
import { formatLapOption, getInsulationThicknessOptions, getLapOptions } from '../../../utils/units';
import { CircleDot, Cone, Layers, Shapes } from 'lucide-react';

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
 * 4. OBLIQUE / SLANTED CONE (Eccentric Frustum via Triangulation)
 * ============================================================================ */
export const ObliqueConeModule: LayoutModule = {
  type: 'oblique-cone',
  label: 'Oblique / Slanted Cone',
  procedure: {
    method: 'Triangulation',
    authority: 'Daugherty (1922) / Broemel & Daugherty (1918)',
    standardReference: 'Scalene / Oblique Cone Frustum Development',
    steps: [
      { phase: 'Descriptive', title: 'Establish Base, Top & Eccentricity', description: 'Add 2 × insulation thickness to both ends and set the horizontal offset e between centers.' },
      { phase: 'Projection', title: 'Solve True Element Lengths', description: 'Pair each plan-view radial distance with vertical height H: TL = √(Δx² + Δy² + H²).' },
      { phase: 'Development', title: 'Triangulate Around Base Arc', description: 'Unfold each alternating triangle using true element lengths and base/top chord steps, then add seam lap.' },
    ],
  },

  calculate: (params) => {
    const insul = Math.max(0, params.insulationThickness ?? 1.5);
    const d1 = (params.mainDiameter || 12) + 2 * insul;
    const d2 = Math.max(1.5, (params.branchDiameter || 5) + 2 * insul);
    const h = Math.max(2, params.height || 12);
    const off = params.offset ?? 4.0;
    const lap = Math.max(0, params.lap ?? 1.5);
    const ordCount = params.ordinateCount || 12;
    const pat = unfoldReducerPattern(d1, d2, h, off, ordCount, Math.max(0, params.lap ?? 1.5));
    const maxTL = Math.max(...pat.elements);
    const minTL = Math.min(...pat.elements);

    return {
      results: [
        { label: 'Base OD (D₁)', value: d1.toFixed(3), unit: 'in' },
        { label: 'Top OD (D₂)', value: d2.toFixed(3), unit: 'in' },
        { label: 'Slant Offset (e)', value: off.toFixed(3), unit: 'in' },
        { label: 'Longest Element TL', value: maxTL.toFixed(3), unit: 'in' },
        { label: 'Shortest Element TL', value: minTL.toFixed(3), unit: 'in' },
        { label: 'Seam Lap', value: lap.toFixed(3), unit: 'in' },
      ],
      ordinates: pat.elements.slice(0, ordCount + 1).map((tl, i) => ({
        index: i,
        label: i === ordCount ? '1' : `${i + 1}`,
        value: tl,
        chordValue: (Math.PI * d1) / ordCount,
      })),
      validation: { isFeasible: d1 > d2 && h > 0, metrics: [] },
    };
  },

  Inputs: ({ params, setParams, settings }) => (
    <div className="space-y-4 pb-10 animate-in fade-in">
      <div className="bg-slate-900 p-6 rounded-[36px] border border-white/5 shadow-2xl space-y-4">
        <div className="flex items-center gap-2 px-1">
          <Cone className="w-4 h-4 text-orange-400" />
          <span className="text-[11px] font-black text-white uppercase tracking-widest">Oblique Cone Spec</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Base D₁ (in)</label>
            <NumericInput min={2} value={params.mainDiameter ?? 12} onChange={(v) => setParams({ ...params, mainDiameter: v })} className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Top D₂ (in)</label>
            <NumericInput min={1} value={params.branchDiameter ?? 5} onChange={(v) => setParams({ ...params, branchDiameter: v })} className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Height H</label>
            <NumericInput min={1} value={params.height ?? 12} onChange={(v) => setParams({ ...params, height: v })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Offset e</label>
            <NumericInput value={params.offset ?? 4} onChange={(v) => setParams({ ...params, offset: v })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Insulation</label>
            <select value={params.insulationThickness ?? 1.5} onChange={(e) => setParams({ ...params, insulationThickness: parseFloat(e.target.value) })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none">
              {getInsulationThicknessOptions(params.insulationThickness ?? 1.5).map((v) => <option key={v} value={v}>{formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}</option>)}
            </select>
          </div>
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Seam Lap</label>
          <select value={params.lap ?? settings?.defaultLap ?? 1.5} onChange={(e) => setParams({ ...params, lap: parseFloat(e.target.value) })} className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none">
            {getLapOptions(settings, params.lap ?? settings?.defaultLap ?? 1.5).map((v) => <option key={v} value={v}>{formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}</option>)}
          </select>
        </div>
      </div>
    </div>
  ),

  Renderer: ({ view, params }) => {
    const insul = Math.max(0, params.insulationThickness ?? 1.5);
    const d1 = (params.mainDiameter || 12) + 2 * insul;
    const d2 = Math.max(1.5, (params.branchDiameter || 5) + 2 * insul);
    const h = Math.max(2, params.height || 12);
    const off = params.offset ?? 4.0;
    const ordCount = params.ordinateCount || 12;

    if (view === DraftView.ELEVATION || view === DraftView.PROFILE) {
      const scale = 92 / Math.max(d1, h + Math.abs(off) * 0.5, 12);
      const r1 = (d1 / 2) * scale;
      const r2 = (d2 / 2) * scale;
      const sh = h * scale;
      const sOff = off * scale;
      return (
        <g transform="translate(0, 32)">
          <path d={`M ${-r1} 0 L ${r1} 0 L ${sOff + r2} ${-sh} L ${sOff - r2} ${-sh} Z`} fill="rgba(249,115,22,0.12)" stroke={COLORS.BRANCH_ARC} strokeWidth="2" />
          <line x1={0} y1={0} x2={sOff} y2={-sh} stroke={COLORS.PROJECTION} strokeWidth="1" strokeDasharray="4 2" />
          <DimensionLine x1={-r1} y1={14} x2={r1} y2={14} label={`D₁: ${d1.toFixed(1)}"`} color={COLORS.DIM} />
          <DraftLabel id="obl-lbl-1" x={0} y={30} text={`OBLIQUE CONE • H ${h.toFixed(1)}" • OFFSET ${off.toFixed(1)}"`} fontSize={7.2} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      const pat = unfoldReducerPattern(d1, d2, h, off, ordCount, Math.max(0, params.lap ?? 1.5));
      const sc = Math.min(230 / Math.max(pat.width, 1), 130 / Math.max(pat.height, 1));
      const cx = pat.minX + pat.width / 2, cy = pat.minY + pat.height / 2;
      const map = (pt: { x: number; y: number }) => `${((pt.x - cx) * sc).toFixed(1)},${((pt.y - cy) * sc).toFixed(1)}`;
      const bodyD = pat.outline.length > 0
        ? [`M ${map(pat.outline[0])}`, ...pat.outline.slice(1).map((p) => `L ${map(p)}`), 'Z'].join(' ')
        : '';
      const lapD = pat.lapOutline.length > 0
        ? [`M ${map(pat.lapOutline[0])}`, ...pat.lapOutline.slice(1).map((p) => `L ${map(p)}`), 'Z'].join(' ')
        : '';
      return (
        <g transform="translate(0, -2)">
          <path d={bodyD} fill="rgba(56,189,248,0.1)" stroke={COLORS.INTERSECT} strokeWidth="2" />
          {lapD && <path d={lapD} fill="rgba(249,115,22,0.16)" stroke={COLORS.BRANCH_ARC} strokeWidth="1.2" strokeDasharray="4 2" />}
          {pat.foldLines.map(([a, b], i) => <line key={i} x1={(a.x - cx) * sc} y1={(a.y - cy) * sc} x2={(b.x - cx) * sc} y2={(b.y - cy) * sc} stroke={COLORS.PROJECTION} strokeWidth="0.6" opacity="0.55" />)}
          {pat.seamLines.map(([a, b], i) => <line key={`s-${i}`} x1={(a.x - cx) * sc} y1={(a.y - cy) * sc} x2={(b.x - cx) * sc} y2={(b.y - cy) * sc} stroke={COLORS.BRANCH_ARC} strokeWidth="1.3" strokeDasharray="3 2" />)}
          <DimensionLine x1={(-pat.width / 2) * sc} y1={(pat.height / 2) * sc + 14} x2={(pat.width / 2) * sc} y2={(pat.height / 2) * sc + 14} label={`BLANK: ${pat.width.toFixed(1)}" × ${pat.height.toFixed(1)}"`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="obl-lbl-pat" x={0} y={(pat.height / 2) * sc + 28} text={`TRIANGULATED OBLIQUE CONE (${ordCount} DIVS)`} fontSize={7.0} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const rawLines: { pts3: Vec3[]; closed?: boolean; stroke: string; strokeWidth?: number; opacity?: number }[] = [
        { pts3: circleXZ(0, 0, 0, d1 / 2, 28), closed: true, stroke: COLORS.HEADER, strokeWidth: 1.8 },
        { pts3: circleXZ(off, h, 0, d2 / 2, 28), closed: true, stroke: COLORS.BRANCH_ARC, strokeWidth: 1.8 },
      ];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        rawLines.push({ pts3: [[(d1 / 2) * Math.cos(a), 0, (d1 / 2) * Math.sin(a)], [off + (d2 / 2) * Math.cos(a), h, (d2 / 2) * Math.sin(a)]], stroke: COLORS.PROJECTION, strokeWidth: 0.9, opacity: 0.7 });
      }
      return <Wireframe3D rawLines={rawLines} title="3D Oblique Cone" subtitle={`D₁ ${d1.toFixed(1)}" → D₂ ${d2.toFixed(1)}" • e ${off.toFixed(1)}"`} />;
    }
    return null;
  },
};

/* ============================================================================
 * 5. OVAL-TO-ROUND TRANSITION (Stadium / Obround Base to Round Collar)
 * ============================================================================ */
export const OvalToRoundModule: LayoutModule = {
  type: 'oval-to-round',
  label: 'Oval-to-Round Transition',
  procedure: {
    method: 'Triangulation',
    authority: 'Kidder (1920) / BCcampus Level 1 (CC-BY 4.0)',
    standardReference: 'Obround / Stadium Oval-to-Round Transition',
    steps: [
      { phase: 'Descriptive', title: 'Lay Out Oval Base & Round Top', description: 'Define oval major length L, minor width W (end semicircle radius = W/2, straight side = L − W), and top round diameter D.' },
      { phase: 'Projection', title: 'True-Length Element Triangulation', description: 'Pair each base oval station (x_i, z_i) with its matching round station at elevation H: TL_i = √((x_t − x_b)² + (z_t − z_b)² + H²).' },
      { phase: 'Development', title: 'Unfold Flat Half Pattern', description: 'Step off base arc chords and top chords using true element lengths; cut 2 identical halves with lap tabs.' },
    ],
  },

  calculate: (params) => {
    const insul = Math.max(0, params.insulationThickness ?? 1.5);
    const ovalL = Math.max(4, (params.sideLength || 14) + 2 * insul);
    const ovalW = Math.max(2, Math.min(ovalL, (params.sideWidth || 8) + 2 * insul));
    const roundD = Math.max(2, (params.branchDiameter || 6) + 2 * insul);
    const h = Math.max(2, params.height || 12);
    const lap = Math.max(0, params.lap ?? 1.5);
    const ordCount = Math.max(12, Math.round((params.ordinateCount || 12) / 4) * 4);
    const pat = unfoldOvalToRoundPattern(ovalL, ovalW, roundD, h, ordCount, lap);

    const ordinates = pat.elements.slice(0, ordCount + 1).map((tl, i) => ({
      index: i,
      label: i === ordCount ? '1' : `${i + 1}`,
      value: tl,
      chordValue: pat.basePerimeter / ordCount,
    }));

    return {
      results: [
        { label: 'Oval Base (L × W)', value: `${ovalL.toFixed(2)} × ${ovalW.toFixed(2)}`, unit: 'in' },
        { label: 'Round Top OD', value: roundD.toFixed(3), unit: 'in' },
        { label: 'Base Perimeter', value: pat.basePerimeter.toFixed(3), unit: 'in' },
        { label: 'Top Circumference', value: pat.topPerimeter.toFixed(3), unit: 'in' },
        { label: 'Longest Element TL', value: Math.max(...pat.elements).toFixed(3), unit: 'in' },
        { label: 'Shortest Element TL', value: Math.min(...pat.elements).toFixed(3), unit: 'in' },
        { label: 'Flat Blank (W × H)', value: `${pat.width.toFixed(2)} × ${pat.height.toFixed(2)}`, unit: 'in' },
      ],
      ordinates,
      validation: { isFeasible: ovalL >= ovalW && h > 0, metrics: [] },
    };
  },

  Inputs: ({ params, setParams, settings }) => (
    <div className="space-y-4 pb-10 animate-in fade-in">
      <div className="bg-slate-900 p-6 rounded-[36px] border border-white/5 shadow-2xl space-y-4">
        <div className="flex items-center gap-2 px-1">
          <Shapes className="w-4 h-4 text-indigo-400" />
          <span className="text-[11px] font-black text-white uppercase tracking-widest">Oval-to-Round Spec</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Oval Length L (in)</label>
            <NumericInput min={3} value={params.sideLength ?? 14} onChange={(v) => setParams({ ...params, sideLength: v })} className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Oval Width W (in)</label>
            <NumericInput min={2} value={params.sideWidth ?? 8} onChange={(v) => setParams({ ...params, sideWidth: v })} className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Round D (in)</label>
            <NumericInput min={2} value={params.branchDiameter ?? 6} onChange={(v) => setParams({ ...params, branchDiameter: v })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Height H</label>
            <NumericInput min={2} value={params.height ?? 12} onChange={(v) => setParams({ ...params, height: v })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none" />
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
    const ovalL = Math.max(4, (params.sideLength || 14) + 2 * insul);
    const ovalW = Math.max(2, Math.min(ovalL, (params.sideWidth || 8) + 2 * insul));
    const roundD = Math.max(2, (params.branchDiameter || 6) + 2 * insul);
    const h = Math.max(2, params.height || 12);
    const lap = Math.max(0, params.lap ?? 1.5);
    const ordCount = Math.max(12, Math.round((params.ordinateCount || 12) / 4) * 4);

    if (view === DraftView.ELEVATION) {
      const sc = 96 / Math.max(ovalL, h, 12);
      return (
        <g transform="translate(0, 32)">
          <path d={`M ${(-ovalL / 2) * sc} 0 L ${(ovalL / 2) * sc} 0 L ${(roundD / 2) * sc} ${-h * sc} L ${(-roundD / 2) * sc} ${-h * sc} Z`} fill="rgba(56,189,248,0.12)" stroke={COLORS.PROJECTION} strokeWidth="2" />
          <DimensionLine x1={(-ovalL / 2) * sc} y1={14} x2={(ovalL / 2) * sc} y2={14} label={`L: ${ovalL.toFixed(1)}"`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="o2r-lbl-1" x={0} y={30} text={`OVAL ${ovalL.toFixed(1)}×${ovalW.toFixed(1)}" → ROUND Ø ${roundD.toFixed(1)}"`} fontSize={7.2} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.PROFILE) {
      const sc = 96 / Math.max(ovalL, ovalW, 12);
      const rEnd = (ovalW / 2) * sc;
      const halfStr = Math.max(0, (ovalL - ovalW) / 2) * sc;
      const obroundD = `M ${-halfStr} ${-rEnd} L ${halfStr} ${-rEnd} A ${rEnd} ${rEnd} 0 0 1 ${halfStr} ${rEnd} L ${-halfStr} ${rEnd} A ${rEnd} ${rEnd} 0 0 1 ${-halfStr} ${-rEnd} Z`;
      return (
        <g transform="translate(0, -4)">
          <path d={obroundD} fill="rgba(56,189,248,0.1)" stroke={COLORS.HEADER} strokeWidth="2" />
          <circle cx={0} cy={0} r={(roundD / 2) * sc} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="2" strokeDasharray="4 2" />
          <DimensionLine x1={-(ovalL / 2) * sc} y1={rEnd + 14} x2={(ovalL / 2) * sc} y2={rEnd + 14} label={`L: ${ovalL.toFixed(1)}" • W: ${ovalW.toFixed(1)}"`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="o2r-lbl-2" x={0} y={rEnd + 28} text="PLAN VIEW: OBROUND BASE & ROUND TOP" fontSize={7.0} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      const pat = unfoldOvalToRoundPattern(ovalL, ovalW, roundD, h, ordCount, lap);
      const sc = Math.min(234 / Math.max(pat.width, 1), 124 / Math.max(pat.height, 1));
      const cx = pat.minX + pat.width / 2;
      const cy = pat.minY + pat.height / 2;
      const map = (pt: { x: number; y: number }) => `${((pt.x - cx) * sc).toFixed(1)},${((pt.y - cy) * sc).toFixed(1)}`;
      const bodyD = pat.outline.length > 0
        ? [`M ${map(pat.outline[0])}`, ...pat.outline.slice(1).map((p) => `L ${map(p)}`), 'Z'].join(' ')
        : '';
      const lapD = pat.lapOutline.length > 0
        ? [`M ${map(pat.lapOutline[0])}`, ...pat.lapOutline.slice(1).map((p) => `L ${map(p)}`), 'Z'].join(' ')
        : '';
      const botY = (pat.height / 2) * sc;
      return (
        <g transform="translate(0, -4)">
          <path d={bodyD} fill="rgba(56,189,248,0.1)" stroke={COLORS.INTERSECT} strokeWidth="2" />
          {lapD && <path d={lapD} fill="rgba(249,115,22,0.16)" stroke={COLORS.BRANCH_ARC} strokeWidth="1.2" strokeDasharray="4 2" />}
          {pat.foldLines.map(([a, b], i) => (
            <line key={i} x1={(a.x - cx) * sc} y1={(a.y - cy) * sc} x2={(b.x - cx) * sc} y2={(b.y - cy) * sc} stroke={COLORS.PROJECTION} strokeWidth="0.6" opacity="0.55" />
          ))}
          {pat.seamLines.map(([a, b], i) => (
            <line key={`s-${i}`} x1={(a.x - cx) * sc} y1={(a.y - cy) * sc} x2={(b.x - cx) * sc} y2={(b.y - cy) * sc} stroke={COLORS.BRANCH_ARC} strokeWidth="1.3" strokeDasharray="3 2" />
          ))}
          <DimensionLine x1={(-pat.width / 2) * sc} y1={botY + 14} x2={(pat.width / 2) * sc} y2={botY + 14} label={`FLAT BLANK: ${pat.width.toFixed(1)}" × ${pat.height.toFixed(1)}"`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="o2r-lbl-pat" x={0} y={botY + 28} text={`TRIANGULATED OVAL-TO-ROUND (${ordCount} DIVS) • W/ ${lap.toFixed(2)}" LAP`} fontSize={6.8} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const ovalPts: Vec3[] = Array.from({ length: 32 }, (_, i) => {
        const pt = sampleObroundPoint(ovalL, ovalW, i / 32);
        return [pt.x, 0, pt.y];
      });
      const rawLines: { pts3: Vec3[]; closed?: boolean; stroke: string; strokeWidth?: number; opacity?: number }[] = [
        { pts3: ovalPts, closed: true, stroke: COLORS.HEADER, strokeWidth: 1.8 },
        { pts3: circleXZ(0, h, 0, roundD / 2, 32), closed: true, stroke: COLORS.BRANCH_ARC, strokeWidth: 1.8 },
      ];
      for (let i = 0; i < 12; i++) {
        const frac = i / 12;
        const bp = sampleObroundPoint(ovalL, ovalW, frac);
        const a = frac * Math.PI * 2;
        rawLines.push({ pts3: [[bp.x, 0, bp.y], [(roundD / 2) * Math.cos(a), h, (roundD / 2) * Math.sin(a)]], stroke: COLORS.PROJECTION, strokeWidth: 0.9, opacity: 0.7 });
      }
      return <Wireframe3D rawLines={rawLines} title="3D Oval-to-Round" subtitle={`Base ${ovalL.toFixed(1)}×${ovalW.toFixed(1)}" → Ø ${roundD.toFixed(1)}"`} />;
    }
    return null;
  },
};

/* ============================================================================
 * 6. CONICAL PIPE END CAP / POINTED WEATHER HOOD (Radial Line)
 * ============================================================================ */
export const ConicalCapModule: LayoutModule = {
  type: 'conical-cap',
  label: 'Conical Cap / Weather Hood',
  procedure: {
    method: 'Radial Line',
    authority: 'Neubecker (1922) / UFGS 23 07 00',
    standardReference: 'Full Cone Sector Blank with Lap Tab',
    steps: [
      { phase: 'Descriptive', title: 'Measure Insulated OD & Peak Height', description: 'Set base OD (Pipe OD + 2 × Insulation) and desired cone peak height H (standard weather shed pitch = 30°–45°).' },
      { phase: 'Development', title: 'Compute Slant Radius & Sector Angle', description: 'Slant length s = √(R² + H²); sector angle θ = 360° × (R / s). Verify arc length equals π × OD.' },
      { phase: 'Fabrication', title: 'Add Lap Tab & Roll to Apex', description: 'Add seam overlap tab along one radial edge, roll into a cone, and fasten with SS screws or rivets.' },
    ],
  },

  calculate: (params) => {
    const insul = Math.max(0, params.insulationThickness ?? 1.5);
    const baseOD = (params.mainDiameter || 6.625) + 2 * insul;
    const r = baseOD / 2;
    const h = Math.max(0.5, params.height || 4);
    const lap = Math.max(0, params.lap ?? 1.5);
    const slant = Math.sqrt(r * r + h * h);
    const sectorDeg = (360 * r) / slant;
    const chord = 2 * slant * Math.sin(((sectorDeg / 2) * Math.PI) / 180);

    return {
      results: [
        { label: 'Base Jacket OD', value: baseOD.toFixed(3), unit: 'in' },
        { label: 'Slant Radius (s)', value: slant.toFixed(3), unit: 'in' },
        { label: 'Sector Angle (θ)', value: sectorDeg.toFixed(2), unit: 'deg' },
        { label: 'Outer Chord Width', value: chord.toFixed(3), unit: 'in' },
        { label: 'Arc Perimeter (π·D)', value: (Math.PI * baseOD).toFixed(3), unit: 'in' },
        { label: 'Seam Lap Tab', value: lap.toFixed(3), unit: 'in' },
      ],
      ordinates: [],
      validation: { isFeasible: sectorDeg > 0 && sectorDeg < 360, metrics: [] },
    };
  },

  Inputs: ({ params, setParams, settings }) => (
    <div className="space-y-4 pb-10 animate-in fade-in">
      <div className="bg-slate-900 p-6 rounded-[36px] border border-white/5 shadow-2xl space-y-4">
        <div className="flex items-center gap-2 px-1">
          <Cone className="w-4 h-4 text-cyan-400" />
          <span className="text-[11px] font-black text-white uppercase tracking-widest">Conical Weather Hood Spec</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Pipe OD (in)</label>
            <NumericInput min={1} value={params.mainDiameter ?? 6.625} onChange={(v) => setParams({ ...params, mainDiameter: v })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Peak H (in)</label>
            <NumericInput min={0.5} value={params.height ?? 4} onChange={(v) => setParams({ ...params, height: v })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Insulation</label>
            <select value={params.insulationThickness ?? 1.5} onChange={(e) => setParams({ ...params, insulationThickness: parseFloat(e.target.value) })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none">
              {getInsulationThicknessOptions(params.insulationThickness ?? 1.5).map((v) => <option key={v} value={v}>{formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}</option>)}
            </select>
          </div>
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Seam Lap Tab</label>
          <select value={params.lap ?? 1.5} onChange={(e) => setParams({ ...params, lap: parseFloat(e.target.value) })} className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none">
            {getLapOptions(settings, params.lap ?? 1.5).map((v) => <option key={v} value={v}>{formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}</option>)}
          </select>
        </div>
      </div>
    </div>
  ),

  Renderer: ({ view, params }) => {
    const insul = Math.max(0, params.insulationThickness ?? 1.5);
    const baseOD = (params.mainDiameter || 6.625) + 2 * insul;
    const r = baseOD / 2;
    const h = Math.max(0.5, params.height || 4);
    const slant = Math.sqrt(r * r + h * h);
    const sectorDeg = (360 * r) / slant;
    const halfRad = ((sectorDeg / 2) * Math.PI) / 180;

    if (view === DraftView.ELEVATION || view === DraftView.PROFILE) {
      const sc = 90 / Math.max(baseOD, h + 4, 8);
      return (
        <g transform="translate(0, 26)">
          <path d={`M ${-r * sc} 0 L 0 ${-h * sc} L ${r * sc} 0 Z`} fill="rgba(249,115,22,0.14)" stroke={COLORS.BRANCH_ARC} strokeWidth="2.2" />
          <line x1={0} y1={8} x2={0} y2={-h * sc - 10} stroke={COLORS.AXIS} strokeWidth="0.9" strokeDasharray="5 3" />
          <DimensionLine x1={-r * sc} y1={14} x2={r * sc} y2={14} label={`Ø ${baseOD.toFixed(2)}"`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="ccap-lbl-1" x={0} y={30} text={`CONICAL CAP • s=${slant.toFixed(2)}" • θ=${sectorDeg.toFixed(1)}°`} fontSize={7.2} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      const sc = 78 / slant;
      const sr = slant * sc;
      const x1 = -sr * Math.sin(halfRad), y1 = sr * Math.cos(halfRad);
      const x2 = sr * Math.sin(halfRad), y2 = sr * Math.cos(halfRad);
      const largeArc = sectorDeg > 180 ? 1 : 0;
      const d = `M 0 0 L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${sr.toFixed(1)} ${sr.toFixed(1)} 0 ${largeArc} 0 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
      return (
        <g transform="translate(0, -14)">
          <path d={d} fill="rgba(56,189,248,0.12)" stroke={COLORS.INTERSECT} strokeWidth="2.2" />
          <circle cx={0} cy={0} r="2.2" fill={COLORS.BRANCH_ARC} />
          <DraftLabel id="ccap-lbl-pat" x={0} y={sr + 18} text={`SECTOR BLANK • s=${slant.toFixed(2)}" • θ=${sectorDeg.toFixed(1)}°`} fontSize={7.2} color={COLORS.TEXT_ORANGE} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const rawLines: { pts3: Vec3[]; closed?: boolean; stroke: string; strokeWidth?: number; opacity?: number }[] = [
        { pts3: circleXZ(0, 0, 0, r, 28), closed: true, stroke: COLORS.HEADER, strokeWidth: 1.9 },
      ];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        rawLines.push({ pts3: [[r * Math.cos(a), 0, r * Math.sin(a)], [0, h, 0]], stroke: COLORS.BRANCH_ARC, strokeWidth: 1.1, opacity: 0.78 });
      }
      return <Wireframe3D rawLines={rawLines} title="3D Conical Weather Hood" subtitle={`OD ${baseOD.toFixed(2)}" • H ${h.toFixed(2)}" • θ ${sectorDeg.toFixed(1)}°`} />;
    }
    return null;
  },
};

/* ============================================================================
 * 7. CYLINDER INTERSECTING SPHERE / DISHED HEAD
 * ============================================================================ */
export const PipeSphereModule: LayoutModule = {
  type: 'pipe-sphere',
  label: 'Nozzle on Sphere / Head',
  procedure: {
    method: 'Parallel Line',
    authority: 'Atkins / Kittredge (1896)',
    standardReference: 'Cylinder Intersecting Spherical Vessel Head',
    steps: [
      { phase: 'Descriptive', title: 'Determine Sphere OD, Nozzle OD & Offset', description: 'Set sphere diameter D_s, vertical nozzle OD D_n, and radial offset e from sphere apex.' },
      { phase: 'Projection', title: 'Calculate Exact Spherical Saddle Drop', description: 'For each station φ around the nozzle, r² = (e + R_n·cos φ)² + (R_n·sin φ)². Drop y(φ) = R_s − √(R_s² − r²).' },
      { phase: 'Development', title: 'Transfer Ordinates to π·D_n Stretchout', description: 'Plot ordinates downward from top straight collar edge, add lap tab, and roll onto nozzle.' },
    ],
  },

  calculate: (params) => {
    const insul = Math.max(0, params.insulationThickness ?? 1.5);
    const sphereOD = Math.max(12, (params.mainDiameter || 36) + 2 * insul);
    const nozzleOD = Math.max(2, (params.branchDiameter || 6.625) + 2 * insul);
    const rS = sphereOD / 2;
    const rN = nozzleOD / 2;
    const ecc = params.offset ?? 4.0;
    const lap = Math.max(0, params.lap ?? 2.0);
    const ordCount = params.ordinateCount || 12;
    const circ = Math.PI * nozzleOD;

    const ordinates = [];
    for (let i = 0; i <= ordCount; i++) {
      const phi = (i / ordCount) * Math.PI * 2;
      const x = ecc + rN * Math.cos(phi);
      const z = rN * Math.sin(phi);
      const rSq = x * x + z * z;
      const drop = rS * rS > rSq ? rS - Math.sqrt(rS * rS - rSq) : rS;
      ordinates.push({ index: i, label: i === ordCount ? '1' : `${i + 1}`, value: drop, chordValue: circ / ordCount });
    }

    return {
      results: [
        { label: 'Sphere OD', value: sphereOD.toFixed(3), unit: 'in' },
        { label: 'Nozzle OD', value: nozzleOD.toFixed(3), unit: 'in' },
        { label: 'Radial Offset (e)', value: ecc.toFixed(3), unit: 'in' },
        { label: 'Max Drop', value: Math.max(...ordinates.map((o) => o.value)).toFixed(3), unit: 'in' },
        { label: 'Min Drop', value: Math.min(...ordinates.map((o) => o.value)).toFixed(3), unit: 'in' },
        { label: 'Stretchout (+Lap)', value: (circ + lap).toFixed(3), unit: 'in' },
      ],
      ordinates,
      validation: { isFeasible: Math.abs(ecc) + rN <= rS, metrics: [] },
    };
  },

  Inputs: ({ params, setParams, settings }) => (
    <div className="space-y-4 pb-10 animate-in fade-in">
      <div className="bg-slate-900 p-6 rounded-[36px] border border-white/5 shadow-2xl space-y-4">
        <div className="flex items-center gap-2 px-1">
          <CircleDot className="w-4 h-4 text-rose-400" />
          <span className="text-[11px] font-black text-white uppercase tracking-widest">Nozzle on Sphere Spec</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Sphere OD (in)</label>
            <NumericInput min={12} value={params.mainDiameter ?? 36} onChange={(v) => setParams({ ...params, mainDiameter: v })} className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Nozzle OD (in)</label>
            <NumericInput min={2} value={params.branchDiameter ?? 6.625} onChange={(v) => setParams({ ...params, branchDiameter: v })} className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Radial Offset e (in)</label>
            <NumericInput value={params.offset ?? 4} onChange={(v) => setParams({ ...params, offset: v })} className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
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

  Renderer: ({ view, params, ordinates }) => {
    const insul = Math.max(0, params.insulationThickness ?? 1.5);
    const sphereOD = Math.max(12, (params.mainDiameter || 36) + 2 * insul);
    const nozzleOD = Math.max(2, (params.branchDiameter || 6.625) + 2 * insul);
    const rS = sphereOD / 2;
    const rN = nozzleOD / 2;
    const ecc = params.offset ?? 4.0;
    const lap = Math.max(0, params.lap ?? 2.0);
    const sc = 86 / rS;

    if (view === DraftView.ELEVATION || view === DraftView.PROFILE) {
      const sRS = rS * sc;
      const xL = (ecc - rN) * sc;
      const xR = (ecc + rN) * sc;
      const yAt = (xPx: number) => 20 - Math.sqrt(Math.max(0, sRS * sRS - xPx * xPx));
      const topY = 20 - sRS - 28;
      const saddleArc = Array.from({ length: 17 }, (_, i) => {
        const x = xR - (i / 16) * (xR - xL);
        return `L ${x.toFixed(1)} ${yAt(x).toFixed(1)}`;
      }).join(' ');
      return (
        <g transform="translate(0, 34)">
          <path d={`M ${-sRS} 20 A ${sRS} ${sRS} 0 0 1 ${sRS} 20`} fill="rgba(148,163,184,0.12)" stroke={COLORS.HEADER} strokeWidth="2" />
          <path d={`M ${xL.toFixed(1)} ${topY.toFixed(1)} L ${xR.toFixed(1)} ${topY.toFixed(1)} ${saddleArc} Z`} fill="rgba(249,115,22,0.16)" stroke={COLORS.BRANCH_ARC} strokeWidth="2" />
          <DraftLabel id="sph-lbl-1" x={0} y={36} text={`SPHERE Ø ${sphereOD.toFixed(1)}" • NOZZLE Ø ${nozzleOD.toFixed(1)}" • e=${ecc.toFixed(1)}"`} fontSize={7.2} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      const circ = Math.PI * nozzleOD;
      const totalStretch = circ + lap;
      const maxD = Math.max(...ordinates.map((o) => o.value), 1);
      const collar = Math.max(maxD * 0.55, 2.5);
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
                <DraftLabel id={`sph-st-${i}`} x={pt.x} y={topY - 6} text={ordinates[i]?.label || `${i + 1}`} fontSize={6.2} color={COLORS.TEXT_CYAN} textAnchor="middle" />
              )}
            </g>
          ))}
          <path d={pts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ')} fill="none" stroke={COLORS.INTERSECT} strokeWidth="2.4" />
          <DimensionLine x1={sx} y1={topY + totalH * pxPerIn + 14} x2={sx + circW} y2={topY + totalH * pxPerIn + 14} label={`π·D: ${circ.toFixed(2)}" (1:1)`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="sph-lbl-pat" x={0} y={topY + totalH * pxPerIn + 28} text={`NOZZLE SADDLE PATTERN • W/ LAP ${totalStretch.toFixed(2)}"`} fontSize={6.8} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const rawLines: { pts3: Vec3[]; closed?: boolean; stroke: string; strokeWidth?: number; opacity?: number }[] = [
        { pts3: circleXZ(0, 0, 0, rS, 28), closed: true, stroke: COLORS.HEADER, strokeWidth: 1.4, opacity: 0.6 },
        { pts3: circleXZ(ecc, rS * 1.15, 0, rN, 24), closed: true, stroke: COLORS.BRANCH_ARC, strokeWidth: 1.9 },
      ];
      return <Wireframe3D rawLines={rawLines} title="3D Nozzle on Sphere" subtitle={`Sphere Ø ${sphereOD.toFixed(1)}" • Nozzle Ø ${nozzleOD.toFixed(1)}"`} />;
    }
    return null;
  },
};
