import NumericInput from '../../../components/NumericInput';
import { formatLapOption, getFlangeWidthOptions, getInsulationThicknessOptions, getLapOptions } from '../../../utils/units';
import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { DraftView } from '../../../types';
import { DimensionLine, DraftLabel, MetalSheet, Wireframe3D } from '../DraftingPrimitives';
import { PIPE_SIZES } from '../../../constants';
import {
  calculateValveBoxSpec,
  CatalogComponentType,
  COMPONENT_LABELS,
  PressureClass,
} from '../../../utils/pipingCatalog';
import { RawWireLine, Vec3, circleYZ, circleXZ } from '../../../utils/wireframe3d';
import { ChevronDown, Box, ShieldCheck } from 'lucide-react';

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

function resolveBox(params: any) {
  const nominal = params.nominal || params.mainNominal || '6';
  const pressureClass: PressureClass =
    params.pressureClass === 300 || params.pressureClass === 600 ? params.pressureClass : 150;
  const componentType: CatalogComponentType = (params.componentType as CatalogComponentType) || 'gate';
  const insulationThickness = Math.max(0.5, params.insulationThickness ?? params.thickness ?? 1.5);
  const boltPullClearance = params.boltPullClearance !== undefined ? Number(params.boltPullClearance) : undefined;
  const lap = Math.max(0.5, params.lap ?? 1.5);
  const flangeSkirt = Math.max(0.5, params.beadCrimpAllowance ?? 0.75);

  return {
    spec: calculateValveBoxSpec({
      nominal,
      pressureClass,
      componentType,
      insulationThickness,
      boltPullClearance,
      lap,
      flangeSkirt,
      manufacturer: params.manufacturer,
      bonnetHeightOverride: params.bonnetHeight ? Number(params.bonnetHeight) : undefined,
    }),
    lap,
    flangeSkirt,
  };
}

const VALVE_BOX_PROCEDURE = {
  method: 'Parallel Line' as const,
  authority: 'ASME B16.5 / B16.10 & MICA Standard',
  standardReference: 'Removable Metal Valve / Flange Box',
  steps: [
    {
      phase: 'Descriptive' as const,
      title: 'Verify ASME Flange OD & Face-to-Face',
      description: 'Confirm NPS, Pressure Class (150#/300#/600#), and valve type against the nameplate or ASME B16.5/B16.10 chart.',
    },
    {
      phase: 'Development' as const,
      title: 'Shear Wrapper & 2-PC Split End Discs',
      description: 'Cut the rectangular box wrapper to π × Box OD + Seam Lap by Total Box Length, plus four identical 2-PC split end-cap halves.',
    },
    {
      phase: 'Fabrication' as const,
      title: 'Line Box, Fit Bonnet Cutout & Latch',
      description: 'Line the box interior with insulation to Box OD, notch the top seam for the valve stem/bonnet, and secure with toggle latches or stainless bands.',
    },
  ],
};

export const ValveBoxModule: LayoutModule = {
  type: 'valve-box',
  label: 'Valve / Flange Box (ASME)',
  procedure: VALVE_BOX_PROCEDURE,

  calculate: (params) => {
    const { spec } = resolveBox(params);
    return {
      results: [
        { label: 'Wrapper Stretchout', value: spec.wrapperStretchout.toFixed(3), unit: 'in' },
        { label: 'Box Axial Length', value: spec.boxLength.toFixed(3), unit: 'in' },
        { label: 'Finished Box OD', value: spec.boxOD.toFixed(3), unit: 'in' },
        { label: 'ASME Flange / Housing OD', value: spec.flangeOD.toFixed(3), unit: 'in' },
        { label: 'Valve / Flange F-to-F', value: spec.faceToFace.toFixed(3), unit: 'in' },
        { label: '2-PC End-Disc Cut Ø', value: spec.endDiscCutOD.toFixed(3), unit: 'in' },
        { label: 'End-Disc Pipe Hole Ø', value: spec.pipeJacketOD.toFixed(3), unit: 'in' },
        ...(spec.hasBonnet
          ? [
              { label: 'Bonnet Height (C-to-Top)', value: spec.bonnetHeight.toFixed(2), unit: 'in' },
              { label: 'Bonnet Hood OD', value: spec.bonnetDiameter.toFixed(2), unit: 'in' },
              { label: 'Stem / Yoke Cutout Ø', value: spec.stemCutoutDiameter > 0 ? spec.stemCutoutDiameter.toFixed(2) : 'Closed Cap', unit: spec.stemCutoutDiameter > 0 ? 'in' : '' },
            ]
          : []),
        ...(spec.sideLegLength > 0
          ? [{ label: 'Y-Strainer Leg (L × Ø)', value: `${spec.sideLegLength.toFixed(2)} × ${spec.sideLegOD.toFixed(2)}`, unit: 'in' }]
          : []),
        { label: 'Total Blanket (Body+Bonnet)', value: spec.totalBlanketAreaSqFt.toFixed(2), unit: 'sq ft' },
        { label: 'D-Ring / Lace Straps', value: spec.dRingStraps, unit: 'straps' },
      ],
      ordinates: [],
      validation: {
        isFeasible: spec.boxOD > spec.pipeJacketOD,
        metrics: [],
      },
    };
  },

  Renderer: ({ view, params }) => {
    const { spec } = resolveBox(params);
    const maxDim = Math.max(spec.boxOD, spec.boxLength, 8);
    const scale = 140 / maxDim;
    const sBoxR = (spec.boxOD / 2) * scale;
    const sBoxL = spec.boxLength * scale;
    const sFlangeR = (spec.flangeOD / 2) * scale;
    const sPipeJacR = (spec.pipeJacketOD / 2) * scale;
    const sFF = spec.faceToFace * scale;

    if (view === DraftView.ELEVATION) {
      return (
        <g transform="translate(0, 0)">
          {/* Insulated pipe entering & exiting */}
          <rect x={-sBoxL / 2 - 42} y={-sPipeJacR} width={sBoxL + 84} height={sPipeJacR * 2} fill="rgba(71,85,105,0.22)" stroke={COLORS.HEADER} strokeWidth="1.6" />
          {/* Internal ASME flange / valve envelope */}
          <rect x={-sFF / 2} y={-sFlangeR} width={sFF} height={sFlangeR * 2} fill="rgba(6,182,212,0.12)" stroke={COLORS.PROJECTION} strokeWidth="1.4" strokeDasharray="4 3" />
          {/* Bonnet hood chimney on valves */}
          {spec.hasBonnet && spec.bonnetHeight > spec.boxOD / 2 && (() => {
            const sBonnetW = spec.bonnetDiameter * scale;
            const sBonnetTopY = -Math.min(spec.bonnetHeight * scale, sBoxR + 48);
            const sStemW = spec.stemCutoutDiameter * scale;
            return (
              <g>
                <rect x={-sBonnetW / 2} y={sBonnetTopY} width={sBonnetW} height={-sBoxR - sBonnetTopY} fill="rgba(16,185,129,0.14)" stroke={COLORS.BEND} strokeWidth="2" />
                {sStemW > 0 && (
                  <line x1={-sStemW / 2} y1={sBonnetTopY} x2={sStemW / 2} y2={sBonnetTopY} stroke={COLORS.INTERSECT} strokeWidth="3" />
                )}
                <DraftLabel id="valveBox-lbl-1" x={0} y={sBonnetTopY - 6} text={`BONNET H: ${spec.bonnetHeight.toFixed(1)}"`} fontSize={7} color={COLORS.BEND} textAnchor="middle" />
              </g>
            );
          })()}
          {/* Y-Strainer 45-deg screen/blowdown leg */}
          {spec.sideLegLength > 0 && (() => {
            const legL = Math.min(spec.sideLegLength * scale, 56);
            const legW = Math.min(spec.sideLegOD * scale, sBoxR * 1.1);
            return (
              <g transform={`translate(0, ${sBoxR * 0.55}) rotate(45)`}>
                <rect x={-legW / 2} y={0} width={legW} height={legL} fill="rgba(6,182,212,0.18)" stroke={COLORS.PROJECTION} strokeWidth="2" />
              </g>
            );
          })()}
          {/* Outer removable metal valve/flange box */}
          <rect x={-sBoxL / 2} y={-sBoxR} width={sBoxL} height={sBoxR * 2} fill="rgba(249,115,22,0.12)" stroke={COLORS.BRANCH_ARC} strokeWidth="2.6" />
          <line x1={-sBoxL / 2 - 48} y1={0} x2={sBoxL / 2 + 48} y2={0} stroke={COLORS.AXIS} strokeWidth="0.9" strokeDasharray="6 3" />
          <DimensionLine x1={-sBoxL / 2} y1={-sBoxR - 18} x2={sBoxL / 2} y2={-sBoxR - 18} label={`Box L: ${spec.boxLength.toFixed(2)}"`} color={COLORS.TEXT_ORANGE} />
          <DimensionLine x1={sBoxL / 2 + 16} y1={-sBoxR} x2={sBoxL / 2 + 16} y2={sBoxR} label={`Box Ø: ${spec.boxOD.toFixed(2)}"`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="valveBox-lbl-2" x={0} y={sBoxR + 26} text={`${spec.nominal}" ${spec.pressureClass}# ${spec.componentLabel}`} fontSize={8.5} color={COLORS.DIM} textAnchor="middle" className="uppercase tracking-[0.18em]" />
        </g>
      );
    }

    if (view === DraftView.PROFILE) {
      const pScale = 78 / Math.max(spec.boxOD / 2, 4);
      const rBox = (spec.boxOD / 2) * pScale;
      const rFlg = (spec.flangeOD / 2) * pScale;
      const rPipe = (spec.pipeJacketOD / 2) * pScale;
      return (
        <g transform="translate(0, 0)">
          <circle cx={0} cy={0} r={rBox} fill="rgba(249,115,22,0.1)" stroke={COLORS.BRANCH_ARC} strokeWidth="2.5" />
          <circle cx={0} cy={0} r={rFlg} fill="none" stroke={COLORS.PROJECTION} strokeWidth="1.4" strokeDasharray="4 3" />
          <circle cx={0} cy={0} r={rPipe} fill="#0f172a" stroke={COLORS.INTERSECT} strokeWidth="2" />
          <line x1={0} y1={-rBox - 12} x2={0} y2={rBox + 12} stroke={COLORS.BEND} strokeWidth="1.2" strokeDasharray="5 3" />
          <DimensionLine x1={-rBox} y1={-rBox - 14} x2={rBox} y2={-rBox - 14} label={`Box Ø: ${spec.boxOD.toFixed(2)}"`} color={COLORS.TEXT_ORANGE} />
          <DraftLabel id="valveBox-lbl-3" x={0} y={rBox + 24} text="2-PC Split End-Disc Profile" fontSize={8.5} color={COLORS.DIM} textAnchor="middle" className="uppercase tracking-[0.18em]" />
          <DraftLabel id="valveBox-lbl-4" x={0} y={rBox + 35} text={`Flange Ø ${spec.flangeOD.toFixed(2)}" • Pipe Cutout Ø ${spec.pipeJacketOD.toFixed(2)}"`} fontSize={7} color={COLORS.TEXT_CYAN} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      const wScale = Math.min(180 / Math.max(spec.wrapperStretchout, 10), 110 / Math.max(spec.boxLength, 6));
      const rw = spec.wrapperStretchout * wScale;
      const rh = spec.boxLength * wScale;
      const x0 = -rw / 2;
      const y0 = -rh / 2 - 8;
      const lapW = (1.5) * wScale;
      const rectD = `M ${x0} ${y0} L ${x0 + rw} ${y0} L ${x0 + rw} ${y0 + rh} L ${x0} ${y0 + rh} Z`;
      return (
        <g transform="translate(0, 0)">
          <MetalSheet d={rectD} fill="rgba(6,182,212,0.08)" stroke={COLORS.INTERSECT} />
          <path d={rectD} fill="none" stroke={COLORS.INTERSECT} strokeWidth="2.4" filter="url(#glow)" />
          <line x1={x0 + rw - lapW} y1={y0} x2={x0 + rw - lapW} y2={y0 + rh} stroke={COLORS.BRANCH_ARC} strokeWidth="1.3" strokeDasharray="4 3" />
          {spec.hasBonnet && spec.bonnetDiameter > 0 && (
            <g>
              <circle
                cx={x0 + (rw - lapW) / 2}
                cy={y0 + rh / 2}
                r={(spec.bonnetDiameter / 2) * wScale}
                fill="rgba(16,185,129,0.14)"
                stroke={COLORS.BEND}
                strokeWidth="1.8"
              />
              {spec.stemCutoutDiameter > 0 && (
                <circle
                  cx={x0 + (rw - lapW) / 2}
                  cy={y0 + rh / 2}
                  r={(spec.stemCutoutDiameter / 2) * wScale}
                  fill="#0f172a"
                  stroke={COLORS.INTERSECT}
                  strokeWidth="1.3"
                  strokeDasharray="3 2"
                />
              )}
            </g>
          )}
          <DimensionLine x1={x0} y1={y0 - 14} x2={x0 + rw} y2={y0 - 14} label={`Stretchout: ${spec.wrapperStretchout.toFixed(2)}"`} color={COLORS.TEXT_ORANGE} />
          <DimensionLine x1={x0 + rw + 14} y1={y0} x2={x0 + rw + 14} y2={y0 + rh} label={`L: ${spec.boxLength.toFixed(2)}"`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="valveBox-lbl-5" x={0} y={y0 + rh + 24} text="Box Wrapper Blank (+ 4× Split End Halves)" fontSize={8.5} color={COLORS.TEXT_ORANGE} textAnchor="middle" className="uppercase tracking-[0.16em]" />
          <DraftLabel id="valveBox-lbl-6" x={0} y={y0 + rh + 36} text={`End-Disc Cut Ø ${spec.endDiscCutOD.toFixed(2)}" • Hole Ø ${spec.pipeJacketOD.toFixed(2)}"`} fontSize={7.2} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const halfL = spec.boxLength / 2;
      const halfFF = spec.faceToFace / 2;
      const pipeExt = halfL + Math.max(spec.boxOD * 0.45, 4);
      const boxR = spec.boxOD / 2;
      const flgR = spec.flangeOD / 2;
      const pJacR = spec.pipeJacketOD / 2;

      const rawLines: RawWireLine[] = [
        // Outer cylindrical valve box
        { pts3: circleYZ(-halfL, 0, 0, boxR, 32), closed: true, loftGroup: 'box', stroke: COLORS.BRANCH_ARC, strokeWidth: 2 },
        { pts3: circleYZ(halfL, 0, 0, boxR, 32), closed: true, loftGroup: 'box', stroke: COLORS.BRANCH_ARC, strokeWidth: 2 },
        // Internal ASME flange rings
        { pts3: circleYZ(-halfFF, 0, 0, flgR, 24), closed: true, loftGroup: 'none', stroke: COLORS.PROJECTION, strokeWidth: 1.5, dash: '3 2' },
        { pts3: circleYZ(halfFF, 0, 0, flgR, 24), closed: true, loftGroup: 'none', stroke: COLORS.PROJECTION, strokeWidth: 1.5, dash: '3 2' },
        // Continuing insulated pipe
        { pts3: circleYZ(-pipeExt, 0, 0, pJacR, 24), closed: true, loftGroup: 'pipe', shadeTint: 'steel', stroke: COLORS.HEADER, strokeWidth: 1.4 },
        { pts3: circleYZ(pipeExt, 0, 0, pJacR, 24), closed: true, loftGroup: 'pipe', shadeTint: 'steel', stroke: COLORS.HEADER, strokeWidth: 1.4 },
        { pts3: [[-pipeExt * 1.1, 0, 0], [pipeExt * 1.1, 0, 0]], stroke: COLORS.AXIS, strokeWidth: 0.8, dash: '5 3' },
      ];

      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        rawLines.push({
          pts3: [[-halfL, boxR * Math.cos(a), boxR * Math.sin(a)], [halfL, boxR * Math.cos(a), boxR * Math.sin(a)]],
          stroke: COLORS.BRANCH_ARC,
          strokeWidth: 0.9,
          opacity: 0.7,
        });
      }
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        rawLines.push({
          pts3: [[-pipeExt, pJacR * Math.cos(a), pJacR * Math.sin(a)], [pipeExt, pJacR * Math.cos(a), pJacR * Math.sin(a)]],
          stroke: COLORS.HEADER,
          strokeWidth: 0.8,
          opacity: 0.55,
        });
      }

      if (spec.hasBonnet && spec.bonnetHeight > boxR) {
        const bonR = spec.bonnetDiameter / 2;
        const bonTop = spec.bonnetHeight;
        rawLines.push({ pts3: circleXZ(0, boxR, 0, bonR, 20), closed: true, loftGroup: 'bonnet', stroke: COLORS.BEND, strokeWidth: 1.6 });
        rawLines.push({ pts3: circleXZ(0, bonTop, 0, bonR, 20), closed: true, loftGroup: 'bonnet', stroke: COLORS.BEND, strokeWidth: 1.8 });
        if (spec.stemCutoutDiameter > 0) {
          rawLines.push({ pts3: circleXZ(0, bonTop, 0, spec.stemCutoutDiameter / 2, 16), closed: true, loftGroup: 'none', stroke: COLORS.INTERSECT, strokeWidth: 1.4, dash: '2 2' });
        }
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          rawLines.push({
            pts3: [[bonR * Math.cos(a), boxR, bonR * Math.sin(a)], [bonR * Math.cos(a), bonTop, bonR * Math.sin(a)]],
            stroke: COLORS.BEND,
            strokeWidth: 0.9,
            opacity: 0.75,
          });
        }
      }

      return (
        <Wireframe3D
          rawLines={rawLines}
          title={`3D ${spec.nominal}" ${spec.pressureClass}# Box`}
          subtitle={`Box Ø ${spec.boxOD.toFixed(2)}" × L ${spec.boxLength.toFixed(2)}" • Flange Ø ${spec.flangeOD.toFixed(2)}"`}
        />
      );
    }

    return null;
  },
};
