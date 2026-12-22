import React, { useRef, useState } from 'react';
import { Minus, Plus, RefreshCw } from 'lucide-react';

interface ZoomableSvgBoxProps {
  children: React.ReactNode;
  className?: string;
  theme?: 'dark' | 'light';
  minZoom?: number;
  maxZoom?: number;
}

export const ZoomableSvgBox: React.FC<ZoomableSvgBoxProps> = ({
  children,
  className = '',
  theme = 'dark',
  minZoom = 1,
  maxZoom = 5,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    panX: number;
    panY: number;
    pinchDist: number | null;
    pinchZoom: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    panX: 0,
    panY: 0,
    pinchDist: null,
    pinchZoom: 1,
  });

  const clampZoom = (z: number) => Math.max(minZoom, Math.min(maxZoom, Number(z.toFixed(2))));

  const clampPan = (next: { x: number; y: number }, targetZoom: number) => {
    if (targetZoom <= 1) return { x: 0, y: 0 };
    const rect = containerRef.current?.getBoundingClientRect();
    const maxX = rect ? (rect.width * (targetZoom - 1)) / 2 : 240 * (targetZoom - 1);
    const maxY = rect ? (rect.height * (targetZoom - 1)) / 2 : 180 * (targetZoom - 1);
    return {
      x: Math.max(-maxX, Math.min(maxX, next.x)),
      y: Math.max(-maxY, Math.min(maxY, next.y)),
    };
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || zoom > 1) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.15 : 0.87;
      setZoom((z) => {
        const next = clampZoom(z * factor);
        setPan((prev) => clampPan(prev, next));
        return next;
      });
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      dragRef.current.pinchDist = Math.hypot(dx, dy);
      dragRef.current.pinchZoom = zoom;
      dragRef.current.active = false;
    } else if (e.touches.length === 1 && zoom > 1) {
      dragRef.current.active = true;
      dragRef.current.startX = e.touches[0].clientX;
      dragRef.current.startY = e.touches[0].clientY;
      dragRef.current.panX = pan.x;
      dragRef.current.panY = pan.y;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && dragRef.current.pinchDist) {
      e.preventDefault();
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const next = clampZoom(dragRef.current.pinchZoom * (dist / dragRef.current.pinchDist));
      setZoom(next);
      setPan((prev) => clampPan(prev, next));
    } else if (e.touches.length === 1 && dragRef.current.active && zoom > 1) {
      e.preventDefault();
      const dx = e.touches[0].clientX - dragRef.current.startX;
      const dy = e.touches[0].clientY - dragRef.current.startY;
      setPan(clampPan({ x: dragRef.current.panX + dx, y: dragRef.current.panY + dy }, zoom));
    }
  };

  const handleTouchEnd = () => {
    dragRef.current.active = false;
    dragRef.current.pinchDist = null;
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoom <= 1) return;
    dragRef.current.active = true;
    dragRef.current.startX = e.clientX;
    dragRef.current.startY = e.clientY;
    dragRef.current.panX = pan.x;
    dragRef.current.panY = pan.y;
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragRef.current.active || zoom <= 1) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setPan(clampPan({ x: dragRef.current.panX + dx, y: dragRef.current.panY + dy }, zoom));
  };

  const handleMouseUp = () => {
    dragRef.current.active = false;
  };

  const reset = (e: React.MouseEvent) => {
    e.stopPropagation();
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const btnCls =
    theme === 'dark'
      ? 'bg-slate-900/90 text-slate-200 border-white/15 hover:bg-slate-800'
      : 'bg-[#ffffff]/95 text-[#0f172a] border-[#94a3b8] hover:bg-[#f1f5f9] shadow-sm';

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      className={`relative overflow-hidden select-none ${zoom > 1 ? 'cursor-grab active:cursor-grabbing touch-none' : 'touch-pan-y'} ${className}`}
    >
      <div
        className="w-full h-full origin-center transition-transform duration-75"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
        }}
      >
        {children}
      </div>

      <div
        className="absolute bottom-2 right-2 z-10 flex items-center gap-1"
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            const next = clampZoom(zoom - 0.5);
            setZoom(next);
            setPan((prev) => clampPan(prev, next));
          }}
          disabled={zoom <= minZoom}
          className={`w-9 h-9 rounded-lg border flex items-center justify-center active:scale-90 disabled:opacity-40 transition-all ${btnCls}`}
          aria-label="Zoom out"
        >
          <Minus className="w-4 h-4" />
        </button>
        <span
          className={`px-2.5 h-9 rounded-lg border text-[11px] font-black tabular-nums flex items-center justify-center ${btnCls}`}
        >
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            const next = clampZoom(zoom + 0.5);
            setZoom(next);
            setPan((prev) => clampPan(prev, next));
          }}
          disabled={zoom >= maxZoom}
          className={`w-9 h-9 rounded-lg border flex items-center justify-center active:scale-90 disabled:opacity-40 transition-all ${btnCls}`}
          aria-label="Zoom in"
        >
          <Plus className="w-4 h-4" />
        </button>
        {zoom > 1 && (
          <button
            type="button"
            onClick={reset}
            className={`w-9 h-9 rounded-lg border flex items-center justify-center active:scale-90 transition-all ${btnCls}`}
            aria-label="Reset zoom"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};

export default ZoomableSvgBox;
