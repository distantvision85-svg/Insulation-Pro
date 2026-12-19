import { formatLapOption, getFlangeWidthOptions, getLapOptions } from '../../../utils/units';
import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { DraftView } from '../../../types';
import { MetalSheet, DimensionLine, DraftLabel, Wireframe3D } from '../DraftingPrimitives';
import { circleXZ, Vec3 } from '../../../utils/wireframe3d';
import { DRAFTING_DATABASE } from '../DraftingDatabase';
import NumericInput from '../../../components/NumericInput';
import { Ruler, Layers } from 'lucide-react';

const COLORS = {
  HEADER: "#cbd5e1",
  BRANCH_ARC: "#f97316",
  INTERSECT: "#f43f5e",
  PROJECTION: "#38bdf8",
  TEXT_ORANGE: "#f97316",
  TEXT_CYAN: "#38bdf8",
  DIM: "#94a3b8",
  AXIS: "rgba(255, 255, 255, 0.25)",
};

function resolveConeDims(params: any) {
  const insul = params.insulationThickness ?? 1.5;
  const pipeOD = params.branchDiameter || params.mainDiameter || 6.625;
  // Default bevel endcap tapers from insulated jacket OD down to bare pipe OD
  const rawD1 = params.mainDiameter && params.branchDiameter && params.mainDiameter > params.branchDiameter
    ? params.mainDiameter
    : pipeOD + insul * 2;
  const rawD2 = params.branchDiameter && params.mainDiameter && params.mainDiameter > params.branchDiameter
    ? params.branchDiameter
    : pipeOD;
  const h = params.height || Math.max(insul, 1.5);
  return { d1: rawD1, d2: rawD2, h, insul };
}

export const ConeModule: LayoutModule = {
  type: 'cone',
  label: 'Conical Bevel / Endcap',
  procedure: DRAFTING_DATABASE['cone'],

  calculate: (params) => {
    const { d1, d2, h } = resolveConeDims(params);
    const bead = params.beadCrimpAllowance ?? 0.5;
    const lap = params.lap ?? 2;

    const r1 = d1 / 2;
    const r2 = d2 / 2;
    const deltaR = r1 - r2;
    const slant = Math.sqrt(h * h + deltaR * deltaR);

    const largeR = deltaR > 0.001 ? (r1 * slant) / deltaR : 0;
    const smallR = Math.max(0, largeR - slant);

    const circ = Math.PI * d1;
    const patternAngle = largeR > 0 ? (circ / largeR) * (180 / Math.PI) : 0;
    const lapAngle = largeR > 0 ? (lap / largeR) * (180 / Math.PI) : 0;
    const totalAngleDeg = patternAngle + lapAngle;
    // For angles > 180°, step off half-arc chord twice with trammels
    const chordAngleDeg = totalAngleDeg > 180 ? totalAngleDeg / 2 : totalAngleDeg;
    const chordAngleRad = (chordAngleDeg * Math.PI) / 180;
    const outerRadius = largeR + bead;
    const outerChord = 2 * outerRadius * Math.sin(chordAngleRad / 2);
    const innerChord = 2 * smallR * Math.sin(chordAngleRad / 2);
    const chordSuffix = totalAngleDeg > 180 ? ' (½ Arc ×2)' : '';

    const innerCirc = Math.PI * d2;

    return {
      results: [
        { label: 'Outer Arc (π·D1)', value: circ.toFixed(3), unit: 'in' },
        { label: 'Inner Arc (π·D2)', value: innerCirc.toFixed(3), unit: 'in' },
        { label: 'True Slant Height', value: slant.toFixed(3), unit: 'in' },
        { label: 'Pattern Radius (R)', value: outerRadius.toFixed(3), unit: 'in' },
        { label: 'Pattern Radius (r)', value: smallR.toFixed(3), unit: 'in' },
        { label: 'Radial Arc Angle', value: totalAngleDeg.toFixed(1), unit: 'deg' },
        { label: `Outer Chord${chordSuffix}`, value: outerChord.toFixed(3), unit: 'in' },
        { label: `Inner Chord${chordSuffix}`, value: innerChord.toFixed(3), unit: 'in' }
      ],
      ordinates: [],
      validation: {
        isFeasible: r1 > r2,
        metrics: r1 <= r2
          ? [{ id: 'cone', label: 'Taper', status: 'fail', message: 'Base OD must be larger than Top OD.' }]
          : []
      }
    };
  },

  Inputs: ({ params, setParams, settings }) => {
    const { d1, d2, h } = resolveConeDims(params);
    return (
      <div className="space-y-6 pb-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="bg-slate-900 p-6 rounded-[40px] border border-white/5 shadow-2xl space-y-6">
          <div className="flex items-center gap-2 px-1">
            <Ruler className="w-4 h-4 text-indigo-400" />
            <label className="text-[11px] font-black text-white uppercase tracking-widest">Conical Dimensions</label>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-[11px] font-black text-slate-500 uppercase ml-2">Base OD (Insulated)</label>
              <NumericInput
                min={0.5}
                value={Number(d1.toFixed(3))}
                onChange={v => setParams({ ...params, mainDiameter: v, branchDiameter: d2 })}
                className="w-full bg-slate-800 p-4 rounded-2xl font-black text-white border border-white/5 outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="text-[11px] font-black text-slate-500 uppercase ml-2">Top OD (Pipe)</label>
              <NumericInput
                min={0}
                value={Number(d2.toFixed(3))}
                onChange={v => setParams({ ...params, mainDiameter: d1, branchDiameter: v })}
                className="w-full bg-slate-800 p-4 rounded-2xl font-black text-white border border-white/5 outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-[11px] font-black text-slate-500 uppercase ml-2">Vertical Height (in)</label>
              <NumericInput
                min={0.25}
                value={h}
                onChange={v => setParams({ ...params, height: v })}
                className="w-full bg-slate-800 p-4 rounded-2xl font-black text-white border border-white/5 outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="text-[11px] font-black text-slate-500 uppercase ml-2">Bead / Flange</label>
              <select
                value={params.beadCrimpAllowance ?? 0.5}
                onChange={e => setParams({ ...params, beadCrimpAllowance: parseFloat(e.target.value) })}
                className="w-full bg-slate-800 p-4 rounded-2xl font-black text-white border border-white/5 outline-none"
              >
                {getFlangeWidthOptions(params.beadCrimpAllowance ?? 0.5, true).map(v => (
                  <option key={v} value={v}>
                    {formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="bg-slate-900 p-6 rounded-[40px] border border-white/5 shadow-2xl space-y-6">
          <div className="flex items-center gap-2 px-1">
            <Layers className="w-4 h-4 text-cyan-400" />
            <h4 className="text-[11px] font-black text-white uppercase tracking-widest">Fabrication Spec</h4>
          </div>
          <div className="space-y-2">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-2">Vertical Seam Lap</label>
            <select
              value={params.lap ?? settings?.defaultLap ?? 2.0}
              onChange={e => setParams({ ...params, lap: parseFloat(e.target.value) })}
              className="w-full bg-slate-800 p-4 rounded-2xl font-black text-white border border-white/5 outline-none"
            >
              {getLapOptions(settings, params.lap ?? settings?.defaultLap ?? 2.0).map(v => <option key={v} value={v}>{formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)} Overlap</option>)}
            </select>
          </div>
        </div>
      </div>
    );
  },

  Renderer: ({ view, params }) => {
    const { d1, d2, h } = resolveConeDims(params);
    const beadAmt = params.beadCrimpAllowance ?? 0.5;
    const lapAmt = params.lap ?? 2;

    const scale = 110 / Math.max(d1, h, 10);
    const r1 = (d1 / 2) * scale;
    const r2 = (d2 / 2) * scale;
    const sh = h * scale;

    const deltaR = (d1 - d2) / 2;
    const slant = Math.sqrt(h * h + deltaR * deltaR);
    const largeR = deltaR > 0.001 ? ((d1 / 2) * slant) / deltaR : 1;
    const smallR = Math.max(0, largeR - slant);
    const pAngle = Math.min(359, ((Math.PI * d1) / largeR) * (180 / Math.PI));
    const lAngle = Math.min(359 - pAngle, (lapAmt / largeR) * (180 / Math.PI));

    const patScale = 100 / Math.max(largeR + beadAmt, 1);
    const sLargeR = largeR * patScale;
    const sSmallR = smallR * patScale;
    const sBead = beadAmt * patScale;

    if (view === DraftView.ELEVATION) {
      return (
        <g transform="translate(0, 30)">
          <line x1="-90" y1="0" x2="90" y2="0" stroke={COLORS.AXIS} strokeWidth="0.8" strokeDasharray="5 5" />
          <MetalSheet d={`M ${-r1} 0 L ${r1} 0 L ${r2} ${-sh} L ${-r2} ${-sh} Z`} />
          <DimensionLine x1={-r1} y1={16} x2={r1} y2={16} label={`D1: ${d1.toFixed(2)}"`} />
          <DimensionLine x1={-r2} y1={-sh - 14} x2={r2} y2={-sh - 14} label={`D2: ${d2.toFixed(2)}"`} />
          <DraftLabel id="cone-elev-slant" x={(r1 + r2) / 2 + 16} y={-sh / 2} text={`L: ${slant.toFixed(2)}"`} color={COLORS.TEXT_CYAN} fontSize={7.2} />
          <DraftLabel id="cone-elev-title" x={0} y={42} text="Conical Elevation" fontSize={8.5} className="uppercase tracking-[0.18em]" />
        </g>
      );
    }

    if (view === DraftView.PROFILE) {
      return (
        <g transform="translate(0, 0)">
          <circle cx={0} cy={0} r={r1} fill="none" stroke={COLORS.HEADER} strokeWidth="2" />
          <circle cx={0} cy={0} r={r2} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="2" strokeDasharray="4 2" />
          <line x1={-r1 - 15} y1={0} x2={r1 + 15} y2={0} stroke={COLORS.AXIS} strokeWidth="0.8" />
          <line x1={0} y1={-r1 - 15} x2={0} y2={r1 + 15} stroke={COLORS.AXIS} strokeWidth="0.8" />
          <DraftLabel id="cone-plan-title" x={0} y={r1 + 22} text="Top Plan View" fontSize={8.5} className="uppercase tracking-[0.18em]" />
          <DraftLabel id="cone-plan-sub" x={0} y={r1 + 37} text={`Outer Ø ${d1.toFixed(2)}" • Inner Ø ${d2.toFixed(2)}" • H=${h.toFixed(2)}"`} color={COLORS.TEXT_CYAN} fontSize={7.2} />
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const botRing = circleXZ(0, 0, 0, d1 / 2, 24);
      const midRing = circleXZ(0, h / 2, 0, (d1 + d2) / 4, 24);
      const topRing = circleXZ(0, h, 0, d2 / 2, 24);
      const rawLines: { pts3: Vec3[]; closed?: boolean; stroke: string; strokeWidth?: number; dash?: string; opacity?: number }[] = [
        { pts3: botRing, closed: true, stroke: COLORS.HEADER, strokeWidth: 1.8 },
        { pts3: midRing, closed: true, stroke: COLORS.PROJECTION, strokeWidth: 0.9, dash: '3 2', opacity: 0.55 },
        { pts3: topRing, closed: true, stroke: COLORS.BRANCH_ARC, strokeWidth: 1.8 },
        { pts3: [[0, -h * 0.15, 0], [0, h * 1.15, 0]], stroke: COLORS.AXIS, strokeWidth: 0.8, dash: '5 3' },
      ];
      for (let i = 0; i < 12; i++) {
        const idx = i * 2;
        rawLines.push({ pts3: [botRing[idx], topRing[idx]], stroke: COLORS.PROJECTION, strokeWidth: 0.9, opacity: 0.7 });
      }
      return (
        <Wireframe3D
          rawLines={rawLines}
          title="3D Cone / Bevel Wireframe"
          subtitle={`Outer Ø ${d1.toFixed(2)}" (πD1=${(Math.PI * d1).toFixed(2)}") • Inner Ø ${d2.toFixed(2)}" (πD2=${(Math.PI * d2).toFixed(2)}") • H=${h.toFixed(2)}"`}
        />
      );
    }

    if (view === DraftView.PATTERN) {
      const totalAngle = Math.min(359, pAngle + lAngle);
      const largeArcFlag = totalAngle > 180 ? 1 : 0;
      const radStart = ((-90 - totalAngle / 2) * Math.PI) / 180;
      const radEnd = ((-90 + totalAngle / 2) * Math.PI) / 180;
      const radLap = ((-90 + totalAngle / 2 - lAngle) * Math.PI) / 180;

      const outerR = sLargeR + sBead;
      const x1 = outerR * Math.cos(radStart), y1 = outerR * Math.sin(radStart);
      const x2 = outerR * Math.cos(radEnd), y2 = outerR * Math.sin(radEnd);
      const x3 = sSmallR * Math.cos(radEnd), y3 = sSmallR * Math.sin(radEnd);
      const x4 = sSmallR * Math.cos(radStart), y4 = sSmallR * Math.sin(radStart);

      return (
        <g transform="translate(0, 40)">
          <path
            d={`M ${x1} ${y1} A ${outerR} ${outerR} 0 ${largeArcFlag} 1 ${x2} ${y2} L ${x3} ${y3} A ${sSmallR} ${sSmallR} 0 ${largeArcFlag} 0 ${x4} ${y4} Z`}
            fill="rgba(6,182,212,0.08)"
            stroke={COLORS.INTERSECT}
            strokeWidth="2.5"
            filter="url(#glow)"
          />
          <path
            d={`M ${sLargeR * Math.cos(radStart)} ${sLargeR * Math.sin(radStart)} A ${sLargeR} ${sLargeR} 0 ${largeArcFlag} 1 ${sLargeR * Math.cos(radEnd)} ${sLargeR * Math.sin(radEnd)}`}
            fill="none"
            stroke="#10b981"
            strokeWidth="1"
            strokeDasharray="4 2"
          />
          <line
            x1={outerR * Math.cos(radLap)}
            y1={outerR * Math.sin(radLap)}
            x2={sSmallR * Math.cos(radLap)}
            y2={sSmallR * Math.sin(radLap)}
            stroke="#3b82f6"
            strokeWidth="1"
            strokeDasharray="6 3"
          />
          <DimensionLine id="cone-pat-radius" x1={0} y1={0} x2={x1} y2={y1} label={`R: ${(largeR + beadAmt).toFixed(2)}"`} />
          {beadAmt > 0 && (
            <DraftLabel id="cone-pat-bead" x={0} y={-sLargeR - sBead / 2} text="BEAD" color="#10b981" fontSize={6.5} />
          )}
          {lAngle > 1 && (
            <DraftLabel
              id="cone-pat-lap"
              x={((outerR + sSmallR) / 2) * Math.cos((radLap + radEnd) / 2)}
              y={((outerR + sSmallR) / 2) * Math.sin((radLap + radEnd) / 2)}
              text="LAP"
              color={COLORS.TEXT_ORANGE}
              fontSize={6.5}
            />
          )}
          <DraftLabel
            id="cone-pat-arcs"
            x={0}
            y={Math.max(y1, y2, sSmallR, 30) + 20}
            text={`OUTER ARC (π·D1): ${(Math.PI * d1).toFixed(2)}" • INNER ARC (π·D2): ${(Math.PI * d2).toFixed(2)}"`}
            color={COLORS.TEXT_ORANGE}
            fontSize={7.8}
            className="uppercase tracking-[0.1em]"
          />
          <DraftLabel
            id="cone-pat-dims"
            x={0}
            y={Math.max(y1, y2, sSmallR, 30) + 35}
            text={`R=${(largeR + beadAmt).toFixed(2)}" • r=${smallR.toFixed(2)}" • θ=${totalAngle.toFixed(1)}° • Lap=${lapAmt.toFixed(1)}"`}
            fontSize={7.2}
          />
        </g>
      );
    }

    return null;
  }
};