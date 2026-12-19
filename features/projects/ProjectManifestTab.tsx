import React, { useEffect, useMemo, useState } from 'react';
import { Project } from '../../types';
import { getPhotoThumbnails } from '../../utils/photoStore';
import { buildManifestCsv, reconcileManifestAgainstBom } from '../../utils/materialManifest';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  PackageCheck,
  ReceiptText,
  Trash2,
} from 'lucide-react';

interface ProjectManifestTabProps {
  project: Project;
  onDeleteManifestEntry?: (projectId: string, entryId: string) => void;
}

const ProjectManifestTab: React.FC<ProjectManifestTabProps> = ({
  project,
  onDeleteManifestEntry,
}) => {
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const manifest = project.manifest || [];

  const summary = useMemo(() => reconcileManifestAgainstBom(project), [project]);

  useEffect(() => {
    let active = true;
    const ids = manifest.map((m) => m.photoId).filter(Boolean) as string[];
    if (ids.length === 0) {
      setPhotos({});
      return;
    }
    getPhotoThumbnails(ids).then((map) => {
      if (active) setPhotos(map);
    });
    return () => {
      active = false;
    };
  }, [manifest]);

  const handleExportCsv = () => {
    const csv = buildManifestCsv(project);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.replace(/[^a-z0-9]/gi, '_')}_manifest.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-4 animate-in fade-in">
      {/* Top Manifest Metrics */}
      <div className="bg-slate-900 text-white rounded-[32px] p-5 shadow-xl space-y-3 border border-white/5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h4 className="text-[11px] font-black uppercase tracking-widest text-orange-400">
              Job Material Manifest
            </h4>
            <p className="text-xs font-bold text-slate-300 mt-0.5">
              {summary.totalDeliveries} Receipt(s) • {summary.totalReceivedLf.toFixed(0)} LF Logged
            </p>
          </div>
          <button
            type="button"
            disabled={manifest.length === 0}
            onClick={handleExportCsv}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 disabled:opacity-35 active:scale-95"
          >
            <Download className="w-3.5 h-3.5 text-orange-400" /> Manifest CSV
          </button>
        </div>
        {(summary.backorderedLines > 0 || summary.damagedLines > 0) && (
          <div className="flex flex-wrap gap-2">
            {summary.backorderedLines > 0 && (
              <span className="px-2.5 py-1 rounded-xl bg-amber-500/20 text-amber-300 text-[11px] font-black uppercase">
                {summary.backorderedLines} Backordered Line(s)
              </span>
            )}
            {summary.damagedLines > 0 && (
              <span className="px-2.5 py-1 rounded-xl bg-rose-500/20 text-rose-300 text-[11px] font-black uppercase">
                {summary.damagedLines} Damaged Flag(s)
              </span>
            )}
          </div>
        )}
      </div>

      {/* BOM vs Received Reconciliation */}
      {summary.reconciliation.length > 0 && (
        <div className="bg-white rounded-[28px] border border-slate-200 p-4 shadow-sm space-y-3">
          <h4 className="text-[11px] font-black uppercase tracking-widest text-slate-800 px-1">
            Take-Off vs. Received Reconciliation
          </h4>
          <div className="divide-y divide-slate-100">
            {summary.reconciliation.map((row) => {
              const badge =
                row.status === 'complete'
                  ? 'bg-emerald-100 text-emerald-700'
                  : row.status === 'over'
                  ? 'bg-cyan-100 text-cyan-700'
                  : row.status === 'unmatched'
                  ? 'bg-slate-100 text-slate-600'
                  : 'bg-amber-100 text-amber-700';
              const label =
                row.status === 'complete'
                  ? 'Complete'
                  : row.status === 'over'
                  ? `+${row.deltaLf.toFixed(0)} LF Over`
                  : row.status === 'unmatched'
                  ? 'Extra Stock'
                  : `${Math.abs(row.deltaLf).toFixed(0)} LF Short`;
              return (
                <div key={row.key} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-black text-slate-900 block">
                      {row.nominalSize}" NPS × {row.thickness}" Thk
                    </span>
                    <span className="text-[11px] font-bold text-slate-400 uppercase">
                      Req {row.requiredLf.toFixed(0)} LF • Recv {row.receivedLf.toFixed(0)} LF
                      {row.backorderedQty > 0 ? ` • ${row.backorderedQty} B/O` : ''}
                    </span>
                  </div>
                  <span className={`px-2.5 py-1 rounded-xl text-[11px] font-black uppercase shrink-0 ${badge}`}>
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Logged Deliveries & Box Labels */}
      {manifest.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-[28px] border border-slate-200 text-slate-400 space-y-2 px-6">
          <PackageCheck className="w-10 h-10 mx-auto opacity-40" />
          <p className="text-[11px] font-black uppercase tracking-widest">No Box Labels or Packing Slips Logged</p>
          <p className="text-xs font-medium text-slate-400">
            Open <strong>Tools → Receiving</strong> to snap carton labels or supply-house packing slips for this project.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {manifest.map((entry) => {
            const thumb = entry.photoId ? photos[entry.photoId] : null;
            return (
              <div
                key={entry.id}
                className="bg-white rounded-[28px] border border-slate-200 p-4 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        entry.kind === 'packing-slip'
                          ? 'bg-indigo-50 text-indigo-600'
                          : 'bg-orange-50 text-orange-600'
                      }`}
                    >
                      {entry.kind === 'packing-slip' ? (
                        <ReceiptText className="w-5 h-5" />
                      ) : (
                        <PackageCheck className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h5 className="text-xs font-black text-slate-900 uppercase truncate">
                        {entry.supplier || (entry.kind === 'packing-slip' ? 'Packing Slip' : 'Carton Label')}
                        {entry.poNumber ? ` · PO ${entry.poNumber}` : ''}
                      </h5>
                      <p className="text-[11px] font-bold text-slate-400 uppercase">
                        {entry.deliveryDate || new Date(entry.timestamp).toLocaleDateString()} • {entry.lines.length} Line(s)
                      </p>
                    </div>
                  </div>
                  {onDeleteManifestEntry && (
                    <button
                      type="button"
                      onClick={() => onDeleteManifestEntry(project.id, entry.id)}
                      title="Remove receipt"
                      className="p-2 rounded-xl bg-rose-50 text-rose-500 active:scale-90 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {thumb && (
                  <img
                    src={thumb}
                    alt="Receipt thumbnail"
                    className="w-full max-h-40 object-contain bg-slate-950 rounded-2xl border border-slate-200"
                  />
                )}

                <div className="divide-y divide-slate-100">
                  {entry.lines.map((ln) => {
                    const totalYield =
                      ln.yieldPerUnit && ln.unit !== 'lf'
                        ? `${(ln.qtyReceived * ln.yieldPerUnit).toFixed(0)} ${(ln.yieldUnit || 'lf').toUpperCase()}`
                        : null;
                    return (
                      <div key={ln.id} className="py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-xs font-black text-slate-800 block truncate">
                            {ln.manufacturer ? `${ln.manufacturer} · ` : ''}
                            {ln.productName}
                          </span>
                          <span className="text-[11px] font-bold text-slate-400 uppercase block">
                            {ln.nominalSize ? `${ln.nominalSize}"` : ''}
                            {ln.thickness ? ` × ${ln.thickness}"` : ''}
                            {ln.astmSpec ? ` • ${ln.astmSpec}` : ''}
                            {ln.lotNumber ? ` • Lot ${ln.lotNumber}` : ''}
                          </span>
                          {(ln.damaged || (ln.backordered || 0) > 0) && (
                            <span className="text-[11px] font-black text-rose-600 uppercase flex items-center gap-1 mt-0.5">
                              <AlertTriangle className="w-3 h-3" />
                              {ln.damaged ? 'Damaged' : ''}
                              {ln.damaged && (ln.backordered || 0) > 0 ? ' · ' : ''}
                              {(ln.backordered || 0) > 0 ? `${ln.backordered} Backordered` : ''}
                            </span>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <span className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-900 text-xs font-black tabular-nums block">
                            {ln.qtyReceived} {ln.unit}
                          </span>
                          {totalYield && (
                            <span className="text-[11px] font-black text-emerald-600 uppercase block mt-0.5">
                              {totalYield}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ProjectManifestTab;
