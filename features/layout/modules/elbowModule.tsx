import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { DraftView } from '../../../types';
import { DraftLabel, DimensionLine, MetalSheet, CenterPunch, Wireframe3D } from '../DraftingPrimitives';
import { Vec3 } from '../../../utils/wireframe3d';
import { DRAFTING_DATABASE } from '../DraftingDatabase';
import { PIPE_SIZES } from '../../../constants';
import { parseNominalInches } from '../../../utils/units';
import NumericInput from '../../../components/NumericInput';
import { Ruler, ChevronDown } from 'lucide-react';

const COLORS = {
  HEADER: "#cbd5e1",
  BRANCH_ARC: "#f97316",
  INTERSECT: "#f43f5e",
  PROJECTION: "#38bdf8",
  TEXT_ORANGE: "#f97316",
  TEXT_CYAN: "#38bdf8",
  DIM: "#cbd5e1",
  PIPE_CORE: "#334155",
  AXIS: "rgba(255, 255, 255, 0.25)",
};

function computeClr(params: any): number {
  const npsInches = parseNominalInches(params.nominal);
  const mode = params.radiusType || 'LR';
  if (mode === 'Custom' && params.radius && params.radius > 0) {
    return params.radius;
  }
  if (mode === 'SR') {
    return npsInches * 1.0;
  }
  return npsInches * 1.5;
}

export const ElbowModule: LayoutModule = {
  type: 'gored-elbow',
  label: 'Industrial Gored Elbow',
  procedure: DRAFTING_DATABASE['gored-elbow'],

  calculate: (params) => {
    const npsOD = params.mainDiameter || 6.625;
    const insulThick = params.insulationThickness ?? 1.5;
    const finishedOD = npsOD + (2 * insulThick);
    const pipeRadius = finishedOD / 2;

    const angle = params.angle || 90;
    const nPieces = Math.max(2, params.numPieces || 4);
    const clr = computeClr(params);
    const lap = params.lap ?? 2.0;
    const bead = params.beadCrimpAllowance ?? 0.5;

    // Miter Angle = Total Angle / (2 * (N - 1))
    const miterAngleDeg = angle / (2 * (nPieces - 1));
    const miterAngleRad = (miterAngleDeg * Math.PI) / 180;
    const tanMiter = Math.tan(miterAngleRad);

    const circumference = finishedOD * Math.PI;
    const ordCount = params.ordinateCount || 24;

    const centerlineWidth = 2 * clr * tanMiter;
    const divStep = circumference / ordCount;
    const ordinates = [];

    for (let i = 0; i <= ordCount; i++) {
      const phiDeg = (i * 360) / ordCount;
      const phiRad = (phiDeg * Math.PI) / 180;
      const deviation = 2 * pipeRadius * Math.cos(phiRad) * tanMiter;
      const fullWidth = Math.max(0, centerlineWidth + deviation);

      ordinates.push({
        index: i,
        label: `${i}`,
        value: fullWidth + bead,
        phi: phiRad,
        chordValue: divStep
      });
    }

    const heelWidth = ordinates[0].value;
    const endGoreHeel = ((heelWidth - bead) / 2) + bead;
    const throatWidth = ordinates[Math.floor(ordCount / 2)].value;

    return {
      results: [
        { label: 'Elbow Centerline Rad', value: clr.toFixed(3), unit: 'in' },
        { label: 'Full Gore Heel', value: heelWidth.toFixed(3), unit: 'in' },
        { label: 'End Gore Heel (½)', value: endGoreHeel.toFixed(3), unit: 'in' },
        { label: 'Full Gore Throat', value: throatWidth.toFixed(3), unit: 'in' },
        { label: 'Miter Angle', value: miterAngleDeg.toFixed(2), unit: 'deg' },
        { label: 'Division Step', value: divStep.toFixed(3), unit: 'in' },
        { label: 'Stretchout (+Lap)', value: (circumference + lap).toFixed(3), unit: 'in' }
      ],
      ordinates,
      validation: {
        isFeasible: clr > pipeRadius,
        metrics: clr <= pipeRadius
          ? [{ id: 'clr', label: 'Throat Clearance', status: 'fail', message: 'Centerline radius must exceed insulated pipe radius.' }]
          : []
      }
    };
  },

  Inputs: ({ params, setParams, pipeSpecs, onPipeSpecsChange }) => {
    const radiusType = params.radiusType || 'LR';
    const npsInches = parseNominalInches(pipeSpecs.nominal);

    return (
      <div className="space-y-3 pb-24 animate-in fade-in duration-500">
        <div className="bg-slate-900/80 backdrop-blur-md rounded-[32px] p-5 border border-white/5 shadow-2xl space-y-4">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <Ruler className="w-3 h-3 text-indigo-400" />
              <span className="text-[9px] font-black text-white uppercase tracking-widest">Sweep Geometry</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Pipe Size</label>
              <div className="relative">
                <select
                  value={pipeSpecs.nominal}
                  onChange={e => {
                    const size = PIPE_SIZES.find(s => s.nominal === e.target.value);
                    onPipeSpecsChange({ nominal: e.target.value });
                    if (size) {
                      setParams({ ...params, nominal: size.nominal, mainDiameter: size.ips });
                    }
                  }}
                  className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[10px] font-black text-white border border-white/5 outline-none appearance-none focus:border-indigo-500"
                >
                  {PIPE_SIZES.filter(s => s.ips > 0).map(s => <option key={s.nominal} value={s.nominal}>{s.nominal}" NPS</option>)}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-500 pointer-events-none" />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Gore Count</label>
              <select
                value={params.numPieces || 4}
                onChange={e => setParams({ ...params, numPieces: parseInt(e.target.value, 10) })}
                className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[10px] font-black text-white border border-white/5 outline-none"
              >
                {[2, 3, 4, 5, 6, 7, 8].map(v => <option key={v} value={v}>{v} Pieces</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Total Angle</label>
              <select value={params.angle || 90} onChange={e => setParams({ ...params, angle: parseInt(e.target.value, 10) })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[10px] font-black text-white border border-white/5 outline-none">
                {[30, 45, 60, 90].map(v => <option key={v} value={v}>{v}°</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Insulation</label>
              <select value={params.insulationThickness ?? 1.5} onChange={e => setParams({ ...params, insulationThickness: parseFloat(e.target.value) })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[10px] font-black text-white border border-white/5 outline-none">
                {[0.5, 1, 1.5, 2, 2.5, 3, 4].map(v => <option key={v} value={v}>{v.toFixed(1)}"</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Radius</label>
              <select
                value={radiusType}
                onChange={e => {
                  const nextType = e.target.value as 'LR' | 'SR' | 'Custom';
                  setParams({
                    ...params,
                    radiusType: nextType,
                    radius: nextType === 'Custom' ? (params.radius || npsInches * 1.5) : undefined
                  });
                }}
                className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[10px] font-black text-white border border-white/5 outline-none"
              >
                <option value="LR">Long (1.5×NPS)</option>
                <option value="SR">Short (1.0×NPS)</option>
                <option value="Custom">Custom</option>
              </select>
            </div>
          </div>

          {radiusType === 'Custom' && (
            <div className="space-y-1">
              <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Custom Centerline Radius (in)</label>
              <NumericInput
                min={0.5}
                value={params.radius ?? npsInches * 1.5}
                onChange={v => setParams({ ...params, radius: v })}
                className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/10 outline-none"
              />
            </div>
          )}
        </div>
      </div>
    );
  },

  Renderer: ({ view, params, ordinates }) => {
    const npsOD = params.mainDiameter || 6.625;
    const insul = params.insulationThickness ?? 1.5;
    const finishedOD = npsOD + (2 * insul);
    const pipeR = finishedOD / 2;
    const clr = computeClr(params);
    const numPieces = Math.max(2, params.numPieces || 4);
    const totalAngle = params.angle || 90;

    const boundingBox = clr + pipeR + 20;
    const scale = 110 / Math.max(boundingBox, 1);

    const miterAngle = totalAngle / (2 * (numPieces - 1));
    const rIn = Math.max(2, (clr - pipeR) * scale);
    const rOut = (clr + pipeR) * scale;
    const rCenter = clr * scale;

    // Boundaries array has length numPieces + 1: [0, miter, 3*miter, ..., totalAngle]
    const boundaries = [0];
    let accum = miterAngle;
    boundaries.push(accum);
    for (let i = 1; i < numPieces - 1; i++) {
      accum += miterAngle * 2;
      boundaries.push(accum);
    }
    boundaries.push(totalAngle);

    if (view === DraftView.ELEVATION) {
      const miter1Rad = (boundaries[1] * Math.PI) / 180;
      const profR = (rOut - rIn) / 2;
      const profCx = (rIn + rOut) / 2;
      return (
        <g transform={`translate(${-rCenter / 2}, ${rCenter / 2 - 12})`}>
          <line x1={0} y1={0} x2={rOut + 20} y2={0} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="10 5" />
          <line x1={0} y1={0} x2={0} y2={-rOut - 20} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="10 5" />
          <path
            d={`M ${rCenter} 0 A ${rCenter} ${rCenter} 0 0 0 ${rCenter * Math.cos((totalAngle * Math.PI) / 180)} ${-rCenter * Math.sin((totalAngle * Math.PI) / 180)}`}
            fill="none"
            stroke={COLORS.PROJECTION}
            strokeWidth="0.9"
            strokeDasharray="4 3"
          />

          {/* End Profile Semicircle & Projection Lines to First Miter */}
          <path d={`M ${rIn} 0 A ${profR} ${profR} 0 0 0 ${rOut} 0`} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="1.6" />
          {Array.from({ length: 7 }).map((_, idx) => {
            const ang = (idx / 6) * Math.PI;
            const px = profCx - profR * Math.cos(ang);
            const py = profR * Math.sin(ang);
            const my = -px * Math.tan(miter1Rad);
            return (
              <g key={`elb-prof-${idx}`}>
                <line x1={px} y1={py} x2={px} y2={my} stroke={COLORS.PROJECTION} strokeWidth="0.7" strokeDasharray="3 2" opacity={0.75} />
                <circle cx={px} cy={my} r="1.6" fill={COLORS.TEXT_ORANGE} />
                <text x={px} y={py + 8} fontSize="6.5" fill={COLORS.TEXT_ORANGE} fontWeight="bold" textAnchor="middle">{idx + 1}</text>
              </g>
            );
          })}

          {Array.from({ length: numPieces }).map((_, i) => {
            const startAng = boundaries[i];
            const endAng = boundaries[i + 1];

            const startRad = (startAng * Math.PI) / 180;
            const endRad = (endAng * Math.PI) / 180;

            const p1 = { x: rIn * Math.cos(startRad), y: -rIn * Math.sin(startRad) };
            const p2 = { x: rOut * Math.cos(startRad), y: -rOut * Math.sin(startRad) };
            const p3 = { x: rOut * Math.cos(endRad), y: -rOut * Math.sin(endRad) };
            const p4 = { x: rIn * Math.cos(endRad), y: -rIn * Math.sin(endRad) };

            const isCenter = i > 0 && i < numPieces - 1;

            return (
              <g key={i}>
                <path
                  d={`M ${p1.x} ${p1.y} L ${p2.x} ${p2.y} L ${p3.x} ${p3.y} L ${p4.x} ${p4.y} Z`}
                  fill={isCenter ? "rgba(249, 115, 22, 0.14)" : "rgba(148, 163, 184, 0.14)"}
                  stroke={isCenter ? COLORS.BRANCH_ARC : COLORS.HEADER}
                  strokeWidth="1.6"
                />
                {isCenter && (
                  <CenterPunch x={(p1.x + p3.x) / 2} y={(p1.y + p3.y) / 2} color={COLORS.TEXT_ORANGE} />
                )}
              </g>
            );
          })}

          <DraftLabel id="elbow-lbl-elev" x={rCenter * 0.55} y={-rCenter * 0.85} text={`${numPieces}-PC ${totalAngle}° • CLR ${clr.toFixed(1)}"`} fontSize={8} color={COLORS.TEXT_ORANGE} />
        </g>
      );
    }

    if (view === DraftView.PROFILE) {
      const sR = pipeR * scale * 1.5;
      return (
        <g transform="translate(0, 0)">
          <circle cx={0} cy={0} r={sR} fill="none" stroke={COLORS.HEADER} strokeWidth="2" />
          <line x1={-sR - 20} y1={0} x2={sR + 20} y2={0} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="10 5" />
          <line x1={0} y1={-sR - 20} x2={0} y2={sR + 20} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="10 5" />
          {ordinates.map((o: any, i: number) => {
            if (i % 6 !== 0) return null;
            const px = sR * Math.cos(o.phi);
            const py = sR * Math.sin(o.phi);
            return (
              <g key={i}>
                <line x1={0} y1={0} x2={px} y2={py} stroke={COLORS.PROJECTION} strokeWidth="0.5" />
                <text x={px * 1.22} y={py * 1.22} fontSize="8" fill={COLORS.TEXT_CYAN} textAnchor="middle" alignmentBaseline="middle">#{o.label}</text>
              </g>
            );
          })}
          <DraftLabel id="elbow-lbl-1" x={0} y={sR + 26} text="Profile View" fontSize={10} color={COLORS.HEADER} textAnchor="middle" className="uppercase tracking-[0.2em]" />
          <DraftLabel id="elbow-lbl-2" x={0} y={sR + 38} text={`Jacket OD ${finishedOD.toFixed(2)}" • CLR ${clr.toFixed(2)}"`} fontSize={7.5} color={COLORS.TEXT_CYAN} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      const totalWidth = 260;
      const lapAmt = Math.max(0, params.lap ?? 1.5);
      const circ = Math.PI * finishedOD;
      const totalStretch = circ + lapAmt;
      const circWidth = totalStretch > 0 ? totalWidth * (circ / totalStretch) : totalWidth;
      const lapPx = totalWidth - circWidth;
      const startX = -totalWidth / 2;
      const sheetHeight = 140;
      const maxVal = Math.max(...ordinates.map(o => o.value), 1);
      const pScale = (sheetHeight * 0.72) / maxVal;
      const ordLen = Math.max(ordinates.length - 1, 1);
      const quarter = Math.max(1, Math.round(ordLen / 4));
      const step = Math.max(1, Math.floor(ordLen / 12));

      return (
        <g transform="translate(0, 14)">
          <MetalSheet d={`M ${startX} ${-sheetHeight / 2} L ${startX + totalWidth} ${-sheetHeight / 2} L ${startX + totalWidth} ${sheetHeight / 2} L ${startX} ${sheetHeight / 2} Z`} />

          {lapPx > 1 && (
            <>
              <rect x={startX + circWidth} y={-sheetHeight / 2} width={lapPx} height={sheetHeight} fill="rgba(249,115,22,0.12)" />
              <line x1={startX + circWidth} y1={-sheetHeight / 2} x2={startX + circWidth} y2={sheetHeight / 2} stroke={COLORS.BRANCH_ARC} strokeWidth="1.2" strokeDasharray="4 2" />
              <DraftLabel id="elbow-lbl-lap" x={startX + circWidth + lapPx / 2} y={0} text="LAP" fontSize={7} color={COLORS.TEXT_ORANGE} textAnchor="middle" />
            </>
          )}

          {ordinates.map((o, i) => {
            if (i % step !== 0 && i !== ordLen) return null;
            const x = startX + (i / ordLen) * circWidth;
            const h = o.value * pScale;
            const cycle = i % ordLen;
            let qNum = 1;
            if (cycle <= quarter) qNum = cycle + 1;
            else if (cycle <= quarter * 2) qNum = (quarter * 2 - cycle) + 1;
            else if (cycle <= quarter * 3) qNum = (cycle - quarter * 2) + 1;
            else qNum = (ordLen - cycle) + 1;
            return (
              <g key={`elb-ord-${i}`}>
                <line x1={x} y1={-sheetHeight / 2} x2={x} y2={sheetHeight / 2} stroke={COLORS.PROJECTION} strokeWidth="0.6" opacity={0.45} />
                <line x1={x - 2.5} y1={-h / 2} x2={x + 2.5} y2={-h / 2} stroke={COLORS.TEXT_ORANGE} strokeWidth="1.6" />
                <line x1={x - 2.5} y1={h / 2} x2={x + 2.5} y2={h / 2} stroke={COLORS.TEXT_ORANGE} strokeWidth="1.6" />
                <text x={x} y={sheetHeight / 2 + 10} fontSize="7" fill={COLORS.TEXT_CYAN} fontWeight="bold" textAnchor="middle">{qNum}</text>
              </g>
            );
          })}

          <path
            d={ordinates.reduce((acc, o, i) => {
              const x = startX + (i / ordLen) * circWidth;
              const h = o.value * pScale;
              return acc + (i === 0 ? `M ${x} ${-h / 2}` : ` L ${x} ${-h / 2}`);
            }, "")}
            fill="none" stroke={COLORS.INTERSECT} strokeWidth="3" filter="url(#glow)"
          />
          <path
            d={ordinates.reduce((acc, o, i) => {
              const x = startX + (i / ordLen) * circWidth;
              const h = o.value * pScale;
              return acc + (i === 0 ? `M ${x} ${h / 2}` : ` L ${x} ${h / 2}`);
            }, "")}
            fill="none" stroke={COLORS.INTERSECT} strokeWidth="3" filter="url(#glow)"
          />

          <DimensionLine id="elbow-dim-stretch" x1={startX} y1={sheetHeight / 2 + 22} x2={startX + circWidth} y2={sheetHeight / 2 + 22} label={`π·D: ${circ.toFixed(2)}"`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="elbow-lbl-3" x={0} y={sheetHeight / 2 + 37} text={`LINE OF STRETCHOUT • TOTAL ${totalStretch.toFixed(2)}" (W/ LAP)`} fontSize={7.5} color={COLORS.DIM} textAnchor="middle" />
          <DraftLabel id="elbow-lbl-4" x={startX} y={-sheetHeight / 2 - 10} text="HEEL (0°)" fontSize={7.5} color={COLORS.DIM} textAnchor="middle" />
          <DraftLabel id="elbow-lbl-5" x={startX + circWidth / 2} y={-sheetHeight / 2 - 10} text="THROAT (180°)" fontSize={7.5} color={COLORS.DIM} textAnchor="middle" />
          <DraftLabel id="elbow-lbl-6" x={startX + circWidth} y={-sheetHeight / 2 - 10} text="HEEL (360°)" fontSize={7.5} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const segs = 24;
      const rings3: Vec3[][] = boundaries.map((angDeg) => {
        const theta = (angDeg * Math.PI) / 180;
        const pts: Vec3[] = [];
        for (let i = 0; i < segs; i++) {
          const phi = (i / segs) * Math.PI * 2;
          const radLocal = clr + pipeR * Math.cos(phi);
          pts.push([radLocal * Math.cos(theta), radLocal * Math.sin(theta), pipeR * Math.sin(phi)]);
        }
        return pts;
      });
      const rawLines: { pts3: Vec3[]; closed?: boolean; stroke: string; strokeWidth?: number; dash?: string; opacity?: number }[] = rings3.map((ring, idx) => ({
        pts3: ring,
        closed: true,
        stroke: idx === 0 || idx === rings3.length - 1 ? COLORS.BRANCH_ARC : COLORS.INTERSECT,
        strokeWidth: idx === 0 || idx === rings3.length - 1 ? 1.8 : 1.2,
      }));
      for (let i = 0; i < 8; i++) {
        const idx = i * 3;
        rawLines.push({
          pts3: rings3.map((ring) => ring[idx]),
          stroke: COLORS.PROJECTION,
          strokeWidth: 0.9,
          opacity: 0.72,
        });
      }
      return (
        <Wireframe3D
          rawLines={rawLines}
          title={`3D ${numPieces}-PC ${totalAngle}° Elbow Wireframe`}
          subtitle={`Jacket OD ${finishedOD.toFixed(2)}" • CLR ${clr.toFixed(2)}" • Miter ${miterAngle.toFixed(1)}°`}
        />
      );
    }

    return null;
  }
};
