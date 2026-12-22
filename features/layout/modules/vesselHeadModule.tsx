import NumericInput from '../../../components/NumericInput';
import { formatLapOption, getInsulationThicknessOptions, getLapOptions } from '../../../utils/units';
import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { DraftView } from '../../../types';
import { DimensionLine, DraftLabel, MetalSheet, Wireframe3D, ZoomText } from '../DraftingPrimitives';
import {
  calculateRectDuctSpec,
  calculateTankHeadSpec,
  HeadProfileType,
  VesselMode,
} from '../../../utils/vesselCalc';
import { RawWireLine, Vec3, circleXZ } from '../../../utils/wireframe3d';
import { Box, ChevronDown, Cylinder } from 'lucide-react';

const COLORS = {
  HEADER: '#cbd5e1',
  BRANCH_ARC: '#f97316',
  INTERSECT: '#f43f5e',
  PROJECTION: '#06b6d4',
  TEXT_ORANGE: '#f97316',
  TEXT_CYAN: '#06b6d4',
  DIM: '#94a3b8',
  AXIS: 'rgba(255, 255, 255, 0.25)',
  BEND: '#10b981',
};

function resolveVesselMode(params: any): VesselMode {
  return params.vesselMode === 'rect-duct' ? 'rect-duct' : 'tank-head';
}

const VESSEL_PROCEDURE = {
  method: 'Parallel Line' as const,
  authority: 'ASME Section VIII / MICA Tank & Duct Standard',
  standardReference: '2:1 Ellipsoidal Head Gores & Rectangular Breeching',
  steps: [
    {
      phase: 'Descriptive' as const,
      title: 'Establish Bare Vessel or Duct Dimensions',
      description: 'Measure bare tank diameter (or duct W × H), shell/run length, insulation thickness, and number of head gores.',
    },
    {
      phase: 'Development' as const,
      title: 'Step Out Meridian Stations & Gore Widths',
      description: 'Divide the insulated meridian arc from equator to crown into equal stations and lay off half-widths symmetrically around the gore centerline.',
    },
    {
      phase: 'Fabrication' as const,
      title: 'Shear Gores, Roll to Head Profile & Band',
      description: 'Add lap allowance along one meridian edge, roll/bump each gore to the 2:1 dish contour, and secure with floating ring and stainless bands.',
    },
  ],
};

export const VesselHeadModule: LayoutModule = {
  type: 'vessel-head',
  label: 'Tank Head / Rect. Duct',
  procedure: VESSEL_PROCEDURE,

  calculate: (params) => {
    const mode = resolveVesselMode(params);
    if (mode === 'rect-duct') {
      const duct = calculateRectDuctSpec({
        width: Number(params.sideWidth ?? 24),
        height: Number(params.sideLength ?? 18),
        lengthFt: Number(params.height ?? 10),
        insulationThickness: Number(params.insulationThickness ?? params.thickness ?? 2.0),
        cornerAllowance: Number(params.lap ?? 1.0),
      });
      return {
        results: [
          { label: 'Insulated Duct (W × H)', value: `${duct.insulatedWidth.toFixed(2)} × ${duct.insulatedHeight.toFixed(2)}`, unit: 'in' },
          { label: 'Wrapper Stretchout', value: duct.stretchoutWidth.toFixed(2), unit: 'in' },
          { label: 'Net Insulated Perimeter', value: duct.insulatedPerimeter.toFixed(2), unit: 'in' },
          { label: 'Metal Surface Area', value: duct.surfaceAreaSqFt.toFixed(1), unit: 'sq ft' },
          { label: '4×8 Flat Sheets Req.', value: duct.sheetsRequired, unit: 'sheets' },
          { label: 'Corner Angle / Lock', value: duct.cornerAngleFt.toFixed(0), unit: 'lin ft' },
        ],
        ordinates: [
          { index: 0, label: 'Bottom W', value: duct.insulatedWidth },
          { index: 1, label: 'Side H', value: duct.insulatedHeight },
          { index: 2, label: 'Top W', value: duct.insulatedWidth },
          { index: 3, label: 'Side H', value: duct.insulatedHeight },
        ],
        validation: { isFeasible: true, metrics: [] },
      };
    }

    const head = calculateTankHeadSpec({
      bareDiameter: Number(params.mainDiameter ?? 48),
      insulationThickness: Number(params.insulationThickness ?? params.thickness ?? 2.0),
      headProfile: (params.headProfile as HeadProfileType) || '2to1-ellipsoidal',
      shellLengthFt: Number(params.height ?? 10),
      numGores: Number(params.segments ?? params.numPieces ?? 12),
      lapAllowance: Number(params.lap ?? 1.5),
      stationCount: 8,
    });

    return {
      results: [
        { label: 'Insulated Tank OD', value: head.insulatedDiameter.toFixed(2), unit: 'in' },
        { label: 'Head Crown Depth', value: head.headDepth.toFixed(2), unit: 'in' },
        { label: 'Gore Meridian Length', value: head.meridianLength.toFixed(2), unit: 'in' },
        { label: 'Gore Base Width (+Lap)', value: head.baseGoreWidth.toFixed(2), unit: 'in' },
        { label: 'Single Head Area', value: head.singleHeadAreaSqFt.toFixed(1), unit: 'sq ft' },
        { label: 'Total Vessel (Shell+2H)', value: head.totalVesselAreaSqFt.toFixed(1), unit: 'sq ft' },
        { label: '4×8 Cladding Sheets', value: head.sheetsRequired, unit: 'sheets' },
      ],
      ordinates: head.stations.map((s, idx) => ({
        index: idx,
        label: `St ${s.station} (${s.arcFromBase.toFixed(1)}")`,
        value: s.fullWidth,
      })),
      validation: { isFeasible: true, metrics: [] },
    };
  },

  Inputs: ({ params, setParams, settings }) => {
    const mode = resolveVesselMode(params);
    const headProfile: HeadProfileType = (params.headProfile as HeadProfileType) || '2to1-ellipsoidal';

    return (
      <div className="space-y-4 pb-20 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="bg-slate-900 p-6 rounded-[36px] border border-white/5 shadow-2xl space-y-4">
          <div className="flex items-center gap-2 px-1">
            {mode === 'tank-head' ? (
              <Cylinder className="w-4 h-4 text-cyan-400" />
            ) : (
              <Box className="w-4 h-4 text-orange-400" />
            )}
            <label className="text-[11px] font-black text-white uppercase tracking-widest">
              Vessel Head &amp; Rectangular Ducting
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2 bg-slate-800/80 p-1.5 rounded-2xl">
            <button
              type="button"
              onClick={() => setParams({ ...params, vesselMode: 'tank-head' })}
              className={`py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all ${
                mode === 'tank-head' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400'
              }`}
            >
              Dished Tank Head
            </button>
            <button
              type="button"
              onClick={() => setParams({ ...params, vesselMode: 'rect-duct' })}
              className={`py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all ${
                mode === 'rect-duct' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400'
              }`}
            >
              Rect. Duct / Breeching
            </button>
          </div>

          {mode === 'tank-head' ? (
            <>
              <div className="space-y-1">
                <label className="text-[11px] font-black text-slate-500 uppercase ml-2">ASME Head Profile</label>
                <div className="relative">
                  <select
                    value={headProfile}
                    onChange={(e) => setParams({ ...params, headProfile: e.target.value })}
                    className="w-full bg-slate-800 p-3.5 rounded-2xl font-black text-white border border-white/5 appearance-none text-xs outline-none"
                  >
                    <option value="2to1-ellipsoidal">ASME 2:1 Ellipsoidal (D/4 Depth)</option>
                    <option value="hemispherical">Hemispherical (D/2 Depth)</option>
                    <option value="flat">Flat / Flanged Tank Head</option>
                  </select>
                  <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none w-4 h-4" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Bare Tank OD (in)</label>
                  <NumericInput
                    min={6}
                    value={params.mainDiameter ?? 48}
                    onChange={(v) => setParams({ ...params, mainDiameter: v })}
                    className="w-full bg-slate-800 p-3.5 rounded-2xl font-black text-white border border-white/5 text-xs outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Insulation</label>
                  <div className="relative">
                    <select
                      value={params.insulationThickness ?? 2}
                      onChange={(e) => setParams({ ...params, insulationThickness: parseFloat(e.target.value) })}
                      className="w-full bg-slate-800 p-3.5 pr-7 rounded-2xl font-black text-white border border-white/5 text-xs appearance-none outline-none"
                    >
                      {getInsulationThicknessOptions(params.insulationThickness ?? 2).filter((v) => v >= 0.5).map((v) => (
                        <option key={v} value={v}>
                          {formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none w-3.5 h-3.5" />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Shell Len (ft)</label>
                  <NumericInput
                    min={0}
                    value={params.height ?? 10}
                    onChange={(v) => setParams({ ...params, height: v })}
                    className="w-full bg-slate-800 p-3.5 rounded-2xl font-black text-white border border-white/5 text-xs outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Gores (N)</label>
                  <NumericInput
                    min={4}
                    max={36}
                    integer
                    value={params.numPieces ?? 12}
                    onChange={(v) => setParams({ ...params, numPieces: v })}
                    className="w-full bg-slate-800 p-3.5 rounded-2xl font-black text-white border border-white/5 text-xs outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Lap</label>
                  <div className="relative">
                    <select
                      value={params.lap ?? settings?.defaultLap ?? 1.5}
                      onChange={(e) => setParams({ ...params, lap: parseFloat(e.target.value) })}
                      className="w-full bg-slate-800 p-3.5 pr-7 rounded-2xl font-black text-white border border-white/5 text-xs appearance-none outline-none"
                    >
                      {getLapOptions(settings, params.lap ?? settings?.defaultLap ?? 1.5).map((v) => (
                        <option key={v} value={v}>
                          {formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none w-3.5 h-3.5" />
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Bare Width W (in)</label>
                  <NumericInput
                    min={4}
                    value={params.sideWidth ?? 24}
                    onChange={(v) => setParams({ ...params, sideWidth: v })}
                    className="w-full bg-slate-800 p-3.5 rounded-2xl font-black text-white border border-white/5 text-xs outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Bare Height H (in)</label>
                  <NumericInput
                    min={4}
                    value={params.sideLength ?? 18}
                    onChange={(v) => setParams({ ...params, sideLength: v })}
                    className="w-full bg-slate-800 p-3.5 rounded-2xl font-black text-white border border-white/5 text-xs outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Run Len (ft)</label>
                  <NumericInput
                    min={1}
                    value={params.height ?? 10}
                    onChange={(v) => setParams({ ...params, height: v })}
                    className="w-full bg-slate-800 p-3.5 rounded-2xl font-black text-white border border-white/5 text-xs outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Insulation</label>
                  <div className="relative">
                    <select
                      value={params.insulationThickness ?? 2}
                      onChange={(e) => setParams({ ...params, insulationThickness: parseFloat(e.target.value) })}
                      className="w-full bg-slate-800 p-3.5 pr-7 rounded-2xl font-black text-white border border-white/5 text-xs appearance-none outline-none"
                    >
                      {getInsulationThicknessOptions(params.insulationThickness ?? 2).filter((v) => v >= 0.5).map((v) => (
                        <option key={v} value={v}>
                          {formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none w-3.5 h-3.5" />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Lock/Corner</label>
                  <div className="relative">
                    <select
                      value={params.lap ?? settings?.defaultLap ?? 1.0}
                      onChange={(e) => setParams({ ...params, lap: parseFloat(e.target.value) })}
                      className="w-full bg-slate-800 p-3.5 pr-7 rounded-2xl font-black text-white border border-white/5 text-xs appearance-none outline-none"
                    >
                      {getLapOptions(settings, params.lap ?? settings?.defaultLap ?? 1.0).map((v) => (
                        <option key={v} value={v}>
                          {formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none w-3.5 h-3.5" />
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    );
  },

  Renderer: ({ view, params }) => {
    const mode = resolveVesselMode(params);

    if (mode === 'rect-duct') {
      const duct = calculateRectDuctSpec({
        width: Number(params.sideWidth ?? 24),
        height: Number(params.sideLength ?? 18),
        lengthFt: Number(params.height ?? 10),
        insulationThickness: Number(params.insulationThickness ?? params.thickness ?? 2.0),
        cornerAllowance: Number(params.lap ?? 1.0),
      });

      if (view === DraftView.ELEVATION || view === DraftView.PROFILE) {
        const sc = 120 / Math.max(duct.insulatedWidth, duct.insulatedHeight, 12);
        const ow = duct.insulatedWidth * sc;
        const oh = duct.insulatedHeight * sc;
        const bw = duct.width * sc;
        const bh = duct.height * sc;
        return (
          <g>
            <rect x={-ow / 2} y={-oh / 2} width={ow} height={oh} fill="rgba(249,115,22,0.12)" stroke={COLORS.BRANCH_ARC} strokeWidth="2.4" />
            <rect x={-bw / 2} y={-bh / 2} width={bw} height={bh} fill="rgba(71,85,105,0.28)" stroke={COLORS.HEADER} strokeWidth="1.6" strokeDasharray="4 3" />
            <DimensionLine x1={-ow / 2} y1={-oh / 2 - 14} x2={ow / 2} y2={-oh / 2 - 14} label={`W: ${duct.insulatedWidth.toFixed(1)}"`} color={COLORS.TEXT_ORANGE} />
            <DimensionLine x1={ow / 2 + 14} y1={-oh / 2} x2={ow / 2 + 14} y2={oh / 2} label={`H: ${duct.insulatedHeight.toFixed(1)}"`} color={COLORS.TEXT_CYAN} />
            <DraftLabel id="vesselHead-lbl-1" x={0} y={oh / 2 + 24} text={`Insulated Duct Section • ${duct.surfaceAreaSqFt.toFixed(1)} sq ft`} fontSize={8} color={COLORS.DIM} textAnchor="middle" className="uppercase" />
          </g>
        );
      }

      if (view === DraftView.PATTERN) {
        const sc = 180 / Math.max(duct.stretchoutWidth, 24);
        const rw = duct.stretchoutWidth * sc;
        const rh = 72;
        const x0 = -rw / 2;
        const y0 = -rh / 2;
        const b1 = duct.insulatedWidth * sc;
        const b2 = (duct.insulatedWidth + duct.insulatedHeight) * sc;
        const b3 = (2 * duct.insulatedWidth + duct.insulatedHeight) * sc;
        const rectD = `M ${x0} ${y0} L ${x0 + rw} ${y0} L ${x0 + rw} ${y0 + rh} L ${x0} ${y0 + rh} Z`;
        return (
          <g>
            <MetalSheet d={rectD} fill="rgba(6,182,212,0.08)" stroke={COLORS.INTERSECT} />
            <path d={rectD} fill="none" stroke={COLORS.INTERSECT} strokeWidth="2.2" />
            {[b1, b2, b3].map((bx, i) => (
              <line key={i} x1={x0 + bx} y1={y0} x2={x0 + bx} y2={y0 + rh} stroke={COLORS.BEND} strokeWidth="1.4" strokeDasharray="4 3" />
            ))}
            <DimensionLine x1={x0} y1={y0 - 14} x2={x0 + rw} y2={y0 - 14} label={`Stretchout: ${duct.stretchoutWidth.toFixed(1)}"`} color={COLORS.TEXT_ORANGE} />
            <DraftLabel id="vesselHead-lbl-2" x={0} y={y0 + rh + 22} text={`4-Panel Duct Wrapper (+4× ${duct.cornerAllowance.toFixed(2)}" Lock)`} fontSize={8} color={COLORS.TEXT_CYAN} textAnchor="middle" className="uppercase" />
          </g>
        );
      }

      // 3D Wireframe for rectangular duct
      const hw = duct.insulatedWidth / 2;
      const hh = duct.insulatedHeight / 2;
      const hl = Math.min(duct.lengthFt * 6, Math.max(hw, hh) * 1.8);
      const rawLines: RawWireLine[] = [
        { pts3: [[-hw, -hh, -hl], [hw, -hh, -hl], [hw, hh, -hl], [-hw, hh, -hl]], closed: true, loftGroup: 'duct', stroke: COLORS.BRANCH_ARC, strokeWidth: 2 },
        { pts3: [[-hw, -hh, hl], [hw, -hh, hl], [hw, hh, hl], [-hw, hh, hl]], closed: true, loftGroup: 'duct', stroke: COLORS.BRANCH_ARC, strokeWidth: 2 },
        { pts3: [[-hw, -hh, -hl], [-hw, -hh, hl]], stroke: COLORS.PROJECTION, strokeWidth: 1.5 },
        { pts3: [[hw, -hh, -hl], [hw, -hh, hl]], stroke: COLORS.PROJECTION, strokeWidth: 1.5 },
        { pts3: [[hw, hh, -hl], [hw, hh, hl]], stroke: COLORS.PROJECTION, strokeWidth: 1.5 },
        { pts3: [[-hw, hh, -hl], [-hw, hh, hl]], stroke: COLORS.PROJECTION, strokeWidth: 1.5 },
      ];
      return (
        <Wireframe3D
          rawLines={rawLines}
          title="3D Rectangular Duct"
          subtitle={`${duct.insulatedWidth.toFixed(1)}" × ${duct.insulatedHeight.toFixed(1)}" • ${duct.lengthFt} ft Run`}
        />
      );
    }

    // Tank Head Mode
    const head = calculateTankHeadSpec({
      bareDiameter: Number(params.mainDiameter ?? 48),
      insulationThickness: Number(params.insulationThickness ?? params.thickness ?? 2.0),
      headProfile: (params.headProfile as HeadProfileType) || '2to1-ellipsoidal',
      shellLengthFt: Number(params.height ?? 10),
      numGores: Number(params.numPieces ?? 12),
      lapAllowance: Number(params.lap ?? 1.5),
      stationCount: 8,
    });

    if (view === DraftView.ELEVATION) {
      const sc = 150 / Math.max(head.insulatedDiameter, 24);
      const rOut = (head.insulatedDiameter / 2) * sc;
      const rBare = (head.bareDiameter / 2) * sc;
      const hOut = Math.max(4, head.headDepth * sc);
      const hBare = Math.max(2, (head.headDepth - head.insulationThickness) * sc);
      const shellH = 42;
      return (
        <g transform="translate(0, 18)">
          {/* Shell tangent stub */}
          <rect x={-rOut} y={0} width={rOut * 2} height={shellH} fill="rgba(249,115,22,0.10)" stroke={COLORS.BRANCH_ARC} strokeWidth="2.2" />
          <rect x={-rBare} y={0} width={rBare * 2} height={shellH} fill="rgba(71,85,105,0.22)" stroke={COLORS.HEADER} strokeWidth="1.3" strokeDasharray="4 3" />
          {/* Dished Head Arc */}
          <path d={`M ${-rOut} 0 A ${rOut} ${hOut} 0 0 1 ${rOut} 0`} fill="rgba(6,182,212,0.12)" stroke={COLORS.BRANCH_ARC} strokeWidth="2.5" />
          <path d={`M ${-rBare} 0 A ${rBare} ${hBare} 0 0 1 ${rBare} 0`} fill="none" stroke={COLORS.PROJECTION} strokeWidth="1.4" strokeDasharray="4 3" />
          <DimensionLine x1={-rOut} y1={shellH + 14} x2={rOut} y2={shellH + 14} label={`Tank OD: ${head.insulatedDiameter.toFixed(1)}"`} color={COLORS.TEXT_ORANGE} />
          <DimensionLine x1={rOut + 14} y1={0} x2={rOut + 14} y2={-hOut} label={`Depth: ${head.headDepth.toFixed(1)}"`} color={COLORS.TEXT_CYAN} />
        </g>
      );
    }

    if (view === DraftView.PROFILE) {
      const r = 68;
      return (
        <g>
          <circle cx={0} cy={0} r={r} fill="rgba(249,115,22,0.08)" stroke={COLORS.BRANCH_ARC} strokeWidth="2.2" />
          {Array.from({ length: head.numGores }).map((_, i) => {
            const a = (i / head.numGores) * Math.PI * 2;
            return (
              <line key={i} x1={0} y1={0} x2={r * Math.cos(a)} y2={r * Math.sin(a)} stroke={COLORS.PROJECTION} strokeWidth="1" opacity={0.75} />
            );
          })}
          <circle cx={0} cy={0} r={8} fill="#0f172a" stroke={COLORS.BEND} strokeWidth="1.5" />
          <DraftLabel id="vesselHead-lbl-3" x={0} y={r + 22} text={`${head.numGores}-Gore Head Plan • ${head.singleHeadAreaSqFt.toFixed(1)} sq ft/Head`} fontSize={8.5} color={COLORS.DIM} textAnchor="middle" className="uppercase" />
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      // Single Gore Flat Pattern
      const sc = Math.min(130 / Math.max(head.meridianLength, 10), 140 / Math.max(head.baseGoreWidth, 6));
      const hPx = head.meridianLength * sc;
      const yBase = hPx / 2 + 8;
      const leftPts = head.stations.map((s) => `${(-s.halfWidth * sc).toFixed(2)},${(yBase - s.arcFromBase * sc).toFixed(2)}`);
      const rightPts = [...head.stations].reverse().map((s) => `${(s.halfWidth * sc).toFixed(2)},${(yBase - s.arcFromBase * sc).toFixed(2)}`);
      const goreD = `M ${leftPts.join(' L ')} L ${rightPts.join(' L ')} Z`;
      const baseHalf = (head.baseGoreWidth / 2) * sc;
      return (
        <g>
          <MetalSheet d={goreD} fill="rgba(6,182,212,0.10)" stroke={COLORS.INTERSECT} />
          <path d={goreD} fill="none" stroke={COLORS.INTERSECT} strokeWidth="2.3" />
          <line x1={0} y1={yBase} x2={0} y2={yBase - hPx} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="4 3" />
          {head.stations.slice(1, -1).map((st, idx) => {
            const sy = yBase - st.arcFromBase * sc;
            const sw = st.halfWidth * sc;
            return (
              <g key={`gore-st-${idx}`}>
                <line x1={-sw} y1={sy} x2={sw} y2={sy} stroke={COLORS.PROJECTION} strokeWidth="0.7" strokeDasharray="3 2" opacity={0.75} />
                <circle cx={-sw} cy={sy} r="1.4" fill={COLORS.TEXT_ORANGE} />
                <circle cx={sw} cy={sy} r="1.4" fill={COLORS.TEXT_ORANGE} />
                <ZoomText x={-sw - 5} y={sy + 2.5} fontSize="6" fill={COLORS.TEXT_CYAN} fontWeight="bold" textAnchor="end">S{idx + 1}</ZoomText>
              </g>
            );
          })}
          <DimensionLine x1={-baseHalf} y1={yBase + 14} x2={baseHalf} y2={yBase + 14} label={`Base: ${head.baseGoreWidth.toFixed(2)}"`} color={COLORS.TEXT_ORANGE} />
          <DimensionLine x1={baseHalf + 16} y1={yBase} x2={baseHalf + 16} y2={yBase - hPx} label={`Arc: ${head.meridianLength.toFixed(2)}"`} color={COLORS.TEXT_CYAN} />
        </g>
      );
    }

    // 3D Wireframe of Dished Tank Head
    const a = head.insulatedDiameter / 2;
    const rawLines: RawWireLine[] = [
      { pts3: circleXZ(0, 0, 0, a, 24), closed: true, loftGroup: 'head', stroke: COLORS.BRANCH_ARC, strokeWidth: 2 },
    ];
    // Latitude rings (24 segs matching equator so entire dome lofts seamlessly)
    for (let s = 2; s < head.stations.length - 1; s += 2) {
      const st = head.stations[s];
      rawLines.push({ pts3: circleXZ(0, st.elevationZ, 0, st.radiusAtStation, 24), closed: true, loftGroup: 'head', stroke: COLORS.PROJECTION, strokeWidth: 1, opacity: 0.65 });
    }
    // Gore meridian seams
    const visGores = Math.min(head.numGores, 16);
    for (let g = 0; g < visGores; g++) {
      const theta = (g / visGores) * Math.PI * 2;
      const pts3: Vec3[] = head.stations.map((st) => [
        st.radiusAtStation * Math.cos(theta),
        st.elevationZ,
        st.radiusAtStation * Math.sin(theta),
      ]);
      rawLines.push({ pts3, stroke: COLORS.BRANCH_ARC, strokeWidth: 1.2, opacity: 0.85 });
    }

    return (
      <Wireframe3D
        rawLines={rawLines}
        title={`3D ${head.numGores}-Gore Head`}
        subtitle={`OD ${head.insulatedDiameter.toFixed(1)}" • Depth ${head.headDepth.toFixed(1)}" • ${head.singleHeadAreaSqFt.toFixed(1)} ft²`}
      />
    );
  },
};
