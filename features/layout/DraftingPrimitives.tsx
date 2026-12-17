import React, { createContext, useContext, useRef, useState } from 'react';
import { DraftingVisualSettings, ImperialDisplay, UnitSystemType } from '../../types';
import { formatSvgInchesLabel } from '../../utils/units';
import { Vec3, OrbitAngles, DEFAULT_ORBIT, buildWireframeScene, ptsToPath } from '../../utils/wireframe3d';

export const WireframeOrbitContext = createContext<OrbitAngles>(DEFAULT_ORBIT);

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
}

export const DraftingVisualContext = createContext<DraftingVisualContextValue>({
  visuals: DEFAULT_DRAFTING_VISUALS,
  offsets: {},
  zoom: 1,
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

export const DraftingDefs: React.FC = () => (
  <defs>
    <linearGradient id="metalGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stopColor="#1e293b" />
      <stop offset="50%" stopColor="#334155" />
      <stop offset="100%" stopColor="#1e293b" />
    </linearGradient>

    <pattern id="gridPattern" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="0.8"/>
      <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="0.4"/>
    </pattern>

    <pattern id="gridPatternLight" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(15,23,42,0.14)" strokeWidth="0.8"/>
      <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(15,23,42,0.06)" strokeWidth="0.4"/>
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
  </defs>
);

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
  const { visuals, zoom, unitSystem = 'imperial', imperialDisplay = 'decimal', precision = 2 } = useContext(DraftingVisualContext);
  if (!visuals.showDimensions) return null;

  const invScale = getZoomLabelScale(zoom);
  const displayLabel = formatSvgInchesLabel(label, unitSystem, precision, imperialDisplay);
  const activeColor = color || visuals.dimensionColor || '#38bdf8';
  const scaledFont = Number((fontSize * visuals.labelScale).toFixed(2));
  const boxW = Math.max(38, displayLabel.length * scaledFont * 0.62 + 12);
  const boxH = scaledFont + 7;
  const rx = visuals.labelBackground === 'pill' ? boxH / 2 : 2;
  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2;
  const angle = Math.atan2(y2 - y1, x2 - x1) * (180 / Math.PI);
  const labelKey = id || `dim:${label.split(':')[0]}:${Math.round(x1)}:${Math.round(y1)}`;

  return (
    <g className="dimension group">
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={activeColor} strokeWidth={Number((0.65 * invScale).toFixed(2))} strokeOpacity="0.85" markerStart="url(#arrowhead-rev)" markerEnd="url(#arrowhead)" />
      {showTicks && (
        <g opacity="0.45">
          <line x1={x1} y1={y1 - 5 * invScale} x2={x1} y2={y1 + 5 * invScale} stroke={activeColor} strokeWidth={Number((0.6 * invScale).toFixed(2))} transform={`rotate(${angle}, ${x1}, ${y1})`} />
          <line x1={x2} y1={y2 - 5 * invScale} x2={x2} y2={y2 + 5 * invScale} stroke={activeColor} strokeWidth={Number((0.6 * invScale).toFixed(2))} transform={`rotate(${angle}, ${x2}, ${y2})`} />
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
              fill="rgba(2, 6, 23, 0.92)"
              stroke={activeColor}
              strokeOpacity="0.35"
              strokeWidth="0.5"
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
  const { visuals, zoom, unitSystem = 'imperial', imperialDisplay = 'decimal', precision = 2 } = useContext(DraftingVisualContext);
  if (!visuals.showLabels) return null;

  const invScale = getZoomLabelScale(zoom);
  const displayText = formatSvgInchesLabel(text, unitSystem, precision, imperialDisplay);
  const activeColor = color || visuals.labelColor || '#f8fafc';
  const scaledFont = Number((fontSize * visuals.labelScale).toFixed(2));
  const boxW = Math.max(44, displayText.length * scaledFont * 0.56 + 14);
  const boxH = scaledFont + 7;
  const rx = visuals.labelBackground === 'pill' ? boxH / 2 : 2;
  const rectX = textAnchor === 'middle' ? -boxW / 2 : textAnchor === 'end' ? -boxW : -4;

  return (
    <MovableSvgGroup id={id}>
      <g transform={`translate(${x}, ${y}) scale(${invScale})`}>
        {visuals.labelBackground !== 'none' && (
          <rect
            x={rectX}
            y={-scaledFont * 0.85 - 2}
            width={boxW}
            height={boxH}
            fill="rgba(2, 6, 23, 0.9)"
            stroke="rgba(148, 163, 184, 0.28)"
            strokeWidth="0.5"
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
  type: 'bead' | 'crimp' | 'lap' | 'cut';
  label?: string;
}> = ({ x1, y1, x2, y2, type, label }) => {
  const { visuals } = useContext(DraftingVisualContext);
  const styles = {
    bead: { stroke: "#10b981", dash: "4 2", width: "1" },
    crimp: { stroke: "#f97316", dash: "2 2", width: "1" },
    lap: { stroke: "#3b82f6", dash: "6 3", width: "1" },
    cut: { stroke: "#f43f5e", dash: "none", width: "1.5" }
  };
  const s = styles[type];
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={s.stroke} strokeWidth={s.width} strokeDasharray={s.dash} />
      {label && visuals.showLabels && (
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

export const CoordinateLabel: React.FC<{ x: number, y: number, label: string, color?: string }> = ({ x, y, label, color = "white" }) => {
  const { visuals, zoom } = useContext(DraftingVisualContext);
  if (!visuals.showLabels) return null;
  const invScale = getZoomLabelScale(zoom);
  const scaledFont = Number((5 * visuals.labelScale).toFixed(2));
  return (
    <MovableSvgGroup id={`pt:${label}`}>
      <g transform={`translate(${x}, ${y}) scale(${invScale})`}>
        <text y="-8" textAnchor="middle" fontSize={scaledFont} fontWeight="black" fill={color} className="select-none opacity-85 uppercase tracking-tighter">
          Pt.{label}
        </text>
      </g>
    </MovableSvgGroup>
  );
};

export const CenterPunch: React.FC<{ x: number, y: number, label?: string, color?: string }> = ({ x, y, label, color = "#06b6d4" }) => (
  <g transform={`translate(${x}, ${y})`}>
    <circle r="1.5" fill={color} filter="url(#glow)" />
    <circle r="0.5" fill="#ffffff" />
    {label && <CoordinateLabel x={0} y={0} label={label} color={color} />}
  </g>
);

export const ProjectionLine: React.FC<{ x1: number, y1: number, x2: number, y2: number, type?: 'ghost' | 'axis' | 'ray' | 'miter' }> = ({ x1, y1, x2, y2, type = 'ghost' }) => {
  const styles = {
    ghost: { stroke: "rgba(255, 255, 255, 0.04)", dash: "2 2", width: "0.3" },
    axis: { stroke: "rgba(255, 255, 255, 0.15)", dash: "12 4 1 4", width: "0.6" },
    ray: { stroke: "rgba(6, 182, 212, 0.12)", dash: "3 1", width: "0.4" },
    miter: { stroke: "#f43f5e", dash: "none", width: "1.2" }
  };
  const s = styles[type];
  return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={s.stroke} strokeWidth={s.width} strokeDasharray={s.dash} />;
};

export const MetalSheet: React.FC<{ d: string, className?: string, fill?: string, stroke?: string }> = ({
  d,
  className = "",
  fill = "rgba(6,182,212,0.02)",
  stroke = "rgba(255,255,255,0.15)"
}) => (
  <path
    d={d}
    fill={fill}
    stroke={stroke}
    strokeWidth="0.8"
    className={`transition-all duration-700 ${className}`}
  />
);


export const Wireframe3D: React.FC<{
  rawLines: { pts3: Vec3[]; closed?: boolean; stroke: string; strokeWidth?: number; dash?: string; opacity?: number }[];
  title: string;
  subtitle?: string;
}> = ({ rawLines, title, subtitle }) => {
  const orbit = useContext(WireframeOrbitContext);
  const { lines, height } = buildWireframeScene(rawLines, 210, 175, orbit);
  return (
    <g transform="translate(0, -10)">
      {lines.map((l, idx) => (
        <path
          key={idx}
          d={ptsToPath(l.pts, l.closed)}
          fill="none"
          stroke={l.stroke}
          strokeWidth={l.strokeWidth ?? 1.2}
          strokeDasharray={l.dash}
          opacity={l.opacity ?? 0.9}
        />
      ))}
      <DraftLabel id="3d-title" x={0} y={height / 2 + 18} text={title} color="#f97316" fontSize={8.5} className="uppercase tracking-[0.12em]" />
      {subtitle && (
        <DraftLabel id="3d-subtitle" x={0} y={height / 2 + 32} text={subtitle} color="#94a3b8" fontSize={6.8} />
      )}
    </g>
  );
};

export const ZoomText: React.FC<React.SVGProps<SVGTextElement>> = ({ fontSize, ...rest }) => {
  const { zoom } = useContext(DraftingVisualContext);
  const zScale = getZoomLabelScale(zoom);
  const rawSize = typeof fontSize === 'number' ? fontSize : parseFloat(String(fontSize ?? 7));
  const scaledSize = Number.isFinite(rawSize) ? Number((rawSize * zScale).toFixed(2)) : fontSize;
  return <text {...rest} fontSize={scaledSize} />;
};
