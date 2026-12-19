import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { DraftView } from '../../../types';
import { DimensionLine, DraftLabel, MetalSheet, Wireframe3D } from '../DraftingPrimitives';
import { PIPE_SIZES } from '../../../constants';
import { formatLapOption, getFlangeWidthOptions, getInsulationThicknessOptions, getLapOptions } from '../../../utils/units';
import { RawWireLine, Vec3, circleYZ } from '../../../utils/wireframe3d';
import { ChevronDown, CircleDot, Scissors, SplitSquareHorizontal } from 'lucide-react';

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

function resolveEndCapDims(params: any) {
  const pipeOD = params.mainDiameter || 6.625;
  const insul = Math.max(0.5, params.insulationThickness ?? params.thickness ?? 1.5);
  const flange = Math.max(0, params.beadCrimpAllowance ?? 0.75);
  const lap = Math.max(0, params.lap ?? 1.0);
  const jacketOD = pipeOD + 2 * insul;
  const jacketR = jacketOD / 2;
  const pipeR = pipeOD / 2;
  const cutR = jacketR + flange;
  return { pipeOD, pipeR, insul, flange, lap, jacketOD, jacketR, cutR };
}

const END_CAP_1PC_PROCEDURE = {
  method: 'Radial Line' as const,
  authority: 'ASTM C1729 / MICA Standard',
  standardReference: '1-Piece Blind Pipe End Cap',
  steps: [
    {
      phase: 'Descriptive' as const,
      title: 'Measure Insulated Jacket OD',
      description: 'Confirm Pipe OD + 2 × Insulation Thickness to set the exact bend-line radius (Jacket OD / 2).',
    },
    {
      phase: 'Development' as const,
      title: 'Scribe Bend & Cut Circles',
      description: 'Strike the inner bend circle at Jacket OD / 2 and the outer shear circle at Jacket OD / 2 + Flange Allowance.',
    },
    {
      phase: 'Fabrication' as const,
      title: 'Notch, Fold 90° & Crimp',
      description: 'Cut V-notches around the flange skirt to the bend line, fold tabs 90° uniformly, and secure over the straight pipe jacket.',
    },
  ],
};

const END_CAP_2PC_PROCEDURE = {
  method: 'Radial Line' as const,
  authority: 'ASTM C1729 / MICA Standard',
  standardReference: '2-Piece Split Penetration End Cap (Outer Flush + Inner Tab)',
  steps: [
    {
      phase: 'Descriptive' as const,
      title: 'Determine Pipe & Jacket ODs',
      description: 'Verify bare Pipe OD for the inner cutout and Insulated Jacket OD for the outer 90° turn-down flange.',
    },
    {
      phase: 'Development' as const,
      title: 'Lay Out Outer (Flush) & Inner (Tabbed) Halves',
      description: 'Strike Pipe R, Jacket R, and Cut R from the centerline. Cut the Outer half flush on the centerline (no tab); extend the Inner half past the centerline by the full Seam Lap tab.',
    },
    {
      phase: 'Fabrication' as const,
      title: 'Fold Flanges & Lap Outer Over Inner',
      description: 'Notch and fold both outer flanges 90°, fit the tabbed Inner half behind the pipe first, lap the flush Outer half cleanly over the Inner tab, and rivet/screw through the overlap.',
    },
  ],
};

const SharedInputs: React.FC<{
  params: any;
  setParams: (p: any) => void;
  pipeSpecs: any;
  onPipeSpecsChange: (s: any) => void;
  settings?: any;
  showSplitLap: boolean;
}> = ({ params, setParams, pipeSpecs, onPipeSpecsChange, settings, showSplitLap }) => (
  <div className="space-y-4 pb-20 animate-in fade-in slide-in-from-bottom-4 duration-500">
    <div className="bg-slate-900 p-6 rounded-[36px] border border-white/5 shadow-2xl space-y-5">
      <div className="flex items-center gap-2 px-1">
        {showSplitLap ? (
          <SplitSquareHorizontal className="w-4 h-4 text-orange-400" />
        ) : (
          <CircleDot className="w-4 h-4 text-indigo-400" />
        )}
        <label className="text-[11px] font-black text-white uppercase tracking-widest">
          {showSplitLap ? '2-PC Split Cap Spec' : '1-PC Blind Cap Spec'}
        </label>
      </div>

      <div className="space-y-1">
        <label className="text-[11px] font-black text-slate-500 uppercase ml-2">Nominal Pipe Size (NPS)</label>
        <div className="relative">
          <select
            value={pipeSpecs.nominal}
            onChange={(e) => {
              const size = PIPE_SIZES.find((s) => s.nominal === e.target.value);
              onPipeSpecsChange({ nominal: e.target.value });
              if (size) setParams({ ...params, mainDiameter: size.ips });
            }}
            className="w-full bg-slate-800 p-4 rounded-2xl font-black text-white border border-white/5 appearance-none focus:border-indigo-500 outline-none"
          >
            {PIPE_SIZES.filter((s) => s.ips > 0).map((s) => (
              <option key={s.nominal} value={s.nominal}>
                {s.nominal}" NPS ({s.ips.toFixed(3)}" OD)
              </option>
            ))}
          </select>
          <ChevronDown className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none w-4 h-4" />
        </div>
      </div>

      <div className={`grid ${showSplitLap ? 'grid-cols-3' : 'grid-cols-2'} gap-3`}>
        <div className="space-y-1">
          <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Insulation</label>
          <div className="relative">
            <select
              value={params.insulationThickness ?? 1.5}
              onChange={(e) => setParams({ ...params, insulationThickness: parseFloat(e.target.value) })}
              className="w-full bg-slate-800 p-3.5 pr-7 rounded-2xl font-black text-white border border-white/5 text-xs appearance-none outline-none"
            >
              {getInsulationThicknessOptions(params.insulationThickness ?? 1.5).filter((v) => v >= 0.5).map((v) => (
                <option key={v} value={v}>
                  {formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none w-3.5 h-3.5" />
          </div>
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Flange (in)</label>
          <div className="relative">
            <select
              value={params.beadCrimpAllowance ?? 0.75}
              onChange={(e) => setParams({ ...params, beadCrimpAllowance: parseFloat(e.target.value) })}
              className="w-full bg-slate-800 p-3.5 pr-7 rounded-2xl font-black text-white border border-white/5 text-xs appearance-none outline-none"
            >
              {getFlangeWidthOptions(params.beadCrimpAllowance ?? 0.75).map((v) => (
                <option key={v} value={v}>
                  {formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none w-3.5 h-3.5" />
          </div>
        </div>
        {showSplitLap && (
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Split Lap (in)</label>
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
        )}
      </div>
    </div>

    <div className="bg-slate-900/70 p-5 rounded-[32px] border border-white/5 flex items-center gap-3">
      <Scissors className="w-4 h-4 text-cyan-400 shrink-0" />
      <p className="text-[11px] font-bold text-slate-400 uppercase leading-relaxed">
        {showSplitLap
          ? 'Cut 2 identical split halves. Each half wraps 180° around the continuing pipe plus Split Lap on both seams.'
          : 'Single circular blank with radial crimp tabs folded 90° around the insulated jacket OD.'}
      </p>
    </div>
  </div>
);

export const EndCap1PcModule: LayoutModule = {
  type: 'endcap-1pc',
  label: '1-PC End Cap (Blind)',
  procedure: END_CAP_1PC_PROCEDURE,

  calculate: (params) => {
    const { pipeOD, jacketOD, jacketR, flange, cutR } = resolveEndCapDims(params);
    const cutOD = cutR * 2;
    const tabCount = jacketOD > 10 ? 16 : 12;
    const tabSpacing = (Math.PI * jacketOD) / tabCount;

    return {
      results: [
        { label: 'Jacket OD (Bend Ø)', value: jacketOD.toFixed(3), unit: 'in' },
        { label: 'Outer Cut Ø (Blank)', value: cutOD.toFixed(3), unit: 'in' },
        { label: 'Bend Radius (r)', value: jacketR.toFixed(3), unit: 'in' },
        { label: 'Cut Trammel Radius (R)', value: cutR.toFixed(3), unit: 'in' },
        { label: 'Flange Skirt', value: flange.toFixed(3), unit: 'in' },
        { label: `Tab Spacing (${tabCount}×)`, value: tabSpacing.toFixed(3), unit: 'in' },
      ],
      ordinates: [],
      validation: {
        isFeasible: jacketOD > pipeOD,
        metrics: [],
      },
    };
  },

  Inputs: (props) => <SharedInputs {...props} showSplitLap={false} />,

  Renderer: ({ view, params }) => {
    const { pipeOD, pipeR, jacketOD, jacketR, flange, cutR } = resolveEndCapDims(params);
    const scale = 88 / Math.max(cutR, 4);
    const sCutR = cutR * scale;
    const sJacR = jacketR * scale;
    const sPipeR = pipeR * scale;
    const sFlange = Math.max(8, flange * scale);

    if (view === DraftView.ELEVATION) {
      const runLen = 95;
      return (
        <g transform="translate(0, 0)">
          {/* Insulated pipe coming from left */}
          <rect x={-runLen} y={-sJacR} width={runLen} height={sJacR * 2} fill="rgba(71,85,105,0.22)" stroke={COLORS.HEADER} strokeWidth="1.8" />
          {/* Bare pipe inside (dashed) */}
          <rect x={-runLen} y={-sPipeR} width={runLen - 12} height={sPipeR * 2} fill="none" stroke={COLORS.DIM} strokeWidth="1.2" strokeDasharray="4 3" />
          {/* 1-PC Blind End Cap slipping over right end */}
          <path
            d={`M ${-sFlange} ${-sJacR - 2} L 2 ${-sJacR - 2} L 2 ${sJacR + 2} L ${-sFlange} ${sJacR + 2}`}
            fill="rgba(249,115,22,0.12)"
            stroke={COLORS.BRANCH_ARC}
            strokeWidth="2.8"
          />
          <line x1={-runLen - 10} y1={0} x2={22} y2={0} stroke={COLORS.AXIS} strokeWidth="0.9" strokeDasharray="6 3" />
          <DimensionLine x1={-sFlange} y1={-sJacR - 18} x2={2} y2={-sJacR - 18} label={`Flange: ${Number(flange.toFixed(3))}"`} color={COLORS.TEXT_ORANGE} />
          <DimensionLine x1={18} y1={-sJacR} x2={18} y2={sJacR} label={`OD: ${jacketOD.toFixed(2)}"`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="endCap-lbl-1" x={-35} y={sJacR + 26} text="1-PC Blind Cap Elevation" fontSize={9} color={COLORS.DIM} textAnchor="middle" className="uppercase tracking-[0.2em]" />
        </g>
      );
    }

    if (view === DraftView.PROFILE) {
      return (
        <g transform="translate(0, 0)">
          <circle cx={0} cy={0} r={sJacR} fill="rgba(249,115,22,0.1)" stroke={COLORS.BRANCH_ARC} strokeWidth="2.5" />
          <circle cx={0} cy={0} r={sPipeR} fill="none" stroke={COLORS.DIM} strokeWidth="1.2" strokeDasharray="4 3" />
          <line x1={-sJacR - 14} y1={0} x2={sJacR + 14} y2={0} stroke={COLORS.AXIS} strokeWidth="0.8" />
          <line x1={0} y1={-sJacR - 14} x2={0} y2={sJacR + 14} stroke={COLORS.AXIS} strokeWidth="0.8" />
          <DimensionLine x1={-sJacR} y1={-sJacR - 14} x2={sJacR} y2={-sJacR - 14} label={`Cap Ø: ${jacketOD.toFixed(2)}"`} color={COLORS.TEXT_ORANGE} />
          <DraftLabel id="endCap-lbl-2" x={0} y={sJacR + 24} text="1-PC Cap End Profile" fontSize={9} color={COLORS.DIM} textAnchor="middle" className="uppercase tracking-[0.2em]" />
          <DraftLabel id="endCap-lbl-3" x={0} y={sJacR + 35} text={`Pipe Ø ${pipeOD.toFixed(2)}" (Blind End)`} fontSize={7} color={COLORS.TEXT_CYAN} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      const notches = 16;
      return (
        <g transform="translate(0, -6)">
          {/* Outer shear circle */}
          <circle cx={0} cy={0} r={sCutR} fill="rgba(6,182,212,0.08)" stroke={COLORS.INTERSECT} strokeWidth="2.4" filter="url(#glow)" />
          {/* Inner bend line circle */}
          <circle cx={0} cy={0} r={sJacR} fill="none" stroke={COLORS.BEND} strokeWidth="1.5" strokeDasharray="4 2" />
          {/* Radial V-notch crimp lines */}
          {Array.from({ length: notches }).map((_, i) => {
            const a = (i / notches) * Math.PI * 2;
            return (
              <line
                key={i}
                x1={sJacR * Math.cos(a)}
                y1={sJacR * Math.sin(a)}
                x2={sCutR * Math.cos(a)}
                y2={sCutR * Math.sin(a)}
                stroke={COLORS.PROJECTION}
                strokeWidth="0.8"
                opacity="0.7"
              />
            );
          })}
          <circle cx={0} cy={0} r={2} fill={COLORS.TEXT_ORANGE} />
          <DimensionLine x1={0} y1={0} x2={sCutR} y2={0} label={`R: ${cutR.toFixed(2)}"`} color={COLORS.INTERSECT} />
          <DraftLabel id="endCap-lbl-4" x={0} y={sCutR + 20} text="1-PC Flat Circular Blank" fontSize={9} color={COLORS.TEXT_ORANGE} textAnchor="middle" className="uppercase tracking-[0.18em]" />
          <DraftLabel id="endCap-lbl-5" x={0} y={sCutR + 32} text={`Cut Ø ${(cutR * 2).toFixed(2)}" • Bend Ø ${jacketOD.toFixed(2)}" • Flange ${Number(flange.toFixed(3))}"`} fontSize={7.2} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const fl = Math.max(flange, 0.5);
      const stub = Math.max(jacketOD * 0.6, 3);
      const capFace = circleYZ(0, 0, 0, jacketR, 32);
      const skirtEnd = circleYZ(-fl, 0, 0, jacketR, 32);
      const pipeEnd = circleYZ(-stub, 0, 0, pipeR, 24);
      const pipeIn = circleYZ(-fl * 0.4, 0, 0, pipeR, 24);
      const rawLines: RawWireLine[] = [
        { pts3: capFace, closed: true, loftGroup: 'cap', stroke: COLORS.BRANCH_ARC, strokeWidth: 2 },
        { pts3: skirtEnd, closed: true, loftGroup: 'cap', stroke: COLORS.INTERSECT, strokeWidth: 1.8 },
        { pts3: pipeEnd, closed: true, loftGroup: 'pipe', shadeTint: 'steel', stroke: COLORS.HEADER, strokeWidth: 1.3, dash: '3 2', opacity: 0.75 },
        { pts3: pipeIn, closed: true, loftGroup: 'pipe', shadeTint: 'steel', stroke: COLORS.HEADER, strokeWidth: 1, dash: '3 2', opacity: 0.55 },
        // Crosshairs on closed end face
        { pts3: [[0, -jacketR, 0], [0, jacketR, 0]], stroke: COLORS.PROJECTION, strokeWidth: 0.9, opacity: 0.7 },
        { pts3: [[0, 0, -jacketR], [0, 0, jacketR]], stroke: COLORS.PROJECTION, strokeWidth: 0.9, opacity: 0.7 },
        { pts3: [[-stub * 1.1, 0, 0], [fl * 0.6, 0, 0]], stroke: COLORS.AXIS, strokeWidth: 0.8, dash: '5 3' },
      ];
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const y = jacketR * Math.cos(a);
        const z = jacketR * Math.sin(a);
        rawLines.push({ pts3: [[0, y, z], [-fl, y, z]], stroke: COLORS.BRANCH_ARC, strokeWidth: 1, opacity: 0.75 });
      }
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const y = pipeR * Math.cos(a);
        const z = pipeR * Math.sin(a);
        rawLines.push({ pts3: [[-stub, y, z], [-fl * 0.4, y, z]], stroke: COLORS.HEADER, strokeWidth: 0.8, dash: '3 2', opacity: 0.55 });
      }
      return (
        <Wireframe3D
          rawLines={rawLines}
          title="3D 1-PC Blind Cap"
          subtitle={`Jacket Ø ${jacketOD.toFixed(2)}" • Flange ${Number(flange.toFixed(3))}" • Cut Ø ${(cutR * 2).toFixed(2)}"`}
        />
      );
    }
    return null;
  },
};

export const EndCap2PcModule: LayoutModule = {
  type: 'endcap-2pc',
  label: '2-PC End Cap (Split Penetration)',
  procedure: END_CAP_2PC_PROCEDURE,

  calculate: (params) => {
    const { pipeOD, pipeR, jacketOD, jacketR, flange, lap, cutR } = resolveEndCapDims(params);
    const outerBlankW = cutR;
    const innerBlankW = cutR + lap;
    const halfBlankH = cutR * 2;

    return {
      results: [
        { label: 'Jacket OD (Bend Ø)', value: jacketOD.toFixed(3), unit: 'in' },
        { label: 'Pipe Hole OD (Cutout)', value: pipeOD.toFixed(3), unit: 'in' },
        { label: 'Outer Cut Radius (R)', value: cutR.toFixed(3), unit: 'in' },
        { label: 'Inner Pipe Radius (r)', value: pipeR.toFixed(3), unit: 'in' },
        { label: 'Inner Lap Tab', value: lap.toFixed(3), unit: 'in' },
        { label: 'Outer Blank Flush (W × H)', value: `${outerBlankW.toFixed(2)} × ${halfBlankH.toFixed(2)}`, unit: 'in' },
        { label: 'Inner Blank w/ Tab (W × H)', value: `${innerBlankW.toFixed(2)} × ${halfBlankH.toFixed(2)}`, unit: 'in' },
      ],
      ordinates: [],
      validation: {
        isFeasible: jacketOD > pipeOD,
        metrics: [],
      },
    };
  },

  Inputs: (props) => <SharedInputs {...props} showSplitLap={true} />,

  Renderer: ({ view, params }) => {
    const { pipeOD, pipeR, jacketOD, jacketR, flange, lap, cutR } = resolveEndCapDims(params);
    const scale = 84 / Math.max(cutR, 4);
    const sCutR = cutR * scale;
    const sJacR = jacketR * scale;
    const sPipeR = pipeR * scale;
    const sFlange = Math.max(8, flange * scale);
    const sLap = Math.min(sCutR * 0.45, Math.max(6, lap * scale));

    if (view === DraftView.ELEVATION) {
      const leftLen = 92;
      const rightLen = 78;
      return (
        <g transform="translate(0, 0)">
          {/* Insulated section on left */}
          <rect x={-leftLen} y={-sJacR} width={leftLen} height={sJacR * 2} fill="rgba(71,85,105,0.22)" stroke={COLORS.HEADER} strokeWidth="1.8" />
          {/* Continuing bare pipe passing all the way through */}
          <rect x={-leftLen} y={-sPipeR} width={leftLen + rightLen} height={sPipeR * 2} fill="rgba(6,182,212,0.12)" stroke={COLORS.PROJECTION} strokeWidth="2" />
          {/* 2-PC Split End Cap top & bottom halves */}
          <path
            d={`M ${-sFlange} ${-sJacR - 2} L 2 ${-sJacR - 2} L 2 ${-sPipeR} L ${-sFlange} ${-sPipeR}`}
            fill="rgba(249,115,22,0.18)"
            stroke={COLORS.BRANCH_ARC}
            strokeWidth="2.5"
          />
          <path
            d={`M ${-sFlange} ${sJacR + 2} L 2 ${sJacR + 2} L 2 ${sPipeR} L ${-sFlange} ${sPipeR}`}
            fill="rgba(249,115,22,0.18)"
            stroke={COLORS.BRANCH_ARC}
            strokeWidth="2.5"
          />
          <line x1={-leftLen - 8} y1={0} x2={rightLen + 10} y2={0} stroke={COLORS.AXIS} strokeWidth="0.9" strokeDasharray="6 3" />
          <DimensionLine x1={-leftLen + 14} y1={-sJacR} x2={-leftLen + 14} y2={sJacR} label={`OD: ${jacketOD.toFixed(2)}"`} color={COLORS.DIM} />
          <DimensionLine x1={rightLen - 16} y1={-sPipeR} x2={rightLen - 16} y2={sPipeR} label={`Pipe: ${pipeOD.toFixed(2)}"`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="endCap-lbl-6" x={0} y={sJacR + 26} text="2-PC Penetration Cap Elevation" fontSize={9} color={COLORS.DIM} textAnchor="middle" className="uppercase tracking-[0.2em]" />
        </g>
      );
    }

    if (view === DraftView.PROFILE) {
      const tabW = Math.min(sLap, Math.sqrt(Math.max(0, sJacR * sJacR - sPipeR * sPipeR)) * 0.9);
      const tabTopY = -Math.sqrt(Math.max(0, sJacR * sJacR - tabW * tabW));
      const tabBotY = Math.sqrt(Math.max(0, sJacR * sJacR - tabW * tabW));
      return (
        <g transform="translate(0, 0)">
          {/* Inner half (left, cyan) with lap tab extending right (+x) under Outer half */}
          <path
            d={`M ${tabW} ${tabTopY} A ${sJacR} ${sJacR} 0 1 0 ${tabW} ${tabBotY} L ${tabW} ${sPipeR} L 0 ${sPipeR} A ${sPipeR} ${sPipeR} 0 0 1 0 ${-sPipeR} L ${tabW} ${-sPipeR} Z`}
            fill="rgba(6,182,212,0.14)"
            stroke={COLORS.PROJECTION}
            strokeWidth="2.0"
          />
          {/* Overlap zone (Inner tab tucked under Outer half from x=0 to +tabW) */}
          {tabW > 0 && (
            <>
              <rect x={0} y={tabTopY} width={tabW} height={-sPipeR - tabTopY} fill="rgba(244,63,94,0.22)" stroke={COLORS.INTERSECT} strokeWidth="1" strokeDasharray="3 2" />
              <rect x={0} y={sPipeR} width={tabW} height={tabBotY - sPipeR} fill="rgba(244,63,94,0.22)" stroke={COLORS.INTERSECT} strokeWidth="1" strokeDasharray="3 2" />
            </>
          )}
          {/* Outer half (right, orange) cut flush at vertical centerline (x = 0) */}
          <path
            d={`M 0 ${-sJacR} A ${sJacR} ${sJacR} 0 0 1 0 ${sJacR} L 0 ${sPipeR} A ${sPipeR} ${sPipeR} 0 0 0 0 ${-sPipeR} Z`}
            fill="rgba(249,115,22,0.15)"
            stroke={COLORS.BRANCH_ARC}
            strokeWidth="2.3"
          />
          {/* Centerline */}
          <line x1={0} y1={-sJacR - 8} x2={0} y2={sJacR + 8} stroke={COLORS.AXIS} strokeWidth="0.9" strokeDasharray="4 2" />
          {/* Continuing bare pipe center */}
          <circle cx={0} cy={0} r={sPipeR} fill="#0f172a" stroke={COLORS.DIM} strokeWidth="1.5" />
          <DraftLabel id="endCap-lbl-7" x={0} y={3} text="PIPE" fontSize={6.5} color={COLORS.TEXT_CYAN} textAnchor="middle" />
          <DraftLabel id="endCap-lbl-8" x={-sJacR * 0.65} y={3} text="INNER" fontSize={6.5} color={COLORS.TEXT_CYAN} textAnchor="middle" />
          <DraftLabel id="endCap-lbl-9" x={sJacR * 0.65} y={3} text="OUTER" fontSize={6.5} color={COLORS.TEXT_ORANGE} textAnchor="middle" />
          <DraftLabel id="endCap-lbl-10" x={0} y={sJacR + 22} text="Assembled 2-PC Split Profile" fontSize={9} color={COLORS.DIM} textAnchor="middle" className="uppercase tracking-[0.2em]" />
          <DraftLabel id="endCap-lbl-11" x={0} y={sJacR + 33} text={`Outer Flush @ CL • Inner Tab ${Number(lap.toFixed(3))}" • Jacket Ø ${jacketOD.toFixed(2)}"`} fontSize={6.8} color={COLORS.TEXT_ORANGE} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      // Show BOTH flat patterns side-by-side: INNER (with lap tab) on left, OUTER (flush at centerline) on right
      const pScale = 64 / Math.max(cutR, 4);
      const pCutR = cutR * pScale;
      const pJacR = jacketR * pScale;
      const pPipeR = pipeR * pScale;
      const pLap = Math.min(pCutR * 0.45, Math.max(5, lap * pScale));

      const innerCx = -24; // left piece curves left (-x), tab extends right (+pLap past innerCx)
      const outerCx = 24;  // right piece curves right (+x), cut flush at outerCx

      const innerPath = [
        `M ${innerCx + pLap} ${-pCutR}`,
        `L ${innerCx} ${-pCutR}`,
        `A ${pCutR} ${pCutR} 0 0 0 ${innerCx} ${pCutR}`,
        `L ${innerCx + pLap} ${pCutR}`,
        `L ${innerCx + pLap} ${pPipeR}`,
        `L ${innerCx} ${pPipeR}`,
        `A ${pPipeR} ${pPipeR} 0 0 1 ${innerCx} ${-pPipeR}`,
        `L ${innerCx + pLap} ${-pPipeR}`,
        'Z',
      ].join(' ');

      const outerPath = [
        `M ${outerCx} ${-pCutR}`,
        `A ${pCutR} ${pCutR} 0 0 1 ${outerCx} ${pCutR}`,
        `L ${outerCx} ${pPipeR}`,
        `A ${pPipeR} ${pPipeR} 0 0 0 ${outerCx} ${-pPipeR}`,
        'Z',
      ].join(' ');

      const notches = 7;
      return (
        <g transform="translate(0, -4)">
          {/* INNER HALF (WITH TAB) */}
          <MetalSheet d={innerPath} fill="rgba(6,182,212,0.10)" stroke={COLORS.PROJECTION} />
          <path d={innerPath} fill="none" stroke={COLORS.PROJECTION} strokeWidth="2.1" />
          <path
            d={`M ${innerCx} ${-pJacR} A ${pJacR} ${pJacR} 0 0 0 ${innerCx} ${pJacR}`}
            fill="none"
            stroke={COLORS.BEND}
            strokeWidth="1.3"
            strokeDasharray="4 2"
          />
          <line x1={innerCx} y1={-pCutR - 8} x2={innerCx} y2={pCutR + 8} stroke={COLORS.INTERSECT} strokeWidth="1.1" strokeDasharray="4 2" />
          {Array.from({ length: notches }).map((_, i) => {
            const a = Math.PI / 2 + (i / (notches - 1)) * Math.PI;
            return (
              <line
                key={`in-${i}`}
                x1={innerCx + pJacR * Math.cos(a)}
                y1={pJacR * Math.sin(a)}
                x2={innerCx + pCutR * Math.cos(a)}
                y2={pCutR * Math.sin(a)}
                stroke={COLORS.PROJECTION}
                strokeWidth="0.7"
                opacity="0.65"
              />
            );
          })}
          <DimensionLine x1={innerCx} y1={-pCutR - 11} x2={innerCx + pLap} y2={-pCutR - 11} label={`Tab ${Number(lap.toFixed(3))}"`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="endCap-lbl-12" x={innerCx - pCutR * 0.45} y={pCutR + 13} text="INNER (W/ TAB)" fontSize={6.8} color={COLORS.TEXT_CYAN} textAnchor="middle" />

          {/* OUTER HALF (FLUSH AT CENTERLINE) */}
          <MetalSheet d={outerPath} fill="rgba(249,115,22,0.10)" stroke={COLORS.BRANCH_ARC} />
          <path d={outerPath} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="2.1" />
          <path
            d={`M ${outerCx} ${-pJacR} A ${pJacR} ${pJacR} 0 0 1 ${outerCx} ${pJacR}`}
            fill="none"
            stroke={COLORS.BEND}
            strokeWidth="1.3"
            strokeDasharray="4 2"
          />
          <line x1={outerCx} y1={-pCutR - 8} x2={outerCx} y2={pCutR + 8} stroke={COLORS.BRANCH_ARC} strokeWidth="1.1" strokeDasharray="4 2" />
          {Array.from({ length: notches }).map((_, i) => {
            const a = -Math.PI / 2 + (i / (notches - 1)) * Math.PI;
            return (
              <line
                key={`out-${i}`}
                x1={outerCx + pJacR * Math.cos(a)}
                y1={pJacR * Math.sin(a)}
                x2={outerCx + pCutR * Math.cos(a)}
                y2={pCutR * Math.sin(a)}
                stroke={COLORS.BRANCH_ARC}
                strokeWidth="0.7"
                opacity="0.65"
              />
            );
          })}
          <DimensionLine x1={outerCx} y1={0} x2={outerCx + pCutR} y2={0} label={`R ${cutR.toFixed(2)}"`} color={COLORS.TEXT_ORANGE} />
          <DraftLabel id="endCap-lbl-15" x={outerCx + pCutR * 0.45} y={pCutR + 13} text="OUTER (FLUSH)" fontSize={6.8} color={COLORS.TEXT_ORANGE} textAnchor="middle" />

          <DraftLabel id="endCap-lbl-13" x={0} y={pCutR + 27} text="2-PC Flat Patterns (Inner Tab + Outer Flush)" fontSize={8.5} color={COLORS.TEXT_ORANGE} textAnchor="middle" className="uppercase tracking-[0.16em]" />
          <DraftLabel id="endCap-lbl-14" x={0} y={pCutR + 38} text={`R=${cutR.toFixed(2)}" • Bend r=${jacketR.toFixed(2)}" • Hole Ø=${pipeOD.toFixed(2)}" • Inner Tab=${Number(lap.toFixed(3))}"`} fontSize={6.8} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const fl = Math.max(flange, 0.5);
      const pipeLen = Math.max(jacketOD * 0.9, 5);
      const segs = 20;
      // Outer half (Orange, +Z) is cut FLUSH at centerline (z = 0).
      // Inner half (Cyan, -Z) tucks behind Outer and carries the full Lap tab extending past z = 0 into +Z.
      const maxTab = Math.max(0, Math.sqrt(Math.max(0, jacketR * jacketR - pipeR * pipeR)) * 0.9);
      const innerTab = lap > 0 ? Math.min(lap, maxTab, jacketR * 0.72) : 0;
      const innerTabAngle = innerTab > 0 ? Math.asin(Math.min(0.92, innerTab / Math.max(jacketR, 0.1))) : 0;
      const sheetOffset = Math.max(0.14, jacketR * 0.04); // Outer sits slightly proud over Inner tab

      const buildHalfArc = (xPos: number, r: number, signZ: 1 | -1, extraAngle = 0): Vec3[] => {
        const pts: Vec3[] = [];
        const aStart = -Math.PI / 2 - extraAngle;
        const aEnd = Math.PI / 2 + extraAngle;
        for (let i = 0; i <= segs; i++) {
          const a = aStart + (i / segs) * (aEnd - aStart);
          pts.push([xPos, r * Math.sin(a), signZ * r * Math.cos(a)]);
        }
        return pts;
      };

      const rawLines: RawWireLine[] = [
        // Continuing bare pipe passing straight through
        { pts3: circleYZ(-pipeLen, 0, 0, pipeR, 24), closed: true, loftGroup: 'pipe', shadeTint: 'steel', stroke: COLORS.HEADER, strokeWidth: 1.5 },
        { pts3: circleYZ(pipeLen, 0, 0, pipeR, 24), closed: true, loftGroup: 'pipe', shadeTint: 'steel', stroke: COLORS.HEADER, strokeWidth: 1.5 },
        { pts3: [[-pipeLen * 1.15, 0, 0], [pipeLen * 1.15, 0, 0]], stroke: COLORS.AXIS, strokeWidth: 0.8, dash: '5 3' },
      ];

      // Longitudinal ribs on bare pipe
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const y = pipeR * Math.cos(a);
        const z = pipeR * Math.sin(a);
        rawLines.push({ pts3: [[-pipeLen, y, z], [pipeLen, y, z]], stroke: COLORS.HEADER, strokeWidth: 0.9, opacity: 0.55 });
      }

      // 1. INNER HALF (Cyan, -Z, x = 0) — carries the full Lap tab extending past centerline into +Z
      const inOuterFace = buildHalfArc(0, jacketR, -1, innerTabAngle);
      const inOuterSkirt = buildHalfArc(-fl, jacketR, -1, innerTabAngle);
      const inInnerCut = buildHalfArc(0, pipeR, -1, 0);
      const tabTopY = -Math.sqrt(Math.max(0, jacketR * jacketR - innerTab * innerTab));
      const tabBotY = Math.sqrt(Math.max(0, jacketR * jacketR - innerTab * innerTab));

      rawLines.push({ pts3: inOuterFace, stroke: COLORS.PROJECTION, strokeWidth: 2.0 });
      rawLines.push({ pts3: inOuterSkirt, stroke: COLORS.PROJECTION, strokeWidth: 1.6 });
      rawLines.push({ pts3: inInnerCut, stroke: COLORS.INTERSECT, strokeWidth: 1.6 });
      // Inner tab straight edges (from pipe cutout at z=0 -> +innerTab -> outer rim -> skirt)
      rawLines.push({
        pts3: [
          inInnerCut[0],
          [0, -pipeR, innerTab],
          [0, tabTopY, innerTab],
          [-fl, tabTopY, innerTab],
        ],
        stroke: COLORS.PROJECTION,
        strokeWidth: 1.8,
      });
      rawLines.push({
        pts3: [
          inInnerCut[segs],
          [0, pipeR, innerTab],
          [0, tabBotY, innerTab],
          [-fl, tabBotY, innerTab],
        ],
        stroke: COLORS.PROJECTION,
        strokeWidth: 1.8,
      });
      for (let k = 0; k <= 6; k++) {
        const idx = Math.round((k / 6) * segs);
        rawLines.push({ pts3: [inOuterFace[idx], inOuterSkirt[idx]], stroke: COLORS.PROJECTION, strokeWidth: 0.9, opacity: 0.7 });
      }

      // 2. OUTER HALF (Orange, +Z, x = +sheetOffset) — cut FLUSH at centerline (z = 0), lapping over Inner tab
      const outOuterFace = buildHalfArc(sheetOffset, jacketR, 1, 0);
      const outOuterSkirt = buildHalfArc(-fl + sheetOffset, jacketR, 1, 0);
      const outInnerCut = buildHalfArc(sheetOffset, pipeR, 1, 0);

      rawLines.push({ pts3: outOuterFace, stroke: COLORS.BRANCH_ARC, strokeWidth: 2.2 });
      rawLines.push({ pts3: outOuterSkirt, stroke: COLORS.BRANCH_ARC, strokeWidth: 1.7 });
      rawLines.push({ pts3: outInnerCut, stroke: COLORS.INTERSECT, strokeWidth: 1.6 });
      // Flush centerline edges on Outer half (z = 0)
      rawLines.push({ pts3: [outInnerCut[0], outOuterFace[0], outOuterSkirt[0]], stroke: COLORS.BRANCH_ARC, strokeWidth: 2.0 });
      rawLines.push({ pts3: [outInnerCut[segs], outOuterFace[segs], outOuterSkirt[segs]], stroke: COLORS.BRANCH_ARC, strokeWidth: 2.0 });
      for (let k = 0; k <= 6; k++) {
        const idx = Math.round((k / 6) * segs);
        rawLines.push({ pts3: [outOuterFace[idx], outOuterSkirt[idx]], stroke: COLORS.BRANCH_ARC, strokeWidth: 0.9, opacity: 0.75 });
      }

      // Dashed overlap indicator on the Inner tab tucked behind Outer
      if (innerTab > 0) {
        rawLines.push({
          pts3: [[0, -pipeR, innerTab], [0, tabTopY, innerTab]],
          stroke: COLORS.INTERSECT,
          strokeWidth: 1.2,
          dash: '3 2',
          opacity: 0.95,
        });
        rawLines.push({
          pts3: [[0, pipeR, innerTab], [0, tabBotY, innerTab]],
          stroke: COLORS.INTERSECT,
          strokeWidth: 1.2,
          dash: '3 2',
          opacity: 0.95,
        });
      }

      return (
        <Wireframe3D
          rawLines={rawLines}
          title="3D 2-PC Split End Cap"
          subtitle={`Outer Flush @ CL • Inner Tab ${Number(lap.toFixed(3))}" • Flange ${Number(flange.toFixed(3))}"`}
        />
      );
    }
    return null;
  },
};
