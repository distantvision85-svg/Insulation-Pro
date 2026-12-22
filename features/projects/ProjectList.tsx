import React, { useState, useMemo, useEffect } from 'react';
import {
  Project,
  ProjectSubTab,
  ProjectSpec,
  ProjectSpecPreset,
  LayoutParams,
  SavedItem,
  InsulationData,
  FeatureFlags,
  AppSettings,
  ProjectDrawing
} from '../../types';
import { JACKET_TYPES, PIPE_SYSTEMS, INSULATION_TYPES } from '../../constants';
import { developProjectSpec } from '../../services/geminiService';
import { computeProjectBom, computeProjectManagementRollup, buildProjectBomCsv, buildBlanketScheduleCsv, buildSupplyHouseOrderText } from '../../utils/projectBom';
import FieldNotepadView from '../notepad/FieldNotepadView';
import { getPhotoThumbnail, getPhotoThumbnails } from '../../utils/photoStore';
import { printShopCutPacket } from '../../utils/shopPacketPrint';
import { loadNotepadEntries, loadNotepadPhotosAsDataUrls } from '../../utils/notepadStore';
import { downloadProjectCncPack } from '../../utils/projectCncPack';
import ProjectManifestTab from './ProjectManifestTab';
import IsometricPinBoard from './IsometricPinBoard';
import SheetNestingMapSvg from './SheetNestingMapSvg';
import { computeProjectCutNesting, buildCutListCsv } from '../../utils/sheetNesting';
import {
  ArrowLeft,
  Plus,
  Layout,
  Layers,
  FileText,
  Settings,
  Sparkles,
  ClipboardList,
  Activity,
  Download,
  ShoppingBag,
  ScrollText,
  Calculator,
  DollarSign,
  Clock,
  TrendingUp,
  ChevronRight,
  Trash2,
  Archive,
  AlertTriangle,
  ShieldAlert,
  Send,
  CheckCircle2,
  Sliders,
  Pencil,
  Package,
  Printer,
  Copy,
  Share2,
  Check,
  Ruler,
  Wrench,
  MapPin
} from 'lucide-react';

interface ProjectListProps {
  projects: Project[];
  activeProjectId?: string;
  onSetActiveProject?: (projectId: string) => void;
  onCreateProject: (name: string, client: string, initialSpec?: ProjectSpec, specPreset?: ProjectSpecPreset) => void;
  onDeleteProject: (projectId: string) => void;
  onDeleteItem?: (projectId: string, itemId: string) => void;
  onDeleteManifestEntry?: (projectId: string, entryId: string) => void;
  onCycleItemStatus?: (projectId: string, itemId: string) => void;
  onDuplicateItem?: (projectId: string, itemId: string) => void;
  onUpdateDrawings?: (projectId: string, drawings: ProjectDrawing[]) => void;
  onUpdateStatus: (projectId: string, status: Project['status']) => void;
  onUpdateSpec?: (projectId: string, spec: ProjectSpec) => void;
  onUpdatePreset?: (projectId: string, preset: ProjectSpecPreset) => void;
  onAddLog?: (projectId: string, message: string) => void;
  onOpenInDrafting?: (params: LayoutParams) => void;
  onOpenTakeOff?: (projectId: string, item: SavedItem) => void;
  settings?: AppSettings;
  features?: Partial<FeatureFlags>;
}

const THICKNESS_PRESETS = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0];

const ProjectList: React.FC<ProjectListProps> = ({
  projects,
  activeProjectId,
  onSetActiveProject,
  onCreateProject,
  onDeleteProject,
  onDeleteItem,
  onDeleteManifestEntry,
  onCycleItemStatus,
  onDuplicateItem,
  onUpdateDrawings,
  onUpdateStatus,
  onUpdateSpec,
  onUpdatePreset,
  onAddLog,
  onOpenInDrafting,
  onOpenTakeOff,
  settings,
  features
}) => {
  const [navStack, setNavStack] = useState<{
    mode: 'list' | 'project' | 'item';
    projectId?: string;
    itemId?: string;
  }>({ mode: 'list' });

  const [activeProjectTab, setActiveProjectTab] = useState<ProjectSubTab>(ProjectSubTab.MATERIALS);

  useEffect(() => {
    if (
      (activeProjectTab === ProjectSubTab.BOM && features?.bomTab === false) ||
      (activeProjectTab === ProjectSubTab.DEVELOP && features?.costingTab === false) ||
      (activeProjectTab === ProjectSubTab.LOGS && features?.journalTab === false)
    ) {
      setActiveProjectTab(ProjectSubTab.MATERIALS);
    }
  }, [activeProjectTab, features?.bomTab, features?.costingTab, features?.journalTab]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectClient, setNewProjectClient] = useState('');
  const [newPresetThickness, setNewPresetThickness] = useState(1.5);
  const [newPresetJacket, setNewPresetJacket] = useState(JACKET_TYPES[0]);
  const [newPresetRollWidth, setNewPresetRollWidth] = useState<36 | 48>(36);
  const [showPresetEditor, setShowPresetEditor] = useState(false);

  const [isDeveloping, setIsDeveloping] = useState(false);
  const [specError, setSpecError] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [noteInput, setNoteInput] = useState('');
  const [copiedOrder, setCopiedOrder] = useState(false);
  const [selectedItemPhoto, setSelectedItemPhoto] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'measured' | 'fabricated' | 'installed'>('all');
  const [nestingStock, setNestingStock] = useState<'48x96' | '36x120'>('48x96');
  const [confirmDeleteProjectId, setConfirmDeleteProjectId] = useState<string | null>(null);
  const [confirmDeleteItemId, setConfirmDeleteItemId] = useState<string | null>(null);

  // Calculator State
  const [laborRate, setLaborRate] = useState(65);
  const [complexity, setComplexity] = useState(1.2);

  const selectedProject = projects.find(p => p.id === navStack.projectId);
  const selectedItem = selectedProject?.items.find(i => i.id === navStack.itemId);

  const filteredProjects = useMemo(() => {
    return projects.filter(p => showArchived ? p.status === 'archived' : p.status !== 'archived');
  }, [projects, showArchived]);

  const bomSummary = useMemo(() => {
    if (!selectedProject) return null;
    return computeProjectBom(selectedProject);
  }, [selectedProject]);

  const mgmtRollup = useMemo(() => {
    if (!selectedProject) return null;
    return computeProjectManagementRollup(selectedProject);
  }, [selectedProject]);

  const stockDims = nestingStock === '36x120' ? { w: 36, h: 120, label: '36" × 120" Roll Cut' } : { w: 48, h: 96, label: '48" × 96" Flat Sheet' };

  const cutNesting = useMemo(() => {
    if (!selectedProject) return null;
    return computeProjectCutNesting(selectedProject, stockDims.w, stockDims.h);
  }, [selectedProject, stockDims.w, stockDims.h]);

  useEffect(() => {
    let active = true;
    if (navStack.mode === 'item' && selectedItem?.photoId) {
      getPhotoThumbnail(selectedItem.photoId).then((url) => {
        if (active) setSelectedItemPhoto(url);
      });
    } else {
      setSelectedItemPhoto(null);
    }
    return () => { active = false; };
  }, [navStack.mode, selectedItem?.photoId]);

  const projectEstimates = useMemo(() => {
    if (!bomSummary) return null;
    const hours = bomSummary.totalSqFt * 0.15 * complexity;
    const laborCost = hours * laborRate;
    const materialCost = bomSummary.totalSqFt * 4.5;
    return { hours, laborCost, materialCost, total: laborCost + materialCost };
  }, [bomSummary, laborRate, complexity]);

  const handleCreate = () => {
    if (!newProjectName.trim()) return;
    onCreateProject(
      newProjectName.trim(),
      newProjectClient.trim() || 'General Client',
      undefined,
      {
        pipeSystem: PIPE_SYSTEMS[0],
        insulationType: INSULATION_TYPES[0],
        thickness: newPresetThickness,
        jacketType: newPresetJacket,
        rollWidth: newPresetRollWidth,
        layerCount: 1,
        overlap: 1.5,
      }
    );
    resetForm();
  };

  const resetForm = () => {
    setNewProjectName('');
    setNewProjectClient('');
    setNewPresetThickness(1.5);
    setNewPresetJacket(JACKET_TYPES[0]);
    setNewPresetRollWidth(36);
    setIsModalOpen(false);
  };

  useEffect(() => {
    if (!confirmDeleteProjectId && !confirmDeleteItemId) return;
    const t = window.setTimeout(() => {
      setConfirmDeleteProjectId(null);
      setConfirmDeleteItemId(null);
    }, 4000);
    return () => window.clearTimeout(t);
  }, [confirmDeleteProjectId, confirmDeleteItemId]);

  const goBack = () => {
    setConfirmDeleteProjectId(null);
    setConfirmDeleteItemId(null);
    if (navStack.mode === 'item') setNavStack(prev => ({ ...prev, mode: 'project', itemId: undefined }));
    else if (navStack.mode === 'project') {
      setShowPresetEditor(false);
      setNavStack({ mode: 'list' });
    }
  };

  const handleExportBom = () => {
    if (!selectedProject) return;
    const csv = buildProjectBomCsv(selectedProject);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedProject.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_bom.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleExportBlanketSchedule = () => {
    if (!selectedProject) return;
    const csv = buildBlanketScheduleCsv(selectedProject);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedProject.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_blanket_schedule.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handlePrintShopPacket = async () => {
    if (!selectedProject) return;
    const photoIds = selectedProject.items.map(i => i.photoId).filter(Boolean) as string[];
    const photos = await getPhotoThumbnails(photoIds);
    const projectNotes = loadNotepadEntries().filter(n => n.projectId === selectedProject.id);
    const notePhotos = await loadNotepadPhotosAsDataUrls(projectNotes);
    printShopCutPacket(selectedProject, photos, { notepadEntries: projectNotes, notepadPhotosById: notePhotos });
  };

  const handleDownloadCncPack = async () => {
    if (!selectedProject) return;
    const photoIds = selectedProject.items.map(i => i.photoId).filter(Boolean) as string[];
    const photos = await getPhotoThumbnails(photoIds);
    const projectNotes = loadNotepadEntries().filter(n => n.projectId === selectedProject.id);
    const notePhotos = await loadNotepadPhotosAsDataUrls(projectNotes);
    downloadProjectCncPack(selectedProject, {
      sheetWidth: stockDims.w,
      sheetLength: stockDims.h,
      photosById: photos,
      notepadEntries: projectNotes,
      notepadPhotosById: notePhotos,
      unitSystem: settings?.unitSystem === 'imperial' || !settings?.unitSystem ? 'imperial' : 'metric',
    });
  };

  const handleExportCutList = () => {
    if (!selectedProject) return;
    const csv = buildCutListCsv(selectedProject, stockDims.w, stockDims.h);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedProject.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_cut_list.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (navStack.mode === 'list' || !selectedProject || (navStack.mode === 'item' && !selectedItem)) {
    return (
      <div className="flex flex-col h-full bg-slate-50 animate-in fade-in duration-500">
        <header className="bg-slate-900 px-6 pt-10 pb-8 rounded-b-[48px] text-white shadow-2xl space-y-5">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-black tracking-tight leading-none">Projects</h1>
              <p className="text-[11px] font-black text-indigo-400 uppercase tracking-widest mt-2">Industrial Field Engineering</p>
            </div>
            <button onClick={() => setIsModalOpen(true)} className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-xl active:scale-90 transition-all">
              <Plus className="w-7 h-7" />
            </button>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setShowArchived(false)}
              className={`px-4 py-2 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all ${!showArchived ? 'bg-white text-slate-900' : 'bg-white/10 text-slate-400'}`}
            >
              Active ({projects.filter(p => p.status !== 'archived').length})
            </button>
            <button
              onClick={() => setShowArchived(true)}
              className={`px-4 py-2 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all ${showArchived ? 'bg-white text-slate-900' : 'bg-white/10 text-slate-400'}`}
            >
              Archived ({projects.filter(p => p.status === 'archived').length})
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 py-6 space-y-4 pb-6 no-scrollbar">
          {filteredProjects.length === 0 ? (
            <div className="text-center py-20 text-slate-400 text-xs font-bold uppercase tracking-widest">
              {showArchived ? 'No archived projects' : 'No active projects — tap + to create one'}
            </div>
          ) : filteredProjects.map(p => {
            const isActiveJob = p.id === activeProjectId && p.status !== 'archived';
            return (
              <div
                key={p.id}
                onClick={() => setNavStack({ mode: 'project', projectId: p.id })}
                className={`w-full text-left bg-white p-6 rounded-2xl border shadow-sm flex flex-col gap-4 transition-all active:scale-[0.99] cursor-pointer ${
                  isActiveJob ? 'border-emerald-400 ring-2 ring-emerald-500/15' : 'border-slate-200 hover:border-indigo-400'
                }`}
              >
                <div className="flex justify-between items-start gap-3">
                  <div className="flex-1 overflow-hidden">
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-black text-slate-900 uppercase truncate leading-tight">{p.name}</h3>
                      {isActiveJob && (
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-700 text-[11px] font-black uppercase tracking-widest shrink-0">
                          Active Job
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-bold text-slate-400 uppercase mt-1.5">
                      {p.client} • {p.items.length} {p.items.length === 1 ? 'Item' : 'Items'}
                      {p.specPreset?.thickness ? ` • ${p.specPreset.thickness}" ${p.specPreset.jacketType?.split(' ')[0] || ''}` : ''}
                    </p>
                  </div>
                  {p.status !== 'archived' && !isActiveJob && onSetActiveProject ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSetActiveProject(p.id);
                      }}
                      className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 text-[11px] font-black uppercase tracking-wider shrink-0 active:scale-95 transition-all"
                    >
                      Set Active
                    </button>
                  ) : (
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isActiveJob ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-50 text-slate-400'}`}>
                      {isActiveJob ? <CheckCircle2 className="w-5 h-5" /> : <Layout className="w-5 h-5" />}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-600 rounded-full transition-all duration-700" style={{ width: `${p.progress}%` }}></div>
                  </div>
                  <span className="text-[11px] font-black text-slate-900">{p.progress}%</span>
                </div>
              </div>
            );
          })}
        </main>

        {isModalOpen && (
          <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-[100] flex items-end sm:items-center justify-center p-4" onClick={resetForm}>
            <div className="bg-white w-full max-w-sm rounded-2xl p-7 space-y-5 animate-in slide-in-from-bottom-20 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight">Establish Project</h3>
              <div className="space-y-3">
                <input autoFocus value={newProjectName} onChange={e => setNewProjectName(e.target.value)} placeholder="Project ID (e.g. Unit 4 Steam)" className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500" />
                <input value={newProjectClient} onChange={e => setNewProjectClient(e.target.value)} placeholder="Client Name" className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500" />
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                  <span className="text-[11px] font-black text-indigo-600 uppercase tracking-widest block">Job Spec Preset (Auto-Applies in Take-Off)</span>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">Thickness</label>
                      <select
                        value={newPresetThickness}
                        onChange={e => setNewPresetThickness(parseFloat(e.target.value))}
                        className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-800 outline-none"
                      >
                        {THICKNESS_PRESETS.map(t => <option key={t} value={t}>{t}"</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">Roll Width</label>
                      <select
                        value={newPresetRollWidth}
                        onChange={e => setNewPresetRollWidth(parseInt(e.target.value, 10) as 36 | 48)}
                        className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-800 outline-none"
                      >
                        <option value={36}>36"</option>
                        <option value={48}>48"</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">Jacket Material</label>
                    <select
                      value={newPresetJacket}
                      onChange={e => setNewPresetJacket(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-800 outline-none"
                    >
                      {JACKET_TYPES.map(j => <option key={j} value={j}>{j}</option>)}
                    </select>
                  </div>
                </div>
              </div>
              <button onClick={handleCreate} disabled={!newProjectName} className="w-full py-4 bg-indigo-600 text-white rounded-[24px] font-black uppercase tracking-widest text-xs shadow-xl active:scale-95 disabled:opacity-40 transition-all">
                Initialize &amp; Set Active
              </button>
              <button onClick={resetForm} className="w-full py-2 text-[11px] font-black text-slate-400 uppercase tracking-widest">Cancel</button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (navStack.mode === 'item' && selectedProject && selectedItem) {
    const insulParams = selectedItem.type === 'insulation' ? (selectedItem.parameters as Partial<InsulationData>) : null;
    const nonZeroFittings = insulParams?.fittings
      ? Object.entries(insulParams.fittings).filter(([, qty]) => (qty as number) > 0)
      : [];

    return (
      <div className="flex flex-col h-full bg-slate-50 animate-in slide-in-from-right duration-300">
        <header className="bg-white border-b border-slate-200 p-4 flex items-center justify-between sticky top-0 z-[60]">
          <div className="flex items-center gap-3 overflow-hidden">
            <button onClick={goBack} className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center text-slate-600 shrink-0"><ArrowLeft className="w-4 h-4" /></button>
            <div className="overflow-hidden">
              <h2 className="text-base font-black text-slate-900 uppercase truncate">{selectedItem.name}</h2>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">{selectedItem.type} • {new Date(selectedItem.timestamp).toLocaleString()}</p>
            </div>
          </div>
          {onDeleteItem && (
            <button
              onClick={() => {
                if (confirmDeleteItemId !== selectedItem.id) {
                  setConfirmDeleteItemId(selectedItem.id);
                  return;
                }
                setConfirmDeleteItemId(null);
                onDeleteItem(selectedProject.id, selectedItem.id);
                goBack();
              }}
              aria-label="Delete item"
              className={`h-10 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                confirmDeleteItemId === selectedItem.id
                  ? 'px-3 bg-rose-600 text-white text-[11px] font-black uppercase tracking-wider gap-1'
                  : 'w-10 bg-rose-50 text-rose-600'
              }`}
            >
              <Trash2 className="w-4 h-4" />
              {confirmDeleteItemId === selectedItem.id && <span>Confirm</span>}
            </button>
          )}
        </header>

        <main className="flex-1 overflow-y-auto p-4 space-y-5 pb-6 no-scrollbar">
          {selectedItem.type === 'layout' && onOpenInDrafting && (
            <button
              onClick={() => onOpenInDrafting(selectedItem.parameters as LayoutParams)}
              className="w-full py-4 bg-indigo-600 text-white rounded-2xl text-[11px] font-black uppercase tracking-widest shadow-lg active:scale-95 transition-all"
            >
              Open In Layouts
            </button>
          )}

          {selectedItem.type === 'insulation' && onOpenTakeOff && (
            <button
              onClick={() => onOpenTakeOff(selectedProject.id, selectedItem)}
              className="w-full py-4 bg-indigo-600 text-white rounded-2xl text-[11px] font-black uppercase tracking-widest shadow-lg active:scale-95 transition-all flex items-center justify-center gap-2"
            >
              <Pencil className="w-4 h-4" /> Edit In Take-Off
            </button>
          )}

          {selectedItemPhoto && (
            <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
              <div className="px-5 py-3 bg-slate-900 text-white text-[11px] font-black uppercase tracking-widest">Attached Field Data-Plate Photo</div>
              <div className="p-4 flex justify-center bg-slate-50">
                <img src={selectedItemPhoto} alt={selectedItem.name} className="max-h-64 rounded-2xl border border-slate-200 object-contain shadow-sm" />
              </div>
            </div>
          )}

          <div className="bg-white rounded-3xl border border-slate-200 divide-y divide-slate-100 overflow-hidden shadow-sm">
            <div className="px-5 py-3 bg-slate-900 text-white text-[11px] font-black uppercase tracking-widest">Calculated Metrics</div>
            {selectedItem.results.map((r, i) => (
              <div key={i} className="px-5 py-3.5 flex justify-between items-center">
                <span className="text-[11px] font-bold text-slate-500 uppercase">{r.label}</span>
                <span className="text-sm font-black text-slate-900 tabular-nums">{r.value} <small className="text-slate-400 uppercase">{r.unit}</small></span>
              </div>
            ))}
          </div>

          {nonZeroFittings.length > 0 && (
            <div className="bg-white rounded-3xl border border-slate-200 divide-y divide-slate-100 overflow-hidden shadow-sm">
              <div className="px-5 py-3 bg-slate-900 text-white text-[11px] font-black uppercase tracking-widest">Counted Fittings</div>
              {nonZeroFittings.map(([fid, qty]) => (
                <div key={fid} className="px-5 py-3 flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-600 uppercase">{fid}</span>
                  <span className="font-black text-indigo-600 tabular-nums">×{String(qty)}</span>
                </div>
              ))}
            </div>
          )}

          {selectedItem.ordinates && selectedItem.ordinates.length > 0 && (
            <div className="bg-white rounded-3xl border border-slate-200 divide-y divide-slate-100 overflow-hidden shadow-sm">
              <div className="px-5 py-3 bg-slate-900 text-white text-[11px] font-black uppercase tracking-widest">Ordinates ({selectedItem.ordinates.length})</div>
              {selectedItem.ordinates.map((o, idx) => (
                <div key={idx} className="px-5 py-2.5 flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-500">Point {o.label}</span>
                  <span className="font-black text-slate-900 tabular-nums">{o.value.toFixed(3)}"</span>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    );
  }

  if (navStack.mode === 'project' && selectedProject) {
    const p = selectedProject;
    const isActiveJob = p.id === activeProjectId && p.status !== 'archived';
    const preset: ProjectSpecPreset = {
      pipeSystem: p.specPreset?.pipeSystem || PIPE_SYSTEMS[0],
      insulationType: p.specPreset?.insulationType || INSULATION_TYPES[0],
      jacketType: p.specPreset?.jacketType || JACKET_TYPES[0],
      thickness: p.specPreset?.thickness ?? 1.5,
      layerCount: p.specPreset?.layerCount ?? 1,
      rollWidth: p.specPreset?.rollWidth ?? 36,
      overlap: p.specPreset?.overlap ?? 1.5,
    };

    return (
      <div className="flex flex-col h-full bg-slate-50 animate-in slide-in-from-right duration-300">
        <header className="bg-white border-b border-slate-200 sticky top-0 z-[60]">
          <div className="p-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 overflow-hidden">
              <button onClick={goBack} className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center text-slate-500 shrink-0"><ArrowLeft className="w-4 h-4" /></button>
              <div className="overflow-hidden">
                <h2 className="text-lg font-black text-slate-900 uppercase truncate tracking-tight leading-none">{p.name}</h2>
                <p className="text-[11px] text-slate-400 font-bold uppercase tracking-widest mt-1">{p.client}</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {p.status !== 'archived' && onSetActiveProject && (
                <button
                  onClick={() => onSetActiveProject(p.id)}
                  disabled={isActiveJob}
                  className={`px-3 h-9 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                    isActiveJob
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-indigo-600 text-white active:scale-95'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {isActiveJob ? 'Active' : 'Set Active'}
                </button>
              )}
              <button
                onClick={() => onUpdateStatus(p.id, p.status === 'archived' ? 'active' : 'archived')}
                title={p.status === 'archived' ? 'Restore Project' : 'Archive Project'}
                className="w-9 h-9 bg-slate-100 text-slate-600 rounded-xl flex items-center justify-center"
              >
                <Archive className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  if (confirmDeleteProjectId !== p.id) {
                    setConfirmDeleteProjectId(p.id);
                    return;
                  }
                  setConfirmDeleteProjectId(null);
                  onDeleteProject(p.id);
                  setNavStack({ mode: 'list' });
                }}
                title="Delete Project"
                className={`h-9 rounded-xl flex items-center justify-center transition-all ${
                  confirmDeleteProjectId === p.id
                    ? 'px-3 bg-rose-600 text-white text-[11px] font-black uppercase tracking-wider gap-1'
                    : 'w-9 bg-rose-50 text-rose-600'
                }`}
              >
                <Trash2 className="w-4 h-4" />
                {confirmDeleteProjectId === p.id && <span>Confirm</span>}
              </button>
            </div>
          </div>
          <div className="flex px-4 overflow-x-auto no-scrollbar gap-1">
            {[
              { id: ProjectSubTab.MATERIALS, label: 'Line List', icon: <Layers className="w-3.5 h-3.5" />, enabled: true },
              { id: ProjectSubTab.DRAWINGS, label: 'Iso / P&ID', icon: <MapPin className="w-3.5 h-3.5" />, enabled: true },
              { id: ProjectSubTab.BOM, label: 'Cut & Order', icon: <ShoppingBag className="w-3.5 h-3.5" />, enabled: features?.bomTab !== false },
              { id: ProjectSubTab.MANIFEST, label: 'Manifest', icon: <ClipboardList className="w-3.5 h-3.5" />, enabled: true },
              { id: ProjectSubTab.DEVELOP, label: 'Estimate', icon: <Calculator className="w-3.5 h-3.5" />, enabled: features?.costingTab !== false },
              { id: ProjectSubTab.LOGS, label: 'Notepad', icon: <FileText className="w-3.5 h-3.5" />, enabled: features?.journalTab !== false }
            ].filter(t => t.enabled).map(tab => (
              <button key={tab.id} onClick={() => setActiveProjectTab(tab.id)} className={`flex-none min-h-[44px] flex items-center gap-2 px-4 py-3 text-[11px] font-black uppercase tracking-wider transition-all border-b-2 rounded-t-xl ${activeProjectTab === tab.id ? 'ip-subtab-active' : 'border-transparent text-slate-400 hover:text-slate-200'}`}>
                {tab.icon} {tab.label}
              </button>
            ))}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 space-y-4 pb-6 no-scrollbar">
          {activeProjectTab === ProjectSubTab.DRAWINGS && onUpdateDrawings && (
            <IsometricPinBoard
              project={p}
              onUpdateDrawings={onUpdateDrawings}
              onOpenTakeOff={onOpenTakeOff}
              onOpenInDrafting={onOpenInDrafting}
            />
          )}
          {activeProjectTab === ProjectSubTab.MANIFEST && (
            <ProjectManifestTab project={p} onDeleteManifestEntry={onDeleteManifestEntry} />
          )}

          {activeProjectTab === ProjectSubTab.DEVELOP && (
            <div className="space-y-6 animate-in fade-in duration-500">
              <div className="bg-slate-900 rounded-[48px] p-8 text-white shadow-2xl space-y-8 relative overflow-hidden border border-white/5">
                <div className="flex justify-between items-center relative z-10">
                  <div>
                    <h3 className="text-xl font-black uppercase tracking-tight">Project Estimate</h3>
                    <p className="text-[11px] font-black text-indigo-400 uppercase tracking-[0.2em] mt-1">Advanced Estimation Engine</p>
                  </div>
                  <TrendingUp className="w-8 h-8 text-indigo-500 opacity-40" />
                </div>

                <div className="grid grid-cols-1 gap-6">
                  <div className="space-y-3">
                    <div className="flex justify-between px-1">
                      <label className="text-[11px] font-black text-slate-500 uppercase tracking-widest">Shop Labor Rate</label>
                      <span className="text-[11px] font-black text-indigo-400">${laborRate}/hr</span>
                    </div>
                    <input type="range" min="40" max="150" value={laborRate} onChange={e => setLaborRate(parseInt(e.target.value, 10))} className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500" />
                  </div>

                  <div className="space-y-3">
                    <div className="flex justify-between px-1">
                      <label className="text-[11px] font-black text-slate-500 uppercase tracking-widest">Job Complexity Factor</label>
                      <span className="text-[11px] font-black text-amber-400">x{complexity.toFixed(1)}</span>
                    </div>
                    <input type="range" min="1" max="3" step="0.1" value={complexity} onChange={e => setComplexity(parseFloat(e.target.value))} className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500" />
                  </div>
                </div>

                <div className="bg-white/5 rounded-2xl p-6 border border-white/5 space-y-4">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-3">
                      <Clock className="w-4 h-4 text-slate-400" />
                      <span className="text-[11px] font-black uppercase text-slate-400">Est. Labor Time</span>
                    </div>
                    <span className="text-xl font-black tabular-nums">{projectEstimates?.hours.toFixed(1)} <small className="text-[11px] opacity-60">HRS</small></span>
                  </div>
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-3">
                      <DollarSign className="w-4 h-4 text-emerald-500" />
                      <span className="text-[11px] font-black uppercase text-slate-400">Est. Project Total</span>
                    </div>
                    <span className="text-xl font-black text-emerald-500 tabular-nums">${projectEstimates?.total.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                  </div>
                </div>

                {specError && (
                  <div className="bg-amber-500/15 border border-amber-500/30 rounded-2xl p-4 text-xs font-bold text-amber-300 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{specError}</span>
                  </div>
                )}

                <button
                  onClick={async () => {
                    setIsDeveloping(true);
                    setSpecError(null);
                    try {
                      const prompt = `Calculate detailed specs for project: ${p.name}. Metal Area: ${bomSummary?.totalSqFt} sqft. Complexity: ${complexity}. Labor Rate: ${laborRate}.`;
                      const spec = await developProjectSpec(prompt);
                      if (spec && onUpdateSpec) onUpdateSpec(p.id, spec);
                    } catch (e: any) {
                      setSpecError(e?.message || 'Failed to generate AI specification.');
                    } finally {
                      setIsDeveloping(false);
                    }
                  }}
                  disabled={isDeveloping}
                  className="w-full py-5 bg-indigo-600 text-white rounded-3xl font-black uppercase tracking-[0.2em] text-[11px] shadow-xl active:scale-95 disabled:opacity-50 transition-all flex items-center justify-center gap-3"
                >
                  {isDeveloping ? <Activity className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  Generate AI Engineering Spec
                </button>
              </div>

              {p.developmentSpec && (
                <div className="space-y-4 animate-in slide-in-from-bottom-6">
                  <SpecSection title="Recommended Systems" items={p.developmentSpec.recommendedSystems || []} icon={<Settings className="text-indigo-400" />} />
                  <SpecSection title="Material Checklist" items={p.developmentSpec.materialChecklist || []} icon={<ClipboardList className="text-cyan-400" />} />
                  <SpecSection title="Engineering Challenges" items={p.developmentSpec.engineeringChallenges || []} icon={<AlertTriangle className="text-amber-400" />} />
                  <SpecSection title="Safety Requirements" items={p.developmentSpec.safetyRequirements || []} icon={<ShieldAlert className="text-rose-400" />} />
                </div>
              )}
            </div>
          )}

          {activeProjectTab === ProjectSubTab.MATERIALS && (
            <div className="space-y-3 animate-in fade-in">
              {/* Project Spec Preset Card */}
              {features?.specPresets !== false && (
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
                <button
                  type="button"
                  onClick={() => setShowPresetEditor(v => !v)}
                  className="w-full flex items-center justify-between text-left"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                      <Sliders className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-[11px] font-black uppercase tracking-widest text-slate-900 block">Job Spec Preset</span>
                      <span className="text-[11px] font-bold text-slate-400 uppercase">
                        {preset.thickness}" × {preset.layerCount}L • {preset.rollWidth}" {preset.jacketType}
                      </span>
                    </div>
                  </div>
                  <span className="text-[11px] font-black uppercase tracking-wider text-indigo-600">
                    {showPresetEditor ? 'Close' : 'Edit'}
                  </span>
                </button>

                {showPresetEditor && onUpdatePreset && (
                  <div className="pt-3 border-t border-slate-100 space-y-3">
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">Thickness</label>
                        <select
                          value={preset.thickness}
                          onChange={e => onUpdatePreset(p.id, { ...preset, thickness: parseFloat(e.target.value) })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-xs font-bold text-slate-800"
                        >
                          {THICKNESS_PRESETS.map(t => <option key={t} value={t}>{t}"</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">Layers</label>
                        <select
                          value={preset.layerCount}
                          onChange={e => onUpdatePreset(p.id, { ...preset, layerCount: parseInt(e.target.value, 10) })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-xs font-bold text-slate-800"
                        >
                          <option value={1}>1 Layer</option>
                          <option value={2}>2 Layers</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">Roll Width</label>
                        <select
                          value={preset.rollWidth}
                          onChange={e => onUpdatePreset(p.id, { ...preset, rollWidth: parseInt(e.target.value, 10) as 36 | 48 })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-xs font-bold text-slate-800"
                        >
                          <option value={36}>36"</option>
                          <option value={48}>48"</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">Jacket Material</label>
                      <select
                        value={preset.jacketType}
                        onChange={e => onUpdatePreset(p.id, { ...preset, jacketType: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-800"
                      >
                        {JACKET_TYPES.map(j => <option key={j} value={j}>{j}</option>)}
                      </select>
                    </div>
                  </div>
                )}
              </div>
              )}

              {p.items.length > 0 && (() => {
                const counts = {
                  measured: p.items.filter(i => (i.workStatus || 'measured') === 'measured').length,
                  fabricated: p.items.filter(i => i.workStatus === 'fabricated').length,
                  installed: p.items.filter(i => i.workStatus === 'installed').length,
                };
                return (
                  <div className="bg-white rounded-[24px] border border-slate-200 p-3 shadow-sm space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[11px] font-black text-slate-500 uppercase tracking-widest">Line-List Progress ({p.progress}%)</span>
                      <span className="text-[11px] font-black text-emerald-600 uppercase">{counts.installed}/{p.items.length} Installed</span>
                    </div>
                    <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                      {([
                        { id: 'all', label: `All (${p.items.length})` },
                        { id: 'measured', label: `Measured (${counts.measured})` },
                        { id: 'fabricated', label: `Fab (${counts.fabricated})` },
                        { id: 'installed', label: `Installed (${counts.installed})` },
                      ] as const).map(f => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setStatusFilter(f.id)}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider shrink-0 transition-all ${
                            statusFilter === f.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {p.items.length === 0 ? (
                <div className="text-center py-20 opacity-35 uppercase text-[11px] font-black tracking-widest flex flex-col items-center gap-4">
                  <Calculator className="w-12 h-12" />
                  No Calculations Recorded Yet
                </div>
              ) : p.items
                .filter(it => statusFilter === 'all' || (it.workStatus || 'measured') === statusFilter)
                .map(item => {
                  const ws = item.workStatus || 'measured';
                  const wsStyle =
                    ws === 'installed'
                      ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                      : ws === 'fabricated'
                      ? 'bg-amber-100 text-amber-700 border-amber-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200';
                  return (
                    <div key={item.id} className="bg-white p-4 rounded-2xl border border-slate-200 flex items-center gap-2.5 hover:border-indigo-500 shadow-sm transition-all">
                      <button
                        onClick={() => setNavStack(prev => ({ ...prev, mode: 'item', itemId: item.id }))}
                        className="flex-1 flex items-center gap-3 text-left overflow-hidden active:scale-[0.99]"
                      >
                        <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${item.type === 'insulation' ? 'bg-indigo-50 text-indigo-600' : 'bg-cyan-50 text-cyan-600'}`}>
                          {item.type === 'insulation' ? <Layers className="w-5 h-5" /> : <Layout className="w-5 h-5" />}
                        </div>
                        <div className="flex-1 overflow-hidden">
                          <h4 className="text-sm font-black text-slate-900 uppercase truncate">{item.name}</h4>
                          <p className="text-[11px] text-slate-400 font-bold uppercase mt-0.5">{new Date(item.timestamp).toLocaleDateString()} • {item.type}</p>
                        </div>
                      </button>
                      {onCycleItemStatus && (
                        <button
                          type="button"
                          onClick={() => onCycleItemStatus(p.id, item.id)}
                          title="Tap to advance status: Measured → Fabricated → Installed"
                          className={`min-h-[44px] px-3 py-1.5 rounded-xl border text-xs font-black uppercase tracking-wider shrink-0 inline-flex items-center gap-1.5 active:scale-95 transition-all ${wsStyle}`}
                        >
                          {ws === 'installed' ? <CheckCircle2 className="w-3.5 h-3.5" /> : ws === 'fabricated' ? <Wrench className="w-3.5 h-3.5" /> : <Ruler className="w-3.5 h-3.5" />}
                          <span>{ws === 'fabricated' ? 'Fab' : ws}</span>
                        </button>
                      )}
                      {onDuplicateItem && (
                        <button
                          type="button"
                          onClick={() => onDuplicateItem(p.id, item.id)}
                          title="Duplicate Item"
                          aria-label={`Duplicate ${item.name}`}
                          className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 flex items-center justify-center shrink-0 active:scale-90 transition-all"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                      )}
                      {item.type === 'insulation' && onOpenTakeOff && (
                        <button
                          type="button"
                          onClick={() => onOpenTakeOff(p.id, item)}
                          title="Edit in Take-Off"
                          aria-label={`Edit ${item.name} in Take-Off`}
                          className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 active:scale-90 transition-all"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}
                      <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
                    </div>
                  );
                })}
            </div>
          )}

          {activeProjectTab === ProjectSubTab.BOM && bomSummary && (
            <div className="space-y-5 animate-in fade-in">
              <div className="bg-slate-900 p-7 rounded-2xl text-white shadow-2xl space-y-5 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-6 opacity-10"><ScrollText className="w-24 h-24" /></div>
                <h3 className="text-xl font-black uppercase tracking-tight">Shop Procurement BOM</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-white/10 p-4 rounded-2xl border border-white/10">
                    <span className="block text-[11px] font-black uppercase opacity-60 mb-1">Total Jacket Area</span>
                    <span className="text-lg font-black tabular-nums">{bomSummary.totalSqFt.toFixed(1)} <small className="text-[11px] opacity-60">SQ FT</small></span>
                  </div>
                  <div className="bg-white/10 p-4 rounded-2xl border border-white/10">
                    <span className="block text-[11px] font-black uppercase opacity-60 mb-1">Total Roll Stock</span>
                    <span className="text-lg font-black tabular-nums">{bomSummary.totalRollFt.toFixed(1)} <small className="text-[11px] opacity-60">LIN FT</small></span>
                  </div>
                  <div className="bg-white/10 p-4 rounded-2xl border border-white/10">
                    <span className="block text-[11px] font-black uppercase opacity-60 mb-1">Pipe Run Total</span>
                    <span className="text-lg font-black tabular-nums">{bomSummary.totalPipeFt.toFixed(0)} <small className="text-[11px] opacity-60">FT</small></span>
                  </div>
                  <div className="bg-white/10 p-4 rounded-2xl border border-white/10">
                    <span className="block text-[11px] font-black uppercase opacity-60 mb-1">Counted Fittings</span>
                    <span className="text-lg font-black text-orange-400 tabular-nums">{bomSummary.totalFittings} <small className="text-[11px] opacity-60 text-white">PCS</small></span>
                  </div>
                </div>
              </div>

              {/* Real-Time Management Cost, Receiving & Labor Rollup */}
              {mgmtRollup && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-emerald-600" />
                      <h4 className="text-[11px] font-black uppercase tracking-widest text-slate-800">Receiving → Cost &amp; Labor Rollup</h4>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider ${
                      mgmtRollup.shortageLineCount > 0 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
                    }`}>
                      {mgmtRollup.shortageLineCount > 0 ? `${mgmtRollup.shortageLineCount} Shortage` : 'On Track'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="bg-slate-50 rounded-2xl p-3 border border-slate-100">
                      <span className="block text-[11px] font-black uppercase text-slate-400">Receiving</span>
                      <span className="text-sm font-black text-slate-900 tabular-nums">{mgmtRollup.receivingCoveragePct}%</span>
                      <span className="block text-[11px] font-bold text-slate-400 tabular-nums">{mgmtRollup.receivedPipeLf}/{mgmtRollup.estimatedPipeLf} LF</span>
                    </div>
                    <div className="bg-slate-50 rounded-2xl p-3 border border-slate-100">
                      <span className="block text-[11px] font-black uppercase text-slate-400">Sheet Scrap</span>
                      <span className="text-sm font-black text-slate-900 tabular-nums">{mgmtRollup.sheetScrapPct}%</span>
                      <span className="block text-[11px] font-bold text-slate-400 tabular-nums">{mgmtRollup.sheetCount} sheets</span>
                    </div>
                    <div className="bg-slate-50 rounded-2xl p-3 border border-slate-100">
                      <span className="block text-[11px] font-black uppercase text-slate-400">Est. Crew</span>
                      <span className="text-sm font-black text-indigo-700 tabular-nums">{mgmtRollup.estimatedCrewHours} hrs</span>
                      <span className="block text-[11px] font-bold text-slate-400 tabular-nums">${mgmtRollup.estimatedLaborCost.toLocaleString()} labor</span>
                    </div>
                    <div className="bg-emerald-50 rounded-2xl p-3 border border-emerald-200">
                      <span className="block text-[11px] font-black uppercase text-emerald-700">Total Est.</span>
                      <span className="text-sm font-black text-emerald-900 tabular-nums">${mgmtRollup.totalEstimatedCost.toLocaleString()}</span>
                      <span className="block text-[11px] font-bold text-emerald-600 tabular-nums">${mgmtRollup.materialBudgetEst.toLocaleString()} matl</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Consolidated Jacket Order by Size # */}
              {bomSummary.jacketLines.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <Package className="w-4 h-4 text-indigo-600" />
                      <h4 className="text-[11px] font-black uppercase tracking-widest text-slate-800">Straight Pipe Jackets by Size #</h4>
                    </div>
                    <span className="text-[11px] font-black text-slate-400 uppercase">{bomSummary.jacketLines.length} Sizes</span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {bomSummary.jacketLines.map(j => (
                      <div key={j.key} className="py-3 flex items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-black text-slate-900 uppercase block">
                            Size {j.jacketSize} · {j.rollWidth}" {j.jacketType}
                          </span>
                          <span className="text-[11px] font-bold text-slate-400 uppercase">
                            {j.pipeFt.toFixed(0)} ft pipe • {Math.round(j.sheets)} sheets • {j.jacketStandard}
                          </span>
                        </div>
                        <span className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-black tabular-nums shrink-0">
                          {j.rollLinFt.toFixed(1)} ft
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Hardware & Fasteners Rollup */}
              {(bomSummary.totalBandFt > 0 || bomSummary.totalWingSeals > 0 || bomSummary.totalScrews > 0) && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-emerald-600" />
                      <h4 className="text-[11px] font-black uppercase tracking-widest text-slate-800">Hardware &amp; Fasteners Tally</h4>
                    </div>
                    <span className="text-[11px] font-black text-emerald-600 uppercase">ASTM Banding</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="bg-slate-50 rounded-2xl p-3 text-center border border-slate-100">
                      <span className="text-[11px] font-black text-slate-400 uppercase block">1/2" Banding</span>
                      <span className="text-sm font-black text-slate-900 tabular-nums">{bomSummary.totalBandFt.toFixed(0)} <small className="text-[11px] text-slate-400">FT</small></span>
                    </div>
                    <div className="bg-slate-50 rounded-2xl p-3 text-center border border-slate-100">
                      <span className="text-[11px] font-black text-slate-400 uppercase block">Wing Seals</span>
                      <span className="text-sm font-black text-slate-900 tabular-nums">{bomSummary.totalWingSeals} <small className="text-[11px] text-slate-400">PCS</small></span>
                    </div>
                    <div className="bg-slate-50 rounded-2xl p-3 text-center border border-slate-100">
                      <span className="text-[11px] font-black text-slate-400 uppercase block">SS Screws</span>
                      <span className="text-sm font-black text-slate-900 tabular-nums">{bomSummary.totalScrews} <small className="text-[11px] text-slate-400">PCS</small></span>
                    </div>
                  </div>
                </div>
              )}

              {/* Removable Blanket Tag Schedule */}
              {bomSummary.blanketSchedule.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <ScrollText className="w-4 h-4 text-cyan-600" />
                      <h4 className="text-[11px] font-black uppercase tracking-widest text-slate-800">Blanket Tag Schedule</h4>
                    </div>
                    <span className="text-[11px] font-black text-cyan-700 uppercase">
                      {bomSummary.blanketSchedule.length} Tags • {bomSummary.totalBlanketSqFt.toFixed(1)} sq ft • {bomSummary.totalBlanketStraps} Straps
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {bomSummary.blanketSchedule.map(b => (
                      <div key={b.itemId} className="py-3 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-xs font-black text-slate-900 uppercase block truncate">
                            {b.tag} · {b.nominal}" {b.pressureClass}# {b.componentLabel}
                          </span>
                          <span className="text-[11px] font-bold text-slate-400 uppercase block">
                            Box {b.boxOD.toFixed(1)}" Ø × {b.boxLength.toFixed(1)}" L
                            {b.bonnetHeight > 0 ? ` • Bonnet ${b.bonnetHeight.toFixed(1)}"` : ''}
                            {b.stemCutoutDiameter > 0 ? ` • Stem ${b.stemCutoutDiameter.toFixed(1)}" Ø` : ''}
                          </span>
                          <span className="text-[11px] font-bold text-cyan-600 uppercase">
                            {b.bodyMaterial} • {b.recommendedInsulation} • {b.dRingStraps} D-Ring Straps
                          </span>
                        </div>
                        <span className="px-2.5 py-1.5 rounded-xl bg-cyan-50 text-cyan-700 text-xs font-black tabular-nums shrink-0">
                          {b.blanketSqFt.toFixed(1)} ft²
                        </span>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleExportBlanketSchedule}
                    className="w-full py-3 bg-slate-900 text-white rounded-2xl text-[11px] font-black uppercase tracking-widest flex items-center justify-center gap-2 active:scale-95 transition-all"
                  >
                    <Download className="w-3.5 h-3.5 text-cyan-400" /> Export Blanket Schedule CSV
                  </button>
                </div>
              )}

              {/* Consolidated Fitting Order Sheet by Size # */}
              {bomSummary.fittingLines.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <ShoppingBag className="w-4 h-4 text-orange-500" />
                      <h4 className="text-[11px] font-black uppercase tracking-widest text-slate-800">Fitting Order Sheet by Size #</h4>
                    </div>
                    <span className="text-[11px] font-black text-orange-600 uppercase">{bomSummary.totalFittings} Total Pcs</span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {bomSummary.fittingLines.map(f => (
                      <div key={f.key} className="py-3 flex items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-black text-slate-900 uppercase block">{f.label}</span>
                          <span className="text-[11px] font-bold text-slate-400 uppercase">{f.standard}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-900 text-xs font-black tabular-nums">
                            {f.sizeNumber}
                          </span>
                          <span className="px-2.5 py-1 rounded-xl bg-orange-600 text-white text-xs font-black tabular-nums">
                            ×{f.qty}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Sheet-Metal Cut List & Nesting Optimizer */}
              {cutNesting && cutNesting.totalSheetCount > 0 && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <div>
                      <h4 className="text-[11px] font-black uppercase tracking-widest text-slate-800">Sheet-Metal Nesting Optimizer</h4>
                      <span className="text-[11px] font-bold text-slate-400 uppercase">
                        {cutNesting.totalPieceCount} Pieces • {cutNesting.totalSheetCount} {nestingStock === '36x120' ? 'Roll Cut(s)' : 'Sheet(s)'} • {cutNesting.overallScrapPercent.toFixed(1)}% Scrap
                        {cutNesting.splicedPieceCount > 0 ? ` • ${cutNesting.splicedPieceCount} Spliced` : ''}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleExportCutList}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-[11px] font-black uppercase tracking-wider active:scale-95 shrink-0"
                    >
                      Cut List CSV
                    </button>
                  </div>

                  <div className="flex gap-1.5">
                    {([
                      { id: '48x96', label: '48" × 96" Flat Sheet' },
                      { id: '36x120', label: '36" × 120" Roll Stock' },
                    ] as const).map(opt => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setNestingStock(opt.id)}
                        className={`flex-1 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all ${
                          nestingStock === opt.id ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <SheetNestingMapSvg nesting={cutNesting} daylightMode={Boolean(settings?.daylightMode)} />
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <button
                  type="button"
                  onClick={async () => {
                    const text = buildSupplyHouseOrderText(p, bomSummary);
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
                      setCopiedOrder(true);
                      setTimeout(() => setCopiedOrder(false), 2000);
                    } catch {}
                  }}
                  disabled={p.items.length === 0}
                  className={`w-full py-4 rounded-3xl font-black uppercase tracking-[0.14em] text-[11px] shadow-xl flex items-center justify-center gap-2 active:scale-95 disabled:opacity-40 transition-all ${copiedOrder ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-white'}`}
                >
                  {copiedOrder ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4 text-emerald-400" />}
                  {copiedOrder ? 'Order Copied' : 'Copy Order'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const text = buildSupplyHouseOrderText(p, bomSummary);
                    try {
                      if (typeof navigator !== 'undefined' && navigator.share) {
                        await navigator.share({
                          title: `${p.name} — Material Order`,
                          text,
                        });
                        return;
                      }
                    } catch {
                      // User cancelled share sheet or unsupported
                    }
                    window.location.href = `mailto:?subject=${encodeURIComponent(`${p.name} — Insulation Material Order`)}&body=${encodeURIComponent(text)}`;
                  }}
                  disabled={p.items.length === 0}
                  className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-3xl font-black uppercase tracking-[0.14em] text-[11px] shadow-xl flex items-center justify-center gap-2 active:scale-95 disabled:opacity-40 transition-all"
                >
                  <Share2 className="w-4 h-4" /> Share Order
                </button>
                <button
                  onClick={handlePrintShopPacket}
                  disabled={p.items.length === 0}
                  className="w-full py-4 bg-orange-600 text-white rounded-3xl font-black uppercase tracking-[0.14em] text-[11px] shadow-xl flex items-center justify-center gap-2 active:scale-95 disabled:opacity-40 transition-all"
                >
                  <Printer className="w-4 h-4" /> Shop Packet
                </button>
                <button
                  onClick={handleDownloadCncPack}
                  disabled={p.items.length === 0}
                  className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black uppercase tracking-wider text-xs shadow-xl flex items-center justify-center gap-2 active:scale-95 disabled:opacity-40 transition-all"
                >
                  <Download className="w-4 h-4" /> CNC Fab Pack (.zip)
                </button>
                <button
                  onClick={handleExportBom}
                  disabled={p.items.length === 0}
                  className="w-full py-4 bg-indigo-600 text-white rounded-3xl font-black uppercase tracking-[0.14em] text-[11px] shadow-xl flex items-center justify-center gap-2 active:scale-95 disabled:opacity-40 transition-all"
                >
                  <Download className="w-4 h-4" /> Supply CSV
                </button>
              </div>
            </div>
          )}

          {activeProjectTab === ProjectSubTab.LOGS && (
            <div className="space-y-4 animate-in fade-in">
              <FieldNotepadView
                scopedProjectId={p.id}
                projects={projects}
                activeProject={p}
                compact
              />

              <details className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                <summary className="px-4 py-3 cursor-pointer text-[11px] font-black uppercase tracking-widest text-slate-500 flex items-center justify-between">
                  <span>System Activity Log ({(p.logs || []).length})</span>
                </summary>
                <div className="p-4 pt-1 space-y-3 border-t border-slate-100">
                  <div className="flex gap-2">
                    <input
                      value={noteInput}
                      onChange={e => setNoteInput(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter' && noteInput.trim() && onAddLog) {
                          onAddLog(p.id, noteInput.trim());
                          setNoteInput('');
                        }
                      }}
                      placeholder="Quick system activity entry..."
                      className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2.5 text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      onClick={() => {
                        if (noteInput.trim() && onAddLog) {
                          onAddLog(p.id, noteInput.trim());
                          setNoteInput('');
                        }
                      }}
                      disabled={!noteInput.trim()}
                      className="px-4 bg-indigo-600 text-white rounded-2xl disabled:opacity-40 active:scale-95 transition-all"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="space-y-2">
                    {(p.logs || []).map(log => (
                      <div key={log.id} className="bg-slate-50 p-3 rounded-2xl border border-slate-100 space-y-1">
                        <div className="flex justify-between items-center">
                          <span className="text-[11px] font-black text-indigo-600 uppercase tracking-widest">{log.type.replace(/_/g, ' ')}</span>
                          <span className="text-[11px] font-bold text-slate-400">{new Date(log.timestamp).toLocaleString()}</span>
                        </div>
                        <p className="text-xs font-bold text-slate-700">{log.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </details>
            </div>
          )}
        </main>
      </div>
    );
  }

  return null;
};

const SpecSection: React.FC<{ title: string; items: string[]; icon: React.ReactNode }> = ({ title, items, icon }) => (
  <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-3 shadow-sm">
    <div className="flex items-center gap-3">
      {icon}
      <h4 className="text-xs font-black uppercase tracking-widest text-slate-900">{title}</h4>
    </div>
    <ul className="space-y-2">
      {items.map((item, idx) => (
        <li key={idx} className="text-xs font-bold text-slate-600 leading-relaxed flex items-start gap-2">
          <span className="text-indigo-500 font-black">•</span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  </div>
);

export default ProjectList;
