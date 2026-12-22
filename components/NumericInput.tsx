import React, { useEffect, useState } from 'react';

interface NumericInputProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number | string;
  integer?: boolean;
  stepper?: boolean;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
}

const NumericInput: React.FC<NumericInputProps> = ({
  value,
  onChange,
  min,
  max,
  step = 1,
  integer = false,
  stepper = false,
  placeholder = '0',
  className = '',
  ariaLabel,
}) => {
  const [text, setText] = useState<string>(Number.isFinite(value) ? String(value) : '');
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setText(Number.isFinite(value) ? String(value) : '');
    }
  }, [value, focused]);

  const clamp = (n: number) => {
    let v = integer ? Math.round(n) : Number(n.toFixed(4));
    if (typeof min === 'number') v = Math.max(min, v);
    if (typeof max === 'number') v = Math.min(max, v);
    return v;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const pattern = integer ? /^-?\d*$/ : /^-?\d*\.?\d*$/;
    if (!pattern.test(raw)) return;
    setText(raw);

    if (raw === '' || raw === '-' || raw === '.' || raw === '-.') {
      return;
    }
    const parsed = integer ? parseInt(raw, 10) : parseFloat(raw);
    if (Number.isFinite(parsed)) {
      onChange(clamp(parsed));
    }
  };

  const handleBlur = () => {
    setFocused(false);
    const parsed = integer ? parseInt(text, 10) : parseFloat(text);
    if (!Number.isFinite(parsed)) {
      const fallback = typeof min === 'number' ? min : 0;
      onChange(fallback);
      setText(String(fallback));
    } else {
      const next = clamp(parsed);
      onChange(next);
      setText(String(next));
    }
  };

  const delta = typeof step === 'number' ? step : (parseFloat(String(step)) || 1);
  const bump = (dir: -1 | 1) => {
    const base = Number.isFinite(value) ? value : (typeof min === 'number' ? min : 0);
    const next = clamp(base + dir * delta);
    onChange(next);
    setText(String(next));
  };

  const inputEl = (
    <input
      type="text"
      inputMode={integer ? 'numeric' : 'decimal'}
      value={text}
      placeholder={placeholder}
      aria-label={ariaLabel}
      onFocus={(e) => {
        setFocused(true);
        e.target.select();
      }}
      onChange={handleChange}
      onBlur={handleBlur}
      className={stepper ? `${className} text-center min-w-0 flex-1` : className}
    />
  );

  if (!stepper) return inputEl;

  return (
    <div className="flex items-stretch gap-1 w-full">
      <button
        type="button"
        aria-label={ariaLabel ? `Decrease ${ariaLabel}` : 'Decrease value'}
        onClick={() => bump(-1)}
        className="w-10 min-h-[44px] shrink-0 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-white/15 text-white font-black text-base flex items-center justify-center active:scale-90 transition-all select-none"
      >
        −
      </button>
      {inputEl}
      <button
        type="button"
        aria-label={ariaLabel ? `Increase ${ariaLabel}` : 'Increase value'}
        onClick={() => bump(1)}
        className="w-10 min-h-[44px] shrink-0 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-white/15 text-white font-black text-base flex items-center justify-center active:scale-90 transition-all select-none"
      >
        +
      </button>
    </div>
  );
};

export default NumericInput;
