import React, { useState, useRef } from 'react';
import DashboardCustomizerSection from './DashboardCustomizerSection';
import { loadMediaBlob, loadNotepadEntries, saveMediaBlob, saveNotepadEntries } from '../../utils/notepadStore';
import { downloadZipArchive, ZipEntryInput } from '../../utils/zipBuilder';
import { decodeZipEntryText, readZipArchive } from '../../utils/zipReader';
import { pushCloudSnapshot, pullCloudSnapshot } from '../../utils/cloudSync';
import { AppLanguage, AppSettings, DraftingVisualSettings, FeatureFlags, Project, SavedSpecPreset, UnitReadoutMode } from '../../types';
import { APP_VERSION, DEFAULT_FEATURES, DEFAULT_SPEC_PRESETS, INSULATION_TYPES, JACKET_TYPES, PIPE_SYSTEMS } from '../../constants';
import { DEFAULT_LAP_MAX, DEFAULT_LAP_MIN, DEFAULT_LAP_STEP, formatLapOption, getLapOptions, getUnitReadoutMode, UNIT_MODE_OPTIONS, unitSettingsForMode } from '../../utils/units';
import {
  hasProxyAuth,
  setProxyAuth,
  clearProxyAuth,
  testProxyConnection
} from '../../services/geminiService';
import { exportAllPhotos, importPhotosBatch, pruneOrphanPhotos } from '../../utils/photoStore';
import { loadMaterialsGuide, saveMaterialsGuide } from '../../utils/materialManifest';
import { loadCustomSpecPresets, replaceCustomSpecPresets } from '../../utils/specPresets';
import { DEFAULT_DRAFTING_VISUALS } from '../layout/DraftingPrimitives';
import { ShieldCheck, KeyRound, CheckCircle2, AlertTriangle, Trash2, Wifi, Download, Upload, ChevronDown } from 'lucide-react';

interface SettingsViewProps {
  settings: AppSettings;
  setSettings: (settings: AppSettings) => void;
  projects?: Project[];
  onImportProjects?: (projects: Project[], settings?: Partial<AppSettings>) => void;
}

const SettingsView: React.FC<SettingsViewProps> = ({ settings, setSettings, projects = [], onImportProjects }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [savedAuth, setSavedAuth] = useState<boolean>(() => hasProxyAuth());
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [backupMsg, setBackupMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const crewImportRef = useRef<HTMLInputElement | null>(null);
  const zipRestoreRef = useRef<HTMLInputElement | null>(null);

  const handleSaveAuth = () => {
    if (!username.trim() || !password) return;
    setProxyAuth(username, password);
    setSavedAuth(true);
    setPassword('');
    setStatusMsg({ ok: true, text: 'Credentials saved locally in browser storage.' });
  };

  const handleClearAuth = () => {
    clearProxyAuth();
    setSavedAuth(false);
    setUsername('');
    setPassword('');
    setStatusMsg({ ok: false, text: 'Stored proxy credentials cleared.' });
  };

  const handleTest = async () => {
    setTesting(true);
    setStatusMsg(null);
    const res = await testProxyConnection();
    setStatusMsg({ ok: res.ok, text: res.message });
    setTesting(false);
  };


  const sanitizeImportedProjects = (rawProjects: unknown[]): Project[] =>
    rawProjects
      .filter((p: any) => p && typeof p === 'object')
      .map((p: any, idx: number) => ({
        id: typeof p.id === 'string' && p.id.trim() ? p.id : `restored_${Date.now()}_${idx}`,
        name: typeof p.name === 'string' && p.name.trim() ? p.name : `Imported Project ${idx + 1}`,
        client: typeof p.client === 'string' ? p.client : '',
        location: typeof p.location === 'string' ? p.location : '',
        status: p.status === 'completed' || p.status === 'archived' ? p.status : 'active',
        createdAt: typeof p.createdAt === 'number' && Number.isFinite(p.createdAt) ? p.createdAt : Date.now(),
        items: Array.isArray(p.items) ? p.items : [],
        notes: typeof p.notes === 'string' ? p.notes : '',
        specPreset: p.specPreset && typeof p.specPreset === 'object' ? p.specPreset : undefined,
        progress: typeof p.progress === 'number' && Number.isFinite(p.progress) ? p.progress : 0,
        logs: Array.isArray(p.logs) ? p.logs : [],
        manifest: Array.isArray(p.manifest) ? p.manifest : undefined,
      }));

  const handleExportFullZipBackup = async () => {
    try {
      const activePhotoIds = projects.flatMap(p => [
        ...p.items.map(i => i.photoId).filter(Boolean) as string[],
        ...(p.manifest || []).map(m => m.photoId).filter(Boolean) as string[],
      ]);
      await pruneOrphanPhotos(activePhotoIds);
      const photos = await exportAllPhotos();
      const photoCount = Object.keys(photos).length;
      let labelOffsets: Record<string, unknown> = {};
      try {
        const rawOffsets = localStorage.getItem('insul_pro_label_offsets_v1');
        if (rawOffsets) labelOffsets = JSON.parse(rawOffsets);
      } catch {
        labelOffsets = {};
      }
      const materialsGuide = loadMaterialsGuide();
      const customSpecPresets = loadCustomSpecPresets();
      const notes = loadNotepadEntries();
      const entries: ZipEntryInput[] = [];
      const payload = {
        schema: 'insulation-pro-full-backup-v2',
        version: APP_VERSION,
        exportedAt: new Date().toISOString(),
        settings,
        projects,
        photos,
        materialsGuide,
        labelOffsets,
        customSpecPresets,
        notepadEntries: notes,
      };
      entries.push({ name: 'insulation-pro-backup.json', data: JSON.stringify(payload, null, 2) });
      let mediaCount = 0;
      for (const note of notes) {
        for (const att of note.attachments || []) {
          const blob = await loadMediaBlob(att.id);
          if (!blob) continue;
          const buf = new Uint8Array(await blob.arrayBuffer());
          const safeName = (att.name || `${att.id}.bin`).replace(/[^a-zA-Z0-9._-]+/g, '_');
          entries.push({ name: `notepad-media/${att.id}-${safeName}`, data: buf });
          mediaCount++;
        }
      }
      const dateTag = new Date().toISOString().slice(0, 10);
      downloadZipArchive(`insulation-pro-full-backup-${dateTag}.zip`, entries);
      setBackupMsg({
        ok: true,
        text: `Exported full ZIP backup: ${projects.length} project(s), ${photoCount} field photo(s), ${notes.length} note(s), and ${mediaCount} media file(s).`,
      });
    } catch (err: any) {
      setBackupMsg({ ok: false, text: err?.message || 'Could not build full ZIP backup.' });
    }
  };


  const handleRestoreFullZipBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const entries = readZipArchive(bytes);
      const manifestEntry = entries.find((en) => en.name === 'insulation-pro-backup.json');
      if (!manifestEntry) {
        throw new Error('ZIP archive is missing insulation-pro-backup.json.');
      }
      const parsed = JSON.parse(decodeZipEntryText(manifestEntry));
      const rawProjects = Array.isArray(parsed.projects) ? parsed.projects : [];
      const importedProjects = sanitizeImportedProjects(rawProjects);

      // Restore IndexedDB project photos BEFORE onImportProjects (which prunes orphans)
      let restoredPhotos = 0;
      if (parsed?.photos && typeof parsed.photos === 'object') {
        restoredPhotos = await importPhotosBatch(parsed.photos);
      }
      if (Array.isArray(parsed?.materialsGuide)) {
        saveMaterialsGuide(parsed.materialsGuide);
      }
      if (Array.isArray(parsed?.customSpecPresets)) {
        replaceCustomSpecPresets(parsed.customSpecPresets);
      }
      if (parsed?.labelOffsets && typeof parsed.labelOffsets === 'object') {
        try {
          localStorage.setItem('insul_pro_label_offsets_v1', JSON.stringify(parsed.labelOffsets));
        } catch {
          // Ignore quota errors
        }
      }

      if (importedProjects.length > 0 && onImportProjects) {
        onImportProjects(importedProjects, parsed.settings);
      } else if (parsed.settings) {
        setSettings({ ...settings, ...parsed.settings });
      }
      const notes = Array.isArray(parsed.notepadEntries) ? parsed.notepadEntries : [];
      if (Array.isArray(parsed.notepadEntries)) {
        saveNotepadEntries(notes);
      }
      let restoredMedia = 0;
      const attMimeMap = new Map<string, string>();
      for (const n of notes) {
        for (const a of n.attachments || []) {
          attMimeMap.set(a.id, a.mimeType || 'application/octet-stream');
        }
      }
      for (const entry of entries) {
        if (!entry.name.startsWith('notepad-media/')) continue;
        const fname = entry.name.slice('notepad-media/'.length);
        const dashIdx = fname.indexOf('-');
        const attId = dashIdx > 0 ? fname.slice(0, dashIdx) : fname;
        if (!attId) continue;
        const mime = attMimeMap.get(attId) || 'application/octet-stream';
        const blob = new Blob([entry.data.buffer as ArrayBuffer], { type: mime });
        await saveMediaBlob(attId, blob);
        restoredMedia++;
      }
      setBackupMsg({
        ok: true,
        text: `Restored ${importedProjects.length} project(s), ${restoredPhotos} field photo(s), ${notes.length} note(s), and ${restoredMedia} media file(s) from ZIP backup.`,
      });
    } catch (err: any) {
      setBackupMsg({ ok: false, text: err?.message || 'Could not restore ZIP backup.' });
    } finally {
      e.target.value = '';
    }
  };

  const handleExportCrewPresetPack = () => {
    const crewPack = {
      schema: 'insulation-pro-crew-pack-v1',
      exportedAt: new Date().toISOString(),
      appTheme: settings.appTheme || undefined,
      uiTheme: settings.uiTheme || 'daylight',
      dashboard: settings.dashboard || null,
      specPresets: settings.specPresets || [],
      layoutPresets: settings.layoutPresets || [],
    };
    const blob = new Blob([JSON.stringify(crewPack, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `insulation-pro-crew-presets-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBackupMsg({ ok: true, text: 'Exported Crew Spec & Dashboard Pack (no personal projects or notes included).' });
  };

  const handleImportCrewPresetPack = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (parsed.schema !== 'insulation-pro-crew-pack-v1') {
        throw new Error('Not a valid Crew Spec & Dashboard Pack JSON.');
      }
      setSettings({
        ...settings,
        appTheme: parsed.appTheme || settings.appTheme,
        uiTheme: parsed.uiTheme || settings.uiTheme,
        dashboard: parsed.dashboard || settings.dashboard,
        specPresets: Array.isArray(parsed.specPresets) ? parsed.specPresets : settings.specPresets,
        layoutPresets: Array.isArray(parsed.layoutPresets) ? parsed.layoutPresets : settings.layoutPresets,
      });
      setBackupMsg({ ok: true, text: 'Imported Crew Spec Presets & Dashboard layout.' });
    } catch (err: any) {
      setBackupMsg({ ok: false, text: err?.message || 'Could not import Crew Pack.' });
    } finally {
      e.target.value = '';
    }
  };

  const handleExportBackup = async () => {
    const activePhotoIds = projects.flatMap(p => [
      ...p.items.map(i => i.photoId).filter(Boolean) as string[],
      ...(p.manifest || []).map(m => m.photoId).filter(Boolean) as string[],
    ]);
    await pruneOrphanPhotos(activePhotoIds);
    const photos = await exportAllPhotos();
    const photoCount = Object.keys(photos).length;
    let labelOffsets: Record<string, unknown> = {};
    try {
      const rawOffsets = localStorage.getItem('insul_pro_label_offsets_v1');
      if (rawOffsets) labelOffsets = JSON.parse(rawOffsets);
    } catch {
      labelOffsets = {};
    }
    const materialsGuide = loadMaterialsGuide();
    const customSpecPresets = loadCustomSpecPresets();
    const notepadEntries = loadNotepadEntries();
    const payload = {
      app: 'Insulation Pro',
      version: APP_VERSION,
      exportedAt: new Date().toISOString(),
      settings,
      projects,
      photos,
      materialsGuide,
      labelOffsets,
      customSpecPresets,
      notepadEntries,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `insulation-pro-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBackupMsg({
      ok: true,
      text: `Exported ${projects.length} project(s), settings, and ${photoCount} embedded field photo(s).`
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onImportProjects) {
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const rawProjects = Array.isArray(parsed) ? parsed : parsed?.projects;
      if (!Array.isArray(rawProjects)) {
        throw new Error('Invalid backup file: missing projects array.');
      }
      const importedProjects: Project[] = sanitizeImportedProjects(rawProjects);
      if (importedProjects.length === 0 && rawProjects.length > 0) {
        throw new Error('Invalid backup file: no valid project records found.');
      }
      let restoredPhotos = 0;
      if (parsed?.photos && typeof parsed.photos === 'object') {
        restoredPhotos = await importPhotosBatch(parsed.photos);
      }
      if (Array.isArray(parsed?.materialsGuide)) {
        saveMaterialsGuide(parsed.materialsGuide);
      }
      if (Array.isArray(parsed?.customSpecPresets)) {
        replaceCustomSpecPresets(parsed.customSpecPresets);
      }
      if (Array.isArray(parsed?.notepadEntries)) {
        saveNotepadEntries(parsed.notepadEntries);
      }
      if (parsed?.labelOffsets && typeof parsed.labelOffsets === 'object') {
        try {
          localStorage.setItem('insul_pro_label_offsets_v1', JSON.stringify(parsed.labelOffsets));
        } catch {
          // Ignore quota errors
        }
      }
      onImportProjects(importedProjects, parsed?.settings);
      setBackupMsg({
        ok: true,
        text: `Restored ${importedProjects.length} project(s) and ${restoredPhotos} field photo(s) from backup.`
      });
    } catch (err: any) {
      setBackupMsg({ ok: false, text: err?.message || 'Could not parse backup JSON.' });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const unitMode: UnitReadoutMode = getUnitReadoutMode(settings);
  const presetsEnabled = settings.showPresets === true;
  const setPresetsEnabled = (next: boolean) => {
    setSettings({
      ...settings,
      showPresets: next,
      features: { ...DEFAULT_FEATURES, ...(settings.features || {}), specPresets: next },
    });
  };
  const [openSections, setOpenSections] = useState<{ auth: boolean; features: boolean; backup: boolean; presets: boolean }>({
    auth: true,
    features: true,
    backup: true,
    presets: true,
  });
  const [newPresetName, setNewPresetName] = useState('');
  const [newPresetSystem, setNewPresetSystem] = useState(PIPE_SYSTEMS[0]);
  const [newPresetInsul, setNewPresetInsul] = useState(INSULATION_TYPES[0]);
  const [newPresetJacket, setNewPresetJacket] = useState(JACKET_TYPES[0]);
  const [newPresetThk, setNewPresetThk] = useState(1.5);
  const [newPresetLayers, setNewPresetLayers] = useState<1 | 2>(1);
  const [activeSettingsTab, setActiveSettingsTab] = useState<'appearance' | 'units' | 'backups' | 'system'>('appearance');
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const selectSettingsTab = (tab: 'appearance' | 'units' | 'backups' | 'system') => {
    setActiveSettingsTab(tab);
    if (tab === 'units') setOpenSections(prev => ({ ...prev, presets: true }));
    if (tab === 'backups') setOpenSections(prev => ({ ...prev, backup: true, features: true }));
    if (tab === 'system') setOpenSections(prev => ({ ...prev, auth: true }));
  };
  const toggleSection = (key: 'auth' | 'features' | 'backup' | 'presets') =>
    setOpenSections(prev => ({ ...prev, [key]: !prev[key] }));
  const draftingVisuals: DraftingVisualSettings = {
    ...DEFAULT_DRAFTING_VISUALS,
    ...(settings.draftingVisuals || {}),
  };
  const [labelsResetMsg, setLabelsResetMsg] = useState(false);

  const updateDraftingVisuals = (patch: Partial<DraftingVisualSettings>) => {
    setSettings({
      ...settings,
      draftingVisuals: {
        ...draftingVisuals,
        ...patch,
      },
    });
  };

  return (
    <div className="p-4 space-y-5 pb-6">
      <div className="ip-seg-bar sticky top-0 z-30 -mx-4 px-3 py-2 border-b shadow-sm">
        <div className="grid grid-cols-4 gap-1">
          {[
            { id: 'appearance', label: 'Themes' },
            { id: 'units', label: 'Units' },
            { id: 'backups', label: 'Backups' },
            { id: 'system', label: 'AI / App' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => selectSettingsTab(t.id as any)}
              className={`min-h-[40px] px-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all ${
                activeSettingsTab === t.id ? 'ip-seg-active' : 'text-slate-400 hover:bg-white/5'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {activeSettingsTab === 'appearance' && (
        <section className="space-y-3">
          <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Quick Presets</h2>
          <div className="bg-slate-900 rounded-3xl border border-white/10 p-4 flex justify-between items-center gap-3 shadow-xl">
            <div>
              <span className="block font-bold text-sm text-slate-200">Show Presets Across App</span>
              <span className="text-[11px] font-semibold text-slate-500">
                Plant spec, layout, thermal &amp; job spec presets (hidden by default)
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={presetsEnabled}
              aria-label="Show Presets Across App"
              onClick={() => setPresetsEnabled(!presetsEnabled)}
              className={`w-12 h-6 rounded-full transition-colors relative shrink-0 ${presetsEnabled ? 'bg-orange-600' : 'bg-slate-700'}`}
            >
              <div className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${presetsEnabled ? 'translate-x-6' : 'translate-x-0'}`} />
            </button>
          </div>
        </section>
      )}
      {activeSettingsTab === 'appearance' && (
        <DashboardCustomizerSection settings={settings} setSettings={setSettings} />
      )}
      {activeSettingsTab === 'system' && (
      <section className="space-y-3">
        <button
          type="button"
          onClick={() => toggleSection('auth')}
          className="w-full flex items-center justify-between px-1 text-left"
        >
          <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest">Cloud Run AI Proxy Auth</h2>
          <div className="flex items-center gap-2">
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-widest ${savedAuth ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'}`}>
              {savedAuth ? 'Configured' : 'Not Set'}
            </span>
            <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${openSections.auth ? 'rotate-180' : ''}`} />
          </div>
        </button>
        {openSections.auth && <div className="bg-slate-900 rounded-3xl border border-white/10 p-5 space-y-4 shadow-xl">
          <div className="flex items-center gap-3 text-slate-300">
            <KeyRound className="w-4 h-4 text-orange-400 shrink-0" />
            <p className="text-[11px] font-semibold leading-snug text-slate-400">
              AI tools authenticate to your shared Cloud Run proxy via Basic Auth stored only on this device.
            </p>
          </div>
          <div className="space-y-3">
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Cloud Run Username"
              autoComplete="username"
              className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white placeholder:text-slate-500 outline-none focus:border-orange-500"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Cloud Run Password"
              autoComplete="current-password"
              className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white placeholder:text-slate-500 outline-none focus:border-orange-500"
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleSaveAuth}
              disabled={!username.trim() || !password}
              className="flex-1 py-3 bg-orange-600 text-white rounded-xl text-[11px] font-black uppercase tracking-widest disabled:opacity-40 active:scale-95 transition-all"
            >
              Save Credentials
            </button>
            <button
              onClick={handleTest}
              disabled={testing}
              className="px-4 py-3 bg-slate-800 border border-white/10 text-slate-200 rounded-xl text-[11px] font-black uppercase tracking-widest flex items-center gap-1.5 active:scale-95 transition-all disabled:opacity-50"
            >
              <Wifi className="w-3.5 h-3.5" /> {testing ? 'Testing...' : 'Test'}
            </button>
            {savedAuth && (
              <button
                onClick={handleClearAuth}
                aria-label="Clear saved credentials"
                className="px-3 py-3 bg-rose-500/15 border border-rose-500/30 text-rose-400 rounded-xl active:scale-95 transition-all"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
          {statusMsg && (
            <div className={`p-3 rounded-xl border text-[11px] font-bold flex items-start gap-2 ${statusMsg.ok ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-amber-500/10 border-amber-500/30 text-amber-300'}`}>
              {statusMsg.ok ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />}
              <span>{statusMsg.text}</span>
            </div>
          )}
        </div>}
      </section>

      )}
      {activeSettingsTab === 'units' && (
      <section className="space-y-3">
        <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Language &amp; Role Mode</h2>
        <div className="bg-slate-900 rounded-3xl border border-white/10 p-4 space-y-4 shadow-xl">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="block font-bold text-sm text-slate-200">Interface Language</span>
              <span className="text-[11px] font-semibold text-slate-500">English • Français • Español</span>
            </div>
            <div className="flex gap-1 bg-slate-950 p-1 rounded-xl border border-white/10">
              {(['en', 'fr', 'es'] as AppLanguage[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setSettings({ ...settings, language: code })}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-black uppercase transition-all ${
                    (settings.language || 'en') === code ? 'bg-orange-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/10">
            <div>
              <span className="block font-bold text-sm text-slate-200">Workspace Complexity</span>
              <span className="text-[11px] font-semibold text-slate-500">Field Mode hides PM, Receiving &amp; Labor clutter</span>
            </div>
            <div className="flex gap-1 bg-slate-950 p-1 rounded-xl border border-white/10">
              <button
                type="button"
                onClick={() => setSettings({ ...settings, workspaceMode: 'field' })}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-black uppercase transition-all ${
                  settings.workspaceMode === 'field' ? 'bg-orange-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Field
              </button>
              <button
                type="button"
                onClick={() => setSettings({ ...settings, workspaceMode: 'full' })}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-black uppercase transition-all ${
                  (settings.workspaceMode || 'full') === 'full' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Full PM
              </button>
            </div>
          </div>
        </div>
      </section>
      )}

      {activeSettingsTab === 'units' && (
      <section className="space-y-3">
        <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Unit & Shop Allowance Preferences</h2>
        <div className="bg-slate-900 rounded-3xl border border-white/10 divide-y divide-white/5 overflow-hidden shadow-xl">
          <div className="p-4 space-y-2.5">
            <div className="flex justify-between items-center">
              <span className="font-bold text-sm text-slate-200">Unit &amp; Readout Mode</span>
              <span className="text-[11px] font-black uppercase tracking-wider text-orange-400">
                {UNIT_MODE_OPTIONS.find(o => o.id === unitMode)?.label}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5 bg-slate-800 p-1.5 rounded-2xl">
              {UNIT_MODE_OPTIONS.map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSettings({ ...settings, ...unitSettingsForMode(opt.id) })}
                  className={`py-2 px-1 rounded-xl text-[11px] font-black uppercase tracking-tight transition-all ${unitMode === opt.id ? 'bg-orange-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
                >
                  {opt.shortLabel}
                </button>
              ))}
            </div>
          </div>
          <div className="p-4 flex justify-between items-center">
            <span className="font-bold text-sm text-slate-200">Display Precision</span>
            <select
              value={settings.precision}
              onChange={(e) => setSettings({ ...settings, precision: parseInt(e.target.value, 10) })}
              className="bg-slate-800 border border-white/10 text-white rounded-xl px-3 py-1.5 text-sm font-bold outline-none"
            >
              <option value={2}>0.00</option>
              <option value={3}>0.000</option>
              <option value={4}>0.0000</option>
            </select>
          </div>
          <div className="p-4 flex justify-between items-center">
            <span className="font-bold text-sm text-slate-200">Default Seam Lap</span>
            <select
              value={settings.defaultLap ?? 1.5}
              onChange={(e) => setSettings({ ...settings, defaultLap: parseFloat(e.target.value) })}
              className="bg-slate-800 border border-white/10 text-white rounded-xl px-3 py-1.5 text-sm font-bold outline-none"
            >
              {getLapOptions(settings, settings.defaultLap ?? 1.5).map((v) => (
                <option key={v} value={v}>
                  {formatLapOption(v, settings.unitSystem, settings.imperialDisplay)}
                </option>
              ))}
            </select>
          </div>
          <div className="p-4 space-y-2.5">
            <div className="flex justify-between items-center">
              <div>
                <span className="block font-bold text-sm text-slate-200">Lap Length Dropdown Range</span>
                <span className="text-[11px] font-semibold text-slate-500">Applies to Layouts &amp; Take-Off lap menus</span>
              </div>
              <span className="text-[11px] font-black uppercase tracking-wider text-orange-400">
                {formatLapOption(settings.lapMin ?? DEFAULT_LAP_MIN, settings.unitSystem, settings.imperialDisplay)} – {formatLapOption(settings.lapMax ?? DEFAULT_LAP_MAX, settings.unitSystem, settings.imperialDisplay)}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <label className="text-[11px] font-black uppercase text-slate-500 ml-1">Min</label>
                <select
                  value={settings.lapMin ?? DEFAULT_LAP_MIN}
                  onChange={(e) => {
                    const nextMin = parseFloat(e.target.value);
                    const curMax = settings.lapMax ?? DEFAULT_LAP_MAX;
                    setSettings({
                      ...settings,
                      lapMin: nextMin,
                      lapMax: Math.max(nextMin, curMax),
                    });
                  }}
                  className="w-full bg-slate-800 border border-white/10 text-white rounded-xl px-2.5 py-2 text-xs font-bold outline-none"
                >
                  {[0, 0.5, 1, 1.5, 2].map((v) => (
                    <option key={v} value={v}>
                      {formatLapOption(v, settings.unitSystem, settings.imperialDisplay)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-black uppercase text-slate-500 ml-1">Max</label>
                <select
                  value={settings.lapMax ?? DEFAULT_LAP_MAX}
                  onChange={(e) => {
                    const nextMax = parseFloat(e.target.value);
                    const curMin = settings.lapMin ?? DEFAULT_LAP_MIN;
                    setSettings({
                      ...settings,
                      lapMin: Math.min(curMin, nextMax),
                      lapMax: nextMax,
                    });
                  }}
                  className="w-full bg-slate-800 border border-white/10 text-white rounded-xl px-2.5 py-2 text-xs font-bold outline-none"
                >
                  {[2, 3, 4, 5, 6, 8, 10, 12].map((v) => (
                    <option key={v} value={v}>
                      {formatLapOption(v, settings.unitSystem, settings.imperialDisplay)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-black uppercase text-slate-500 ml-1">Step</label>
                <select
                  value={settings.lapStep ?? DEFAULT_LAP_STEP}
                  onChange={(e) => setSettings({ ...settings, lapStep: parseFloat(e.target.value) })}
                  className="w-full bg-slate-800 border border-white/10 text-white rounded-xl px-2.5 py-2 text-xs font-bold outline-none"
                >
                  <option value={0.25}>1/4"</option>
                  <option value={0.5}>1/2"</option>
                  <option value={1}>1"</option>
                </select>
              </div>
            </div>
          </div>
          <div className="p-4 flex justify-between items-center">
            <span className="font-bold text-sm text-slate-200">Jacket Gauge</span>
            <select
              value={settings.jacketGauge ?? 0.016}
              onChange={(e) => setSettings({ ...settings, jacketGauge: parseFloat(e.target.value) })}
              className="bg-slate-800 border border-white/10 text-white rounded-xl px-3 py-1.5 text-sm font-bold outline-none"
            >
              <option value={0.016}>0.016" Aluminum</option>
              <option value={0.02}>0.020" Aluminum / PVC</option>
              <option value={0.024}>0.024" Heavy Aluminum</option>
              <option value={0.032}>0.032" Stainless / Heavy</option>
            </select>
          </div>
        </div>
      </section>

      )}
      {activeSettingsTab === 'appearance' && (
      <section className="space-y-3">
        <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Interface & Field Ergonomics</h2>
        <div className="bg-slate-900 rounded-3xl border border-white/10 divide-y divide-white/5 overflow-hidden shadow-xl">
          <div className="p-4 flex justify-between items-center">
            <div>
              <span className="block font-bold text-sm text-slate-200">Daylight Blueprint Mode</span>
              <span className="text-[11px] font-semibold text-slate-500">High-contrast light Drafting Board for sunlit pipe racks</span>
            </div>
            <button
              type="button"
              onClick={() => setSettings({ ...settings, daylightMode: !settings.daylightMode })}
              className={`w-12 h-6 rounded-full transition-colors relative ${settings.daylightMode ? 'bg-orange-600' : 'bg-slate-700'}`}
            >
              <div className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${settings.daylightMode ? 'translate-x-6' : 'translate-x-0'}`} />
            </button>
          </div>
          <div className="p-4 flex justify-between items-center">
            <span className="font-bold text-sm text-slate-200">Show Layout Grid</span>
            <button
              onClick={() => setSettings({ ...settings, showGrid: !settings.showGrid })}
              className={`w-12 h-6 rounded-full transition-colors relative ${settings.showGrid ? 'bg-orange-600' : 'bg-slate-700'}`}
            >
              <div className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${settings.showGrid ? 'translate-x-6' : 'translate-x-0'}`} />
            </button>
          </div>
          <div className="p-4 flex justify-between items-center">
            <div>
              <span className="block font-bold text-sm text-slate-200">Keep Screen Awake</span>
              <span className="text-[11px] font-semibold text-slate-500">Prevents sleep on Layouts & Take-Off tabs</span>
            </div>
            <button
              onClick={() => setSettings({ ...settings, wakeLock: settings.wakeLock === false })}
              className={`w-12 h-6 rounded-full transition-colors relative ${settings.wakeLock !== false ? 'bg-orange-600' : 'bg-slate-700'}`}
            >
              <div className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${settings.wakeLock !== false ? 'translate-x-6' : 'translate-x-0'}`} />
            </button>
          </div>
          <div className="p-4 flex justify-between items-center">
            <span className="font-bold text-sm text-slate-200">Haptic Feedback</span>
            <button
              onClick={() => setSettings({ ...settings, hapticFeedback: !settings.hapticFeedback })}
              className={`w-12 h-6 rounded-full transition-colors relative ${settings.hapticFeedback ? 'bg-orange-600' : 'bg-slate-700'}`}
            >
              <div className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${settings.hapticFeedback ? 'translate-x-6' : 'translate-x-0'}`} />
            </button>
          </div>
          <div className="p-4 flex justify-between items-center">
            <span className="font-bold text-sm text-slate-200">Header Accent</span>
            <div className="flex gap-2">
              {['#0f172a', '#4338ca', '#b91c1c', '#065f46'].map(color => (
                <button
                  key={color}
                  onClick={() => setSettings({ ...settings, themeColor: color })}
                  className={`w-6 h-6 rounded-full border-2 transition-transform ${settings.themeColor === color ? 'border-orange-400 scale-125' : 'border-white/20'}`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      )}
      {activeSettingsTab === 'appearance' && (
      <section className="space-y-3">
        <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Layout Visualizations</h2>
        <div className="bg-slate-900 rounded-3xl border border-white/10 divide-y divide-white/5 overflow-hidden shadow-xl">
          <div className="p-4 flex justify-between items-center">
            <div>
              <span className="block font-bold text-sm text-slate-200">Show Dimension Lines</span>
              <span className="text-[11px] font-semibold text-slate-500">Toggle dimension arrows &amp; measurement callouts</span>
            </div>
            <button
              type="button"
              onClick={() => updateDraftingVisuals({ showDimensions: !draftingVisuals.showDimensions })}
              className={`w-12 h-6 rounded-full transition-colors relative ${draftingVisuals.showDimensions ? 'bg-orange-600' : 'bg-slate-700'}`}
            >
              <div className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${draftingVisuals.showDimensions ? 'translate-x-6' : 'translate-x-0'}`} />
            </button>
          </div>
          <div className="p-4 flex justify-between items-center">
            <div>
              <span className="block font-bold text-sm text-slate-200">Show Pattern Labels</span>
              <span className="text-[11px] font-semibold text-slate-500">Toggle arc, radius, and view title labels</span>
            </div>
            <button
              type="button"
              onClick={() => updateDraftingVisuals({ showLabels: !draftingVisuals.showLabels })}
              className={`w-12 h-6 rounded-full transition-colors relative ${draftingVisuals.showLabels ? 'bg-orange-600' : 'bg-slate-700'}`}
            >
              <div className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${draftingVisuals.showLabels ? 'translate-x-6' : 'translate-x-0'}`} />
            </button>
          </div>
          <div className="p-4 flex justify-between items-center">
            <div>
              <span className="block font-bold text-sm text-slate-200">Movable Labels &amp; Dimensions</span>
              <span className="text-[11px] font-semibold text-slate-500">Drag any label or dimension directly on the Drafting Board</span>
            </div>
            <button
              type="button"
              onClick={() => updateDraftingVisuals({ allowDragLabels: !draftingVisuals.allowDragLabels })}
              className={`w-12 h-6 rounded-full transition-colors relative ${draftingVisuals.allowDragLabels ? 'bg-orange-600' : 'bg-slate-700'}`}
            >
              <div className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${draftingVisuals.allowDragLabels ? 'translate-x-6' : 'translate-x-0'}`} />
            </button>
          </div>
          <div className="p-4 flex justify-between items-center">
            <span className="font-bold text-sm text-slate-200">Label Text Size</span>
            <select
              value={draftingVisuals.labelScale}
              onChange={(e) => updateDraftingVisuals({ labelScale: parseFloat(e.target.value) })}
              className="bg-slate-800 border border-white/10 text-white rounded-xl px-3 py-1.5 text-sm font-bold outline-none"
            >
              <option value={0.85}>Compact (0.85×)</option>
              <option value={1}>Standard (1.0×)</option>
              <option value={1.15}>Readable (1.15×)</option>
              <option value={1.3}>Large (1.3×)</option>
              <option value={1.5}>XL Shop (1.5×)</option>
            </select>
          </div>
          <div className="p-4 flex justify-between items-center">
            <span className="font-bold text-sm text-slate-200">Label Backdrop</span>
            <select
              value={draftingVisuals.labelBackground}
              onChange={(e) => updateDraftingVisuals({ labelBackground: e.target.value as DraftingVisualSettings['labelBackground'] })}
              className="bg-slate-800 border border-white/10 text-white rounded-xl px-3 py-1.5 text-sm font-bold outline-none"
            >
              <option value="pill">High-Contrast Pill</option>
              <option value="solid">Solid Box</option>
              <option value="none">Transparent</option>
            </select>
          </div>
          <div className="p-4 flex justify-between items-center">
            <span className="font-bold text-sm text-slate-200">Dimension Color</span>
            <div className="flex gap-2">
              {['#38bdf8', '#fbbf24', '#34d399', '#94a3b8'].map(color => (
                <button
                  key={color}
                  type="button"
                  onClick={() => updateDraftingVisuals({ dimensionColor: color })}
                  className={`w-6 h-6 rounded-full border-2 transition-transform ${draftingVisuals.dimensionColor === color ? 'border-white scale-125' : 'border-white/20'}`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
          <div className="p-4 flex justify-between items-center">
            <span className="font-bold text-sm text-slate-200">Label Text Color</span>
            <div className="flex gap-2">
              {['#f8fafc', '#fbbf24', '#38bdf8', '#a7f3d0'].map(color => (
                <button
                  key={color}
                  type="button"
                  onClick={() => updateDraftingVisuals({ labelColor: color })}
                  className={`w-6 h-6 rounded-full border-2 transition-transform ${draftingVisuals.labelColor === color ? 'border-orange-400 scale-125' : 'border-white/20'}`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
          <div className="p-4 flex justify-between items-center gap-3">
            <div>
              <span className="block font-bold text-sm text-slate-200">Saved Label Positions</span>
              <span className="text-[11px] font-semibold text-slate-500">
                {labelsResetMsg ? 'All moved labels reset to default positions.' : 'Restore all dragged labels & dimensions to defaults'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                try { localStorage.removeItem('insul_pro_label_offsets_v1'); } catch {}
                setLabelsResetMsg(true);
                setTimeout(() => setLabelsResetMsg(false), 3000);
              }}
              className="px-3 py-2 rounded-xl bg-slate-800 border border-white/10 text-[11px] font-black uppercase tracking-widest text-amber-300 hover:bg-slate-700 active:scale-95 transition-all shrink-0"
            >
              Reset All
            </button>
          </div>
        </div>
      </section>

      )}
      {activeSettingsTab === 'units' && (
      <section className="space-y-3">
        <button
          type="button"
          onClick={() => toggleSection('presets')}
          className="w-full flex items-center justify-between px-1 text-left"
        >
          <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest">Saved Job Spec Presets</h2>
          <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${openSections.presets ? 'rotate-180' : ''}`} />
        </button>
        {openSections.presets && (
          <div className="bg-slate-900 rounded-3xl border border-white/10 p-4 space-y-3 shadow-xl">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
              <div>
                <span className="block font-bold text-sm text-slate-200">Show Presets Across App</span>
                <span className="text-[11px] font-semibold text-slate-500">
                  Enable 1-tap presets in Take-Off, Layouts, Thermal &amp; Jobs
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={presetsEnabled}
                aria-label="Enable Presets Across App"
                onClick={() => setPresetsEnabled(!presetsEnabled)}
                className={`w-12 h-6 rounded-full transition-colors relative shrink-0 ${presetsEnabled ? 'bg-orange-600' : 'bg-slate-700'}`}
              >
                <div className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${presetsEnabled ? 'translate-x-6' : 'translate-x-0'}`} />
              </button>
            </div>
            <div className="space-y-2">
              {[...DEFAULT_SPEC_PRESETS, ...(settings.specPresets || [])].map(p => {
                const isCustom = (settings.specPresets || []).some(c => c.id === p.id);
                return (
                  <div key={p.id} className="flex items-center justify-between gap-2 bg-slate-800/70 px-3 py-2.5 rounded-2xl border border-white/5">
                    <div className="min-w-0">
                      <span className="block text-xs font-black text-white truncate">{p.name}</span>
                      <span className="block text-[11px] font-semibold text-slate-400 truncate">
                        {p.pipeSystem} • {p.thickness}" × {p.layerCount}L • {p.jacketType}
                      </span>
                    </div>
                    {isCustom ? (
                      <button
                        type="button"
                        onClick={() => setSettings({
                          ...settings,
                          specPresets: (settings.specPresets || []).filter(c => c.id !== p.id),
                        })}
                        className="p-2 rounded-xl bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 shrink-0"
                        aria-label="Delete preset"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <span className="text-[11px] font-black uppercase text-slate-500 px-2">Built-in</span>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="pt-2 border-t border-white/10 space-y-2">
              <input
                type="text"
                value={newPresetName}
                onChange={e => setNewPresetName(e.target.value)}
                placeholder="New preset name (e.g. Glycol 2in PVC)"
                className="w-full bg-slate-800 border border-white/10 rounded-xl px-3 py-2 text-xs font-bold text-white outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <select value={newPresetSystem} onChange={e => setNewPresetSystem(e.target.value)} className="bg-slate-800 border border-white/10 rounded-xl px-2.5 py-2 text-xs font-bold text-white outline-none">
                  {PIPE_SYSTEMS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <select value={newPresetJacket} onChange={e => setNewPresetJacket(e.target.value)} className="bg-slate-800 border border-white/10 rounded-xl px-2.5 py-2 text-xs font-bold text-white outline-none">
                  {JACKET_TYPES.map(j => <option key={j} value={j}>{j}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <select value={newPresetInsul} onChange={e => setNewPresetInsul(e.target.value)} className="bg-slate-800 border border-white/10 rounded-xl px-2 py-2 text-xs font-bold text-white outline-none">
                  {INSULATION_TYPES.map(i => <option key={i} value={i}>{i}</option>)}
                </select>
                <select value={newPresetThk} onChange={e => setNewPresetThk(parseFloat(e.target.value))} className="bg-slate-800 border border-white/10 rounded-xl px-2 py-2 text-xs font-bold text-white outline-none">
                  {[0.5, 1, 1.5, 2, 2.5, 3, 4].map(t => <option key={t} value={t}>{t}"</option>)}
                </select>
                <select value={newPresetLayers} onChange={e => setNewPresetLayers(parseInt(e.target.value, 10) as 1 | 2)} className="bg-slate-800 border border-white/10 rounded-xl px-2 py-2 text-xs font-bold text-white outline-none">
                  <option value={1}>1 Layer</option>
                  <option value={2}>2 Layers</option>
                </select>
              </div>
              <button
                type="button"
                disabled={!newPresetName.trim()}
                onClick={() => {
                  const created: SavedSpecPreset = {
                    id: `preset-${Date.now()}`,
                    name: newPresetName.trim(),
                    pipeSystem: newPresetSystem,
                    insulationType: newPresetInsul,
                    jacketType: newPresetJacket,
                    thickness: newPresetThk,
                    layerCount: newPresetLayers,
                    rollWidth: 36,
                    overlap: settings.defaultLap ?? 1.5,
                  };
                  setSettings({ ...settings, specPresets: [...(settings.specPresets || []), created] });
                  setNewPresetName('');
                }}
                className="w-full py-2.5 bg-orange-600 text-white rounded-xl text-[11px] font-black uppercase tracking-widest disabled:opacity-40 active:scale-95 transition-all"
              >
                Save Spec Preset
              </button>
            </div>
          </div>
        )}
      </section>

      )}
      {activeSettingsTab === 'backups' && (
      <section className="space-y-3">
        <button
          type="button"
          onClick={() => toggleSection('features')}
          className="w-full flex items-center justify-between px-1 text-left"
        >
          <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest">Feature Visibility</h2>
          <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${openSections.features ? 'rotate-180' : ''}`} />
        </button>
        {openSections.features && <div className="bg-slate-900 rounded-3xl border border-white/10 divide-y divide-white/5 overflow-hidden shadow-xl">
          {([
            { key: 'bomTab', label: 'BOM / Shop Tab', desc: 'Consolidated Size # order sheet & CSV export' },
            { key: 'costingTab', label: 'Estimate Tab', desc: 'Labor rate & budget estimation inside projects' },
            { key: 'journalTab', label: 'Job Log Tab', desc: 'Project activity log & field notes' },
            { key: 'specPresets', label: 'Quick & Job Spec Presets', desc: '1-tap presets in Take-Off, Layouts, Thermal & Jobs' },
            { key: 'sizingNumbers', label: 'Jacket & Fitting Sizing #s', desc: 'SafetyJacs, Ell-Jacs & Zeston chart in Take-Off' },
            { key: 'layoutLab', label: 'Layouts Section', desc: 'Sheet-metal layout patterns & 3D X-Ray' },
            { key: 'thermalAi', label: 'Tools Section', desc: 'Scanners, C680 thermal, labor & materials guide' },
          ] as { key: keyof FeatureFlags; label: string; desc: string }[]).map((item) => {
            const enabled = item.key === 'specPresets' ? presetsEnabled : settings.features?.[item.key] !== false;
            return (
              <div key={item.key} className="p-4 flex justify-between items-center gap-3">
                <div>
                  <span className="block font-bold text-sm text-slate-200">{item.label}</span>
                  <span className="text-[11px] font-semibold text-slate-500">{item.desc}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (item.key === 'specPresets') {
                      setPresetsEnabled(!presetsEnabled);
                    } else {
                      setSettings({
                        ...settings,
                        features: { ...(settings.features || {}), [item.key]: !enabled },
                      });
                    }
                  }}
                  className={`w-12 h-6 rounded-full transition-colors relative shrink-0 ${enabled ? 'bg-orange-600' : 'bg-slate-700'}`}
                >
                  <div className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${enabled ? 'translate-x-6' : 'translate-x-0'}`} />
                </button>
              </div>
            );
          })}
        </div>}
      </section>

      )}
      {activeSettingsTab === 'backups' && (
      <section className="space-y-3">
        <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Field ↔ Shop Cloud Sync</h2>
        <div className="bg-slate-900 rounded-3xl border border-white/10 p-5 space-y-3 shadow-xl">
          <p className="text-[11px] font-semibold text-slate-400 leading-snug">
            Sync active jobs &amp; take-offs between field phones and shop tablets using your own Apps Script or backend endpoint. Credentials stay only on this device.
          </p>
          <input
            type="url"
            placeholder="Cloud Sync Endpoint URL (https://...)"
            value={settings.cloudSyncUrl || ''}
            onChange={(e) => setSettings({ ...settings, cloudSyncUrl: e.target.value })}
            className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2.5 text-xs font-bold text-white outline-none"
          />
          <input
            type="password"
            placeholder="Optional API Token"
            value={settings.cloudSyncToken || ''}
            onChange={(e) => setSettings({ ...settings, cloudSyncToken: e.target.value })}
            className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2.5 text-xs font-bold text-white outline-none"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={cloudBusy}
              onClick={async () => {
                setCloudBusy(true);
                setCloudStatus(null);
                const res = await pushCloudSnapshot(
                  settings.cloudSyncUrl || '',
                  settings.cloudSyncToken || '',
                  {
                    version: APP_VERSION,
                    syncedAt: new Date().toISOString(),
                    deviceLabel: navigator.userAgent.includes('Mobile') ? 'Mobile Field' : 'Shop Desktop',
                    projects: projects || [],
                    settings: {
                      unitSystem: settings.unitSystem,
                      imperialDisplay: settings.imperialDisplay,
                      language: settings.language,
                      workspaceMode: settings.workspaceMode,
                    },
                  }
                );
                setCloudStatus({ ok: res.ok, text: res.message });
                setCloudBusy(false);
              }}
              className="py-3 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-[11px] font-black uppercase tracking-wider disabled:opacity-50 active:scale-95 transition-all"
            >
              {cloudBusy ? 'Syncing...' : 'Push to Cloud'}
            </button>
            <button
              type="button"
              disabled={cloudBusy}
              onClick={async () => {
                setCloudBusy(true);
                setCloudStatus(null);
                const res = await pullCloudSnapshot(settings.cloudSyncUrl || '', settings.cloudSyncToken || '');
                if (res.ok && res.snapshot && onImportProjects) {
                  onImportProjects(sanitizeImportedProjects(res.snapshot.projects));
                }
                setCloudStatus({ ok: res.ok, text: res.message });
                setCloudBusy(false);
              }}
              className="py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-black uppercase tracking-wider disabled:opacity-50 active:scale-95 transition-all"
            >
              {cloudBusy ? 'Syncing...' : 'Pull from Cloud'}
            </button>
          </div>
          {cloudStatus && (
            <div className={`p-3 rounded-xl text-xs font-bold ${cloudStatus.ok ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'}`}>
              {cloudStatus.text}
            </div>
          )}
        </div>
      </section>
      )}

      {activeSettingsTab === 'backups' && (
      <section className="space-y-3">
        <button
          type="button"
          onClick={() => toggleSection('backup')}
          className="w-full flex items-center justify-between px-1 text-left"
        >
          <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest">Offline Data Backup</h2>
          <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${openSections.backup ? 'rotate-180' : ''}`} />
        </button>
        {openSections.backup && <div className="bg-slate-900 rounded-3xl border border-white/10 p-5 space-y-4 shadow-xl">
          <p className="text-[11px] font-semibold text-slate-400 leading-snug">
            Export a portable JSON archive containing all projects, saved fittings, preferences, and offline field data-plate photos—or restore onto another device.
          </p>
          <div className="flex gap-2">
            <button
              onClick={handleExportBackup}
              className="flex-1 py-3 bg-indigo-600 text-white rounded-xl text-[11px] font-black uppercase tracking-widest flex items-center justify-center gap-2 active:scale-95 transition-all"
            >
              <Download className="w-3.5 h-3.5" /> Export Backup
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 py-3 bg-slate-800 border border-white/10 text-slate-200 rounded-xl text-[11px] font-black uppercase tracking-widest flex items-center justify-center gap-2 active:scale-95 transition-all"
            >
              <Upload className="w-3.5 h-3.5" /> Import JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleExportFullZipBackup}
              className="min-h-[44px] py-3 px-3 bg-emerald-600 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 active:scale-95 transition-all"
            >
              <Download className="w-4 h-4" /> Export Full ZIP
            </button>
            <button
              type="button"
              onClick={() => zipRestoreRef.current?.click()}
              className="min-h-[44px] py-3 px-3 bg-slate-800 border border-emerald-500/40 text-emerald-300 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 active:scale-95 transition-all"
            >
              <Upload className="w-4 h-4" /> Restore Full ZIP
            </button>
            <input
              ref={zipRestoreRef}
              type="file"
              accept="application/zip,.zip"
              onChange={handleRestoreFullZipBackup}
              className="hidden"
            />
          </div>
          <div className="pt-2 border-t border-white/10 space-y-2">
            <p className="text-xs font-bold text-slate-300">Crew Spec &amp; Dashboard Share</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleExportCrewPresetPack}
                className="flex-1 min-h-[42px] py-2.5 bg-slate-800 border border-white/10 text-cyan-300 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-all"
              >
                <Download className="w-3.5 h-3.5" /> Share Crew Pack
              </button>
              <button
                type="button"
                onClick={() => crewImportRef.current?.click()}
                className="flex-1 min-h-[42px] py-2.5 bg-slate-800 border border-white/10 text-slate-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-all"
              >
                <Upload className="w-3.5 h-3.5" /> Load Crew Pack
              </button>
              <input
                ref={crewImportRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportCrewPresetPack}
                className="hidden"
              />
            </div>
          </div>
          {backupMsg && (
            <div className={`p-3 rounded-xl border text-[11px] font-bold flex items-start gap-2 ${backupMsg.ok ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-rose-500/10 border-rose-500/30 text-rose-300'}`}>
              {backupMsg.ok ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />}
              <span>{backupMsg.text}</span>
            </div>
          )}
        </div>}
      </section>

      )}

      <div className="pt-4 text-center space-y-1.5">
        <div className="inline-flex items-center gap-1.5 text-emerald-400">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span className="text-[11px] font-black uppercase tracking-widest">Insulation Pro v{APP_VERSION}</span>
        </div>
        <p className="text-[11px] text-slate-500 uppercase tracking-widest">SMACNA / MICA / ASTM C585 Field Utility</p>
      </div>
    </div>
  );
};

export default SettingsView;
