import NumericInput from '../../components/NumericInput';
import React, { useRef, useState } from 'react';
import {
  MaterialLineItem,
  MaterialManifestEntry,
  MaterialReceiptKind,
  Project,
} from '../../types';
import { analyzeMaterialDocument } from '../../services/geminiService';
import { compressBase64Thumbnail, savePhotoThumbnail } from '../../utils/photoStore';
import {
  loadMaterialsGuide,
  mergeIntoMaterialsGuide,
  parseMaterialLabelText,
  saveMaterialsGuide,
} from '../../utils/materialManifest';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  PackageCheck,
  Plus,
  ReceiptText,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';

interface MaterialReceivingPanelProps {
  activeProject?: Project | null;
  onAddManifestEntry?: (projectId: string, entry: Omit<MaterialManifestEntry, 'id' | 'timestamp'>) => void;
  onGuideUpdated?: () => void;
}

const makeBlankLine = (): MaterialLineItem => ({
  id: `ml_${Math.random().toString(36).slice(2, 8)}`,
  manufacturer: '',
  productName: '',
  category: 'pipe-covering',
  nominalSize: '',
  thickness: undefined,
  astmSpec: '',
  qtyOrdered: undefined,
  qtyReceived: 1,
  unit: 'cartons',
  yieldPerUnit: undefined,
  yieldUnit: 'lf',
  lotNumber: '',
  backordered: 0,
  damaged: false,
});

const MaterialReceivingPanel: React.FC<MaterialReceivingPanelProps> = ({
  activeProject,
  onAddManifestEntry,
  onGuideUpdated,
}) => {
  const [kind, setKind] = useState<MaterialReceiptKind>('box-label');
  const [supplier, setSupplier] = useState('');
  const [poNumber, setPoNumber] = useState('');
  const [deliveryDate, setDeliveryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<MaterialLineItem[]>([makeBlankLine()]);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [quickText, setQuickText] = useState('');
  const [scanning, setScanning] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const updateLine = (id: string, patch: Partial<MaterialLineItem>) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const removeLine = (id: string) => {
    setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.id !== id) : prev));
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg(null);
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      const thumb = await compressBase64Thumbnail(dataUrl, 480, 0.74);
      setPhotoPreview(thumb);
      setScanning(true);
      try {
        const res = await analyzeMaterialDocument(base64, kind, file.type || 'image/jpeg');
        if (res?.supplier) setSupplier(res.supplier);
        if (res?.poNumber) setPoNumber(res.poNumber);
        if (res?.deliveryDate) setDeliveryDate(res.deliveryDate);
        if (res?.notes) setNotes(res.notes);
        if (Array.isArray(res?.lines) && res.lines.length > 0) {
          setLines(
            res.lines.map((ln: any) => ({
              id: `ml_${Math.random().toString(36).slice(2, 8)}`,
              manufacturer: String(ln.manufacturer || ''),
              productName: String(ln.productName || ''),
              category: ln.category || 'pipe-covering',
              nominalSize: ln.nominalSize ? String(ln.nominalSize) : '',
              thickness: ln.thickness != null ? Number(ln.thickness) : undefined,
              astmSpec: String(ln.astmSpec || ''),
              qtyOrdered: ln.qtyOrdered != null ? Number(ln.qtyOrdered) : undefined,
              qtyReceived: Number(ln.qtyReceived || 1),
              unit: ln.unit || 'cartons',
              yieldPerUnit: ln.yieldPerUnit != null ? Number(ln.yieldPerUnit) : undefined,
              yieldUnit: ln.yieldUnit || 'lf',
              lotNumber: String(ln.lotNumber || ''),
              backordered: Number(ln.backordered || 0),
              damaged: Boolean(ln.damaged),
            }))
          );
          setStatusMsg({
            ok: true,
            text: `Extracted ${res.lines.length} line item(s) from ${kind === 'packing-slip' ? 'packing slip' : 'box label'}. Verify & log below.`,
          });
        } else {
          setStatusMsg({
            ok: true,
            text: 'Photo attached offline. Enter or adjust line details below and log to manifest.',
          });
        }
      } catch {
        setStatusMsg({
          ok: true,
          text: 'Photo saved for offline manifest (AI scan offline/unavailable). Fill or quick-parse fields below.',
        });
      } finally {
        setScanning(false);
        if (cameraInputRef.current) cameraInputRef.current.value = '';
        if (galleryInputRef.current) galleryInputRef.current.value = '';
      }
    };
    reader.readAsDataURL(file);
  };

  const handleQuickParse = () => {
    if (!quickText.trim()) return;
    const parsed = parseMaterialLabelText(quickText);
    if (parsed.poNumber && !poNumber) setPoNumber(parsed.poNumber);
    const newLine: MaterialLineItem = {
      ...parsed.line,
      id: `ml_${Math.random().toString(36).slice(2, 8)}`,
    };
    setLines((prev) =>
      prev.length === 1 && !prev[0].productName.trim() ? [newLine] : [...prev, newLine]
    );
    setQuickText('');
    setStatusMsg({ ok: true, text: `Parsed "${newLine.productName}" into receiving line.` });
  };

  const handleLogToManifest = async () => {
    if (!activeProject || !onAddManifestEntry) return;
    const validLines = lines.filter((l) => l.productName.trim().length > 0);
    if (validLines.length === 0) {
      setStatusMsg({ ok: false, text: 'Enter at least one product name before logging.' });
      return;
    }

    let photoId: string | undefined;
    if (photoPreview) {
      photoId = `mat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await savePhotoThumbnail(photoId, photoPreview);
    }

    const entryPayload: Omit<MaterialManifestEntry, 'id' | 'timestamp'> = {
      kind,
      supplier: supplier.trim() || undefined,
      poNumber: poNumber.trim() || undefined,
      deliveryDate: deliveryDate || undefined,
      photoId,
      lines: validLines,
      notes: notes.trim() || undefined,
    };

    onAddManifestEntry(activeProject.id, entryPayload);

    // Auto-update local Materials Guide with carton-yield & ASTM specs
    const currentGuide = loadMaterialsGuide();
    const updatedGuide = mergeIntoMaterialsGuide(currentGuide, {
      ...entryPayload,
      id: 'tmp',
      timestamp: Date.now(),
    });
    saveMaterialsGuide(updatedGuide);
    onGuideUpdated?.();

    // Reset form for next box/slip
    setLines([makeBlankLine()]);
    setPhotoPreview(null);
    setNotes('');
    setStatusMsg({
      ok: true,
      text: `Logged ${validLines.length} line(s) to ${activeProject.name} Manifest & updated Materials Guide.`,
    });
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      <div className="bg-slate-900 rounded-[36px] p-6 text-white shadow-2xl space-y-4 border border-white/5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-orange-600 flex items-center justify-center shadow-lg shrink-0">
              {kind === 'packing-slip' ? <ReceiptText className="w-5 h-5" /> : <PackageCheck className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-lg font-black uppercase tracking-tight">Material Receiving Scan</h3>
              <p className="text-[11px] font-black text-orange-400 uppercase tracking-widest">
                Box Labels • Packing Slips • Materials Guide
              </p>
            </div>
          </div>
        </div>

        {/* Mode Toggle */}
        <div className="grid grid-cols-2 gap-2 bg-white/5 p-1.5 rounded-2xl">
          <button
            type="button"
            onClick={() => setKind('box-label')}
            className={`py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all ${
              kind === 'box-label' ? 'bg-orange-600 text-white shadow' : 'text-slate-400'
            }`}
          >
            Box / Carton Label
          </button>
          <button
            type="button"
            onClick={() => setKind('packing-slip')}
            className={`py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all ${
              kind === 'packing-slip' ? 'bg-orange-600 text-white shadow' : 'text-slate-400'
            }`}
          >
            Packing Slip / PO
          </button>
        </div>

        {/* Photo Capture / Upload */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handlePhotoUpload}
          className="hidden"
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          onChange={handlePhotoUpload}
          className="hidden"
        />
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            disabled={scanning}
            className="py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl text-[11px] font-black uppercase tracking-widest flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50 transition-all"
          >
            <Camera className="w-4 h-4" />
            {scanning ? 'Scanning...' : 'Snap Photo'}
          </button>
          <button
            type="button"
            onClick={() => galleryInputRef.current?.click()}
            disabled={scanning}
            className="py-3.5 bg-white/10 hover:bg-white/15 text-white rounded-2xl text-[11px] font-black uppercase tracking-widest flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50 transition-all"
          >
            <Upload className="w-4 h-4" />
            Upload Image
          </button>
        </div>

        {photoPreview && (
          <div className="relative rounded-2xl overflow-hidden border border-white/15 bg-black/40">
            <img src={photoPreview} alt="Material receipt preview" className="w-full max-h-44 object-contain" />
            <button
              type="button"
              onClick={() => setPhotoPreview(null)}
              className="absolute top-2 right-2 px-2.5 py-1 rounded-xl bg-slate-950/80 text-white text-[11px] font-black uppercase"
            >
              Remove
            </button>
          </div>
        )}

        {/* Offline Quick-Parse Box */}
        <div className="flex gap-2">
          <input
            type="text"
            value={quickText}
            onChange={(e) => setQuickText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleQuickParse()}
            placeholder='Offline quick-parse: "Roxul ProRox 6x2 12 LF/box 10 cartons ASTM C547 PO-4421"'
            className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-xs font-bold text-white placeholder-slate-400 outline-none focus:border-orange-500"
          />
          <button
            type="button"
            onClick={handleQuickParse}
            className="px-3.5 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-[11px] font-black uppercase tracking-wider flex items-center gap-1 shrink-0 active:scale-95"
          >
            <Sparkles className="w-3.5 h-3.5 text-orange-400" /> Parse
          </button>
        </div>

        {statusMsg && (
          <div
            className={`px-3.5 py-2.5 rounded-2xl text-[11px] font-bold flex items-center gap-2 ${
              statusMsg.ok ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
            }`}
          >
            {statusMsg.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
            <span>{statusMsg.text}</span>
          </div>
        )}
      </div>

      {/* Delivery Header Fields */}
      <div className="bg-white rounded-[28px] border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">Supplier</label>
            <input
              type="text"
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              placeholder="Crossroads / SPI"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-800 outline-none"
            />
          </div>
          <div>
            <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">PO / Ticket #</label>
            <input
              type="text"
              value={poNumber}
              onChange={(e) => setPoNumber(e.target.value)}
              placeholder="PO-1042"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-800 outline-none"
            />
          </div>
          <div>
            <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">Date</label>
            <input
              type="date"
              value={deliveryDate}
              onChange={(e) => setDeliveryDate(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-2 text-xs font-bold text-slate-800 outline-none"
            />
          </div>
        </div>
      </div>

      {/* Line Items */}
      <div className="space-y-3">
        {lines.map((line, idx) => (
          <div key={line.id} className="bg-white rounded-[28px] border border-slate-200 p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest">
                Line #{idx + 1}
              </span>
              {lines.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeLine(line.id)}
                  className="p-1.5 rounded-lg bg-rose-50 text-rose-500 active:scale-90"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">Manufacturer</label>
                <input
                  type="text"
                  value={line.manufacturer}
                  onChange={(e) => updateLine(line.id, { manufacturer: e.target.value })}
                  placeholder="Rockwool / Owens Corning"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-800"
                />
              </div>
              <div>
                <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">Category</label>
                <select
                  value={line.category}
                  onChange={(e) => updateLine(line.id, { category: e.target.value as MaterialLineItem['category'] })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-800"
                >
                  <option value="pipe-covering">Pipe Covering</option>
                  <option value="jacketing">Metal Jacketing</option>
                  <option value="fitting-cover">PVC / Fitting Covers</option>
                  <option value="board-blanket">Board / Blanket</option>
                  <option value="accessory">Accessories / Hardware</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">Product / Description</label>
              <input
                type="text"
                value={line.productName}
                onChange={(e) => updateLine(line.id, { productName: e.target.value })}
                placeholder="ProRox PS 960 Pipe Insulation"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-800"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">NPS Size (")</label>
                <input
                  type="text"
                  value={line.nominalSize || ''}
                  onChange={(e) => updateLine(line.id, { nominalSize: e.target.value })}
                  placeholder="6"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-800"
                />
              </div>
              <div>
                <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">Thickness (")</label>
                <NumericInput
                  value={line.thickness ?? 0}
                  min={0}
                  step={0.5}
                  placeholder="2.0"
                  ariaLabel="Thickness"
                  onChange={(v) => updateLine(line.id, { thickness: v > 0 ? v : undefined })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-800 tabular-nums"
                />
              </div>
              <div>
                <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">ASTM Spec</label>
                <input
                  type="text"
                  value={line.astmSpec || ''}
                  onChange={(e) => updateLine(line.id, { astmSpec: e.target.value })}
                  placeholder="ASTM C547"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-800"
                />
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">Received</label>
                <NumericInput
                  value={line.qtyReceived}
                  min={0}
                  ariaLabel="Quantity received"
                  onChange={(v) => updateLine(line.id, { qtyReceived: v })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-2 text-xs font-bold text-slate-800 tabular-nums"
                />
              </div>
              <div>
                <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">Unit</label>
                <select
                  value={line.unit}
                  onChange={(e) => updateLine(line.id, { unit: e.target.value as MaterialLineItem['unit'] })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-1.5 py-2 text-xs font-bold text-slate-800"
                >
                  <option value="cartons">Cartons</option>
                  <option value="rolls">Rolls</option>
                  <option value="sheets">Sheets</option>
                  <option value="pcs">Pcs</option>
                  <option value="lf">LF</option>
                  <option value="sqft">Sq Ft</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">LF / Unit</label>
                <NumericInput
                  value={line.yieldPerUnit ?? 0}
                  min={0}
                  placeholder="12"
                  ariaLabel="Linear feet per unit"
                  onChange={(v) => updateLine(line.id, { yieldPerUnit: v > 0 ? v : undefined })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-2 text-xs font-bold text-slate-800 tabular-nums"
                />
              </div>
              <div>
                <label className="text-[11px] font-black text-slate-400 uppercase block mb-1">Backorder</label>
                <NumericInput
                  value={line.backordered ?? 0}
                  min={0}
                  ariaLabel="Backordered quantity"
                  onChange={(v) => updateLine(line.id, { backordered: v })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-2 text-xs font-bold text-slate-800 tabular-nums"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <input
                type="text"
                value={line.lotNumber || ''}
                onChange={(e) => updateLine(line.id, { lotNumber: e.target.value })}
                placeholder="Lot / Batch # (optional)"
                className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-slate-700"
              />
              <label className="flex items-center gap-1.5 text-[11px] font-black uppercase text-rose-600 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={Boolean(line.damaged)}
                  onChange={(e) => updateLine(line.id, { damaged: e.target.checked })}
                  className="rounded accent-rose-600"
                />
                Damaged
              </label>
            </div>
          </div>
        ))}

        <button
          type="button"
          onClick={() => setLines((prev) => [...prev, makeBlankLine()])}
          className="w-full py-3 rounded-2xl border-2 border-dashed border-slate-300 text-slate-500 text-[11px] font-black uppercase tracking-widest flex items-center justify-center gap-1.5 active:scale-95"
        >
          <Plus className="w-4 h-4" /> Add Another Packing-Slip Line
        </button>
      </div>

      {/* Save Action */}
      <button
        type="button"
        disabled={!activeProject || !onAddManifestEntry}
        onClick={handleLogToManifest}
        className="w-full py-4 bg-emerald-600 text-white rounded-3xl font-black uppercase tracking-[0.16em] text-[11px] shadow-xl flex items-center justify-center gap-2 active:scale-95 disabled:opacity-40 transition-all"
      >
        <Save className="w-4 h-4" />
        {activeProject ? `Log to ${activeProject.name} Manifest & Guide` : 'Select an Active Project First'}
      </button>
    </div>
  );
};

export default MaterialReceivingPanel;
