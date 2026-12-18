import React, { useState } from 'react';
import { NestingResult, PlacedPiece } from '../../utils/sheetNesting';

interface SheetNestingMapSvgProps {
  nesting: NestingResult;
}

const CATEGORY_FILL: Record<PlacedPiece['category'], { fill: string; stroke: string }> = {
  'valve-box': { fill: 'rgba(249, 115, 22, 0.28)', stroke: '#f97316' },
  'end-disc': { fill: 'rgba(6, 182, 212, 0.28)', stroke: '#06b6d4' },
  'tank-gore': { fill: 'rgba(16, 185, 129, 0.28)', stroke: '#10b981' },
  'duct': { fill: 'rgba(139, 92, 246, 0.28)', stroke: '#8b5cf6' },
  'pipe-sheet': { fill: 'rgba(59, 130, 246, 0.28)', stroke: '#3b82f6' },
};

const SheetNestingMapSvg: React.FC<SheetNestingMapSvgProps> = ({ nesting }) => {
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [selectedPiece, setSelectedPiece] = useState<PlacedPiece | null>(null);

  if (!nesting.sheets.length) return null;
  const safeIdx = Math.min(activeSheetIdx, nesting.sheets.length - 1);
  const sheet = nesting.sheets[safeIdx];

  const pad = 4;
  const vbW = sheet.sheetWidth + pad * 2;
  const vbH = sheet.sheetHeight + pad * 2;

  return (
    <div className="bg-slate-900 text-white rounded-2xl border border-white/10 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h4 className="text-xs font-black uppercase tracking-wider text-white">
            Visual Cut-Sheet Map ({sheet.sheetWidth}&quot; × {sheet.sheetHeight}&quot;)
          </h4>
          <p className="text-[11px] text-slate-400">
            Sheet {safeIdx + 1} of {nesting.sheets.length} • Scrap: <strong className="text-amber-300">{sheet.scrapPercent.toFixed(1)}%</strong> • Drop: <strong className="text-emerald-300">{sheet.dropHeightIn.toFixed(1)}&quot;</strong>
          </p>
        </div>
        {nesting.sheets.length > 1 && (
          <div className="flex gap-1 overflow-x-auto no-scrollbar">
            {nesting.sheets.map((s, idx) => (
              <button
                key={s.sheetIndex}
                type="button"
                onClick={() => { setActiveSheetIdx(idx); setSelectedPiece(null); }}
                className={`min-h-[34px] px-2.5 rounded-lg text-xs font-bold transition-all ${
                  idx === safeIdx ? 'bg-orange-600 text-white' : 'bg-slate-800 text-slate-300 border border-white/10'
                }`}
              >
                #{idx + 1}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="bg-slate-950 rounded-xl border border-white/10 p-2 overflow-hidden">
        <svg
          viewBox={`0 0 ${vbW} ${vbH}`}
          className="w-full max-h-[340px] block mx-auto"
          role="img"
          aria-label={`Sheet ${safeIdx + 1} cut nesting map`}
        >
          {/* Stock sheet outline */}
          <rect
            x={pad}
            y={pad}
            width={sheet.sheetWidth}
            height={sheet.sheetHeight}
            fill="#0f172a"
            stroke="#64748b"
            strokeWidth={0.6}
            strokeDasharray="1.5 1"
          />

          {/* Placed cut pieces */}
          {sheet.placements.map((pc, idx) => {
            const colors = CATEGORY_FILL[pc.category] || CATEGORY_FILL['pipe-sheet'];
            const isSel = selectedPiece === pc;
            const fontSize = Math.max(1.8, Math.min(3.4, Math.min(pc.width, pc.height) * 0.24));
            return (
              <g
                key={`${pc.label}-${idx}`}
                onClick={() => setSelectedPiece(pc)}
                style={{ cursor: 'pointer' }}
              >
                <rect
                  x={pad + pc.x}
                  y={pad + pc.y}
                  width={pc.width}
                  height={pc.height}
                  fill={isSel ? 'rgba(251, 146, 60, 0.5)' : colors.fill}
                  stroke={isSel ? '#ffffff' : colors.stroke}
                  strokeWidth={isSel ? 0.8 : 0.45}
                />
                {pc.width >= 5 && pc.height >= 4 && (
                  <text
                    x={pad + pc.x + pc.width / 2}
                    y={pad + pc.y + pc.height / 2}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#f8fafc"
                    fontSize={fontSize}
                    fontWeight="700"
                  >
                    {pc.label.slice(0, 14)}
                  </text>
                )}
              </g>
            );
          })}

          {/* Sheet width/height dimension callouts */}
          <text x={pad + sheet.sheetWidth / 2} y={2.8} textAnchor="middle" fill="#94a3b8" fontSize={2.4} fontWeight="700">
            {sheet.sheetWidth}&quot; W
          </text>
        </svg>
      </div>

      {selectedPiece ? (
        <div className="bg-slate-800/80 border border-orange-500/30 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <span className="font-black text-white block truncate">{selectedPiece.label}</span>
            <span className="text-[11px] text-slate-300">
              {selectedPiece.width.toFixed(1)}&quot; × {selectedPiece.height.toFixed(1)}&quot; • Pos ({selectedPiece.x.toFixed(1)}&quot;, {selectedPiece.y.toFixed(1)}&quot;)
              {selectedPiece.rotated ? ' • Rotated 90°' : ''}
              {selectedPiece.spliced ? ' • Spliced' : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSelectedPiece(null)}
            className="text-[11px] font-bold text-slate-400 hover:text-white shrink-0"
          >
            Clear
          </button>
        </div>
      ) : (
        <p className="text-[11px] text-slate-400">Tap any cut piece on the sheet to inspect exact coordinates and dimensions.</p>
      )}
    </div>
  );
};

export default SheetNestingMapSvg;
