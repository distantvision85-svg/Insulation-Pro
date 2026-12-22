import React, { useState } from 'react';
import { formatInchesFraction } from '../../utils/units';
import { Delete, RotateCcw } from 'lucide-react';

type Op = '+' | '-' | '*' | '/';

export function formatFeetInchesFraction(totalInches: number, denom: 16 | 32 = 16): string {
  if (!Number.isFinite(totalInches)) return '0"';
  const sign = totalInches < 0 ? '-' : '';
  const abs = Math.abs(totalInches);
  const feet = Math.floor(abs / 12);
  const rem = abs - feet * 12;
  const fracStr = formatInchesFraction(rem, denom);
  return feet > 0 ? `${sign}${feet}' ${fracStr}"` : `${sign}${fracStr}"`;
}

export function evaluateTradeOp(a: number, b: number, op: Op): number {
  switch (op) {
    case '+':
      return a + b;
    case '-':
      return a - b;
    case '*':
      return a * b;
    case '/':
      return b === 0 ? 0 : a / b;
  }
}

const QUICK_FRACTIONS: { label: string; val: number }[] = [
  { label: '1/16', val: 1 / 16 },
  { label: '1/8', val: 1 / 8 },
  { label: '3/16', val: 3 / 16 },
  { label: '1/4', val: 1 / 4 },
  { label: '3/8', val: 3 / 8 },
  { label: '1/2', val: 1 / 2 },
  { label: '5/8', val: 5 / 8 },
  { label: '3/4', val: 3 / 4 },
  { label: '7/8', val: 7 / 8 },
];

const TradeFractionCalcPanel: React.FC = () => {
  const [feetStr, setFeetStr] = useState('');
  const [inchStr, setInchStr] = useState('0');
  const [fracVal, setFracVal] = useState(0);
  const [storedVal, setStoredVal] = useState<number | null>(null);
  const [pendingOp, setPendingOp] = useState<Op | null>(null);
  const [freshEntry, setFreshEntry] = useState(true);
  const [denom, setDenom] = useState<16 | 32>(16);
  const [history, setHistory] = useState<string[]>([]);

  const currentInches =
    (parseFloat(feetStr) || 0) * 12 + (parseFloat(inchStr) || 0) + fracVal;

  const setFromInches = (val: number) => {
    const rounded = Math.round(val * 10000) / 10000;
    setFeetStr('');
    setInchStr(String(rounded));
    setFracVal(0);
    setFreshEntry(true);
  };

  const pushDigit = (d: string) => {
    if (freshEntry) {
      setFeetStr('');
      setFracVal(0);
      setInchStr(d === '.' ? '0.' : d);
      setFreshEntry(false);
    } else {
      if (d === '.' && inchStr.includes('.')) return;
      setInchStr((prev) => (prev === '0' && d !== '.' ? d : prev + d));
    }
  };

  const convertEntryToFeet = () => {
    const val = parseFloat(inchStr) || 0;
    setFeetStr(String((parseFloat(feetStr) || 0) + val));
    setInchStr('0');
    setFracVal(0);
    setFreshEntry(false);
  };

  const addQuickFraction = (v: number) => {
    setFracVal((prev) => prev + v);
    setFreshEntry(false);
  };

  const applyOp = (op: Op) => {
    if (storedVal !== null && pendingOp && !freshEntry) {
      const res = evaluateTradeOp(storedVal, currentInches, pendingOp);
      setStoredVal(res);
      setFromInches(res);
    } else {
      setStoredVal(currentInches);
      setFreshEntry(true);
    }
    setPendingOp(op);
  };

  const computeEquals = () => {
    if (storedVal === null || !pendingOp) return;
    const res = evaluateTradeOp(storedVal, currentInches, pendingOp);
    const expr = `${formatFeetInchesFraction(storedVal, denom)} ${pendingOp} ${formatFeetInchesFraction(currentInches, denom)} = ${formatFeetInchesFraction(res, denom)}`;
    setHistory((h) => [expr, ...h].slice(0, 8));
    setStoredVal(null);
    setPendingOp(null);
    setFromInches(res);
  };

  const applyUnary = (label: string, fn: (v: number) => number) => {
    const res = fn(currentInches);
    setHistory((h) => [`${label}(${formatFeetInchesFraction(currentInches, denom)}) = ${formatFeetInchesFraction(res, denom)}`, ...h].slice(0, 8));
    setFromInches(res);
  };

  const clearAll = () => {
    setFeetStr('');
    setInchStr('0');
    setFracVal(0);
    setStoredVal(null);
    setPendingOp(null);
    setFreshEntry(true);
  };

  const backspace = () => {
    if (fracVal !== 0) {
      setFracVal(0);
      return;
    }
    if (inchStr.length > 1) {
      setInchStr((s) => s.slice(0, -1));
    } else {
      setInchStr('0');
      setFreshEntry(true);
    }
  };

  return (
    <div className="bg-slate-900 rounded-2xl p-5 text-white border border-white/5 shadow-2xl space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-black uppercase tracking-tight">Trade Fraction Calculator</h3>
          <p className="text-[11px] font-black text-orange-400 uppercase tracking-widest">
            Feet • Inches • 1/{denom}" • mm • π
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDenom((d) => (d === 16 ? 32 : 16))}
          className="px-3 py-1.5 rounded-xl bg-slate-800 border border-white/10 text-[11px] font-black uppercase text-slate-200 active:scale-95"
        >
          1/{denom}"
        </button>
      </div>

      {/* 4-Way Live Readout */}
      <div className="bg-slate-950 border border-white/10 rounded-2xl p-4 space-y-2">
        {storedVal !== null && pendingOp && (
          <div className="text-xs font-bold text-slate-400 text-right tabular-nums">
            {formatFeetInchesFraction(storedVal, denom)} {pendingOp}
          </div>
        )}
        <div className="text-3xl font-black text-right text-white tabular-nums tracking-tight">
          {formatFeetInchesFraction(currentInches, denom)}
        </div>
        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-center">
          <div>
            <span className="block text-[10px] font-black uppercase text-slate-500">Total In</span>
            <span className="text-xs font-black text-orange-300 tabular-nums">
              {formatInchesFraction(currentInches, denom)}
            </span>
          </div>
          <div>
            <span className="block text-[10px] font-black uppercase text-slate-500">Decimal</span>
            <span className="text-xs font-black text-slate-200 tabular-nums">
              {currentInches.toFixed(3)}"
            </span>
          </div>
          <div>
            <span className="block text-[10px] font-black uppercase text-slate-500">Metric</span>
            <span className="text-xs font-black text-cyan-300 tabular-nums">
              {(currentInches * 25.4).toFixed(1)} mm
            </span>
          </div>
        </div>
      </div>

      {/* Quick Fraction Strip */}
      <div className="grid grid-cols-5 sm:grid-cols-9 gap-1.5">
        {QUICK_FRACTIONS.map((f) => (
          <button
            key={f.label}
            type="button"
            onClick={() => addQuickFraction(f.val)}
            className="min-h-[38px] rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-[11px] font-black text-orange-300 active:scale-95"
          >
            +{f.label}
          </button>
        ))}
      </div>

      {/* Trade Function Row */}
      <div className="grid grid-cols-4 gap-2">
        <button
          type="button"
          onClick={convertEntryToFeet}
          className="min-h-[44px] rounded-xl bg-indigo-600/30 border border-indigo-400/40 text-indigo-200 text-xs font-black uppercase active:scale-95"
        >
          FT (')
        </button>
        <button
          type="button"
          onClick={() => applyUnary('×π', (v) => v * Math.PI)}
          className="min-h-[44px] rounded-xl bg-cyan-600/25 border border-cyan-400/40 text-cyan-200 text-xs font-black active:scale-95"
        >
          ×π (OD→C)
        </button>
        <button
          type="button"
          onClick={() => applyUnary('÷π', (v) => v / Math.PI)}
          className="min-h-[44px] rounded-xl bg-cyan-600/25 border border-cyan-400/40 text-cyan-200 text-xs font-black active:scale-95"
        >
          ÷π (C→OD)
        </button>
        <button
          type="button"
          onClick={() => applyUnary('÷2', (v) => v / 2)}
          className="min-h-[44px] rounded-xl bg-slate-800 border border-white/10 text-slate-200 text-xs font-black active:scale-95"
        >
          ½ (Half)
        </button>
      </div>

      {/* Main Keypad */}
      <div className="grid grid-cols-4 gap-2">
        {['7', '8', '9'].map((n) => (
          <button key={n} type="button" onClick={() => pushDigit(n)} className="min-h-[48px] rounded-xl bg-slate-800 border border-white/10 text-lg font-black active:scale-95">
            {n}
          </button>
        ))}
        <button type="button" onClick={() => applyOp('/')} className="min-h-[48px] rounded-xl bg-orange-600/25 border border-orange-500/40 text-orange-300 text-lg font-black active:scale-95">÷</button>

        {['4', '5', '6'].map((n) => (
          <button key={n} type="button" onClick={() => pushDigit(n)} className="min-h-[48px] rounded-xl bg-slate-800 border border-white/10 text-lg font-black active:scale-95">
            {n}
          </button>
        ))}
        <button type="button" onClick={() => applyOp('*')} className="min-h-[48px] rounded-xl bg-orange-600/25 border border-orange-500/40 text-orange-300 text-lg font-black active:scale-95">×</button>

        {['1', '2', '3'].map((n) => (
          <button key={n} type="button" onClick={() => pushDigit(n)} className="min-h-[48px] rounded-xl bg-slate-800 border border-white/10 text-lg font-black active:scale-95">
            {n}
          </button>
        ))}
        <button type="button" onClick={() => applyOp('-')} className="min-h-[48px] rounded-xl bg-orange-600/25 border border-orange-500/40 text-orange-300 text-lg font-black active:scale-95">−</button>

        <button type="button" onClick={clearAll} className="min-h-[48px] rounded-xl bg-rose-600/25 border border-rose-500/40 text-rose-300 text-xs font-black uppercase flex items-center justify-center gap-1 active:scale-95">
          <RotateCcw className="w-3.5 h-3.5" /> C
        </button>
        <button type="button" onClick={() => pushDigit('0')} className="min-h-[48px] rounded-xl bg-slate-800 border border-white/10 text-lg font-black active:scale-95">0</button>
        <button type="button" onClick={() => pushDigit('.')} className="min-h-[48px] rounded-xl bg-slate-800 border border-white/10 text-lg font-black active:scale-95">.</button>
        <button type="button" onClick={() => applyOp('+')} className="min-h-[48px] rounded-xl bg-orange-600/25 border border-orange-500/40 text-orange-300 text-lg font-black active:scale-95">+</button>

        <button type="button" onClick={backspace} aria-label="Backspace" className="min-h-[48px] rounded-xl bg-slate-800 border border-white/10 text-slate-300 flex items-center justify-center active:scale-95">
          <Delete className="w-5 h-5" />
        </button>
        <button type="button" onClick={computeEquals} className="col-span-3 min-h-[48px] rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-lg font-black active:scale-95 shadow-lg">
          =
        </button>
      </div>

      {/* History Tape */}
      {history.length > 0 && (
        <div className="bg-slate-950/70 border border-white/5 rounded-xl p-3 space-y-1 max-h-32 overflow-y-auto">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Tape History</p>
          {history.map((h, i) => (
            <div key={i} className="text-xs font-bold text-slate-300 tabular-nums">
              {h}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default TradeFractionCalcPanel;
