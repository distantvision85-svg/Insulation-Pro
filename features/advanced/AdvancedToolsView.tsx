import NumericInput from '../../components/NumericInput';
import React, { useState, useRef, useEffect, useMemo, lazy, Suspense } from 'react';
import { GlobalPipeSpecs, AppSettings, Project, SavedItem, LayoutParams, MaterialManifestEntry, MaterialGuideEntry } from '../../types';
import { loadMaterialsGuide } from '../../utils/materialManifest';
const MaterialReceivingPanel = lazy(() => import('./MaterialReceivingPanel'));
const FieldTapePanel = lazy(() => import('./FieldTapePanel'));
const CameraMeasurePanel = lazy(() => import('./CameraMeasurePanel'));
const TradeLibraryPanel = lazy(() => import('./TradeLibraryPanel'));
const TradeFractionCalcPanel = lazy(() => import('./TradeFractionCalcPanel'));
import { PIPE_SIZES, INSULATION_TYPES } from '../../constants';
import {
  getInsulationAdvice,
  analyzeSitePhoto,
  scanDataPlatePhoto,
  getLaborEstimation,
  searchTechnicalLibrary
} from '../../services/geminiService';
import {
  calculateOfflineThermal,
  calculateMultiLayerThermal,
  calculateFreezeTimeHours,
  calculateFlowingTempDrop,
  calculateThermalEconomics,
  generateSpecMatrix
} from '../../utils/thermalCalc';
import { buildSpecMatrixCsv, printThermalReport } from '../../utils/thermalReportHtml';
import { t } from '../../utils/i18n';
import { BTU_FT_TO_W_M, cToF, formatLength, formatNominalDisplay, formatThicknessDisplay, fToC } from '../../utils/units';
import { compressBase64Thumbnail, savePhotoThumbnail } from '../../utils/photoStore';
import {
  CatalogComponentType,
  COMPONENT_LABELS,
  DataPlateRecord,
  matchCatalogFromDataPlate,
  normalizeNominalFromPlate,
  PressureClass,
  resolveBodyMaterialRating
} from '../../utils/pipingCatalog';
import {
  Zap,
  Clock,
  Target,
  Shield,
  Camera,
  Library,
  Sparkles,
  AlertTriangle,
  Upload,
  ShieldAlert,
  CheckCircle2,
  Droplets,
  Flame,
  ScanLine,
  Scissors,
  Save,
  Plus,
  Trash2,
  ListChecks,
  PackageCheck,
  Ruler,
  Calculator,
  Printer,
  Download,
  Snowflake,
  Layers,
  TrendingUp
} from 'lucide-react';

interface AdvancedToolsProps {
  pipeSpecs: GlobalPipeSpecs;
  settings: AppSettings;
  activeProject?: Project | null;
  onSaveToProject?: (projectId: string, item: Omit<SavedItem, 'id' | 'timestamp'>) => void;
  onBatchSaveToProject?: (projectId: string, items: Omit<SavedItem, 'id' | 'timestamp'>[]) => void;
  onAddManifestEntry?: (projectId: string, entry: Omit<MaterialManifestEntry, 'id' | 'timestamp'>) => void;
  onOpenInDrafting?: (params: LayoutParams) => void;
  initialSubTab?: 'thermal' | 'tape' | 'calc' | 'cam' | 'vision' | 'receiving' | 'labor' | 'library';
}

interface WalkdownQueueEntry {
  id: string;
  plateRecord: DataPlateRecord;
  insulThk: number;
  photoDataUrl?: string;
}

function incrementTagLabel(tag: string): string {
  const m = (tag || '').trim().match(/^(.*?)(\d+)$/);
  if (!m) return tag ? `${tag}-2` : 'V-102';
  const nextNum = String(parseInt(m[2], 10) + 1).padStart(m[2].length, '0');
  return `${m[1]}${nextNum}`;
}

const THICKNESS_STEPS = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0];

const AdvancedTools: React.FC<AdvancedToolsProps> = ({
  pipeSpecs,
  settings,
  activeProject = null,
  onSaveToProject,
  onBatchSaveToProject,
  onAddManifestEntry,
  onOpenInDrafting,
  initialSubTab
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'thermal' | 'tape' | 'calc' | 'cam' | 'vision' | 'receiving' | 'labor' | 'library'>(initialSubTab || 'thermal');
  const [showMgmtSubBar, setShowMgmtSubBar] = useState(initialSubTab === 'receiving' || initialSubTab === 'labor');
  useEffect(() => {
    if (initialSubTab) {
      setActiveTab(initialSubTab);
      if (initialSubTab === 'receiving' || initialSubTab === 'labor') setShowMgmtSubBar(true);
    }
  }, [initialSubTab]);
  const [materialsGuide, setMaterialsGuide] = useState<MaterialGuideEntry[]>(() => loadMaterialsGuide());

  // Offline ASTM C680 Thermal & Condensation State
  const [temp, setTemp] = useState(450);
  const [ambientTemp, setAmbientTemp] = useState(75);
  const [relHumidity, setRelHumidity] = useState(70);
  const [windSpeed, setWindSpeed] = useState(0);
  const [thermalThk, setThermalThk] = useState(1.5);
  const [selectedPipeSize, setSelectedPipeSize] = useState(pipeSpecs.nominal || '6');
  const [selectedMaterial, setSelectedMaterial] = useState(INSULATION_TYPES[0]);
  const [advice, setAdvice] = useState<any>(null);
  const [showEngExtras, setShowEngExtras] = useState(false);
  const [useDualLayer, setUseDualLayer] = useState(false);
  const [outerMaterial, setOuterMaterial] = useState(INSULATION_TYPES[1] || INSULATION_TYPES[0]);
  const [outerThk, setOuterThk] = useState(1.5);
  const [flowGpm, setFlowGpm] = useState(50);
  const [runLengthFt, setRunLengthFt] = useState(100);
  const [fuelCost, setFuelCost] = useState(12);
  const [showSpecMatrix, setShowSpecMatrix] = useState(false);

  // Data-Plate Catalog Linker State
  const [scanMode, setScanMode] = useState<'dataplate' | 'site'>('dataplate');
  const [plateRecord, setPlateRecord] = useState<DataPlateRecord>({
    tag: 'V-104',
    manufacturer: '',
    model: '',
    nominal: pipeSpecs.nominal || '6',
    pressureClass: 150,
    componentType: 'gate',
    bodyMaterial: 'WCB',
    ratingText: '',
  });
  const [plateInsulThk, setPlateInsulThk] = useState(1.5);
  const [platePhotoDataUrl, setPlatePhotoDataUrl] = useState<string | null>(null);
  const [walkdownQueue, setWalkdownQueue] = useState<WalkdownQueueEntry[]>([]);

  // Labor estimation state
  const [laborData, setLaborData] = useState<any>(null);
  const [laborInput, setLaborInput] = useState('');

  // Vision state
  const [visualAdvice, setVisualAdvice] = useState<any>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraSessionRef = useRef<number>(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Library state
  const [libQuery, setLibQuery] = useState('');
  const [libResponse, setLibResponse] = useState<any>(null);

  const selectedPipeOD = useMemo(() => {
    const found = PIPE_SIZES.find(s => s.nominal === selectedPipeSize);
    return found?.ips || pipeSpecs.od || 6.625;
  }, [selectedPipeSize, pipeSpecs.od]);

  const thermalInput = useMemo(
    () => ({
      pipeOD: selectedPipeOD,
      thickness: thermalThk,
      processTempF: temp,
      ambientTempF: ambientTemp,
      relativeHumidity: relHumidity,
      windSpeedMph: windSpeed,
      insulationType: selectedMaterial,
    }),
    [selectedPipeOD, thermalThk, temp, ambientTemp, relHumidity, windSpeed, selectedMaterial]
  );

  const offlineThermal = useMemo(() => calculateOfflineThermal(thermalInput), [thermalInput]);

  const multiLayerThermal = useMemo(
    () =>
      useDualLayer
        ? calculateMultiLayerThermal({
            ...thermalInput,
            outerInsulationType: outerMaterial,
            outerThickness: outerThk,
          })
        : null,
    [useDualLayer, thermalInput, outerMaterial, outerThk]
  );

  const freezeResult = useMemo(() => calculateFreezeTimeHours(thermalInput), [thermalInput]);

  const flowingResult = useMemo(
    () =>
      calculateFlowingTempDrop({
        ...thermalInput,
        flowRateGpm: flowGpm,
        pipeLengthFt: runLengthFt,
      }),
    [thermalInput, flowGpm, runLengthFt]
  );

  const economicsResult = useMemo(
    () =>
      calculateThermalEconomics({
        ...thermalInput,
        pipeLengthFt: runLengthFt,
        fuelCostPerMMBtu: fuelCost,
      }),
    [thermalInput, runLengthFt, fuelCost]
  );

  const specMatrixTempsF = [200, 300, 450, 600, 750];
  const specMatrixRows = useMemo(() => {
    if (!showSpecMatrix) return [];
    const targetNominals = ['1/2', '1', '2', '4', '6', '8', '12', '16', '24'];
    const pipes = targetNominals
      .map((n) => PIPE_SIZES.find((p) => p.nominal === n))
      .filter((p): p is (typeof PIPE_SIZES)[number] => Boolean(p && p.ips > 0))
      .map((p) => ({ nominal: p.nominal, pipeOD: p.ips }));
    return generateSpecMatrix(
      {
        ambientTempF: ambientTemp,
        relativeHumidity: relHumidity,
        windSpeedMph: windSpeed,
        insulationType: selectedMaterial,
      },
      pipes,
      specMatrixTempsF
    );
  }, [showSpecMatrix, ambientTemp, relHumidity, windSpeed, selectedMaterial]);

  const catalogMatch = useMemo(
    () => matchCatalogFromDataPlate(plateRecord, plateInsulThk),
    [plateRecord, plateInsulThk]
  );

  const materialRating = useMemo(
    () => resolveBodyMaterialRating(plateRecord.bodyMaterial, plateRecord.pressureClass),
    [plateRecord.bodyMaterial, plateRecord.pressureClass]
  );

  const stopCamera = () => {
    cameraSessionRef.current += 1;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCapturing(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const switchTab = (tab: 'thermal' | 'tape' | 'calc' | 'cam' | 'vision' | 'receiving' | 'labor' | 'library') => {
    if (tab !== 'vision') stopCamera();
    setErrorMsg(null);
    setActiveTab(tab);
  };

  const fetchAdvice = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await getInsulationAdvice(temp, `${selectedPipeSize} inch NPS pipe`, selectedMaterial);
      setAdvice(data);
    } catch (e: any) {
      setErrorMsg(e?.message || 'Unable to fetch thermal recommendation.');
    } finally {
      setLoading(false);
    }
  };

  const fetchLaborEstimation = async () => {
    if (!laborInput.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await getLaborEstimation(laborInput);
      setLaborData(data);
    } catch (e: any) {
      setErrorMsg(e?.message || 'Unable to generate labor estimate.');
    } finally {
      setLoading(false);
    }
  };

  const handleLibrarySearch = async () => {
    if (!libQuery.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await searchTechnicalLibrary(libQuery);
      setLibResponse(data);
    } catch (e: any) {
      setErrorMsg(e?.message || 'Unable to query technical library.');
    } finally {
      setLoading(false);
    }
  };

  const startCamera = async () => {
    setErrorMsg(null);
    stopCamera();
    const sessionId = ++cameraSessionRef.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (cameraSessionRef.current !== sessionId) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      streamRef.current = stream;
      setIsCapturing(true);
      setTimeout(() => {
        if (cameraSessionRef.current === sessionId && videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 100);
    } catch {
      setErrorMsg('Camera access unavailable. Use "Upload Photo" to select a data-plate photo from your gallery.');
    }
  };

  const processImageBase64 = async (base64: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      if (scanMode === 'dataplate') {
        const thumb = await compressBase64Thumbnail(base64);
        setPlatePhotoDataUrl(thumb);
        const res = await scanDataPlatePhoto(base64);
        const normalizedNom = normalizeNominalFromPlate(res?.nominal);
        const cls: PressureClass =
          ([300, 600, 900, 1500].includes(Number(res?.pressureClass)) ? Number(res?.pressureClass) : 150) as PressureClass;
        const validTypes = Object.keys(COMPONENT_LABELS) as CatalogComponentType[];
        const comp: CatalogComponentType = validTypes.includes(res?.componentType) ? res.componentType : 'gate';
        setPlateRecord({
          tag: res?.tag || plateRecord.tag || 'TAG-1',
          manufacturer: res?.manufacturer || '',
          model: res?.model || '',
          nominal: normalizedNom,
          pressureClass: cls,
          componentType: comp,
          bodyMaterial: res?.bodyMaterial || '',
          ratingText: res?.ratingText || '',
          confidence: res?.confidence || 'medium',
          rawText: res?.rawText || '',
        });
      } else {
        const res = await analyzeSitePhoto(base64);
        setVisualAdvice(res);
      }
    } catch (e: any) {
      setErrorMsg(e?.message || 'Failed to analyze image. You can still enter the plate specs manually below.');
    } finally {
      setLoading(false);
    }
  };

  const captureAndAnalyze = async () => {
    if (!videoRef.current || !canvasRef.current) return;
    const canvas = canvasRef.current;
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0);
      const base64 = canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
      stopCamera();
      await processImageBase64(base64);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      if (base64) await processImageBase64(base64);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleOpenPlateInDrafting = () => {
    if (!onOpenInDrafting) return;
    onOpenInDrafting({
      type: 'valve-box',
      nominal: catalogMatch.nominal,
      mainDiameter: catalogMatch.pipeOD,
      thickness: plateInsulThk,
      insulationThickness: plateInsulThk,
      pressureClass: catalogMatch.pressureClass,
      componentType: catalogMatch.componentType,
      boltPullClearance: catalogMatch.boltPullClearance,
      manufacturer: plateRecord.manufacturer || undefined,
      bonnetHeight: catalogMatch.hasBonnet ? catalogMatch.bonnetHeight : undefined,
      lap: 1.5,
    });
  };

  const handleSendPlateToThermal = () => {
    setSelectedPipeSize(catalogMatch.nominal);
    setTemp(materialRating.suggestedServiceTempF);
    const matchedMat = INSULATION_TYPES.find(m =>
      m.toLowerCase().includes(materialRating.recommendedInsulation.toLowerCase())
    );
    if (matchedMat) setSelectedMaterial(matchedMat);
    setThermalThk(plateInsulThk);
    setActiveTab('thermal');
  };

  const buildSavedItemForPlate = (
    rec: DataPlateRecord,
    insulThk: number,
    photoId?: string
  ): Omit<SavedItem, 'id' | 'timestamp'> => {
    const m = matchCatalogFromDataPlate(rec, insulThk);
    const tagPrefix = rec.tag ? `${rec.tag} • ` : '';
    const mfg = rec.manufacturer ? ` (${rec.manufacturer})` : '';
    return {
      name: `${tagPrefix}${m.nominal}" ${m.pressureClass}# ${m.componentLabel}${mfg}`,
      type: 'layout',
      photoId,
      parameters: {
        type: 'valve-box',
        nominal: m.nominal,
        mainDiameter: m.pipeOD,
        thickness: insulThk,
        insulationThickness: insulThk,
        pressureClass: m.pressureClass,
        componentType: m.componentType,
        boltPullClearance: m.boltPullClearance,
        manufacturer: rec.manufacturer || undefined,
        bonnetHeight: m.hasBonnet ? m.bonnetHeight : undefined,
        lap: 1.5,
        plateRecord: rec,
      },
      results: [
        { label: 'Wrapper Stretchout', value: m.wrapperStretchout.toFixed(3), unit: 'in' },
        { label: 'Box Axial Length', value: m.boxLength.toFixed(3), unit: 'in' },
        { label: 'Finished Box OD', value: m.boxOD.toFixed(3), unit: 'in' },
        { label: 'ASME Flange / Housing OD', value: m.flangeOD.toFixed(3), unit: 'in' },
        { label: '2-PC End-Disc Cut Ø', value: m.endDiscCutOD.toFixed(3), unit: 'in' },
        ...(m.hasBonnet
          ? [
              { label: 'Bonnet Height (C-to-Top)', value: m.bonnetHeight.toFixed(2), unit: 'in' },
              { label: 'Stem Cutout Ø', value: m.stemCutoutDiameter > 0 ? m.stemCutoutDiameter.toFixed(2) : 'Closed', unit: m.stemCutoutDiameter > 0 ? 'in' : '' },
            ]
          : []),
        ...(m.sideLegLength > 0
          ? [{ label: 'Y-Strainer Leg (L × Ø)', value: `${m.sideLegLength.toFixed(2)} × ${m.sideLegOD.toFixed(2)}`, unit: 'in' }]
          : []),
        { label: 'Total Blanket (Body+Bonnet)', value: m.totalBlanketAreaSqFt.toFixed(2), unit: 'sq ft' },
        { label: 'D-Ring / Lace Straps', value: m.dRingStraps, unit: 'straps' },
      ],
    };
  };

  const handleLogPlateToProject = async () => {
    if (!onSaveToProject || !activeProject?.id) return;
    let photoId: string | undefined;
    if (platePhotoDataUrl) {
      photoId = `plate_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await savePhotoThumbnail(photoId, platePhotoDataUrl);
    }
    onSaveToProject(activeProject.id, buildSavedItemForPlate(plateRecord, plateInsulThk, photoId));
    setPlateRecord(prev => ({ ...prev, tag: incrementTagLabel(prev.tag || 'V-101') }));
    setPlatePhotoDataUrl(null);
  };

  const handleAddToWalkdownQueue = () => {
    setWalkdownQueue(prev => [
      ...prev,
      {
        id: `wq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        plateRecord: { ...plateRecord },
        insulThk: plateInsulThk,
        photoDataUrl: platePhotoDataUrl || undefined,
      },
    ]);
    setPlateRecord(prev => ({ ...prev, tag: incrementTagLabel(prev.tag || 'V-101') }));
    setPlatePhotoDataUrl(null);
  };

  const handleLogWalkdownBatch = async () => {
    if (!activeProject?.id || walkdownQueue.length === 0) return;
    const builtItems: Omit<SavedItem, 'id' | 'timestamp'>[] = [];
    for (const entry of walkdownQueue) {
      let photoId: string | undefined;
      if (entry.photoDataUrl) {
        photoId = `plate_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        await savePhotoThumbnail(photoId, entry.photoDataUrl);
      }
      builtItems.push(buildSavedItemForPlate(entry.plateRecord, entry.insulThk, photoId));
    }
    if (onBatchSaveToProject) {
      onBatchSaveToProject(activeProject.id, builtItems);
    } else if (onSaveToProject) {
      builtItems.forEach(it => onSaveToProject(activeProject.id, it));
    }
    setWalkdownQueue([]);
  };

  return (
    <div className="flex flex-col h-full bg-slate-50">
      <div className="ip-seg-bar border-b sticky top-0 z-30 shadow-sm">
        <div className="px-2 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:grid sm:grid-cols-6">
          {[
            { id: 'thermal', label: t(settings.language, 'field.thermal'), icon: <Zap className="w-4 h-4 shrink-0" /> },
            { id: 'tape', label: t(settings.language, 'field.tape'), icon: <Ruler className="w-4 h-4 shrink-0" /> },
            { id: 'calc', label: t(settings.language, 'field.calc'), icon: <Calculator className="w-4 h-4 shrink-0" /> },
            { id: 'cam', label: t(settings.language, 'field.cam'), icon: <Camera className="w-4 h-4 shrink-0" /> },
            { id: 'vision', label: t(settings.language, 'field.plates'), icon: <ScanLine className="w-4 h-4 shrink-0" /> },
            { id: 'library', label: t(settings.language, 'field.guide'), icon: <Library className="w-4 h-4 shrink-0" /> },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => switchTab(tab.id as any)}
              className={`min-h-[40px] shrink-0 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl text-[11px] font-black uppercase tracking-wide whitespace-nowrap transition-all ${
                activeTab === tab.id ? 'ip-seg-active' : 'text-slate-400 hover:bg-white/5'
              }`}
            >
              {tab.icon} <span className="truncate">{tab.label}</span>
            </button>
          ))}
        </div>
        {/* Buried 1-Level-Below Management Calculators Strip (hidden in Field Mode) */}
        {settings.workspaceMode !== 'field' && (
        <div className="px-3 pb-2 flex items-center justify-between gap-2 border-t border-white/10 pt-1.5">
          <button
            type="button"
            onClick={() => setShowMgmtSubBar((s) => !s)}
            className="text-[11px] font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 py-0.5"
          >
            <span>{showMgmtSubBar ? '▾ Hide Management Calculators' : '▸ PM / Management Calculators (Receiving & Labor)'}</span>
          </button>
          {(activeTab === 'receiving' || activeTab === 'labor') && (
            <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[11px] font-black uppercase">
              PM Mode
            </span>
          )}
        </div>
        )}
        {settings.workspaceMode !== 'field' && showMgmtSubBar && (
          <div className="px-3 pb-2.5 flex gap-2 bg-slate-50/70">
            {[
              { id: 'receiving', label: 'Material Receiving', icon: <PackageCheck className="w-3.5 h-3.5" /> },
              { id: 'labor', label: 'Labor & Crew Estimator', icon: <Clock className="w-3.5 h-3.5" /> },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => switchTab(tab.id as any)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all ${
                  activeTab === tab.id ? 'bg-indigo-600 text-white shadow-md' : 'bg-white border border-slate-200 text-slate-600 hover:bg-indigo-50'
                }`}
              >
                {tab.icon} {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5 pb-6 no-scrollbar">
        {errorMsg && (
          <div className="bg-amber-50 border border-amber-200 rounded-3xl p-4 text-xs font-bold text-amber-800 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {activeTab === 'thermal' && (
          <div className="space-y-5 animate-in fade-in duration-300">
            {/* 100% Offline ASTM C680 Calculator */}
            <div className="bg-slate-900 rounded-2xl p-6 text-white shadow-2xl space-y-4 border border-white/5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black uppercase tracking-tight">Offline ASTM C680 Thermal</h3>
                  <p className="text-[11px] font-black text-emerald-400 uppercase tracking-widest mt-0.5">
                    Heat Loss • 140°F Burn Protection • Dew Point
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-black uppercase">
                  Offline Ready
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-widest text-slate-400 mb-1">Pipe Size</label>
                  <select
                    value={selectedPipeSize}
                    onChange={e => setSelectedPipeSize(e.target.value)}
                    style={{ colorScheme: 'dark' }}
                    className="w-full bg-slate-800 border border-white/10 rounded-xl p-3 text-white font-bold text-xs outline-none"
                  >
                    {PIPE_SIZES.filter(s => s.ips > 0).map(s => (
                      <option key={s.nominal} value={s.nominal}>{formatNominalDisplay(s.nominal, settings.unitSystem)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-widest text-slate-400 mb-1">Thickness</label>
                  <select
                    value={thermalThk}
                    onChange={e => setThermalThk(parseFloat(e.target.value))}
                    style={{ colorScheme: 'dark' }}
                    className="w-full bg-slate-800 border border-white/10 rounded-xl p-3 text-white font-bold text-xs outline-none"
                  >
                    {THICKNESS_STEPS.map(t => (
                      <option key={t} value={t}>{formatThicknessDisplay(t, settings.unitSystem, settings.imperialDisplay)}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase tracking-widest text-slate-400 mb-1">Insulation Material</label>
                <select
                  value={selectedMaterial}
                  onChange={e => setSelectedMaterial(e.target.value)}
                  style={{ colorScheme: 'dark' }}
                  className="w-full bg-slate-800 border border-white/10 rounded-xl p-3 text-white font-bold text-xs outline-none"
                >
                  {INSULATION_TYPES.map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              {/* 1-Tap Field Condition Presets (hidden by default; enabled in Settings) */}
              {settings.showPresets === true && (
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: settings.unitSystem === 'imperial' ? 'Steam 450°F' : 'Steam 232°C', t: 450, a: 75, rh: 50, w: 0 },
                  { label: settings.unitSystem === 'imperial' ? 'Hot H2O 180°F' : 'Hot H2O 82°C', t: 180, a: 75, rh: 50, w: 0 },
                  { label: settings.unitSystem === 'imperial' ? 'Chilled 40°F' : 'Chilled 4°C', t: 40, a: 85, rh: 80, w: 0 },
                  { label: settings.unitSystem === 'imperial' ? 'Winter -10°F' : 'Winter -23°C', t: 350, a: -10, rh: 40, w: 15 },
                  { label: settings.unitSystem === 'imperial' ? 'Wind 20 mph' : 'Wind 32 km/h', t: temp, a: ambientTemp, rh: relHumidity, w: 20 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setTemp(preset.t);
                      setAmbientTemp(preset.a);
                      setRelHumidity(preset.rh);
                      setWindSpeed(preset.w);
                    }}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-black text-cyan-300 active:scale-95 transition-all"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black uppercase text-slate-400 mb-1">
                    {settings.unitSystem === 'imperial' ? 'Pipe (°F)' : 'Pipe (°C)'}
                  </label>
                  <NumericInput
                    stepper
                    step={settings.unitSystem === 'imperial' ? 10 : 5}
                    value={settings.unitSystem === 'imperial' ? temp : Math.round(fToC(temp))}
                    ariaLabel="Pipe temperature"
                    onChange={(raw) => setTemp(settings.unitSystem === 'imperial' ? raw : cToF(raw))}
                    className="w-full bg-slate-800 border border-white/10 rounded-xl p-2.5 text-white font-black text-sm tabular-nums outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase text-slate-400 mb-1">
                    {settings.unitSystem === 'imperial' ? 'Ambient (°F)' : 'Ambient (°C)'}
                  </label>
                  <NumericInput
                    stepper
                    step={5}
                    value={settings.unitSystem === 'imperial' ? ambientTemp : Math.round(fToC(ambientTemp))}
                    ariaLabel="Ambient temperature"
                    onChange={(raw) => setAmbientTemp(settings.unitSystem === 'imperial' ? raw : cToF(raw))}
                    className="w-full bg-slate-800 border border-white/10 rounded-xl p-2.5 text-white font-black text-sm tabular-nums outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase text-slate-400 mb-1">RH (%)</label>
                  <NumericInput
                    stepper
                    step={5}
                    value={relHumidity}
                    min={5}
                    max={100}
                    ariaLabel="Relative humidity percentage"
                    onChange={(v) => setRelHumidity(v)}
                    className="w-full bg-slate-800 border border-white/10 rounded-xl p-2.5 text-white font-black text-sm tabular-nums outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase text-slate-400 mb-1">
                    {settings.unitSystem === 'imperial' ? 'Wind (mph)' : 'Wind (km/h)'}
                  </label>
                  <NumericInput
                    stepper
                    step={5}
                    value={settings.unitSystem === 'imperial' ? windSpeed : Math.round(windSpeed * 1.60934)}
                    min={0}
                    max={settings.unitSystem === 'imperial' ? 80 : 130}
                    ariaLabel="Wind speed"
                    onChange={(v) => setWindSpeed(settings.unitSystem === 'imperial' ? v : Number((v / 1.60934).toFixed(1)))}
                    className="w-full bg-slate-800 border border-white/10 rounded-xl p-2.5 text-white font-black text-sm tabular-nums outline-none"
                  />
                </div>
              </div>

              {/* Live Deterministic Results */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                  <span className="text-[11px] font-black uppercase text-slate-400 block">Jacket Surface Temp</span>
                  <span className="text-2xl font-black text-white tabular-nums">
                    {settings.unitSystem === 'imperial'
                      ? `${offlineThermal.surfaceTempF.toFixed(1)}°F`
                      : `${fToC(offlineThermal.surfaceTempF).toFixed(1)}°C`}
                  </span>
                </div>
                <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                  <span className="text-[11px] font-black uppercase text-slate-400 block">
                    {offlineThermal.isHotService ? 'Heat Loss' : 'Heat Gain'}
                  </span>
                  <span className="text-2xl font-black text-orange-400 tabular-nums">
                    {settings.unitSystem === 'imperial'
                      ? <>{Math.abs(offlineThermal.heatFluxBtuHrFt).toFixed(1)} <small className="text-[11px] text-slate-400">BTU/h·ft</small></>
                      : <>{(Math.abs(offlineThermal.heatFluxBtuHrFt) * BTU_FT_TO_W_M).toFixed(1)} <small className="text-[11px] text-slate-400">W/m</small></>}
                  </span>
                </div>
              </div>

              <div className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
                (offlineThermal.isHotService ? offlineThermal.personnelProtectionOk : offlineThermal.condensationControlOk)
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
              }`}>
                <div className="flex items-center gap-2.5">
                  {offlineThermal.isHotService ? <Flame className="w-5 h-5 shrink-0" /> : <Droplets className="w-5 h-5 shrink-0" />}
                  <div>
                    <span className="text-[11px] font-black uppercase tracking-wider block">
                      {offlineThermal.isHotService
                        ? (offlineThermal.personnelProtectionOk
                            ? `${settings.unitSystem === 'imperial' ? '140°F' : '60°C'} Personnel Protection: PASS`
                            : `${settings.unitSystem === 'imperial' ? '140°F' : '60°C'} Burn Risk: INCREASE THICKNESS`)
                        : (() => {
                            const dp = settings.unitSystem === 'imperial'
                              ? `${offlineThermal.dewPointF.toFixed(1)}°F`
                              : `${fToC(offlineThermal.dewPointF).toFixed(1)}°C`;
                            return offlineThermal.condensationControlOk ? `Dew Point (${dp}): NO SWEAT` : `Sweat Risk (< ${dp} Dew Point)`;
                          })()}
                    </span>
                    <span className="text-[11px] font-bold opacity-80 uppercase">
                      {settings.unitSystem === 'si'
                        ? `k = ${(offlineThermal.kValue * 0.144228).toFixed(3)} W/m·K`
                        : `k = ${offlineThermal.kValue.toFixed(3)}`} • Min: {(() => {
                          const minFmt = formatLength(offlineThermal.recommendedMinThickness, settings.unitSystem, settings.precision, settings.imperialDisplay);
                          return `${minFmt.value} ${minFmt.unit}`;
                        })()}
                    </span>
                  </div>
                </div>
                {offlineThermal.recommendedMinThickness !== thermalThk && (
                  <button
                    type="button"
                    onClick={() => setThermalThk(offlineThermal.recommendedMinThickness)}
                    className="px-3 py-1.5 rounded-xl bg-white/15 text-white text-[11px] font-black uppercase shrink-0"
                  >
                    Use {formatThicknessDisplay(offlineThermal.recommendedMinThickness, settings.unitSystem, settings.imperialDisplay)}
                  </button>
                )}
              </div>

              {/* Thermal Submittal PDF + Engineering Extras Row */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    printThermalReport({
                      projectName: activeProject?.name,
                      pipeNominal: selectedPipeSize,
                      input: thermalInput,
                      result: offlineThermal,
                      multiLayer: multiLayerThermal,
                      outerLayerDesc: useDualLayer ? `${outerThk}" ${outerMaterial}` : undefined,
                      freeze: freezeResult,
                      flowing: flowingResult,
                      flowRateGpm: flowGpm,
                      pipeLengthFt: runLengthFt,
                      economics: economicsResult,
                      settings,
                    })
                  }
                  className="py-3 px-3 rounded-2xl bg-orange-600 hover:bg-orange-500 text-white font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                >
                  <Printer className="w-3.5 h-3.5" /> Thermal PDF
                </button>
                <button
                  type="button"
                  onClick={() => setShowSpecMatrix((v) => !v)}
                  className="py-3 px-3 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-200 font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                >
                  <ListChecks className="w-3.5 h-3.5 text-cyan-400" /> {showSpecMatrix ? 'Hide Matrix' : 'Spec Matrix'}
                </button>
              </div>

              {/* Collapsible Engineering Extras: Dual-Layer, Freeze, Flow & ROI/CO2 */}
              <div className="border-t border-white/10 pt-3">
                <button
                  type="button"
                  onClick={() => setShowEngExtras((v) => !v)}
                  className="w-full flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-cyan-300"
                >
                  <span>{showEngExtras ? '▾' : '▸'} Dual-Layer • Freeze Time • Flow ΔT • ROI & CO₂</span>
                  <span className="text-emerald-400 tabular-nums">${Math.round(economicsResult.annualSavingsUsd).toLocaleString()}/yr</span>
                </button>

                {showEngExtras && (
                  <div className="mt-3 space-y-3">
                    {/* ROI & CO2 Summary */}
                    <div className="grid grid-cols-3 gap-2">
                      <div className="bg-white/5 border border-white/10 rounded-xl p-2.5 text-center">
                        <span className="block text-[10px] font-black uppercase text-slate-400 flex items-center justify-center gap-1">
                          <TrendingUp className="w-3 h-3 text-emerald-400" /> Savings
                        </span>
                        <span className="text-sm font-black text-emerald-300 tabular-nums">
                          ${Math.round(economicsResult.annualSavingsUsd).toLocaleString()}/yr
                        </span>
                      </div>
                      <div className="bg-white/5 border border-white/10 rounded-xl p-2.5 text-center">
                        <span className="block text-[10px] font-black uppercase text-slate-400">Payback</span>
                        <span className="text-sm font-black text-white tabular-nums">
                          {economicsResult.simplePaybackMonths > 120 ? '>10 yr' : `${economicsResult.simplePaybackMonths.toFixed(1)} mo`}
                        </span>
                      </div>
                      <div className="bg-white/5 border border-white/10 rounded-xl p-2.5 text-center">
                        <span className="block text-[10px] font-black uppercase text-slate-400">CO₂ Cut</span>
                        <span className="text-sm font-black text-cyan-300 tabular-nums">
                          {economicsResult.co2AvoidedTonsYr.toFixed(1)} t/yr
                        </span>
                      </div>
                    </div>

                    {/* Run Length, Flow Rate, Fuel Cost */}
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Run (ft)</label>
                        <NumericInput value={runLengthFt} min={1} max={10000} onChange={setRunLengthFt} className="w-full bg-slate-800 border border-white/10 rounded-xl p-2 text-white font-black text-xs tabular-nums" />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Flow (GPM)</label>
                        <NumericInput value={flowGpm} min={1} max={5000} onChange={setFlowGpm} className="w-full bg-slate-800 border border-white/10 rounded-xl p-2 text-white font-black text-xs tabular-nums" />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Fuel ($/MMBtu)</label>
                        <NumericInput value={fuelCost} min={1} max={100} onChange={setFuelCost} className="w-full bg-slate-800 border border-white/10 rounded-xl p-2 text-white font-black text-xs tabular-nums" />
                      </div>
                    </div>

                    {/* Flowing Temp Drop + Freeze Time */}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-white/5 border border-white/10 rounded-xl p-3">
                        <span className="text-[10px] font-black uppercase text-slate-400 block">Flowing Outlet ΔT</span>
                        <span className="text-sm font-black text-white tabular-nums">
                          {settings.unitSystem === 'imperial'
                            ? `${flowingResult.outletTempF.toFixed(1)}°F (Δ${flowingResult.tempDropF.toFixed(2)}°F)`
                            : `${fToC(flowingResult.outletTempF).toFixed(1)}°C (Δ${((flowingResult.tempDropF * 5) / 9).toFixed(2)}°C)`}
                        </span>
                      </div>
                      <div className="bg-white/5 border border-white/10 rounded-xl p-3">
                        <span className="text-[10px] font-black uppercase text-slate-400 flex items-center gap-1">
                          <Snowflake className="w-3 h-3 text-cyan-300" /> Freeze Time (Water)
                        </span>
                        <span className="text-sm font-black text-cyan-200 tabular-nums">
                          {freezeResult.applicable
                            ? `${freezeResult.hoursTo32F.toFixed(1)}h to 32°F`
                            : 'Ambient ≥ 32°F'}
                        </span>
                      </div>
                    </div>

                    {/* Dual-Layer Interface Temp */}
                    <div className="bg-white/5 border border-white/10 rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-black uppercase text-slate-200 flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-orange-400" /> Dual-Layer Interface Check
                        </span>
                        <button
                          type="button"
                          onClick={() => setUseDualLayer((v) => !v)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase ${useDualLayer ? 'bg-orange-600 text-white' : 'bg-slate-800 text-slate-400'}`}
                        >
                          {useDualLayer ? 'Active' : 'Enable'}
                        </button>
                      </div>
                      {useDualLayer && multiLayerThermal && (
                        <div className="space-y-2 pt-1">
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={outerMaterial}
                              onChange={(e) => setOuterMaterial(e.target.value)}
                              style={{ colorScheme: 'dark' }}
                              className="bg-slate-800 border border-white/10 rounded-lg p-2 text-white text-xs font-bold"
                            >
                              {INSULATION_TYPES.map((m) => (
                                <option key={m} value={m}>{m}</option>
                              ))}
                            </select>
                            <select
                              value={outerThk}
                              onChange={(e) => setOuterThk(parseFloat(e.target.value))}
                              style={{ colorScheme: 'dark' }}
                              className="bg-slate-800 border border-white/10 rounded-lg p-2 text-white text-xs font-bold"
                            >
                              {THICKNESS_STEPS.map((st) => (
                                <option key={st} value={st}>{formatThicknessDisplay(st, settings.unitSystem, settings.imperialDisplay)}</option>
                              ))}
                            </select>
                          </div>
                          <div className={`p-2.5 rounded-xl text-xs font-black flex items-center justify-between ${multiLayerThermal.interfaceTempOk ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'}`}>
                            <span>
                              Interface:{' '}
                              {settings.unitSystem === 'imperial'
                                ? `${multiLayerThermal.interfaceTempF.toFixed(1)}°F`
                                : `${fToC(multiLayerThermal.interfaceTempF).toFixed(1)}°C`}
                            </span>
                            <span>
                              {multiLayerThermal.interfaceTempOk ? 'PASS' : `EXCEEDS ${multiLayerThermal.outerMaxServiceTempF}°F`}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* 1-Click Spec Matrix Table */}
              {showSpecMatrix && specMatrixRows.length > 0 && (
                <div className="bg-slate-950/90 border border-white/10 rounded-2xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase text-cyan-300">
                      ASTM C680 Min Thickness Matrix ({selectedMaterial})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const csv = buildSpecMatrixCsv(specMatrixRows, specMatrixTempsF, settings);
                        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `spec-matrix-${selectedMaterial.toLowerCase().replace(/\s+/g, '-')}.csv`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-cyan-600/30 border border-cyan-400/40 text-cyan-200 text-[10px] font-black uppercase flex items-center gap-1"
                    >
                      <Download className="w-3 h-3" /> CSV
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-[11px] tabular-nums">
                      <thead>
                        <tr className="text-slate-400 border-b border-white/10">
                          <th className="py-1.5 text-left font-black">Pipe</th>
                          {specMatrixTempsF.map((tf) => (
                            <th key={tf} className="py-1.5 text-right font-black">
                              {settings.unitSystem === 'imperial' ? `${tf}°F` : `${Math.round(fToC(tf))}°C`}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {specMatrixRows.map((row) => (
                          <tr key={row.nominal}>
                            <td className="py-1.5 font-black text-white">{formatNominalDisplay(row.nominal, settings.unitSystem)}</td>
                            {specMatrixTempsF.map((tf) => {
                              const cell = row.thicknessByTemp[tf];
                              return (
                                <td key={tf} className="py-1.5 text-right font-bold text-slate-200">
                                  {cell.exceedsMax ? '>6"' : formatThicknessDisplay(cell.minThickness, settings.unitSystem, settings.imperialDisplay)}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <button
                onClick={fetchAdvice}
                disabled={loading}
                className="w-full py-3.5 bg-indigo-600/80 hover:bg-indigo-600 text-white font-black rounded-2xl text-[11px] uppercase tracking-widest active:scale-95 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {loading ? 'Consulting Gemini...' : 'Optional AI Spec & Expansion Notes'}
              </button>
            </div>

            {advice && (
              <div className="grid gap-4 animate-in slide-in-from-bottom-4">
                <InfoCard title="AI Minimum Thickness" value={advice.recommendedThickness} icon={<Target className="text-cyan-500" />} />
                <InfoCard title="Jacket Material" value={advice.jacketingType} icon={<Shield className="text-indigo-500" />} />
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-2">
                  <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Expansion &amp; Engineering Logic</h4>
                  <p className="text-xs font-bold text-slate-700 leading-relaxed">{advice.expansionAdvice}</p>
                </div>
                {advice.safetyPrecautions && (
                  <div className="bg-rose-50 p-6 rounded-2xl border border-rose-200 space-y-2">
                    <div className="flex items-center gap-2 text-rose-600">
                      <ShieldAlert className="w-4 h-4" />
                      <h4 className="text-[11px] font-black uppercase tracking-widest">Safety Precautions</h4>
                    </div>
                    <p className="text-xs font-bold text-rose-900 leading-relaxed">{advice.safetyPrecautions}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'calc' && (
          <Suspense fallback={<div className="p-8 text-center text-xs font-bold text-slate-400">Loading Trade Calculator...</div>}>
            <TradeFractionCalcPanel />
          </Suspense>
        )}
        {activeTab === 'tape' && <Suspense fallback={<div className="p-8 text-center text-[11px] font-black uppercase tracking-widest text-slate-400">Loading Field Tool…</div>}><FieldTapePanel settings={settings} /></Suspense>}
        {activeTab === 'cam' && <Suspense fallback={<div className="p-8 text-center text-[11px] font-black uppercase tracking-widest text-slate-400">Loading Field Tool…</div>}><CameraMeasurePanel pipeSpecs={pipeSpecs} settings={settings} /></Suspense>}

        {activeTab === 'vision' && (
          <div className="space-y-5 animate-in fade-in duration-300">
            <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />

            <div className="flex bg-white p-1 rounded-2xl border border-slate-200 shadow-sm">
              <button
                type="button"
                onClick={() => setScanMode('dataplate')}
                className={`flex-1 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all ${
                  scanMode === 'dataplate' ? 'bg-indigo-600 text-white shadow' : 'text-slate-500'
                }`}
              >
                Data Plate → ASME Catalog
              </button>
              <button
                type="button"
                onClick={() => setScanMode('site')}
                className={`flex-1 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all ${
                  scanMode === 'site' ? 'bg-indigo-600 text-white shadow' : 'text-slate-500'
                }`}
              >
                Site Photo Inspector
              </button>
            </div>

            {isCapturing ? (
              <div className="bg-slate-950 rounded-2xl overflow-hidden shadow-2xl relative border border-slate-800 aspect-[3/4]">
                <video ref={videoRef} playsInline className="w-full h-full object-cover" />
                <canvas ref={canvasRef} className="hidden" />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-60 h-40 border-2 border-orange-400/70 rounded-2xl" />
                </div>
                <div className="absolute bottom-8 left-0 right-0 flex justify-center gap-6 px-10">
                  <button onClick={stopCamera} className="w-14 h-14 bg-white/15 backdrop-blur-xl rounded-full flex items-center justify-center text-white text-xl">✕</button>
                  <button onClick={captureAndAnalyze} disabled={loading} className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-2xl border-4 border-orange-500 active:scale-90 transition-all">
                    {loading ? <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent animate-spin rounded-full" /> : <div className="w-8 h-8 bg-rose-500 rounded-full" />}
                  </button>
                </div>
              </div>
            ) : scanMode === 'dataplate' ? (
              <div className="space-y-4">
                <div className="bg-slate-900 rounded-2xl p-6 text-white shadow-2xl space-y-4 border border-white/5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-black uppercase tracking-tight">Data-Plate Catalog Linker</h3>
                      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                        Snap valve/flange plate or enter specs manually
                      </p>
                    </div>
                    <ScanLine className="w-6 h-6 text-orange-400 shrink-0" />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      onClick={startCamera}
                      disabled={loading}
                      className="py-3.5 bg-orange-600 text-white rounded-2xl text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-2 active:scale-95 transition-all"
                    >
                      <Camera className="w-4 h-4" /> Scan Plate
                    </button>
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      disabled={loading}
                      className="py-3.5 bg-white/10 text-white rounded-2xl text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-2 active:scale-95 transition-all"
                    >
                      <Upload className="w-4 h-4" /> {loading ? 'Reading...' : 'Upload Photo'}
                    </button>
                  </div>

                  {/* Editable Plate Fields */}
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <div>
                      <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">Equip Tag #</label>
                      <input
                        value={plateRecord.tag || ''}
                        onChange={e => setPlateRecord({ ...plateRecord, tag: e.target.value })}
                        placeholder="e.g. V-104"
                        className="w-full bg-slate-800 border border-white/10 rounded-xl p-2.5 text-xs font-bold text-white outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">Manufacturer / Model</label>
                      <input
                        value={plateRecord.manufacturer || ''}
                        onChange={e => setPlateRecord({ ...plateRecord, manufacturer: e.target.value })}
                        placeholder="e.g. Velan / Crane"
                        className="w-full bg-slate-800 border border-white/10 rounded-xl p-2.5 text-xs font-bold text-white outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">NPS Size</label>
                      <select
                        value={plateRecord.nominal}
                        onChange={e => setPlateRecord({ ...plateRecord, nominal: e.target.value })}
                        style={{ colorScheme: 'dark' }}
                        className="w-full bg-slate-800 border border-white/10 rounded-xl p-2.5 text-xs font-bold text-white"
                      >
                        {PIPE_SIZES.filter(s => s.ips > 0).map(s => (
                          <option key={s.nominal} value={s.nominal}>{s.nominal}"</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">Class</label>
                      <select
                        value={plateRecord.pressureClass}
                        onChange={e => setPlateRecord({ ...plateRecord, pressureClass: parseInt(e.target.value, 10) as PressureClass })}
                        style={{ colorScheme: 'dark' }}
                        className="w-full bg-slate-800 border border-white/10 rounded-xl p-2.5 text-xs font-bold text-white"
                      >
                        <option value={150}>150#</option>
                        <option value={300}>300#</option>
                        <option value={600}>600#</option>
                        <option value={900}>900#</option>
                        <option value={1500}>1500#</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">Insul (in)</label>
                      <select
                        value={plateInsulThk}
                        onChange={e => setPlateInsulThk(parseFloat(e.target.value))}
                        style={{ colorScheme: 'dark' }}
                        className="w-full bg-slate-800 border border-white/10 rounded-xl p-2.5 text-xs font-bold text-white"
                      >
                        {THICKNESS_STEPS.map(t => (
                          <option key={t} value={t}>{t}"</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="col-span-2">
                      <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">Component Type</label>
                      <select
                        value={plateRecord.componentType}
                        onChange={e => setPlateRecord({ ...plateRecord, componentType: e.target.value as CatalogComponentType })}
                        style={{ colorScheme: 'dark' }}
                        className="w-full bg-slate-800 border border-white/10 rounded-xl p-2.5 text-xs font-bold text-white"
                      >
                        {(Object.keys(COMPONENT_LABELS) as CatalogComponentType[]).map(k => (
                          <option key={k} value={k}>{COMPONENT_LABELS[k]}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">Body Mat.</label>
                      <input
                        value={plateRecord.bodyMaterial || ''}
                        onChange={e => setPlateRecord({ ...plateRecord, bodyMaterial: e.target.value.toUpperCase() })}
                        placeholder="WCB / CF8M"
                        className="w-full bg-slate-800 border border-white/10 rounded-xl p-2.5 text-xs font-bold text-white uppercase outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Linked ASME Catalog Match Card */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-black text-emerald-600 uppercase tracking-widest flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Linked Catalog Match
                      </span>
                      <h4 className="text-sm font-black text-slate-900 uppercase mt-0.5">{catalogMatch.standardRef}</h4>
                    </div>
                    <span className="px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-700 text-[11px] font-black">
                      {catalogMatch.nominal}" {catalogMatch.pressureClass}#
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                      <span className="text-[11px] font-black text-slate-400 uppercase block">Flange / Housing OD</span>
                      <span className="text-base font-black text-slate-900 tabular-nums">{catalogMatch.flangeOD.toFixed(2)}"</span>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                      <span className="text-[11px] font-black text-slate-400 uppercase block">Face-to-Face</span>
                      <span className="text-base font-black text-slate-900 tabular-nums">{catalogMatch.faceToFace.toFixed(2)}"</span>
                    </div>
                    <div className="bg-indigo-50/60 p-3 rounded-2xl border border-indigo-100">
                      <span className="text-[11px] font-black text-indigo-600 uppercase block">Box Wrapper Cut</span>
                      <span className="text-base font-black text-indigo-900 tabular-nums">
                        {catalogMatch.wrapperStretchout.toFixed(2)}" × {catalogMatch.boxLength.toFixed(2)}"
                      </span>
                    </div>
                    <div className="bg-orange-50/70 p-3 rounded-2xl border border-orange-100">
                      <span className="text-[11px] font-black text-orange-600 uppercase block">2-PC End-Disc Ø</span>
                      <span className="text-base font-black text-orange-900 tabular-nums">
                        {catalogMatch.endDiscCutOD.toFixed(2)}" (Hole {catalogMatch.pipeJacketOD.toFixed(2)}")
                      </span>
                    </div>
                    {catalogMatch.hasBonnet && (
                      <div className="bg-emerald-50/70 p-3 rounded-2xl border border-emerald-100">
                        <span className="text-[11px] font-black text-emerald-700 uppercase block">Bonnet H / Stem Cutout</span>
                        <span className="text-sm font-black text-emerald-900 tabular-nums">
                          {catalogMatch.bonnetHeight.toFixed(2)}" H • {catalogMatch.stemCutoutDiameter > 0 ? `${catalogMatch.stemCutoutDiameter.toFixed(2)}" Ø` : 'Closed Cap'}
                        </span>
                        <span className="text-[11px] font-bold text-emerald-600 uppercase block mt-0.5">{catalogMatch.bonnetNote}</span>
                      </div>
                    )}
                    <div className={`bg-slate-900 text-white p-3 rounded-2xl ${catalogMatch.hasBonnet ? '' : 'col-span-2'}`}>
                      <span className="text-[11px] font-black text-slate-400 uppercase block">Removable Blanket &amp; Straps</span>
                      <span className="text-sm font-black text-white tabular-nums">
                        {catalogMatch.totalBlanketAreaSqFt.toFixed(2)} sq ft • {catalogMatch.dRingStraps} D-Ring Straps
                      </span>
                    </div>
                  </div>

                  {/* ASME B16.34 Body Material -> C680 Thermal Pre-Fill */}
                  <div className={`p-3.5 rounded-2xl border space-y-2 ${
                    materialRating.coldServiceFlag
                      ? 'bg-cyan-50/80 border-cyan-200'
                      : materialRating.highTempFlag
                      ? 'bg-amber-50/80 border-amber-200'
                      : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-black uppercase tracking-widest text-slate-500 block">
                          ASME B16.34 Material Rating · Max {materialRating.maxTempF}°F
                        </span>
                        <span className="text-xs font-black text-slate-900">{materialRating.gradeLabel}</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleSendPlateToThermal}
                        className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-[11px] font-black uppercase tracking-wider flex items-center gap-1 shrink-0 active:scale-95 transition-all"
                      >
                        <Zap className="w-3 h-3 text-amber-400" /> C680 Thermal
                      </button>
                    </div>
                    <p className="text-[11px] font-bold text-slate-600 leading-snug">
                      {materialRating.serviceNote} (Default: {materialRating.suggestedServiceTempF}°F · {materialRating.recommendedInsulation})
                    </p>
                  </div>

                  {platePhotoDataUrl && (
                    <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-2xl p-2.5">
                      <img src={platePhotoDataUrl} alt="Scanned data plate" className="w-14 h-14 object-cover rounded-xl border border-slate-300 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <span className="text-[11px] font-black text-emerald-600 uppercase block">Offline Photo Attached</span>
                        <span className="text-[11px] font-bold text-slate-500 block truncate">Will save to IndexedDB &amp; print on Shop Cut Card</span>
                      </div>
                      <button type="button" onClick={() => setPlatePhotoDataUrl(null)} className="text-[11px] font-black text-rose-500 uppercase px-2 py-1">Clear</button>
                    </div>
                  )}

                  {catalogMatch.sideLegLength > 0 && (
                    <div className="bg-cyan-50/70 p-3 rounded-2xl border border-cyan-100 flex items-center justify-between">
                      <span className="text-[11px] font-black text-cyan-700 uppercase">Y-Strainer 45° Screen Leg</span>
                      <span className="text-xs font-black text-cyan-900 tabular-nums">
                        {catalogMatch.sideLegLength.toFixed(2)}" L × {catalogMatch.sideLegOD.toFixed(2)}" Ø
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2">
                    {onOpenInDrafting && (
                      <button
                        type="button"
                        onClick={handleOpenPlateInDrafting}
                        className="py-3 bg-indigo-600 text-white rounded-2xl text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1 active:scale-95 transition-all shadow"
                      >
                        <Scissors className="w-3.5 h-3.5" /> Draft
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleAddToWalkdownQueue}
                      className="py-3 bg-orange-600 text-white rounded-2xl text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1 active:scale-95 transition-all shadow"
                    >
                      <Plus className="w-3.5 h-3.5" /> Queue Tag
                    </button>
                    {onSaveToProject && activeProject && (
                      <button
                        type="button"
                        onClick={handleLogPlateToProject}
                        className="py-3 bg-slate-900 text-white rounded-2xl text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1 active:scale-95 transition-all shadow"
                      >
                        <Save className="w-3.5 h-3.5 text-emerald-400" /> Log Tag
                      </button>
                    )}
                  </div>
                </div>

                {/* Rapid Rack Walkdown Queue */}
                {walkdownQueue.length > 0 && (
                  <div className="bg-slate-900 rounded-2xl p-5 text-white shadow-xl space-y-3 border border-white/10">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <ListChecks className="w-4 h-4 text-orange-400" />
                        <h4 className="text-[11px] font-black uppercase tracking-widest">
                          Rack Walkdown Queue ({walkdownQueue.length} Tags)
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => setWalkdownQueue([])}
                        className="text-[11px] font-black text-slate-400 hover:text-rose-400 uppercase"
                      >
                        Clear
                      </button>
                    </div>
                    <div className="divide-y divide-white/10">
                      {walkdownQueue.map((entry) => {
                        const m = matchCatalogFromDataPlate(entry.plateRecord, entry.insulThk);
                        return (
                          <div key={entry.id} className="py-2.5 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              {entry.photoDataUrl && (
                                <img src={entry.photoDataUrl} alt="" className="w-9 h-9 rounded-lg object-cover border border-white/20 shrink-0" />
                              )}
                              <div className="min-w-0">
                                <span className="text-xs font-black uppercase block truncate">
                                  {entry.plateRecord.tag} · {m.nominal}" {m.pressureClass}# {m.componentLabel}
                                </span>
                                <span className="text-[11px] font-bold text-slate-400 uppercase">
                                  {m.totalBlanketAreaSqFt.toFixed(1)} ft² • {m.dRingStraps} Straps
                                </span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setWalkdownQueue(prev => prev.filter(q => q.id !== entry.id))}
                              className="w-8 h-8 rounded-xl bg-white/10 text-rose-400 flex items-center justify-center shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                    {activeProject && (
                      <button
                        type="button"
                        onClick={handleLogWalkdownBatch}
                        className="w-full py-3.5 bg-emerald-500 text-slate-950 rounded-2xl text-[11px] font-black uppercase tracking-widest flex items-center justify-center gap-2 active:scale-95 transition-all"
                      >
                        <Save className="w-4 h-4" /> Log All {walkdownQueue.length} Tags to {activeProject.name}
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-slate-950 rounded-2xl overflow-hidden shadow-2xl relative border border-slate-800">
                {!visualAdvice ? (
                  <div className="p-10 text-center space-y-5">
                    <div className="w-20 h-20 bg-indigo-600 rounded-2xl mx-auto flex items-center justify-center shadow-2xl">
                      <Camera className="w-10 h-10 text-white" />
                    </div>
                    <h3 className="text-xl font-black text-white uppercase tracking-tight">Field Visual Scan</h3>
                    <p className="text-slate-500 text-xs font-bold uppercase tracking-widest leading-relaxed px-4">Identify insulation systems and receive take-off recommendations from a site photo.</p>
                    <button onClick={startCamera} disabled={loading} className="w-full py-5 bg-white text-slate-900 font-black rounded-3xl text-[11px] uppercase tracking-widest active:scale-95 transition-all">Launch Camera</button>
                    <button onClick={() => fileInputRef.current?.click()} disabled={loading} className="w-full py-4 bg-white/10 text-white font-black rounded-3xl text-[11px] uppercase tracking-widest flex items-center justify-center gap-2 active:scale-95 transition-all">
                      <Upload className="w-4 h-4" /> {loading ? 'Analyzing Photo...' : 'Upload From Gallery'}
                    </button>
                  </div>
                ) : (
                  <div className="p-8 space-y-6 animate-in fade-in duration-500">
                    <div className="flex justify-between items-center">
                      <h4 className="text-[11px] font-black text-indigo-400 uppercase tracking-widest">Site Analysis Complete</h4>
                      <button onClick={() => setVisualAdvice(null)} className="text-slate-500 font-black text-[11px] uppercase">Reset</button>
                    </div>
                    <div className="space-y-5">
                      <div className="flex flex-wrap gap-2">
                        {(visualAdvice.identifiedSystems || []).map((s: string, i: number) => (
                          <span key={i} className="px-4 py-2 bg-indigo-600/20 text-indigo-400 text-[11px] font-black rounded-xl border border-indigo-500/20 uppercase">{s}</span>
                        ))}
                      </div>
                      {visualAdvice.observations && (
                        <p className="text-xs font-semibold text-slate-300 leading-relaxed">{visualAdvice.observations}</p>
                      )}
                      <div className="space-y-3">
                        <h5 className="text-[11px] font-black text-slate-500 uppercase tracking-widest">Recommendations</h5>
                        <ul className="space-y-2">
                          {(visualAdvice.recommendations || []).map((r: string, i: number) => (
                            <li key={i} className="text-[11px] font-bold text-slate-300 leading-snug">• {r}</li>
                          ))}
                        </ul>
                      </div>
                      {visualAdvice.safetyWarnings?.[0] && (
                        <div className="bg-rose-500/10 border border-rose-500/20 p-5 rounded-3xl">
                          <p className="text-[11px] font-black text-rose-400 leading-relaxed">{visualAdvice.safetyWarnings[0]}</p>
                        </div>
                      )}
                    </div>
                    <button onClick={() => setVisualAdvice(null)} className="w-full py-5 bg-indigo-600 text-white font-black rounded-3xl text-[11px] uppercase tracking-widest shadow-xl">Scan Another Unit</button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'receiving' && (
          <Suspense fallback={<div className="p-8 text-center text-[11px] font-black uppercase tracking-widest text-slate-400">Loading Field Tool…</div>}><MaterialReceivingPanel
            activeProject={activeProject}
            onAddManifestEntry={onAddManifestEntry}
            onGuideUpdated={() => setMaterialsGuide(loadMaterialsGuide())}
          /></Suspense>
        )}

        {activeTab === 'labor' && (
          <div className="space-y-6 animate-in fade-in duration-500">
            <div className="bg-slate-900 rounded-2xl p-8 text-white shadow-xl space-y-6">
              <h3 className="text-xl font-black uppercase tracking-tight">Labor Estimator</h3>
              <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Input project take-off (e.g. 500ft of 8" pipe, 20 elbows) for a man-hour breakdown.</p>
              <textarea
                value={laborInput}
                onChange={e => setLaborInput(e.target.value)}
                className="w-full h-32 bg-slate-800 border border-slate-700 rounded-2xl p-4 text-white font-bold text-sm outline-none resize-none focus:ring-2 focus:ring-indigo-500"
                placeholder="List project quantities..."
              />
              <button onClick={fetchLaborEstimation} disabled={loading || !laborInput.trim()} className="w-full py-5 bg-indigo-600 text-white font-black rounded-2xl text-[11px] uppercase tracking-widest shadow-xl active:scale-95 disabled:opacity-50 transition-all">
                {loading ? 'Calculating Man-Hours...' : 'Generate Estimate'}
              </button>
            </div>

            {laborData && (
              <div className="space-y-4 animate-in slide-in-from-bottom-4">
                <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm flex justify-between items-center">
                  <div>
                    <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Total Labor Estimate</h4>
                    <p className="text-3xl font-black text-slate-900">{laborData.totalHours} <small className="text-xs font-bold text-slate-400 uppercase">hrs</small></p>
                  </div>
                  <span className="px-3 py-1 bg-indigo-50 text-indigo-600 rounded-full text-[11px] font-black uppercase">{laborData.complexityRating} Complexity</span>
                </div>
                <div className="space-y-3">
                  {(laborData.breakdown || []).map((item: any, i: number) => (
                    <div key={i} className="bg-white p-6 rounded-2xl border border-slate-200 flex justify-between items-center">
                      <div className="flex-1 pr-4">
                        <h5 className="text-[11px] font-black text-slate-900 uppercase tracking-tight">{item.category}</h5>
                        <p className="text-[11px] font-bold text-slate-500 mt-1">{item.notes}</p>
                      </div>
                      <span className="text-lg font-black text-indigo-600">{item.hours}h</span>
                    </div>
                  ))}
                </div>
                <div className="p-6 bg-indigo-50 rounded-3xl border border-indigo-100">
                  <h5 className="text-[11px] font-black text-indigo-600 uppercase tracking-widest mb-2">Crew Recommendation</h5>
                  <p className="text-xs font-bold text-indigo-800 leading-relaxed">{laborData.crewRecommendation}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'library' && (
          <Suspense fallback={<div className="p-8 text-center text-[11px] font-black uppercase tracking-widest text-slate-400">Loading Field Tool…</div>}><TradeLibraryPanel
            materialsGuide={materialsGuide}
            libQuery={libQuery}
            setLibQuery={setLibQuery}
            libResponse={libResponse}
            loading={loading}
            onAiLibrarySearch={handleLibrarySearch}
          /></Suspense>
        )}
      </div>
    </div>
  );
};

const InfoCard = ({ title, value, icon }: any) => (
  <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-5">
    <div className="w-14 h-14 bg-slate-50 rounded-2xl flex items-center justify-center text-xl shadow-inner">{icon}</div>
    <div>
      <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-widest">{title}</h4>
      <p className="text-base font-black text-slate-900">{value}</p>
    </div>
  </div>
);

export default AdvancedTools;
