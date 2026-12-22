import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ExternalLink,
  Search,
  AlertTriangle,
  Quote,
  Zap,
  Sparkles,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import { AppSettings, MaterialGuideEntry } from '../../types';
import {
  TRADE_NOTEBOOKS,
  TRADE_NOTEBOOK_CATEGORIES,
  INSULATION_SYSTEMS_CATALOG,
  TradeNotebookCategory,
} from '../../utils/tradeNotebooks';
import { DRAFTING_DATABASE } from '../layout/DraftingDatabase';
import TradeNotebookDiagram from './TradeNotebookDiagram';
import PocketReferencePanel from './PocketReferencePanel';

interface TradeLibraryPanelProps {
  settings?: AppSettings;
  materialsGuide: MaterialGuideEntry[];
  libQuery: string;
  setLibQuery: (q: string) => void;
  libResponse: any;
  loading: boolean;
  onAiLibrarySearch: () => void;
}

const TradeLibraryPanel: React.FC<TradeLibraryPanelProps> = ({
  settings,
  materialsGuide,
  libQuery,
  setLibQuery,
  libResponse,
  loading,
  onAiLibrarySearch,
}) => {
  const [offlineQuery, setOfflineQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | TradeNotebookCategory>('All');
  const [eraFilter, setEraFilter] = useState<'All' | 'Current' | 'Past / Legacy'>('All');
  const [openNotebookId, setOpenNotebookId] = useState<string | null>(TRADE_NOTEBOOKS[0]?.id || null);
  const [openSystemId, setOpenSystemId] = useState<string | null>(null);
  const [showProcedures, setShowProcedures] = useState(false);
  const [showAiSearch, setShowAiSearch] = useState(false);
  const [libraryMode, setLibraryMode] = useState<'pocket' | 'notebooks'>('pocket');

  const q = offlineQuery.trim().toLowerCase();

  const filteredNotebooks = useMemo(() => {
    return TRADE_NOTEBOOKS.filter((nb) => {
      if (selectedCategory !== 'All' && nb.category !== selectedCategory) return false;
      if (!q) return true;
      const haystack = [
        nb.title,
        nb.subtitle,
        nb.category,
        nb.diagramCaption,
        ...nb.rules,
        ...nb.formulas.map((f) => `${f.label} ${f.value}`),
        ...nb.sources.map((s) => `${s.title} ${s.authorOrOrg}`),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [selectedCategory, q]);

  const filteredSystems = useMemo(() => {
    return INSULATION_SYSTEMS_CATALOG.filter((sys) => {
      if (eraFilter !== 'All' && sys.era !== eraFilter) return false;
      if (!q) return true;
      const haystack = [
        sys.name,
        sys.era,
        sys.category,
        sys.astmOrSpec,
        sys.tempRangeF,
        sys.moistureBehavior,
        sys.cuiNotes,
        sys.applications,
        sys.fieldNotes,
        sys.hazmatWarning || '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [eraFilter, q]);

  const filteredProcedures = useMemo(() => {
    const entries = Object.entries(DRAFTING_DATABASE);
    if (!q) return entries;
    return entries.filter(([key, proc]) => {
      const hay = [
        key,
        proc.method,
        proc.authority,
        proc.standardReference,
        ...proc.steps.map((s) => `${s.phase} ${s.title} ${s.description}`),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [q]);

  const filteredMaterials = useMemo(() => {
    if (!q) return materialsGuide;
    return materialsGuide.filter((g) =>
      [g.manufacturer, g.productName, g.astmSpec, g.nominalSize, g.notes]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [materialsGuide, q]);

  return (
    <div className="space-y-5 animate-in fade-in duration-500">
      {/* Unified Offline Library Search Header */}
      <div className="bg-slate-900 rounded-3xl p-4 text-white shadow-xl space-y-3 border border-white/5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black uppercase tracking-tight leading-tight">Insulation Library</h3>
              <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider mt-0.5">
                {TRADE_NOTEBOOKS.length} Guides • {INSULATION_SYSTEMS_CATALOG.length} Systems • Offline
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowAiSearch((v) => !v)}
            className={`px-3 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 border transition-colors shrink-0 ${
              showAiSearch
                ? 'bg-indigo-600 border-indigo-400 text-white'
                : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI Ask
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setLibraryMode('pocket')}
            className={`min-h-[44px] rounded-2xl text-xs font-black uppercase tracking-wider border transition-all ${
              libraryMode === 'pocket'
                ? 'bg-orange-600 text-white border-orange-500'
                : 'bg-slate-800/80 text-slate-300 border-white/10'
            }`}
          >
            Pocket Ref (150#–1500#)
          </button>
          <button
            type="button"
            onClick={() => setLibraryMode('notebooks')}
            className={`min-h-[44px] rounded-2xl text-xs font-black uppercase tracking-wider border transition-all ${
              libraryMode === 'notebooks'
                ? 'bg-indigo-600 text-white border-indigo-500'
                : 'bg-slate-800/80 text-slate-300 border-white/10'
            }`}
          >
            Notebooks &amp; Systems
          </button>
        </div>

        {libraryMode === 'notebooks' && (
        <>
                <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={offlineQuery}
            onChange={(e) => setOfflineQuery(e.target.value)}
            placeholder="Search offline: CUI, emissivity, 85% magnesia, aerogel, ASTM C552..."
            className="w-full bg-slate-800 border border-slate-700 rounded-2xl pl-11 pr-4 py-3.5 text-white font-bold text-xs outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Category Filter Pills */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {(['All', ...TRADE_NOTEBOOK_CATEGORIES] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider shrink-0 transition-colors ${
                  active
                    ? 'bg-indigo-500 text-white shadow'
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Optional Online AI Standards Query */}
        {showAiSearch && (
          <div className="pt-3 border-t border-white/10 space-y-2.5">
            <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">
              Online AI Standards Query (MICA • SMACNA • ASTM)
            </p>
            <div className="flex gap-2">
              <input
                value={libQuery}
                onChange={(e) => setLibQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && onAiLibrarySearch()}
                placeholder="Ask a detailed spec or field question..."
                className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white font-bold text-xs outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={onAiLibrarySearch}
                disabled={loading || !libQuery.trim()}
                className="px-4 py-2.5 bg-indigo-600 text-white font-black rounded-xl text-[11px] uppercase tracking-wider disabled:opacity-50"
              >
                {loading ? '...' : 'Ask'}
              </button>
            </div>
          </div>
        )}
        </>
        )}
      </div>

      {libraryMode === 'pocket' ? (
        <PocketReferencePanel settings={settings} />
      ) : (
      <>

      {/* AI Response Card (when online query was run) */}
      {libResponse && (
        <div className="space-y-3 animate-in slide-in-from-bottom-4">
          <div className="bg-slate-900 p-6 rounded-[32px] text-white shadow-xl space-y-4 border border-white/5">
            <div className="flex justify-between items-center">
              <span className="px-3 py-1 bg-white/10 text-indigo-400 rounded-full text-[11px] font-black uppercase tracking-widest">
                {libResponse.methodUsed}
              </span>
              <Quote className="w-4 h-4 text-white/20" />
            </div>
            <p className="text-xs font-bold leading-relaxed">{libResponse.answer}</p>
            <div className="pt-3 border-t border-white/10">
              <p className="text-[11px] font-black text-indigo-400 uppercase tracking-widest mb-1">Source Reference</p>
              <p className="text-[11px] font-black italic">{libResponse.citation}</p>
            </div>
          </div>
          {libResponse.proTip && (
            <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 flex gap-3">
              <Zap className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <p className="text-[11px] font-bold text-emerald-800 leading-snug">{libResponse.proTip}</p>
            </div>
          )}
        </div>
      )}

      {/* Offline Trade Reference Notebooks */}
      <div className="bg-white rounded-[32px] border border-slate-200 p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2 px-1">
          <div>
            <h4 className="text-[11px] font-black uppercase tracking-widest text-slate-800">
              Encyclopedic Trade Notebooks
            </h4>
            <p className="text-[11px] font-bold text-slate-400 uppercase">
              {filteredNotebooks.length} of {TRADE_NOTEBOOKS.length} Notebooks • Public-Domain &amp; Fair-Use Reference
            </p>
          </div>
        </div>

        {filteredNotebooks.length === 0 ? (
          <p className="text-xs font-semibold text-slate-400 px-1 py-2">
            No notebooks matched "{offlineQuery}". Try clearing the filter or search term.
          </p>
        ) : (
          <div className="space-y-2.5">
            {filteredNotebooks.map((nb) => {
              const isOpen = openNotebookId === nb.id;
              return (
                <div
                  key={nb.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenNotebookId(isOpen ? null : nb.id)}
                    className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-slate-100 transition-colors"
                  >
                    <div className="min-w-0">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[11px] font-black uppercase tracking-widest mb-1">
                        {nb.category}
                      </span>
                      <span className="block text-xs font-black text-slate-900 truncate">
                        {nb.title}
                      </span>
                      <span className="block text-[11px] font-semibold text-slate-500 truncate">
                        {nb.subtitle}
                      </span>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="px-4 pb-4 pt-2 space-y-3 border-t border-slate-200 bg-white">
                      <TradeNotebookDiagram diagramId={nb.diagramId} />
                      <p className="text-[11px] font-semibold text-slate-500 leading-snug">
                        {nb.diagramCaption}
                      </p>

                      <div className="grid grid-cols-1 gap-1.5">
                        {nb.formulas.map((f) => (
                          <div
                            key={f.label}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-100"
                          >
                            <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                              {f.label}
                            </span>
                            <span className="text-[11px] font-black text-slate-900 text-right">
                              {f.value}
                            </span>
                          </div>
                        ))}
                      </div>

                      <ul className="space-y-1.5">
                        {nb.rules.map((rule, idx) => (
                          <li
                            key={idx}
                            className="text-[11px] font-semibold text-slate-700 leading-snug flex gap-2"
                          >
                            <span className="text-indigo-600 font-black">•</span>
                            <span>{rule}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="pt-2 border-t border-slate-100 space-y-1.5">
                        <span className="block text-[11px] font-black uppercase tracking-widest text-slate-400">
                          Public-Domain &amp; Open Reference Sources
                        </span>
                        {nb.sources.map((s) => (
                          <a
                            key={s.url}
                            href={s.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 hover:bg-indigo-50 border border-slate-200/70 transition-colors"
                          >
                            <div className="min-w-0">
                              <span className="block text-[11px] font-black text-indigo-700 truncate">
                                {s.title}
                              </span>
                              <span className="block text-[11px] font-semibold text-slate-500 truncate">
                                {s.authorOrOrg} • {s.yearOrEdition} • {s.license}
                              </span>
                            </div>
                            <ExternalLink className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Past & Current Insulation Systems Encyclopedia */}
      <div className="bg-white rounded-[32px] border border-slate-200 p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2 px-1">
          <div>
            <h4 className="text-[11px] font-black uppercase tracking-widest text-slate-800 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-orange-500" />
              Past &amp; Current Insulation Systems
            </h4>
            <p className="text-[11px] font-bold text-slate-400 uppercase">
              {filteredSystems.length} Systems • Temp Limits, k-Values, CUI &amp; Legacy Safety
            </p>
          </div>
        </div>

        <div className="flex gap-1.5">
          {(['All', 'Current', 'Past / Legacy'] as const).map((era) => (
            <button
              key={era}
              type="button"
              onClick={() => setEraFilter(era)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-colors ${
                eraFilter === era
                  ? era === 'Past / Legacy'
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {era}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          {filteredSystems.map((sys) => {
            const isOpen = openSystemId === sys.id;
            const isLegacy = sys.era === 'Past / Legacy';
            return (
              <div
                key={sys.id}
                className={`rounded-2xl border overflow-hidden ${
                  isLegacy ? 'border-amber-200 bg-amber-50/40' : 'border-slate-200 bg-slate-50/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenSystemId(isOpen ? null : sys.id)}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[11px] font-black uppercase tracking-wider ${
                          isLegacy
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {sys.era}
                      </span>
                      <span className="text-[11px] font-bold text-slate-500 uppercase">
                        {sys.astmOrSpec}
                      </span>
                    </div>
                    <span className="block text-xs font-black text-slate-900 truncate">
                      {sys.name}
                    </span>
                    <span className="block text-[11px] font-semibold text-slate-500">
                      {sys.tempRangeF} • k@100°F: {sys.kValue100F}
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-200/80 bg-white space-y-2 text-[11px] font-semibold text-slate-700">
                    {sys.hazmatWarning && (
                      <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex gap-2 items-start">
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <span className="text-[11px] font-black leading-snug">{sys.hazmatWarning}</span>
                      </div>
                    )}
                    <p><span className="text-slate-900 font-black">Applications:</span> {sys.applications}</p>
                    <p><span className="text-slate-900 font-black">Moisture / Vapor:</span> {sys.moistureBehavior}</p>
                    <p><span className="text-slate-900 font-black">CUI Notes:</span> {sys.cuiNotes}</p>
                    <p><span className="text-slate-900 font-black">Field Notes:</span> {sys.fieldNotes}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Offline 21-Module Pattern Procedures Quick Index */}
      <div className="bg-white rounded-[32px] border border-slate-200 p-5 shadow-sm space-y-3">
        <button
          type="button"
          onClick={() => setShowProcedures((v) => !v)}
          className="w-full flex items-center justify-between gap-2 px-1 text-left"
        >
          <div>
            <h4 className="text-[11px] font-black uppercase tracking-widest text-slate-800">
              Shop Pattern Procedures ({filteredProcedures.length} / 21 Fittings)
            </h4>
            <p className="text-[11px] font-bold text-slate-400 uppercase">
              Parallel-Line, Radial-Line &amp; Triangulation Step Sheets
            </p>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
              showProcedures || q ? 'rotate-180' : ''
            }`}
          />
        </button>

        {(showProcedures || Boolean(q)) && (
          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto no-scrollbar">
            {filteredProcedures.map(([key, proc]) => (
              <div key={key} className="py-2.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-slate-900 uppercase">{key.replace(/-/g, ' ')}</span>
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-black uppercase">
                    {proc.method}
                  </span>
                </div>
                <p className="text-[11px] font-semibold text-slate-500">
                  {proc.standardReference} • {proc.authority}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Offline Materials & Carton-Yield Guide */}
      <div className="bg-white rounded-[32px] border border-slate-200 p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2 px-1">
          <div>
            <h4 className="text-[11px] font-black uppercase tracking-widest text-slate-800">
              Materials &amp; Carton-Yield Guide
            </h4>
            <p className="text-[11px] font-bold text-slate-400 uppercase">
              {filteredMaterials.length} Spec(s) • Auto-updates from Receiving Scans
            </p>
          </div>
        </div>
        <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto no-scrollbar">
          {filteredMaterials.map((g) => (
            <div key={g.id} className="py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-xs font-black text-slate-900 block truncate">
                  {g.manufacturer} · {g.productName}
                </span>
                <span className="text-[11px] font-bold text-slate-400 uppercase block">
                  {g.nominalSize ? `${g.nominalSize}"` : ''}
                  {g.thickness ? ` × ${g.thickness}"` : ''}
                  {g.astmSpec ? ` • ${g.astmSpec}` : ''}
                  {g.maxTempF ? ` • Max ${g.maxTempF}°F` : ''}
                </span>
                {g.notes && <span className="text-[11px] font-semibold text-slate-500 block">{g.notes}</span>}
              </div>
              {g.yieldPerUnit && (
                <span className="px-2.5 py-1 rounded-xl bg-orange-50 text-orange-700 text-[11px] font-black tabular-nums shrink-0">
                  {g.yieldPerUnit} {(g.yieldUnit || 'lf').toUpperCase()}/{g.unit.replace(/s$/, '')}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Public-Domain & Fair-Use Attribution Footer */}
      <div className="px-4 py-3 rounded-2xl bg-slate-100/80 border border-slate-200 flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
        <p className="text-[11px] font-semibold text-slate-500 leading-snug">
          <span className="font-black text-slate-700">Public Domain &amp; Fair-Use Notice:</span> Built-in diagrams,
          formulas, and summaries are original technical references synthesized from public-domain U.S. government
          manuals (DoD/UFGS, MIL-STD, NIST/NBS, OSHA/NIOSH, DOE), pre-1929 trade texts, CC-BY open textbooks, and
          factual fair-use citations to ASTM/MICA/TIAC/SMACNA designations.
        </p>
      </div>
      </>
      )}
    </div>
  );
};

export default TradeLibraryPanel;
