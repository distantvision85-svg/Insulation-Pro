import React, { useEffect, useMemo, useState } from 'react';
import { AppSettings } from '../../types';
import NumericInput from '../../components/NumericInput';
import {
  Search,
  Wrench,
  Ruler,
  BookOpen,
  Gauge,
  Compass,
  ShieldAlert,
} from 'lucide-react';
import { ASME_B16_5_FLANGES, ASME_B16_10_VALVES, PressureClass } from '../../utils/pipingCatalog';
import {
  ANSI_PIPE_SCHEDULES,
  WELD_FITTING_TAKEOFFS,
  ISO_PID_ABBREVIATIONS,
  METALLURGY_SERVICE_GUIDE,
  HYDROSTATIC_TEST_RATINGS,
  calcOffset45Travel,
  calcOffset45Set,
  inchesToDecimalFeet,
} from '../../utils/pocketReference';

type RefSubTab = 'flanges' | 'fittings' | 'pipes' | 'iso' | 'charts';

const PRESSURE_CLASSES: PressureClass[] = [150, 300, 600, 900, 1500];

interface PocketReferencePanelProps {
  settings?: AppSettings;
}

const PocketReferencePanel: React.FC<PocketReferencePanelProps> = ({ settings }) => {
  const [subTab, setSubTab] = useState<RefSubTab>('flanges');
  const [search, setSearch] = useState('');
  const [pressureClass, setPressureClass] = useState<PressureClass>(150);
  const [unitMetric, setUnitMetric] = useState(() => settings?.unitSystem !== undefined && settings.unitSystem !== 'imperial');
  const [offsetInput, setOffsetInput] = useState('12');
  const [decFootIn, setDecFootIn] = useState('7.5');

  useEffect(() => {
    if (settings?.unitSystem) {
      setUnitMetric(settings.unitSystem !== 'imperial');
    }
  }, [settings?.unitSystem]);

  const q = search.trim().toLowerCase();

  const flangeRows = useMemo(() => {
    const flgMap = ASME_B16_5_FLANGES[pressureClass] || {};
    const vlvMap = ASME_B16_10_VALVES[pressureClass] || {};
    return Object.entries(flgMap)
      .filter(([nps]) => !q || nps.toLowerCase().includes(q) || `${nps}"`.includes(q))
      .map(([nps, spec]) => ({
        nps,
        spec,
        valve: vlvMap[nps],
      }));
  }, [pressureClass, q]);

  const fittingRows = useMemo(() => {
    return WELD_FITTING_TAKEOFFS.filter(r => !q || r.nps.toLowerCase().includes(q));
  }, [q]);

  const pipeRows = useMemo(() => {
    return ANSI_PIPE_SCHEDULES.filter(r => !q || r.nps.toLowerCase().includes(q) || String(r.odIn).includes(q));
  }, [q]);

  const abbrRows = useMemo(() => {
    return ISO_PID_ABBREVIATIONS.filter(
      a => !q || a.code.toLowerCase().includes(q) || a.meaning.toLowerCase().includes(q) || a.group.toLowerCase().includes(q)
    );
  }, [q]);

  const fmtLen = (inches?: number) => {
    if (inches == null) return '—';
    return unitMetric ? `${Math.round(inches * 25.4)} mm` : `${inches}"`;
  };

  const offsetNum = parseFloat(offsetInput) || 0;
  const decFootNum = parseFloat(decFootIn) || 0;

  return (
    <div className="space-y-3 animate-in fade-in">
      {/* Sub-navigation strip */}
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
        {([
          { id: 'flanges', label: 'Flanges', icon: <Wrench className="w-3.5 h-3.5" /> },
          { id: 'fittings', label: 'Fittings', icon: <Compass className="w-3.5 h-3.5" /> },
          { id: 'pipes', label: 'Pipes 60"', icon: <Ruler className="w-3.5 h-3.5" /> },
          { id: 'iso', label: 'Iso Codes', icon: <BookOpen className="w-3.5 h-3.5" /> },
          { id: 'charts', label: '45° & Test', icon: <Gauge className="w-3.5 h-3.5" /> },
        ] as const).map(t => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`min-h-[44px] px-2.5 rounded-xl text-xs font-black uppercase tracking-wider border flex items-center justify-center gap-1.5 transition-all ${
              subTab === t.id
                ? 'bg-orange-600 text-white border-orange-500'
                : 'bg-slate-800/80 text-slate-300 border-white/10'
            }`}
          >
            {t.icon}
            <span className="truncate">{t.label}</span>
          </button>
        ))}
      </div>

      {/* Search + Unit Toggle (for table tabs) */}
      {subTab !== 'charts' && (
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={
                subTab === 'iso'
                  ? 'Filter code (e.g. BOP, RTJ, TW)...'
                  : 'Filter NPS size (e.g. 6, 12, 24)...'
              }
              className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-slate-800 border border-white/10 text-xs font-bold text-white"
            />
          </div>
          {(subTab === 'flanges' || subTab === 'fittings') && (
            <button
              type="button"
              onClick={() => setUnitMetric(v => !v)}
              className="min-h-[44px] px-3 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase tracking-wider shrink-0"
            >
              {unitMetric ? 'mm' : 'in'}
            </button>
          )}
        </div>
      )}

      {/* 1. FLANGES, BOLTS & VALVES (150# - 1500#) */}
      {subTab === 'flanges' && (
        <div className="space-y-3">
          <div className="grid grid-cols-5 gap-1.5">
            {PRESSURE_CLASSES.map(cls => (
              <button
                key={cls}
                type="button"
                onClick={() => setPressureClass(cls)}
                className={`min-h-[40px] rounded-xl text-xs font-black border transition-all ${
                  pressureClass === cls
                    ? 'bg-orange-600 text-white border-orange-500'
                    : 'bg-slate-800/80 text-slate-300 border-white/10'
                }`}
              >
                {cls}#
              </button>
            ))}
          </div>

          <div className="bg-slate-900 rounded-2xl border border-white/10 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                  <th className="p-2.5">NPS</th>
                  <th className="p-2.5">Flg OD</th>
                  <th className="p-2.5">Bolts / Wrench</th>
                  <th className="p-2.5">Stud RF / RTJ</th>
                  <th className="p-2.5">Gate F-F</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 tabular-nums">
                {flangeRows.map(({ nps, spec, valve }) => (
                  <tr key={nps}>
                    <td className="p-2.5 font-black text-orange-400">{nps}&quot;</td>
                    <td className="p-2.5 font-bold text-white">{fmtLen(spec.od)}</td>
                    <td className="p-2.5 text-slate-300">
                      {spec.boltCount}×{spec.boltDia}&quot;
                      {spec.wrenchSize ? <span className="text-sky-400 font-bold"> ({spec.wrenchSize})</span> : null}
                    </td>
                    <td className="p-2.5 text-slate-200 font-bold">
                      {fmtLen(spec.studLen)}
                      {spec.rtjRing ? <span className="text-amber-400"> • {spec.rtjRing}</span> : null}
                    </td>
                    <td className="p-2.5 text-emerald-400 font-bold">{fmtLen(valve?.gate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. SEAMLESS WELDING FITTINGS (ASME B16.9) */}
      {subTab === 'fittings' && (
        <div className="bg-slate-900 rounded-2xl border border-white/10 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                <th className="p-2.5">NPS</th>
                <th className="p-2.5">90° LR</th>
                <th className="p-2.5">45° LR</th>
                <th className="p-2.5">Tee C-E</th>
                <th className="p-2.5">Cap / Red H</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 tabular-nums">
              {fittingRows.map(r => (
                <tr key={r.nps}>
                  <td className="p-2.5 font-black text-orange-400">{r.nps}&quot;</td>
                  <td className="p-2.5 font-bold text-white">{fmtLen(r.el90LrIn)}</td>
                  <td className="p-2.5 text-slate-200">{fmtLen(r.el45LrIn)}</td>
                  <td className="p-2.5 text-sky-400 font-bold">{fmtLen(r.teeCenterIn)}</td>
                  <td className="p-2.5 text-slate-300">
                    {fmtLen(r.capLenIn)} / {fmtLen(r.reducerHIn)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 3. ANSI B36.10 PIPE SCHEDULES (1/8" to 60") */}
      {subTab === 'pipes' && (
        <div className="bg-slate-900 rounded-2xl border border-white/10 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                <th className="p-2.5">NPS</th>
                <th className="p-2.5">OD (in / mm)</th>
                <th className="p-2.5">STD Wall</th>
                <th className="p-2.5">XS Wall</th>
                <th className="p-2.5">STD lb/ft</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 tabular-nums">
              {pipeRows.map(r => (
                <tr key={r.nps}>
                  <td className="p-2.5 font-black text-orange-400">{r.nps}&quot;</td>
                  <td className="p-2.5 font-bold text-white">
                    {r.odIn.toFixed(3)}&quot; <span className="text-slate-400">({r.odMm})</span>
                  </td>
                  <td className="p-2.5 text-slate-200">{r.stdWallIn ? `${r.stdWallIn}"` : '—'}</td>
                  <td className="p-2.5 text-sky-400 font-bold">{r.xsWallIn ? `${r.xsWallIn}"` : '—'}</td>
                  <td className="p-2.5 text-emerald-400 font-bold">{r.stdLbFt ? `${r.stdLbFt}` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 4. ISO / P&ID ABBREVIATIONS & METALLURGY */}
      {subTab === 'iso' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {METALLURGY_SERVICE_GUIDE.map(m => (
              <div key={m.service} className="bg-slate-900 rounded-2xl p-3.5 border border-white/10 space-y-1">
                <div className="text-xs font-black uppercase text-indigo-400 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-amber-400" />
                  {m.service}
                </div>
                <div className="text-xs font-bold text-white">
                  Flanges: {m.flanges} • Fittings: {m.fittings} • Studs: {m.studs}
                </div>
                <p className="text-xs text-slate-400 leading-snug">{m.insulationNote}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {abbrRows.map(a => (
              <div
                key={a.code}
                className="bg-slate-900 rounded-2xl px-3.5 py-2.5 border border-white/10 flex items-center justify-between gap-2"
              >
                <div>
                  <span className="text-sm font-black text-orange-400 mr-2">{a.code}</span>
                  <span className="text-xs font-bold text-white">{a.meaning}</span>
                </div>
                <span className="text-[11px] font-bold text-slate-400 shrink-0">{a.group}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. 45° OFFSET, DECIMAL-FEET & HYDROSTATIC RATINGS */}
      {subTab === 'charts' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* 45° Offset Calculator */}
            <div className="bg-slate-900 rounded-2xl p-4 border border-white/10 space-y-2.5">
              <div className="text-xs font-black uppercase text-indigo-400">
                45° Offset Quick-Calc (× 1.414)
              </div>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-400">Enter Set or Travel (in)</span>
                <NumericInput
                  stepper
                  step={0.25}
                  min={0}
                  value={parseFloat(offsetInput) || 0}
                  onChange={val => setOffsetInput(String(val))}
                  ariaLabel="45 degree offset input"
                />
              </label>
              <div className="grid grid-cols-2 gap-2 text-center tabular-nums">
                <div className="bg-slate-800/80 rounded-xl p-2.5 border border-white/10">
                  <div className="text-[11px] font-bold text-slate-400 uppercase">If Set → Travel</div>
                  <div className="text-base font-black text-emerald-400">
                    {calcOffset45Travel(offsetNum).toFixed(2)}&quot;
                  </div>
                </div>
                <div className="bg-slate-800/80 rounded-xl p-2.5 border border-white/10">
                  <div className="text-[11px] font-bold text-slate-400 uppercase">If Travel → Set</div>
                  <div className="text-base font-black text-sky-400">
                    {calcOffset45Set(offsetNum).toFixed(2)}&quot;
                  </div>
                </div>
              </div>
            </div>

            {/* Inches to Decimal of a Foot */}
            <div className="bg-slate-900 rounded-2xl p-4 border border-white/10 space-y-2.5">
              <div className="text-xs font-black uppercase text-indigo-400">
                Inches to Decimal of a Foot
              </div>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-400">Inches (e.g. 7.5 for 7-1/2&quot;)</span>
                <NumericInput
                  stepper
                  step={0.0625}
                  min={0}
                  value={parseFloat(decFootIn) || 0}
                  onChange={val => setDecFootIn(String(val))}
                  ariaLabel="Inches to decimal feet input"
                />
              </label>
              <div className="grid grid-cols-2 gap-2 text-center tabular-nums">
                <div className="bg-slate-800/80 rounded-xl p-2.5 border border-white/10">
                  <div className="text-[11px] font-bold text-slate-400 uppercase">Decimal Feet</div>
                  <div className="text-base font-black text-orange-400">
                    {inchesToDecimalFeet(decFootNum).toFixed(4)} ft
                  </div>
                </div>
                <div className="bg-slate-800/80 rounded-xl p-2.5 border border-white/10">
                  <div className="text-[11px] font-bold text-slate-400 uppercase">Millimeters</div>
                  <div className="text-base font-black text-white">
                    {(decFootNum * 25.4).toFixed(1)} mm
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Hydrostatic Test Pressure Ratings */}
          <div className="bg-slate-900 rounded-2xl p-4 border border-white/10 space-y-2">
            <div className="text-xs font-black uppercase text-indigo-400">
              ASME Max Hydrostatic Test Pressures (150#–2500#)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 tabular-nums">
              {HYDROSTATIC_TEST_RATINGS.map(h => (
                <div key={h.pressureClass} className="bg-slate-800/80 rounded-xl p-2.5 border border-white/10">
                  <div className="text-xs font-black text-orange-400">Class {h.pressureClass}</div>
                  <div className="text-sm font-black text-white">{h.maxPsi.toLocaleString()} psi</div>
                  <div className="text-[11px] font-bold text-slate-400">{h.maxKpa.toLocaleString()} kPa</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PocketReferencePanel;
