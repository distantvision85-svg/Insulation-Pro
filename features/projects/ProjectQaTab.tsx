import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  Plus,
  CheckCircle2,
  XCircle,
  MinusCircle,
  Clock,
  Printer,
  Trash2,
  Lock,
  Unlock,
  Filter,
  ClipboardCheck,
} from 'lucide-react';
import { Project, ProjectQaChecklist, QaCheckStatus } from '../../types';
import {
  QA_CHECKLIST_TEMPLATES,
  createChecklistFromTemplate,
  summarizeQaChecklist,
  buildQaReportHtml,
} from '../../utils/qaChecklists';

interface ProjectQaTabProps {
  project: Project;
  onUpdateQaChecklists: (projectId: string, checklists: ProjectQaChecklist[]) => void;
}

const STATUS_META: Record<QaCheckStatus, { label: string; short: string; cls: string }> = {
  pending: { label: 'Pending', short: 'Open', cls: 'bg-slate-800 text-slate-300 border-white/10' },
  pass: { label: 'Pass', short: 'Pass', cls: 'bg-emerald-600 text-white border-emerald-500' },
  fail: { label: 'Fail / Punch', short: 'Fail', cls: 'bg-rose-600 text-white border-rose-500' },
  na: { label: 'N/A', short: 'N/A', cls: 'bg-slate-600 text-white border-slate-500' },
};

const ProjectQaTab: React.FC<ProjectQaTabProps> = ({ project, onUpdateQaChecklists }) => {
  const checklists = project.qaChecklists || [];
  const [selectedId, setSelectedId] = useState<string>(checklists[0]?.id || '');
  const [filterMode, setFilterMode] = useState<'all' | 'fail' | 'pending'>('all');
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemCategory, setNewItemCategory] = useState('Field Check');
  const [expandedNoteId, setExpandedNoteId] = useState<string | null>(null);

  const activeChecklist = useMemo(
    () => checklists.find(c => c.id === selectedId) || checklists[0] || null,
    [checklists, selectedId]
  );

  const stats = useMemo(
    () => (activeChecklist ? summarizeQaChecklist(activeChecklist) : null),
    [activeChecklist]
  );

  const handleAddTemplate = (templateId: string) => {
    const created = createChecklistFromTemplate(templateId);
    const next = [created, ...checklists];
    onUpdateQaChecklists(project.id, next);
    setSelectedId(created.id);
    setFilterMode('all');
  };

  const updateActive = (updater: (chk: ProjectQaChecklist) => ProjectQaChecklist) => {
    if (!activeChecklist) return;
    const next = checklists.map(c => (c.id === activeChecklist.id ? updater(c) : c));
    onUpdateQaChecklists(project.id, next);
  };

  const handleSetStatus = (itemId: string, status: QaCheckStatus) => {
    if (!activeChecklist || activeChecklist.signedOffAt) return;
    updateActive(chk => ({
      ...chk,
      items: chk.items.map(it => (it.id === itemId ? { ...it, status, updatedAt: Date.now() } : it)),
    }));
  };

  const handleUpdateItemMeta = (itemId: string, patch: { note?: string; linkedItemId?: string }) => {
    if (!activeChecklist || activeChecklist.signedOffAt) return;
    updateActive(chk => ({
      ...chk,
      items: chk.items.map(it => (it.id === itemId ? { ...it, ...patch, updatedAt: Date.now() } : it)),
    }));
  };

  const handleAddCustomItem = () => {
    const title = newItemTitle.trim();
    if (!title || !activeChecklist || activeChecklist.signedOffAt) return;
    updateActive(chk => ({
      ...chk,
      items: [
        ...chk.items,
        {
          id: `qa-custom-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          category: newItemCategory.trim() || 'Field Check',
          title,
          status: 'pending',
          updatedAt: Date.now(),
        },
      ],
    }));
    setNewItemTitle('');
  };

  const handleDeleteChecklist = (id: string) => {
    const next = checklists.filter(c => c.id !== id);
    onUpdateQaChecklists(project.id, next);
    if (selectedId === id) setSelectedId(next[0]?.id || '');
  };

  const handleToggleSignOff = () => {
    if (!activeChecklist) return;
    updateActive(chk => ({
      ...chk,
      signedOffAt: chk.signedOffAt ? undefined : Date.now(),
    }));
  };

  const handlePrintReport = () => {
    if (!activeChecklist) return;
    const html = buildQaReportHtml(project, activeChecklist);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, '_blank');
    if (!win) {
      const a = document.createElement('a');
      a.href = url;
      a.download = `qa-report-${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.html`;
      a.click();
    }
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  };

  const visibleItems = useMemo(() => {
    if (!activeChecklist) return [];
    if (filterMode === 'fail') return activeChecklist.items.filter(i => i.status === 'fail');
    if (filterMode === 'pending') return activeChecklist.items.filter(i => i.status === 'pending');
    return activeChecklist.items;
  }, [activeChecklist, filterMode]);

  return (
    <div className="space-y-4 animate-in fade-in">
      {/* Header & 1-Tap Template Loader */}
      <div className="bg-slate-900 rounded-3xl p-4 border border-white/10 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              QA / QC Inspection Checklists
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Load NIA / ASTM hold-point templates, log punch-list items, and export sign-off sheets.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {QA_CHECKLIST_TEMPLATES.map(tpl => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => handleAddTemplate(tpl.id)}
              className="min-h-[46px] px-3 py-2 rounded-2xl bg-slate-800/80 hover:bg-slate-800 border border-white/10 text-left transition-all active:scale-95 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-xs font-black text-white truncate">+ {tpl.shortLabel}</div>
                <div className="text-[11px] font-bold text-slate-400 truncate">{tpl.standardRef}</div>
              </div>
              <Plus className="w-4 h-4 text-orange-400 shrink-0" />
            </button>
          ))}
        </div>

        {checklists.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
            {checklists.map(chk => {
              const s = summarizeQaChecklist(chk);
              const active = chk.id === activeChecklist?.id;
              return (
                <button
                  key={chk.id}
                  type="button"
                  onClick={() => setSelectedId(chk.id)}
                  className={`flex-none min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-black border transition-all flex items-center gap-1.5 ${
                    active
                      ? 'bg-orange-600 text-white border-orange-500'
                      : 'bg-slate-800/70 text-slate-300 border-white/10'
                  }`}
                >
                  {chk.signedOffAt ? <Lock className="w-3.5 h-3.5" /> : <ClipboardCheck className="w-3.5 h-3.5" />}
                  <span className="truncate max-w-[160px]">{chk.name}</span>
                  <span className="opacity-80 tabular-nums">({s.completedPct}%)</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {!activeChecklist || !stats ? (
        <div className="bg-slate-900 rounded-3xl p-8 border border-white/10 text-center space-y-2">
          <ShieldCheck className="w-8 h-8 text-emerald-400 mx-auto opacity-75" />
          <p className="text-sm font-black text-white">No QA Checklists Started Yet</p>
          <p className="text-xs text-slate-400">
            Tap any NIA / ASTM template above to launch a field inspection sheet for this job.
          </p>
        </div>
      ) : (
        <>
          {/* KPI Progress & Toolbar */}
          <div className="bg-slate-900 rounded-3xl p-4 border border-white/10 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-black text-white truncate">{activeChecklist.name}</div>
                <div className="text-xs text-slate-400">
                  {activeChecklist.signedOffAt
                    ? `Signed off ${new Date(activeChecklist.signedOffAt).toLocaleDateString()}`
                    : `${stats.completedPct}% complete • ${stats.failed} punch item${stats.failed === 1 ? '' : 's'}`}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handlePrintReport}
                  className="min-h-[44px] px-3 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase tracking-wider inline-flex items-center gap-1.5 active:scale-95"
                >
                  <Printer className="w-4 h-4" /> Report
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteChecklist(activeChecklist.id)}
                  aria-label="Delete checklist"
                  className="min-h-[44px] w-11 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 inline-flex items-center justify-center active:scale-95"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 text-center">
              <div className="bg-slate-800/70 rounded-2xl p-2 border border-white/10">
                <div className="text-base font-black text-emerald-400 tabular-nums">{stats.passed}</div>
                <div className="text-[11px] font-bold text-slate-400 uppercase">Pass</div>
              </div>
              <div className="bg-slate-800/70 rounded-2xl p-2 border border-white/10">
                <div className="text-base font-black text-rose-400 tabular-nums">{stats.failed}</div>
                <div className="text-[11px] font-bold text-slate-400 uppercase">Punch</div>
              </div>
              <div className="bg-slate-800/70 rounded-2xl p-2 border border-white/10">
                <div className="text-base font-black text-amber-400 tabular-nums">{stats.pending}</div>
                <div className="text-[11px] font-bold text-slate-400 uppercase">Open</div>
              </div>
              <div className="bg-slate-800/70 rounded-2xl p-2 border border-white/10">
                <div className="text-base font-black text-white tabular-nums">{stats.completedPct}%</div>
                <div className="text-[11px] font-bold text-slate-400 uppercase">Done</div>
              </div>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-2">
              <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              {([
                { id: 'all', label: `All (${stats.total})` },
                { id: 'fail', label: `Punch (${stats.failed})` },
                { id: 'pending', label: `Open (${stats.pending})` },
              ] as const).map(f => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterMode(f.id)}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-black border transition-all ${
                    filterMode === f.id
                      ? 'bg-orange-600 text-white border-orange-500'
                      : 'bg-slate-800/70 text-slate-300 border-white/10'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Checklist Items */}
          <div className="space-y-2.5">
            {visibleItems.map((item, idx) => {
              const isLocked = Boolean(activeChecklist.signedOffAt);
              const showExtra = expandedNoteId === item.id || Boolean(item.note) || Boolean(item.linkedItemId);
              return (
                <div
                  key={item.id}
                  className="bg-slate-900 rounded-2xl p-3.5 border border-white/10 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] font-black uppercase tracking-wider text-indigo-400">
                          #{idx + 1} • {item.category}
                        </span>
                        {item.specRef && (
                          <span className="text-[11px] font-bold text-slate-400">({item.specRef})</span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-white mt-0.5 leading-snug">{item.title}</p>
                    </div>
                  </div>

                  {/* Gloved-hand 4-state status buttons */}
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['pass', 'fail', 'na', 'pending'] as QaCheckStatus[]).map(st => {
                      const active = item.status === st;
                      const meta = STATUS_META[st];
                      return (
                        <button
                          key={st}
                          type="button"
                          disabled={isLocked}
                          onClick={() => handleSetStatus(item.id, st)}
                          className={`min-h-[42px] px-2 rounded-xl text-xs font-black uppercase tracking-wider border transition-all flex items-center justify-center gap-1 disabled:opacity-60 ${
                            active ? meta.cls : 'bg-slate-800/70 text-slate-300 border-white/10'
                          }`}
                        >
                          {st === 'pass' && <CheckCircle2 className="w-3.5 h-3.5" />}
                          {st === 'fail' && <XCircle className="w-3.5 h-3.5" />}
                          {st === 'na' && <MinusCircle className="w-3.5 h-3.5" />}
                          {st === 'pending' && <Clock className="w-3.5 h-3.5" />}
                          <span>{meta.short}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Optional Note & BOM Link Toggle */}
                  {!showExtra ? (
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => setExpandedNoteId(item.id)}
                      className="text-xs font-bold text-sky-400 hover:underline disabled:opacity-50"
                    >
                      + Add deficiency note or link line item
                    </button>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <input
                        type="text"
                        disabled={isLocked}
                        value={item.note || ''}
                        onChange={e => handleUpdateItemMeta(item.id, { note: e.target.value })}
                        placeholder="Deficiency / punch note..."
                        className="w-full min-h-[40px] px-3 rounded-xl bg-slate-800 border border-white/10 text-xs text-white"
                      />
                      <select
                        disabled={isLocked}
                        value={item.linkedItemId || ''}
                        onChange={e => handleUpdateItemMeta(item.id, { linkedItemId: e.target.value || undefined })}
                        className="w-full min-h-[40px] px-3 rounded-xl bg-slate-800 border border-white/10 text-xs text-white"
                      >
                        <option value="">Link to BOM Line Item (Optional)</option>
                        {project.items.map(it => (
                          <option key={it.id} value={it.id}>
                            {it.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Add Custom Check Item */}
          {!activeChecklist.signedOffAt && (
            <div className="bg-slate-900 rounded-2xl p-3.5 border border-white/10 space-y-2">
              <div className="text-xs font-black uppercase tracking-wider text-slate-400">
                Add Custom Job Hold Point
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={newItemCategory}
                  onChange={e => setNewItemCategory(e.target.value)}
                  placeholder="Category (e.g. Heat Trace)"
                  className="min-h-[44px] px-3 rounded-xl bg-slate-800 border border-white/10 text-xs text-white"
                />
                <input
                  type="text"
                  value={newItemTitle}
                  onChange={e => setNewItemTitle(e.target.value)}
                  placeholder="Inspection requirement..."
                  className="sm:col-span-2 min-h-[44px] px-3 rounded-xl bg-slate-800 border border-white/10 text-xs text-white"
                />
              </div>
              <button
                type="button"
                onClick={handleAddCustomItem}
                disabled={!newItemTitle.trim()}
                className="w-full min-h-[44px] rounded-xl bg-orange-600 text-white text-xs font-black uppercase tracking-wider disabled:opacity-40 active:scale-95"
              >
                + Add Hold Point to Checklist
              </button>
            </div>
          )}

          {/* Foreman / Inspector Sign-Off Card */}
          <div className="bg-slate-900 rounded-3xl p-4 border border-white/10 space-y-3">
            <div className="text-xs font-black uppercase tracking-wider text-indigo-400">
              Foreman / QA Inspector Sign-Off
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                disabled={Boolean(activeChecklist.signedOffAt)}
                value={activeChecklist.inspectorName || ''}
                onChange={e => updateActive(chk => ({ ...chk, inspectorName: e.target.value }))}
                placeholder="Inspector / Foreman Name"
                className="min-h-[44px] px-3 rounded-xl bg-slate-800 border border-white/10 text-sm font-bold text-white"
              />
              <button
                type="button"
                onClick={handleToggleSignOff}
                className={`min-h-[44px] px-4 rounded-xl text-xs font-black uppercase tracking-wider inline-flex items-center justify-center gap-2 active:scale-95 ${
                  activeChecklist.signedOffAt
                    ? 'bg-amber-600 text-white'
                    : 'bg-emerald-600 text-white'
                }`}
              >
                {activeChecklist.signedOffAt ? (
                  <>
                    <Unlock className="w-4 h-4" /> Re-Open Inspection
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" /> Sign &amp; Lock QA Sheet
                  </>
                )}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default ProjectQaTab;
