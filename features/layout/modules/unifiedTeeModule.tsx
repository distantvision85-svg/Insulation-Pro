
import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { DraftView } from '../../../types';
import { MetalSheet, FabLine, ProjectionLine, DimensionLine, DraftLabel, CenterPunch, Wireframe3D } from '../DraftingPrimitives';
import { circleYZ, Vec3 } from '../../../utils/wireframe3d';
import { DRAFTING_DATABASE } from '../DraftingDatabase';
import { PIPE_SIZES } from '../../../constants';
import { formatLapOption, getInsulationThicknessOptions, getLapOptions } from '../../../utils/units';
import { ArrowLeftRight, Box, ChevronDown, Ruler, Layers, Activity } from 'lucide-react';

const COLORS = {
  HEADER: "#cbd5e1",
  BRANCH_ARC: "#f97316",
  INTERSECT: "#38bdf8",
  PROJECTION: "#38bdf8",
  TEXT_ORANGE: "#f97316",
  TEXT_CYAN: "#38bdf8",
  AXIS: "rgba(255, 255, 255, 0.35)",
  DIM: "#cbd5e1",
  SHEET: "rgba(255, 255, 255, 0.05)"
};

const PI_FIELD = 3.14159;

export const UnifiedTeeModule: LayoutModule = {
  type: 'tee',
  label: 'Universal Saddle Tee',
  procedure: DRAFTING_DATABASE['tee'],
  
  calculate: (params) => {
    const mainOD = params.mainDiameter ?? 6.625;
    const branchOD = params.branchDiameter ?? 4.5;
    const insul = Math.max(0, params.insulationThickness ?? 1.5);
    const lap = Math.max(0, params.lap ?? 1.5);
    const angleDeg = Math.min(90, Math.max(30, params.angle ?? 90));
    const angleRad = (angleDeg * Math.PI) / 180;
    const sinA = Math.sin(angleRad);
    const cotA = Math.cos(angleRad) / sinA;
    const ordCount = params.ordinateCount || 12;

    const fBranchOD = branchOD + (2 * insul);
    const fHeaderOD = mainOD + (2 * insul);

    const circumference = fBranchOD * Math.PI;
    const divStep = circumference / ordCount;
    const mainR = fHeaderOD / 2;
    const branchR = fBranchOD / 2;
    const safeBranchR = Math.min(branchR, mainR - 0.001);

    const rawOrdinates: { index: number; label: string; value: number; phi: number; chordValue: number }[] = [];
    for (let i = 0; i <= ordCount; i++) {
      const phiRad = ((i * 360) / ordCount) * (Math.PI / 180);
      const x = safeBranchR * Math.sin(phiRad);
      const ySurface = Math.sqrt(Math.max(0, mainR * mainR - x * x));
      // True saddle/lateral cut height along branch axis (reduces to 90° saddle when cotA = 0)
      const h = ((mainR - ySurface) / sinA) + (safeBranchR * (1 + Math.cos(phiRad)) * cotA);

      rawOrdinates.push({
        index: i,
        label: i.toString(),
        value: Math.max(0, h),
        phi: phiRad,
        chordValue: divStep
      });
    }

    const minOrd = Math.min(...rawOrdinates.map(o => o.value));
    const finalOrdinates = rawOrdinates.map(o => ({ ...o, value: Math.max(0, o.value - minOrd) }));

    return {
      results: [
        { label: 'Total Stretchout', value: (circumference + lap).toFixed(3), unit: 'in' },
        { label: 'Division Step', value: divStep.toFixed(3), unit: 'in' },
        { label: 'Insulated Branch OD', value: fBranchOD.toFixed(3), unit: 'in' },
        { label: 'Insulated Header OD', value: fHeaderOD.toFixed(3), unit: 'in' },
        { label: `${angleDeg}° Max Cutback`, value: Math.max(...finalOrdinates.map(o => o.value)).toFixed(3), unit: 'in' }
      ],
      ordinates: finalOrdinates,
      validation: {
        isFeasible: fBranchOD <= fHeaderOD,
        metrics: fBranchOD > fHeaderOD
          ? [{ id: 'tee-ratio', label: 'Branch/Header', status: 'fail', message: 'Branch OD exceeds Header OD — use Bullhead Junction or reducing collar.' }]
          : []
      }
    };
  },

  Inputs: ({ params, setParams, pipeSpecs, settings }) => {
    const isCopper = pipeSpecs.material.toLowerCase().includes('copper');
    const getOd = (s: typeof PIPE_SIZES[number]) => (isCopper && s.cts > 0 ? s.cts : s.ips);
    const availableSizes = PIPE_SIZES.filter(s => getOd(s) > 0);
    const unitLabel = isCopper ? 'CTS' : 'NPS';

    return (
      <div className="space-y-4 pb-24 animate-in fade-in duration-500">
        <div className="bg-slate-900/80 backdrop-blur-md rounded-[32px] p-6 border border-white/5 shadow-2xl space-y-5">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <Box className="w-4 h-4 text-indigo-400" />
              <span className="text-[10px] font-black text-white uppercase tracking-widest">Pipe Dimensions ({unitLabel})</span>
            </div>
            <button
              type="button"
              onClick={() => setParams({
                ...params,
                mainDiameter: params.branchDiameter ?? pipeSpecs.od,
                branchDiameter: params.mainDiameter ?? pipeSpecs.od,
                mainNominal: params.branchNominal,
                branchNominal: params.mainNominal,
              })}
              className="px-2.5 py-1.5 rounded-xl bg-slate-800 border border-white/10 text-[9px] font-black text-slate-300 uppercase tracking-wider flex items-center gap-1.5 hover:border-indigo-500/50 active:scale-95 transition-all"
              title="Swap Header & Branch Sizes"
            >
              <ArrowLeftRight className="w-3 h-3 text-orange-400" /> Swap
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Header (Main)</label>
              <div className="relative">
                <select
                  value={availableSizes.find(s => Math.abs(getOd(s) - (params.mainDiameter ?? pipeSpecs.od)) < 0.02)?.nominal || availableSizes[0]?.nominal}
                  onChange={e => {
                    const size = availableSizes.find(s => s.nominal === e.target.value);
                    if (size) setParams({ ...params, mainDiameter: getOd(size) });
                  }}
                  className="w-full h-12 bg-slate-800 rounded-2xl px-4 pr-9 text-xs font-black text-white border border-white/5 outline-none appearance-none focus:border-indigo-500 transition-colors"
                >
                  {availableSizes.map(s => <option key={s.nominal} value={s.nominal}>{s.nominal}" {unitLabel}</option>)}
                </select>
                <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Branch (Tap)</label>
              <div className="relative">
                <select
                  value={availableSizes.find(s => Math.abs(getOd(s) - (params.branchDiameter ?? pipeSpecs.od)) < 0.02)?.nominal || availableSizes[0]?.nominal}
                  onChange={e => {
                    const size = availableSizes.find(s => s.nominal === e.target.value);
                    if (size) setParams({ ...params, branchDiameter: getOd(size) });
                  }}
                  className="w-full h-12 bg-slate-800 rounded-2xl px-4 pr-9 text-xs font-black text-white border border-white/5 outline-none appearance-none focus:border-orange-500 transition-colors"
                >
                  {availableSizes.map(s => <option key={s.nominal} value={s.nominal}>{s.nominal}" {unitLabel}</option>)}
                </select>
                <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              </div>
            </div>
          </div>

          <div className="p-4 bg-white/5 rounded-2xl border border-white/5 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="space-y-1">
              <label className="text-[7px] font-black text-slate-400 uppercase">Branch Angle</label>
              <div className="relative">
                <select
                  value={params.angle ?? 90}
                  onChange={e => setParams({ ...params, angle: parseInt(e.target.value, 10) })}
                  className="w-full bg-slate-800 rounded-lg px-2 py-1.5 pr-6 text-[10px] font-black text-white border border-white/10 outline-none appearance-none"
                >
                  {[90, 60, 45, 30].map(a => <option key={a} value={a}>{a}° {a === 90 ? 'Tee' : 'Lat'}</option>)}
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400 pointer-events-none" />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[7px] font-black text-slate-400 uppercase">Insulation</label>
              <div className="relative">
                <select
                  value={params.insulationThickness ?? 1.5}
                  onChange={e => setParams({ ...params, insulationThickness: parseFloat(e.target.value) })}
                  className="w-full bg-slate-800 p-2.5 pr-7 rounded-xl text-[11px] font-black text-white border border-white/10 appearance-none outline-none"
                >
                  {getInsulationThicknessOptions(params.insulationThickness ?? 1.5).map((v) => (
                    <option key={v} value={v}>
                      {formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none w-3.5 h-3.5" />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[7px] font-black text-slate-400 uppercase">Lap Size</label>
              <div className="relative">
                <select
                  value={params.lap ?? settings?.defaultLap ?? 1.5}
                  onChange={e => setParams({ ...params, lap: parseFloat(e.target.value) })}
                  className="w-full bg-slate-800 rounded-lg px-2 py-1.5 pr-6 text-[10px] font-black text-white border border-white/10 outline-none appearance-none"
                >
                  {getLapOptions(settings, params.lap ?? settings?.defaultLap ?? 1.5).map(v => (
                    <option key={v} value={v}>
                      {formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400 pointer-events-none" />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[7px] font-black text-slate-400 uppercase">Ordinates</label>
              <div className="relative">
                <select
                  value={params.ordinateCount || 12}
                  onChange={e => setParams({ ...params, ordinateCount: parseInt(e.target.value, 10) })}
                  className="w-full bg-slate-800 rounded-lg px-2 py-1.5 pr-6 text-[10px] font-black text-white border border-white/10 outline-none appearance-none"
                >
                  <option value={12}>12 Pt</option>
                  <option value={16}>16 Pt</option>
                  <option value={24}>24 Pt</option>
                  <option value={32}>32 Pt</option>
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400 pointer-events-none" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  },

  Renderer: ({ view, params, results, ordinates }) => {
    const mainOD = params.mainDiameter || 6.625;
    const branchOD = params.branchDiameter || 4.5;
    const insul = params.insulationThickness ?? 1.5;
    
    const fBranchOD = branchOD + (2 * insul);
    const fHeaderOD = mainOD + (2 * insul);
    
    const scale = 120 / Math.max(fHeaderOD, fBranchOD * 1.5, 12);
    const rM = (fHeaderOD / 2) * scale;
    const rB = (fBranchOD / 2) * scale;

    const ordCount = params.ordinateCount || 12;
    const quarter = ordCount / 4;

    if (view === DraftView.PROFILE) {
      const topArcY = -rM - 40; 
      
      return (
        <g transform="translate(0, 30)">
          <path d={`M ${-rM} 0 A ${rM} ${rM} 0 0 1 ${rM} 0`} fill="none" stroke={COLORS.HEADER} strokeWidth="2.5" />
          <line x1={0} y1={-rM - 20} x2={0} y2={10} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="10 5" />
          <line x1={-rM - 20} y1={0} x2={rM + 20} y2={0} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="10 5" />

          <path d={`M ${-rB} ${topArcY} A ${rB} ${rB} 0 0 1 ${rB} ${topArcY}`} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="1" strokeDasharray="4 2" />
          
          {ordinates.slice(0, quarter + 1).map((o, i) => {
            const x = rB * Math.sin(o.phi); 
            const yIntersect = -Math.sqrt(Math.max(0, rM * rM - x * x));
            // Profile: #1 is Top, #4 is Side
            const label = i + 1;
            
            return (
              <g key={o.index}>
                <line x1={x} y1={topArcY} x2={x} y2={yIntersect} stroke={COLORS.INTERSECT} strokeWidth="0.8" strokeDasharray="3 2" />
                <circle cx={x} cy={yIntersect} r="2" fill={COLORS.HEADER} stroke={COLORS.INTERSECT} />
                <text x={x} y={topArcY - 8} textAnchor="middle" fontSize="9" fill={COLORS.TEXT_ORANGE} fontWeight="black">{label}</text>
              </g>
            );
          })}
          
          <DraftLabel id="unifiedTee-lbl-1" x={0} y={28} text="Profile View" fontSize={10} color={COLORS.HEADER} textAnchor="middle" className="uppercase tracking-[0.2em]" />
          <DraftLabel id="unifiedTee-lbl-2" x={0} y={40} text={`Header OD ${fHeaderOD.toFixed(2)}" • Branch OD ${fBranchOD.toFixed(2)}"`} fontSize={7.5} color={COLORS.TEXT_CYAN} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.ELEVATION) {
      const angleDeg = Math.min(90, Math.max(30, params.angle ?? 90));
      const headerCenterY = 40;
      const planCenterY = -rM - 80;
      const headerRightX = Math.max(rB * 2.2, rM * 2.5);

      if (angleDeg < 90) {
        const rad = (angleDeg * Math.PI) / 180;
        const sinA = Math.sin(rad);
        const len = Math.max(rM * 2.1, 78);
        const dx = Math.cos(rad);
        const dy = -Math.sin(rad);
        const px = -dy;
        const py = dx;
        const topCx = dx * len;
        const topCy = dy * len;
        const xTopL = topCx - px * rB;
        const yTopL = topCy - py * rB;
        const xTopR = topCx + px * rB;
        const yTopR = topCy + py * rB;
        const safeRb = Math.min(rB, rM - 0.5);
        const divSteps = 6;
        const projPts = Array.from({ length: divSteps + 1 }).map((_, idx) => {
          const theta = (idx / divSteps) * Math.PI; // 0..PI across half-profile
          const u = -safeRb * Math.cos(theta);
          const z = safeRb * Math.sin(theta);
          const yInt = -Math.sqrt(Math.max(0, rM * rM - z * z));
          const t = (yInt - py * u) / Math.min(-0.15, dy);
          const ix = dx * t + px * u;
          const iy = yInt;
          // Semicircle profile point arched outward along (dx, dy)
          const profX = topCx + px * u + dx * z;
          const profY = topCy + py * u + dy * z;
          const baseX = topCx + px * u;
          const baseY = topCy + py * u;
          return { idx: idx + 1, ix, iy, profX, profY, baseX, baseY };
        });
        const saddleD = projPts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.ix.toFixed(1)} ${pt.iy.toFixed(1)}`).join(' ');
        return (
          <g transform={`translate(-18, ${headerCenterY})`}>
            <rect x={-headerRightX} y={-rM} width={headerRightX * 2.3} height={rM * 2} fill="rgba(148,163,184,0.08)" stroke={COLORS.HEADER} strokeWidth="2" />
            <line x1={-headerRightX - 10} y1={0} x2={headerRightX * 1.3 + 10} y2={0} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="8 4" />
            <line x1={xTopL} y1={yTopL} x2={projPts[0].ix} y2={projPts[0].iy} stroke={COLORS.HEADER} strokeWidth="2" />
            <line x1={xTopR} y1={yTopR} x2={projPts[projPts.length - 1].ix} y2={projPts[projPts.length - 1].iy} stroke={COLORS.HEADER} strokeWidth="2" />
            <line x1={xTopL} y1={yTopL} x2={xTopR} y2={yTopR} stroke={COLORS.HEADER} strokeWidth="1.5" />
            <path
              d={`M ${xTopL} ${yTopL} A ${rB} ${rB} 0 0 1 ${xTopR} ${yTopR}`}
              fill="none"
              stroke={COLORS.BRANCH_ARC}
              strokeWidth="2"
            />
            {projPts.map(pt => (
              <g key={`lat-proj-${pt.idx}`}>
                <line x1={pt.baseX} y1={pt.baseY} x2={pt.profX} y2={pt.profY} stroke={COLORS.BRANCH_ARC} strokeWidth="0.9" strokeDasharray="2 2" />
                <line x1={pt.baseX} y1={pt.baseY} x2={pt.ix} y2={pt.iy} stroke={COLORS.PROJECTION} strokeWidth="0.9" strokeDasharray="3 2" />
                <circle cx={pt.ix} cy={pt.iy} r="2" fill={COLORS.BRANCH_ARC} />
                <text x={pt.profX + dx * 8} y={pt.profY + dy * 8} fontSize="7.5" fill={COLORS.TEXT_ORANGE} fontWeight="bold" textAnchor="middle" alignmentBaseline="middle">
                  {pt.idx}
                </text>
              </g>
            ))}
            <path d={saddleD} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="2.8" />
            <line x1={0} y1={0} x2={topCx + dx * 18} y2={topCy + dy * 18} stroke={COLORS.PROJECTION} strokeWidth="1" strokeDasharray="6 3" />
            <DraftLabel id="unifiedTee-lbl-3" x={topCx * 0.45 + 26} y={topCy * 0.45 + 6} text={`${angleDeg}° LATERAL`} fontSize={9} color={COLORS.TEXT_ORANGE} />
            <DraftLabel id="unifiedTee-lbl-4" x={0} y={rM + 26} text={`${angleDeg}° Lateral Elevation & Profile`} fontSize={9} color={COLORS.DIM} textAnchor="middle" className="uppercase tracking-[0.2em]" />
          </g>
        );
      }

      return (
        <g transform="translate(0, 0)">
           {/* --- Top Plan View (Resectioned for 1-2-3-4-3-2-1) --- */}
           <g transform={`translate(0, ${planCenterY})`}>
              <path d={`M ${-rB} 0 A ${rB} ${rB} 0 0 1 ${rB} 0`} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="2" />
              <line x1={-rB - 15} y1={0} x2={rB + 15} y2={0} stroke={COLORS.AXIS} strokeWidth="1" />
              
              {ordinates.slice(0, quarter + 1).map((o, i) => {
                 const xRight = rB * Math.sin(o.phi); 
                 const xLeft = -xRight;
                 const yTop = -rB * Math.cos(o.phi);
                 
                 // Sequence: 1-2-3-4-3-2-1 from Left to Right
                 const label = (quarter + 1) - i;
                 
                 return (
                   <React.Fragment key={`plan-radial-${o.index}`}>
                      <line x1={0} y1={0} x2={xRight} y2={yTop} stroke={COLORS.BRANCH_ARC} strokeWidth="0.5" strokeDasharray="2 1" />
                      
                      <g>
                        <text 
                          x={xRight * 1.3} 
                          y={yTop * 1.3 - 5} 
                          textAnchor="middle" 
                          fontSize="9" 
                          fill={COLORS.TEXT_ORANGE} 
                          fontWeight="black"
                        >
                          {label}
                        </text>
                        <circle cx={xRight} cy={yTop} r="1.5" fill={COLORS.TEXT_ORANGE} />
                      </g>
                      
                      {xRight > 0.1 && (
                        <g>
                          <line x1={0} y1={0} x2={xLeft} y2={yTop} stroke={COLORS.BRANCH_ARC} strokeWidth="0.5" strokeDasharray="2 1" />
                          <text 
                            x={xLeft * 1.3} 
                            y={yTop * 1.3 - 5} 
                            textAnchor="middle" 
                            fontSize="9" 
                            fill={COLORS.TEXT_ORANGE} 
                            fontWeight="black"
                          >
                            {label}
                          </text>
                          <circle cx={xLeft} cy={yTop} r="1.5" fill={COLORS.TEXT_ORANGE} />
                        </g>
                      )}
                   </React.Fragment>
                 );
              })}
           </g>

           {/* --- Elevation Main View --- */}
           <g transform={`translate(0, ${headerCenterY})`}>
              <line x1={-headerRightX} y1={-rM} x2={headerRightX} y2={-rM} stroke={COLORS.HEADER} strokeWidth="2" />
              <line x1={-headerRightX} y1={rM} x2={headerRightX} y2={rM} stroke={COLORS.HEADER} strokeWidth="2" />
              <line x1={-headerRightX} y1={-rM} x2={-headerRightX} y2={rM} stroke={COLORS.HEADER} strokeWidth="2" />
              
              {/* Header Profile Arc on right, segmented with labels 1-4 projected at exact branch depths */}
              <path d={`M ${headerRightX} ${-rM} A ${rM} ${rM} 0 0 1 ${headerRightX} ${rM}`} fill="none" stroke={COLORS.HEADER} strokeWidth="2" />
              {Array.from({ length: quarter + 1 }).map((_, i) => {
                // Label 1 (i=0) is crown (z=0, x=±rB); Label 4 (i=quarter) is deepest point (z=rB, x=0)
                const planPhi = ((quarter - i) * 90 / quarter) * Math.PI / 180;
                const zDepth = Math.min(rM, rB * Math.cos(planPhi));
                const segX = headerRightX + zDepth;
                const segY = -Math.sqrt(Math.max(0, rM * rM - zDepth * zDepth));
                const xCorresponding = rB * Math.sin(planPhi);

                return (
                  <g key={`header-seg-${i}`}>
                    {/* Radial lines for header profile */}
                    <line x1={headerRightX} y1={0} x2={segX} y2={segY} stroke={COLORS.HEADER} strokeWidth="0.5" strokeDasharray="3 2" />

                    {/* JOIN HEADER AND BRANCH ORDINATES (1->1, 2->2, 3->3, 4->4) */}
                    <line x1={segX} y1={segY} x2={xCorresponding} y2={segY} stroke={COLORS.INTERSECT} strokeWidth="0.9" strokeDasharray="4 2" />
                    <line x1={segX} y1={segY} x2={-xCorresponding} y2={segY} stroke={COLORS.INTERSECT} strokeWidth="0.9" strokeDasharray="4 2" />

                    {/* Extended reference line */}
                    <line x1={-headerRightX} y1={segY} x2={-xCorresponding} y2={segY} stroke={COLORS.AXIS} strokeWidth="0.5" strokeDasharray="4 4" />

                    {/* Labels 1-4 on the header arc */}
                    <circle cx={segX} cy={segY} r="2.2" fill={COLORS.HEADER} stroke={COLORS.TEXT_ORANGE} strokeWidth="1.2" />
                    <DraftLabel id={`unifiedTee-lbl-5-${i}`} x={segX + (i === 0 ? 0 : 8)} y={segY + (i === 0 ? -10 : 3)} text={`${i + 1}`} fontSize={10} color={COLORS.TEXT_ORANGE} textAnchor={i === 0 ? "middle" : "start"} />
                  </g>
                );
              })}

              <line x1={headerRightX} y1={-rM} x2={headerRightX} y2={rM} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="4 2" />
              <line x1={-headerRightX - 20} y1={0} x2={headerRightX + rM + 25} y2={0} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="10 5" />

              {/* Branch Pipe Outer Lines */}
              <line x1={-rB} y1={planCenterY - headerCenterY} x2={-rB} y2={-rM} stroke={COLORS.HEADER} strokeWidth="2" />
              <line x1={rB} y1={planCenterY - headerCenterY} x2={rB} y2={-rM} stroke={COLORS.HEADER} strokeWidth="2" />

              {/* Vertical Projected Ordinates joining Plan and Elevation views */}
              {ordinates.slice(0, quarter + 1).map((o, i) => {
                 const x = rB * Math.sin(o.phi);
                 const zDepth = Math.min(rM, rB * Math.cos(o.phi));
                 const ySaddle = -Math.sqrt(Math.max(0, rM * rM - zDepth * zDepth));
                 const yPlanPoint = planCenterY - headerCenterY - (rB * Math.cos(o.phi));
                 const label = (quarter + 1) - i;

                 return (
                    <g key={`proj-extended-${o.index}`}>
                       {/* Vertical line from Plan Arc point down to exact Elevation Saddle intersection */}
                       <line x1={x} y1={yPlanPoint} x2={x} y2={ySaddle} stroke={COLORS.PROJECTION} strokeWidth="0.8" strokeDasharray="4 2" />
                       <circle cx={x} cy={ySaddle} r="2.5" fill={COLORS.HEADER} stroke={COLORS.PROJECTION} strokeWidth="1.5" />
                       <text x={x + 4} y={ySaddle - 4} fontSize="7" fill={COLORS.TEXT_CYAN} fontWeight="bold">{label}</text>

                       {x > 0.1 && (
                         <>
                           <line x1={-x} y1={yPlanPoint} x2={-x} y2={ySaddle} stroke={COLORS.PROJECTION} strokeWidth="0.8" strokeDasharray="4 2" />
                           <circle cx={-x} cy={ySaddle} r="2.5" fill={COLORS.HEADER} stroke={COLORS.PROJECTION} strokeWidth="1.5" />
                           <text x={-x - 8} y={ySaddle - 4} fontSize="7" fill={COLORS.TEXT_CYAN} fontWeight="bold">{label}</text>
                         </>
                       )}
                    </g>
                 );
              })}

              {/* Exact Saddle Intersection Curve (forms sharp 90° V-point at 4-4 when branch = header) */}
              <path
                d={
                  (() => {
                    let path = "";
                    for (let i = quarter; i >= 0; i--) {
                      const phi = ordinates[i].phi;
                      const x = -rB * Math.sin(phi);
                      const zDepth = Math.min(rM, rB * Math.cos(phi));
                      const y = -Math.sqrt(Math.max(0, rM * rM - zDepth * zDepth));
                      path += (path === "" ? `M ${x} ${y}` : ` L ${x} ${y}`);
                    }
                    for (let i = 1; i <= quarter; i++) {
                      const phi = ordinates[i].phi;
                      const x = rB * Math.sin(phi);
                      const zDepth = Math.min(rM, rB * Math.cos(phi));
                      const y = -Math.sqrt(Math.max(0, rM * rM - zDepth * zDepth));
                      path += ` L ${x} ${y}`;
                    }
                    return path;
                  })()
                }
                fill="none" stroke={COLORS.TEXT_ORANGE} strokeWidth="3"
              />
              <DraftLabel id="unifiedTee-lbl-6" x={0} y={rM + 25} text="Elevation View" fontSize={10} color={COLORS.HEADER} textAnchor="middle" className="uppercase tracking-[0.2em]" />
           </g>
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      const circWidth = 260; 
      const maxH = Math.max(...ordinates.map(o => o.value)) || 1;
      const plotScale = 80 / (maxH || 1); 
      const boxTop = -60;
      const boxBottom = 60;
      
      const fullStretchout = parseFloat(results.find(r => r.label === 'Total Stretchout')?.value || "10");
      const lapVal = Math.max(0, params.lap ?? 1.5);
      
      const effectiveCirc = fullStretchout - lapVal;
      const pxPerInch = circWidth / fullStretchout;
      const circPx = effectiveCirc * pxPerInch;
      const lapPx = lapVal * pxPerInch;

      return (
        <g transform="translate(0, -18)">
          <rect x={-circWidth/2} y={boxTop} width={circWidth} height={120} fill={COLORS.SHEET} stroke={COLORS.HEADER} strokeWidth="1.5" />
          <rect 
             x={circWidth/2 - lapPx} 
             y={boxTop} 
             width={lapPx} 
             height={120} 
             fill="url(#gridPattern)" 
             opacity="0.3"
          />
          <line x1={circWidth/2 - lapPx} y1={boxTop} x2={circWidth/2 - lapPx} y2={boxBottom} stroke={COLORS.HEADER} strokeWidth="1" strokeDasharray="4 2" />

          {lapPx > 1 && (
            <DraftLabel id="unifiedTee-lbl-lap" x={circWidth/2 - lapPx/2} y={boxTop + 14} text="LAP" fontSize={7.5} color={COLORS.TEXT_ORANGE} textAnchor="middle" />
          )}

          {ordinates.map((o, i) => {
            const x = (i / (ordinates.length - 1)) * circPx - circWidth/2;
            const y = boxBottom - (o.value * plotScale);
            
            const cycle = i % ordCount;
            let displayLabel;
            if (cycle <= quarter) displayLabel = cycle + 1;
            else if (cycle <= quarter * 2) displayLabel = (quarter * 2 - cycle) + 1;
            else if (cycle <= quarter * 3) displayLabel = (cycle - quarter * 2) + 1;
            else displayLabel = (ordCount - cycle) + 1;

            return (
               <g key={i}>
                 <line x1={x} y1={boxTop} x2={x} y2={boxBottom} stroke={COLORS.PROJECTION} strokeWidth="0.7" opacity={0.55} />
                 <line x1={x - 3} y1={y} x2={x + 3} y2={y} stroke={COLORS.TEXT_ORANGE} strokeWidth="1.8" />
                 <text x={x} y={boxTop - 8} textAnchor="middle" fontSize="8" fill={COLORS.TEXT_CYAN} fontWeight="bold">{displayLabel}</text>
                 <text x={x} y={boxBottom + 10} textAnchor="middle" fontSize="7.5" fill={COLORS.TEXT_CYAN} fontWeight="bold">{displayLabel}</text>
               </g>
            );
          })}

          <path 
            d={ordinates.reduce((acc, o, i) => {
              const x = (i / (ordinates.length - 1)) * circPx - circWidth/2;
              const y = boxBottom - (o.value * plotScale);
              return acc + (i === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`);
            }, "")} 
            fill="none" stroke={COLORS.TEXT_ORANGE} strokeWidth="3" filter="url(#glow)"
          />

          <DimensionLine id="unifiedTee-dim-stretch" x1={-circWidth/2} y1={boxBottom + 20} x2={circWidth/2 - lapPx} y2={boxBottom + 20} label={`π·D: ${effectiveCirc.toFixed(2)}"`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="unifiedTee-lbl-7" x={0} y={boxBottom + 33} text={`LINE OF STRETCHOUT • TOTAL ${fullStretchout}" (W/ LAP)`} fontSize={7.2} color={COLORS.DIM} textAnchor="middle" />

          {/* Header Opening Cutout (FIG. 99 — Opening in Main Pipe) */}
          {(() => {
            const angDeg = Math.min(90, Math.max(30, params.angle ?? 90));
            const angRad = (angDeg * Math.PI) / 180;
            const sinA = Math.sin(angRad);
            const cotA = Math.cos(angRad) / sinA;
            const mainR = fHeaderOD / 2;
            const brR = Math.min(fBranchOD / 2, mainR - 0.001);
            const steps = 24;
            const rawPts = Array.from({ length: steps + 1 }).map((_, k) => {
              const phi = (k / steps) * Math.PI * 2;
              const z = brR * Math.sin(phi);
              const u = brR * Math.cos(phi);
              // Circumferential arc distance around header surface
              const arcY = mainR * Math.asin(Math.max(-1, Math.min(1, z / mainR)));
              // Axial distance along header pipe
              const ySurf = Math.sqrt(Math.max(0, mainR * mainR - z * z));
              const axialX = (u / sinA) + ((mainR - ySurf) * cotA);
              return { x: axialX, y: arcY };
            });
            const minX = Math.min(...rawPts.map(p => p.x));
            const maxX = Math.max(...rawPts.map(p => p.x));
            const minY = Math.min(...rawPts.map(p => p.y));
            const maxY = Math.max(...rawPts.map(p => p.y));
            const openLen = Math.max(0.1, maxX - minX);
            const openArcW = Math.max(0.1, maxY - minY);
            const cxRaw = (minX + maxX) / 2;
            const scOpen = Math.min(108 / openLen, 42 / openArcW);
            const cyOpen = boxBottom + 66;
            const dOpen = rawPts
              .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${((p.x - cxRaw) * scOpen).toFixed(1)} ${(cyOpen + p.y * scOpen).toFixed(1)}`)
              .join(' ') + ' Z';
            const halfW = (openLen / 2) * scOpen;
            const halfH = (openArcW / 2) * scOpen;
            return (
              <g>
                <line x1={-halfW - 14} y1={cyOpen} x2={halfW + 14} y2={cyOpen} stroke={COLORS.AXIS} strokeWidth="0.7" strokeDasharray="5 3" />
                <line x1={0} y1={cyOpen - halfH - 8} x2={0} y2={cyOpen + halfH + 8} stroke={COLORS.AXIS} strokeWidth="0.7" strokeDasharray="5 3" />
                <path d={dOpen} fill="rgba(56,189,248,0.12)" stroke={COLORS.TEXT_CYAN} strokeWidth="2.2" />
                {rawPts.filter((_, idx) => idx % 3 === 0 && idx < steps).map((p, idx) => (
                  <circle key={`op-${idx}`} cx={(p.x - cxRaw) * scOpen} cy={cyOpen + p.y * scOpen} r="1.6" fill={COLORS.TEXT_ORANGE} />
                ))}
                <DraftLabel
                  id="unifiedTee-lbl-opening"
                  x={0}
                  y={cyOpen + halfH + 14}
                  text={`OPENING IN PIPE • L ${openLen.toFixed(2)}" × ARC W ${openArcW.toFixed(2)}"`}
                  fontSize={7}
                  color={COLORS.TEXT_CYAN}
                  textAnchor="middle"
                />
              </g>
            );
          })()}
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const angDeg = Math.min(90, Math.max(30, params.angle ?? 90));
      const angRad = (angDeg * Math.PI) / 180;
      const Rm = fHeaderOD / 2;
      const Rb = Math.min(fBranchOD / 2, Rm);
      const halfL = Math.max(Rm * 2.6, fBranchOD * 1.6);
      const branchLen = Math.max(Rm * 2.2, 8);
      const hLeft = circleYZ(-halfL, 0, 0, Rm, 24);
      const hMid = circleYZ(0, 0, 0, Rm, 24);
      const hRight = circleYZ(halfL, 0, 0, Rm, 24);

      const dx = Math.cos(angRad);
      const dy = Math.sin(angRad);
      const px = -dy;
      const py = dx;

      const bTop: Vec3[] = [];
      const bSaddle: Vec3[] = [];
      const segs = 24;
      for (let i = 0; i < segs; i++) {
        const phi = (i / segs) * Math.PI * 2;
        const u = Rb * Math.cos(phi);
        const z = Rb * Math.sin(phi);
        // Point on top ring of branch
        bTop.push([dx * branchLen + px * u, dy * branchLen + py * u, z]);
        // Exact intersection with header cylinder y^2 + z^2 = Rm^2
        const yInt = Math.sqrt(Math.max(0, Rm * Rm - z * z));
        // Along branch line: y = dy*t + py*u = yInt => t = (yInt - py*u)/dy
        const t = (yInt - py * u) / Math.max(0.15, dy);
        bSaddle.push([dx * t + px * u, yInt, z]);
      }

      const rawLines: { pts3: Vec3[]; closed?: boolean; stroke: string; strokeWidth?: number; dash?: string; opacity?: number }[] = [
        { pts3: hLeft, closed: true, stroke: COLORS.HEADER, strokeWidth: 1.6 },
        { pts3: hMid, closed: true, stroke: COLORS.HEADER, strokeWidth: 0.8, dash: '3 2', opacity: 0.45 },
        { pts3: hRight, closed: true, stroke: COLORS.HEADER, strokeWidth: 1.6 },
        { pts3: bTop, closed: true, stroke: COLORS.BRANCH_ARC, strokeWidth: 1.8 },
        { pts3: bSaddle, closed: true, stroke: COLORS.TEXT_ORANGE, strokeWidth: 2.2 },
      ];
      for (let i = 0; i < 8; i++) {
        const idx = i * 3;
        rawLines.push({ pts3: [hLeft[idx], hRight[idx]], stroke: COLORS.HEADER, strokeWidth: 0.85, opacity: 0.65 });
        rawLines.push({ pts3: [bTop[idx], bSaddle[idx]], stroke: COLORS.PROJECTION, strokeWidth: 0.9, opacity: 0.75 });
      }
      return (
        <Wireframe3D
          rawLines={rawLines}
          title={`3D ${angDeg}° ${angDeg === 90 ? 'Saddle Tee' : 'Lateral'} Wireframe`}
          subtitle={`Header OD ${fHeaderOD.toFixed(2)}" • Branch OD ${fBranchOD.toFixed(2)}" • Insul ${insul.toFixed(1)}"`}
        />
      );
    }

    return null;
  }
};
