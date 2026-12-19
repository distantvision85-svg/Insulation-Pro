import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { DraftView } from '../../../types';
import { MetalSheet, DimensionLine, DraftLabel, Wireframe3D, ZoomText } from '../DraftingPrimitives';
import { DRAFTING_DATABASE } from '../DraftingDatabase';
import { PIPE_SIZES } from '../../../constants';
import { unfoldReducerPattern } from '../../../utils/triangulation';
import { Vec3, circleXZ } from '../../../utils/wireframe3d';
import NumericInput from '../../../components/NumericInput';
import { formatLapOption, getFlangeWidthOptions, getInsulationThicknessOptions } from '../../../utils/units';
import { ArrowLeftRight, ChevronDown, Thermometer, Box } from 'lucide-react';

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

export const ReducerModule: LayoutModule = {
  type: 'reducer',
  label: 'Eccentric / Concentric Reducer',
  procedure: DRAFTING_DATABASE['reducer'],

  calculate: (params) => {
    const rawD1 = params.mainDiameter || 8.625;
    const rawD2 = params.branchDiameter && params.branchDiameter < rawD1 ? params.branchDiameter : Math.min(rawD1, 6.625);
    const insul = params.insulationThickness ?? 1.5;
    const d1 = rawD1 + insul * 2;
    const d2 = rawD2 + insul * 2;
    const h = params.height || 12;
    const off = params.offset || 0;
    const r1 = d1 / 2;
    const r2 = d2 / 2;
    const ordCount = params.ordinateCount || 12;

    const divStep = (Math.PI * d1) / ordCount;
    const baseOrdinates = [];
    for (let i = 0; i <= ordCount; i++) {
      const phi = ((i * 360) / ordCount) * (Math.PI / 180);
      const dx = (r2 * Math.cos(phi) + off) - (r1 * Math.cos(phi));
      const dy = (r2 * Math.sin(phi)) - (r1 * Math.sin(phi));
      const trueLen = Math.sqrt(dx * dx + dy * dy + h * h);
      baseOrdinates.push({
        index: i,
        label: `${i}`,
        value: trueLen + (params.beadCrimpAllowance ?? 0.5),
        phi,
        chordValue: divStep
      });
    }

    return {
      results: [
        { label: 'Large Jacket OD', value: d1.toFixed(3), unit: 'in' },
        { label: 'Small Jacket OD', value: d2.toFixed(3), unit: 'in' },
        { label: 'Max True Length', value: Math.max(...baseOrdinates.map(o => o.value)).toFixed(3), unit: 'in' },
        { label: 'Division Step', value: divStep.toFixed(3), unit: 'in' },
        { label: 'Stretchout', value: (Math.PI * d1 + (params.lap ?? 1.5)).toFixed(2), unit: 'in' }
      ],
      ordinates: baseOrdinates,
      validation: { isFeasible: d1 >= d2, metrics: [] }
    };
  },

  Inputs: ({ params, setParams, pipeSpecs, settings }) => {
    const rawD1 = params.mainDiameter || pipeSpecs.od || 8.625;
    const rawD2 = params.branchDiameter || 4.5;

    return (
      <div className="space-y-3 pb-24 animate-in fade-in duration-500">
        <div className="bg-slate-900/50 backdrop-blur-md rounded-[32px] p-5 border border-white/5 shadow-xl">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Box className="w-3 h-3 text-indigo-400" />
              <span className="text-[11px] font-black text-white uppercase tracking-widest">Interface Boundary</span>
            </div>
            <button
              type="button"
              onClick={() => setParams({
                ...params,
                mainDiameter: rawD2,
                branchDiameter: rawD1,
              })}
              className="px-2.5 py-1 rounded-xl bg-slate-800 border border-white/10 text-[11px] font-black text-slate-300 uppercase tracking-wider flex items-center gap-1.5 hover:border-indigo-500/50 active:scale-95 transition-all"
              title="Swap Large & Small End"
            >
              <ArrowLeftRight className="w-3 h-3 text-orange-400" /> Swap
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase ml-1">Large NPS</label>
              <div className="relative">
                <select
                  value={PIPE_SIZES.find(s => Math.abs(s.ips - rawD1) < 0.05)?.nominal || "8"}
                  onChange={e => {
                    const size = PIPE_SIZES.find(s => s.nominal === e.target.value);
                    if (size) setParams({ ...params, mainDiameter: size.ips });
                  }}
                  className="w-full h-11 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none appearance-none focus:border-indigo-500"
                >
                  {PIPE_SIZES.filter(s => s.ips > 0).map(s => <option key={s.nominal} value={s.nominal}>{s.nominal}" NPS</option>)}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-500 pointer-events-none" />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase ml-1">Small NPS</label>
              <div className="relative">
                <select
                  value={PIPE_SIZES.find(s => Math.abs(s.ips - rawD2) < 0.05)?.nominal || "4"}
                  onChange={e => {
                    const size = PIPE_SIZES.find(s => s.nominal === e.target.value);
                    if (size) setParams({ ...params, branchDiameter: size.ips });
                  }}
                  className="w-full h-11 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none appearance-none focus:border-orange-500"
                >
                  {PIPE_SIZES.filter(s => s.ips > 0).map(s => <option key={s.nominal} value={s.nominal}>{s.nominal}" NPS</option>)}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-500 pointer-events-none" />
              </div>
            </div>
          </div>
        </div>

        <div className="bg-slate-900/50 backdrop-blur-md rounded-[32px] p-5 border border-white/5 shadow-xl">
          <div className="flex items-center gap-2 mb-4">
            <Thermometer className="w-3 h-3 text-cyan-400" />
            <span className="text-[11px] font-black text-white uppercase tracking-widest">Dimension Settings</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase ml-1">Height (in)</label>
              <NumericInput min={0.5} value={params.height ?? 12} onChange={v => setParams({ ...params, height: v })} className="w-full h-11 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase ml-1">Offset (X)</label>
              <NumericInput value={params.offset ?? 0} onChange={v => setParams({ ...params, offset: v })} className="w-full h-11 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase ml-1">Insulation</label>
              <div className="relative">
                <select
                  value={params.insulationThickness ?? 1.5}
                  onChange={e => setParams({ ...params, insulationThickness: parseFloat(e.target.value) })}
                  className="w-full h-11 bg-slate-800 rounded-xl pl-3 pr-7 text-[11px] font-black text-white border border-white/5 appearance-none outline-none"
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
              <label className="text-[11px] font-bold text-slate-500 uppercase ml-1">Flange / Bead</label>
              <div className="relative">
                <select
                  value={params.beadCrimpAllowance ?? 0.5}
                  onChange={e => setParams({ ...params, beadCrimpAllowance: parseFloat(e.target.value) })}
                  className="w-full h-11 bg-slate-800 rounded-xl pl-3 pr-7 text-[11px] font-black text-white border border-white/5 appearance-none outline-none"
                >
                  {getFlangeWidthOptions(params.beadCrimpAllowance ?? 0.5, true).map((v) => (
                    <option key={v} value={v}>
                      {formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none w-3.5 h-3.5" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  },

  Renderer: ({ view, params }) => {
    const insul = params.insulationThickness ?? 1.5;
    const d1 = (params.mainDiameter || 8.625) + insul * 2;
    const d2 = (params.branchDiameter || 4.5) + insul * 2;
    const h = params.height || 12;
    const off = params.offset || 0;
    const scale = 100 / Math.max(d1, h, 14);
    const r1 = (d1 / 2) * scale;
    const r2 = (d2 / 2) * scale;
    const sh = h * scale;
    const sOff = off * scale;

    if (view === DraftView.ELEVATION) {
      return (
        <g transform="translate(0, 26)">
          <line x1={-r1 - 20} y1={0} x2={r1 + 20} y2={0} stroke={COLORS.AXIS} strokeWidth="0.8" strokeDasharray="5 5" />
          <MetalSheet d={`M ${-r1} 0 L ${r1} 0 L ${sOff + r2} ${-sh} L ${sOff - r2} ${-sh} Z`} />
          {/* Base Half-Profile Semicircle & Element Projection Lines */}
          <path d={`M ${-r1} 0 A ${r1} ${r1} 0 0 0 ${r1} 0`} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="1.4" strokeDasharray="4 2" />
          {Array.from({ length: 7 }).map((_, idx) => {
            const ang = (idx / 6) * Math.PI;
            const bx = -r1 * Math.cos(ang);
            const by = r1 * Math.sin(ang);
            const tx = sOff - r2 * Math.cos(ang);
            return (
              <g key={`red-el-${idx}`}>
                <line x1={bx} y1={by} x2={bx} y2={0} stroke={COLORS.PROJECTION} strokeWidth="0.6" strokeDasharray="2 2" opacity={0.7} />
                <line x1={bx} y1={0} x2={tx} y2={-sh} stroke={COLORS.PROJECTION} strokeWidth="0.65" strokeDasharray="3 2" opacity={0.65} />
                <ZoomText x={bx} y={by + 7} fontSize="6" fill={COLORS.TEXT_ORANGE} fontWeight="bold" textAnchor="middle">{idx + 1}</ZoomText>
              </g>
            );
          })}
          <DimensionLine x1={-r1} y1={r1 + 16} x2={r1} y2={r1 + 16} label={`D1: ${d1.toFixed(2)}"`} color={COLORS.DIM} />
          <DimensionLine x1={sOff - r2} y1={-sh - 14} x2={sOff + r2} y2={-sh - 14} label={`D2: ${d2.toFixed(2)}"`} color={COLORS.TEXT_ORANGE} />
          <DraftLabel id="reducer-lbl-1" x={Math.max(r1, sOff + r2) + 12} y={-sh / 2} text={`H: ${h.toFixed(1)}"`} fontSize={7.5} color={COLORS.TEXT_CYAN} />
          {off !== 0 && (
            <DraftLabel id="reducer-lbl-2" x={Math.max(r1, sOff + r2) + 12} y={-sh / 2 + 11} text={`Off: ${off.toFixed(1)}"`} fontSize={7} color={COLORS.DIM} />
          )}
          <DraftLabel id="reducer-lbl-3" x={0} y={r1 + 33} text="Reducer Elevation & Profile" fontSize={8.5} color={COLORS.DIM} textAnchor="middle" className="uppercase tracking-[0.2em]" />
        </g>
      );
    }

    if (view === DraftView.PROFILE) {
      return (
        <g transform="translate(0, 0)">
          <circle cx={0} cy={0} r={r1} fill="none" stroke={COLORS.HEADER} strokeWidth="2" />
          <circle cx={sOff} cy={0} r={r2} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="2" strokeDasharray="4 2" />
          <line x1={-r1 - 15} y1={0} x2={r1 + 15} y2={0} stroke={COLORS.AXIS} strokeWidth="0.8" />
          <line x1={0} y1={-r1 - 15} x2={0} y2={r1 + 15} stroke={COLORS.AXIS} strokeWidth="0.8" />
          <ZoomText x={r1 + 6} y={3} fontSize="7" fill={COLORS.DIM} fontWeight="bold">0</ZoomText>
          <ZoomText x={0} y={-r1 - 6} textAnchor="middle" fontSize="7" fill={COLORS.DIM} fontWeight="bold">6</ZoomText>
          <ZoomText x={-r1 - 6} y={3} textAnchor="end" fontSize="7" fill={COLORS.DIM} fontWeight="bold">12</ZoomText>
          <ZoomText x={0} y={r1 + 11} textAnchor="middle" fontSize="7" fill={COLORS.DIM} fontWeight="bold">18</ZoomText>
          <DraftLabel id="reducer-lbl-4" x={0} y={r1 + 25} text="Top Plan View" fontSize={9} color={COLORS.DIM} textAnchor="middle" className="uppercase tracking-[0.2em]" />
          <DraftLabel id="reducer-lbl-5" x={0} y={r1 + 36} text={`D1 ${d1.toFixed(2)}" • D2 ${d2.toFixed(2)}"${off !== 0 ? ` • Off ${off.toFixed(1)}"` : ''}`} fontSize={7} color={COLORS.TEXT_CYAN} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const r1Real = d1 / 2;
      const r2Real = d2 / 2;
      const rawLines: { pts3: Vec3[]; closed?: boolean; stroke: string; strokeWidth?: number; dash?: string; opacity?: number }[] = [
        { pts3: circleXZ(0, 0, 0, r1Real, 32), closed: true, stroke: COLORS.HEADER, strokeWidth: 2 },
        { pts3: circleXZ(off / 2, h / 2, 0, (r1Real + r2Real) / 2, 28), closed: true, stroke: COLORS.PROJECTION, strokeWidth: 0.9, dash: '3 2', opacity: 0.45 },
        { pts3: circleXZ(off, h, 0, r2Real, 32), closed: true, stroke: COLORS.BRANCH_ARC, strokeWidth: 2 },
        { pts3: [[0, 0, 0], [off, h, 0]], stroke: COLORS.AXIS, strokeWidth: 0.8, dash: '5 3' },
      ];
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        rawLines.push({
          pts3: [
            [r1Real * Math.cos(a), 0, r1Real * Math.sin(a)],
            [r2Real * Math.cos(a) + off, h, r2Real * Math.sin(a)],
          ],
          stroke: COLORS.PROJECTION,
          strokeWidth: 1,
          opacity: 0.65,
        });
      }
      return (
        <Wireframe3D
          rawLines={rawLines}
          title="3D Reducer Wireframe"
          subtitle={`D1 ${d1.toFixed(2)}" → D2 ${d2.toFixed(2)}" • H ${h.toFixed(1)}"${off !== 0 ? ` • Off ${off.toFixed(1)}"` : ''}`}
        />
      );
    }

    if (view === DraftView.PATTERN) {
      const lap = params.lap ?? 1.5;
      const ordCount = params.ordinateCount || 12;
      const tri = unfoldReducerPattern(d1, d2, h, off, ordCount, lap);
      const fitScale = Math.min(240 / Math.max(tri.width, 1), 145 / Math.max(tri.height, 1));
      const ox = -((tri.width * fitScale) / 2);
      const oy = ((tri.height * fitScale) / 2) - 10;
      const toSvg = (p: { x: number; y: number }) => ({ x: ox + p.x * fitScale, y: oy - p.y * fitScale });
      const polyPath = (pts: { x: number; y: number }[]) =>
        pts.map((p, i) => { const s = toSvg(p); return `${i === 0 ? 'M' : 'L'} ${s.x.toFixed(1)} ${s.y.toFixed(1)}`; }).join(' ') + ' Z';

      return (
        <g transform="translate(0, 0)">
          {tri.lapOutline.length > 0 && (() => {
            const avg = tri.lapOutline.reduce((acc, p) => ({ x: acc.x + p.x / tri.lapOutline.length, y: acc.y + p.y / tri.lapOutline.length }), { x: 0, y: 0 });
            const c = toSvg(avg);
            return (
              <>
                <path d={polyPath(tri.lapOutline)} fill="rgba(249,115,22,0.14)" stroke={COLORS.BRANCH_ARC} strokeWidth="1.2" strokeDasharray="4 2" />
                <DraftLabel id="reducer-lbl-lap" x={c.x} y={c.y} text="LAP" fontSize={6.5} color={COLORS.TEXT_ORANGE} textAnchor="middle" />
              </>
            );
          })()}
          <MetalSheet d={polyPath(tri.outline)} />
          {tri.foldLines.map(([a, b], idx) => {
            const sa = toSvg(a);
            const sb = toSvg(b);
            return (
              <line
                key={idx}
                x1={sa.x} y1={sa.y} x2={sb.x} y2={sb.y}
                stroke={idx % 2 === 0 ? COLORS.PROJECTION : COLORS.INTERSECT}
                strokeWidth="0.7"
                strokeDasharray={idx % 2 === 0 ? "3 2" : undefined}
                opacity="0.65"
              />
            );
          })}
          {tri.seamLines.map(([a, b], idx) => {
            const sa = toSvg(a);
            const sb = toSvg(b);
            return <line key={idx} x1={sa.x} y1={sa.y} x2={sb.x} y2={sb.y} stroke={COLORS.BRANCH_ARC} strokeWidth="1.8" strokeDasharray="5 3" />;
          })}
          <DraftLabel id="reducer-lbl-6" x={0} y={oy + 20} text="True Triangulated Flat Pattern" fontSize={9} color={COLORS.TEXT_ORANGE} textAnchor="middle" className="uppercase tracking-[0.2em]" />
          <DraftLabel id="reducer-lbl-7" x={0} y={oy + 31} text={`π·D1 ${(Math.PI * d1).toFixed(2)}" • π·D2 ${(Math.PI * d2).toFixed(2)}"${lap > 0 ? ` • Lap ${lap.toFixed(1)}"` : ''}`} fontSize={7} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }
    return null;
  }
};
