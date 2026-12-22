import React, { useRef, useState } from 'react';
import { DrawingPin, ItemWorkStatus, LayoutParams, Project, ProjectDrawing, SavedItem } from '../../types';
import {
  buildSampleIsometricDataUrl,
  clampPct,
  cyclePinStatus,
  nextPinNumber,
  summarizePinStatuses,
} from '../../utils/isometricPins';
import {
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  ExternalLink,
  ImagePlus,
  MapPin,
  Plus,
  Ruler,
  Sparkles,
  Trash2,
  Wrench,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface IsometricPinBoardProps {
  project: Project;
  onUpdateDrawings: (projectId: string, drawings: ProjectDrawing[]) => void;
  onOpenTakeOff?: (projectId: string, item: SavedItem) => void;
  onOpenInDrafting?: (params: LayoutParams) => void;
}

function statusPillClasses(status: ItemWorkStatus): string {
  if (status === 'installed') return 'bg-emerald-600 text-white border-emerald-700';
  if (status === 'fabricated') return 'bg-amber-500 text-slate-950 border-amber-700';
  return 'bg-slate-800 text-white border-slate-950';
}

function statusBadgeClasses(status: ItemWorkStatus): string {
  if (status === 'installed') return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  if (status === 'fabricated') return 'bg-amber-100 text-amber-900 border-amber-300';
  return 'bg-slate-100 text-slate-700 border-slate-300';
}

const IsometricPinBoard: React.FC<IsometricPinBoardProps> = ({
  project,
  onUpdateDrawings,
  onOpenTakeOff,
  onOpenInDrafting,
}) => {
  const drawings = project.drawings || [];
  const [activeDrawingId, setActiveDrawingId] = useState<string>(drawings[0]?.id || '');
  const [dropMode, setDropMode] = useState<boolean>(true);
  const [showPins, setShowPins] = useState<boolean>(true);
  const [zoom, setZoom] = useState<number>(1);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const imgContainerRef = useRef<HTMLDivElement | null>(null);

  const activeDrawing = drawings.find((d) => d.id === activeDrawingId) || drawings[0] || null;
  const selectedPin = activeDrawing?.pins.find((p) => p.id === selectedPinId) || null;
  const stats = summarizePinStatuses(activeDrawing?.pins || []);

  const commitDrawings = (next: ProjectDrawing[], selectId?: string) => {
    onUpdateDrawings(project.id, next);
    if (selectId) setActiveDrawingId(selectId);
  };

  const handleLoadSample = () => {
    setUploadError(null);
    const id = `iso-${Date.now()}`;
    const sample: ProjectDrawing = {
      id,
      name: `ISO-600-STM-${drawings.length + 1}`,
      imageDataUrl: buildSampleIsometricDataUrl(),
      pins: [
        {
          id: `pin-${Date.now()}-1`,
          number: 1,
          xPct: 11.5,
          yPct: 68.3,
          label: '6" 90° LR Elbow',
          note: 'Verify miter gores & clearance',
          status: 'measured',
          createdAt: Date.now(),
        },
        {
          id: `pin-${Date.now()}-2`,
          number: 2,
          xPct: 61.5,
          yPct: 46.5,
          label: 'FV-201 Control Valve',
          note: 'Removable blanket — tag #FV-201',
          status: 'fabricated',
          createdAt: Date.now(),
        },
      ],
      createdAt: Date.now(),
    };
    commitDrawings([sample, ...drawings], id);
    setSelectedPinId(sample.pins[0].id);
  };

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 1600;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('Canvas unavailable');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          const id = `iso-${Date.now()}`;
          const newDrawing: ProjectDrawing = {
            id,
            name: file.name.replace(/\.[^.]+$/, '').slice(0, 28) || `Iso Sheet ${drawings.length + 1}`,
            imageDataUrl: dataUrl,
            pins: [],
            createdAt: Date.now(),
          };
          commitDrawings([newDrawing, ...drawings], id);
          setSelectedPinId(null);
        } catch {
          setUploadError('Could not process drawing image — try a smaller PNG or JPEG.');
        }
      };
      img.onerror = () => setUploadError('Unsupported image format — upload a PNG, JPG, or WebP isometric.');
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleDeleteDrawing = (drawingId: string) => {
    const remaining = drawings.filter((d) => d.id !== drawingId);
    commitDrawings(remaining, remaining[0]?.id || '');
    setSelectedPinId(null);
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dropMode || !activeDrawing || !imgContainerRef.current) return;
    const rect = imgContainerRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const xPct = clampPct(((e.clientX - rect.left) / rect.width) * 100);
    const yPct = clampPct(((e.clientY - rect.top) / rect.height) * 100);
    const num = nextPinNumber(activeDrawing.pins);
    const newPin: DrawingPin = {
      id: `pin-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      number: num,
      xPct,
      yPct,
      label: `Tag #${num}`,
      note: '',
      status: 'measured',
      createdAt: Date.now(),
    };
    const next = drawings.map((d) =>
      d.id === activeDrawing.id ? { ...d, pins: [...d.pins, newPin] } : d
    );
    commitDrawings(next);
    setSelectedPinId(newPin.id);
    setShowPins(true);
  };

  const updatePin = (pinId: string, patch: Partial<DrawingPin>) => {
    if (!activeDrawing) return;
    const next = drawings.map((d) =>
      d.id === activeDrawing.id
        ? { ...d, pins: d.pins.map((p) => (p.id === pinId ? { ...p, ...patch } : p)) }
        : d
    );
    commitDrawings(next);
  };

  const deletePin = (pinId: string) => {
    if (!activeDrawing) return;
    const next = drawings.map((d) =>
      d.id === activeDrawing.id ? { ...d, pins: d.pins.filter((p) => p.id !== pinId) } : d
    );
    commitDrawings(next);
    if (selectedPinId === pinId) setSelectedPinId(null);
  };

  const handleExportPng = () => {
    if (!activeDrawing) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width || 960;
      canvas.height = img.height || 600;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const r = Math.max(16, Math.round(canvas.width * 0.018));
      for (const pin of activeDrawing.pins) {
        const px = (pin.xPct / 100) * canvas.width;
        const py = (pin.yPct / 100) * canvas.height;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fillStyle =
          pin.status === 'installed' ? '#059669' : pin.status === 'fabricated' ? '#f59e0b' : '#0f172a';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.fillStyle = pin.status === 'fabricated' ? '#0f172a' : '#ffffff';
        ctx.font = `bold ${Math.round(r * 0.95)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(pin.number), px, py + 1);
      }
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `${activeDrawing.name.replace(/\s+/g, '_')}_markup.png`;
      a.click();
    };
    img.src = activeDrawing.imageDataUrl;
  };

  return (
    <div className="space-y-4 animate-in fade-in">
      {/* Top Action Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-slate-900 uppercase tracking-tight flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-orange-600" /> Isometric &amp; P&amp;ID Markup
            </h3>
            <p className="text-xs text-slate-500 font-semibold">
              Tap drawing to drop numbered pins &amp; link BOM items
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <label className="min-h-[44px] px-3 rounded-xl bg-orange-600 text-white text-xs font-black uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all">
              <ImagePlus className="w-4 h-4" /> Upload Iso
              <input type="file" accept="image/*" onChange={handleUploadImage} className="hidden" />
            </label>
            <button
              type="button"
              onClick={handleLoadSample}
              className="min-h-[44px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-black uppercase tracking-wider inline-flex items-center gap-1.5 active:scale-95 transition-all"
            >
              <Sparkles className="w-4 h-4 text-indigo-600" /> Sample Iso
            </button>
          </div>
        </div>

        {uploadError && (
          <p className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
            {uploadError}
          </p>
        )}

        {/* Sheet Selector */}
        {drawings.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
            {drawings.map((d) => {
              const active = activeDrawing?.id === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    setActiveDrawingId(d.id);
                    setSelectedPinId(null);
                  }}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-black shrink-0 border transition-all ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  {d.name} ({d.pins.length})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {!activeDrawing ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3 shadow-sm">
          <MapPin className="w-10 h-10 text-slate-400 mx-auto" />
          <p className="text-sm font-black text-slate-800 uppercase">No Isometrics Uploaded Yet</p>
          <p className="text-xs text-slate-500 max-w-xs mx-auto">
            Snap a photo of a plant isometric or P&amp;ID, or tap <strong>Sample Iso</strong> above to drop numbered field pins.
          </p>
        </div>
      ) : (
        <>
          {/* Drawing Controls Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-2xl border border-slate-200 p-2.5 shadow-sm">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDropMode((v) => !v)}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-black uppercase inline-flex items-center gap-1.5 border transition-all active:scale-95 ${
                  dropMode
                    ? 'bg-orange-600 text-white border-orange-700'
                    : 'bg-slate-100 text-slate-700 border-slate-300'
                }`}
              >
                <Plus className="w-4 h-4" /> {dropMode ? 'Drop Pin: ON' : 'Drop Pin: OFF'}
              </button>
              <button
                type="button"
                onClick={() => setShowPins((v) => !v)}
                title={showPins ? 'Hide pins' : 'Show pins'}
                className="min-h-[44px] px-3 rounded-xl bg-slate-100 text-slate-800 border border-slate-300 text-xs font-black inline-flex items-center gap-1.5 active:scale-95"
              >
                {showPins ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                <span>{showPins ? 'Pins' : 'Hidden'}</span>
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Zoom out drawing"
                onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
                className="w-11 h-11 rounded-xl bg-slate-100 text-slate-800 border border-slate-300 flex items-center justify-center active:scale-95"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-black text-slate-700 tabular-nums w-9 text-center">{zoom}×</span>
              <button
                type="button"
                aria-label="Zoom in drawing"
                onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.5).toFixed(1))))}
                className="w-11 h-11 rounded-xl bg-slate-100 text-slate-800 border border-slate-300 flex items-center justify-center active:scale-95"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleExportPng}
                title="Export Marked-Up PNG"
                aria-label="Export Marked-Up PNG"
                className="w-11 h-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center active:scale-95"
              >
                <Download className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleDeleteDrawing(activeDrawing.id)}
                title="Remove Drawing"
                aria-label="Remove Drawing"
                className="w-11 h-11 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 flex items-center justify-center active:scale-95"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Interactive Drawing Canvas */}
          <div className="bg-white rounded-2xl border-2 border-slate-300 overflow-auto max-h-[55vh] shadow-sm">
            <div
              ref={imgContainerRef}
              onClick={handleCanvasClick}
              style={{ width: `${zoom * 100}%` }}
              className={`relative select-none ${dropMode ? 'cursor-crosshair' : 'cursor-default'}`}
            >
              <img
                src={activeDrawing.imageDataUrl}
                alt={activeDrawing.name}
                draggable={false}
                className="w-full h-auto block"
              />
              {showPins &&
                activeDrawing.pins.map((pin) => {
                  const isSel = pin.id === selectedPinId;
                  return (
                    <button
                      key={pin.id}
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        setSelectedPinId(pin.id);
                      }}
                      style={{ left: `${pin.xPct}%`, top: `${pin.yPct}%` }}
                      title={`#${pin.number} ${pin.label} (${pin.status})`}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full border-2 font-black text-xs flex items-center justify-center shadow-lg transition-transform ${statusPillClasses(
                        pin.status
                      )} ${isSel ? 'scale-125 ring-4 ring-orange-400 z-20' : 'z-10'}`}
                    >
                      {pin.number}
                    </button>
                  );
                })}
            </div>
          </div>

          {/* Selected Pin Inspector */}
          {selectedPin && (
            <div className="bg-white rounded-2xl border-2 border-orange-500 p-4 shadow-md space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-orange-700">
                  Pin #{selectedPin.number} Inspector
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updatePin(selectedPin.id, { status: cyclePinStatus(selectedPin.status) })}
                    className={`min-h-[40px] px-3 rounded-xl border text-xs font-black uppercase inline-flex items-center gap-1.5 active:scale-95 ${statusBadgeClasses(
                      selectedPin.status
                    )}`}
                  >
                    {selectedPin.status === 'installed' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : selectedPin.status === 'fabricated' ? (
                      <Wrench className="w-3.5 h-3.5" />
                    ) : (
                      <Ruler className="w-3.5 h-3.5" />
                    )}
                    <span>{selectedPin.status === 'fabricated' ? 'Fab' : selectedPin.status}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deletePin(selectedPin.id)}
                    aria-label={`Delete pin ${selectedPin.number}`}
                    className="w-10 h-10 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 flex items-center justify-center active:scale-95"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-black uppercase text-slate-500 mb-1">Line / Tag Label</label>
                  <input
                    type="text"
                    value={selectedPin.label}
                    onChange={(e) => updatePin(selectedPin.id, { label: e.target.value })}
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-3 text-sm font-bold text-slate-900 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase text-slate-500 mb-1">Link to Job Item</label>
                  <select
                    value={selectedPin.linkedItemId || ''}
                    onChange={(e) => updatePin(selectedPin.id, { linkedItemId: e.target.value || undefined })}
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-3 text-sm font-bold text-slate-900 outline-none"
                  >
                    <option value="">— None —</option>
                    {project.items.map((it) => (
                      <option key={it.id} value={it.id}>
                        {it.name} ({it.type})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-black uppercase text-slate-500 mb-1">Field Note</label>
                <input
                  type="text"
                  value={selectedPin.note || ''}
                  placeholder="Scaffolding height, tie-in note, missing valve tag..."
                  onChange={(e) => updatePin(selectedPin.id, { note: e.target.value })}
                  className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-3 text-sm font-semibold text-slate-900 outline-none"
                />
              </div>

              {selectedPin.linkedItemId && (() => {
                const linked = project.items.find((it) => it.id === selectedPin.linkedItemId);
                if (!linked) return null;
                return (
                  <button
                    type="button"
                    onClick={() => {
                      if (linked.type === 'layout' && linked.parameters && onOpenInDrafting) {
                        onOpenInDrafting(linked.parameters as LayoutParams);
                      } else if (onOpenTakeOff) {
                        onOpenTakeOff(project.id, linked);
                      }
                    }}
                    className="w-full min-h-[44px] rounded-xl bg-indigo-600 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95"
                  >
                    <ExternalLink className="w-4 h-4" /> Open Linked {linked.type === 'layout' ? 'Layout' : 'Take-Off'}: {linked.name}
                  </button>
                );
              })()}
            </div>
          )}

          {/* Pin Status Rollup & Numbered Pin List */}
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between text-xs font-black uppercase">
              <span className="text-slate-700">Pins ({stats.total})</span>
              <span className="text-emerald-700">
                {stats.installed} Installed • {stats.fabricated} Fab • {stats.measured} Measured
              </span>
            </div>
            {activeDrawing.pins.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">Tap anywhere on the drawing above to drop Pin #1.</p>
            ) : (
              <div className="space-y-1.5">
                {activeDrawing.pins.map((pin) => (
                  <button
                    key={pin.id}
                    type="button"
                    onClick={() => setSelectedPinId(pin.id)}
                    className={`w-full min-h-[48px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left transition-all ${
                      pin.id === selectedPinId
                        ? 'border-orange-500 bg-orange-50/60'
                        : 'border-slate-200 bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-full border font-black text-xs flex items-center justify-center shrink-0 ${statusPillClasses(
                          pin.status
                        )}`}
                      >
                        {pin.number}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-black text-slate-900 truncate">{pin.label}</p>
                        {pin.note && <p className="text-xs text-slate-500 truncate">{pin.note}</p>}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg border text-xs font-black uppercase shrink-0 ${statusBadgeClasses(
                        pin.status
                      )}`}
                    >
                      {pin.status === 'fabricated' ? 'Fab' : pin.status}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default IsometricPinBoard;
