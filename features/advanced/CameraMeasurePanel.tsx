import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Check,
  Copy,
  Crosshair,
  Lock,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import { PIPE_SIZES } from '../../constants';
import { AppSettings, GlobalPipeSpecs } from '../../types';
import {
  computeImpliedInsulationThickness,
  computeScaleFromCaliper,
  matchNearestPipeByOD,
  measurePixelDistance,
  Point2D,
  resolveReferencePipeOD,
} from '../../utils/cameraMeasureCalc';
import { formatNominalDisplay, formatThicknessDisplay } from '../../utils/units';

interface CameraMeasurePanelProps {
  pipeSpecs: GlobalPipeSpecs;
  settings: AppSettings;
}

interface PinnedMeasurement {
  id: string;
  label: string;
  p1: Point2D;
  p2: Point2D;
  inches: number;
  mm: number;
  formatted16: string;
}

type HandleId = 'r1' | 'r2' | 'm1' | 'm2';

const INSUL_OPTIONS = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6];

const CameraMeasurePanel: React.FC<CameraMeasurePanelProps> = ({ pipeSpecs, settings }) => {
  const isMetric = settings.unitSystem === 'metric';

  // Reference pipe configuration
  const [refNominal, setRefNominal] = useState<string>(pipeSpecs.nominal || '4');
  const [refInsul, setRefInsul] = useState<number>(0);
  const [refMaterial, setRefMaterial] = useState<'IPS' | 'Copper'>('IPS');

  // Camera / frozen photo state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [frozenDataUrl, setFrozenDataUrl] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [canvasSize, setCanvasSize] = useState<{ w: number; h: number }>({ w: 640, h: 480 });

  // Interactive caliper handles (in canvas pixel coordinates)
  const [r1, setR1] = useState<Point2D>({ x: 180, y: 240 });
  const [r2, setR2] = useState<Point2D>({ x: 320, y: 240 });
  const [m1, setM1] = useState<Point2D>({ x: 360, y: 160 });
  const [m2, setM2] = useState<Point2D>({ x: 520, y: 160 });
  const [scaleLocked, setScaleLocked] = useState(false);
  const [activeHandle, setActiveHandle] = useState<HandleId | null>(null);

  const [pinned, setPinned] = useState<PinnedMeasurement[]>([]);
  const [copied, setCopied] = useState(false);

  const refPipe = useMemo(
    () => resolveReferencePipeOD(refNominal, refInsul, refMaterial),
    [refNominal, refInsul, refMaterial]
  );

  const scaleInfo = useMemo(
    () => computeScaleFromCaliper(refPipe.outerOD, r1, r2),
    [refPipe.outerOD, r1, r2]
  );

  const activeMeasure = useMemo(
    () => (scaleInfo ? measurePixelDistance(m1, m2, scaleInfo.inchesPerPx) : null),
    [m1, m2, scaleInfo]
  );

  const bareMatches = useMemo(
    () => (activeMeasure ? matchNearestPipeByOD(activeMeasure.inches, 0, refMaterial) : []),
    [activeMeasure, refMaterial]
  );

  const impliedInsul = useMemo(
    () => (activeMeasure ? computeImpliedInsulationThickness(activeMeasure.inches, refPipe.bareOD) : null),
    [activeMeasure, refPipe.bareOD]
  );

  // Clean up camera stream on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  // Load frozen image into Image ref for fast canvas redraws
  useEffect(() => {
    if (!frozenDataUrl) {
      loadedImageRef.current = null;
      return;
    }
    const img = new Image();
    img.onload = () => {
      loadedImageRef.current = img;
      const maxW = 720;
      const ratio = img.width > 0 ? Math.min(1, maxW / img.width) : 1;
      const w = Math.max(320, Math.round(img.width * ratio));
      const h = Math.max(240, Math.round(img.height * ratio));
      setCanvasSize({ w, h });
      setR1({ x: Math.round(w * 0.28), y: Math.round(h * 0.5) });
      setR2({ x: Math.round(w * 0.48), y: Math.round(h * 0.5) });
      setM1({ x: Math.round(w * 0.56), y: Math.round(h * 0.35) });
      setM2({ x: Math.round(w * 0.8), y: Math.round(h * 0.35) });
    };
    img.src = frozenDataUrl;
  }, [frozenDataUrl]);

  // Continuous render loop for live camera or frozen frame + HUD overlay
  useEffect(() => {
    let rafId = 0;

    const drawHandle = (ctx: CanvasRenderingContext2D, pt: Point2D, label: string, color: string) => {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 12, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = color;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, pt.x, pt.y);
    };

    const drawLineWithTag = (
      ctx: CanvasRenderingContext2D,
      p1: Point2D,
      p2: Point2D,
      color: string,
      tag: string,
      dashed = false
    ) => {
      ctx.save();
      ctx.beginPath();
      if (dashed) ctx.setLineDash([6, 4]);
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Perpendicular end ticks (caliper jaws)
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = (-dy / len) * 14;
      const ny = (dx / len) * 14;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(p1.x - nx, p1.y - ny);
      ctx.lineTo(p1.x + nx, p1.y + ny);
      ctx.moveTo(p2.x - nx, p2.y - ny);
      ctx.lineTo(p2.x + nx, p2.y + ny);
      ctx.stroke();

      // Midpoint pill label
      const mx = (p1.x + p2.x) / 2;
      const my = (p1.y + p2.y) / 2 - 16;
      ctx.font = 'bold 12px monospace';
      const tw = ctx.measureText(tag).width + 12;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(mx - tw / 2, my - 10, tw, 20);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(mx - tw / 2, my - 10, tw, 20);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, mx, my);
      ctx.restore();
    };

    const render = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          if (loadedImageRef.current && frozenDataUrl) {
            ctx.drawImage(loadedImageRef.current, 0, 0, canvas.width, canvas.height);
          } else if (cameraActive && videoRef.current && videoRef.current.readyState >= 2) {
            ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
          } else {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#64748b';
            ctx.font = 'bold 13px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(
              'Start Live Camera or Upload a Pipe Photo to Calibrate',
              canvas.width / 2,
              canvas.height / 2
            );
          }

          // Draw pinned measurements
          pinned.forEach((pm) => {
            const tag = isMetric ? `${pm.label}: ${pm.mm.toFixed(1)} mm` : `${pm.label}: ${pm.formatted16}`;
            drawLineWithTag(ctx, pm.p1, pm.p2, '#10b981', tag, true);
          });

          // Draw reference caliper (amber)
          const refTag = isMetric
            ? `REF ${refPipe.outerODMm.toFixed(1)} mm`
            : `REF ${refPipe.outerOD.toFixed(3)}"`;
          drawLineWithTag(ctx, r1, r2, '#f59e0b', refTag);
          if (!scaleLocked) {
            drawHandle(ctx, r1, 'R1', '#f59e0b');
            drawHandle(ctx, r2, 'R2', '#f59e0b');
          }

          // Draw active measurement caliper (cyan)
          if (activeMeasure) {
            const mTag = isMetric
              ? `${activeMeasure.mm.toFixed(1)} mm`
              : `${activeMeasure.formatted16} (${activeMeasure.inches.toFixed(2)}")`;
            drawLineWithTag(ctx, m1, m2, '#38bdf8', mTag);
            drawHandle(ctx, m1, 'M1', '#38bdf8');
            drawHandle(ctx, m2, 'M2', '#38bdf8');
          }
        }
      }
      if (cameraActive && !frozenDataUrl) {
        rafId = requestAnimationFrame(render);
      }
    };

    render();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [cameraActive, frozenDataUrl, canvasSize, r1, r2, m1, m2, scaleLocked, pinned, refPipe, activeMeasure, isMetric]);

  const startCamera = async () => {
    setCameraError(null);
    setFrozenDataUrl(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Live camera API unavailable in this browser. Use Upload Photo instead.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        const vw = videoRef.current.videoWidth || 640;
        const vh = videoRef.current.videoHeight || 480;
        const scale = Math.min(1, 720 / vw);
        setCanvasSize({ w: Math.round(vw * scale), h: Math.round(vh * scale) });
      }
      setCameraActive(true);
    } catch (err: any) {
      setCameraError(err?.message || 'Unable to access rear camera.');
      setCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const freezeFrame = () => {
    if (!videoRef.current || videoRef.current.readyState < 2) return;
    const tmp = document.createElement('canvas');
    tmp.width = canvasSize.w;
    tmp.height = canvasSize.h;
    const ctx = tmp.getContext('2d');
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0, tmp.width, tmp.height);
      setFrozenDataUrl(tmp.toDataURL('image/jpeg', 0.92));
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFrozenDataUrl(reader.result);
        setCameraError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const getCanvasPoint = (clientX: number, clientY: number): Point2D | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e.clientX, e.clientY);
    if (!pt) return;
    const candidates: Array<{ id: HandleId; pos: Point2D }> = [
      { id: 'm1', pos: m1 },
      { id: 'm2', pos: m2 },
      ...(!scaleLocked ? [{ id: 'r1' as HandleId, pos: r1 }, { id: 'r2' as HandleId, pos: r2 }] : []),
    ];
    let nearest: HandleId | null = null;
    let bestDist = 34;
    for (const c of candidates) {
      const d = Math.hypot(c.pos.x - pt.x, c.pos.y - pt.y);
      if (d < bestDist) {
        bestDist = d;
        nearest = c.id;
      }
    }
    if (nearest) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setActiveHandle(nearest);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeHandle) return;
    const pt = getCanvasPoint(e.clientX, e.clientY);
    if (!pt) return;
    const clamped: Point2D = {
      x: Math.max(8, Math.min(canvasSize.w - 8, pt.x)),
      y: Math.max(8, Math.min(canvasSize.h - 8, pt.y)),
    };
    if (activeHandle === 'r1') setR1(clamped);
    else if (activeHandle === 'r2') setR2(clamped);
    else if (activeHandle === 'm1') setM1(clamped);
    else if (activeHandle === 'm2') setM2(clamped);
  };

  const handlePointerUp = () => setActiveHandle(null);

  const pinCurrentMeasurement = () => {
    if (!activeMeasure) return;
    const nextIdx = pinned.length + 1;
    setPinned((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${nextIdx}`,
        label: `#${nextIdx}`,
        p1: { ...m1 },
        p2: { ...m2 },
        inches: activeMeasure.inches,
        mm: activeMeasure.mm,
        formatted16: activeMeasure.formatted16,
      },
    ]);
  };

  const copySummary = async () => {
    const lines = [
      `Pipe-Reference Camera Measure (Ref: ${formatNominalDisplay(refPipe.nominal, settings.unitSystem)} ${refPipe.material}${refPipe.insulationThickness > 0 ? ` + ${formatThicknessDisplay(refPipe.insulationThickness, settings.unitSystem)} Insul` : ' Bare'} = ${isMetric ? `${refPipe.outerODMm.toFixed(1)} mm` : `${refPipe.outerOD.toFixed(3)}"`} OD)`,
    ];
    if (activeMeasure) {
      lines.push(
        `Active: ${activeMeasure.formatted16} (${activeMeasure.inches.toFixed(2)}" / ${activeMeasure.mm.toFixed(1)} mm)` +
        (bareMatches[0] ? ` | Nearest Bare Pipe: ${bareMatches[0].nominal}" NPS` : '')
      );
    }
    pinned.forEach((pm) => {
      lines.push(`${pm.label}: ${pm.formatted16} (${pm.inches.toFixed(2)}" / ${pm.mm.toFixed(1)} mm)`);
    });
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  };

  return (
    <div className="space-y-4">
      {/* Hidden live video element + photo upload input */}
      <video ref={videoRef} playsInline muted className="hidden" />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handlePhotoUpload}
        className="hidden"
      />

      {/* Step 1: Known Reference Pipe Bar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
              <Crosshair className="w-4 h-4" />
              Known Pipe Scale Reference
            </h3>
            <p className="text-xs text-slate-400">
              Align amber <span className="text-amber-300 font-bold">R1–R2</span> across a known pipe, lock scale, then drag cyan <span className="text-sky-300 font-bold">M1–M2</span> to measure anything in the same plane.
            </p>
          </div>
          <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-lg p-1">
            {(['IPS', 'Copper'] as const).map((mat) => (
              <button
                key={mat}
                type="button"
                onClick={() => setRefMaterial(mat)}
                className={`px-2.5 py-1 rounded text-[11px] font-bold transition ${
                  refMaterial === mat ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {mat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Reference Pipe Size
            </label>
            <select
              value={refNominal}
              onChange={(e) => setRefNominal(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs font-bold text-white"
            >
              {PIPE_SIZES.map((p) => (
                <option key={p.nominal} value={p.nominal}>
                  {formatNominalDisplay(p.nominal, settings.unitSystem)} ({p.ips.toFixed(3)}" OD)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Ref Insulation
            </label>
            <select
              value={refInsul}
              onChange={(e) => setRefInsul(parseFloat(e.target.value))}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs font-bold text-white"
            >
              {INSUL_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t === 0 ? 'Bare Pipe (0")' : formatThicknessDisplay(t, settings.unitSystem)}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-2 sm:col-span-1 bg-slate-950 border border-amber-500/30 rounded-lg px-3 py-2 flex flex-col justify-center">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
              Locked Reference OD
            </span>
            <span className="text-sm font-black text-white font-mono">
              {isMetric
                ? `${refPipe.outerODMm.toFixed(1)} mm (${refPipe.outerOD.toFixed(3)}")`
                : `${refPipe.outerOD.toFixed(3)}" (${refPipe.outerODMm.toFixed(1)} mm)`}
            </span>
          </div>
        </div>

        {/* Camera Controls */}
        <div className="flex flex-wrap gap-2 pt-1">
          {!cameraActive ? (
            <button
              type="button"
              onClick={startCamera}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition"
            >
              <Camera className="w-3.5 h-3.5" />
              Start Live Camera
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={frozenDataUrl ? () => setFrozenDataUrl(null) : freezeFrame}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-black transition"
              >
                {frozenDataUrl ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                {frozenDataUrl ? 'Resume Live' : 'Freeze Frame'}
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition"
              >
                <CameraOff className="w-3.5 h-3.5" />
                Stop
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload / Snap Photo
          </button>

          <button
            type="button"
            onClick={() => setScaleLocked((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-black transition ${
              scaleLocked
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40'
            }`}
          >
            {scaleLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            {scaleLocked ? 'Ref Locked' : 'Lock Ref Scale'}
          </button>

          <button
            type="button"
            onClick={pinCurrentMeasurement}
            disabled={!activeMeasure}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-emerald-300 text-xs font-bold transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Pin Measure
          </button>

          {pinned.length > 0 && (
            <button
              type="button"
              onClick={() => setPinned([])}
              className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 text-xs font-bold transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Clear Pins
            </button>
          )}
        </div>

        {cameraError && (
          <div className="text-xs text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-lg px-3 py-2">
            {cameraError}
          </div>
        )}
      </div>

      {/* Interactive Caliper Canvas */}
      <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden">
        <canvas
          ref={canvasRef}
          width={canvasSize.w}
          height={canvasSize.h}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-auto block touch-none cursor-crosshair"
        />
        <div className="px-3 py-2 bg-slate-900/90 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <span>
            Scale:{' '}
            <strong className="text-slate-200 font-mono">
              {scaleInfo
                ? isMetric
                  ? `${scaleInfo.mmPerPx.toFixed(3)} mm/px`
                  : `${scaleInfo.inchesPerPx.toFixed(4)} in/px`
                : '—'}
            </strong>
          </span>
          <span className="text-amber-300/90">
            Hold phone square &amp; measure in the same depth plane (±1–3%)
          </span>
        </div>
      </div>

      {/* Live Readout & Auto-NPS Match */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-sky-400">
              Active Measurement (M1–M2)
            </span>
            <button
              type="button"
              onClick={copySummary}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          {activeMeasure ? (
            <div className="space-y-1">
              <div className="text-2xl font-black font-mono text-white">
                {isMetric
                  ? `${activeMeasure.mm.toFixed(1)} mm`
                  : activeMeasure.formatted16}
                <span className="text-xs font-bold text-slate-400 ml-2">
                  {isMetric
                    ? `(${activeMeasure.formatted16})`
                    : `(${activeMeasure.inches.toFixed(2)}" · ${activeMeasure.mm.toFixed(1)} mm)`}
                </span>
              </div>
              <div className="text-xs text-slate-400 font-mono">
                ΔX: {isMetric ? `${(activeMeasure.dxInches * 25.4).toFixed(1)} mm` : `${activeMeasure.dxInches.toFixed(2)}"`} ·
                ΔY: {isMetric ? `${(activeMeasure.dyInches * 25.4).toFixed(1)} mm` : `${activeMeasure.dyInches.toFixed(2)}"`} ·
                Angle: {activeMeasure.angleDeg.toFixed(1)}°
              </div>
              {impliedInsul && (
                <div className="mt-2 px-2.5 py-1.5 rounded-lg bg-emerald-950/50 border border-emerald-500/30 text-xs text-emerald-300">
                  Implied Insulation over {refPipe.nominal}" Bare:{' '}
                  <strong className="font-mono">
                    {isMetric ? `${impliedInsul.mm.toFixed(1)} mm` : impliedInsul.formatted16}
                  </strong>
                </div>
              )}
            </div>
          ) : (
            <div className="text-xs text-slate-500">Adjust R1–R2 caliper to compute scale.</div>
          )}
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-2">
          <span className="text-[11px] font-black uppercase tracking-wider text-amber-400 block">
            Nearest Bare {refMaterial} Pipe Match
          </span>
          {bareMatches.length > 0 ? (
            <div className="space-y-1.5">
              {bareMatches.map((m, idx) => (
                <div
                  key={m.nominal}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-mono ${
                    idx === 0
                      ? 'bg-amber-500/15 border border-amber-500/40 text-white font-bold'
                      : 'bg-slate-950/70 text-slate-300'
                  }`}
                >
                  <span>
                    {formatNominalDisplay(m.nominal, settings.unitSystem)} ({m.expectedOD.toFixed(3)}" OD)
                  </span>
                  <span className={Math.abs(m.deltaIn) <= 0.15 ? 'text-emerald-400' : 'text-slate-400'}>
                    {m.deltaIn >= 0 ? '+' : ''}
                    {isMetric ? `${(m.deltaIn * 25.4).toFixed(1)} mm` : `${m.deltaIn.toFixed(2)}"`}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-xs text-slate-500">No pipe match in range.</div>
          )}
        </div>
      </div>

      {/* Pinned Measurements List */}
      {pinned.length > 0 && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-2">
          <span className="text-[11px] font-black uppercase tracking-wider text-emerald-400 block">
            Pinned Measurements ({pinned.length})
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {pinned.map((pm) => (
              <div
                key={pm.id}
                className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs font-mono"
              >
                <span className="text-white font-bold">
                  {pm.label}: {isMetric ? `${pm.mm.toFixed(1)} mm` : pm.formatted16}{' '}
                  <span className="text-slate-400 font-normal">
                    ({isMetric ? pm.formatted16 : `${pm.mm.toFixed(1)} mm`})
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setPinned((prev) => prev.filter((item) => item.id !== pm.id))}
                  className="text-slate-500 hover:text-rose-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default CameraMeasurePanel;
