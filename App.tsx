import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import {
  Tab,
  AppSettings,
  Project,
  SavedItem,
  LayoutParams,
  GlobalPipeSpecs,
  ProjectSpec,
  ProjectSpecPreset,
  ProjectLog,
  InsulationData,
  MaterialManifestEntry,
  AppPageDestination,
  ProjectDrawing, ProjectQaChecklist, ProjectBidConfig
} from './types';
import { AdvancedSubToolKey, resolveDestinationNav } from './utils/dashboardConfig';
import { applyThemeToDocument, getPairedOppositeThemeId, resolveAppTheme } from './utils/appThemes';
import { DEFAULT_SETTINGS, PIPE_SIZES, PIPE_MATERIALS, JACKET_TYPES, INSULATION_TYPES, PIPE_SYSTEMS } from './constants';
import LayoutWrapper from './components/LayoutWrapper';
import ErrorBoundary from './components/ErrorBoundary';
import { CheckCircle2, Undo2 } from 'lucide-react';

import { deletePhotoThumbnail, pruneOrphanPhotos } from './utils/photoStore';

// Features (keep CoverPage eager for instant first paint; lazy-load secondary views)
import CoverPage from './features/home/CoverPage';
const ProjectList = lazy(() => import('./features/projects/ProjectList'));
const InsulationCalc = lazy(() => import('./features/insulation/InsulationCalc'));
const LayoutCalc = lazy(() => import('./features/layout/LayoutCalc'));
const AdvancedTools = lazy(() => import('./features/advanced/AdvancedToolsView'));
const FieldNotepadView = lazy(() => import('./features/notepad/FieldNotepadView'));
const SettingsView = lazy(() => import('./features/settings/SettingsView'));

const PROJECTS_STORAGE_KEY = 'ironmaster_projects_v4';
const SETTINGS_STORAGE_KEY = 'insulation_pro_settings_v1';
const ACTIVE_PROJECT_STORAGE_KEY = 'insulation_pro_active_project_v1';

const INITIAL_PROJECTS: Project[] = [
  {
    id: '1',
    name: 'Unit 2 Pipe Rack',
    client: 'Industrial Services Co.',
    location: 'Section A',
    status: 'active',
    createdAt: Date.now(),
    items: [],
    notes: '',
    specPreset: {
      pipeSystem: PIPE_SYSTEMS[0],
      insulationType: INSULATION_TYPES[0],
      jacketType: JACKET_TYPES[0],
      thickness: 1.5,
      layerCount: 1,
      rollWidth: 36,
      overlap: 1.5,
    },
    progress: 35,
    logs: [
      { id: 'l1', timestamp: Date.now(), type: 'creation', message: 'Project established.' }
    ]
  },
];

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface ToastState {
  message: string;
  undo?: () => void;
}

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>(Tab.HOME);
  const [managementSubTool, setManagementSubTool] = useState<AdvancedSubToolKey | null>(null);
  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...safeReadJson<Partial<AppSettings>>(SETTINGS_STORAGE_KEY, {})
  }));
  const [editingParams, setEditingParams] = useState<LayoutParams | undefined>(undefined);
  const [editingTakeOff, setEditingTakeOff] = useState<{ projectId: string; item: SavedItem } | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const quotaWarnedRef = useRef(false);

  const [globalPipeSpecs, setGlobalPipeSpecs] = useState<GlobalPipeSpecs>({
    nominal: "6",
    od: 6.625,
    material: PIPE_MATERIALS[0],
    thickness: 1.5,
    schedule: '40'
  });

  const [projects, setProjects] = useState<Project[]>(() =>
    safeReadJson<Project[]>(PROJECTS_STORAGE_KEY, INITIAL_PROJECTS)
  );

  const [activeProjectId, setActiveProjectId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_PROJECT_STORAGE_KEY);
      if (saved) return saved;
    } catch {
      // Ignore storage errors
    }
    return INITIAL_PROJECTS[0].id;
  });

  const nonArchivedProjects = projects.filter(p => p.status !== 'archived');
  const resolvedActiveProject =
    nonArchivedProjects.find(p => p.id === activeProjectId) || nonArchivedProjects[0] || null;
  const resolvedActiveProjectId = resolvedActiveProject?.id || '';

  useEffect(() => {
    if (resolvedActiveProjectId && resolvedActiveProjectId !== activeProjectId) {
      setActiveProjectId(resolvedActiveProjectId);
    }
  }, [resolvedActiveProjectId, activeProjectId]);

  useEffect(() => {
    try {
      if (resolvedActiveProjectId) {
        localStorage.setItem(ACTIVE_PROJECT_STORAGE_KEY, resolvedActiveProjectId);
      }
    } catch {
      // Ignore quota errors
    }
  }, [resolvedActiveProjectId]);

  useEffect(() => {
    try {
      localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
    } catch {
      if (!quotaWarnedRef.current) {
        quotaWarnedRef.current = true;
        showToast('Storage nearly full — export a ZIP backup in Settings and archive old jobs.');
      }
    }
  }, [projects]);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      if (!quotaWarnedRef.current) {
        quotaWarnedRef.current = true;
        showToast('Browser storage full — settings may not persist until space is freed.');
      }
    }
  }, [settings]);

  useEffect(() => {
    if (
      (activeTab === Tab.LAYOUT && settings.features?.layoutLab === false) ||
      (activeTab === Tab.ADVANCED && settings.features?.thermalAi === false)
    ) {
      setActiveTab(Tab.HOME);
    }
  }, [activeTab, settings.features?.layoutLab, settings.features?.thermalAi]);

  const showToast = (message: string, undo?: () => void) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ message, undo });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4500);
  };

  const addLog = (projectId: string, message: string, type: ProjectLog['type'] = 'note_added') => {
    setProjects(prev => prev.map(p => {
      if (p.id === projectId) {
        const newLog: ProjectLog = {
          id: Math.random().toString(36).slice(2, 11),
          timestamp: Date.now(),
          type,
          message
        };
        return { ...p, logs: [newLog, ...(p.logs || [])] };
      }
      return p;
    }));
  };

  const computeProjectProgress = (items: SavedItem[]): number => {
    if (!items.length) return 0;
    const weight: Record<string, number> = { measured: 25, fabricated: 65, installed: 100 };
    return Math.round(
      items.reduce((acc, it) => acc + (weight[it.workStatus || 'measured'] || 25), 0) / items.length
    );
  };

  const handleDeleteProjectItem = (projectId: string, itemId: string) => {
    setProjects(prev => {
      let deletedPhotoId: string | undefined;
      const next = prev.map(p => {
        if (p.id !== projectId) return p;
        const target = p.items.find(i => i.id === itemId);
        deletedPhotoId = target?.photoId;
        const remainingItems = p.items.filter(i => i.id !== itemId);
        const newLog: ProjectLog = {
          id: Math.random().toString(36).slice(2, 11),
          timestamp: Date.now(),
          type: 'note_added',
          message: `Removed item: ${target?.name || itemId}`
        };
        return {
          ...p,
          items: remainingItems,
          progress: computeProjectProgress(remainingItems),
          logs: [newLog, ...(p.logs || [])]
        };
      });
      if (deletedPhotoId) {
        const stillUsed = next.some(p => p.items.some(i => i.photoId === deletedPhotoId) || (p.manifest || []).some(m => m.photoId === deletedPhotoId));
        if (!stillUsed) void deletePhotoThumbnail(deletedPhotoId);
      }
      return next;
    });
    if (editingTakeOff?.item.id === itemId) {
      setEditingTakeOff(null);
    }
  };

  const handleCycleItemStatus = (projectId: string, itemId: string) => {
    const order: Array<'measured' | 'fabricated' | 'installed'> = ['measured', 'fabricated', 'installed'];
    const weight: Record<string, number> = { measured: 25, fabricated: 65, installed: 100 };
    setProjects(prev => prev.map(p => {
      if (p.id !== projectId) return p;
      let nextStatusLabel = '';
      let targetName = '';
      const nextItems = p.items.map(it => {
        if (it.id !== itemId) return it;
        const curr = it.workStatus || 'measured';
        const next = order[(order.indexOf(curr) + 1) % order.length];
        nextStatusLabel = next;
        targetName = it.name;
        return { ...it, workStatus: next };
      });
      const avgProgress = nextItems.length
        ? Math.round(nextItems.reduce((acc, it) => acc + (weight[it.workStatus || 'measured'] || 25), 0) / nextItems.length)
        : 0;
      const newLog: ProjectLog = {
        id: Math.random().toString(36).slice(2, 11),
        timestamp: Date.now(),
        type: 'status_change',
        message: `${targetName || 'Item'} marked ${nextStatusLabel.toUpperCase()}.`,
      };
      return { ...p, items: nextItems, progress: avgProgress, logs: [newLog, ...(p.logs || [])] };
    }));
  };

  const handleSaveToProject = (projectId: string, item: Omit<SavedItem, 'id' | 'timestamp'>) => {
    const now = Date.now();
    const itemId = Math.random().toString(36).slice(2, 11);
    const newItem: SavedItem = {
      ...item,
      id: itemId,
      timestamp: now
    };
    const newLog: ProjectLog = {
      id: Math.random().toString(36).slice(2, 11),
      timestamp: now,
      type: 'item_added',
      message: `Added ${item.type}: ${item.name}`
    };
    const targetProject = projects.find(p => p.id === projectId);
    setProjects(prev => prev.map(p => {
      if (p.id === projectId) {
        const nextItems = [newItem, ...p.items];
        return {
          ...p,
          items: nextItems,
          progress: computeProjectProgress(nextItems),
          logs: [newLog, ...(p.logs || [])]
        };
      }
      return p;
    }));
    showToast(
      `Logged "${item.name}" to ${targetProject?.name || 'Active Job'}`,
      () => handleDeleteProjectItem(projectId, itemId)
    );
  };

  const handleBatchSaveToProject = (projectId: string, items: Omit<SavedItem, 'id' | 'timestamp'>[]) => {
    if (!items.length) return;
    const now = Date.now();
    const created: SavedItem[] = items.map((item, idx) => ({
      ...item,
      id: `${Math.random().toString(36).slice(2, 9)}_${idx}`,
      timestamp: now + idx,
    }));
    const newLog: ProjectLog = {
      id: Math.random().toString(36).slice(2, 11),
      timestamp: now,
      type: 'item_added',
      message: `Walkdown batch: logged ${created.length} blanket/fitting tags`,
    };
    const targetProject = projects.find(p => p.id === projectId);
    setProjects(prev => prev.map(p => {
      if (p.id !== projectId) return p;
      const nextItems = [...created.reverse(), ...p.items];
      return {
        ...p,
        items: nextItems,
        progress: computeProjectProgress(nextItems),
        logs: [newLog, ...(p.logs || [])],
      };
    }));
    showToast(`Logged ${created.length} walkdown tags to ${targetProject?.name || 'Active Job'}`);
  };

  const handleUpdateProjectItem = (
    projectId: string,
    itemId: string,
    updated: Omit<SavedItem, 'id' | 'timestamp'>
  ) => {
    const now = Date.now();
    const newLog: ProjectLog = {
      id: Math.random().toString(36).slice(2, 11),
      timestamp: now,
      type: 'note_added',
      message: `Updated ${updated.type}: ${updated.name}`
    };
    setProjects(prev => prev.map(p => {
      if (p.id !== projectId) return p;
      return {
        ...p,
        items: p.items.map(i => (i.id === itemId ? { ...i, ...updated, timestamp: now } : i)),
        logs: [newLog, ...(p.logs || [])]
      };
    }));
    setEditingTakeOff(null);
    showToast(`Updated "${updated.name}"`);
  };

  const handleUpdateProjectSpec = (projectId: string, spec: ProjectSpec) => {
    setProjects(prev => prev.map(p => p.id === projectId ? { ...p, developmentSpec: spec } : p));
    addLog(projectId, 'Technical development specification generated by AI.', 'spec_developed');
  };

  const handleUpdateProjectPreset = (projectId: string, specPreset: ProjectSpecPreset) => {
    setProjects(prev => prev.map(p => (p.id === projectId ? { ...p, specPreset } : p)));
    addLog(projectId, `Updated job spec preset (${specPreset.thickness ?? 1.5}" • ${specPreset.jacketType || 'Standard'}).`);
    showToast('Job spec preset saved');
  };

  const handleSaveDraftTakeOff = (projectId: string, draftTakeOff: Partial<InsulationData>) => {
    setProjects(prev => prev.map(p => (p.id === projectId ? { ...p, draftTakeOff } : p)));
  };

  const handleCreateProject = (
    name: string,
    client: string,
    initialSpec?: ProjectSpec,
    specPreset?: ProjectSpecPreset
  ) => {
    const id = Math.random().toString(36).slice(2, 11);
    const newProject: Project = {
      id,
      name,
      client,
      location: 'Site Location',
      status: 'active',
      createdAt: Date.now(),
      items: [],
      notes: '',
      progress: 0,
      developmentSpec: initialSpec,
      specPreset,
      logs: [{ id: 'l1', timestamp: Date.now(), type: 'creation', message: 'Project initialized.' }]
    };
    setProjects(prev => [newProject, ...prev]);
    setActiveProjectId(id);
    showToast(`Active job set to "${name}"`);
  };

  const handleAddManifestEntry = (
    projectId: string,
    entry: Omit<MaterialManifestEntry, 'id' | 'timestamp'>
  ) => {
    const now = Date.now();
    const created: MaterialManifestEntry = {
      ...entry,
      id: `mf_${Math.random().toString(36).slice(2, 10)}`,
      timestamp: now,
    };
    const label = entry.kind === 'packing-slip' ? 'Packing slip' : 'Box label';
    const newLog: ProjectLog = {
      id: Math.random().toString(36).slice(2, 11),
      timestamp: now,
      type: 'item_added',
      message: `${label} logged (${entry.lines.length} line${entry.lines.length === 1 ? '' : 's'}${entry.poNumber ? ` • PO ${entry.poNumber}` : ''}).`,
    };
    setProjects(prev => prev.map(p => (
      p.id === projectId
        ? { ...p, manifest: [created, ...(p.manifest || [])], logs: [newLog, ...(p.logs || [])] }
        : p
    )));
    showToast(`Logged ${label.toLowerCase()} to project manifest`);
  };

  const handleDeleteManifestEntry = (projectId: string, entryId: string) => {
    setProjects(prev => {
      let deletedPhotoId: string | undefined;
      const next = prev.map(p => {
        if (p.id !== projectId) return p;
        const target = (p.manifest || []).find(m => m.id === entryId);
        deletedPhotoId = target?.photoId;
        return {
          ...p,
          manifest: (p.manifest || []).filter(m => m.id !== entryId),
        };
      });
      if (deletedPhotoId) {
        const stillUsed = next.some(
          p =>
            p.items.some(i => i.photoId === deletedPhotoId) ||
            (p.manifest || []).some(m => m.photoId === deletedPhotoId)
        );
        if (!stillUsed) void deletePhotoThumbnail(deletedPhotoId);
      }
      return next;
    });
  };

  const handleDeleteProject = (projectId: string) => {
    setProjects(prev => {
      const target = prev.find(p => p.id === projectId);
      const next = prev.filter(p => p.id !== projectId);
      if (target) {
        const remainingPhotoIds = new Set(
          next.flatMap(p => [
            ...p.items.map(i => i.photoId).filter(Boolean) as string[],
            ...(p.manifest || []).map(m => m.photoId).filter(Boolean) as string[],
          ])
        );
        for (const it of target.items) {
          if (it.photoId && !remainingPhotoIds.has(it.photoId)) {
            void deletePhotoThumbnail(it.photoId);
          }
        }
        for (const mf of target.manifest || []) {
          if (mf.photoId && !remainingPhotoIds.has(mf.photoId)) {
            void deletePhotoThumbnail(mf.photoId);
          }
        }
      }
      return next;
    });
    if (editingTakeOff?.projectId === projectId) {
      setEditingTakeOff(null);
    }
  };

  const handleUpdateStatus = (projectId: string, status: Project['status']) => {
    setProjects(prev => prev.map(p => {
      if (p.id !== projectId) return p;
      const newLog: ProjectLog = {
        id: Math.random().toString(36).slice(2, 11),
        timestamp: Date.now(),
        type: 'status_change',
        message: `Status changed to ${status}.`
      };
      return { ...p, status, logs: [newLog, ...(p.logs || [])] };
    }));
  };

  const handleNavigate = (tab: Tab, subTool?: AdvancedSubToolKey) => {
    setManagementSubTool(subTool ?? null);
    setActiveTab(tab);
  };

  const handleNavigateDestination = (target: AppPageDestination) => {
    const resolved = resolveDestinationNav(target);
    handleNavigate(resolved.tab, resolved.subTool);
  };

  const activeAppTheme = resolveAppTheme(settings);

  useEffect(() => {
    applyThemeToDocument(activeAppTheme);
  }, [activeAppTheme]);

  const handleUpdateProjectDrawings = (projectId: string, drawings: ProjectDrawing[]) => {
    setProjects(prev => prev.map(p => (p.id === projectId ? { ...p, drawings } : p)));
  };

  const handleUpdateProjectQa = (projectId: string, qaChecklists: ProjectQaChecklist[]) => {
    setProjects(prev => prev.map(p => (p.id === projectId ? { ...p, qaChecklists } : p)));
  };

  const handleUpdateProjectBidConfig = (projectId: string, bidConfig: ProjectBidConfig) => {
    setProjects(prev => prev.map(p => (p.id === projectId ? { ...p, bidConfig } : p)));
  };

  const handleDuplicateItem = (projectId: string, itemId: string) => {
    setProjects(prev => prev.map(p => {
      if (p.id !== projectId) return p;
      const source = p.items.find(i => i.id === itemId);
      if (!source) return p;
      const cloned: SavedItem = {
        ...source,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: `${source.name} (Copy)`,
        timestamp: Date.now(),
        workStatus: 'measured',
      };
      return {
        ...p,
        items: [cloned, ...p.items],
        logs: [{ id: Date.now().toString(), timestamp: Date.now(), type: 'item_added', message: `Duplicated "${source.name}"` }, ...p.logs],
      };
    }));
    showToast('Duplicated item in job');
  };

  const activeScreenTitle = (() => {
    switch (activeTab) {
      case Tab.LAYOUT: return 'Layouts';
      case Tab.INSULATION: return 'Take-Off';
      case Tab.ADVANCED: return 'Field';
      case Tab.NOTEPAD: return 'Notepad';
      case Tab.PROJECTS: return 'Jobs';
      case Tab.SETTINGS: return 'Settings';
      default: return 'Insulation Pro';
    }
  })();

  const handleToggleUiTheme = () => {
    setSettings(prev => {
      const cur = resolveAppTheme(prev);
      const nextId = getPairedOppositeThemeId(cur.id);
      const nextTheme = resolveAppTheme({ ...prev, appTheme: nextId });
      return {
        ...prev,
        appTheme: nextTheme.id,
        uiTheme: nextTheme.mode,
        themeColor: nextTheme.statusBarColor,
      };
    });
  };

  const handleOpenLayoutInDrafting = (params: LayoutParams) => {
    setEditingParams({ ...params });
    setActiveTab(Tab.LAYOUT);
  };

  const handleOpenTakeOffInLab = (projectId: string, item: SavedItem) => {
    setActiveProjectId(projectId);
    setEditingTakeOff({ projectId, item });
    const params = item.parameters as Partial<InsulationData> | undefined;
    if (params?.nominalSize) {
      updateGlobalPipeSpecs({
        nominal: params.nominalSize,
        material: params.pipeMaterial || globalPipeSpecs.material,
        od: params.pipeOD || globalPipeSpecs.od
      });
    }
    setActiveTab(Tab.INSULATION);
  };

  const handleJumpToItem = (projectId: string, item: SavedItem) => {
    setActiveProjectId(projectId);
    if (item.type === 'layout' && item.parameters) {
      handleOpenLayoutInDrafting(item.parameters as LayoutParams);
    } else {
      handleOpenTakeOffInLab(projectId, item);
    }
  };

  const handleSelectActiveProject = (projectId: string) => {
    setActiveProjectId(projectId);
    setEditingTakeOff(null);
    const proj = projects.find(p => p.id === projectId);
    if (proj) {
      showToast(`Switched active job to "${proj.name}"`);
    }
  };

  const updateGlobalPipeSpecs = (updates: Partial<GlobalPipeSpecs>) => {
    setGlobalPipeSpecs(prev => {
      const next = { ...prev, ...updates };
      if ((updates.nominal || updates.material) && next.nominal !== "Custom") {
        const sizeMap = PIPE_SIZES.find(s => s.nominal === next.nominal);
        if (sizeMap) {
          const isCopper = next.material.toLowerCase().includes('copper');
          next.od = (isCopper && sizeMap.cts > 0) ? sizeMap.cts : sizeMap.ips;
        }
      }
      return next;
    });
  };

  return (
    <LayoutWrapper
      activeTab={activeTab}
      setActiveTab={handleNavigate}
      title={activeScreenTitle}
      themeColor={activeAppTheme.statusBarColor}
      uiTheme={activeAppTheme.mode}
      appTheme={activeAppTheme}
      onToggleUiTheme={handleToggleUiTheme}
      hapticEnabled={settings.hapticFeedback}
      projects={projects}
      activeProjectId={resolvedActiveProjectId}
      onSelectActiveProject={handleSelectActiveProject}
      onJumpToItem={handleJumpToItem}
      settings={settings}
      features={settings.features}
    >
      <div className="h-full relative">
        {activeTab === Tab.HOME && (
          <CoverPage
            onNavigate={handleNavigate}
            onNavigateDestination={handleNavigateDestination}
            projects={projects}
            activeProject={projects.find((p) => p.id === resolvedActiveProjectId) || projects[0] || null}
            pipeSpecs={globalPipeSpecs}
            settings={settings}
            features={settings.features}
            onToggleWorkspaceMode={() =>
              setSettings((prev) => ({
                ...prev,
                workspaceMode: prev.workspaceMode === 'field' ? 'full' : 'field',
              }))
            }
          />
        )}
        <ErrorBoundary onReset={() => setActiveTab(Tab.HOME)}>
        <Suspense
          fallback={
            <div className="flex items-center justify-center h-64 text-[11px] font-black uppercase tracking-widest text-slate-400">
              Loading Module…
            </div>
          }
        >
        {activeTab === Tab.PROJECTS && (
          <ProjectList
            projects={projects}
            activeProjectId={resolvedActiveProjectId}
            onSetActiveProject={handleSelectActiveProject}
            onCreateProject={handleCreateProject}
            onDeleteProject={handleDeleteProject}
            onDeleteItem={handleDeleteProjectItem}
            onDeleteManifestEntry={handleDeleteManifestEntry}
            onCycleItemStatus={handleCycleItemStatus}
            onDuplicateItem={handleDuplicateItem}
            onUpdateDrawings={handleUpdateProjectDrawings}
            onUpdateQaChecklists={handleUpdateProjectQa}
            onUpdateBidConfig={handleUpdateProjectBidConfig}
            onUpdateStatus={handleUpdateStatus}
            onUpdateSpec={handleUpdateProjectSpec}
            onUpdatePreset={handleUpdateProjectPreset}
            onAddLog={(id, msg) => addLog(id, msg)}
            onOpenInDrafting={handleOpenLayoutInDrafting}
            onOpenTakeOff={handleOpenTakeOffInLab}
            settings={settings}
            features={settings.features}
          />
        )}
        {activeTab === Tab.INSULATION && (
          <InsulationCalc
            projects={nonArchivedProjects}
            activeProject={resolvedActiveProject}
            onSave={handleSaveToProject}
            onSaveDraft={handleSaveDraftTakeOff}
            editingItem={editingTakeOff}
            onUpdateItem={handleUpdateProjectItem}
            onCancelEdit={() => setEditingTakeOff(null)}
            pipeSpecs={globalPipeSpecs}
            onPipeSpecsChange={updateGlobalPipeSpecs}
            settings={settings}
            onUpdateSettings={(patch) => setSettings(prev => ({ ...prev, ...patch }))}
          />
        )}
        {activeTab === Tab.LAYOUT && (
          <LayoutCalc
            projects={nonArchivedProjects}
            activeProject={resolvedActiveProject}
            onSave={handleSaveToProject}
            initialParams={editingParams}
            pipeSpecs={globalPipeSpecs}
            onPipeSpecsChange={updateGlobalPipeSpecs}
            settings={settings}
            onUpdateSettings={(patch) => setSettings(prev => ({ ...prev, ...patch }))}
          />
        )}
        {activeTab === Tab.NOTEPAD && (
          <FieldNotepadView
            projects={nonArchivedProjects}
            activeProject={resolvedActiveProject}
          />
        )}
        {activeTab === Tab.ADVANCED && (
          <AdvancedTools
            initialSubTab={managementSubTool || undefined}
            pipeSpecs={globalPipeSpecs}
            settings={settings}
            activeProject={resolvedActiveProject}
            onSaveToProject={handleSaveToProject}
            onBatchSaveToProject={handleBatchSaveToProject}
            onAddManifestEntry={handleAddManifestEntry}
            onOpenInDrafting={handleOpenLayoutInDrafting}
          />
        )}
        {activeTab === Tab.SETTINGS && (
          <SettingsView
            settings={settings}
            setSettings={setSettings}
            projects={projects}
            onImportProjects={(importedProjects, importedSettings) => {
              setProjects(importedProjects);
              if (importedSettings) setSettings({ ...DEFAULT_SETTINGS, ...importedSettings });
              const activePhotoIds = importedProjects.flatMap(p => [
                ...p.items.map(i => i.photoId).filter(Boolean) as string[],
                ...(p.manifest || []).map(m => m.photoId).filter(Boolean) as string[],
              ]);
              void pruneOrphanPhotos(activePhotoIds);
            }}
          />
        )}
        </Suspense>
        </ErrorBoundary>

        {toast && (
          <div className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-[210] w-[calc(100%-2rem)] max-w-md animate-in slide-in-from-bottom-5 fade-in duration-200">
            <div className="bg-slate-900/95 backdrop-blur-md text-white px-4 py-3.5 rounded-2xl border border-emerald-500/30 shadow-2xl flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-[11px] font-black uppercase tracking-wide truncate">{toast.message}</span>
              </div>
              {toast.undo && (
                <button
                  type="button"
                  onClick={() => {
                    toast.undo?.();
                    setToast(null);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-orange-400 text-[11px] font-black uppercase tracking-widest flex items-center gap-1.5 shrink-0 active:scale-95 transition-all"
                >
                  <Undo2 className="w-3.5 h-3.5" /> Undo
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </LayoutWrapper>
  );
};

export default App;
