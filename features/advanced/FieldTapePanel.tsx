import React, { useMemo, useState } from 'react';
import { AppSettings } from '../../types';
import { evaluateTapeExpression, lookupPipeByCircumference } from '../../utils/fieldTapeCalc';
import { formatLapOption, formatLength, getInsulationThicknessOptions } from '../../utils/units';
import { Calculator, ChevronDown, Ruler, Search } from 'lucide-react';

interface FieldTapePanelProps {
  settings: AppSettings;
}

const QUICK_FRAC_BUTTONS = ['1/16', '1/8', '3/16', '1/4', '3/8', '1/2', '5/8', '3/4', '7/8'];

const FieldTapePanel: React.FC<FieldTapePanelProps> = ({ settings }) => {
  // Wrap-Around Circumference Lookup state
  const [circInput, setCircInput] = useState('27-1/8');
  const [wrapInsul, setWrapInsul] = useState<number>(1.5);
  const [wrapMaterial, setWrapMaterial] = useState<'IPS' | 'Copper'>('IPS');

  // Fractional Tape Math state
  const [expr, setExpr] = useState('14-7/16 + 2-3/8 - 1-1/2');

  const wrapResult = useMemo(() => {
    const parsed = evaluateTapeExpression(circInput);
    if (!parsed || parsed.value <= 0.5) return null;
    return lookupPipeByCircumference(parsed.value, wrapInsul, wrapMaterial);
  }, [circInput, wrapInsul, wrapMaterial]);

  const mathResult = useMemo(() => evaluateTapeExpression(expr), [expr]);

  const appendToExpr = (snippet: string) => {
    setExpr(prev => {
      const trimmed = prev.trimEnd();
      if (!trimmed) return snippet;
      if (['+', '-', '*', '/'].includes(snippet)) return `${trimmed} ${snippet} `;
      if (/\d$/.test(trimmed)) return `${trimmed}-${snippet}`;
      return `${trimmed}${snippet}`;
    });
  };

  return (
    <div className="space-y-5 animate-in fade-in">
      {/* Wrap-Around Pipe ID Lookup */}
      <div className="bg-slate-900 rounded-[32px] border border-white/10 p-6 space-y-5 shadow-xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-cyan-500/15 border border-cyan-400/20 flex items-center justify-center text-cyan-400">
              <Ruler className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-black text-white uppercase tracking-widest">Wrap-Around Pipe ID</h3>
              <p className="text-[11px] font-bold text-slate-400">Tape circumference → NPS, ASTM C585 OD &amp; Jacket Size #</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1 sm:col-span-1">
            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">Wrap Tape (in or frac)</label>
            <input
              type="text"
              value={circInput}
              onChange={(e) => setCircInput(e.target.value)}
              placeholder='e.g. 27-1/8 or 30.25'
              className="w-full bg-slate-800 border border-white/10 rounded-2xl px-4 py-3 text-sm font-black text-white outline-none focus:border-cyan-500"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">Insulation on Pipe</label>
            <div className="relative">
              <select
                value={wrapInsul}
                onChange={(e) => setWrapInsul(parseFloat(e.target.value))}
                className="w-full bg-slate-800 border border-white/10 rounded-2xl px-4 py-3 pr-8 text-sm font-black text-white appearance-none outline-none"
              >
                {getInsulationThicknessOptions(wrapInsul).map((v) => (
                  <option key={v} value={v}>
                    {v === 0 ? '0" (Bare Pipe)' : formatLapOption(v, settings.unitSystem, settings.imperialDisplay)}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">Pipe Standard</label>
            <div className="grid grid-cols-2 gap-1.5 bg-slate-800 p-1 rounded-2xl border border-white/10">
              {(['IPS', 'Copper'] as const).map(mat => (
                <button
                  key={mat}
                  type="button"
                  onClick={() => setWrapMaterial(mat)}
                  className={`py-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all ${wrapMaterial === mat ? 'bg-cyan-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
                >
                  {mat}
                </button>
              ))}
            </div>
          </div>
        </div>

        {wrapResult ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-800/70 px-4 py-3 rounded-2xl border border-white/5">
              <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest">
                Measured OD (C ÷ π)
              </span>
              <span className="text-base font-black text-cyan-300 tabular-nums">
                {formatLength(wrapResult.measuredOD, settings.unitSystem, 3, settings.imperialDisplay).value}{' '}
                {formatLength(wrapResult.measuredOD, settings.unitSystem, 3, settings.imperialDisplay).unit}
                <span className="text-[11px] text-slate-400 ml-2">({wrapResult.measuredOD.toFixed(3)}")</span>
              </span>
            </div>

            <div className="divide-y divide-white/5 bg-slate-950/60 rounded-2xl border border-white/5 overflow-hidden">
              {wrapResult.matches.map((m, idx) => {
                const isBest = idx === 0;
                const diffSign = m.deltaCircIn >= 0 ? '+' : '';
                return (
                  <div key={`${m.nominal}-${idx}`} className={`px-4 py-3 flex items-center justify-between gap-3 ${isBest ? 'bg-emerald-500/10' : ''}`}>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black text-white">{m.nominal}" {wrapMaterial}</span>
                        {isBest && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-black uppercase tracking-widest">
                            Best Match
                          </span>
                        )}
                        {m.isAstmStepped && (
                          <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-[11px] font-black uppercase tracking-widest">
                            C585
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-bold text-slate-400 mt-0.5 tabular-nums">
                        Bare OD {m.bareOD.toFixed(3)}" · Target OD {m.expectedOD.toFixed(3)}" · Circ {m.expectedCirc.toFixed(2)}" ({diffSign}{m.deltaCircIn.toFixed(2)}")
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="block text-[11px] font-black text-slate-500 uppercase tracking-widest">Jacket Size</span>
                      <span className="px-2.5 py-1 rounded-xl bg-indigo-600/30 border border-indigo-400/30 text-indigo-200 text-xs font-black tabular-nums inline-block mt-0.5">
                        {m.jacketSize}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-slate-800/50 border border-white/5 text-center text-[11px] font-bold text-slate-400 flex items-center justify-center gap-2">
            <Search className="w-4 h-4 text-slate-500" /> Enter a tape wrap circumference above (e.g., 27-1/8 or 33.5)
          </div>
        )}
      </div>

      {/* Fractional Tape-Measure Math */}
      <div className="bg-slate-900 rounded-[32px] border border-white/10 p-6 space-y-4 shadow-xl">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-orange-500/15 border border-orange-400/20 flex items-center justify-center text-orange-400">
            <Calculator className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-black text-white uppercase tracking-widest">Shop Tape-Measure Math</h3>
            <p className="text-[11px] font-bold text-slate-400">Add, subtract, multiply, or divide 1/16" &amp; 1/32" shop fractions</p>
          </div>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={expr}
            onChange={(e) => setExpr(e.target.value)}
            placeholder="e.g. 14-7/16 + 2-3/8 - 1-1/2"
            className="flex-1 bg-slate-800 border border-white/10 rounded-2xl px-4 py-3.5 text-sm font-black text-white outline-none focus:border-orange-500"
          />
          <button
            type="button"
            onClick={() => setExpr('')}
            className="px-4 py-3 rounded-2xl bg-slate-800 border border-white/10 text-[11px] font-black text-slate-400 uppercase tracking-widest hover:text-white active:scale-95 transition-all"
          >
            Clear
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {['+', '-', '*', '/'].map(op => (
            <button
              key={op}
              type="button"
              onClick={() => appendToExpr(op)}
              className="px-3 py-1.5 rounded-xl bg-orange-600/20 border border-orange-500/30 text-orange-300 text-xs font-black active:scale-95 transition-all"
            >
              {op === '*' ? '×' : op === '/' ? '÷' : op}
            </button>
          ))}
          {QUICK_FRAC_BUTTONS.map(f => (
            <button
              key={f}
              type="button"
              onClick={() => appendToExpr(f)}
              className="px-2.5 py-1.5 rounded-xl bg-slate-800 border border-white/10 text-slate-200 text-[11px] font-black tabular-nums active:scale-95 transition-all"
            >
              {f}"
            </button>
          ))}
        </div>

        {mathResult ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
            <div className="bg-orange-600/15 border border-orange-500/30 rounded-2xl p-3.5">
              <span className="block text-[11px] font-black text-orange-300 uppercase tracking-widest">Nearest 1/16"</span>
              <span className="text-lg font-black text-white tabular-nums">{mathResult.formatted16}</span>
            </div>
            <div className="bg-slate-800/80 border border-white/10 rounded-2xl p-3.5">
              <span className="block text-[11px] font-black text-slate-400 uppercase tracking-widest">Nearest 1/32"</span>
              <span className="text-lg font-black text-slate-100 tabular-nums">{mathResult.formatted32}</span>
            </div>
            <div className="bg-slate-800/80 border border-white/10 rounded-2xl p-3.5">
              <span className="block text-[11px] font-black text-slate-400 uppercase tracking-widest">Decimal (in)</span>
              <span className="text-lg font-black text-cyan-300 tabular-nums">{mathResult.value.toFixed(4)}"</span>
            </div>
            <div className="bg-slate-800/80 border border-white/10 rounded-2xl p-3.5">
              <span className="block text-[11px] font-black text-slate-400 uppercase tracking-widest">Metric (mm)</span>
              <span className="text-lg font-black text-emerald-300 tabular-nums">{mathResult.mm.toFixed(1)} mm</span>
            </div>
          </div>
        ) : (
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-widest text-center py-2">
            Enter a fractional expression like 14-7/16 + 2-3/8 or 36 / 4
          </p>
        )}
      </div>
    </div>
  );
};

export default FieldTapePanel;
