import React, { useEffect, useState, useCallback } from 'react';
import { AppSettings, Ordinate } from '../../types';
import { formatLength } from '../../utils/units';
import { useWakeLock } from '../../hooks/useWakeLock';
import { Check, ChevronLeft, ChevronRight, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';

interface MarkAndNextModalProps {
  title: string;
  ordinates: Ordinate[];
  markedOrdinates: Set<number>;
  onToggleMark: (index: number) => void;
  onMarkIndex: (index: number) => void;
  onResetMarks: () => void;
  onClose: () => void;
  settings: AppSettings;
}

const MarkAndNextModal: React.FC<MarkAndNextModalProps> = ({
  title,
  ordinates,
  markedOrdinates,
  onToggleMark,
  onMarkIndex,
  onResetMarks,
  onClose,
  settings,
}) => {
  useWakeLock(true);

  // Start at first unmarked ordinate, or 0 if all marked
  const [cursor, setCursor] = useState<number>(() => {
    const firstUnmarked = ordinates.findIndex((o) => !markedOrdinates.has(o.index));
    return firstUnmarked >= 0 ? firstUnmarked : 0;
  });
  const [voiceOn, setVoiceOn] = useState(false);

  const current = ordinates[cursor];
  const total = ordinates.length;
  const completedCount = ordinates.filter((o) => markedOrdinates.has(o.index)).length;
  const pct = total > 0 ? Math.round((completedCount / total) * 100) : 0;

  const fmtObj = current
    ? formatLength(current.value, settings.unitSystem, settings.precision, settings.imperialDisplay || 'fraction16')
    : null;
  const formattedVal = fmtObj ? `${fmtObj.value} ${fmtObj.unit}`.trim() : '—';

  const speakCurrent = useCallback(
    (ord: Ordinate | undefined) => {
      if (!voiceOn || !ord || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const f = formatLength(
          ord.value,
          settings.unitSystem,
          settings.precision,
          settings.imperialDisplay || 'fraction16'
        );
        const valText = `${f.value} ${f.unit}`
          .replace(/"/g, ' inches')
          .replace(/-/g, ' and ');
        const utt = new SpeechSynthesisUtterance(`${ord.label}. ${valText}`);
        utt.rate = 0.95;
        window.speechSynthesis.speak(utt);
      } catch {
        // Ignore TTS errors on unsupported devices
      }
    },
    [voiceOn, settings.unitSystem, settings.imperialDisplay, settings.precision]
  );

  useEffect(() => {
    if (voiceOn && current) speakCurrent(current);
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [cursor, voiceOn, current, speakCurrent]);

  const handleMarkAndAdvance = () => {
    if (!current) return;
    onMarkIndex(current.index);
    if (settings.hapticFeedback && typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(15);
    }
    if (cursor < total - 1) {
      setCursor((c) => Math.min(total - 1, c + 1));
    }
  };

  if (!current) return null;
  const isMarked = markedOrdinates.has(current.index);

  return (
    <div
      className="fixed inset-0 z-[240] bg-slate-950 text-white flex flex-col justify-between p-4 sm:p-6 select-none animate-in fade-in duration-150"
      role="dialog"
      aria-label="Mark and Next Bench Mode"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-black uppercase tracking-widest text-orange-400">
            Bench Mode • Screen Awake
          </p>
          <h2 className="text-base font-black truncate">{title}</h2>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setVoiceOn((v) => !v)}
            aria-label={voiceOn ? 'Mute voice readout' : 'Enable voice readout'}
            className={`w-11 h-11 rounded-xl border flex items-center justify-center active:scale-95 transition-all ${
              voiceOn
                ? 'bg-orange-600 border-orange-400 text-white'
                : 'bg-slate-900 border-white/15 text-slate-300'
            }`}
          >
            {voiceOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              onResetMarks();
              setCursor(0);
            }}
            aria-label="Reset all marks"
            className="w-11 h-11 rounded-xl bg-slate-900 border border-white/15 text-slate-300 flex items-center justify-center active:scale-95"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bench mode"
            className="w-11 h-11 rounded-xl bg-slate-800 border border-white/15 text-white flex items-center justify-center active:scale-95"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Progress Strip */}
      <div className="my-3 space-y-1.5">
        <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider text-slate-400">
          <span>
            Station {cursor + 1} of {total}
          </span>
          <span className="text-emerald-400 tabular-nums">
            {completedCount}/{total} Marked ({pct}%)
          </span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-orange-500 to-emerald-400 transition-all duration-200"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Giant Tap-to-Advance Card */}
      <button
        type="button"
        onClick={handleMarkAndAdvance}
        className={`flex-1 w-full rounded-3xl border-2 p-6 flex flex-col items-center justify-center text-center gap-4 active:scale-[0.98] transition-all ${
          isMarked
            ? 'bg-emerald-950/50 border-emerald-500/60'
            : 'bg-slate-900 border-orange-500/50'
        }`}
      >
        <span className="px-4 py-1.5 rounded-full bg-white/10 text-sm font-black uppercase tracking-widest text-orange-300">
          {current.label}
        </span>

        <div className="text-6xl sm:text-7xl font-black tracking-tight tabular-nums text-white leading-none">
          {formattedVal}
        </div>

        {typeof current.chordValue === 'number' && Number.isFinite(current.chordValue) && (
          <p className="text-sm font-bold text-slate-300 tabular-nums">
            Step / Chord:{' '}
            {(() => {
              const cf = formatLength(
                current.chordValue,
                settings.unitSystem,
                settings.precision,
                settings.imperialDisplay || 'fraction16'
              );
              return `${cf.value} ${cf.unit}`.trim();
            })()}
          </p>
        )}

        <div className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-orange-600 text-white text-sm font-black uppercase tracking-wider shadow-lg">
          <Check className="w-4 h-4" />
          {cursor < total - 1 ? 'Tap Card to Mark & Next' : 'Tap to Mark Final Station'}
        </div>
      </button>

      {/* Bottom Glove-Friendly Nav Controls */}
      <div className="grid grid-cols-3 gap-2.5 mt-4">
        <button
          type="button"
          onClick={() => setCursor((c) => Math.max(0, c - 1))}
          disabled={cursor === 0}
          className="min-h-[56px] rounded-2xl bg-slate-900 border border-white/15 text-white font-black uppercase text-xs flex items-center justify-center gap-1.5 disabled:opacity-35 active:scale-95"
        >
          <ChevronLeft className="w-5 h-5" /> Prev
        </button>
        <button
          type="button"
          onClick={() => onToggleMark(current.index)}
          className={`min-h-[56px] rounded-2xl border font-black uppercase text-xs flex items-center justify-center gap-1.5 active:scale-95 ${
            isMarked
              ? 'bg-emerald-600 border-emerald-400 text-white'
              : 'bg-slate-800 border-white/15 text-slate-200'
          }`}
        >
          <Check className="w-4 h-4" /> {isMarked ? 'Marked' : 'Toggle'}
        </button>
        <button
          type="button"
          onClick={() => setCursor((c) => Math.min(total - 1, c + 1))}
          disabled={cursor >= total - 1}
          className="min-h-[56px] rounded-2xl bg-slate-900 border border-white/15 text-white font-black uppercase text-xs flex items-center justify-center gap-1.5 disabled:opacity-35 active:scale-95"
        >
          Next <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};

export default MarkAndNextModal;
