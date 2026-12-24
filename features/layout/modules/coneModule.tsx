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
import { circleXZ, Vec3 } from '../../../utils/wireframe3d';
import { DRAFTING_DATABASE } from '../DraftingDatabase';

const COLORS = {
  HEADER: '#cbd5e1',
  BRANCH_ARC: '#f97316',
  INTERSECT: '#f43f5e',
  PROJECTION: '#38bdf8',
  TEXT_ORANGE: '#f97316',
  TEXT_CYAN: '#38bdf8',
  DIM: '#94a3b8',
  AXIS: 'rgba(255, 255, 255, 0.25)',
  BEND: '#10b981',
  LAP: '#3b82f6',
  HEM: '#a855f7',
  CRIMP: '#f97316',
};

export function resolveConeDims(params: any) {
  const insul = Math.max(0.25, Number(params.insulationThickness ?? 1.5));
  const hasExplicitAngle = typeof params.angle === 'number' && Number.isFinite(params.angle) && params.angle > 0;
  const bevelAngleDeg = Math.max(5, Math.min(85, hasExplicitAngle ? Number(params.angle) : 45));
  const bevelRad = (bevelAngleDeg * Math.PI) / 180;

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

  const lap = Math.max(0, Number(params.lap ?? 1.5));
  const hem = Math.max(0, Number(params.hemAllowance ?? 0.375));

  // Legacy explicit frustum mode only when no bevel angle is set and mainDiameter > branchDiameter
  const useLegacyFrustum =
    !hasExplicitAngle &&
    params.mainDiameter &&
    params.branchDiameter &&
    params.mainDiameter > params.branchDiameter;

  if (useLegacyFrustum) {
    const d1 = Number(params.mainDiameter);
    const d2 = Number(params.branchDiameter);
    const h = Number(params.height) || Math.max((d1 - d2) / 2, 1.5);
    const derivedAngle = (Math.atan2((d1 - d2) / 2, h) * 180) / Math.PI;
    return { d1, d2, h, insul, bevelAngleDeg: derivedAngle, bead, crimp, lap, hem };
  }

  // Standard pipe-to-insulation bevel: derived from Inner Pipe OD, Insulation Thickness, and Bevel Angle
  const d2 = Number(params.branchDiameter || params.mainDiameter || 6.625);
  const d1 = d2 + insul * 2;
  const h = insul / Math.tan(bevelRad);
  return { d1, d2, h, insul, bevelAngleDeg, bead, crimp, lap, hem };
}

export const ConeModule: LayoutModule = {
  type: 'cone',
  label: '45° Bevel / Conical Endcap',
  procedure: DRAFTING_DATABASE['cone'],

  calculate: (params) => {
    const { d1, d2, h, bevelAngleDeg, bead, crimp, lap, hem } = resolveConeDims(params);
    const skirt = bead + crimp;

    const r1 = d1 / 2; // Outer Insulation Radius
    const r2 = d2 / 2; // Inner Pipe Radius
    const deltaR = r1 - r2;
    const slant = Math.sqrt(h * h + deltaR * deltaR);

    const netOuterR = deltaR > 0.001 ? (r1 * slant) / deltaR : 0;
    const innerPatternR = Math.max(0, netOuterR - slant);
    const beadArcR = netOuterR + bead;
    const outerCutR = netOuterR + skirt;

    const circ = Math.PI * d1;
    const innerCirc = Math.PI * d2;
    const patternAngle = netOuterR > 0 ? (circ / netOuterR) * (180 / Math.PI) : 0;
    const lapAngle = netOuterR > 0 ? (lap / netOuterR) * (180 / Math.PI) : 0;
    const hemAngle = netOuterR > 0 ? (hem / netOuterR) * (180 / Math.PI) : 0;
    const totalAngleDeg = patternAngle + lapAngle + hemAngle;

    // For angles > 180°, step off half-arc chord twice with trammels
    const chordAngleDeg = totalAngleDeg > 180 ? totalAngleDeg / 2 : totalAngleDeg;
    const chordAngleRad = (chordAngleDeg * Math.PI) / 180;
    const outerChord = 2 * outerCutR * Math.sin(chordAngleRad / 2);
    const innerChord = 2 * innerPatternR * Math.sin(chordAngleRad / 2);
    const chordSuffix = totalAngleDeg > 180 ? ' (½ Arc ×2)' : '';

    return {
      results: [
        // 1. Pipe & Insulation Fit
        { label: 'Inner Pipe OD (Pipe Fit)', value: d2.toFixed(3), unit: 'in', group: 'fit' },
        { label: 'Inner Pipe Radius', value: r2.toFixed(3), unit: 'in', group: 'fit' },
        { label: 'Outer Insulation OD (D1)', value: d1.toFixed(3), unit: 'in', group: 'fit' },
        { label: 'Outer Insulation Radius', value: r1.toFixed(3), unit: 'in', group: 'fit' },
        { label: `Bevel Run (${bevelAngleDeg.toFixed(0)}°)`, value: h.toFixed(3), unit: 'in', group: 'fit' },

        // 2. Fabrication Allowances
        { label: 'Bead Allowance', value: bead.toFixed(3), unit: 'in', group: 'allowances' },
        { label: 'Crimp Allowance', value: crimp.toFixed(3), unit: 'in', group: 'allowances' },
        { label: 'Seam Lap Allowance', value: lap.toFixed(3), unit: 'in', group: 'allowances' },
        { label: 'Hem Allowance', value: hem.toFixed(3), unit: 'in', group: 'allowances' },

        // 3. Flat Pattern & Cut Dimensions
        { label: 'True Slant Height', value: slant.toFixed(3), unit: 'in', group: 'layout' },
        { label: 'Pattern Radius (r — Pipe Fit)', value: innerPatternR.toFixed(3), unit: 'in', group: 'layout' },
        { label: 'Net Outer Radius (R — Insul.)', value: netOuterR.toFixed(3), unit: 'in', group: 'layout' },
        { label: 'Bead Arc Radius (R + Bead)', value: beadArcR.toFixed(3), unit: 'in', group: 'layout' },
        { label: 'Pattern Radius (R + Bead + Crimp)', value: outerCutR.toFixed(3), unit: 'in', group: 'layout' },
        { label: 'Outer Arc (π·D1)', value: circ.toFixed(3), unit: 'in', group: 'layout' },
        { label: 'Inner Arc (π·D2)', value: innerCirc.toFixed(3), unit: 'in', group: 'layout' },
        { label: 'Radial Arc Angle (+Lap +Hem)', value: totalAngleDeg.toFixed(1), unit: 'deg', group: 'layout' },
        { label: `Outer Chord${chordSuffix}`, value: outerChord.toFixed(3), unit: 'in', group: 'layout' },
        { label: `Inner Chord${chordSuffix}`, value: innerChord.toFixed(3), unit: 'in', group: 'layout' },
      ],
      ordinates: [],
      validation: {
        isFeasible: r1 > r2,
        metrics:
          r1 <= r2
            ? [{ id: 'cone', label: 'Taper', status: 'fail', message: 'Outer insulation OD must be larger than inner pipe OD.' }]
            : [],
      },
    };
  },

  Renderer: ({ view, params }) => {
    const { layers = DEFAULT_DRAFTING_LAYERS } = useContext(DraftingVisualContext);
    const { d1, d2, h, bevelAngleDeg, bead, crimp, lap, hem } = resolveConeDims(params);
    const skirt = bead + crimp;

    const scale = 115 / Math.max(d1, h, 2.5);
    const r1 = (d1 / 2) * scale;
    const r2 = (d2 / 2) * scale;
    const sh = h * scale;

    const deltaR = (d1 - d2) / 2;
    const slant = Math.sqrt(h * h + deltaR * deltaR);
    const netOuterR = deltaR > 0.001 ? ((d1 / 2) * slant) / deltaR : 1;
    const innerPatternR = Math.max(0, netOuterR - slant);
    const pAngle = Math.min(359, ((Math.PI * d1) / netOuterR) * (180 / Math.PI));
    const lAngle = Math.min(359 - pAngle, (lap / netOuterR) * (180 / Math.PI));
    const hAngle = Math.min(359 - pAngle - lAngle, (hem / netOuterR) * (180 / Math.PI));

    const patScale = 96 / Math.max(netOuterR + skirt, 1);
    const sNetR = netOuterR * patScale;
    const sSmallR = innerPatternR * patScale;
    const sBead = bead * patScale;
    const sCrimp = crimp * patScale;
    const sBeadR = sNetR + sBead;
    const sOuterCutR = sNetR + sBead + sCrimp;

    if (view === DraftView.ELEVATION) {
      return (
        <g transform="translate(0, 30)">
          <line x1="-90" y1="0" x2="90" y2="0" stroke={COLORS.AXIS} strokeWidth="0.8" strokeDasharray="5 5" />
          <MetalSheet d={`M ${-r1} 0 L ${r1} 0 L ${r2} ${-sh} L ${-r2} ${-sh} Z`} />
          <DimensionLine x1={-r1} y1={16} x2={r1} y2={16} label={`Outer Insul Ø: ${d1.toFixed(2)}"`} />
          <DimensionLine x1={-r2} y1={-sh - 14} x2={r2} y2={-sh - 14} label={`Inner Pipe Ø: ${d2.toFixed(2)}"`} color={COLORS.TEXT_ORANGE} />
          <DraftLabel id="cone-elev-slant" x={(r1 + r2) / 2 + 18} y={-sh / 2} text={`Slant ${slant.toFixed(2)}" (${bevelAngleDeg.toFixed(0)}°)`} color={COLORS.TEXT_CYAN} fontSize={7.0} />
          <DraftLabel id="cone-elev-title" x={0} y={42} text={`${bevelAngleDeg.toFixed(0)}° Bevel Elevation`} fontSize={8.5} className="uppercase tracking-[0.18em]" />
        </g>
      );
    }

    if (view === DraftView.PROFILE) {
      return (
        <g transform="translate(0, 0)">
          <circle cx={0} cy={0} r={r1} fill="none" stroke={COLORS.BEND} strokeWidth="2" />
          <circle cx={0} cy={0} r={r2} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="2" strokeDasharray="4 2" />
          <line x1={-r1 - 15} y1={0} x2={r1 + 15} y2={0} stroke={COLORS.AXIS} strokeWidth="0.8" />
          <line x1={0} y1={-r1 - 15} x2={0} y2={r1 + 15} stroke={COLORS.AXIS} strokeWidth="0.8" />
          <DimensionLine x1={0} y1={0} x2={r1} y2={0} label={`Outer R ${(d1 / 2).toFixed(2)}"`} color={COLORS.BEND} fontSize={6.0} />
          <DimensionLine x1={0} y1={0} x2={-r2} y2={0} label={`Inner r ${(d2 / 2).toFixed(2)}"`} color={COLORS.TEXT_ORANGE} fontSize={6.0} />
          <DraftLabel id="cone-plan-title" x={0} y={r1 + 22} text="Top Plan View (Insul. vs Pipe)" fontSize={8.5} className="uppercase tracking-[0.18em]" />
          <DraftLabel id="cone-plan-sub" x={0} y={r1 + 37} text={`Outer Ø ${d1.toFixed(2)}" • Inner Pipe Ø ${d2.toFixed(2)}" • Run ${h.toFixed(2)}"`} color={COLORS.TEXT_CYAN} fontSize={7.0} />
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const botRing = circleXZ(0, 0, 0, d1 / 2, 24);
      const midRing = circleXZ(0, h / 2, 0, (d1 + d2) / 4, 24);
      const topRing = circleXZ(0, h, 0, d2 / 2, 24);
      const rawLines: { pts3: Vec3[]; closed?: boolean; stroke: string; strokeWidth?: number; dash?: string; opacity?: number }[] = [
        { pts3: botRing, closed: true, stroke: COLORS.BEND, strokeWidth: 1.9 },
        { pts3: midRing, closed: true, stroke: COLORS.PROJECTION, strokeWidth: 0.9, dash: '3 2', opacity: 0.55 },
        { pts3: topRing, closed: true, stroke: COLORS.BRANCH_ARC, strokeWidth: 1.9 },
        { pts3: [[0, -h * 0.15, 0], [0, h * 1.15, 0]], stroke: COLORS.AXIS, strokeWidth: 0.8, dash: '5 3' },
      ];
      for (let i = 0; i < 12; i++) {
        const idx = i * 2;
        rawLines.push({ pts3: [botRing[idx], topRing[idx]], stroke: COLORS.PROJECTION, strokeWidth: 0.9, opacity: 0.7 });
      }
      return (
        <Wireframe3D
          rawLines={rawLines}
          title={`3D ${bevelAngleDeg.toFixed(0)}° Bevel Wireframe`}
          subtitle={`Outer Ø ${d1.toFixed(2)}" • Pipe Ø ${d2.toFixed(2)}" • Bead+Crimp ${Number(skirt.toFixed(3))}"`}
        />
      );
    }

    if (view === DraftView.PATTERN) {
      const totalAngle = Math.min(359, pAngle + lAngle + hAngle);
      const largeArcFlag = totalAngle > 180 ? 1 : 0;
      const radStart = ((-90 - totalAngle / 2) * Math.PI) / 180;
      const radHem = ((-90 - totalAngle / 2 + hAngle) * Math.PI) / 180;
      const radEnd = ((-90 + totalAngle / 2) * Math.PI) / 180;
      const radLap = ((-90 + totalAngle / 2 - lAngle) * Math.PI) / 180;

      const x1 = sOuterCutR * Math.cos(radStart), y1 = sOuterCutR * Math.sin(radStart);
      const x2 = sOuterCutR * Math.cos(radEnd), y2 = sOuterCutR * Math.sin(radEnd);
      const x3 = sSmallR * Math.cos(radEnd), y3 = sSmallR * Math.sin(radEnd);
      const x4 = sSmallR * Math.cos(radStart), y4 = sSmallR * Math.sin(radStart);

      const bottomY = Math.max(y1, y2, sSmallR, 30);

      return (
        <g transform="translate(0, 38)">
          {/* Outer Cut Sector Blank */}
          {layers.cut && (
            <path
              d={`M ${x1} ${y1} A ${sOuterCutR} ${sOuterCutR} 0 ${largeArcFlag} 1 ${x2} ${y2} L ${x3} ${y3} A ${sSmallR} ${sSmallR} 0 ${largeArcFlag} 0 ${x4} ${y4} Z`}
              fill="rgba(6,182,212,0.08)"
              stroke={COLORS.INTERSECT}
              strokeWidth="2.4"
              filter="url(#glow)"
            />
          )}

          {/* Net Outer Insulation Bend Arc (R) */}
          {layers.beadCrimp && (
            <path
              d={`M ${sNetR * Math.cos(radStart)} ${sNetR * Math.sin(radStart)} A ${sNetR} ${sNetR} 0 ${largeArcFlag} 1 ${sNetR * Math.cos(radEnd)} ${sNetR * Math.sin(radEnd)}`}
              fill="none"
              stroke={COLORS.BEND}
              strokeWidth="1.4"
              strokeDasharray="4 2"
            />
          )}

          {/* Bead Line Arc (R + Bead) */}
          {layers.beadCrimp && bead > 0 && (
            <path
              d={`M ${sBeadR * Math.cos(radStart)} ${sBeadR * Math.sin(radStart)} A ${sBeadR} ${sBeadR} 0 ${largeArcFlag} 1 ${sBeadR * Math.cos(radEnd)} ${sBeadR * Math.sin(radEnd)}`}
              fill="none"
              stroke={COLORS.PROJECTION}
              strokeWidth="1.15"
              strokeDasharray="3 2"
            />
          )}

          {/* Crimp tick marks along outer crimp skirt */}
          {layers.beadCrimp &&
            crimp > 0 &&
            Array.from({ length: 10 }).map((_, i) => {
              const a = radStart + ((i + 0.5) / 10) * (radEnd - radStart);
              return (
                <line
                  key={`cr-${i}`}
                  x1={sBeadR * Math.cos(a)}
                  y1={sBeadR * Math.sin(a)}
                  x2={sOuterCutR * Math.cos(a)}
                  y2={sOuterCutR * Math.sin(a)}
                  stroke={COLORS.CRIMP}
                  strokeWidth="0.9"
                  strokeDasharray="2 1.5"
                  opacity="0.85"
                />
              );
            })}

          {/* Hem fold line along left radial edge */}
          {layers.hem && hAngle > 0.3 && (
            <line
              x1={sOuterCutR * Math.cos(radHem)}
              y1={sOuterCutR * Math.sin(radHem)}
              x2={sSmallR * Math.cos(radHem)}
              y2={sSmallR * Math.sin(radHem)}
              stroke={COLORS.HEM}
              strokeWidth="1.4"
              strokeDasharray="5 2 1 2"
            />
          )}

          {/* Seam Lap line along right radial edge */}
          {layers.lap && lAngle > 0.3 && (
            <line
              x1={sOuterCutR * Math.cos(radLap)}
              y1={sOuterCutR * Math.sin(radLap)}
              x2={sSmallR * Math.cos(radLap)}
              y2={sSmallR * Math.sin(radLap)}
              stroke={COLORS.LAP}
              strokeWidth="1.35"
              strokeDasharray="6 3"
            />
          )}

          {/* Center punch + Explicit Radii Dimensions */}
          <circle cx={0} cy={0} r={2} fill={COLORS.TEXT_ORANGE} />
          <DimensionLine id="cone-pat-radius" x1={0} y1={0} x2={x1} y2={y1} label={`Cut R: ${(netOuterR + skirt).toFixed(2)}"`} color={COLORS.INTERSECT} />
          {sSmallR > 8 && (
            <DimensionLine id="cone-pat-inner-r" x1={0} y1={0} x2={x3} y2={y3} label={`Inner r: ${innerPatternR.toFixed(2)}"`} color={COLORS.TEXT_CYAN} fontSize={5.8} />
          )}

          {bead > 0 && (
            <DraftLabel id="cone-pat-bead" x={-18} y={-(sNetR + sBeadR) / 2 - 2} text={`BEAD ${Number(bead.toFixed(3))}"`} color={COLORS.PROJECTION} fontSize={5.8} />
          )}
          {crimp > 0 && (
            <DraftLabel id="cone-pat-crimp" x={22} y={-(sBeadR + sOuterCutR) / 2 - 3} text={`CRIMP ${Number(crimp.toFixed(3))}"`} color={COLORS.CRIMP} fontSize={5.8} />
          )}
          {hAngle > 0.5 && (
            <DraftLabel
              id="cone-pat-hem"
              x={((sOuterCutR + sSmallR) / 2) * Math.cos((radStart + radHem) / 2) - 8}
              y={((sOuterCutR + sSmallR) / 2) * Math.sin((radStart + radHem) / 2)}
              text={`HEM ${Number(hem.toFixed(3))}"`}
              color={COLORS.HEM}
              fontSize={5.8}
            />
          )}
          {lAngle > 0.5 && (
            <DraftLabel
              id="cone-pat-lap"
              x={((sOuterCutR + sSmallR) / 2) * Math.cos((radLap + radEnd) / 2) + 8}
              y={((sOuterCutR + sSmallR) / 2) * Math.sin((radLap + radEnd) / 2)}
              text={`LAP ${Number(lap.toFixed(3))}"`}
              color={COLORS.LAP}
              fontSize={5.8}
            />
          )}

          <DraftLabel
            id="cone-pat-arcs"
            x={0}
            y={bottomY + 20}
            text={`Outer Insul Ø ${d1.toFixed(2)}" (Arc ${(Math.PI * d1).toFixed(2)}") • Inner Pipe Ø ${d2.toFixed(2)}" (Arc ${(Math.PI * d2).toFixed(2)}")`}
            color={COLORS.TEXT_ORANGE}
            fontSize={6.8}
            className="uppercase tracking-[0.08em]"
          />
          <DraftLabel
            id="cone-pat-dims"
            x={0}
            y={bottomY + 34}
            text={`Net R=${netOuterR.toFixed(2)}" • Cut R=${(netOuterR + skirt).toFixed(2)}" • r=${innerPatternR.toFixed(2)}" • θ=${totalAngle.toFixed(1)}° • Hem=${Number(hem.toFixed(3))}" • Lap=${Number(lap.toFixed(3))}"`}
            fontSize={6.3}
            color={COLORS.DIM}
          />
        </g>
      );
    }

    return null;
  },
};