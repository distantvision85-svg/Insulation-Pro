import NumericInput from '../../components/NumericInput';
import ZoomableSvgBox from '../../components/ZoomableSvgBox';
import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  SubTab,
  InsulationData,
  CalculationResult,
  Project,
  SavedItem,
  GlobalPipeSpecs,
  AppSettings
} from '../../types';
import SubTabNav from '../../components/SubTabNav';
import { DEFAULT_SPEC_PRESETS, PIPE_SYSTEMS, INSULATION_TYPES, JACKET_TYPES, PIPE_SIZES } from '../../constants';
import { getTakeOffSizing } from '../../utils/fittingSizing';
import { resolveInsulationOuterOD, FITTING_EQUIV_FT, computeHardwareTally } from '../../utils/pipingCatalog';
import { buildAutoTakeOffName } from '../../utils/projectBom';
import { loadSpecPresets, IndustrialSpecPreset } from '../../utils/specPresets';
import { buildTakeOffCutListText } from '../../utils/patternExport';
import { parseVoiceTakeOff } from '../../utils/voiceParser';
import { formatLength, formatNominalDisplay, formatResultValue, formatThicknessDisplay, FT_TO_M, getUnitReadoutMode, UNIT_MODE_OPTIONS, unitSettingsForMode, formatLapOption, getLapOptions } from '../../utils/units';
import { useWakeLock } from '../../hooks/useWakeLock';
import {
  Scroll,
  PackageCheck,
  Plus,
  Minus,
  Wrench,
  ChevronDown,
  Zap,
  RotateCcw,
  Pencil,
  Check,
  X,
  Mic,
  MicOff,
  Copy
} from 'lucide-react';

interface InsulationCalcProps {
  projects?: Project[];
  activeProject?: Project | null;
  onSave?: (projectId: string, item: Omit<SavedItem, 'id' | 'timestamp'>) => void;
  onSaveDraft?: (projectId: string, draft: Partial<InsulationData>) => void;
  editingItem?: { projectId: string; item: SavedItem } | null;
  onUpdateItem?: (projectId: string, itemId: string, item: Omit<SavedItem, 'id' | 'timestamp'>) => void;
  onCancelEdit?: () => void;
  pipeSpecs: GlobalPipeSpecs;
  onPipeSpecsChange: (specs: Partial<GlobalPipeSpecs>) => void;
  settings: AppSettings;
  onUpdateSettings?: (patch: Partial<AppSettings>) => void;
}

type DrawingView = 'section' | 'isometric' | 'pattern';

const THICKNESS_OPTIONS = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0];
const OVERLAP_OPTIONS = [1, 1.5, 2, 3];
const ROLL_WIDTHS = [36, 48];
const WASTE_OPTIONS = [0, 5, 10, 15];

const COMMON_FITTINGS = [
  { id: '90lr', label: '90° LR Elbow' },
  { id: '90sr', label: '90° SR Elbow' },
  { id: '45elbow', label: '45° Elbow' },
  { id: 'tee', label: 'Standard Tee' },
  { id: 'valve', label: 'Globe/Gate Valve' },
  { id: 'flange', label: 'Flange Pair' },
  { id: 'bevel', label: 'Bevel' },
  { id: 'endcap', label: 'End Cap' },
  { id: 'endcap2pc', label: '2-Pc End Cap' },
];

const emptyFittings = (): Record<string, number> =>
  COMMON_FITTINGS.reduce<Record<string, number>>((acc, f) => ({ ...acc, [f.id]: 0 }), {});

type LocalTakeOffData = Omit<InsulationData, 'pipeOD' | 'nominalSize' | 'pipeMaterial'>;

function buildInitialData(settings: AppSettings, project?: Project | null): LocalTakeOffData {
  const preset = project?.specPreset;
  const draft = project?.draftTakeOff;
  return {
    thickness: draft?.thickness ?? preset?.thickness ?? 1.5,
    length: draft?.length ?? 100,
    layerCount: draft?.layerCount ?? preset?.layerCount ?? 1,
    overlap: draft?.overlap ?? preset?.overlap ?? settings.defaultLap ?? 1.5,
    rollWidth: (draft?.rollWidth ?? preset?.rollWidth ?? 36) as 36 | 48,
    pipeSystem: draft?.pipeSystem ?? preset?.pipeSystem ?? PIPE_SYSTEMS[0],
    insulationType: draft?.insulationType ?? preset?.insulationType ?? INSULATION_TYPES[0],
    jacketType: draft?.jacketType ?? preset?.jacketType ?? JACKET_TYPES[0],
    lapLength: draft?.lapLength ?? preset?.overlap ?? settings.defaultLap ?? 1.5,
    hemLength: draft?.hemLength ?? 0.5,
    elbowRadius: draft?.elbowRadius ?? 'LR',
    customRadius: draft?.customRadius ?? 12,
    fittings: { ...emptyFittings(), ...(draft?.fittings || {}) },
    wastePercent: draft?.wastePercent ?? 10,
    useAstmStepped: draft?.useAstmStepped ?? true,
  };
}

const InsulationCalc: React.FC<InsulationCalcProps> = ({
  projects = [],
  activeProject = null,
  onSave,
  onSaveDraft,
  editingItem = null,
  onUpdateItem,
  onCancelEdit,
  pipeSpecs,
  onPipeSpecsChange,
  settings,
  onUpdateSettings
}) => {
  useWakeLock(settings.wakeLock !== false);
  const [activeSubTab, setActiveSubTab] = useState<SubTab>(SubTab.INPUT);
  const [drawingView, setDrawingView] = useState<DrawingView>('section');
  const [lapClock] = useState<number>(12);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [copiedCutList, setCopiedCutList] = useState(false);
  const [itemName, setItemName] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState(activeProject?.id || projects[0]?.id || '');
  const [draftSavedPulse, setDraftSavedPulse] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);
  const [showManualVoice, setShowManualVoice] = useState(false);
  const [manualVoiceText, setManualVoiceText] = useState('');
  const speechRecRef = useRef<any>(null);

  const specPresets = useMemo(() => loadSpecPresets(), []);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);

  const applyIndustrialPreset = (preset: IndustrialSpecPreset) => {
    setActivePresetId(preset.id);
    onPipeSpecsChange({ thickness: preset.thickness });
    setData(prev => ({
      ...prev,
      pipeSystem: preset.pipeSystem,
      insulationType: preset.insulationType,
      jacketType: preset.jacketType,
      thickness: preset.thickness,
      layerCount: preset.layerCount,
      rollWidth: preset.rollWidth,
      overlap: preset.overlap,
    }));
  };

  const applyVoiceTranscript = (transcript: string) => {
    const parsed = parseVoiceTakeOff(transcript);
    if (parsed.nominalSize) {
      onPipeSpecsChange({ nominal: parsed.nominalSize });
    }
    setData(prev => {
      const nextFittings = { ...prev.fittings };
      for (const [fid, qty] of Object.entries(parsed.fittings)) {
        nextFittings[fid] = (nextFittings[fid] || 0) + qty;
      }
      return {
        ...prev,
        thickness: parsed.thickness ?? prev.thickness,
        length: parsed.length ?? prev.length,
        fittings: nextFittings,
      };
    });
    setVoiceFeedback(
      parsed.summaryParts.length > 0
        ? `Heard: "${transcript}" → Applied ${parsed.summaryParts.join(', ')}`
        : `Heard: "${transcript}" (try: "6 inch, 1.5 thick, 45 feet, four 90s")`
    );
  };

  const toggleVoiceDictation = () => {
    if (isListening && speechRecRef.current) {
      speechRecRef.current.stop();
      setIsListening(false);
      return;
    }
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setShowManualVoice(prev => !prev);
      setVoiceFeedback('Browser mic API unavailable — type a quick take-off phrase below.');
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event: any) => {
      const text = event?.results?.[0]?.[0]?.transcript || '';
      if (text) applyVoiceTranscript(text);
    };
    rec.onerror = () => {
      setIsListening(false);
      setVoiceFeedback('Could not capture voice. Check microphone permission and try again.');
    };
    rec.onend = () => setIsListening(false);
    speechRecRef.current = rec;
    try {
      setIsListening(true);
      setVoiceFeedback('Listening… say size, thickness, feet, and fittings.');
      rec.start();
    } catch {
      setIsListening(false);
      setVoiceFeedback('Could not start microphone. Tap again or type a phrase below.');
    }
  };

  useEffect(() => {
    return () => {
      try {
        speechRecRef.current?.abort?.();
        speechRecRef.current?.stop?.();
      } catch {
        // Ignore mic cleanup errors
      }
    };
  }, []);

  const [data, setData] = useState<LocalTakeOffData>(() => buildInitialData(settings, activeProject));
  const lastLoadedProjectIdRef = useRef<string | null>(activeProject?.id || null);
  const lastPresetSigRef = useRef<string>(JSON.stringify(activeProject?.specPreset || {}));
  const lastEditIdRef = useRef<string | null>(null);

  // Sync target project when activeProject changes
  useEffect(() => {
    if (activeProject?.id) {
      setSelectedProjectId(activeProject.id);
    } else if (!selectedProjectId && projects[0]?.id) {
      setSelectedProjectId(projects[0].id);
    }
  }, [activeProject?.id, projects, selectedProjectId]);

  // Load saved item when entering in-place edit mode
  useEffect(() => {
    if (editingItem && editingItem.item.id !== lastEditIdRef.current) {
      lastEditIdRef.current = editingItem.item.id;
      const p = editingItem.item.parameters as Partial<InsulationData> | undefined;
      if (p) {
        setData({
          thickness: p.thickness ?? 1.5,
          length: p.length ?? 0,
          layerCount: p.layerCount ?? 1,
          overlap: p.overlap ?? settings.defaultLap ?? 1.5,
          rollWidth: (p.rollWidth ?? 36) as 36 | 48,
          pipeSystem: p.pipeSystem ?? PIPE_SYSTEMS[0],
          insulationType: p.insulationType ?? INSULATION_TYPES[0],
          jacketType: p.jacketType ?? JACKET_TYPES[0],
          lapLength: p.lapLength ?? p.overlap ?? settings.defaultLap ?? 1.5,
          hemLength: p.hemLength ?? 0.5,
          elbowRadius: p.elbowRadius ?? 'LR',
          customRadius: p.customRadius ?? 12,
          fittings: { ...emptyFittings(), ...(p.fittings || {}) },
        });
      }
      setItemName(editingItem.item.name);
      setActiveSubTab(SubTab.INPUT);
    } else if (!editingItem && lastEditIdRef.current) {
      lastEditIdRef.current = null;
      setItemName('');
    }
  }, [editingItem, settings.defaultLap]);

  // Restore project draft / preset when switching active project
  useEffect(() => {
    if (editingItem) return;
    const pid = activeProject?.id || null;
    if (pid && pid !== lastLoadedProjectIdRef.current) {
      lastLoadedProjectIdRef.current = pid;
      lastPresetSigRef.current = JSON.stringify(activeProject?.specPreset || {});
      setData(buildInitialData(settings, activeProject));
      if (activeProject?.draftTakeOff?.nominalSize) {
        onPipeSpecsChange({ nominal: activeProject.draftTakeOff.nominalSize });
      }
    }
  }, [activeProject, editingItem, settings, onPipeSpecsChange]);

  // Apply updated project specPreset immediately if user changes preset on the active job
  useEffect(() => {
    if (editingItem || !activeProject?.specPreset) return;
    const sig = JSON.stringify(activeProject.specPreset);
    if (sig !== lastPresetSigRef.current) {
      lastPresetSigRef.current = sig;
      const preset = activeProject.specPreset;
      setData(prev => ({
        ...prev,
        pipeSystem: preset.pipeSystem ?? prev.pipeSystem,
        insulationType: preset.insulationType ?? prev.insulationType,
        jacketType: preset.jacketType ?? prev.jacketType,
        thickness: preset.thickness ?? prev.thickness,
        layerCount: preset.layerCount ?? prev.layerCount,
        rollWidth: preset.rollWidth ?? prev.rollWidth,
        overlap: preset.overlap ?? prev.overlap,
        lapLength: preset.overlap ?? prev.lapLength,
      }));
    }
  }, [activeProject?.specPreset, editingItem]);

  const fullData: InsulationData = {
    ...data,
    pipeOD: pipeSpecs.od,
    nominalSize: pipeSpecs.nominal,
    pipeMaterial: pipeSpecs.material
  };

  // Debounced auto-save of live working draft to active project
  useEffect(() => {
    if (editingItem || !activeProject?.id || !onSaveDraft) return;
    const timer = window.setTimeout(() => {
      onSaveDraft(activeProject.id, fullData);
      setDraftSavedPulse(true);
      window.setTimeout(() => setDraftSavedPulse(false), 1200);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [
    activeProject?.id,
    editingItem,
    data,
    pipeSpecs.nominal,
    pipeSpecs.od,
    pipeSpecs.material
  ]);

  const sizing = useMemo(
    () => getTakeOffSizing(fullData.nominalSize, fullData.thickness, fullData.layerCount, fullData.jacketType),
    [fullData.nominalSize, fullData.thickness, fullData.layerCount, fullData.jacketType]
  );

  const updateFittingCount = (id: string, delta: number) => {
    setData(prev => ({
      ...prev,
      fittings: {
        ...prev.fittings,
        [id]: Math.max(0, (prev.fittings?.[id] || 0) + delta)
      }
    }));
  };

  const totalFittings = useMemo(
    () => (Object.values(fullData.fittings || {}) as number[]).reduce((a, b) => a + b, 0),
    [fullData.fittings]
  );

  const odInfo = useMemo(
    () => resolveInsulationOuterOD(
      fullData.nominalSize,
      fullData.pipeOD,
      fullData.thickness,
      fullData.layerCount,
      fullData.insulationType,
      fullData.useAstmStepped !== false
    ),
    [fullData.nominalSize, fullData.pipeOD, fullData.thickness, fullData.layerCount, fullData.insulationType, fullData.useAstmStepped]
  );

  const fittingEquivFt = useMemo(() => {
    let eq = 0;
    for (const [id, qty] of Object.entries(fullData.fittings || {})) {
      eq += (Number(qty) || 0) * (FITTING_EQUIV_FT[id] ?? 1.0);
    }
    return eq;
  }, [fullData.fittings]);

  const results = useMemo<CalculationResult[]>(() => {
    const gauge = settings.jacketGauge ?? 0.016;
    const jacketOD = odInfo.outerOD;
    const circumference = Math.PI * jacketOD;
    // Include sheet-metal bend/thickness stretchout allowance (approx 6x gauge)
    const cutLength = circumference + fullData.overlap + (gauge * 6);
    const wasteMult = 1 + ((fullData.wastePercent ?? 10) / 100);
    const effectiveRunFt = (fullData.length + fittingEquivFt) * wasteMult;
    const netSurfaceArea = (circumference * effectiveRunFt) / 12;

    const endLap = fullData.lapLength ?? settings.defaultLap ?? 1.5;
    const effectiveWidth = Math.max(0.5, (fullData.rollWidth - endLap) / 12);
    const piecesNeeded = effectiveRunFt > 0 ? Math.ceil(effectiveRunFt / effectiveWidth) : 0;
    const rollLinearFeet = (piecesNeeded * cutLength) / 12;
    const rolls100Ft = rollLinearFeet / 100;
    const hw = computeHardwareTally(effectiveRunFt, jacketOD, piecesNeeded, 12);

    return [
      { label: odInfo.isAstmStepped ? 'Jacket OD (ASTM C585)' : 'Jacket OD', value: jacketOD.toFixed(settings.precision), unit: 'in' },
      { label: 'Jacket Size', value: sizing.jacketSize, unit: sizing.jacketStandard },
      { label: 'Circumference', value: circumference.toFixed(settings.precision), unit: 'in' },
      { label: 'Fabrication Cut', value: cutLength.toFixed(settings.precision), unit: 'in' },
      { label: 'Fitting Equiv. Run', value: fittingEquivFt.toFixed(1), unit: 'equiv ft' },
      { label: 'Net Surface Area', value: netSurfaceArea.toFixed(2), unit: 'sq ft' },
      { label: '3-ft Sheets Req.', value: piecesNeeded, unit: 'sheets' },
      { label: 'Roll Lin. Ft', value: rollLinearFeet.toFixed(1), unit: 'lin ft' },
      { label: `${fullData.rollWidth}"×100' Rolls`, value: rolls100Ft.toFixed(2), unit: 'rolls' },
      { label: 'Banding Stock', value: hw.bandLinearFt.toFixed(1), unit: 'lin ft' },
      { label: 'Wing Seals', value: hw.wingSeals, unit: 'pcs' },
      { label: 'Sheet Metal Screws', value: hw.screwsCount, unit: 'pcs' },
      { label: 'Counted Fittings', value: totalFittings, unit: 'pcs' }
    ];
  }, [fullData, odInfo, fittingEquivFt, settings.precision, settings.jacketGauge, settings.defaultLap, totalFittings, sizing]);

  const targetProjectId = activeProject?.id || selectedProjectId;
  const targetProjectName = activeProject?.name || projects.find(p => p.id === targetProjectId)?.name || 'Active Job';
  const autoName = buildAutoTakeOffName(fullData, totalFittings);

  const handleQuickLog = (resetForNextLine: boolean) => {
    if (editingItem && onUpdateItem) {
      onUpdateItem(editingItem.projectId, editingItem.item.id, {
        name: itemName.trim() || autoName,
        type: 'insulation',
        parameters: fullData,
        results
      });
      return;
    }
    if (!onSave || !targetProjectId) return;
    onSave(targetProjectId, {
      name: autoName,
      type: 'insulation',
      parameters: fullData,
      results
    });
    if (resetForNextLine) {
      setData(prev => ({
        ...prev,
        length: 0,
        fittings: emptyFittings(),
      }));
    }
  };

  const handleCustomSave = () => {
    const finalName = itemName.trim() || autoName;
    if (editingItem && onUpdateItem) {
      onUpdateItem(editingItem.projectId, editingItem.item.id, {
        name: finalName,
        type: 'insulation',
        parameters: fullData,
        results
      });
      setShowSaveDialog(false);
      return;
    }
    if (onSave && selectedProjectId) {
      onSave(selectedProjectId, {
        name: finalName,
        type: 'insulation',
        parameters: fullData,
        results
      });
      setShowSaveDialog(false);
      setItemName('');
    }
  };

  const renderQuickActionBar = () => {
    if (editingItem) {
      return (
        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={() => handleQuickLog(false)}
            className="flex-1 bg-emerald-600 text-white font-black py-4 rounded-2xl flex items-center justify-center gap-2 shadow-lg active:scale-95 transition-all text-[11px] uppercase tracking-widest"
          >
            <Check className="w-4 h-4" /> Update Saved Run
          </button>
          <button
            type="button"
            onClick={() => {
              setItemName(editingItem.item.name);
              setShowSaveDialog(true);
            }}
            title="Rename saved run"
            className="px-4 bg-white border border-slate-200 text-slate-600 rounded-2xl flex items-center justify-center active:scale-95 transition-all"
          >
            <Pencil className="w-4 h-4" />
          </button>
        </div>
      );
    }

    return (
      <div className="space-y-2 pt-2">
        <div className="flex gap-2">
          <button
            type="button"
            disabled={!targetProjectId}
            onClick={() => handleQuickLog(false)}
            className="flex-1 bg-indigo-600 text-white font-black py-4 px-3 rounded-2xl flex items-center justify-center gap-2 shadow-lg active:scale-95 disabled:opacity-40 transition-all text-[11px] uppercase tracking-wider"
          >
            <Zap className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="truncate">Log to {targetProjectName}</span>
          </button>
          <button
            type="button"
            disabled={!targetProjectId}
            onClick={() => {
              setItemName(autoName);
              setShowSaveDialog(true);
            }}
            title="Custom Name / Pick Job"
            className="px-4 bg-white border border-slate-200 text-slate-600 rounded-2xl flex items-center justify-center active:scale-95 disabled:opacity-40 transition-all shadow-sm"
          >
            <Pencil className="w-4 h-4" />
          </button>
        </div>
        <button
          type="button"
          disabled={!targetProjectId}
          onClick={() => handleQuickLog(true)}
          className="w-full bg-slate-900 text-white font-black py-3.5 px-4 rounded-2xl flex items-center justify-center gap-2 shadow active:scale-95 disabled:opacity-40 transition-all text-[11px] uppercase tracking-widest"
        >
          <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
          Log &amp; Reset For Next Line (Keep Spec)
        </button>
      </div>
    );
  };

  const renderContent = () => {
    switch (activeSubTab) {
      case SubTab.INPUT:
        return (
          <div className="p-4 space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300 pb-6">
            {/* 1-Tap Industrial Spec Presets */}
            <section className="space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest">1-Tap Plant Spec Presets</span>
                {activePresetId && (
                  <span className="text-[11px] font-black text-emerald-600 uppercase tracking-wider">Spec Synced</span>
                )}
              </div>
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {specPresets.map(preset => {
                  const isActive = activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyIndustrialPreset(preset)}
                      className={`flex-none px-3 py-2 rounded-2xl border text-left transition-all active:scale-95 ${
                        isActive
                          ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-orange-300'
                      }`}
                    >
                      <div className="text-[11px] font-black uppercase tracking-tight leading-none">{preset.name}</div>
                      <div className={`text-[11px] font-bold mt-1 ${isActive ? 'text-orange-300' : 'text-slate-400'}`}>
                        {preset.thickness}&quot; {preset.insulationType.split(' ')[0]} · {preset.badge}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2 px-1">
                <div>
                  <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">System &amp; Piping</h3>
                  {activeProject && !editingItem && (
                    <span className={`text-[11px] font-black uppercase tracking-wider block transition-opacity ${draftSavedPulse ? 'text-emerald-600 opacity-100' : 'text-slate-400 opacity-75'}`}>
                      {draftSavedPulse ? 'Draft Auto-Saved ✓' : `Auto-Draft: ${activeProject.name}`}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  {onUpdateSettings && (
                    <button
                      type="button"
                      onClick={() => {
                        const cur = getUnitReadoutMode(settings);
                        const idx = UNIT_MODE_OPTIONS.findIndex(o => o.id === cur);
                        const next = UNIT_MODE_OPTIONS[(idx + 1) % UNIT_MODE_OPTIONS.length];
                        onUpdateSettings(unitSettingsForMode(next.id));
                      }}
                      className="px-2.5 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider bg-slate-200 text-slate-700 hover:bg-slate-300 active:scale-95 transition-all"
                      title="Tap to switch Fractional / Decimal / Metric / SI"
                    >
                      {UNIT_MODE_OPTIONS.find(o => o.id === getUnitReadoutMode(settings))?.shortLabel}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={toggleVoiceDictation}
                    className={`px-3 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm active:scale-95 transition-all ${
                      isListening ? 'bg-rose-600 text-white animate-pulse' : 'bg-slate-900 text-white'
                    }`}
                  >
                    {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-orange-400" />}
                    {isListening ? 'Stop Mic' : 'Voice Take-Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowManualVoice(prev => !prev)}
                    title="Type quick take-off phrase"
                    className={`px-2.5 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider border active:scale-95 transition-all ${
                      showManualVoice ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    Type
                  </button>
                </div>
              </div>
              {showManualVoice && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!manualVoiceText.trim()) return;
                    applyVoiceTranscript(manualVoiceText.trim());
                    setManualVoiceText('');
                    setShowManualVoice(false);
                  }}
                  className="bg-slate-900 p-3 rounded-2xl border border-slate-800 flex items-center gap-2 shadow-sm"
                >
                  <input
                    type="text"
                    value={manualVoiceText}
                    onChange={(e) => setManualVoiceText(e.target.value)}
                    placeholder='e.g. 6 inch, 1.5 thick, 45 feet, four 90s, two tees'
                    className="flex-1 bg-slate-800 text-white placeholder-slate-400 text-xs font-bold px-3 py-2 rounded-xl outline-none border border-slate-700 focus:border-orange-500"
                    autoFocus
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-xl bg-orange-600 text-white text-[11px] font-black uppercase tracking-wider active:scale-95 shrink-0"
                  >
                    Apply
                  </button>
                </form>
              )}
              {voiceFeedback && (
                <div className="bg-slate-900 text-emerald-300 px-4 py-2.5 rounded-2xl text-[11px] font-bold flex items-center justify-between gap-2">
                  <span>{voiceFeedback}</span>
                  <button type="button" onClick={() => setVoiceFeedback(null)} className="text-slate-400 hover:text-white"><X className="w-3.5 h-3.5" /></button>
                </div>
              )}
              <div className="bg-white p-5 rounded-3xl border border-slate-200 space-y-4 shadow-sm">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 px-1">Quick Spec Preset</label>
                  <select
                    value=""
                    onChange={(e) => {
                      const allPresets = [...DEFAULT_SPEC_PRESETS, ...(settings.specPresets || [])];
                      const chosen = allPresets.find(p => p.id === e.target.value);
                      if (!chosen) return;
                      setData({
                        ...data,
                        pipeSystem: chosen.pipeSystem,
                        insulationType: chosen.insulationType,
                        jacketType: chosen.jacketType,
                        thickness: chosen.thickness,
                        layerCount: chosen.layerCount,
                        rollWidth: chosen.rollWidth,
                        overlap: chosen.overlap,
                        lapLength: chosen.overlap,
                      });
                    }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-700 outline-none"
                  >
                    <option value="">Apply saved spec preset...</option>
                    {[...DEFAULT_SPEC_PRESETS, ...(settings.specPresets || [])].map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <SelectField label="Pipe System" value={data.pipeSystem} options={PIPE_SYSTEMS} onChange={(v: string) => setData({ ...data, pipeSystem: v })} />
                <div className="grid grid-cols-2 gap-4">
                  <SelectField
                    label={settings.unitSystem === 'imperial' ? 'Nominal NPS' : 'Nominal (DN)'}
                    value={pipeSpecs.nominal}
                    options={PIPE_SIZES.filter(s => s.ips > 0).map(s => s.nominal)}
                    displayMap={Object.fromEntries(PIPE_SIZES.filter(s => s.ips > 0).map(s => [s.nominal, formatNominalDisplay(s.nominal, settings.unitSystem)]))}
                    onChange={(v: string) => onPipeSpecsChange({ nominal: v })}
                  />
                  <div className="bg-indigo-50/30 p-3 rounded-2xl border border-indigo-100">
                    <label className="block text-[11px] font-bold text-indigo-600 uppercase tracking-widest mb-1.5 px-1">
                      {settings.unitSystem === 'imperial' ? 'Linear Footage' : 'Run Length (m)'}
                    </label>
                    <NumericInput
                      value={settings.unitSystem === 'imperial' ? data.length : Number((data.length * FT_TO_M).toFixed(2))}
                      min={0}
                      step={settings.unitSystem === 'imperial' ? 1 : 0.5}
                      ariaLabel={settings.unitSystem === 'imperial' ? 'Linear Footage' : 'Run Length (m)'}
                      onChange={(raw) => {
                        setData({
                          ...data,
                          length: settings.unitSystem === 'imperial' ? raw : Number((raw / FT_TO_M).toFixed(2))
                        });
                      }}
                      className="w-full bg-white border border-slate-200 rounded-xl p-2 font-bold text-slate-800 tabular-nums outline-none"
                    />
                  </div>
                </div>
              </div>
            </section>

            <section className="space-y-3">
              <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest px-1">Metal Jacketing Spec</h3>
              <div className="bg-white p-5 rounded-3xl border border-slate-200 space-y-4 shadow-sm">
                <div className="grid grid-cols-2 gap-4">
                  <SelectField label={settings.unitSystem === "imperial" ? "Thickness (in)" : "Thickness (mm)"} value={data.thickness} options={THICKNESS_OPTIONS} displayMap={Object.fromEntries(THICKNESS_OPTIONS.map(t => [String(t), formatThicknessDisplay(t, settings.unitSystem, settings.imperialDisplay)]))} onChange={(v: string) => setData({ ...data, thickness: parseFloat(v) })} />
                  <SelectField label="Roll Width" value={data.rollWidth} options={ROLL_WIDTHS} displayMap={{ "36": "36\" (Standard)", "48": "48\" (Wide)" }} onChange={(v: string) => setData({ ...data, rollWidth: parseInt(v, 10) as 36 | 48 })} />
                </div>
                <SelectField label="Insulation Material" value={data.insulationType} options={INSULATION_TYPES} onChange={(v: string) => setData({ ...data, insulationType: v })} />
                {odInfo.isAstmStepped && (
                  <p className="text-[11px] font-black text-emerald-600 uppercase tracking-wider px-1">
                    ✓ {odInfo.note} ({odInfo.outerOD.toFixed(2)}" OD)
                  </p>
                )}
                <SelectField label="Jacket Material" value={data.jacketType} options={JACKET_TYPES} onChange={(v: string) => setData({ ...data, jacketType: v })} />
                <div className="grid grid-cols-3 gap-3">
                  <SelectField label={settings.unitSystem === "imperial" ? "Lap (in)" : "Lap (mm)"} value={data.overlap} options={getLapOptions(settings, data.overlap)} displayMap={Object.fromEntries(getLapOptions(settings, data.overlap).map(l => [String(l), formatLapOption(l, settings.unitSystem, settings.imperialDisplay)]))} onChange={(v: string) => setData({ ...data, overlap: parseFloat(v), lapLength: parseFloat(v) })} />
                  <SelectField label="Layers" value={data.layerCount} options={[1, 2]} displayMap={{ "1": "1 Layer", "2": "2 Layers" }} onChange={(v: string) => setData({ ...data, layerCount: parseInt(v, 10) })} />
                  <SelectField label="Waste %" value={data.wastePercent ?? 10} options={WASTE_OPTIONS} displayMap={{ "0": "0%", "5": "5%", "10": "10%", "15": "15%" }} onChange={(v: string) => setData({ ...data, wastePercent: parseInt(v, 10) })} />
                </div>
              </div>
            </section>

            <div className="bg-slate-900 text-white px-4 py-3 rounded-2xl flex items-center justify-between gap-2 shadow-md">
              <div>
                <span className="block text-[11px] font-black uppercase tracking-widest text-slate-400">Live Jacket OD</span>
                <span className="text-xs font-black text-orange-400 tabular-nums">
                  {(() => {
                    const fmt = formatLength(odInfo.outerOD, settings.unitSystem, settings.precision, settings.imperialDisplay);
                    return `${fmt.value} ${fmt.unit}`;
                  })()}
                </span>
              </div>
              <div className="text-center">
                <span className="block text-[11px] font-black uppercase tracking-widest text-slate-400">Size #</span>
                <span className="text-xs font-black text-cyan-300 tabular-nums">{sizing.jacketSize || '—'}</span>
              </div>
              <div className="text-right">
                <span className="block text-[11px] font-black uppercase tracking-widest text-slate-400">Run</span>
                <span className="text-xs font-black text-emerald-300 tabular-nums">
                  {(() => {
                    const fmt = formatResultValue(data.length, 'lin ft', settings.unitSystem, settings.precision, settings.imperialDisplay);
                    return `${fmt.value} ${fmt.unit}`;
                  })()}
                </span>
              </div>
            </div>

            {renderQuickActionBar()}
            {/* Sticky Live Take-Off Readout */}
            <div className="sticky bottom-0 z-20 -mx-4 px-4 py-2.5 bg-slate-900/95 backdrop-blur-md border-t border-white/10 text-white flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div>
                  <span className="block text-[11px] text-slate-400 leading-none">Size #</span>
                  <span className="text-sm font-black text-cyan-300 tabular-nums">{sizing.jacketSize || '—'}</span>
                </div>
                {results[0] && (
                  <div>
                    <span className="block text-[11px] text-slate-400 leading-none">{results[0].label}</span>
                    <span className="text-sm font-black text-orange-400 tabular-nums">{results[0].value} {results[0].unit}</span>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveSubTab(SubTab.RESULTS)}
                  className="min-h-[44px] px-3 rounded-xl bg-slate-800 border border-white/15 text-xs font-bold text-white active:scale-95 transition-all"
                >
                  Results
                </button>
                {onSave && (
                  <button
                    type="button"
                    onClick={() => setShowSaveDialog(true)}
                    className="min-h-[44px] px-3.5 rounded-xl bg-orange-600 text-xs font-black text-white active:scale-95 transition-all"
                  >
                    Save
                  </button>
                )}
              </div>
            </div>
          </div>
        );

      case SubTab.GUIDE:
        return (
          <div className="p-4 space-y-4 animate-in fade-in duration-300 pb-6">
            <div className="bg-slate-900 text-white p-6 rounded-2xl flex items-center justify-between shadow-xl">
              <div className="flex items-center gap-3">
                <Wrench className="w-5 h-5 text-orange-400" />
                <div>
                  <h3 className="text-sm font-black uppercase tracking-tight">Field Fittings Tally</h3>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">{pipeSpecs.nominal}" NPS @ {data.thickness}" Thk</p>
                </div>
              </div>
              <span className="px-3 py-1.5 bg-orange-600 rounded-xl text-xs font-black tabular-nums">{totalFittings} PCS</span>
            </div>

            <div className="space-y-2.5">
              {COMMON_FITTINGS.map(fitting => {
                const count = data.fittings[fitting.id] || 0;
                const fitSize = sizing.fittings.find(f => f.id === fitting.id);
                return (
                  <div key={fitting.id} className="bg-white p-4 rounded-2xl border border-slate-200 flex items-center justify-between shadow-sm">
                    <div>
                      <span className="text-xs font-black text-slate-800 uppercase tracking-wide block">{fitting.label}</span>
                      {fitSize && (
                        <span className="text-[11px] font-bold text-indigo-600 uppercase tracking-wider">
                          Size {fitSize.sizeNumber} · {fitSize.standard}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => updateFittingCount(fitting.id, -1)}
                        className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center active:scale-90 transition-all"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="w-7 text-center text-sm font-black text-slate-900 tabular-nums">{count}</span>
                      <button
                        onClick={() => updateFittingCount(fitting.id, 1)}
                        className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center active:scale-90 transition-all"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {renderQuickActionBar()}
          </div>
        );

      case SubTab.RESULTS:
        return (
          <div className="p-4 space-y-4 animate-in fade-in duration-300 pb-6">
            <div className="grid grid-cols-1 gap-3">
              {results.map((res, i) => {
                const fmt = formatResultValue(res.value, res.unit, settings.unitSystem, settings.precision, settings.imperialDisplay);
                return (
                  <div key={i} className={`flex justify-between items-center bg-white p-5 rounded-3xl border border-slate-200 shadow-sm ${res.label.includes('Rolls') ? 'bg-indigo-50 border-indigo-200' : ''}`}>
                    <div className="flex items-center gap-2">
                      {res.label.includes('Rolls') && <Scroll className="w-4 h-4 text-indigo-600" />}
                      <span className="text-slate-500 font-bold uppercase text-[11px] tracking-widest">{res.label}</span>
                    </div>
                    <span className={`text-lg font-black ${res.label.includes('Rolls') ? 'text-indigo-600' : 'text-slate-900'}`}>
                      {fmt.value} <small className="text-slate-400 font-medium text-xs uppercase">{fmt.unit}</small>
                    </span>
                  </div>
                );
              })}
            </div>

            {settings.features?.sizingNumbers !== false && (
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between px-1">
                <div>
                  <h4 className="text-[11px] font-black uppercase tracking-widest text-slate-800">Jacket &amp; Fitting Sizing #s</h4>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    {pipeSpecs.nominal}" NPS × {sizing.effectiveThickness}" Total Insul
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-700 text-[11px] font-black uppercase tracking-wider">
                  {sizing.jacketStandard}
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                <div className="py-2.5 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-black text-slate-800 uppercase block">Straight Pipe Jacket</span>
                    <span className="text-[11px] font-bold text-slate-400 uppercase">Cut &amp; Roll · Fab Straps</span>
                  </div>
                  <span className="px-3 py-1 rounded-xl bg-indigo-600 text-white text-xs font-black tabular-nums">
                    {sizing.jacketSize}
                  </span>
                </div>

                {sizing.fittings.map(fit => {
                  const qty = data.fittings[fit.id] || 0;
                  return (
                    <div key={fit.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-black text-slate-800 uppercase block">{fit.label}</span>
                        <span className="text-[11px] font-bold text-slate-400 uppercase">{fit.standard}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {qty > 0 && (
                          <span className="px-2 py-0.5 rounded-lg bg-orange-100 text-orange-700 text-[11px] font-black tabular-nums">
                            ×{qty}
                          </span>
                        )}
                        <span className="px-3 py-1 rounded-xl bg-slate-100 text-slate-900 text-xs font-black tabular-nums">
                          {fit.sizeNumber}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            )}

            <div className="p-6 bg-slate-900 rounded-2xl text-white shadow-xl space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <PackageCheck className="w-4 h-4 text-emerald-400" />
                  <h4 className="text-[11px] font-black uppercase tracking-widest text-emerald-400">Procurement Summary</h4>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const fittingsList = Object.entries(data.fittings)
                      .filter(([, q]) => Number(q) > 0)
                      .map(([k, q]) => `${k}: ${q}`)
                      .join(', ');
                    const text = buildTakeOffCutListText(
                      `Line: ${autoName}`,
                      `Spec: ${pipeSpecs.nominal}" ${pipeSpecs.material} | ${sizing.effectiveThickness}" ${data.insulationType} (${data.layerCount}L) | ${data.jacketType} (${data.rollWidth}" Roll)`,
                      results,
                      settings,
                      fittingsList || undefined
                    );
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
                    } catch {}
                  }}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-widest flex items-center gap-1.5 active:scale-95 transition-all ${copiedCutList ? 'bg-emerald-500 text-white' : 'bg-white/10 hover:bg-white/20 text-slate-200'}`}
                >
                  {copiedCutList ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedCutList ? 'Copied' : 'Copy Cut List'}
                </button>
              </div>
              <p className="text-xs font-bold leading-relaxed opacity-80 uppercase">
                This system requires {results.find(r => r.label === 'Roll Lin. Ft')?.value} linear feet ({results.find(r => r.label.includes('Rolls'))?.value} rolls) of {data.rollWidth}" {data.jacketType} jacketing (Size {sizing.jacketSize}), {results.find(r => r.label === 'Net Surface Area')?.value} sq ft surface area, and {totalFittings} counted fittings.
              </p>
            </div>

            {renderQuickActionBar()}
          </div>
        );

      case SubTab.DRAWING: {
        const jacketOD = fullData.pipeOD + (fullData.thickness * 2 * fullData.layerCount);
        const cutLength = Math.PI * jacketOD + fullData.overlap;
        const cutFmt = formatResultValue(cutLength.toFixed(2), 'in', settings.unitSystem, 2, settings.imperialDisplay);

        return (
          <div className="p-4 space-y-4 animate-in fade-in duration-300 pb-6">
            <div className="flex bg-white rounded-2xl p-1 shadow-sm border border-slate-200">
              {(['section', 'isometric', 'pattern'] as DrawingView[]).map((view) => (
                <button key={view} onClick={() => setDrawingView(view)} className={`flex-1 py-2 text-[11px] font-bold uppercase tracking-widest rounded-xl transition-all ${drawingView === view ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400'}`}>
                  {view}
                </button>
              ))}
            </div>

            <ZoomableSvgBox theme="light" className="w-full aspect-square bg-[#f8f9fa] rounded-2xl border border-slate-200 flex items-center justify-center p-6 relative shadow-inner">
              <svg viewBox="0 0 200 200" className="w-full h-full">
                {drawingView === 'section' && (
                  <g transform={`rotate(${(lapClock - 12) * 30}, 100, 100)`}>
                    <circle cx="100" cy="100" r="30" fill="#94a3b8" />
                    <circle cx="100" cy="100" r="48" fill="rgba(79,70,229,0.12)" stroke="#4f46e5" strokeWidth="3" />
                    <path d="M 100 52 L 100 38" stroke="#f97316" strokeWidth="2.5" strokeLinecap="round" />
                    <text x="100" y="175" textAnchor="middle" fontSize="8" fill="#475569" fontWeight="bold">
                      JACKET OD: {jacketOD.toFixed(2)}"
                    </text>
                  </g>
                )}
                {drawingView === 'isometric' && (
                  <g>
                    <ellipse cx="55" cy="120" rx="22" ry="38" fill="rgba(79,70,229,0.12)" stroke="#4f46e5" strokeWidth="2.5" />
                    <ellipse cx="55" cy="120" rx="12" ry="21" fill="#94a3b8" stroke="#475569" strokeWidth="1.5" />
                    <line x1="55" y1="82" x2="145" y2="52" stroke="#4f46e5" strokeWidth="2.5" />
                    <line x1="55" y1="158" x2="145" y2="128" stroke="#4f46e5" strokeWidth="2.5" />
                    <path d="M 145 52 A 22 38 0 0 1 145 128" fill="none" stroke="#4f46e5" strokeWidth="2.5" />
                    <line x1="85" y1="72" x2="85" y2="148" stroke="#f97316" strokeWidth="1.5" strokeDasharray="4 2" />
                    <text x="100" y="182" textAnchor="middle" fontSize="8" fill="#475569" fontWeight="bold">
                      {fullData.length} FT • {data.rollWidth}" ROLL ({data.layerCount} LAYER)
                    </text>
                  </g>
                )}
                {drawingView === 'pattern' && (
                  <g transform="translate(20, 50)">
                    <rect x="0" y="0" width="160" height="100" fill="#fff" stroke="#4f46e5" strokeWidth="2" />
                    <path d="M 10 0 L 10 100" stroke="#f43f5e" strokeWidth="1" strokeDasharray="4 2" />
                    <path d="M 150 0 L 150 100" stroke="#f43f5e" strokeWidth="1" strokeDasharray="4 2" />
                    <text x="80" y="55" textAnchor="middle" fontSize="10" fill="#4f46e5" fontWeight="black">CUT: {cutFmt.value} {cutFmt.unit}</text>
                    <text x="80" y="115" textAnchor="middle" fontSize="6" fill="#94a3b8" fontWeight="bold">HEM &amp; OVERLAP ALLOWANCE INCL.</text>
                  </g>
                )}
              </svg>
            </ZoomableSvgBox>
          </div>
        );
      }

      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50">
      {editingItem && (
        <div className="bg-emerald-600 text-white px-4 py-2.5 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <span className="text-[11px] font-black uppercase tracking-widest opacity-80 block">Editing Saved Run</span>
            <span className="text-xs font-black uppercase truncate block">{editingItem.item.name}</span>
          </div>
          <button
            type="button"
            onClick={() => onCancelEdit?.()}
            className="px-3 py-1.5 rounded-xl bg-white/15 text-[11px] font-black uppercase tracking-wider flex items-center gap-1 shrink-0 active:scale-95"
          >
            <X className="w-3.5 h-3.5" /> Cancel
          </button>
        </div>
      )}
      <SubTabNav activeSubTab={activeSubTab} setActiveSubTab={setActiveSubTab} labels={{ [SubTab.GUIDE]: 'Fittings' }} />
      <div className="flex-1 overflow-y-auto no-scrollbar">{renderContent()}</div>
      {showSaveDialog && (
        <SaveDialog
          title={editingItem ? 'Rename & Update Run' : 'Custom Tag / Target Job'}
          buttonLabel={editingItem ? 'Update Saved Run' : 'Save To Project'}
          itemName={itemName}
          setItemName={setItemName}
          selectedProjectId={selectedProjectId}
          setSelectedProjectId={setSelectedProjectId}
          projects={projects}
          showProjectSelect={!editingItem}
          onSave={handleCustomSave}
          onClose={() => setShowSaveDialog(false)}
        />
      )}
    </div>
  );
};

const SelectField = ({ label, value, options, onChange, displayMap }: any) => (
  <div className="flex-1">
    <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 px-1">{label}</label>
    <div className="relative">
      <select value={value} onChange={(e) => onChange(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 pr-9 font-bold text-slate-700 outline-none appearance-none shadow-sm">
        {options.map((opt: any) => <option key={opt} value={opt}>{displayMap?.[opt] || opt + (typeof opt === 'number' ? '"' : '')}</option>)}
      </select>
      <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
    </div>
  </div>
);

const SaveDialog = ({ title, buttonLabel, itemName, setItemName, selectedProjectId, setSelectedProjectId, projects, showProjectSelect, onSave, onClose }: any) => (
  <div
    className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[200] flex items-end sm:items-center justify-center p-4"
    onClick={onClose}
  >
    <div
      className="bg-white w-full max-w-sm rounded-2xl overflow-hidden shadow-2xl animate-in slide-in-from-bottom-10"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="p-8 space-y-5">
        <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight">{title}</h3>
        <div className="space-y-4">
          <input autoFocus value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="e.g. Line 402-ST-6" className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-600" />
          {showProjectSelect && (
            <select value={selectedProjectId} onChange={(e) => setSelectedProjectId(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 font-bold text-slate-700">
              {projects.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          )}
        </div>
        <button onClick={onSave} disabled={!selectedProjectId} className="w-full py-5 text-xs font-black uppercase tracking-widest bg-indigo-600 text-white rounded-[24px] shadow-xl active:scale-95 disabled:opacity-50 transition-all">
          {buttonLabel}
        </button>
        <button onClick={onClose} className="w-full py-2 text-[11px] font-black uppercase tracking-widest text-slate-400">
          Cancel
        </button>
      </div>
    </div>
  </div>
);

export default InsulationCalc;
