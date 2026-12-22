import React, { useMemo } from 'react';
import {
  TrendingUp,
  Clock,
  DollarSign,
  Users,
  Printer,
  Download,
  Sparkles,
  Activity,
  AlertTriangle,
  Settings,
  ClipboardList,
  ShieldAlert,
} from 'lucide-react';
import { Project, ProjectBidConfig, ProjectSpec } from '../../types';
import { ProjectBomSummary } from '../../utils/projectBom';
import {
  DEFAULT_BID_CONFIG,
  ACCESS_MULTIPLIER_PRESETS,
  SHIFT_MULTIPLIER_PRESETS,
  calculateProjectBid,
  buildBidCsv,
  buildBidProposalHtml,
} from '../../utils/bidEstimator';

interface ProjectEstimateTabProps {
  project: Project;
  bomSummary: ProjectBomSummary | null;
  onUpdateBidConfig?: (projectId: string, config: ProjectBidConfig) => void;
  onDevelopSpec: (laborRate: number, complexity: number) => Promise<void>;
  isDeveloping: boolean;
  specError: string | null;
  SpecSection: React.FC<{ title: string; items: string[]; icon: React.ReactNode }>;
}

const fmtMoney = (n: number) =>
  `$${n.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

const ProjectEstimateTab: React.FC<ProjectEstimateTabProps> = ({
  project,
  bomSummary,
  onUpdateBidConfig,
  onDevelopSpec,
  isDeveloping,
  specError,
  SpecSection,
}) => {
  const cfg: ProjectBidConfig = useMemo(
    () => ({ ...DEFAULT_BID_CONFIG, ...(project.bidConfig || {}) }),
    [project.bidConfig]
  );

  const bid = useMemo(
    () => calculateProjectBid(project.items, bomSummary, cfg),
    [project.items, bomSummary, cfg]
  );

  const patchCfg = (patch: Partial<ProjectBidConfig>) => {
    if (!onUpdateBidConfig) return;
    onUpdateBidConfig(project.id, { ...cfg, ...patch });
  };

  const handlePrintProposal = () => {
    const html = buildBidProposalHtml(project, cfg, bid);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, '_blank');
    if (!win) {
      const a = document.createElement('a');
      a.href = url;
      a.download = `bid-proposal-${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.html`;
      a.click();
    }
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  };

  const handleDownloadCsv = () => {
    const csv = buildBidCsv(project, cfg, bid);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bid-estimate-${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };

  const combinedMult = cfg.accessFactor * cfg.shiftFactor;

  return (
    <div className="space-y-4 animate-in fade-in">
      {/* Top KPI Summary Card */}
      <div className="bg-slate-900 rounded-3xl p-4 border border-white/10 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-black uppercase tracking-tight text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              Bid &amp; Man-Hour Estimate
            </h3>
            <p className="text-xs font-bold text-indigo-400 mt-0.5">
              NIA Production Rates • Material + Labor + O&amp;P
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handlePrintProposal}
              className="min-h-[44px] px-3 rounded-xl bg-orange-600 text-white text-xs font-black uppercase tracking-wider inline-flex items-center gap-1.5 active:scale-95"
            >
              <Printer className="w-4 h-4" /> Proposal
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              aria-label="Export Bid CSV"
              className="min-h-[44px] px-3 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase tracking-wider inline-flex items-center gap-1.5 active:scale-95"
            >
              <Download className="w-4 h-4" /> CSV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="bg-slate-800/80 rounded-2xl p-3 border border-white/10">
            <div className="text-[11px] font-black uppercase text-slate-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-emerald-400" /> Grand Bid
            </div>
            <div className="text-xl font-black text-emerald-400 tabular-nums mt-0.5">
              {fmtMoney(bid.grandTotal)}
            </div>
          </div>
          <div className="bg-slate-800/80 rounded-2xl p-3 border border-white/10">
            <div className="text-[11px] font-black uppercase text-slate-400 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-sky-400" /> Man-Hours
            </div>
            <div className="text-xl font-black text-white tabular-nums mt-0.5">
              {bid.adjustedManHours.toFixed(1)} <span className="text-xs opacity-70">hrs</span>
            </div>
          </div>
          <div className="bg-slate-800/80 rounded-2xl p-3 border border-white/10">
            <div className="text-[11px] font-black uppercase text-slate-400 flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-amber-400" /> Crew-Days
            </div>
            <div className="text-xl font-black text-white tabular-nums mt-0.5">
              {bid.crewDays.toFixed(1)} <span className="text-xs opacity-70">d</span>
            </div>
          </div>
          <div className="bg-slate-800/80 rounded-2xl p-3 border border-white/10">
            <div className="text-[11px] font-black uppercase text-slate-400">Blended / LF</div>
            <div className="text-xl font-black text-indigo-400 tabular-nums mt-0.5">
              {bid.blendedRatePerLf > 0 ? `$${bid.blendedRatePerLf.toFixed(0)}` : '—'}
            </div>
          </div>
        </div>
      </div>

      {/* Field Productivity Multipliers */}
      <div className="bg-slate-900 rounded-3xl p-4 border border-white/10 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-xs font-black uppercase tracking-wider text-indigo-400">
            Field Productivity Multipliers
          </div>
          <span className="text-xs font-black text-amber-400 tabular-nums">
            Combined {combinedMult.toFixed(2)}×
          </span>
        </div>

        <div className="space-y-1.5">
          <div className="text-xs font-bold text-slate-400">Access / Height Condition</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {ACCESS_MULTIPLIER_PRESETS.map(p => {
              const active = Math.abs(cfg.accessFactor - p.factor) < 0.01;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => patchCfg({ accessFactor: p.factor, accessLabel: p.label })}
                  className={`min-h-[42px] px-2.5 rounded-xl text-xs font-black border transition-all ${
                    active
                      ? 'bg-orange-600 text-white border-orange-500'
                      : 'bg-slate-800/80 text-slate-300 border-white/10'
                  }`}
                >
                  {p.short}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-xs font-bold text-slate-400">Shift / Weather Factor</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {SHIFT_MULTIPLIER_PRESETS.map(p => {
              const active = Math.abs(cfg.shiftFactor - p.factor) < 0.01;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => patchCfg({ shiftFactor: p.factor, shiftLabel: p.label })}
                  className={`min-h-[42px] px-2.5 rounded-xl text-xs font-black border transition-all ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-500'
                      : 'bg-slate-800/80 text-slate-300 border-white/10'
                  }`}
                >
                  {p.short}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Labor, Crew & Unit Pricing Controls */}
      <div className="bg-slate-900 rounded-3xl p-4 border border-white/10 space-y-3">
        <div className="text-xs font-black uppercase tracking-wider text-indigo-400">
          Labor, Unit Costs &amp; O&amp;P Markup
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {[
            { label: 'Labor ($/hr)', key: 'laborRate', step: 5, min: 20, max: 250 },
            { label: 'Crew Size', key: 'crewSize', step: 1, min: 1, max: 30 },
            { label: 'Shift Hrs/Day', key: 'hoursPerShift', step: 1, min: 4, max: 14 },
            { label: 'Insulation $/LF', key: 'insulationUnitCostPerLf', step: 0.5, min: 0, max: 200 },
            { label: 'Jacket $/sqft', key: 'jacketingUnitCostPerSqFt', step: 0.25, min: 0, max: 50 },
            { label: 'Fitting $/ea', key: 'fittingUnitCost', step: 2, min: 0, max: 500 },
            { label: 'Consumables %', key: 'consumablesPct', step: 1, min: 0, max: 30 },
            { label: 'Overhead %', key: 'overheadPct', step: 1, min: 0, max: 50 },
            { label: 'Profit %', key: 'profitPct', step: 1, min: 0, max: 60 },
          ].map(field => (
            <label key={field.key} className="block space-y-1">
              <span className="text-[11px] font-black uppercase text-slate-400">{field.label}</span>
              <input
                type="number"
                step={field.step}
                min={field.min}
                max={field.max}
                value={(cfg as any)[field.key]}
                onChange={e => {
                  const val = parseFloat(e.target.value);
                  if (Number.isFinite(val)) patchCfg({ [field.key]: val } as Partial<ProjectBidConfig>);
                }}
                className="w-full min-h-[42px] px-3 rounded-xl bg-slate-800 border border-white/10 text-sm font-black text-white tabular-nums"
              />
            </label>
          ))}
        </div>
      </div>

      {/* Itemized Cost & Man-Hour Breakdown */}
      <div className="bg-slate-900 rounded-3xl p-4 border border-white/10 space-y-2.5">
        <div className="text-xs font-black uppercase tracking-wider text-indigo-400">
          Itemized Scope &amp; Cost Breakdown
        </div>
        <div className="divide-y divide-white/10 text-xs">
          {[
            {
              label: `Straight Pipe (${bid.straightPipeLf.toFixed(0)} LF • ${bid.straightPipeMh.toFixed(1)} base MH)`,
              val: fmtMoney(bid.insulationMaterialCost),
            },
            {
              label: `Metal Jacketing (${(bomSummary?.totalSqFt ?? 0).toFixed(0)} sq.ft)`,
              val: fmtMoney(bid.jacketingMaterialCost),
            },
            {
              label: `Fittings (${bid.fittingCount}) & Layouts (${bid.layoutCount}) • ${(bid.fittingMh + bid.layoutMh).toFixed(1)} base MH`,
              val: fmtMoney(bid.fittingMaterialCost),
            },
            {
              label: `Consumables (${cfg.consumablesPct}% bands, screws, caulk)`,
              val: fmtMoney(bid.consumablesCost),
            },
            {
              label: `Labor (${bid.adjustedManHours.toFixed(1)} MH × $${cfg.laborRate}/hr)`,
              val: fmtMoney(bid.laborCost),
            },
            {
              label: `Overhead (${cfg.overheadPct}%) + Profit (${cfg.profitPct}%)`,
              val: fmtMoney(bid.overheadCost + bid.profitCost),
            },
          ].map(row => (
            <div key={row.label} className="py-2 flex items-center justify-between gap-2">
              <span className="text-slate-300 font-bold">{row.label}</span>
              <span className="text-white font-black tabular-nums shrink-0">{row.val}</span>
            </div>
          ))}
          <div className="pt-2.5 flex items-center justify-between gap-2 text-sm">
            <span className="font-black uppercase text-emerald-400">Grand Bid Total</span>
            <span className="font-black text-emerald-400 tabular-nums">{fmtMoney(bid.grandTotal)}</span>
          </div>
        </div>
      </div>

      {/* AI Engineering Spec Action (Preserved) */}
      <div className="bg-slate-900 rounded-3xl p-4 border border-white/10 space-y-3">
        {specError && (
          <div className="bg-amber-500/15 border border-amber-500/30 rounded-2xl p-3 text-xs font-bold text-amber-300 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{specError}</span>
          </div>
        )}

        <button
          type="button"
          onClick={() => onDevelopSpec(cfg.laborRate, combinedMult)}
          disabled={isDeveloping}
          className="w-full min-h-[48px] px-4 bg-indigo-600 text-white rounded-2xl font-black uppercase tracking-wider text-xs shadow-lg active:scale-95 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
        >
          {isDeveloping ? <Activity className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          Generate AI Engineering Spec
        </button>
      </div>

      {project.developmentSpec && (
        <div className="space-y-4 animate-in slide-in-from-bottom-6">
          <SpecSection title="Recommended Systems" items={project.developmentSpec.recommendedSystems || []} icon={<Settings className="text-indigo-400" />} />
          <SpecSection title="Material Checklist" items={project.developmentSpec.materialChecklist || []} icon={<ClipboardList className="text-cyan-400" />} />
          <SpecSection title="Engineering Challenges" items={project.developmentSpec.engineeringChallenges || []} icon={<AlertTriangle className="text-amber-400" />} />
          <SpecSection title="Safety Requirements" items={project.developmentSpec.safetyRequirements || []} icon={<ShieldAlert className="text-rose-400" />} />
        </div>
      )}
    </div>
  );
};

export default ProjectEstimateTab;
