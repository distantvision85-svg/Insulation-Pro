import React, { useState } from 'react';
import { AppSettings, GlobalPipeSpecs, LayoutParams } from '../../types';
import { PIPE_SIZES } from '../../constants';
import { getLayoutFieldSchema, LayoutFieldDef } from '../../utils/layoutFieldSchema';
import { formatLapOption, formatLength, formatNominalDisplay, formatThicknessDisplay, getLapOptions } from '../../utils/units';
import { ChevronDown, Ruler, Sliders, Wrench } from 'lucide-react';
import { triggerHaptic } from '../../utils/haptics';
import NumericInput from '../../components/NumericInput';

interface LayoutInputFormProps {
  params: LayoutParams;
  setParams: (next: LayoutParams) => void;
  pipeSpecs: GlobalPipeSpecs;
  onPipeSpecsChange: (updates: Partial<GlobalPipeSpecs>) => void;
  settings: AppSettings;
}

const THICKNESS_CHIPS = [0, 1, 1.5, 2, 2.5, 3, 4];

const VALVE_COMPONENTS = [
  { id: 'gate', label: 'Gate Valve' },
  { id: 'globe', label: 'Globe Valve' },
  { id: 'ball', label: 'Ball Valve' },
  { id: 'check', label: 'Check Valve' },
  { id: 'control', label: 'Control Valve' },
  { id: 'y_strainer', label: 'Y-Strainer' },
  { id: 'flange_pair', label: 'Flange Pair' },
];

const LayoutInputForm: React.FC<LayoutInputFormProps> = ({
  params,
  setParams,
  pipeSpecs,
  onPipeSpecsChange,
  settings,
}) => {
  const schema = getLayoutFieldSchema(params.type);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const unitSystem = settings.unitSystem;
  const lapOptions = getLapOptions(settings);
  const fmtLen = (inches: number) => {
    const f = formatLength(inches, settings.unitSystem, settings.precision, settings.imperialDisplay);
    return `${f.value} ${f.unit}`;
  };

  const updateParam = <K extends keyof LayoutParams>(key: K, value: LayoutParams[K]) => {
    setParams({ ...params, [key]: value });
  };

  const resolveNumericVal = (field: LayoutFieldDef): number => {
    if (field.key === 'mainDiameter') {
      const v = Number(params.mainDiameter);
      return Number.isFinite(v) && v > 0 ? v : pipeSpecs.od || 6.625;
    }
    if (field.key === 'branchDiameter') {
      const v = Number(params.branchDiameter);
      return Number.isFinite(v) && v > 0 ? v : pipeSpecs.od || 4.5;
    }
    if (field.key === 'insulationThickness') {
      const v = params.insulationThickness ?? params.thickness ?? pipeSpecs.thickness;
      return Number.isFinite(Number(v)) ? Number(v) : 1.5;
    }
    const raw = params[field.key];
    const num = Number(raw);
    if (Number.isFinite(num)) return num;
    if (field.key === 'beadAllowance') return 0.25;
    if (field.key === 'crimpAllowance') return 0.5;
    if (field.key === 'hemAllowance') return 0.375;
    if (field.key === 'beadCrimpAllowance') return 0.5;
    return field.min ?? 0;
  };

  const renderNumberStepper = (field: LayoutFieldDef) => {
    const val = resolveNumericVal(field);
    const step = field.step ?? 0.5;
    const min = field.min ?? 0;
    const max = field.max ?? 999;

    const applyNum = (nextRaw: number) => {
      const clamped = Math.max(min, Math.min(max, Number(nextRaw.toFixed(4))));
      if (field.key === 'insulationThickness') {
        setParams({ ...params, insulationThickness: clamped, thickness: clamped });
        onPipeSpecsChange({ thickness: clamped });
      } else {
        updateParam(field.key, clamped as any);
      }
    };

    const unitBadge =
      field.unit === 'deg' ? '°' :
      field.unit === 'pcs' ? 'pcs' :
      field.unit === 'in' ? (unitSystem !== 'imperial' ? 'mm' : 'in') : '';

    return (
      <div key={String(field.key)} className="bg-slate-800/70 border border-white/10 rounded-2xl p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-bold text-slate-200">{field.label}</label>
          <span className="text-[11px] font-bold text-cyan-300 tabular-nums">
            {field.unit === 'in' ? fmtLen(val) : `${val}${unitBadge}`}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => { triggerHaptic('step', settings.hapticFeedback); applyNum(val - step); }}
            className="w-11 h-11 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-lg font-black flex items-center justify-center active:scale-95 transition-all shrink-0"
            aria-label={`Decrease ${field.label}`}
          >
            −
          </button>
          <NumericInput
            value={val}
            onChange={applyNum}
            min={min}
            max={max}
            step={step}
            ariaLabel={field.label}
            className="flex-1 min-w-0 h-11 bg-slate-900 border border-white/10 rounded-xl px-3 text-center text-sm font-black text-white tabular-nums outline-none focus:border-orange-500"
          />
          <button
            type="button"
            onClick={() => { triggerHaptic('step', settings.hapticFeedback); applyNum(val + step); }}
            className="w-11 h-11 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-lg font-black flex items-center justify-center active:scale-95 transition-all shrink-0"
            aria-label={`Increase ${field.label}`}
          >
            +
          </button>
        </div>
        {field.helper && <p className="text-[11px] text-slate-400">{field.helper}</p>}
      </div>
    );
  };

  const renderNominalPipeField = (field: LayoutFieldDef, isBranch: boolean) => {
    const odVal = resolveNumericVal(field);
    const nominalKey = isBranch ? 'branchNominal' : 'mainNominal';
    const currentNominal = (params as any)[nominalKey] || (!isBranch ? pipeSpecs.nominal : '');
    const matchedSize = PIPE_SIZES.find((s) => Math.abs(s.ips - odVal) < 0.02);
    const selectedNominal = currentNominal || matchedSize?.nominal || 'Custom';

    return (
      <div key={String(field.key)} className="bg-slate-800/70 border border-white/10 rounded-2xl p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-bold text-slate-200">{field.label}</label>
          <span className="text-[11px] font-bold text-orange-300 tabular-nums">
            OD {fmtLen(odVal)}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="relative">
            <select
              value={selectedNominal}
              onChange={(e) => {
                const nom = e.target.value;
                const found = PIPE_SIZES.find((s) => s.nominal === nom);
                if (found) {
                  const nextOd = found.ips;
                  const patch: Partial<LayoutParams> = {
                    [field.key]: nextOd,
                    [nominalKey]: nom,
                  };
                  if (!isBranch) {
                    patch.nominal = nom;
                    onPipeSpecsChange({ nominal: nom, od: nextOd });
                  }
                  setParams({ ...params, ...patch });
                } else {
                  setParams({ ...params, [nominalKey]: 'Custom' } as LayoutParams);
                }
              }}
              className="w-full h-11 bg-slate-900 border border-white/10 rounded-xl px-3 pr-8 text-xs font-bold text-white appearance-none outline-none focus:border-orange-500"
            >
              <option value="Custom">Custom OD</option>
              {PIPE_SIZES.map((s) => (
                <option key={s.nominal} value={s.nominal}>
                  {formatNominalDisplay(s.nominal, settings.unitSystem)} ({s.ips}&quot;)
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
          <NumericInput
            value={odVal}
            onChange={(parsed) => {
              if (parsed > 0) {
                const patch: Partial<LayoutParams> = {
                  [field.key]: parsed,
                  [nominalKey]: 'Custom',
                };
                if (!isBranch) onPipeSpecsChange({ nominal: 'Custom', od: parsed });
                setParams({ ...params, ...patch });
              }
            }}
            min={0.5}
            step={0.125}
            ariaLabel={`${field.label} exact OD`}
            className="w-full h-11 bg-slate-900 border border-white/10 rounded-xl px-3 text-center text-sm font-black text-white tabular-nums outline-none focus:border-orange-500"
          />
        </div>
      </div>
    );
  };

  const renderField = (field: LayoutFieldDef) => {
    if (field.kind === 'nominal-main') return renderNominalPipeField(field, false);
    if (field.kind === 'nominal-branch') return renderNominalPipeField(field, true);

    if (field.kind === 'thickness') {
      const thk = resolveNumericVal(field);
      return (
        <div key={String(field.key)} className="bg-slate-800/70 border border-white/10 rounded-2xl p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-bold text-slate-200">{field.label}</label>
            <span className="text-[11px] font-bold text-emerald-300 tabular-nums">
              {thk === 0 ? 'Bare Pipe (0")' : formatThicknessDisplay(thk, settings.unitSystem, settings.imperialDisplay)}
            </span>
          </div>
          <div className="grid grid-cols-7 gap-1">
            {THICKNESS_CHIPS.map((val) => {
              const active = Math.abs(thk - val) < 0.01;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setParams({ ...params, insulationThickness: val, thickness: val });
                    onPipeSpecsChange({ thickness: val });
                  }}
                  className={`min-h-[40px] rounded-xl text-xs font-black tabular-nums transition-all active:scale-95 ${
                    active
                      ? 'bg-orange-600 text-white shadow-sm'
                      : 'bg-slate-900 text-slate-300 border border-white/10 hover:border-orange-400/50'
                  }`}
                >
                  {val === 0 ? '0"' : `${val}"`}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (field.kind === 'lap') {
      const lapVal = Number(params.lap ?? settings.defaultLap ?? 1.5);
      return (
        <div key={String(field.key)} className="bg-slate-800/70 border border-white/10 rounded-2xl p-3 space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-slate-200">{field.label}</label>
            <span className="text-[11px] font-bold text-cyan-300 tabular-nums">{formatLapOption(lapVal, settings.unitSystem, settings.imperialDisplay)}</span>
          </div>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {lapOptions.map((opt) => {
              const active = Math.abs(lapVal - opt) < 0.01;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => updateParam('lap', opt)}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-bold shrink-0 transition-all active:scale-95 ${
                    active ? 'bg-cyan-600 text-white' : 'bg-slate-900 text-slate-300 border border-white/10'
                  }`}
                >
                  {formatLapOption(opt, settings.unitSystem, settings.imperialDisplay)}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (field.kind === 'radius-type') {
      const cur = params.radiusType || 'LR';
      return (
        <div key={String(field.key)} className="bg-slate-800/70 border border-white/10 rounded-2xl p-3 space-y-2">
          <label className="text-xs font-bold text-slate-200 block">{field.label}</label>
          <div className="grid grid-cols-3 gap-1.5">
            {(['LR', 'SR', 'Custom'] as const).map((rt) => (
              <button
                key={rt}
                type="button"
                onClick={() => updateParam('radiusType', rt)}
                className={`min-h-[44px] rounded-xl text-xs font-black transition-all active:scale-95 ${
                  cur === rt ? 'bg-orange-600 text-white' : 'bg-slate-900 text-slate-300 border border-white/10'
                }`}
              >
                {rt === 'LR' ? 'Long (1.5D)' : rt === 'SR' ? 'Short (1D)' : 'Custom'}
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (field.kind === 'lap-ordinate') {
      const cur = params.lapOrdinate ?? 4;
      const opts = [
        { val: 1, label: '#1 Throat' },
        { val: 4, label: '#4 CLR' },
        { val: 7, label: '#7 Heel' },
      ];
      return (
        <div key={String(field.key)} className="bg-slate-800/70 border border-white/10 rounded-2xl p-3 space-y-2">
          <label className="text-xs font-bold text-slate-200 block">{field.label}</label>
          <div className="grid grid-cols-3 gap-1.5">
            {opts.map((o) => (
              <button
                key={o.val}
                type="button"
                onClick={() => updateParam('lapOrdinate', o.val)}
                className={`min-h-[42px] rounded-xl text-xs font-bold transition-all active:scale-95 ${
                  cur === o.val ? 'bg-cyan-600 text-white' : 'bg-slate-900 text-slate-300 border border-white/10'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (field.kind === 'lap-direction') {
      const cur = params.lapDirection || 'right';
      return (
        <div key={String(field.key)} className="bg-slate-800/70 border border-white/10 rounded-2xl p-3 space-y-2">
          <label className="text-xs font-bold text-slate-200 block">{field.label}</label>
          <div className="grid grid-cols-2 gap-1.5">
            {(['left', 'right'] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => updateParam('lapDirection', dir)}
                className={`min-h-[42px] rounded-xl text-xs font-bold capitalize transition-all active:scale-95 ${
                  cur === dir ? 'bg-cyan-600 text-white' : 'bg-slate-900 text-slate-300 border border-white/10'
                }`}
              >
                {dir} side
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (field.kind === 'pressure-class') {
      const cur = params.pressureClass || 150;
      return (
        <div key={String(field.key)} className="bg-slate-800/70 border border-white/10 rounded-2xl p-3 space-y-2">
          <label className="text-xs font-bold text-slate-200 block">{field.label}</label>
          <div className="grid grid-cols-3 gap-1.5">
            {([150, 300, 600, 900, 1500] as const).map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => updateParam('pressureClass', cls)}
                className={`min-h-[44px] rounded-xl text-xs font-black transition-all active:scale-95 ${
                  cur === cls ? 'bg-orange-600 text-white' : 'bg-slate-900 text-slate-300 border border-white/10'
                }`}
              >
                {cls}#
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (field.kind === 'component-type') {
      const cur = params.componentType || 'gate';
      return (
        <div key={String(field.key)} className="bg-slate-800/70 border border-white/10 rounded-2xl p-3 space-y-2">
          <label className="text-xs font-bold text-slate-200 block">{field.label}</label>
          <select
            value={cur}
            onChange={(e) => updateParam('componentType', e.target.value)}
            className="w-full h-11 bg-slate-900 border border-white/10 rounded-xl px-3 text-xs font-bold text-white outline-none focus:border-orange-500"
          >
            {VALVE_COMPONENTS.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>
        </div>
      );
    }

    if (field.kind === 'vessel-mode') {
      const cur = params.vesselMode || 'tank-head';
      return (
        <div key={String(field.key)} className="bg-slate-800/70 border border-white/10 rounded-2xl p-3 space-y-2">
          <label className="text-xs font-bold text-slate-200 block">{field.label}</label>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { id: 'tank-head', label: 'Tank Head' },
              { id: 'rect-duct', label: 'Rect Duct' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => updateParam('vesselMode', m.id as any)}
                className={`min-h-[44px] rounded-xl text-xs font-bold transition-all active:scale-95 ${
                  cur === m.id ? 'bg-orange-600 text-white' : 'bg-slate-900 text-slate-300 border border-white/10'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (field.kind === 'head-profile') {
      const cur = params.headProfile || '2to1-ellipsoidal';
      return (
        <div key={String(field.key)} className="bg-slate-800/70 border border-white/10 rounded-2xl p-3 space-y-2">
          <label className="text-xs font-bold text-slate-200 block">{field.label}</label>
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { id: '2to1-ellipsoidal', label: '2:1 Ellip' },
              { id: 'hemispherical', label: 'Hemi' },
              { id: 'flat', label: 'Flat' },
            ].map((hp) => (
              <button
                key={hp.id}
                type="button"
                onClick={() => updateParam('headProfile', hp.id as any)}
                className={`min-h-[44px] rounded-xl text-xs font-bold transition-all active:scale-95 ${
                  cur === hp.id ? 'bg-orange-600 text-white' : 'bg-slate-900 text-slate-300 border border-white/10'
                }`}
              >
                {hp.label}
              </button>
            ))}
          </div>
        </div>
      );
    }

    return renderNumberStepper(field);
  };

  // Adapt visible primary & geometry fields to active sub-mode (e.g. vessel-head tank vs rect-duct)
  const activeVesselMode = params.vesselMode || 'tank-head';
  const visiblePrimaryFields = schema.primaryFields.filter((f) => {
    if (params.type === 'vessel-head') {
      if (f.key === 'mainDiameter') return activeVesselMode !== 'rect-duct';
      if (f.key === 'sideWidth' || f.key === 'sideLength') return activeVesselMode === 'rect-duct';
    }
    return true;
  });

  // Hide custom CLR field on gored-elbow unless radiusType === 'Custom'
  const visibleGeometryFields = schema.geometryFields.filter((f) => {
    if (params.type === 'gored-elbow' && f.key === 'radius') {
      return (params.radiusType || 'LR') === 'Custom';
    }
    if (params.type === 'vessel-head' && (f.key === 'headProfile' || f.key === 'segments')) {
      return activeVesselMode !== 'rect-duct';
    }
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Standardized Section 1: Pipe & Primary Measurements */}
      <section className="bg-slate-900 rounded-2xl border border-white/10 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Ruler className="w-4 h-4 text-orange-400" />
            <h3 className="text-xs font-black text-white uppercase tracking-wider">1. Primary Dimensions</h3>
          </div>
          <span className="text-[11px] font-semibold text-slate-400">{schema.shortLabel}</span>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">{schema.summary}</p>
        <div className="space-y-2.5">
          {visiblePrimaryFields.map(renderField)}
        </div>
      </section>

      {/* Standardized Section 2: Fitting Geometry (auto-adapts per layout) */}
      {visibleGeometryFields.length > 0 && (
        <section className="bg-slate-900 rounded-2xl border border-white/10 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Wrench className="w-4 h-4 text-cyan-400" />
            <h3 className="text-xs font-black text-white uppercase tracking-wider">2. Fitting Geometry</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {visibleGeometryFields.map(renderField)}
          </div>
        </section>
      )}

      {/* Standardized Section 3: Collapsible Fabrication Allowances with Active Summary */}
      {schema.advancedFields.length > 0 && (
        <section className="bg-slate-900 rounded-2xl border border-white/10 overflow-hidden">
          <button
            type="button"
            onClick={() => setAdvancedOpen((prev) => !prev)}
            className="w-full min-h-[48px] px-4 py-3 flex flex-col gap-1.5 text-left hover:bg-white/5 transition-colors"
          >
            <div className="w-full flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-orange-400" />
                <span className="text-xs font-black text-slate-200 uppercase tracking-wider">
                  Fabrication Allowances (Bead, Crimp, Lap, Hem)
                </span>
              </div>
              <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${advancedOpen ? 'rotate-180' : ''}`} />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {schema.advancedFields
                .filter((f) => f.unit === 'in')
                .map((f) => {
                  const v = f.kind === 'lap' ? Number(params.lap ?? settings.defaultLap ?? 1.5) : resolveNumericVal(f);
                  const shortName = f.label
                    .replace(' Allowance', '')
                    .replace(' Allow.', '')
                    .replace('Seam ', '');
                  return (
                    <span
                      key={String(f.key)}
                      className="px-2 py-0.5 rounded-md bg-slate-800 border border-white/10 text-[10px] font-bold text-cyan-300 tabular-nums"
                    >
                      {shortName}: {fmtLen(v)}
                    </span>
                  );
                })}
            </div>
          </button>
          {advancedOpen && (
            <div className="p-4 pt-1 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2.5 animate-in fade-in">
              {schema.advancedFields.map(renderField)}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

export default LayoutInputForm;
