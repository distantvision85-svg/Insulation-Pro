import React,{ useState,useMemo,useEffect,useRef } from 'react';
import LayoutInputForm from './LayoutInputForm';
import { LAYOUT_CATEGORIES,LayoutCategory,getLayoutFieldSchema } from '../../utils/layoutFieldSchema';
import { SubTab,DraftView,LayoutParams,Project,SavedItem,GlobalPipeSpecs,AppSettings } from '../../types';
import SubTabNav from '../../components/SubTabNav';
import { LAYOUT_LIST,loadLayoutModule } from './modules/registry';
import { LayoutModule } from './LayoutModuleInterface';
import {
DEFAULT_DRAFTING_LAYERS,
DraftingDefs,
DraftingLayerVisibility,
DraftingVisualContext,
resolveDraftingVisuals,
WireframeOrbitContext,
} from './DraftingPrimitives';
import DraftingOverlayHud,{
CaliperPoint,
CaliperSvgOverlay,
computePatternScaleInfo,
Cutaway3DSvg,
RollFold3DSvg,
SelectedStationSvgOverlay,
} from './DraftingOverlayHud';
import { DEFAULT_ORBIT,OrbitAngles } from '../../utils/wireframe3d';
import { reviewLayoutGeometry } from '../../services/geminiService';
import { formatLength,formatResultValue,getUnitReadoutMode,UNIT_MODE_OPTIONS,unitSettingsForMode } from '../../utils/units';
import { useWakeLock } from '../../hooks/useWakeLock';
import { t } from '../../utils/i18n';
const MarkAndNextModal = React.lazy(() => import('./MarkAndNextModal'));
import { buildCutListSummaryText,downloadDxfPattern,downloadSvgPattern,printPattern1to1 } from '../../utils/patternExport';
import { buildAutoLayoutName } from '../../utils/projectBom';
import { DEFAULT_LAYOUT_PRESETS } from '../../constants';
import { computeSingleLayoutNesting,SingleNestStockId } from '../../utils/sheetNesting';
import {
Maximize2,
Save,
ChevronDown,
ChevronUp,
RefreshCw,
Hash,
PenTool,
CheckCircle,
Compass,
Ruler,
Layers,
BookOpen,X,
Plus,
Minus,
Eye,
Box,
Layout,
Activity,
Sparkles,
ShieldCheck,
Zap,
AlertTriangle,
Move,
Printer,
Download,
RotateCw,
Pause,
Play,
Copy,
Check,
Sun,
Moon,
Bookmark,
Scissors
} from 'lucide-react';

interface LayoutCalcProps {
  projects?: Project[];
  activeProject?: Project | null;
  onSave?: (projectId: string, item: Omit<SavedItem, 'id' | 'timestamp'>) => void;
  initialParams?: LayoutParams;
  pipeSpecs: GlobalPipeSpecs;
  onPipeSpecsChange: (specs: Partial<GlobalPipeSpecs>) => void;
  settings: AppSettings;
  onUpdateSettings?: (patch: Partial<AppSettings>) => void;
}

const STORAGE_KEY_PREFIX = 'insul_pro_layout_v4_';

const ORDINATE_MODULE_TYPES = new Set(['tee', 'bullhead-tee', 'gored-elbow', 'reducer', 'offset', 'square-to-round']);
const ORDINATE_PRESETS: { count: number; badge?: string }[] = [
  { count: 12, badge: 'Field' },
  { count: 16 },
  { count: 24, badge: 'Shop' },
  { count: 36 },
  { count: 48, badge: 'CNC' },
  { count: 64, badge: 'High' },
];

const FACTORY_DEFAULTS: Record<string, any> = {
  'tee': { lap: 2, angle: 90, startNumber: 1, ordinateCount: 12, branchDiameter: 0, mainDiameter: 0 },
  'bullhead-tee': { lap: 2, angle: 90, startNumber: 1, ordinateCount: 12, mainNominal: '6', branchNominal: '8', insulationThickness: 1.5 },
  'gored-elbow': { radiusType: 'LR', numPieces: 4, angle: 90, lap: 2, startNumber: 7, ordinateCount: 12, lapOrdinate: 4 },
  'cone': { beadCrimpAllowance: 0.5, lap: 2, height: 3, insulationThickness: 1.5 },
  'endcap-1pc': { mainDiameter: 6.625, insulationThickness: 1.5, beadCrimpAllowance: 0.75 },
  'endcap-2pc': { mainDiameter: 6.625, insulationThickness: 1.5, beadCrimpAllowance: 0.75, lap: 1.0 },
  'valve-box': { nominal: '6', mainDiameter: 6.625, pressureClass: 150, componentType: 'gate', insulationThickness: 1.5, boltPullClearance: 2.5, lap: 1.5 },
  'reducer': { height: 12, offset: 0, ordinateCount: 12, mainDiameter: 8.625, branchDiameter: 4.5, insulationThickness: 1.5 },
  'offset': { offset: 6, height: 12, ordinateCount: 12, insulationThickness: 1.5 },
  'square-to-round': { sideLength: 10, sideWidth: 10, height: 12, offset: 0, branchDiameter: 6, ordinateCount: 12 },
  'offset-tee': { mainDiameter: 10.75, branchDiameter: 6.625, offset: 2, angle: 90, lap: 1.5, ordinateCount: 12, insulationThickness: 1.5 },
  'true-wye': { mainDiameter: 8.625, angle: 90, lap: 1.5, ordinateCount: 12, insulationThickness: 1.5 },
  'pipe-on-cone': { mainDiameter: 16, branchDiameter: 6.625, height: 12, lap: 1.5, ordinateCount: 12, insulationThickness: 1.5 },
  'oblique-cone': { mainDiameter: 14, branchDiameter: 8, height: 12, offset: 3, lap: 1.5, ordinateCount: 12, insulationThickness: 1.5 },
  'oval-to-round': { sideLength: 16, sideWidth: 10, branchDiameter: 8, height: 12, lap: 1.5, ordinateCount: 12, insulationThickness: 1.5 },
  'conical-cap': { mainDiameter: 10.75, height: 6, lap: 1.5, beadCrimpAllowance: 0.5, insulationThickness: 1.5 },
  'pipe-sphere': { mainDiameter: 24, branchDiameter: 6.625, lap: 1.5, ordinateCount: 12, insulationThickness: 1.5 },
  'roof-flashing': { mainDiameter: 8.625, height: 8, angle: 30, lap: 1.5, ordinateCount: 12, insulationThickness: 1.5 },
  'expansion-joint': { mainDiameter: 10.75, height: 10, lap: 1.5, beadCrimpAllowance: 0.625, insulationThickness: 2.0 },
  'duct-elbow': { sideLength: 16, sideWidth: 12, height: 8, angle: 90, lap: 1.5, insulationThickness: 1.5 },
};

const LABEL_OFFSETS_KEY = 'insul_pro_label_offsets_v1';

const LayoutCalc: React.FC<LayoutCalcProps> = ({ projects = [], activeProject = null, onSave, initialParams, pipeSpecs, onPipeSpecsChange, settings, onUpdateSettings }) => {
  const [activeSubTab, setActiveSubTab] = useState<SubTab>(SubTab.INPUT);
  const [draftView, setDraftView] = useState<DraftView>(DraftView.ELEVATION);
  const [hudStowed, setHudStowed] = useState(false);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [itemName, setItemName] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState(activeProject?.id || projects[0]?.id || '');
  const [activeModule, setActiveModule] = useState<LayoutModule | null>(null);
  const [moduleLoadError, setModuleLoadError] = useState<string | null>(null);
  const [moduleReloadNonce, setModuleReloadNonce] = useState(0);
  const [layoutCategory, setLayoutCategory] = useState<'All' | LayoutCategory>('All');
  const [recentLayouts, setRecentLayouts] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('insul_pro_recent_layouts_v1');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.slice(0, 4) : ['gored-elbow', 'tee', 'reducer'];
    } catch {
      return ['gored-elbow', 'tee', 'reducer'];
    }
  });

  const selectLayoutType = (nextType: string) => {
    const baseDef = FACTORY_DEFAULTS[nextType] || {};
    setParams({ ...baseDef, lap: settings.defaultLap ?? baseDef.lap ?? 1.5, type: nextType as any });
    setMarkedOrdinates(new Set());
    setAuditReport(null);
    setAuditError(null);
    setRecentLayouts((prev) => {
      const next = [nextType, ...prev.filter((t) => t !== nextType)].slice(0, 4);
      try { localStorage.setItem('insul_pro_recent_layouts_v1', JSON.stringify(next)); } catch {}
      return next;
    });
  };

  // Viewport State
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [orbit, setOrbit] = useState<OrbitAngles>(DEFAULT_ORBIT);
  const [autoSpin, setAutoSpin] = useState(false);
  const [hasRotated, setHasRotated] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0, yaw: DEFAULT_ORBIT.yaw, pitch: DEFAULT_ORBIT.pitch });
  const svgRef = useRef<SVGSVGElement | null>(null);
  const pinchRef = useRef<{ dist: number | null; zoom: number }>({ dist: null, zoom: 1 });
  const [labelOffsets, setLabelOffsets] = useState<Record<string, Record<string, { dx: number; dy: number }>>>(() => {
    try {
      const raw = localStorage.getItem(LABEL_OFFSETS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  useWakeLock(settings.wakeLock !== false);

  const [isImmersive, setIsImmersive] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [markedOrdinates, setMarkedOrdinates] = useState<Set<number>>(new Set());
  const [isBenchModeOpen, setIsBenchModeOpen] = useState(false);
  const [copiedCutList, setCopiedCutList] = useState(false);
  const [stepStage, setStepStage] = useState<0 | 1 | 2 | 3>(0);
  const [nestStock, setNestStock] = useState<SingleNestStockId>('36x120');
  const [layers, setLayers] = useState<DraftingLayerVisibility>(DEFAULT_DRAFTING_LAYERS);
  const [shaded3D, setShaded3D] = useState(true);
  const [hiddenLines3D, setHiddenLines3D] = useState(true);
  const [rollFoldMode, setRollFoldMode] = useState(false);
  const [cutaway3D, setCutaway3D] = useState(false);
  const [foldProgress, setFoldProgress] = useState(0.65);
  const [selectedOrdinateIndex, setSelectedOrdinateIndex] = useState<number | null>(null);
  const [caliperActive, setCaliperActive] = useState(false);
  const [caliperPoints, setCaliperPoints] = useState<CaliperPoint[]>([]);

  const toggleLayer = (key: keyof DraftingLayerVisibility) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const STEP_META: Record<0 | 1 | 2 | 3, { label: string; tip: string }> = {
    0: { label: 'All', tip: '' },
    1: { label: '1.Profile', tip: 'Step 1: Verify pipe/fitting profile, centerlines & station spacing' },
    2: { label: '2.Proj', tip: 'Step 2: Project ordinate stations & intersection heights' },
    3: { label: '3.Cut', tip: 'Step 3: Scribe bold cut curve & seam lap allowance' },
  };

  // AI Auditor State
  const [isAuditing, setIsAuditing] = useState(false);
  const [auditReport, setAuditReport] = useState<any>(null);
  const [auditError, setAuditError] = useState<string | null>(null);

  const [params, setParams] = useState<LayoutParams>(() => {
    if (initialParams) return initialParams;
    try {
      const lastType = localStorage.getItem('insul_pro_last_type') || 'tee';
      const savedWorking = localStorage.getItem(STORAGE_KEY_PREFIX + lastType);
      if (savedWorking) return JSON.parse(savedWorking);
      return { ...(FACTORY_DEFAULTS[lastType] || FACTORY_DEFAULTS['tee']), type: lastType as any };
    } catch {
      return { ...FACTORY_DEFAULTS['tee'], type: 'tee' };
    }
  });

  const viewOffsetKey = `${params.type}:${draftView}`;
  const currentViewOffsets = labelOffsets[viewOffsetKey] || {};
  const hasMovedLabels = Object.keys(currentViewOffsets).length > 0;
  const draftingVisuals = useMemo(() => resolveDraftingVisuals(settings.draftingVisuals), [settings.draftingVisuals]);

  const handleLabelOffsetChange = (id: string, dx: number, dy: number) => {
    setLabelOffsets(prev => {
      const next = {
        ...prev,
        [viewOffsetKey]: {
          ...(prev[viewOffsetKey] || {}),
          [id]: { dx, dy }
        }
      };
      try {
        localStorage.setItem(LABEL_OFFSETS_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const resetCurrentViewLabels = () => {
    setLabelOffsets(prev => {
      const next = { ...prev };
      delete next[viewOffsetKey];
      try {
        localStorage.setItem(LABEL_OFFSETS_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    if (initialParams) {
      setParams(initialParams);
      setMarkedOrdinates(new Set());
      setAuditReport(null);
      setAuditError(null);
    }
  }, [initialParams]);

  useEffect(() => {
    if (activeProject?.id) {
      setSelectedProjectId(activeProject.id);
    } else if (!selectedProjectId && projects[0]?.id) {
      setSelectedProjectId(projects[0].id);
    }
  }, [activeProject?.id, projects, selectedProjectId]);

  useEffect(() => {
    try {
      localStorage.setItem('insul_pro_last_type', params.type);
      localStorage.setItem(STORAGE_KEY_PREFIX + params.type, JSON.stringify(params));
    } catch {
      // Ignore storage quota errors
    }
  }, [params]);

  useEffect(() => {
    let isMounted = true;
    setModuleLoadError(null);
    const fetchModule = async () => {
      try {
        const mod = await loadLayoutModule(params.type);
        if (isMounted) {
          setActiveModule(mod);
          setModuleLoadError(null);
        }
      } catch (error: any) {
        console.error(error);
        if (isMounted) {
          setModuleLoadError(
            error?.message || 'Could not load this layout module offline. Reconnect briefly and retry.'
          );
        }
      }
    };
    fetchModule();
    return () => { isMounted = false; };
  }, [params.type, moduleReloadNonce]);

  const fullParams = useMemo(() => {
    const thickness = pipeSpecs.thickness;
    return {
      ...params,
      nominal: params.nominal || pipeSpecs.nominal,
      material: params.material || pipeSpecs.material,
      thickness: params.thickness ?? thickness,
      lap: params.lap ?? settings.defaultLap ?? 1.5,
      mainDiameter: params.mainDiameter ?? pipeSpecs.od,
      branchDiameter: params.branchDiameter ?? pipeSpecs.od
    };
  }, [params, pipeSpecs, settings.defaultLap]);

  const { results, ordinates } = useMemo(() => {
    if (!activeModule) return { results: [], ordinates: [], validation: { isFeasible: true, metrics: [] } };
    return activeModule.calculate(fullParams);
  }, [activeModule, fullParams]);

  const singleNest = useMemo(
    () =>
      activeSubTab === SubTab.GUIDE
        ? computeSingleLayoutNesting(fullParams, results, ordinates, nestStock)
        : {
            sheetWidth: nestStock === '36x120' ? 36 : 48,
            sheetHeight: nestStock === '36x120' ? 120 : 96,
            sheetFraction: 0,
            nestedLinearIn: 0,
            metalAreaSqFt: 0,
            interlocked: false,
            savedPercent: 0,
            note: '',
            pieces: [],
          },
    [activeSubTab, fullParams, results, ordinates, nestStock]
  );

  const layoutPresets = useMemo(
    () => (settings.layoutPresets && settings.layoutPresets.length > 0 ? settings.layoutPresets : DEFAULT_LAYOUT_PRESETS),
    [settings.layoutPresets]
  );

  const handleSaveLayoutPreset = () => {
    if (!onUpdateSettings) return;
    const autoLabel = `${buildAutoLayoutName(fullParams, activeModule?.label)} · ${fullParams.insulationThickness ?? fullParams.thickness ?? 1.5}"`;
    const next = [
      { id: `lp_${Date.now()}`, name: autoLabel, params: { ...fullParams } },
      ...layoutPresets,
    ].slice(0, 12);
    onUpdateSettings({ layoutPresets: next });
  };

  const handleDeleteLayoutPreset = (id: string) => {
    if (!onUpdateSettings) return;
    onUpdateSettings({ layoutPresets: layoutPresets.filter(p => p.id !== id) });
  };

  const runAudit = async () => {
    setIsAuditing(true);
    setAuditReport(null);
    setAuditError(null);
    try {
      const report = await reviewLayoutGeometry(
        params.type,
        JSON.stringify(fullParams),
        JSON.stringify(results)
      );
      setAuditReport(report);
    } catch (e: any) {
      setAuditError(e?.message || 'Unable to complete AI layout audit.');
    } finally {
      setIsAuditing(false);
    }
  };

  const patternStretchoutIn = useMemo(() => {
    const match = results.find((r) => /stretchout|circumference|blank width/i.test(r.label));
    const parsed = match ? parseFloat(String(match.value)) : NaN;
    if (Number.isFinite(parsed) && parsed > 1) return parsed;
    const od = Number(fullParams.mainDiameter || 6.625) + 2 * Number(fullParams.insulationThickness || 0);
    return Math.max(6, Math.PI * od);
  }, [results, fullParams.mainDiameter, fullParams.insulationThickness]);

  const scaleInfo = useMemo(
    () => computePatternScaleInfo(patternStretchoutIn, settings.unitSystem, zoom),
    [patternStretchoutIn, settings.unitSystem, zoom]
  );

  const handleCaliperTap = (clientX: number, clientY: number) => {
    if (!caliperActive || draftView === DraftView.GHOST) return;
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    // Map client coordinates into viewBox (-150..150) accounting for aspect ratio preserveAspectRatio="xMidYMid meet"
    const scalePx = Math.min(rect.width / 300, rect.height / 300);
    const offsetX = rect.left + (rect.width - 300 * scalePx) / 2;
    const offsetY = rect.top + (rect.height - 300 * scalePx) / 2;
    const vbX = (clientX - offsetX) / scalePx - 150;
    const vbY = (clientY - offsetY) / scalePx - 150;
    // Invert the inner <g transform="translate(pan.x/zoom, pan.y/zoom) scale(zoom)">
    const localX = (vbX - pan.x / zoom) / zoom;
    const localY = (vbY - pan.y / zoom) / zoom;
    setCaliperPoints((prev) => (prev.length >= 2 ? [{ x: localX, y: localY }] : [...prev, { x: localX, y: localY }]));
  };

  const handleCopyCutList = async () => {
    const text = buildCutListSummaryText(fullParams, results, ordinates, settings, activeModule?.label);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedCutList(true);
      if (settings.hapticFeedback && navigator.vibrate) navigator.vibrate(15);
      setTimeout(() => setCopiedCutList(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  useEffect(() => {
    setStepStage(0);
  }, [draftView, params.type]);

  const toggleMark = (idx: number) => {
    if (settings.hapticFeedback && navigator.vibrate) {
      navigator.vibrate(12);
    }
    const next = new Set(markedOrdinates);
    if (next.has(idx)) next.delete(idx);
    else next.add(idx);
    setMarkedOrdinates(next);
  };

  useEffect(() => {
    if (draftView !== DraftView.GHOST || !autoSpin || isDragging) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const elapsed = now - last;
      // Cap 3D auto-spin React updates to ~30fps and pause when tab is backgrounded
      if (!document.hidden && elapsed >= 32) {
        const dt = Math.min(0.1, elapsed / 1000);
        last = now;
        setOrbit(prev => ({ ...prev, yaw: (prev.yaw + dt * 26) % 360 }));
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [draftView, autoSpin, isDragging]);

  const startDrag = (clientX: number, clientY: number) => {
    setIsDragging(true);
    dragStartRef.current = {
      x: clientX,
      y: clientY,
      panX: pan.x,
      panY: pan.y,
      yaw: orbit.yaw,
      pitch: orbit.pitch
    };
  };

  const moveDrag = (clientX: number, clientY: number) => {
    if (!isDragging) return;
    const dx = clientX - dragStartRef.current.x;
    const dy = clientY - dragStartRef.current.y;
    if (draftView === DraftView.GHOST) {
      setHasRotated(true);
      setOrbit({
        yaw: ((dragStartRef.current.yaw + dx * 0.65) % 360 + 360) % 360,
        pitch: Math.max(-85, Math.min(85, dragStartRef.current.pitch + dy * 0.55))
      });
      return;
    }
    setPan({
      x: dragStartRef.current.panX + dx,
      y: dragStartRef.current.panY + dy
    });
  };

  const endDrag = () => setIsDragging(false);

  return (
    <div className="flex flex-col h-full bg-slate-950 relative overflow-hidden">
      <SubTabNav
        activeSubTab={activeSubTab}
        setActiveSubTab={setActiveSubTab}
        labels={{
          [SubTab.INPUT]: 'Geometry',
          [SubTab.RESULTS]: 'Marking Guide',
          [SubTab.DRAWING]: 'Drafting Board',
          [SubTab.PROCEDURE]: 'Procedures',
          [SubTab.ANALYSIS]: 'AI Audit'
        }}
      />

      {moduleLoadError && (
        <div className="mx-4 mt-3 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3">
          <p className="text-[11px] font-bold text-amber-200 leading-snug">{moduleLoadError}</p>
          <button
            type="button"
            onClick={() => setModuleReloadNonce((n) => n + 1)}
            className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-[11px] font-black uppercase tracking-wider shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      <div className="flex-1 relative overflow-hidden">
        {activeSubTab === SubTab.INPUT && (
          <div className="h-full overflow-y-auto p-4 space-y-6 pb-6 no-scrollbar animate-in fade-in">
            <div className="bg-slate-900 p-6 rounded-2xl border border-white/5 shadow-xl space-y-4">
              <div className="flex items-center gap-2 px-1">
                <Compass className="w-4 h-4 text-indigo-500" />
                <label className="text-[11px] font-black text-indigo-400 uppercase tracking-widest">Layout Template</label>
              </div>
              {/* Recent Layouts Quick Strip */}
              {recentLayouts.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  <span className="text-[11px] font-bold text-slate-400 shrink-0">Recent:</span>
                  {recentLayouts.map((rt) => {
                    const item = LAYOUT_LIST.find((l) => l.type === rt);
                    if (!item) return null;
                    const active = params.type === rt;
                    return (
                      <button
                        key={rt}
                        type="button"
                        onClick={() => selectLayoutType(rt)}
                        className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all active:scale-95 ${
                          active
                            ? 'bg-orange-600 text-white'
                            : 'bg-slate-800 text-slate-300 border border-white/10 hover:border-orange-400/50'
                        }`}
                      >
                        {getLayoutFieldSchema(rt as any).shortLabel}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* 4-Category Quick Filter */}
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {(['All', ...LAYOUT_CATEGORIES] as const).map((cat) => {
                  const active = layoutCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setLayoutCategory(cat)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all active:scale-95 ${
                        active
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-800/70 text-slate-400 border border-white/10 hover:text-slate-200'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              <div className="relative">
                <select
                  value={params.type}
                  onChange={(e) => selectLayoutType(e.target.value)}
                  className="w-full min-h-[48px] bg-slate-800 border-2 border-white/10 rounded-xl p-3.5 pr-10 text-sm font-black text-white appearance-none outline-none focus:border-orange-500 transition-all"
                >
                  {LAYOUT_LIST.filter(
                    (item) => layoutCategory === 'All' || getLayoutFieldSchema(item.type as any).category === layoutCategory || item.type === params.type
                  ).map(item => (
                    <option key={item.type} value={item.type}>{item.label}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between px-1">
                  <button
                    type="button"
                    onClick={() => setPresetsOpen(v => !v)}
                    className="inline-flex items-center gap-1.5 py-1 text-[11px] font-black text-slate-400 hover:text-white uppercase tracking-widest transition-colors"
                  >
                    <Bookmark className="w-3 h-3 text-orange-400" />
                    <span>Quick Presets ({layoutPresets.length})</span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${presetsOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {onUpdateSettings && presetsOpen && (
                    <button
                      type="button"
                      onClick={handleSaveLayoutPreset}
                      className="px-2.5 py-1 rounded-xl bg-orange-600/20 border border-orange-500/30 text-[11px] font-black text-orange-300 uppercase tracking-wider active:scale-95 transition-all"
                    >
                      + Save Current
                    </button>
                  )}
                </div>
                {presetsOpen && (
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                  {layoutPresets.map(preset => (
                    <div key={preset.id} className="inline-flex items-center shrink-0 rounded-xl bg-slate-800 border border-white/10 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => {
                          setParams({ ...preset.params });
                          setMarkedOrdinates(new Set());
                          setAuditReport(null);
                          setAuditError(null);
                        }}
                        className="px-3 py-1.5 text-[11px] font-black text-slate-200 hover:text-white active:bg-indigo-600/30 transition-all whitespace-nowrap"
                      >
                        {preset.name}
                      </button>
                      {onUpdateSettings && !preset.id.startsWith('lp_tee_') && !preset.id.startsWith('lp_elbow_') && !preset.id.startsWith('lp_red_') && !preset.id.startsWith('lp_valve_') && (
                        <button
                          type="button"
                          onClick={() => handleDeleteLayoutPreset(preset.id)}
                          className="pr-2 pl-1 py-1.5 text-slate-500 hover:text-rose-400"
                          aria-label={`Remove preset ${preset.name}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                )}
              </div>
            </div>

            <LayoutInputForm params={params} setParams={setParams} pipeSpecs={pipeSpecs} onPipeSpecsChange={onPipeSpecsChange} settings={settings} />

            {ORDINATE_MODULE_TYPES.has(params.type) && (() => {
              const currentOrd = params.ordinateCount || 12;
              const setOrd = (next: number) => {
                const clamped = Math.max(8, Math.min(128, Math.round(next / 4) * 4));
                setParams({ ...params, ordinateCount: clamped });
                setMarkedOrdinates(new Set());
              };
              return (
                <div className="bg-slate-900/80 backdrop-blur-md rounded-2xl p-4 border border-white/5 shadow-xl space-y-3">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <div className="flex items-center gap-2">
                      <Hash className="w-3.5 h-3.5 text-cyan-400" />
                      <span className="text-[11px] font-black text-white uppercase tracking-widest">Ordinates / Segments</span>
                    </div>
                    <div className="flex items-center gap-1.5 bg-slate-800/90 border border-white/10 rounded-xl px-1.5 py-1">
                      <button
                        type="button"
                        onClick={() => setOrd(currentOrd - 4)}
                        disabled={currentOrd <= 8}
                        className="w-6 h-6 rounded-lg bg-slate-700/80 text-white text-xs font-black disabled:opacity-30 active:scale-95 transition-all"
                        aria-label="Decrease segments"
                      >
                        −
                      </button>
                      <span className="min-w-[42px] text-center text-[11px] font-black text-cyan-300 tabular-nums">{currentOrd} pt</span>
                      <button
                        type="button"
                        onClick={() => setOrd(currentOrd + 4)}
                        disabled={currentOrd >= 128}
                        className="w-6 h-6 rounded-lg bg-slate-700/80 text-white text-xs font-black disabled:opacity-30 active:scale-95 transition-all"
                        aria-label="Increase segments"
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {ORDINATE_PRESETS.map(preset => {
                      const active = currentOrd === preset.count;
                      return (
                        <button
                          key={preset.count}
                          type="button"
                          onClick={() => setOrd(preset.count)}
                          className={`py-2 px-1 rounded-xl border text-center transition-all active:scale-95 ${
                            active
                              ? 'bg-cyan-500/20 border-cyan-400 text-white shadow-sm'
                              : 'bg-slate-800/70 border-white/5 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <span className="block text-[11px] font-black tabular-nums leading-none">{preset.count}</span>
                          <span className={`block text-[11px] font-black uppercase tracking-wider mt-0.5 ${active ? 'text-cyan-300' : 'text-slate-500'}`}>
                            {preset.badge || 'pts'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* Sticky Live Readout & Quick Action Bar */}
            <div className="sticky bottom-0 z-20 -mx-4 px-4 py-2.5 bg-slate-950/95 backdrop-blur-md border-t border-white/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0 overflow-hidden">
                {results.slice(0, 2).map((res, idx) => {
                  const shortLabel = res.label
                    .replace(/Total Stretchout/i, 'Stretch')
                    .replace(/Division Step/i, 'Step')
                    .replace(/Outer Circumference/i, 'Outer Circ');
                  const numVal = typeof res.value === 'number' ? res.value : parseFloat(String(res.value));
                  const isInches = res.unit === 'in' || res.unit === '"';
                  const formatted = isInches && Number.isFinite(numVal)
                    ? formatLength(numVal, settings.unitSystem, settings.precision, settings.imperialDisplay)
                    : { value: String(res.value), unit: res.unit };
                  return (
                    <div key={idx} className="min-w-0">
                      <span className="block text-xs font-bold text-slate-400 truncate leading-none">{shortLabel}</span>
                      <span className={`text-sm font-black tabular-nums whitespace-nowrap ${idx === 0 ? 'text-orange-400' : 'text-emerald-400'}`}>
                        {formatted.value} <small className="text-xs font-bold opacity-80">{formatted.unit}</small>
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveSubTab(SubTab.RESULTS)}
                  className="min-h-[48px] px-3 rounded-xl bg-slate-800 border border-white/15 text-white text-xs font-black active:scale-95 transition-all"
                >
                  Guide
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSubTab(SubTab.DRAWING)}
                  className="min-h-[48px] px-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-black flex items-center gap-1.5 active:scale-95 transition-all"
                >
                  <PenTool className="w-4 h-4" /> Board
                </button>
                {onSave && (
                  <button
                    type="button"
                    onClick={() => setShowSaveDialog(true)}
                    className="min-h-[48px] px-3 rounded-xl bg-slate-800 border border-white/15 text-white text-xs font-bold active:scale-95 transition-all"
                  >
                    Save
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {activeSubTab === SubTab.RESULTS && (
          <div className="h-full overflow-y-auto p-4 space-y-4 pb-6 animate-in fade-in no-scrollbar bg-slate-950">
            <div className="bg-indigo-600 rounded-2xl p-8 text-white shadow-2xl relative overflow-hidden">
              <div className="absolute bottom-0 right-0 p-4 opacity-20"><Ruler className="w-20 h-20" /></div>
              <div className="relative z-10 space-y-6">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-[11px] font-black uppercase tracking-widest opacity-80">Fabrication Blueprint</h3>
                    <p className="text-2xl font-black uppercase tracking-tight">{params.type.replace(/-/g, ' ')}</p>
                  </div>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    <button
                      onClick={handleCopyCutList}
                      className={`px-3 py-2 rounded-xl text-[11px] font-black uppercase tracking-widest flex items-center gap-1.5 active:scale-95 transition-all ${copiedCutList ? 'bg-emerald-500 text-white' : 'bg-white/15 hover:bg-white/25'}`}
                      title="Copy Cut List for SMS / Shop Sharing"
                    >
                      {copiedCutList ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedCutList ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      onClick={() => printPattern1to1(fullParams, results, ordinates, settings)}
                      className="px-3 py-2 bg-white/15 hover:bg-white/25 rounded-xl text-[11px] font-black uppercase tracking-widest flex items-center gap-1.5 active:scale-95 transition-all"
                      title="Print 1:1 Tiled Cut Sheet"
                    >
                      <Printer className="w-3.5 h-3.5" /> 1:1 Print
                    </button>
                    <button
                      onClick={() => downloadDxfPattern(fullParams, results, ordinates, settings.unitSystem === 'imperial' ? 'imperial' : 'metric')}
                      className="px-3 py-2 bg-white/15 hover:bg-white/25 rounded-xl text-[11px] font-black uppercase tracking-widest flex items-center gap-1.5 active:scale-95 transition-all"
                      title="Download AutoCAD R12 DXF"
                    >
                      <Download className="w-3.5 h-3.5" /> DXF
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  {results.map((res, i) => {
                    const formatted = formatResultValue(res.value, res.unit, settings.unitSystem, settings.precision, settings.imperialDisplay);
                    return (
                      <div key={i} className="bg-white/10 p-4 rounded-2xl backdrop-blur-md border border-white/10">
                        <span className="block text-[11px] font-black uppercase tracking-widest opacity-60 mb-1">{res.label}</span>
                        <span className="text-lg font-black tabular-nums">{formatted.value}<small className="text-[11px] ml-1 opacity-60 font-bold">{formatted.unit}</small></span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Single-Fitting Sheet-Metal Yield & Interlocking Nesting Card */}
            <div className="bg-slate-900 rounded-2xl border border-white/10 p-6 space-y-4 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Scissors className="w-4 h-4 text-orange-400" />
                  <div>
                    <span className="block text-[11px] font-black text-white uppercase tracking-widest">Shop Sheet-Metal Yield</span>
                    <span className="text-[11px] font-bold text-slate-400">{singleNest.note}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1 bg-slate-800 p-1 rounded-xl border border-white/10">
                  {(['36x120', '48x96'] as const).map(sid => (
                    <button
                      key={sid}
                      type="button"
                      onClick={() => setNestStock(sid)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all ${nestStock === sid ? 'bg-orange-600 text-white' : 'text-slate-400 hover:text-white'}`}
                    >
                      {sid === '36x120' ? '36"×120"' : '48"×96"'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="bg-slate-800/80 rounded-2xl p-3 border border-white/5">
                  <span className="block text-[11px] font-black text-slate-400 uppercase tracking-widest">Stock Req.</span>
                  <span className="text-base font-black text-white tabular-nums">
                    {singleNest.sheetFraction.toFixed(2)} <small className="text-[11px] text-slate-400">{nestStock === '36x120' ? 'strip' : 'sht'}</small>
                  </span>
                </div>
                <div className="bg-slate-800/80 rounded-2xl p-3 border border-white/5">
                  <span className="block text-[11px] font-black text-slate-400 uppercase tracking-widest">Nested Run</span>
                  <span className="text-base font-black text-cyan-300 tabular-nums">
                    {formatLength(singleNest.nestedLinearIn, settings.unitSystem, 1, settings.imperialDisplay).value}{' '}
                    <small className="text-[11px] text-slate-400">{formatLength(singleNest.nestedLinearIn, settings.unitSystem, 1, settings.imperialDisplay).unit}</small>
                  </span>
                </div>
                <div className="bg-slate-800/80 rounded-2xl p-3 border border-white/5">
                  <span className="block text-[11px] font-black text-slate-400 uppercase tracking-widest">
                    {singleNest.interlocked && singleNest.savedPercent > 0 ? 'Interlock Save' : 'Metal Area'}
                  </span>
                  <span className={`text-base font-black tabular-nums ${singleNest.interlocked && singleNest.savedPercent > 0 ? 'text-emerald-400' : 'text-orange-300'}`}>
                    {singleNest.interlocked && singleNest.savedPercent > 0
                      ? `${singleNest.savedPercent}%`
                      : `${singleNest.metalAreaSqFt.toFixed(1)} ft²`}
                  </span>
                </div>
              </div>

              {singleNest.pieces.length > 0 && (
                <div className="bg-slate-950/80 rounded-2xl p-3 border border-white/5">
                  <svg viewBox={`0 0 ${singleNest.sheetHeight} ${singleNest.sheetWidth}`} className="w-full h-16" preserveAspectRatio="xMidYMid meet">
                    <rect x="0" y="0" width={singleNest.sheetHeight} height={singleNest.sheetWidth} fill="rgba(15,23,42,0.9)" stroke="#475569" strokeWidth="0.8" strokeDasharray="3 2" />
                    {singleNest.pieces.map((pc, idx) => {
                      const rx = Math.min(singleNest.sheetHeight - 1, pc.y);
                      const rw = Math.max(2, Math.min(singleNest.sheetHeight - rx, pc.height));
                      const rh = Math.max(4, Math.min(singleNest.sheetWidth, pc.width));
                      return (
                        <g key={`sn-${idx}`}>
                          <rect
                            x={rx}
                            y={0}
                            width={rw}
                            height={rh}
                            fill={pc.flipped ? 'rgba(249,115,22,0.28)' : 'rgba(56,189,248,0.25)'}
                            stroke={pc.flipped ? '#f97316' : '#38bdf8'}
                            strokeWidth="0.7"
                          />
                          {rw >= 8 && (
                            <text x={rx + rw / 2} y={rh / 2 + 2} textAnchor="middle" fontSize="5.5" fontWeight="900" fill="#f8fafc">
                              {pc.label}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </svg>
                </div>
              )}
            </div>

            <div className="bg-slate-900 rounded-2xl border border-white/5 overflow-hidden shadow-2xl">
              <div className="bg-white/5 px-6 py-4 border-b border-white/5 flex flex-wrap justify-between items-center gap-2">
                <div className="flex items-center gap-2">
                  <Hash className="w-4 h-4 text-indigo-400" />
                  <span className="text-[11px] font-black text-indigo-400 uppercase tracking-widest">Marking Checklist</span>
                </div>
                <div className="flex items-center gap-2">
                  {ORDINATE_MODULE_TYPES.has(params.type) && (
                    <select
                      aria-label="Ordinates count"
                      value={params.ordinateCount || 12}
                      onChange={e => {
                        setParams({ ...params, ordinateCount: parseInt(e.target.value, 10) });
                        setMarkedOrdinates(new Set());
                      }}
                      className="bg-slate-800 border border-white/10 rounded-lg px-2 py-1 text-[11px] font-black text-cyan-300 uppercase outline-none"
                    >
                      {[8, 12, 16, 24, 32, 36, 48, 64, 96, 128].map(n => (
                        <option key={n} value={n}>{n} pt{n === 12 ? ' (Field)' : n === 48 ? ' (CNC)' : ''}</option>
                      ))}
                    </select>
                  )}
                  {ordinates.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setIsBenchModeOpen(true)}
                      className="px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-[11px] font-black uppercase tracking-wider active:scale-95 transition-all shadow-md"
                    >
                      {t(settings.language, 'layout.benchMode')}
                    </button>
                  )}
                  <span className="text-[11px] font-black text-slate-500 uppercase tabular-nums">{markedOrdinates.size} / {ordinates.length} Marked</span>
                </div>
              </div>
              <div className="divide-y divide-white/5">
                {ordinates.length === 0 ? (
                  <p className="p-8 text-center text-[11px] font-bold text-slate-500 uppercase tracking-widest">
                    Radial layout — use Pattern Radius & Arc Angle above.
                  </p>
                ) : ordinates.map((o, i) => {
                  const ordFmt = formatLength(o.value, settings.unitSystem, settings.precision, settings.imperialDisplay);
                  const chordFmt = o.chordValue ? formatLength(o.chordValue, settings.unitSystem, settings.precision, settings.imperialDisplay) : null;
                  return (
                    <button
                      key={i}
                      onClick={() => { toggleMark(i); setSelectedOrdinateIndex(i); }}
                      className={`w-full px-8 py-5 flex justify-between items-center transition-all ${markedOrdinates.has(i) ? 'bg-emerald-500/10' : 'hover:bg-white/5 active:bg-indigo-500/10'}`}
                    >
                      <div className="flex items-center gap-4">
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center border transition-all ${markedOrdinates.has(i) ? 'bg-emerald-500 border-emerald-400 text-white shadow-lg' : 'border-white/10 text-slate-500'}`}>
                          {markedOrdinates.has(i) ? <CheckCircle className="w-4 h-4" /> : <span className="text-[11px] font-black">{o.label}</span>}
                        </div>
                        <div className="text-left">
                          <span className={`block text-[11px] font-black uppercase tracking-widest ${markedOrdinates.has(i) ? 'text-slate-600 line-through' : 'text-slate-200'}`}>Point {o.label}</span>
                          {chordFmt && !markedOrdinates.has(i) && (
                            <span className="text-[11px] font-bold text-indigo-400 uppercase tracking-widest">Divider Step: {chordFmt.value} {chordFmt.unit}</span>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <span className={`text-xl font-black tabular-nums ${markedOrdinates.has(i) ? 'text-slate-700' : 'text-white'}`}>
                          {ordFmt.value}<small className="text-[11px] ml-1 opacity-60">{ordFmt.unit}</small>
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* AI AUDIT TAB */}
        {activeSubTab === SubTab.ANALYSIS && (
          <div className="h-full overflow-y-auto p-6 space-y-6 pb-6 animate-in fade-in no-scrollbar bg-slate-950">
            {auditError && (
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-3xl p-5 flex items-start gap-3 text-amber-300">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-xs font-black uppercase tracking-widest">AI Proxy Error</p>
                  <p className="text-xs font-semibold leading-relaxed">{auditError}</p>
                </div>
              </div>
            )}

            {!auditReport ? (
              <div className="bg-slate-900 border border-white/5 rounded-[48px] p-10 text-center space-y-6 shadow-2xl">
                <div className="w-24 h-24 bg-indigo-600/10 rounded-2xl mx-auto flex items-center justify-center text-indigo-500">
                  <Sparkles className={`w-12 h-12 ${isAuditing ? 'animate-pulse' : ''}`} />
                </div>
                <div className="space-y-2">
                  <h3 className="text-xl font-black text-white uppercase tracking-tight">AI Layout Auditor</h3>
                  <p className="text-[11px] font-bold text-slate-500 uppercase tracking-widest leading-relaxed">Consult Gemini for a professional engineering review of your current geometry against SMACNA/MICA standards.</p>
                </div>
                <button
                  onClick={runAudit}
                  disabled={isAuditing}
                  className="w-full py-5 bg-indigo-600 text-white font-black rounded-3xl text-[11px] uppercase tracking-[0.2em] shadow-xl active:scale-95 disabled:opacity-50 transition-all"
                >
                  {isAuditing ? 'Executing Technical Audit...' : 'Run Engineering Review'}
                </button>
              </div>
            ) : (
              <div className="space-y-6 animate-in slide-in-from-bottom-8">
                <div className="bg-slate-900 border border-white/5 rounded-2xl p-8 space-y-6 shadow-2xl">
                  <div className="flex justify-between items-end">
                    <div>
                      <h4 className="text-[11px] font-black text-slate-500 uppercase tracking-widest mb-1">Design Confidence</h4>
                      <span className="text-4xl font-black text-white tabular-nums">{auditReport.confidenceScore ?? '--'}%</span>
                    </div>
                    <ShieldCheck className="w-10 h-10 text-emerald-500 opacity-40" />
                  </div>
                  <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-1000 ${(auditReport.confidenceScore || 0) > 80 ? 'bg-emerald-500' : 'bg-amber-500'}`}
                      style={{ width: `${Math.min(100, Math.max(0, auditReport.confidenceScore || 0))}%` }}
                    />
                  </div>
                </div>

                <div className="bg-white p-8 rounded-[48px] space-y-8 shadow-2xl">
                  <section className="space-y-3">
                    <div className="flex items-center gap-3">
                      <Activity className="w-4 h-4 text-indigo-600" />
                      <h4 className="text-[11px] font-black text-slate-900 uppercase tracking-widest">Geometric Audit</h4>
                    </div>
                    <p className="text-xs font-bold text-slate-600 uppercase leading-relaxed">{auditReport.geometricAudit}</p>
                  </section>

                  <section className="space-y-4">
                    <div className="flex items-center gap-3">
                      <AlertTriangle className="w-4 h-4 text-amber-500" />
                      <h4 className="text-[11px] font-black text-slate-900 uppercase tracking-widest">Fabrication Risks</h4>
                    </div>
                    <div className="space-y-2">
                      {(auditReport.fabricationRisks || []).map((risk: string, i: number) => (
                        <div key={i} className="flex gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                          <span className="text-amber-500 font-black">!</span>
                          <p className="text-[11px] font-bold text-slate-500 uppercase leading-snug">{risk}</p>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="space-y-4">
                    <div className="flex items-center gap-3">
                      <Zap className="w-4 h-4 text-indigo-600" />
                      <h4 className="text-[11px] font-black text-slate-900 uppercase tracking-widest">Foreman's Tips</h4>
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {(auditReport.foremanTips || []).map((tip: string, i: number) => (
                        <div key={i} className="bg-indigo-600/5 p-4 rounded-2xl border border-indigo-600/10 flex gap-3">
                          <Sparkles className="w-3 h-3 text-indigo-600 shrink-0" />
                          <p className="text-[11px] font-bold text-indigo-900 uppercase leading-snug">{tip}</p>
                        </div>
                      ))}
                    </div>
                  </section>

                  <div className="pt-6 border-t border-slate-100">
                    <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Compliance: {auditReport.standardCompliance}</p>
                  </div>
                </div>

                <button
                  onClick={() => setAuditReport(null)}
                  className="w-full py-4 text-[11px] font-black text-slate-500 uppercase tracking-widest text-center"
                >
                  Reset & Audit New Specs
                </button>
              </div>
            )}
          </div>
        )}

        {/* DRAFTING BOARD TAB */}
        {activeSubTab === SubTab.DRAWING && (
          <div className={`absolute inset-0 flex flex-col animate-in fade-in duration-700 ${settings.daylightMode ? 'bg-slate-100 drafting-daylight' : 'bg-slate-950'} ${stepStage > 0 ? `drafting-step-${stepStage}` : ''}`}>

            <div className={`fixed inset-y-0 right-0 w-72 bg-slate-900/95 backdrop-blur-2xl z-[150] shadow-[-20px_0_60px_rgba(0,0,0,0.5)] border-l border-white/10 transition-transform duration-500 ease-in-out flex flex-col ${isSettingsOpen ? 'translate-x-0' : 'translate-x-full'}`}>
              <div className="p-8 flex justify-between items-center border-b border-white/5">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-indigo-400" />
                  <h3 className="text-[11px] font-black text-white uppercase tracking-[0.2em]">Drafting Controls</h3>
                </div>
                <button onClick={() => setIsSettingsOpen(false)} className="p-2 hover:bg-white/5 rounded-xl transition-colors">
                  <X className="w-5 h-5 text-slate-500" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-8 space-y-10 no-scrollbar">
                <div className="space-y-4">
                  <h4 className="text-[11px] font-black text-slate-500 uppercase tracking-widest">Perspective</h4>
                  <div className="grid grid-cols-1 gap-2">
                    {[
                      { id: DraftView.ELEVATION, label: 'Elevation', icon: <Box className="w-4 h-4" /> },
                      { id: DraftView.PROFILE, label: 'Profile', icon: <Layout className="w-4 h-4" /> },
                      { id: DraftView.PATTERN, label: 'Flat Pattern', icon: <Layers className="w-4 h-4" /> },
                      { id: DraftView.GHOST, label: 'X-Ray View', icon: <Eye className="w-4 h-4" /> }
                    ].map(v => (
                      <button
                        key={v.id}
                        onClick={() => { setDraftView(v.id); setIsSettingsOpen(false); }}
                        className={`w-full p-4 rounded-2xl flex items-center gap-4 border transition-all ${draftView === v.id ? 'bg-indigo-600 border-indigo-400 text-white shadow-lg shadow-indigo-900/40' : 'bg-slate-800 border-white/5 text-slate-400 hover:border-indigo-600/50'}`}
                      >
                        {v.icon}
                        <span className="text-[11px] font-black uppercase tracking-widest">{v.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="text-[11px] font-black text-slate-500 uppercase tracking-widest">Viewport Tools</h4>
                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={() => { setPan({ x: 0, y: 0 }); setZoom(1); setOrbit(DEFAULT_ORBIT); setAutoSpin(false); }} className="p-4 bg-slate-800 border border-white/5 rounded-2xl flex flex-col items-center gap-2 hover:border-indigo-600/50 transition-all text-slate-400">
                      <RefreshCw className="w-4 h-4" />
                      <span className="text-[11px] font-black uppercase tracking-widest">Reset View</span>
                    </button>
                    <button onClick={() => { setIsImmersive(!isImmersive); setIsSettingsOpen(false); }} className={`p-4 border rounded-2xl flex flex-col items-center gap-2 transition-all ${isImmersive ? 'bg-indigo-600 border-indigo-400 text-white' : 'bg-slate-800 border-white/5 text-slate-400'}`}>
                      <Maximize2 className="w-4 h-4" />
                      <span className="text-[11px] font-black uppercase tracking-widest">Focus Mode</span>
                    </button>
                  </div>
                  {hasMovedLabels && (
                    <button
                      onClick={resetCurrentViewLabels}
                      className="w-full py-2.5 bg-slate-800 border border-amber-500/30 rounded-xl text-[11px] font-black uppercase tracking-widest text-amber-300 hover:bg-slate-700 transition-all"
                    >
                      Reset Moved Labels
                    </button>
                  )}
                </div>

                {onUpdateSettings && (
                  <div className="space-y-3">
                    <h4 className="text-[11px] font-black text-slate-500 uppercase tracking-widest">Labels &amp; Dimensions</h4>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[
                        { label: 'S', scale: 0.85 },
                        { label: 'M', scale: 1.0 },
                        { label: 'L', scale: 1.2 },
                        { label: 'XL', scale: 1.4 },
                      ].map(opt => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => onUpdateSettings({ draftingVisuals: { ...draftingVisuals, labelScale: opt.scale } })}
                          className={`py-2 rounded-xl text-[11px] font-black border transition-all ${Math.abs(draftingVisuals.labelScale - opt.scale) < 0.08 ? 'bg-indigo-600 border-indigo-400 text-white' : 'bg-slate-800 border-white/5 text-slate-400'}`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { key: 'showDimensions', label: 'Dims', val: draftingVisuals.showDimensions },
                        { key: 'showLabels', label: 'Labels', val: draftingVisuals.showLabels },
                        { key: 'allowDragLabels', label: 'Drag', val: draftingVisuals.allowDragLabels },
                      ].map(t => (
                        <button
                          key={t.key}
                          type="button"
                          onClick={() => onUpdateSettings({ draftingVisuals: { ...draftingVisuals, [t.key]: !t.val } })}
                          className={`py-2 rounded-xl text-[11px] font-black uppercase border transition-all ${t.val ? 'bg-emerald-600/25 border-emerald-400/50 text-emerald-300' : 'bg-slate-800 border-white/5 text-slate-500'}`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-4">
                  <h4 className="text-[11px] font-black text-slate-500 uppercase tracking-widest">Canvas Zoom</h4>
                  <div className="flex bg-slate-800 p-2 rounded-2xl border border-white/5 items-center justify-between">
                    <button onClick={() => setZoom(z => Math.max(0.5, z - 0.2))} className="w-12 h-12 rounded-xl bg-slate-900 flex items-center justify-center text-white active:scale-90 transition-all"><Minus className="w-4 h-4" /></button>
                    <span className="text-[11px] font-black text-white tabular-nums">{(zoom * 100).toFixed(0)}%</span>
                    <button onClick={() => setZoom(z => Math.min(4, z + 0.2))} className="w-12 h-12 rounded-xl bg-slate-900 flex items-center justify-center text-white active:scale-90 transition-all"><Plus className="w-4 h-4" /></button>
                  </div>
                </div>

                <div className="space-y-3 pt-4">
                  <h4 className="text-[11px] font-black text-slate-500 uppercase tracking-widest">Shop Export</h4>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      onClick={() => { printPattern1to1(fullParams, results, ordinates, settings); setIsSettingsOpen(false); }}
                      className="p-3 bg-slate-800 border border-white/5 rounded-2xl flex flex-col items-center gap-1.5 text-slate-300 hover:border-indigo-500/50 transition-all"
                    >
                      <Printer className="w-4 h-4" />
                      <span className="text-[11px] font-black uppercase tracking-widest">1:1 PDF</span>
                    </button>
                    <button
                      onClick={() => { downloadDxfPattern(fullParams, results, ordinates, settings.unitSystem === 'imperial' ? 'imperial' : 'metric'); setIsSettingsOpen(false); }}
                      className="p-3 bg-slate-800 border border-white/5 rounded-2xl flex flex-col items-center gap-1.5 text-slate-300 hover:border-indigo-500/50 transition-all"
                    >
                      <Download className="w-4 h-4" />
                      <span className="text-[11px] font-black uppercase tracking-widest">DXF</span>
                    </button>
                    <button
                      onClick={() => { downloadSvgPattern(svgRef.current, params.type); setIsSettingsOpen(false); }}
                      className="p-3 bg-slate-800 border border-white/5 rounded-2xl flex flex-col items-center gap-1.5 text-slate-300 hover:border-indigo-500/50 transition-all"
                    >
                      <Download className="w-4 h-4" />
                      <span className="text-[11px] font-black uppercase tracking-widest">SVG</span>
                    </button>
                  </div>
                  <button
                    onClick={() => {
                      const targetId = activeProject?.id || selectedProjectId;
                      if (onSave && targetId) {
                        onSave(targetId, {
                          name: buildAutoLayoutName(fullParams, activeModule?.label),
                          type: 'layout',
                          parameters: fullParams,
                          results,
                          ordinates,
                        });
                        setIsSettingsOpen(false);
                      } else {
                        setItemName(buildAutoLayoutName(fullParams, activeModule?.label));
                        setShowSaveDialog(true);
                        setIsSettingsOpen(false);
                      }
                    }}
                    className="w-full py-5 bg-emerald-600 text-white rounded-3xl font-black uppercase tracking-[0.15em] text-[11px] shadow-2xl flex items-center justify-center gap-3 active:scale-95 transition-all"
                  >
                    <Zap className="w-4 h-4" /> Log to {activeProject?.name || 'Active Job'}
                  </button>
                  <button
                    onClick={() => {
                      setItemName(buildAutoLayoutName(fullParams, activeModule?.label));
                      setShowSaveDialog(true);
                      setIsSettingsOpen(false);
                    }}
                    className="w-full py-3.5 bg-slate-800 text-slate-300 border border-white/10 rounded-2xl font-black uppercase tracking-[0.18em] text-[11px] flex items-center justify-center gap-2 active:scale-95 transition-all"
                  >
                    <Save className="w-3.5 h-3.5" /> Save With Custom Tag
                  </button>
                </div>
              </div>

              <div className="p-8 text-center opacity-30 border-t border-white/5">
                <p className="text-[11px] font-black uppercase tracking-[0.4em]">Insulation Pro Engine</p>
              </div>
            </div>

            <div
              className={`flex-1 relative transition-all ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
              onWheel={e => {
                e.preventDefault();
                const factor = e.deltaY < 0 ? 1.12 : 0.89;
                setZoom(z => Math.max(0.5, Math.min(5, Number((z * factor).toFixed(2)))));
              }}
              onMouseDown={e => {
                if (caliperActive && draftView !== DraftView.GHOST) {
                  handleCaliperTap(e.clientX, e.clientY);
                  return;
                }
                startDrag(e.clientX, e.clientY);
              }}
              onMouseMove={e => moveDrag(e.clientX, e.clientY)}
              onMouseUp={endDrag}
              onMouseLeave={endDrag}
              onTouchStart={e => {
                if (e.touches.length === 2) {
                  const dx = e.touches[0].clientX - e.touches[1].clientX;
                  const dy = e.touches[0].clientY - e.touches[1].clientY;
                  pinchRef.current = { dist: Math.hypot(dx, dy), zoom };
                  setIsDragging(false);
                } else if (e.touches.length === 1) {
                  if (caliperActive && draftView !== DraftView.GHOST) {
                    handleCaliperTap(e.touches[0].clientX, e.touches[0].clientY);
                    return;
                  }
                  startDrag(e.touches[0].clientX, e.touches[0].clientY);
                }
              }}
              onTouchMove={e => {
                if (e.touches.length === 2 && pinchRef.current.dist) {
                  const dx = e.touches[0].clientX - e.touches[1].clientX;
                  const dy = e.touches[0].clientY - e.touches[1].clientY;
                  const dist = Math.hypot(dx, dy);
                  const next = Math.max(0.5, Math.min(5, Number((pinchRef.current.zoom * (dist / pinchRef.current.dist)).toFixed(2))));
                  setZoom(next);
                } else if (e.touches.length === 1) {
                  moveDrag(e.touches[0].clientX, e.touches[0].clientY);
                }
              }}
              onTouchEnd={() => {
                pinchRef.current.dist = null;
                endDrag();
              }}
            >
              {/* On-screen Zoom & Reset Labels Pill */}
              <div
                className={`absolute top-3 left-3 sm:top-4 sm:left-4 z-[115] flex flex-wrap items-center gap-1 sm:gap-1.5 max-w-[44%] sm:max-w-none transition-opacity ${isImmersive ? 'opacity-25 hover:opacity-100' : 'opacity-100'}`}
                onMouseDown={e => e.stopPropagation()}
                onTouchStart={e => e.stopPropagation()}
              >
                <div className="flex items-center h-9 sm:h-10 bg-slate-900/90 backdrop-blur-md border border-white/10 rounded-xl sm:rounded-2xl p-0.5 sm:p-1 shadow-xl">
                  <button
                    type="button"
                    onClick={() => setZoom(z => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl flex items-center justify-center text-slate-200 hover:bg-white/10 active:scale-90 transition-all"
                    aria-label="Zoom out"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}
                    className="px-1.5 sm:px-2.5 h-7 sm:h-8 text-[11px] sm:text-[11px] font-black text-white tabular-nums"
                    title="Tap to reset zoom & pan"
                  >
                    {Math.round(zoom * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom(z => Math.min(5, Number((z + 0.25).toFixed(2))))}
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl flex items-center justify-center text-slate-200 hover:bg-white/10 active:scale-90 transition-all"
                    aria-label="Zoom in"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                {onUpdateSettings && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const cur = getUnitReadoutMode(settings);
                        const idx = UNIT_MODE_OPTIONS.findIndex(o => o.id === cur);
                        const next = UNIT_MODE_OPTIONS[(idx + 1) % UNIT_MODE_OPTIONS.length];
                        onUpdateSettings(unitSettingsForMode(next.id));
                      }}
                      className="px-2 sm:px-3 h-9 sm:h-10 rounded-xl sm:rounded-2xl bg-slate-900/90 border border-white/10 text-indigo-300 text-[11px] sm:text-[11px] font-black uppercase tracking-wide sm:tracking-wider backdrop-blur-md active:scale-95 transition-all shadow-xl"
                      title="Tap to cycle unit mode (1/16, 1/32, Dec, mm, SI)"
                    >
                      {UNIT_MODE_OPTIONS.find(o => o.id === getUnitReadoutMode(settings))?.shortLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ daylightMode: !settings.daylightMode })}
                      className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl border flex items-center justify-center backdrop-blur-md active:scale-95 transition-all shadow-xl ${settings.daylightMode ? 'bg-amber-400 border-amber-500 text-slate-950' : 'bg-slate-900/90 border-white/10 text-amber-300'}`}
                      title={settings.daylightMode ? 'Switch to Dark Blueprint' : 'Switch to Daylight / Sunlit Pipe-Rack Mode'}
                      aria-label="Toggle Daylight Blueprint Mode"
                    >
                      {settings.daylightMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                    </button>
                  </>
                )}
                {hasMovedLabels && (
                  <button
                    type="button"
                    onClick={resetCurrentViewLabels}
                    className="px-2.5 sm:px-3 h-9 sm:h-10 rounded-xl sm:rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px] sm:text-[11px] font-black uppercase tracking-wide sm:tracking-wider backdrop-blur-md active:scale-95 transition-all"
                  >
                    Reset Labels
                  </button>
                )}
              </div>

              <DraftingOverlayHud
                draftView={draftView}
                settings={settings}
                layers={layers}
                onToggleLayer={toggleLayer}
                caliperActive={caliperActive}
                caliperPoints={caliperPoints}
                onToggleCaliper={() => {
                  setCaliperActive((a) => !a);
                  setCaliperPoints([]);
                }}
                onClearCaliper={() => setCaliperPoints([])}
                scaleInfo={scaleInfo}
                ordinates={ordinates}
                selectedOrdinateIndex={selectedOrdinateIndex}
                onSelectOrdinate={setSelectedOrdinateIndex}
                orbit={orbit}
                onSetOrbitPreset={(nextOrbit) => {
                  setOrbit(nextOrbit);
                  setAutoSpin(false);
                  setHasRotated(true);
                }}
                shaded3D={shaded3D}
                onToggleShaded3D={() => setShaded3D((s) => !s)}
                hiddenLines3D={hiddenLines3D}
                onToggleHiddenLines3D={() => setHiddenLines3D((h) => !h)}
                rollFoldMode={rollFoldMode}
                onToggleRollFoldMode={() => { setRollFoldMode((r) => !r); setCutaway3D(false); }}
                cutaway3D={cutaway3D}
                onToggleCutaway3D={() => { setCutaway3D((c) => !c); setRollFoldMode(false); }}
                foldProgress={foldProgress}
                onChangeFoldProgress={setFoldProgress}
                isImmersive={isImmersive}
                onOpenSettings={() => setIsSettingsOpen(true)}
              />

              <svg ref={svgRef} viewBox="-150 -150 300 300" className={`w-full h-full select-none touch-none ${caliperActive && draftView !== DraftView.GHOST ? 'cursor-crosshair' : ''}`}>
                <DraftingDefs gridStep={scaleInfo.gridStepSvg} />
                {settings.showGrid && (
                  <rect x="-150" y="-150" width="300" height="300" fill={settings.daylightMode ? 'url(#gridPatternLight)' : 'url(#gridPattern)'} />
                )}
                <g transform={`translate(${pan.x / zoom}, ${pan.y / zoom}) scale(${zoom})`}>
                  {activeModule && (
                    <DraftingVisualContext.Provider
                      value={{
                        visuals: draftingVisuals,
                        offsets: currentViewOffsets,
                        onOffsetChange: handleLabelOffsetChange,
                        zoom,
                        svgRef,
                        unitSystem: settings.unitSystem,
                        imperialDisplay: settings.imperialDisplay,
                        precision: settings.precision,
                        daylightMode: !!settings.daylightMode,
                        layers,
                        stepStage,
                        shaded3D,
                        hiddenLines3D,
                        selectedOrdinateIndex,
                      }}
                    >
                      <WireframeOrbitContext.Provider value={orbit}>
                        {draftView === DraftView.GHOST && cutaway3D ? (
                          <Cutaway3DSvg
                            bareOdIn={Number(fullParams.mainDiameter || pipeSpecs.od || 6.625)}
                            insulThkIn={Number(fullParams.insulationThickness ?? pipeSpecs.thickness ?? 1.5)}
                            orbit={orbit}
                            daylightMode={!!settings.daylightMode}
                          />
                        ) : draftView === DraftView.GHOST && rollFoldMode && ordinates.length >= 2 ? (
                          <RollFold3DSvg
                            ordinates={ordinates}
                            stretchoutIn={patternStretchoutIn}
                            lapIn={Number(fullParams.lap ?? 1.5)}
                            foldProgress={foldProgress}
                            orbit={orbit}
                            shaded3D={shaded3D}
                            daylightMode={!!settings.daylightMode}
                            selectedOrdinateIndex={selectedOrdinateIndex}
                          />
                        ) : (
                          <activeModule.Renderer
                            view={draftView}
                            params={fullParams}
                            results={results}
                            ordinates={ordinates}
                          />
                        )}
                        {draftView === DraftView.PATTERN && (
                          <SelectedStationSvgOverlay
                            ordinates={ordinates}
                            selectedIndex={selectedOrdinateIndex}
                            zoom={zoom}
                            settings={settings}
                          />
                        )}
                        {draftView !== DraftView.GHOST && caliperPoints.length > 0 && (
                          <CaliperSvgOverlay
                            points={caliperPoints}
                            svgUnitsPerInch={scaleInfo.svgUnitsPerInch}
                            zoom={zoom}
                            settings={settings}
                          />
                        )}
                      </WireframeOrbitContext.Provider>
                    </DraftingVisualContext.Provider>
                  )}
                </g>
              </svg>

              {hudStowed ? (
                <div
                  className="absolute bottom-2 right-2.5 z-[110] flex items-center gap-1.5"
                  onMouseDown={e => e.stopPropagation()}
                  onTouchStart={e => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => setHudStowed(false)}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/90 backdrop-blur-md border border-white/15 shadow-xl text-[11px] font-black uppercase tracking-wider text-slate-200 active:scale-95 transition-all"
                    title="Show bottom controls"
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span>{draftView}</span>
                    <span className="text-slate-400 tabular-nums">{(zoom * 100).toFixed(0)}%</span>
                    <ChevronUp className="w-3.5 h-3.5 text-orange-400" />
                  </button>
                </div>
              ) : (
                <div
                  className={`absolute bottom-2 inset-x-2 z-[110] flex flex-col items-center gap-1.5 pointer-events-none transition-opacity ${isImmersive ? 'opacity-20 hover:opacity-100' : 'opacity-100'}`}
                  onMouseDown={e => e.stopPropagation()}
                  onTouchStart={e => e.stopPropagation()}
                >
                  {draftView !== DraftView.GHOST && stepStage > 0 && (
                    <div className="pointer-events-auto px-3 py-1 rounded-full bg-slate-900/90 border border-orange-500/40 text-[11px] font-black text-orange-300 uppercase tracking-wider shadow-lg whitespace-nowrap">
                      {STEP_META[stepStage].tip}
                    </div>
                  )}

                  {draftView !== DraftView.GHOST && (
                    <div className="pointer-events-auto flex items-center gap-0.5 bg-slate-900/90 backdrop-blur-md p-1 rounded-2xl border border-white/10 shadow-xl">
                      {([0, 1, 2, 3] as const).map(st => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setStepStage(st)}
                          className={`px-2.5 py-1 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all ${stepStage === st ? 'bg-orange-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
                        >
                          {STEP_META[st].label}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5">
                    <div className="flex items-center gap-1 bg-slate-900/90 backdrop-blur-md p-1 rounded-2xl border border-white/10 shadow-xl">
                      {[
                        { id: DraftView.ELEVATION, label: 'Elev' },
                        { id: DraftView.PROFILE, label: 'Profile' },
                        { id: DraftView.PATTERN, label: 'Pattern' },
                        { id: DraftView.GHOST, label: '3D' },
                      ].map(v => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setDraftView(v.id)}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all ${draftView === v.id ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
                        >
                          {v.label}
                        </button>
                      ))}
                    </div>

                    {draftView === DraftView.GHOST && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => { setAutoSpin(s => !s); setHasRotated(true); }}
                          className={`px-2.5 py-2 rounded-xl border flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest transition-all active:scale-95 ${autoSpin ? 'bg-indigo-600 border-indigo-400 text-white shadow-lg shadow-indigo-900/40' : 'bg-slate-900/90 backdrop-blur-md border-white/10 text-slate-300 hover:border-indigo-500/50'}`}
                          title="Toggle 3D Auto-Spin"
                        >
                          {autoSpin ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                          <span>{autoSpin ? 'Spinning' : 'Spin'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => { setOrbit(DEFAULT_ORBIT); setAutoSpin(false); }}
                          className="p-2 rounded-xl bg-slate-900/90 backdrop-blur-md border border-white/10 text-slate-300 hover:border-indigo-500/50 transition-all active:scale-95"
                          title="Reset 3D Angle"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setHudStowed(true)}
                      className="p-2 rounded-2xl bg-slate-900/90 backdrop-blur-md border border-white/10 text-slate-300 hover:text-white hover:border-orange-500/50 shadow-xl active:scale-95 transition-all"
                      title="Stow bottom controls"
                      aria-label="Stow bottom controls"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2.5 px-2.5 py-0.5 rounded-full bg-slate-950/60 backdrop-blur-sm">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                    <span className={`text-[11px] font-black uppercase tracking-[0.2em] ${settings.daylightMode ? 'text-slate-900' : 'text-slate-300'}`}>
                      {draftView}
                    </span>
                    <span className={`text-[11px] font-black uppercase tabular-nums ${settings.daylightMode ? 'text-slate-600' : 'text-slate-400'}`}>
                      Zoom: {(zoom * 100).toFixed(0)}%
                    </span>
                  </div>
                </div>
              )}

              {!isDragging && ((draftView === DraftView.GHOST && !hasRotated) || (draftView !== DraftView.GHOST && pan.x === 0 && pan.y === 0)) && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none animate-pulse">
                  <div className="bg-white/5 backdrop-blur-md px-6 py-3 rounded-full border border-white/10 flex items-center gap-3">
                    {draftView === DraftView.GHOST ? <RotateCw className="w-4 h-4 text-orange-400" /> : <Move className="w-4 h-4 text-indigo-400" />}
                    <span className="text-[11px] font-black text-indigo-200 uppercase tracking-widest">
                      {draftView === DraftView.GHOST ? 'Drag to rotate 3D model' : 'Drag to move model'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeSubTab === SubTab.PROCEDURE && activeModule && (
          <div className="h-full overflow-y-auto p-6 space-y-6 pb-6 no-scrollbar animate-in fade-in">
            <div className="bg-slate-900 p-6 rounded-2xl border border-white/5 flex items-center gap-5 shadow-2xl">
              <div className="w-16 h-16 bg-indigo-600/10 rounded-2xl flex items-center justify-center text-indigo-400">
                <BookOpen className="w-8 h-8" />
              </div>
              <div>
                <h4 className="text-[11px] font-black text-slate-500 uppercase tracking-widest">Authority Reference</h4>
                <p className="text-sm font-black text-white uppercase">{activeModule.procedure.authority || 'Industrial Standard'}</p>
                <p className="text-[11px] font-bold text-indigo-400 uppercase tracking-widest mt-1">{activeModule.procedure.standardReference}</p>
              </div>
            </div>
            {activeModule.procedure.steps.map((step, i) => (
              <div key={i} className="bg-slate-900 rounded-2xl p-8 border border-white/5 relative group overflow-hidden shadow-xl">
                <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                  <span className="text-6xl font-black text-white">{i + 1}</span>
                </div>
                <div className="relative z-10 space-y-3">
                  <span className="px-3 py-1 bg-indigo-600/20 text-indigo-400 rounded-full text-[11px] font-black uppercase tracking-widest">{step.phase}</span>
                  <h4 className="text-lg font-black text-white uppercase tracking-tight">{step.title}</h4>
                  <p className="text-sm text-slate-400 font-bold leading-relaxed uppercase">{step.description}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showSaveDialog && (
        <div
          className="fixed inset-0 bg-slate-950/90 backdrop-blur-xl z-[200] flex items-end sm:items-center justify-center p-4"
          onClick={() => setShowSaveDialog(false)}
        >
          <div
            className="bg-slate-900 w-full max-w-sm rounded-2xl p-8 space-y-6 border border-white/10 animate-in slide-in-from-bottom-20 shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <h3 className="text-xl font-black text-white uppercase tracking-tight">Archive Specification</h3>
            <input autoFocus value={itemName} onChange={e => setItemName(e.target.value)} placeholder="Blueprint ID (e.g. Unit 4 Main)" className="w-full bg-slate-800 border-2 border-white/5 rounded-2xl p-4 font-black text-white outline-none" />
            <select value={selectedProjectId} onChange={e => setSelectedProjectId(e.target.value)} className="w-full bg-slate-800 border-2 border-white/5 rounded-2xl p-4 font-black text-slate-400 outline-none">
              {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <button
              onClick={() => {
                if (onSave && itemName && selectedProjectId) {
                  onSave(selectedProjectId, { name: itemName, type: 'layout', parameters: fullParams, results, ordinates });
                  setItemName('');
                  setShowSaveDialog(false);
                }
              }}
              disabled={!itemName || !selectedProjectId}
              className="w-full py-5 bg-indigo-600 text-white rounded-3xl font-black uppercase tracking-widest text-xs shadow-xl active:scale-95 disabled:opacity-50 transition-all"
            >
              Store In Project File
            </button>
            <button onClick={() => setShowSaveDialog(false)} className="w-full text-[11px] font-black text-slate-500 uppercase tracking-widest py-2 text-center block">Discard Changes</button>
          </div>
        </div>
      )}
      {isBenchModeOpen && ordinates.length > 0 && (
        <React.Suspense fallback={null}>
          <MarkAndNextModal
            title={activeModule?.label || 'Layout'}
            ordinates={ordinates}
            markedOrdinates={markedOrdinates}
            onToggleMark={(idx) => toggleMark(idx)}
            onMarkIndex={(idx) =>
              setMarkedOrdinates((prev) => {
                const next = new Set(prev);
                next.add(idx);
                return next;
              })
            }
            onResetMarks={() => setMarkedOrdinates(new Set())}
            onClose={() => setIsBenchModeOpen(false)}
            settings={settings}
          />
        </React.Suspense>
      )}
    </div>
  );
};

export default LayoutCalc;
