import React, { createContext, useContext, useRef, useState } from 'react';
import { DraftingVisualSettings, ImperialDisplay, UnitSystemType } from '../../types';
import { formatSvgInchesLabel } from '../../utils/units';
import {
  RawWireLine,
  OrbitAngles,
  DEFAULT_ORBIT,
  buildWireframeScene,
  ptsToPath,
  projectAxisTriad,
} from '../../utils/wireframe3d';

export const WireframeOrbitContext = createContext<OrbitAngles>(DEFAULT_ORBIT);

export interface DraftingLayerVisibility {
  cut: boolean;
  lap: boolean;
  hem: boolean;
  beadCrimp: boolean;
  dimensions: boolean;
  labels: boolean;
  projections: boolean;
  scaleBar: boolean;
}

export const DEFAULT_DRAFTING_LAYERS: DraftingLayerVisibility = {
  cut: true,
  lap: true,
  hem: true,
  beadCrimp: true,
  dimensions: true,
  labels: true,
  projections: true,
  scaleBar: false,
};

export const DEFAULT_DRAFTING_VISUALS: DraftingVisualSettings = {
  showDimensions: true,
  showLabels: true,
  labelScale: 1.15,
  labelBackground: 'pill',
  dimensionColor: '#38bdf8',
  labelColor: '#f8fafc',
  allowDragLabels: true,
};

export interface DraftingVisualContextValue {
  visuals: DraftingVisualSettings;
  offsets: Record<string, { dx: number; dy: number }>;
  onOffsetChange?: (id: string, dx: number, dy: number) => void;
  zoom: number;
  svgRef?: React.RefObject<SVGSVGElement | null>;
  unitSystem?: UnitSystemType;
  imperialDisplay?: ImperialDisplay;
  precision?: number;
  daylightMode?: boolean;
  layers?: DraftingLayerVisibility;
  stepStage?: 0 | 1 | 2 | 3;
  shaded3D?: boolean;
  hiddenLines3D?: boolean;
  selectedOrdinateIndex?: number | null;
}

export const DraftingVisualContext = createContext<DraftingVisualContextValue>({
  visuals: DEFAULT_DRAFTING_VISUALS,
  offsets: {},
  zoom: 1,
  daylightMode: false,
  layers: DEFAULT_DRAFTING_LAYERS,
  stepStage: 0,
  shaded3D: true,
  hiddenLines3D: true,
  selectedOrdinateIndex: null,
});

export function getZoomLabelScale(zoom: number): number {
  const z = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  if (z <= 1) return 1;
  // Counter-scale when zoomed in so labels stay crisp and never blow up across the drawing
  return Number(Math.max(0.22, 1 / Math.pow(z, 0.88)).toFixed(3));
}

export function resolveDraftingVisuals(partial?: Partial<DraftingVisualSettings>): DraftingVisualSettings {
  return {
    ...DEFAULT_DRAFTING_VISUALS,
    ...(partial || {}),
  };
}

/**
 * Lightweight collision-avoidance helper for dense station labels.
 * Given sorted/unsorted 1D horizontal label coordinates, returns alternating vertical
 * stagger offsets (0, -step, +step) whenever adjacent labels are closer than minSpacing.
 */
export function computeStaggeredLabelOffsets(xs: number[], minSpacing = 14, staggerStep = 9): number[] {
  if (xs.length === 0) return [];
  const indexed = xs.map((x, idx) => ({ x, idx })).sort((a, b) => a.x - b.x);
  const offsets = new Array<number>(xs.length).fill(0);
  let tier = 0;
  for (let i = 1; i < indexed.length; i++) {
    const gap = Math.abs(indexed[i].x - indexed[i - 1].x);
    if (gap < minSpacing) {
      tier = (tier + 1) % 3;
      offsets[indexed[i].idx] = tier === 1 ? -staggerStep : tier === 2 ? staggerStep : 0;
    } else {
      tier = 0;
    }
  }
  return offsets;
}

/** Adapt light-on-dark colors automatically for high-contrast Daylight / Sunlit Pipe-Rack Mode. */
export function resolveDaylightInk(color: string | undefined, daylightMode: boolean | undefined, fallbackLight: string, fallbackDark: string): string {
  const c = (color || '').trim().toLowerCase();
  if (!daylightMode) return color || fallbackDark;
  if (!c || c === 'white' || c === '#fff' || c === '#ffffff' || c === '#f8fafc' || c === '#e2e8f0' || c === '#cbd5e1') {
    return fallbackLight;
  }
  if (c === '#38bdf8' || c === '#06b6d4' || c === '#22d3ee') return '#0369a1';
  if (c === '#94a3b8') return '#475569';
  return color || fallbackLight;
}

export const MovableSvgGroup: React.FC<{
  id: string;
  children: React.ReactNode;
}> = ({ id, children }) => {
  const { visuals, offsets, onOffsetChange, zoom, svgRef } = useContext(DraftingVisualContext);
  const offset = offsets[id] || { dx: 0, dy: 0 };
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef({ startX: 0, startY: 0, baseDx: 0, baseDy: 0, scaleX: 1, scaleY: 1 });

  const computeSvgScale = () => {
    const svg = svgRef?.current;
    if (svg) {
      const rect = svg.getBoundingClientRect();
      const vb = svg.viewBox.baseVal;
      if (rect.width > 0 && rect.height > 0 && vb && vb.width > 0 && vb.height > 0) {
        const pxPerUnit = Math.min(rect.width / vb.width, rect.height / vb.height) * zoom;
        return 1 / Math.max(pxPerUnit, 0.05);
      }
    }
    return 1 / Math.max(zoom, 0.25);
  };

  const beginDrag = (clientX: number, clientY: number, stop: () => void) => {
    if (!visuals.allowDragLabels || !onOffsetChange) return;
    stop();
    const s = computeSvgScale();
    dragRef.current = {
      startX: clientX,
      startY: clientY,
      baseDx: offset.dx,
      baseDy: offset.dy,
      scaleX: s,
      scaleY: s,
    };
    setDragging(true);
  };

  const moveDrag = (clientX: number, clientY: number, stop: () => void) => {
    if (!dragging || !onOffsetChange) return;
    stop();
    const dx = (clientX - dragRef.current.startX) * dragRef.current.scaleX;
    const dy = (clientY - dragRef.current.startY) * dragRef.current.scaleY;
    onOffsetChange(id, dragRef.current.baseDx + dx, dragRef.current.baseDy + dy);
  };

  const endDrag = (stop: () => void) => {
    if (!dragging) return;
    stop();
    setDragging(false);
  };

  return (
    <g
      transform={`translate(${offset.dx}, ${offset.dy})`}
      className={visuals.allowDragLabels && onOffsetChange ? (dragging ? 'cursor-grabbing' : 'cursor-move') : undefined}
      onPointerDown={(e) => {
        if (!e.isPrimary) return;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture errors on synthetic events
        }
        beginDrag(e.clientX, e.clientY, () => e.stopPropagation());
      }}
      onPointerMove={(e) => {
        if (!e.isPrimary) return;
        moveDrag(e.clientX, e.clientY, () => e.stopPropagation());
      }}
      onPointerUp={(e) => {
        if (!e.isPrimary) return;
        try {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore release errors
        }
        endDrag(() => e.stopPropagation());
      }}
      onPointerCancel={(e) => {
        try {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore release errors
        }
        endDrag(() => e.stopPropagation());
      }}
      style={dragging ? { opacity: 0.9, touchAction: 'none' } : { touchAction: 'none' }}
    >
      {children}
    </g>
  );
};

export const DraftingDefs: React.FC<{ gridStep?: number }> = ({ gridStep = 40 }) => {
  const safeStep = Math.max(8, Math.min(80, Number.isFinite(gridStep) ? gridStep : 40));
  const halfStep = safeStep / 2;
  return (
    <defs>
      <linearGradient id="metalGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#1e293b" />
        <stop offset="50%" stopColor="#334155" />
        <stop offset="100%" stopColor="#1e293b" />
      </linearGradient>

      <pattern id="gridPattern" width={safeStep} height={safeStep} patternUnits="userSpaceOnUse">
        <path d={`M ${safeStep} 0 L 0 0 0 ${safeStep}`} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="0.7" vectorEffect="non-scaling-stroke" />
        <path d={`M ${halfStep} 0 L 0 0 0 ${halfStep}`} fill="none" stroke="rgba(255,255,255,0.035)" strokeWidth="0.4" vectorEffect="non-scaling-stroke" />
      </pattern>

      <pattern id="gridPatternLight" width={safeStep} height={safeStep} patternUnits="userSpaceOnUse">
        <path d={`M ${safeStep} 0 L 0 0 0 ${safeStep}`} fill="none" stroke="rgba(15,23,42,0.16)" strokeWidth="0.7" vectorEffect="non-scaling-stroke" />
        <path d={`M ${halfStep} 0 L 0 0 0 ${halfStep}`} fill="none" stroke="rgba(15,23,42,0.07)" strokeWidth="0.4" vectorEffect="non-scaling-stroke" />
      </pattern>

      <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="1" result="blur" />
        <feComposite in="SourceGraphic" in2="blur" operator="over" />
      </filter>

      <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="10" refY="3.5" orient="auto">
        <polygon points="0 0, 10 3.5, 0 7" fill="#38bdf8" />
      </marker>
      <marker id="arrowhead-rev" markerWidth="10" markerHeight="7" refX="0" refY="3.5" orient="auto">
        <polygon points="10 0, 0 3.5, 10 7" fill="#38bdf8" />
      </marker>
      <marker id="arrowhead-light" markerWidth="10" markerHeight="7" refX="10" refY="3.5" orient="auto">
        <polygon points="0 0, 10 3.5, 0 7" fill="#0369a1" />
      </marker>
      <marker id="arrowhead-rev-light" markerWidth="10" markerHeight="7" refX="0" refY="3.5" orient="auto">
        <polygon points="10 0, 0 3.5, 10 7" fill="#0369a1" />
      </marker>
    </defs>
  );
};

export const DimensionLine: React.FC<{
  id?: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label: string;
  color?: string;
  fontSize?: number;
  showTicks?: boolean;
}> = ({ id, x1, y1, x2, y2, label, color, fontSize = 6.5, showTicks = true }) => {
  const {
    visuals,
    zoom,
    unitSystem = 'imperial',
    imperialDisplay = 'decimal',
    precision = 2,
    daylightMode = false,
    layers = DEFAULT_DRAFTING_LAYERS,
  } = useContext(DraftingVisualContext);
  if (!visuals.showDimensions || !layers.dimensions) return null;

  const invScale = getZoomLabelScale(zoom);
  const displayLabel = formatSvgInchesLabel(label, unitSystem, precision, imperialDisplay);
  const activeColor = resolveDaylightInk(color || visuals.dimensionColor, daylightMode, '#0369a1', '#38bdf8');
  const scaledFont = Number((fontSize * visuals.labelScale).toFixed(2));
  const boxW = Math.max(38, displayLabel.length * scaledFont * 0.62 + 12);
  const boxH = scaledFont + 7;
  const rx = visuals.labelBackground === 'pill' ? boxH / 2 : 2;
  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2;
  const angle = Math.atan2(y2 - y1, x2 - x1) * (180 / Math.PI);
  const labelKey = id || `dim:${label.split(':')[0]}:${Math.round(x1)}:${Math.round(y1)}`;
  const markerStart = daylightMode ? 'url(#arrowhead-rev-light)' : 'url(#arrowhead-rev)';
  const markerEnd = daylightMode ? 'url(#arrowhead-light)' : 'url(#arrowhead)';
  const pillFill = daylightMode ? 'rgba(255, 255, 255, 0.95)' : 'rgba(2, 6, 23, 0.92)';

  return (
    <g className="dimension group">
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={activeColor}
        strokeWidth="1.15"
        vectorEffect="non-scaling-stroke"
        strokeOpacity="0.9"
        markerStart={markerStart}
        markerEnd={markerEnd}
      />
      {showTicks && (
        <g opacity="0.55">
          <line x1={x1} y1={y1 - 5 * invScale} x2={x1} y2={y1 + 5 * invScale} stroke={activeColor} strokeWidth="0.9" vectorEffect="non-scaling-stroke" transform={`rotate(${angle}, ${x1}, ${y1})`} />
          <line x1={x2} y1={y2 - 5 * invScale} x2={x2} y2={y2 + 5 * invScale} stroke={activeColor} strokeWidth="0.9" vectorEffect="non-scaling-stroke" transform={`rotate(${angle}, ${x2}, ${y2})`} />
        </g>
      )}
      <MovableSvgGroup id={labelKey}>
        <g transform={`translate(${midX}, ${midY}) scale(${invScale})`}>
          {visuals.labelBackground !== 'none' && (
            <rect
              x={-boxW / 2}
              y={-boxH / 2}
              width={boxW}
              height={boxH}
              fill={pillFill}
              stroke={activeColor}
              strokeOpacity={daylightMode ? '0.6' : '0.35'}
              strokeWidth="0.6"
              rx={rx}
            />
          )}
          <text
            y={scaledFont * 0.34}
            textAnchor="middle"
            fontSize={scaledFont}
            fill={activeColor}
            fontWeight="900"
            className="select-none tracking-tight"
          >
            {displayLabel}
          </text>
        </g>
      </MovableSvgGroup>
    </g>
  );
};

export const DraftLabel: React.FC<{
  id: string;
  x: number;
  y: number;
  text: string;
  color?: string;
  fontSize?: number;
  textAnchor?: 'start' | 'middle' | 'end';
  className?: string;
}> = ({ id, x, y, text, color, fontSize = 7.5, textAnchor = 'middle', className = '' }) => {
  const {
    visuals,
    zoom,
    unitSystem = 'imperial',
    imperialDisplay = 'decimal',
    precision = 2,
    daylightMode = false,
    layers = DEFAULT_DRAFTING_LAYERS,
  } = useContext(DraftingVisualContext);
  if (!visuals.showLabels || !layers.labels) return null;

  const invScale = getZoomLabelScale(zoom);
  const displayText = formatSvgInchesLabel(text, unitSystem, precision, imperialDisplay);
  const activeColor = resolveDaylightInk(color || visuals.labelColor, daylightMode, '#0f172a', '#f8fafc');
  const scaledFont = Number((fontSize * visuals.labelScale).toFixed(2));
  const boxW = Math.max(44, displayText.length * scaledFont * 0.56 + 14);
  const boxH = scaledFont + 7;
  const rx = visuals.labelBackground === 'pill' ? boxH / 2 : 2;
  const rectX = textAnchor === 'middle' ? -boxW / 2 : textAnchor === 'end' ? -boxW : -4;
  const pillFill = daylightMode ? 'rgba(255, 255, 255, 0.94)' : 'rgba(2, 6, 23, 0.9)';
  const pillStroke = daylightMode ? 'rgba(15, 23, 42, 0.28)' : 'rgba(148, 163, 184, 0.28)';

  return (
    <MovableSvgGroup id={id}>
      <g transform={`translate(${x}, ${y}) scale(${invScale})`}>
        {visuals.labelBackground !== 'none' && (
          <rect
            x={rectX}
            y={-scaledFont * 0.85 - 2}
            width={boxW}
            height={boxH}
            fill={pillFill}
            stroke={pillStroke}
            strokeWidth="0.6"
            rx={rx}
          />
        )}
        <text
          x={0}
          y={0}
          textAnchor={textAnchor}
          fontSize={scaledFont}
          fill={activeColor}
          fontWeight="800"
          className={`select-none ${className}`}
        >
          {displayText}
        </text>
      </g>
    </MovableSvgGroup>
  );
};

export const FabLine: React.FC<{
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  type: 'bead' | 'crimp' | 'lap' | 'hem' | 'cut';
  label?: string;
}> = ({ x1, y1, x2, y2, type, label }) => {
  const { visuals, layers = DEFAULT_DRAFTING_LAYERS, stepStage = 0, daylightMode = false } = useContext(DraftingVisualContext);
  if (type === 'cut' && !layers.cut) return null;
  if (type === 'lap' && !layers.lap) return null;
  if (type === 'hem' && !layers.hem) return null;
  if ((type === 'bead' || type === 'crimp') && !layers.beadCrimp) return null;

  const styles = {
    bead: { stroke: daylightMode ? '#047857' : '#10b981', dash: '4 2', width: '1.3' },
    crimp: { stroke: daylightMode ? '#c2410c' : '#f97316', dash: '2 2', width: '1.3' },
    lap: { stroke: daylightMode ? '#1d4ed8' : '#3b82f6', dash: '6 3', width: '1.3' },
    hem: { stroke: daylightMode ? '#7e22ce' : '#a855f7', dash: '5 2 1 2', width: '1.4' },
    cut: { stroke: daylightMode ? '#be123c' : '#f43f5e', dash: 'none', width: '2.0' },
  };
  const s = styles[type];
  const stageOpacity = stepStage === 1 || stepStage === 2 ? 0.35 : 1;

  return (
    <g opacity={stageOpacity}>
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={s.stroke}
        strokeWidth={s.width}
        strokeDasharray={s.dash}
        vectorEffect="non-scaling-stroke"
      />
      {label && visuals.showLabels && layers.labels && (
        <text
          x={(x1 + x2) / 2}
          y={(y1 + y2) / 2 - 4}
          fontSize={Number((4.5 * visuals.labelScale).toFixed(2))}
          fill={s.stroke}
          fontWeight="black"
          textAnchor="middle"
          className="uppercase tracking-widest select-none"
        >
          {label}
        </text>
      )}
    </g>
  );
};

export const CoordinateLabel: React.FC<{ x: number, y: number, label: string, color?: string }> = ({ x, y, label, color = 'white' }) => {
  const { visuals, zoom, daylightMode = false, layers = DEFAULT_DRAFTING_LAYERS } = useContext(DraftingVisualContext);
  if (!visuals.showLabels || !layers.labels) return null;
  const invScale = getZoomLabelScale(zoom);
  const scaledFont = Number((5 * visuals.labelScale).toFixed(2));
  const ink = resolveDaylightInk(color, daylightMode, '#0f172a', '#ffffff');
  return (
    <MovableSvgGroup id={`pt:${label}`}>
      <g transform={`translate(${x}, ${y}) scale(${invScale})`}>
        <text y="-8" textAnchor="middle" fontSize={scaledFont} fontWeight="black" fill={ink} className="select-none opacity-90 uppercase tracking-tighter">
          Pt.{label}
        </text>
      </g>
    </MovableSvgGroup>
  );
};

export const CenterPunch: React.FC<{ x: number, y: number, label?: string, color?: string }> = ({ x, y, label, color = '#06b6d4' }) => {
  const { daylightMode = false } = useContext(DraftingVisualContext);
  const ink = resolveDaylightInk(color, daylightMode, '#0369a1', '#06b6d4');
  return (
    <g transform={`translate(${x}, ${y})`}>
      <circle r="1.5" fill={ink} filter={daylightMode ? undefined : 'url(#glow)'} />
      <circle r="0.5" fill={daylightMode ? '#0f172a' : '#ffffff'} />
      {label && <CoordinateLabel x={0} y={0} label={label} color={ink} />}
    </g>
  );
};

export const ProjectionLine: React.FC<{ x1: number, y1: number, x2: number, y2: number, type?: 'ghost' | 'axis' | 'ray' | 'miter' }> = ({ x1, y1, x2, y2, type = 'ghost' }) => {
  const { daylightMode = false, layers = DEFAULT_DRAFTING_LAYERS, stepStage = 0 } = useContext(DraftingVisualContext);
  if (type !== 'miter' && !layers.projections) return null;
  if (type === 'miter' && !layers.cut) return null;

  const darkStyles = {
    ghost: { stroke: 'rgba(255, 255, 255, 0.08)', dash: '2 2', width: '0.6' },
    axis: { stroke: 'rgba(255, 255, 255, 0.24)', dash: '12 4 1 4', width: '0.9' },
    ray: { stroke: 'rgba(6, 182, 212, 0.25)', dash: '3 1', width: '0.75' },
    miter: { stroke: '#f43f5e', dash: 'none', width: '1.6' },
  };
  const lightStyles = {
    ghost: { stroke: 'rgba(15, 23, 42, 0.16)', dash: '2 2', width: '0.65' },
    axis: { stroke: 'rgba(15, 23, 42, 0.42)', dash: '12 4 1 4', width: '0.95' },
    ray: { stroke: 'rgba(2, 132, 199, 0.45)', dash: '3 1', width: '0.8' },
    miter: { stroke: '#be123c', dash: 'none', width: '1.7' },
  };
  const s = (daylightMode ? lightStyles : darkStyles)[type];

  let opacity = 1;
  if (stepStage === 1) opacity = type === 'axis' ? 1 : 0.25;
  else if (stepStage === 2) opacity = type === 'ray' || type === 'ghost' ? 1 : 0.45;
  else if (stepStage === 3) opacity = type === 'miter' ? 1 : 0.22;

  return (
    <line
      x1={x1}
      y1={y1}
      x2={x2}
      y2={y2}
      stroke={s.stroke}
      strokeWidth={s.width}
      strokeDasharray={s.dash}
      opacity={opacity}
      vectorEffect="non-scaling-stroke"
    />
  );
};

export const MetalSheet: React.FC<{ d: string, className?: string, fill?: string, stroke?: string }> = ({
  d,
  className = '',
  fill,
  stroke,
}) => {
  const { daylightMode = false, layers = DEFAULT_DRAFTING_LAYERS, stepStage = 0 } = useContext(DraftingVisualContext);
  if (!layers.cut) return null;
  const resolvedFill = fill ?? (daylightMode ? 'rgba(2, 132, 199, 0.08)' : 'rgba(6, 182, 212, 0.05)');
  const resolvedStroke = stroke
    ? resolveDaylightInk(stroke, daylightMode, '#0f172a', stroke)
    : (daylightMode ? 'rgba(15, 23, 42, 0.45)' : 'rgba(255, 255, 255, 0.25)');
  const stageOpacity = stepStage === 2 ? 0.55 : 1;

  return (
    <path
      d={d}
      fill={resolvedFill}
      stroke={resolvedStroke}
      strokeWidth="1.25"
      opacity={stageOpacity}
      vectorEffect="non-scaling-stroke"
      className={`transition-all duration-300 ${className}`}
    />
  );
};

export const AxisTriad3D: React.FC<{ x?: number; y?: number }> = ({ x = 116, y = -114 }) => {
  const orbit = useContext(WireframeOrbitContext);
  const { daylightMode = false } = useContext(DraftingVisualContext);
  const axes = projectAxisTriad(orbit, 14);
  return (
    <g transform={`translate(${x}, ${y})`} className="pointer-events-none select-none">
      <circle
        r="21"
        fill={daylightMode ? 'rgba(255,255,255,0.88)' : 'rgba(2,6,23,0.72)'}
        stroke={daylightMode ? 'rgba(15,23,42,0.2)' : 'rgba(255,255,255,0.12)'}
        strokeWidth="0.7"
      />
      {axes.map((a) => (
        <g key={a.axis}>
          <line x1={0} y1={0} x2={a.x} y2={a.y} stroke={a.color} strokeWidth="1.4" strokeLinecap="round" />
          <text
            x={a.x * 1.28}
            y={a.y * 1.28 + 2}
            textAnchor="middle"
            fontSize="5.2"
            fontWeight="900"
            fill={a.color}
          >
            {a.axis}
          </text>
        </g>
      ))}
      <circle r="1.4" fill={daylightMode ? '#0f172a' : '#f8fafc'} />
    </g>
  );
};

export const Wireframe3D: React.FC<{
  rawLines: RawWireLine[];
  title: string;
  subtitle?: string;
}> = ({ rawLines, title, subtitle }) => {
  const orbit = useContext(WireframeOrbitContext);
  const { shaded3D = true, hiddenLines3D = true, daylightMode = false } = useContext(DraftingVisualContext);
  const { lines, faces, height } = buildWireframeScene(rawLines, 210, 175, orbit, {
    shaded: shaded3D,
    hiddenLines: hiddenLines3D,
    daylightMode,
  });

  return (
    <g transform="translate(0, -10)">
      {faces.map((f, idx) => (
        <path
          key={`f-${idx}`}
          d={ptsToPath(f.pts, true)}
          fill={f.fill}
          fillOpacity={f.opacity}
          stroke="none"
        />
      ))}
      {lines.map((l, idx) => (
        <path
          key={`l-${idx}`}
          d={ptsToPath(l.pts, l.closed)}
          fill="none"
          stroke={resolveDaylightInk(l.stroke, daylightMode, '#0f172a', l.stroke)}
          strokeWidth={l.strokeWidth ?? 1.25}
          strokeDasharray={l.dash}
          opacity={l.opacity ?? 0.92}
          vectorEffect="non-scaling-stroke"
        />
      ))}
      <AxisTriad3D />
      <DraftLabel id="3d-title" x={0} y={height / 2 + 18} text={title} color="#f97316" fontSize={8.5} className="uppercase tracking-[0.12em]" />
      {subtitle && (
        <DraftLabel id="3d-subtitle" x={0} y={height / 2 + 32} text={subtitle} color="#94a3b8" fontSize={6.8} />
      )}
    </g>
  );
};

export const ZoomText: React.FC<React.SVGProps<SVGTextElement>> = ({ fontSize, fill, ...rest }) => {
  const { zoom, daylightMode = false, layers = DEFAULT_DRAFTING_LAYERS } = useContext(DraftingVisualContext);
  if (!layers.labels) return null;
  const zScale = getZoomLabelScale(zoom);
  const rawSize = typeof fontSize === 'number' ? fontSize : parseFloat(String(fontSize ?? 7));
  const scaledSize = Number.isFinite(rawSize) ? Number((rawSize * zScale).toFixed(2)) : fontSize;
  const resolvedFill = typeof fill === 'string' ? resolveDaylightInk(fill, daylightMode, '#0f172a', fill) : fill;
  return <text {...rest} fill={resolvedFill} fontSize={scaledSize} />;
};
