import { useContext } from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { DraftView } from '../../../types';
import {
  DEFAULT_DRAFTING_LAYERS,
  DimensionLine,
  DraftingVisualContext,
  DraftLabel,
  MetalSheet,
  Wireframe3D,
} from '../DraftingPrimitives';
import { RawWireLine, Vec3, circleYZ } from '../../../utils/wireframe3d';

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
  LAP: '#3b82f6',
  HEM: '#a855f7',
  CRIMP: '#f97316',
};

export function resolveEndCapDims(params: any) {
  const pipeOD = Number(params.mainDiameter) > 0 ? Number(params.mainDiameter) : 6.625;
  const insul = Math.max(0, Number(params.insulationThickness ?? params.thickness ?? 1.5));

  // Explicit bead & crimp allowances with backward-compatible fallback from legacy beadCrimpAllowance
  const hasExplicitBead = params.beadAllowance !== undefined && Number.isFinite(Number(params.beadAllowance));
  const hasExplicitCrimp = params.crimpAllowance !== undefined && Number.isFinite(Number(params.crimpAllowance));
  const legacyFlange =
    params.beadCrimpAllowance !== undefined && Number.isFinite(Number(params.beadCrimpAllowance))
      ? Math.max(0, Number(params.beadCrimpAllowance))
      : null;

  let bead: number;
  let crimp: number;
  if (hasExplicitBead || hasExplicitCrimp) {
    bead = hasExplicitBead ? Math.max(0, Number(params.beadAllowance)) : 0.25;
    crimp = hasExplicitCrimp ? Math.max(0, Number(params.crimpAllowance)) : 0.5;
  } else if (legacyFlange !== null) {
    bead = Math.min(0.25, legacyFlange);
    crimp = Math.max(0, Number((legacyFlange - bead).toFixed(4)));
  } else {
    bead = 0.25;
    crimp = 0.5;
  }

  const flange = bead + crimp;
  const lap = Math.max(0, Number(params.lap ?? 1.0));
  const hem = Math.max(0, Number(params.hemAllowance ?? 0.375));

  const jacketOD = pipeOD + 2 * insul;
  const jacketR = jacketOD / 2; // Outer Radius (insulation jacket bend line)
  const pipeR = pipeOD / 2;     // Inner Radius (pipe cutout)
  const beadR = jacketR + bead;
  const cutR = jacketR + bead + crimp;

  return { pipeOD, pipeR, insul, bead, crimp, flange, lap, hem, jacketOD, jacketR, beadR, cutR };
}

const END_CAP_1PC_PROCEDURE = {
  method: 'Radial Line' as const,
  authority: 'ASTM C1729 / MICA Standard',
  standardReference: '1-Piece Blind Pipe End Cap (Outer R + Bead + Crimp)',
  steps: [
    {
      phase: 'Descriptive' as const,
      title: 'Measure Outer Jacket Radius',
      description:
        'Confirm Bare Pipe OD + 2 × Insulation Thickness to set the exact Outer Radius (Jacket OD / 2) bend line.',
    },
    {
      phase: 'Development' as const,
      title: 'Scribe Outer, Bead & Crimp Cut Circles',
      description:
        'From a single center punch, strike three concentric circles: Outer Radius (Jacket R), Bead Line (Outer R + Bead), and Total Cut Radius (Outer R + Bead + Crimp).',
    },
    {
      phase: 'Fabrication' as const,
      title: 'Notch Crimp Skirt, Swage Bead & Fold 90°',
      description:
        'Shear to the outer cut circle, V-notch the crimp skirt up to the bead/bend line, turn the skirt 90° uniformly, and seat over the straight jacket.',
    },
  ],
};

const END_CAP_2PC_PROCEDURE = {
  method: 'Radial Line' as const,
  authority: 'ASTM C1729 / MICA Standard',
  standardReference: '2-Piece Split Penetration End Cap (Part A Hem + Part B Lap)',
  steps: [
    {
      phase: 'Descriptive' as const,
      title: 'Verify Outer Jacket R & Inner Pipe Cutout R',
      description:
        'Confirm Insulated Jacket OD for the Outer Radius (90° turn-down flange) and Bare Pipe OD for the Inner Radius pipe cutout.',
    },
    {
      phase: 'Development' as const,
      title: 'Lay Out Part A (Hem) & Part B (Lap) Flat Blanks',
      description:
        'Strike Inner Pipe Cutout R, Outer Jacket R, Bead R (Outer R + Bead), and Total Cut R (Outer R + Bead + Crimp). Add the Part A Hem allowance along Part A’s straight centerline edge, and extend Part B past the centerline by the full Part B Lap tab.',
    },
    {
      phase: 'Fabrication' as const,
      title: 'Hem Part A, Fold Crimp Skirts & Assemble',
      description:
        'Fold the safety hem flat along Part A’s centerline, notch and turn both outer bead/crimp skirts 90°, seat Part B (lapped half) behind the pipe first, lap hemmed Part A cleanly over Part B’s tab, and fasten through the overlap.',
    },
  ],
};

export const EndCap1PcModule: LayoutModule = {
  type: 'endcap-1pc',
  label: '1-PC End Cap (Blind)',
  procedure: END_CAP_1PC_PROCEDURE,

  calculate: (params) => {
    const { pipeOD, jacketOD, jacketR, bead, crimp, flange, beadR, cutR } = resolveEndCapDims(params);
    const cutOD = cutR * 2;
    const tabCount = jacketOD > 10 ? 16 : 12;
    const tabSpacing = (Math.PI * jacketOD) / tabCount;

    return {
      results: [
        { label: 'Insulated Jacket OD', value: jacketOD.toFixed(3), unit: 'in', group: 'fit' },
        { label: 'Outer Radius (Jacket R)', value: jacketR.toFixed(3), unit: 'in', group: 'fit' },
        { label: 'Bare Pipe OD', value: pipeOD.toFixed(3), unit: 'in', group: 'fit' },

        { label: 'Bead Allowance', value: bead.toFixed(3), unit: 'in', group: 'allowances' },
        { label: 'Crimp Allowance', value: crimp.toFixed(3), unit: 'in', group: 'allowances' },
        { label: 'Total Skirt (Bead + Crimp)', value: flange.toFixed(3), unit: 'in', group: 'allowances' },

        { label: 'Bead Line Radius (R + Bead)', value: beadR.toFixed(3), unit: 'in', group: 'layout' },
        { label: 'Cut Trammel Radius (R + Bead + Crimp)', value: cutR.toFixed(3), unit: 'in', group: 'layout' },
        { label: 'Outer Cut Blank Ø', value: cutOD.toFixed(3), unit: 'in', group: 'layout' },
        { label: `Crimp Notch Spacing (${tabCount}×)`, value: tabSpacing.toFixed(3), unit: 'in', group: 'layout' },
      ],
      ordinates: [],
      validation: {
        isFeasible: jacketOD > pipeOD,
        metrics: [],
      },
    };
  },

  Renderer: ({ view, params }) => {
    const { layers = DEFAULT_DRAFTING_LAYERS } = useContext(DraftingVisualContext);
    const { pipeOD, pipeR, jacketOD, jacketR, bead, crimp, flange, beadR, cutR } = resolveEndCapDims(params);
    const scale = 86 / Math.max(cutR, 4);
    const sCutR = cutR * scale;
    const sBeadR = beadR * scale;
    const sJacR = jacketR * scale;
    const sPipeR = pipeR * scale;
    const sFlange = Math.max(8, flange * scale);

    if (view === DraftView.ELEVATION) {
      const runLen = 95;
      return (
        <g transform="translate(0, 0)">
          <rect x={-runLen} y={-sJacR} width={runLen} height={sJacR * 2} fill="rgba(71,85,105,0.22)" stroke={COLORS.HEADER} strokeWidth="1.8" />
          <rect x={-runLen} y={-sPipeR} width={runLen - 12} height={sPipeR * 2} fill="none" stroke={COLORS.DIM} strokeWidth="1.2" strokeDasharray="4 3" />
          <path
            d={`M ${-sFlange} ${-sJacR - 2} L 2 ${-sJacR - 2} L 2 ${sJacR + 2} L ${-sFlange} ${sJacR + 2}`}
            fill="rgba(249,115,22,0.12)"
            stroke={COLORS.BRANCH_ARC}
            strokeWidth="2.8"
          />
          <line x1={-runLen - 10} y1={0} x2={22} y2={0} stroke={COLORS.AXIS} strokeWidth="0.9" strokeDasharray="6 3" />
          <DimensionLine x1={-sFlange} y1={-sJacR - 18} x2={2} y2={-sJacR - 18} label={`Bead+Crimp: ${Number(flange.toFixed(3))}"`} color={COLORS.TEXT_ORANGE} />
          <DimensionLine x1={18} y1={-sJacR} x2={18} y2={sJacR} label={`Outer Ø: ${jacketOD.toFixed(2)}"`} color={COLORS.TEXT_CYAN} />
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
          <DimensionLine x1={-sJacR} y1={-sJacR - 14} x2={sJacR} y2={-sJacR - 14} label={`Outer Ø: ${jacketOD.toFixed(2)}"`} color={COLORS.TEXT_ORANGE} />
          <DraftLabel id="endCap-lbl-2" x={0} y={sJacR + 24} text="1-PC Cap End Profile" fontSize={9} color={COLORS.DIM} textAnchor="middle" className="uppercase tracking-[0.2em]" />
          <DraftLabel id="endCap-lbl-3" x={0} y={sJacR + 35} text={`Outer R ${jacketR.toFixed(2)}" • Pipe Ø ${pipeOD.toFixed(2)}" (Blind)`} fontSize={7} color={COLORS.TEXT_CYAN} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      const notches = 16;
      return (
        <g transform="translate(0, -8)">
          {/* Outer shear circle (Outer R + Bead + Crimp) */}
          {layers.cut && (
            <circle cx={0} cy={0} r={sCutR} fill="rgba(6,182,212,0.08)" stroke={COLORS.INTERSECT} strokeWidth="2.4" filter="url(#glow)" />
          )}
          {/* Bead line circle (Outer R + Bead) */}
          {layers.beadCrimp && bead > 0 && (
            <circle cx={0} cy={0} r={sBeadR} fill="none" stroke={COLORS.PROJECTION} strokeWidth="1.25" strokeDasharray="3 2" />
          )}
          {/* Outer Jacket Bend Circle (Outer R) */}
          {layers.beadCrimp && (
            <circle cx={0} cy={0} r={sJacR} fill="none" stroke={COLORS.BEND} strokeWidth="1.6" strokeDasharray="5 2" />
          )}
          {/* Radial V-notch crimp lines across crimp skirt */}
          {layers.beadCrimp &&
            crimp > 0 &&
            Array.from({ length: notches }).map((_, i) => {
              const a = (i / notches) * Math.PI * 2;
              return (
                <line
                  key={i}
                  x1={sBeadR * Math.cos(a)}
                  y1={sBeadR * Math.sin(a)}
                  x2={sCutR * Math.cos(a)}
                  y2={sCutR * Math.sin(a)}
                  stroke={COLORS.CRIMP}
                  strokeWidth="0.9"
                  strokeDasharray="2 1.5"
                  opacity="0.85"
                />
              );
            })}
          <circle cx={0} cy={0} r={2} fill={COLORS.TEXT_ORANGE} />

          {/* Explicit Radii Dimensions */}
          <DimensionLine id="ec1-dim-cut" x1={0} y1={0} x2={sCutR} y2={0} label={`Cut R: ${cutR.toFixed(2)}"`} color={COLORS.INTERSECT} />
          <DimensionLine
            id="ec1-dim-outer"
            x1={0}
            y1={0}
            x2={-sJacR * 0.707}
            y2={-sJacR * 0.707}
            label={`Outer R: ${jacketR.toFixed(2)}"`}
            color={COLORS.BEND}
          />
          {bead > 0 && (
            <DraftLabel
              id="ec1-lbl-bead"
              x={0}
              y={-(sJacR + sBeadR) / 2 - 2}
              text={`BEAD ${Number(bead.toFixed(3))}"`}
              fontSize={5.8}
              color={COLORS.PROJECTION}
            />
          )}
          {crimp > 0 && (
            <DraftLabel
              id="ec1-lbl-crimp"
              x={0}
              y={(sBeadR + sCutR) / 2 + 4}
              text={`CRIMP ${Number(crimp.toFixed(3))}"`}
              fontSize={5.8}
              color={COLORS.CRIMP}
            />
          )}

          <DraftLabel id="endCap-lbl-4" x={0} y={sCutR + 20} text="1-PC Flat Circular Blank" fontSize={9} color={COLORS.TEXT_ORANGE} textAnchor="middle" className="uppercase tracking-[0.18em]" />
          <DraftLabel
            id="endCap-lbl-5"
            x={0}
            y={sCutR + 33}
            text={`Outer R=${jacketR.toFixed(2)}" • Bead=${Number(bead.toFixed(3))}" • Crimp=${Number(crimp.toFixed(3))}" • Cut R=${cutR.toFixed(2)}"`}
            fontSize={6.8}
            color={COLORS.DIM}
            textAnchor="middle"
          />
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
          subtitle={`Outer R ${jacketR.toFixed(2)}" • Bead ${Number(bead.toFixed(3))}" • Crimp ${Number(crimp.toFixed(3))}"`}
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
    const { pipeOD, pipeR, jacketOD, jacketR, bead, crimp, flange, lap, hem, beadR, cutR } = resolveEndCapDims(params);
    const partABlankW = cutR + hem;
    const partBBlankW = cutR + lap;
    const halfBlankH = cutR * 2;

    return {
      results: [
        { label: 'Insulated Jacket OD', value: jacketOD.toFixed(3), unit: 'in', group: 'fit' },
        { label: 'Outer Radius (Jacket R)', value: jacketR.toFixed(3), unit: 'in', group: 'fit' },
        { label: 'Pipe Cutout OD', value: pipeOD.toFixed(3), unit: 'in', group: 'fit' },
        { label: 'Inner Radius (Pipe Cutout)', value: pipeR.toFixed(3), unit: 'in', group: 'fit' },

        { label: 'Bead Allowance', value: bead.toFixed(3), unit: 'in', group: 'allowances' },
        { label: 'Crimp Allowance', value: crimp.toFixed(3), unit: 'in', group: 'allowances' },
        { label: 'Part A Hem Allowance', value: hem.toFixed(3), unit: 'in', group: 'allowances' },
        { label: 'Part B Lap Allowance', value: lap.toFixed(3), unit: 'in', group: 'allowances' },

        { label: 'Bead Line Radius (R + Bead)', value: beadR.toFixed(3), unit: 'in', group: 'parts' },
        { label: 'Total Cut Radius (R + Bead + Crimp)', value: cutR.toFixed(3), unit: 'in', group: 'parts' },
        { label: 'Part A Blank w/ Hem (W × H)', value: `${partABlankW.toFixed(2)} × ${halfBlankH.toFixed(2)}`, unit: 'in', group: 'parts', note: `Cut R + ${Number(hem.toFixed(3))}" Hem` },
        { label: 'Part B Blank w/ Lap (W × H)', value: `${partBBlankW.toFixed(2)} × ${halfBlankH.toFixed(2)}`, unit: 'in', group: 'parts', note: `Cut R + ${Number(lap.toFixed(3))}" Lap` },
      ],
      ordinates: [],
      validation: {
        isFeasible: jacketOD > pipeOD && flange >= 0,
        metrics: [],
      },
    };
  },

  Renderer: ({ view, params }) => {
    const { layers = DEFAULT_DRAFTING_LAYERS } = useContext(DraftingVisualContext);
    const { pipeOD, pipeR, jacketOD, jacketR, bead, crimp, flange, lap, hem, beadR, cutR } = resolveEndCapDims(params);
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
          <rect x={-leftLen} y={-sJacR} width={leftLen} height={sJacR * 2} fill="rgba(71,85,105,0.22)" stroke={COLORS.HEADER} strokeWidth="1.8" />
          <rect x={-leftLen} y={-sPipeR} width={leftLen + rightLen} height={sPipeR * 2} fill="rgba(6,182,212,0.12)" stroke={COLORS.PROJECTION} strokeWidth="2" />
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
          <DimensionLine x1={-leftLen + 14} y1={-sJacR} x2={-leftLen + 14} y2={sJacR} label={`Outer Ø: ${jacketOD.toFixed(2)}"`} color={COLORS.DIM} />
          <DimensionLine x1={rightLen - 16} y1={-sPipeR} x2={rightLen - 16} y2={sPipeR} label={`Pipe Cutout: ${pipeOD.toFixed(2)}"`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="endCap-lbl-6" x={0} y={sJacR + 26} text="2-PC Split Cap Elevation" fontSize={9} color={COLORS.DIM} textAnchor="middle" className="uppercase tracking-[0.2em]" />
        </g>
      );
    }

    if (view === DraftView.PROFILE) {
      const tabW = Math.min(sLap, Math.sqrt(Math.max(0, sJacR * sJacR - sPipeR * sPipeR)) * 0.9);
      const tabTopY = -Math.sqrt(Math.max(0, sJacR * sJacR - tabW * tabW));
      const tabBotY = Math.sqrt(Math.max(0, sJacR * sJacR - tabW * tabW));
      return (
        <g transform="translate(0, 0)">
          {/* Part B (Left, cyan) with lap tab extending right (+x) behind Part A */}
          <path
            d={`M ${tabW} ${tabTopY} A ${sJacR} ${sJacR} 0 1 0 ${tabW} ${tabBotY} L ${tabW} ${sPipeR} L 0 ${sPipeR} A ${sPipeR} ${sPipeR} 0 0 1 0 ${-sPipeR} L ${tabW} ${-sPipeR} Z`}
            fill="rgba(6,182,212,0.14)"
            stroke={COLORS.PROJECTION}
            strokeWidth="2.0"
          />
          {/* Overlap zone (Part B lap tucked under Part A) */}
          {tabW > 0 && (
            <>
              <rect x={0} y={tabTopY} width={tabW} height={-sPipeR - tabTopY} fill="rgba(59,130,246,0.22)" stroke={COLORS.LAP} strokeWidth="1" strokeDasharray="3 2" />
              <rect x={0} y={sPipeR} width={tabW} height={tabBotY - sPipeR} fill="rgba(59,130,246,0.22)" stroke={COLORS.LAP} strokeWidth="1" strokeDasharray="3 2" />
            </>
          )}
          {/* Part A (Right, orange) with hemmed centerline edge */}
          <path
            d={`M 0 ${-sJacR} A ${sJacR} ${sJacR} 0 0 1 0 ${sJacR} L 0 ${sPipeR} A ${sPipeR} ${sPipeR} 0 0 0 0 ${-sPipeR} Z`}
            fill="rgba(249,115,22,0.15)"
            stroke={COLORS.BRANCH_ARC}
            strokeWidth="2.3"
          />
          {/* Part A Hem edge highlight along x = 0 */}
          {hem > 0 && (
            <>
              <line x1={0} y1={-sJacR} x2={0} y2={-sPipeR} stroke={COLORS.HEM} strokeWidth="2.2" strokeDasharray="4 2" />
              <line x1={0} y1={sPipeR} x2={0} y2={sJacR} stroke={COLORS.HEM} strokeWidth="2.2" strokeDasharray="4 2" />
            </>
          )}
          <circle cx={0} cy={0} r={sPipeR} fill="#0f172a" stroke={COLORS.DIM} strokeWidth="1.5" />
          <DraftLabel id="endCap-lbl-7" x={0} y={3} text="PIPE" fontSize={6.5} color={COLORS.TEXT_CYAN} textAnchor="middle" />
          <DraftLabel id="endCap-lbl-8" x={-sJacR * 0.65} y={3} text="PART B (LAP)" fontSize={6.2} color={COLORS.TEXT_CYAN} textAnchor="middle" />
          <DraftLabel id="endCap-lbl-9" x={sJacR * 0.65} y={3} text="PART A (HEM)" fontSize={6.2} color={COLORS.TEXT_ORANGE} textAnchor="middle" />
          <DraftLabel id="endCap-lbl-10" x={0} y={sJacR + 22} text="Assembled 2-PC Split Profile" fontSize={9} color={COLORS.DIM} textAnchor="middle" className="uppercase tracking-[0.2em]" />
          <DraftLabel
            id="endCap-lbl-11"
            x={0}
            y={sJacR + 34}
            text={`Part A Hem ${Number(hem.toFixed(3))}" • Part B Lap ${Number(lap.toFixed(3))}" • Outer Ø ${jacketOD.toFixed(2)}"`}
            fontSize={6.8}
            color={COLORS.TEXT_ORANGE}
            textAnchor="middle"
          />
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      // Side-by-side flat patterns: PART B (with Lap) on left, PART A (with Hem) on right
      const pScale = 60 / Math.max(cutR, 4);
      const pCutR = cutR * pScale;
      const pBeadR = beadR * pScale;
      const pJacR = jacketR * pScale;
      const pPipeR = pipeR * pScale;
      const pLap = lap > 0 ? Math.min(pCutR * 0.42, Math.max(6, lap * pScale)) : 0;
      const pHem = hem > 0 ? Math.min(pCutR * 0.25, Math.max(4.5, hem * pScale)) : 0;

      const partBCx = -34; // curves left (-x), Part B Lap extends right (+pLap past partBCx)
      const partACx = 34;  // curves right (+x), Part A Hem extends left (-pHem past partACx)

      const partBPath = [
        `M ${partBCx + pLap} ${-pCutR}`,
        `L ${partBCx} ${-pCutR}`,
        `A ${pCutR} ${pCutR} 0 0 0 ${partBCx} ${pCutR}`,
        `L ${partBCx + pLap} ${pCutR}`,
        `L ${partBCx + pLap} ${pPipeR}`,
        `L ${partBCx} ${pPipeR}`,
        `A ${pPipeR} ${pPipeR} 0 0 1 ${partBCx} ${-pPipeR}`,
        `L ${partBCx + pLap} ${-pPipeR}`,
        'Z',
      ].join(' ');

      const partAPath = [
        `M ${partACx - pHem} ${-pCutR}`,
        `L ${partACx} ${-pCutR}`,
        `A ${pCutR} ${pCutR} 0 0 1 ${partACx} ${pCutR}`,
        `L ${partACx - pHem} ${pCutR}`,
        `L ${partACx - pHem} ${pPipeR}`,
        `L ${partACx} ${pPipeR}`,
        `A ${pPipeR} ${pPipeR} 0 0 0 ${partACx} ${-pPipeR}`,
        `L ${partACx - pHem} ${-pPipeR}`,
        'Z',
      ].join(' ');

      const notches = 7;
      return (
        <g transform="translate(0, -6)">
          {/* PART B (LAPPED HALF) */}
          <MetalSheet d={partBPath} fill="rgba(6,182,212,0.10)" stroke={COLORS.INTERSECT} />
          {layers.cut && <path d={partBPath} fill="none" stroke={COLORS.INTERSECT} strokeWidth="2.0" />}
          {layers.beadCrimp && (
            <path
              d={`M ${partBCx} ${-pJacR} A ${pJacR} ${pJacR} 0 0 0 ${partBCx} ${pJacR}`}
              fill="none"
              stroke={COLORS.BEND}
              strokeWidth="1.4"
              strokeDasharray="4 2"
            />
          )}
          {layers.beadCrimp && bead > 0 && (
            <path
              d={`M ${partBCx} ${-pBeadR} A ${pBeadR} ${pBeadR} 0 0 0 ${partBCx} ${pBeadR}`}
              fill="none"
              stroke={COLORS.PROJECTION}
              strokeWidth="1.1"
              strokeDasharray="3 2"
            />
          )}
          {layers.lap && pLap > 0 && (
            <line x1={partBCx} y1={-pCutR - 6} x2={partBCx} y2={pCutR + 6} stroke={COLORS.LAP} strokeWidth="1.3" strokeDasharray="5 2.5" />
          )}
          {layers.beadCrimp &&
            crimp > 0 &&
            Array.from({ length: notches }).map((_, i) => {
              const a = Math.PI / 2 + (i / (notches - 1)) * Math.PI;
              return (
                <line
                  key={`b-${i}`}
                  x1={partBCx + pBeadR * Math.cos(a)}
                  y1={pBeadR * Math.sin(a)}
                  x2={partBCx + pCutR * Math.cos(a)}
                  y2={pCutR * Math.sin(a)}
                  stroke={COLORS.CRIMP}
                  strokeWidth="0.8"
                  strokeDasharray="2 1.5"
                  opacity="0.8"
                />
              );
            })}
          {pLap > 0 && (
            <DimensionLine id="ec2-dim-lap" x1={partBCx} y1={-pCutR - 11} x2={partBCx + pLap} y2={-pCutR - 11} label={`Part B Lap ${Number(lap.toFixed(3))}"`} color={COLORS.LAP} fontSize={5.8} />
          )}
          <DimensionLine id="ec2-dim-inner" x1={partBCx} y1={0} x2={partBCx - pPipeR} y2={0} label={`Inner r ${pipeR.toFixed(2)}"`} color={COLORS.TEXT_CYAN} fontSize={5.6} />
          <DraftLabel id="endCap-lbl-12" x={partBCx - pCutR * 0.45} y={pCutR + 13} text="PART B (LAP)" fontSize={6.8} color={COLORS.TEXT_CYAN} textAnchor="middle" />

          {/* PART A (HEMMED HALF) */}
          <MetalSheet d={partAPath} fill="rgba(249,115,22,0.10)" stroke={COLORS.INTERSECT} />
          {layers.cut && <path d={partAPath} fill="none" stroke={COLORS.INTERSECT} strokeWidth="2.0" />}
          {layers.beadCrimp && (
            <path
              d={`M ${partACx} ${-pJacR} A ${pJacR} ${pJacR} 0 0 1 ${partACx} ${pJacR}`}
              fill="none"
              stroke={COLORS.BEND}
              strokeWidth="1.4"
              strokeDasharray="4 2"
            />
          )}
          {layers.beadCrimp && bead > 0 && (
            <path
              d={`M ${partACx} ${-pBeadR} A ${pBeadR} ${pBeadR} 0 0 1 ${partACx} ${pBeadR}`}
              fill="none"
              stroke={COLORS.PROJECTION}
              strokeWidth="1.1"
              strokeDasharray="3 2"
            />
          )}
          {layers.hem && pHem > 0 && (
            <line x1={partACx} y1={-pCutR - 6} x2={partACx} y2={pCutR + 6} stroke={COLORS.HEM} strokeWidth="1.4" strokeDasharray="5 2 1 2" />
          )}
          {layers.beadCrimp &&
            crimp > 0 &&
            Array.from({ length: notches }).map((_, i) => {
              const a = -Math.PI / 2 + (i / (notches - 1)) * Math.PI;
              return (
                <line
                  key={`a-${i}`}
                  x1={partACx + pBeadR * Math.cos(a)}
                  y1={pBeadR * Math.sin(a)}
                  x2={partACx + pCutR * Math.cos(a)}
                  y2={pCutR * Math.sin(a)}
                  stroke={COLORS.CRIMP}
                  strokeWidth="0.8"
                  strokeDasharray="2 1.5"
                  opacity="0.8"
                />
              );
            })}
          {pHem > 0 && (
            <DimensionLine id="ec2-dim-hem" x1={partACx - pHem} y1={-pCutR - 11} x2={partACx} y2={-pCutR - 11} label={`Part A Hem ${Number(hem.toFixed(3))}"`} color={COLORS.HEM} fontSize={5.8} />
          )}
          <DimensionLine id="ec2-dim-cut" x1={partACx} y1={0} x2={partACx + pCutR} y2={0} label={`Cut R ${cutR.toFixed(2)}"`} color={COLORS.TEXT_ORANGE} fontSize={5.8} />
          <DraftLabel id="endCap-lbl-15" x={partACx + pCutR * 0.45} y={pCutR + 13} text="PART A (HEM)" fontSize={6.8} color={COLORS.TEXT_ORANGE} textAnchor="middle" />

          <DraftLabel id="endCap-lbl-13" x={0} y={pCutR + 27} text="2-PC Flat Patterns — Part B (Lap) + Part A (Hem)" fontSize={8.2} color={COLORS.TEXT_ORANGE} textAnchor="middle" className="uppercase tracking-[0.14em]" />
          <DraftLabel
            id="endCap-lbl-14"
            x={0}
            y={pCutR + 39}
            text={`Outer R=${jacketR.toFixed(2)}" • Inner r=${pipeR.toFixed(2)}" • Bead=${Number(bead.toFixed(3))}" • Crimp=${Number(crimp.toFixed(3))}" • A Hem=${Number(hem.toFixed(3))}" • B Lap=${Number(lap.toFixed(3))}"`}
            fontSize={6.2}
            color={COLORS.DIM}
            textAnchor="middle"
          />
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const fl = Math.max(flange, 0.5);
      const pipeLen = Math.max(jacketOD * 0.9, 5);
      const segs = 20;
      const maxTab = Math.max(0, Math.sqrt(Math.max(0, jacketR * jacketR - pipeR * pipeR)) * 0.9);
      const innerTab = lap > 0 ? Math.min(lap, maxTab, jacketR * 0.72) : 0;
      const innerTabAngle = innerTab > 0 ? Math.asin(Math.min(0.92, innerTab / Math.max(jacketR, 0.1))) : 0;
      const sheetOffset = Math.max(0.14, jacketR * 0.04);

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
        { pts3: circleYZ(-pipeLen, 0, 0, pipeR, 24), closed: true, loftGroup: 'pipe', shadeTint: 'steel', stroke: COLORS.HEADER, strokeWidth: 1.5 },
        { pts3: circleYZ(pipeLen, 0, 0, pipeR, 24), closed: true, loftGroup: 'pipe', shadeTint: 'steel', stroke: COLORS.HEADER, strokeWidth: 1.5 },
        { pts3: [[-pipeLen * 1.15, 0, 0], [pipeLen * 1.15, 0, 0]], stroke: COLORS.AXIS, strokeWidth: 0.8, dash: '5 3' },
      ];

      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const y = pipeR * Math.cos(a);
        const z = pipeR * Math.sin(a);
        rawLines.push({ pts3: [[-pipeLen, y, z], [pipeLen, y, z]], stroke: COLORS.HEADER, strokeWidth: 0.9, opacity: 0.55 });
      }

      // PART B (Inner half, cyan, carries Lap tab)
      const inOuterFace = buildHalfArc(0, jacketR, -1, innerTabAngle);
      const inOuterSkirt = buildHalfArc(-fl, jacketR, -1, innerTabAngle);
      const inInnerCut = buildHalfArc(0, pipeR, -1, 0);
      const tabTopY = -Math.sqrt(Math.max(0, jacketR * jacketR - innerTab * innerTab));
      const tabBotY = Math.sqrt(Math.max(0, jacketR * jacketR - innerTab * innerTab));

      rawLines.push({ pts3: inOuterFace, stroke: COLORS.PROJECTION, strokeWidth: 2.0 });
      rawLines.push({ pts3: inOuterSkirt, stroke: COLORS.PROJECTION, strokeWidth: 1.6 });
      rawLines.push({ pts3: inInnerCut, stroke: COLORS.INTERSECT, strokeWidth: 1.6 });
      rawLines.push({
        pts3: [inInnerCut[0], [0, -pipeR, innerTab], [0, tabTopY, innerTab], [-fl, tabTopY, innerTab]],
        stroke: COLORS.PROJECTION,
        strokeWidth: 1.8,
      });
      rawLines.push({
        pts3: [inInnerCut[segs], [0, pipeR, innerTab], [0, tabBotY, innerTab], [-fl, tabBotY, innerTab]],
        stroke: COLORS.PROJECTION,
        strokeWidth: 1.8,
      });
      for (let k = 0; k <= 6; k++) {
        const idx = Math.round((k / 6) * segs);
        rawLines.push({ pts3: [inOuterFace[idx], inOuterSkirt[idx]], stroke: COLORS.PROJECTION, strokeWidth: 0.9, opacity: 0.7 });
      }

      // PART A (Outer half, orange, hemmed edge lapping over Part B tab)
      const outOuterFace = buildHalfArc(sheetOffset, jacketR, 1, 0);
      const outOuterSkirt = buildHalfArc(-fl + sheetOffset, jacketR, 1, 0);
      const outInnerCut = buildHalfArc(sheetOffset, pipeR, 1, 0);

      rawLines.push({ pts3: outOuterFace, stroke: COLORS.BRANCH_ARC, strokeWidth: 2.2 });
      rawLines.push({ pts3: outOuterSkirt, stroke: COLORS.BRANCH_ARC, strokeWidth: 1.7 });
      rawLines.push({ pts3: outInnerCut, stroke: COLORS.INTERSECT, strokeWidth: 1.6 });
      rawLines.push({ pts3: [outInnerCut[0], outOuterFace[0], outOuterSkirt[0]], stroke: hem > 0 ? COLORS.HEM : COLORS.BRANCH_ARC, strokeWidth: 2.0 });
      rawLines.push({ pts3: [outInnerCut[segs], outOuterFace[segs], outOuterSkirt[segs]], stroke: hem > 0 ? COLORS.HEM : COLORS.BRANCH_ARC, strokeWidth: 2.0 });
      for (let k = 0; k <= 6; k++) {
        const idx = Math.round((k / 6) * segs);
        rawLines.push({ pts3: [outOuterFace[idx], outOuterSkirt[idx]], stroke: COLORS.BRANCH_ARC, strokeWidth: 0.9, opacity: 0.75 });
      }

      if (innerTab > 0) {
        rawLines.push({ pts3: [[0, -pipeR, innerTab], [0, tabTopY, innerTab]], stroke: COLORS.LAP, strokeWidth: 1.2, dash: '3 2', opacity: 0.95 });
        rawLines.push({ pts3: [[0, pipeR, innerTab], [0, tabBotY, innerTab]], stroke: COLORS.LAP, strokeWidth: 1.2, dash: '3 2', opacity: 0.95 });
      }

      return (
        <Wireframe3D
          rawLines={rawLines}
          title="3D 2-PC Split End Cap"
          subtitle={`Part A Hem ${Number(hem.toFixed(3))}" • Part B Lap ${Number(lap.toFixed(3))}" • Bead+Crimp ${Number(flange.toFixed(3))}"`}
        />
      );
    }
    return null;
  },
};
