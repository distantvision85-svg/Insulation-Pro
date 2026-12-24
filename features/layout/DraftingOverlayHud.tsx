import React, { useState } from 'react';
import { AppSettings, DraftView, Ordinate, UnitSystemType } from '../../types';
import { formatLength } from '../../utils/units';
import {
  buildCutawayPipeScene,
  buildRollFoldScene,
  ORBIT_PRESETS,
  OrbitAngles,
  ptsToPath,
} from '../../utils/wireframe3d';
import {
  AxisTriad3D,
  DraftingLayerVisibility,
  DraftLabel,
  getZoomLabelScale,
} from './DraftingPrimitives';
import {
  Layers,
  Ruler,
  Eye,
  EyeOff,
  Box,
  Sparkles,
  X,
  Crosshair,
  Settings,
  ChevronUp,
  ChevronDown,
  Minus,
  Plus,
  Play,
  Pause,
  RotateCw,
} from 'lucide-react';

export interface CaliperPoint {
  x: number;
  y: number;
}

export interface ScaleBarInfo {
  svgUnitsPerInch: number;
  gridStepSvg: number;
  barLengthSvg: number;
  barLabel: string;
}

/**
 * Compute real-world blueprint scale bar & grid spacing based on the active pattern stretchout.
 * Standard pattern renderers fit the stretchout across ~200 SVG units inside the 300×300 viewBox.
 */
export function computePatternScaleInfo(
  stretchoutIn: number,
  unitSystem: UnitSystemType,
  zoom: number
): ScaleBarInfo {
  const safeStretch = Number.isFinite(stretchoutIn) && stretchoutIn > 1 ? stretchoutIn : 24;
  const svgUnitsPerInch = 200 / safeStretch;
  const safeZoom = Math.max(0.5, Number.isFinite(zoom) ? zoom : 1);

  if (unitSystem === 'metric' || unitSystem === 'si') {
    const svgUnitsPerMm = svgUnitsPerInch / 25.4;
    const candidatesMm = [10, 25, 50, 100, 200, 250, 500, 1000];
    // Target visual bar ~40-75 SVG units at current zoom
    const targetSvg = 52 / safeZoom;
    let chosenMm = candidatesMm[0];
    for (const mm of candidatesMm) {
      if (mm * svgUnitsPerMm <= targetSvg * 1.45) chosenMm = mm;
    }
    const barLengthSvg = Math.max(14, Math.min(90, chosenMm * svgUnitsPerMm * safeZoom));
    const gridStepSvg = Math.max(10, Math.min(60, 50 * svgUnitsPerMm));
    return {
      svgUnitsPerInch,
      gridStepSvg,
      barLengthSvg,
      barLabel: chosenMm >= 1000 ? `${chosenMm / 1000} m` : `${chosenMm} mm`,
    };
  }

  const candidatesIn = [0.5, 1, 2, 3, 6, 12, 24, 36];
  const targetSvg = 52 / safeZoom;
  let chosenIn = candidatesIn[0];
  for (const inch of candidatesIn) {
    if (inch * svgUnitsPerInch <= targetSvg * 1.45) chosenIn = inch;
  }
  const barLengthSvg = Math.max(14, Math.min(90, chosenIn * svgUnitsPerInch * safeZoom));
  const gridStepSvg = Math.max(10, Math.min(60, (safeStretch > 36 ? 6 : 2) * svgUnitsPerInch));
  return {
    svgUnitsPerInch,
    gridStepSvg,
    barLengthSvg,
    barLabel: `${chosenIn}"`,
  };
}

/** SVG overlay for the interactive 2D <-> 3D Roll/Fold preview inside the 3D view. */

/** SVG overlay for the 3-Layer Concentric Cutaway (Bare Pipe + Insulation + Jacket). */
export const Cutaway3DSvg: React.FC<{
  bareOdIn: number;
  insulThkIn: number;
  orbit: OrbitAngles;
  daylightMode: boolean;
}> = ({ bareOdIn, insulThkIn, orbit, daylightMode }) => {
  const scene = buildCutawayPipeScene(bareOdIn, insulThkIn, orbit, daylightMode);
  const jacketOd = bareOdIn + 2 * insulThkIn;
  return (
    <g transform="translate(0, -10)">
      {scene.faces.map((f, idx) => (
        <path key={`cut-f-${idx}`} d={ptsToPath(f.pts, true)} fill={f.fill} fillOpacity={f.opacity} stroke="none" />
      ))}
      {scene.lines.map((l, idx) => (
        <path
          key={`cut-l-${idx}`}
          d={ptsToPath(l.pts, l.closed)}
          fill="none"
          stroke={l.stroke}
          strokeWidth={l.strokeWidth ?? 1.4}
          strokeDasharray={l.dash}
          opacity={l.opacity ?? 0.94}
          vectorEffect="non-scaling-stroke"
        />
      ))}
      <AxisTriad3D />
      <DraftLabel
        id="cutaway-title"
        x={0}
        y={scene.height / 2 + 18}
        text="3-Layer Cutaway (Pipe • Insul • Jacket)"
        color="#f59e0b"
        fontSize={8.2}
        className="uppercase tracking-[0.12em]"
      />
      <DraftLabel
        id="cutaway-sub"
        x={0}
        y={scene.height / 2 + 32}
        text={`Pipe ${bareOdIn.toFixed(2)}" + ${insulThkIn.toFixed(2)}" Wall → Jacket ${jacketOd.toFixed(2)}" Ø • Rose = Seam`}
        color="#94a3b8"
        fontSize={6.3}
      />
    </g>
  );
};

export const RollFold3DSvg: React.FC<{
  ordinates: Ordinate[];
  stretchoutIn: number;
  lapIn: number;
  foldProgress: number;
  orbit: OrbitAngles;
  shaded3D: boolean;
  daylightMode: boolean;
  selectedOrdinateIndex: number | null;
}> = ({
  ordinates,
  stretchoutIn,
  lapIn,
  foldProgress,
  orbit,
  shaded3D,
  daylightMode,
  selectedOrdinateIndex,
}) => {
  const scene = buildRollFoldScene(ordinates, stretchoutIn, lapIn, foldProgress, orbit, {
    selectedIndex: selectedOrdinateIndex,
    shaded: shaded3D,
    daylightMode,
  });
  const pct = Math.round(foldProgress * 100);
  return (
    <g transform="translate(0, -10)">
      {scene.faces.map((f, idx) => (
        <path
          key={`rf-f-${idx}`}
          d={ptsToPath(f.pts, true)}
          fill={f.fill}
          fillOpacity={f.opacity}
          stroke="none"
        />
      ))}
      {scene.lines.map((l, idx) => (
        <path
          key={`rf-l-${idx}`}
          d={ptsToPath(l.pts, l.closed)}
          fill="none"
          stroke={l.stroke}
          strokeWidth={l.strokeWidth ?? 1.25}
          strokeDasharray={l.dash}
          opacity={l.opacity ?? 0.92}
          vectorEffect="non-scaling-stroke"
        />
      ))}
      <AxisTriad3D />
      <DraftLabel
        id="rollfold-title"
        x={0}
        y={scene.height / 2 + 18}
        text={`2D ↔ 3D Roll Preview (${pct}%)`}
        color="#f97316"
        fontSize={8.5}
        className="uppercase tracking-[0.12em]"
      />
      <DraftLabel
        id="rollfold-sub"
        x={0}
        y={scene.height / 2 + 32}
        text={pct === 0 ? 'Flat Pattern Sheet • Rose = Cut • Blue = Lap' : pct === 100 ? 'Closed 360° Shell • Verify Lap & Seam Alignment' : 'Rolling Sheet Metal Blank into 3D Cylinder'}
        color="#94a3b8"
        fontSize={6.4}
      />
    </g>
  );
};

/** SVG overlay for the on-canvas 2-point Tape / Check-Diagonal Caliper. */
export const CaliperSvgOverlay: React.FC<{
  points: CaliperPoint[];
  svgUnitsPerInch: number;
  zoom: number;
  settings: AppSettings;
}> = ({ points, svgUnitsPerInch, zoom, settings }) => {
  if (points.length === 0) return null;
  const inv = getZoomLabelScale(zoom);
  const p1 = points[0];
  const p2 = points[1];

  let readout = '';
  let deltaText = '';
  if (p2) {
    const dxSvg = Math.abs(p2.x - p1.x);
    const dySvg = Math.abs(p2.y - p1.y);
    const distIn = Math.hypot(dxSvg, dySvg) / Math.max(0.01, svgUnitsPerInch);
    const dxIn = dxSvg / Math.max(0.01, svgUnitsPerInch);
    const dyIn = dySvg / Math.max(0.01, svgUnitsPerInch);
    const dFmt = formatLength(distIn, settings.unitSystem, settings.precision, settings.imperialDisplay);
    const xFmt = formatLength(dxIn, settings.unitSystem, settings.precision, settings.imperialDisplay);
    const yFmt = formatLength(dyIn, settings.unitSystem, settings.precision, settings.imperialDisplay);
    readout = `${dFmt.value} ${dFmt.unit}`;
    deltaText = `ΔX ${xFmt.value} • ΔY ${yFmt.value}`;
  }

  return (
    <g className="pointer-events-none select-none">
      {points.map((pt, idx) => (
        <g key={`cal-${idx}`} transform={`translate(${pt.x}, ${pt.y}) scale(${inv})`}>
          <circle r="4.5" fill="rgba(245, 158, 11, 0.25)" stroke="#f59e0b" strokeWidth="1.2" />
          <line x1="-6" y1="0" x2="6" y2="0" stroke="#f59e0b" strokeWidth="0.9" />
          <line x1="0" y1="-6" x2="0" y2="6" stroke="#f59e0b" strokeWidth="0.9" />
        </g>
      ))}
      {p2 && (
        <>
          <line
            x1={p1.x}
            y1={p1.y}
            x2={p2.x}
            y2={p2.y}
            stroke="#f59e0b"
            strokeWidth="1.8"
            strokeDasharray="4 2"
            vectorEffect="non-scaling-stroke"
          />
          <g transform={`translate(${(p1.x + p2.x) / 2}, ${(p1.y + p2.y) / 2 - 8 * inv}) scale(${inv})`}>
            <rect
              x="-44"
              y="-13"
              width="88"
              height="24"
              rx="6"
              fill={settings.daylightMode ? 'rgba(255,255,255,0.96)' : 'rgba(2,6,23,0.94)'}
              stroke="#f59e0b"
              strokeWidth="0.9"
            />
            <text y="-2" textAnchor="middle" fontSize="6.8" fontWeight="900" fill="#f59e0b">
              {readout}
            </text>
            <text y="7.5" textAnchor="middle" fontSize="4.8" fontWeight="800" fill={settings.daylightMode ? '#334155' : '#cbd5e1'}>
              {deltaText}
            </text>
          </g>
        </>
      )}
    </g>
  );
};

/** SVG overlay highlighting a selected ordinate station across the 2D Pattern view. */
export const SelectedStationSvgOverlay: React.FC<{
  ordinates: Ordinate[];
  selectedIndex: number | null;
  zoom: number;
  settings: AppSettings;
}> = ({ ordinates, selectedIndex, zoom, settings }) => {
  if (selectedIndex === null || selectedIndex < 0 || selectedIndex >= ordinates.length || ordinates.length < 2) {
    return null;
  }
  const ord = ordinates[selectedIndex];
  const inv = getZoomLabelScale(zoom);
  const t = selectedIndex / Math.max(1, ordinates.length - 1);
  // Pattern stretchout renders centered across roughly [-100, +100] in viewBox
  const xPos = -100 + t * 200;
  const fmt = formatLength(ord.value, settings.unitSystem, settings.precision, settings.imperialDisplay);

  return (
    <g className="pointer-events-none select-none">
      <line
        x1={xPos}
        y1={-118}
        x2={xPos}
        y2={112}
        stroke="#f59e0b"
        strokeWidth="2.2"
        strokeDasharray="5 3"
        opacity="0.85"
        vectorEffect="non-scaling-stroke"
      />
      <g transform={`translate(${xPos}, -122) scale(${inv})`}>
        <rect
          x="-38"
          y="-10"
          width="76"
          height="17"
          rx="8"
          fill="#f59e0b"
        />
        <text y="1.5" textAnchor="middle" fontSize="6.2" fontWeight="900" fill="#0f172a">
          #{ord.label}: {fmt.value} {fmt.unit}
        </text>
      </g>
    </g>
  );
};

interface DraftingOverlayHudProps {
  draftView: DraftView;
  settings: AppSettings;
  layers: DraftingLayerVisibility;
  onToggleLayer: (key: keyof DraftingLayerVisibility) => void;
  caliperActive: boolean;
  caliperPoints: CaliperPoint[];
  onToggleCaliper: () => void;
  onClearCaliper: () => void;
  scaleInfo: ScaleBarInfo;
  ordinates: Ordinate[];
  selectedOrdinateIndex: number | null;
  onSelectOrdinate: (idx: number | null) => void;
  orbit: OrbitAngles;
  onSetOrbitPreset: (orbit: OrbitAngles) => void;
  shaded3D: boolean;
  onToggleShaded3D: () => void;
  hiddenLines3D: boolean;
  onToggleHiddenLines3D: () => void;
  rollFoldMode: boolean;
  onToggleRollFoldMode: () => void;
  cutaway3D: boolean;
  onToggleCutaway3D: () => void;
  foldProgress: number;
  onChangeFoldProgress: (val: number) => void;
  isImmersive: boolean;
  onOpenSettings?: () => void;
  unitLabel?: string;
  onCycleUnit?: () => void;
  onToggleDaylight?: () => void;
  hasMovedLabels?: boolean;
  onResetLabels?: () => void;
  stepStage?: 0 | 1 | 2 | 3;
  onChangeStepStage?: (stage: 0 | 1 | 2 | 3) => void;
  drawerOpen: boolean;
  onSetDrawerOpen: (open: boolean) => void;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onChangeDraftView: (view: DraftView) => void;
  autoSpin: boolean;
  onToggleAutoSpin: () => void;
  onResetOrbit: () => void;
}

export const DraftingOverlayHud: React.FC<DraftingOverlayHudProps> = ({
  draftView,
  settings,
  layers,
  onToggleLayer,
  caliperActive,
  caliperPoints,
  onToggleCaliper,
  onClearCaliper,
  scaleInfo,
  ordinates,
  selectedOrdinateIndex,
  onSelectOrdinate,
  orbit,
  onSetOrbitPreset,
  shaded3D,
  onToggleShaded3D,
  hiddenLines3D,
  onToggleHiddenLines3D,
  rollFoldMode,
  onToggleRollFoldMode,
  cutaway3D,
  onToggleCutaway3D,
  foldProgress,
  onChangeFoldProgress,
  isImmersive,
  onOpenSettings,
  unitLabel,
  onCycleUnit,
  onToggleDaylight,
  hasMovedLabels,
  onResetLabels,
  stepStage = 0,
  onChangeStepStage,
  drawerOpen,
  onSetDrawerOpen,
  zoom,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onChangeDraftView,
  autoSpin,
  onToggleAutoSpin,
  onResetOrbit,
}) => {
  const [layersOpen, setLayersOpen] = useState(false);
  const is3D = draftView === DraftView.GHOST;
  const isPattern = draftView === DraftView.PATTERN;

  const layerItems: { key: keyof DraftingLayerVisibility; label: string; swatch: string }[] = [
    { key: 'cut', label: 'Cut Outline', swatch: '#f43f5e' },
    { key: 'lap', label: 'Lap Seam', swatch: '#3b82f6' },
    { key: 'hem', label: 'Hem Fold', swatch: '#a855f7' },
    { key: 'beadCrimp', label: 'Bead / Crimp', swatch: '#10b981' },
    { key: 'dimensions', label: 'Dimensions', swatch: '#38bdf8' },
    { key: 'labels', label: 'Labels', swatch: '#e2e8f0' },
    { key: 'projections', label: 'Proj / Axes', swatch: '#94a3b8' },
    { key: 'scaleBar', label: 'Legend & Scale', swatch: '#f59e0b' },
  ];

  const cardSurface = settings.daylightMode
    ? 'bg-white/95 border-slate-300 text-slate-900 shadow-lg'
    : 'bg-slate-900/95 border-white/10 text-slate-100 shadow-2xl';

  const chipSurface = settings.daylightMode
    ? 'bg-slate-100 border-slate-300 text-slate-800'
    : 'bg-white/5 border-white/10 text-slate-200';

  const viewShortLabel =
    draftView === DraftView.ELEVATION
      ? 'Elev'
      : draftView === DraftView.PROFILE
        ? 'Profile'
        : draftView === DraftView.PATTERN
          ? 'Pattern'
          : '3D';

  return (
    <>
      {/* Minimal active-tape exit chip when Tape is on and drawer is closed */}
      {!is3D && caliperActive && !drawerOpen && (
        <div
          className="absolute top-3 right-3 z-[120] flex items-center gap-1"
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onToggleCaliper}
            className="px-2.5 h-8 rounded-xl bg-amber-500 border border-amber-400 text-slate-950 text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shadow-lg active:scale-95"
          >
            <Crosshair className="w-3 h-3" />
            <span>{caliperPoints.length === 1 ? 'Tap Pt 2' : 'Tape On'}</span>
            <X className="w-3 h-3 ml-0.5" />
          </button>
          {caliperPoints.length > 0 && (
            <button
              type="button"
              onClick={onClearCaliper}
              className="px-2 h-8 rounded-xl bg-slate-900/90 border border-amber-400/40 text-amber-300 text-[10px] font-black uppercase"
            >
              Clear
            </button>
          )}
        </div>
      )}

      {/* Compact Scale Bar (when enabled) & Pattern Line Legend (always clear on Flat Pattern) */}
      {!is3D && (layers.scaleBar || isPattern) && !drawerOpen && (
        <div
          className={`absolute bottom-12 left-3 z-[105] pointer-events-none flex flex-col gap-1 max-w-[88%] transition-opacity ${isImmersive ? 'opacity-20' : 'opacity-95'}`}
        >
          {layers.scaleBar && (
            <div className={`px-2 py-1 rounded-xl border backdrop-blur-md flex items-center gap-1.5 w-fit ${cardSurface}`}>
              <Ruler className="w-3 h-3 text-amber-400 shrink-0" />
              <div className="flex flex-col">
                <div className="flex items-center">
                  <span className="w-0.5 h-2 bg-amber-400" />
                  <span className="h-0.5 bg-amber-400" style={{ width: `${Math.round(scaleInfo.barLengthSvg)}px` }} />
                  <span className="w-0.5 h-2 bg-amber-400" />
                </div>
                <span className="text-[10px] font-black uppercase tracking-wider tabular-nums mt-0.5">
                  Scale: {scaleInfo.barLabel}
                </span>
              </div>
            </div>
          )}
          <div className={`px-2.5 py-1 rounded-xl border backdrop-blur-md flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[8px] font-black uppercase tracking-wider w-fit ${cardSurface}`}>
            <span className="flex items-center gap-1"><span className="w-2.5 h-0.5 bg-rose-500 inline-block" />Cut</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-0.5 border-t border-dashed border-emerald-500 inline-block" />Outer/Bead</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-0.5 border-t border-dotted border-orange-500 inline-block" />Crimp</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-0.5 border-t border-dashed border-blue-500 inline-block" />Lap</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-0.5 border-t border-dashed border-purple-500 inline-block" />Hem</span>
          </div>
        </div>
      )}

      {/* Collapsed Bottom Pull-Up Handle (default hidden state — 100% clean canvas) */}
      {!drawerOpen && (
        <div
          className="absolute bottom-2 inset-x-0 z-[120] flex justify-center pointer-events-none"
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => onSetDrawerOpen(true)}
            className={`pointer-events-auto flex items-center gap-2 px-3.5 py-1.5 rounded-full border backdrop-blur-md text-[11px] font-black uppercase tracking-wider active:scale-95 transition-all ${cardSurface}`}
            title="Open drafting tool drawer"
            aria-label="Open drafting tools"
          >
            <ChevronUp className="w-3.5 h-3.5 text-orange-400" />
            <span>Tools</span>
            <span className="opacity-40">•</span>
            <span className="text-indigo-400">{viewShortLabel}</span>
            <span className="opacity-60 tabular-nums">{Math.round(zoom * 100)}%</span>
          </button>
        </div>
      )}

      {/* Slide-Away Bottom Tool Drawer */}
      <div
        className={`absolute inset-x-0 bottom-0 z-[125] transition-transform duration-200 ease-out ${
          drawerOpen ? 'translate-y-0 pointer-events-auto' : 'translate-y-full pointer-events-none'
        }`}
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
      >
        <div className={`rounded-t-2xl border-t backdrop-blur-xl px-3 pt-2 pb-2.5 space-y-2 max-h-[68vh] overflow-y-auto no-scrollbar ${cardSurface}`}>
          {/* Drawer Handle & Close Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest opacity-70">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>{viewShortLabel}</span>
              <span className="tabular-nums">{Math.round(zoom * 100)}%</span>
            </div>
            <button
              type="button"
              onClick={() => { setLayersOpen(false); onSetDrawerOpen(false); }}
              className={`px-2.5 py-1 rounded-full border text-[10px] font-black uppercase tracking-wider flex items-center gap-1 active:scale-95 ${chipSurface}`}
              aria-label="Hide drafting tools"
            >
              <ChevronDown className="w-3.5 h-3.5 text-orange-400" />
              <span>Hide</span>
            </button>
          </div>

          {/* Row 1: Full-Width View Switcher */}
          <div className={`w-full grid grid-cols-4 gap-1 p-1 rounded-xl border ${chipSurface}`}>
            {[
              { id: DraftView.ELEVATION, label: 'Elev' },
              { id: DraftView.PROFILE, label: 'Profile' },
              { id: DraftView.PATTERN, label: 'Pattern' },
              { id: DraftView.GHOST, label: '3D' },
            ].map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onChangeDraftView(v.id)}
                className={`py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all ${
                  draftView === v.id ? 'bg-orange-600 text-white shadow-sm' : 'opacity-70 hover:opacity-100'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>

          {/* Row 2: Zoom + Tape + Layers + Quick Controls (compact single row) */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            <div className={`flex items-center h-9 rounded-xl border p-0.5 shrink-0 ${chipSurface}`}>
              <button
                type="button"
                onClick={onZoomOut}
                className="w-6 h-7 rounded-lg flex items-center justify-center hover:bg-white/10 active:scale-90"
                aria-label="Zoom out"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onResetZoom}
                className="px-1.5 h-7 text-[11px] font-black tabular-nums"
                title="Tap to reset zoom & pan"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={onZoomIn}
                className="w-6 h-7 rounded-lg flex items-center justify-center hover:bg-white/10 active:scale-90"
                aria-label="Zoom in"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {!is3D && (
              <button
                type="button"
                onClick={() => {
                  onToggleCaliper();
                  if (!caliperActive) onSetDrawerOpen(false);
                }}
                className={`px-2 h-9 rounded-xl border shrink-0 flex items-center gap-1 text-[10px] font-black uppercase tracking-wider active:scale-95 ${
                  caliperActive ? 'bg-amber-500 border-amber-400 text-slate-950' : chipSurface
                }`}
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>{caliperActive ? 'Tape On' : 'Tape'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setLayersOpen((o) => !o)}
              className={`px-2 h-9 rounded-xl border shrink-0 flex items-center gap-1 text-[10px] font-black uppercase tracking-wider active:scale-95 ${
                layersOpen ? 'bg-orange-600 border-orange-400 text-white' : chipSurface
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Layers</span>
            </button>

            {onCycleUnit && unitLabel && (
              <button
                type="button"
                onClick={onCycleUnit}
                className={`px-2 h-9 rounded-xl border shrink-0 text-[10px] font-black uppercase tracking-wider active:scale-95 ${chipSurface}`}
              >
                {unitLabel}
              </button>
            )}

            {onToggleDaylight && (
              <button
                type="button"
                onClick={onToggleDaylight}
                className={`px-2 h-9 rounded-xl border shrink-0 text-[10px] font-black uppercase tracking-wider active:scale-95 ${
                  settings.daylightMode ? 'bg-amber-400 border-amber-500 text-slate-950' : chipSurface
                }`}
              >
                {settings.daylightMode ? 'Dark' : 'Light'}
              </button>
            )}

            {hasMovedLabels && onResetLabels && (
              <button
                type="button"
                onClick={onResetLabels}
                className="px-2.5 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10px] font-black uppercase tracking-wider active:scale-95"
              >
                Reset Labels
              </button>
            )}

            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="w-9 h-9 bg-orange-600 rounded-xl shrink-0 flex items-center justify-center border border-orange-400/30 text-white active:scale-90 ml-auto"
                aria-label="Open drafting settings"
                title="Drafting settings"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* 3D Camera Presets & Display Toggles (only when in 3D) */}
          {is3D && (
            <div className="space-y-1.5 pt-1 border-t border-slate-500/20">
              <div className="flex flex-wrap items-center gap-1.5">
                <div className={`flex items-center gap-0.5 p-0.5 rounded-xl border ${chipSurface}`}>
                  {ORBIT_PRESETS.map((p) => {
                    const isMatch = Math.abs(orbit.yaw - p.orbit.yaw) < 3 && Math.abs(orbit.pitch - p.orbit.pitch) < 3;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onSetOrbitPreset(p.orbit)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${
                          isMatch ? 'bg-orange-600 text-white' : 'opacity-70 hover:opacity-100'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={onToggleAutoSpin}
                  className={`px-2 py-1.5 rounded-xl border flex items-center gap-1 text-[10px] font-black uppercase tracking-wider active:scale-95 ${
                    autoSpin ? 'bg-orange-600 border-orange-400 text-white' : chipSurface
                  }`}
                  title="Toggle 3D Auto-Spin"
                >
                  {autoSpin ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  <span>{autoSpin ? 'Stop' : 'Spin'}</span>
                </button>
                <button
                  type="button"
                  onClick={onResetOrbit}
                  className={`px-2 py-1.5 rounded-xl border flex items-center justify-center active:scale-95 ${chipSurface}`}
                  title="Reset 3D Angle"
                  aria-label="Reset 3D angle"
                >
                  <RotateCw className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={onToggleShaded3D}
                  className={`px-2 py-1.5 rounded-xl border text-[10px] font-black uppercase tracking-wider flex items-center gap-1 ${
                    shaded3D ? 'bg-cyan-600 border-cyan-400 text-white' : chipSurface
                  }`}
                >
                  <Box className="w-3 h-3" />
                  {shaded3D ? 'Shaded' : 'Wire'}
                </button>
                <button
                  type="button"
                  onClick={onToggleHiddenLines3D}
                  className={`px-2 py-1.5 rounded-xl border text-[10px] font-black uppercase tracking-wider ${
                    hiddenLines3D ? 'bg-slate-700 border-slate-500 text-white' : chipSurface
                  }`}
                >
                  Hidden
                </button>
                <button
                  type="button"
                  onClick={onToggleCutaway3D}
                  className={`px-2 py-1.5 rounded-xl border text-[10px] font-black uppercase tracking-wider ${
                    cutaway3D ? 'bg-amber-500 border-amber-400 text-slate-950' : chipSurface
                  }`}
                >
                  Cutaway
                </button>
                {ordinates.length >= 2 && (
                  <button
                    type="button"
                    onClick={onToggleRollFoldMode}
                    className={`px-2 py-1.5 rounded-xl border text-[10px] font-black uppercase tracking-wider flex items-center gap-1 ${
                      rollFoldMode ? 'bg-orange-600 border-orange-400 text-white' : chipSurface
                    }`}
                  >
                    <Sparkles className="w-3 h-3" />
                    {rollFoldMode ? '3D Shell' : 'Roll/Fold'}
                  </button>
                )}
              </div>

              {rollFoldMode && ordinates.length >= 2 && (
                <div className="px-1 space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider">
                    <span>Flat 2D</span>
                    <span className="text-orange-400 tabular-nums">Roll {Math.round(foldProgress * 100)}%</span>
                    <span>3D Shell</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(foldProgress * 100)}
                    onChange={(e) => onChangeFoldProgress(Number(e.target.value) / 100)}
                    className="w-full accent-orange-500 h-1.5"
                    aria-label="2D to 3D roll fold progress"
                  />
                </div>
              )}
            </div>
          )}

          {/* Station Inspector Row (when Pattern/RollFold has ordinates) */}
          {(isPattern || (is3D && rollFoldMode)) && ordinates.length > 0 && (
            <div className="pt-1 border-t border-slate-500/20 flex items-center gap-1 overflow-x-auto no-scrollbar">
              <span className="text-[10px] font-black uppercase tracking-widest opacity-60 pr-1 shrink-0">Station</span>
              {ordinates.map((o, idx) => {
                const active = selectedOrdinateIndex === idx;
                return (
                  <button
                    key={`st-${idx}`}
                    type="button"
                    onClick={() => onSelectOrdinate(active ? null : idx)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-black tabular-nums shrink-0 ${
                      active ? 'bg-amber-400 text-slate-950' : chipSurface
                    }`}
                  >
                    #{o.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Expandable Layers & 2D Drafting Steps Section */}
          {layersOpen && (
            <div className="pt-1.5 border-t border-slate-500/20 space-y-2">
              <div className="grid grid-cols-2 gap-1">
                {layerItems.map((item) => {
                  const active = layers[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => onToggleLayer(item.key)}
                      className={`px-2 py-1.5 rounded-xl border flex items-center justify-between text-[10px] font-black transition-all ${
                        active ? chipSurface : 'opacity-45 border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.swatch }} />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {active ? <Eye className="w-3 h-3 text-emerald-400 shrink-0" /> : <EyeOff className="w-3 h-3 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {!is3D && onChangeStepStage && (
                <div className="grid grid-cols-4 gap-1">
                  {([
                    { id: 0 as const, label: 'All' },
                    { id: 1 as const, label: '1.Prof' },
                    { id: 2 as const, label: '2.Proj' },
                    { id: 3 as const, label: '3.Cut' },
                  ]).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => onChangeStepStage(st.id)}
                      className={`py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${
                        stepStage === st.id ? 'bg-orange-600 text-white' : chipSurface
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default DraftingOverlayHud;
