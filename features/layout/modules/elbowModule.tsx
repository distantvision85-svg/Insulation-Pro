
import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { DraftView } from '../../../types';
import { MetalSheet, FabLine, ProjectionLine, DimensionLine, CenterPunch } from '../DraftingPrimitives';
import { DRAFTING_DATABASE } from '../DraftingDatabase';
import { PIPE_SIZES } from '../../../constants';
import { Ruler, ChevronDown, Layers, Box } from 'lucide-react';

const COLORS = {
  HEADER: "#475569",     
  BRANCH_ARC: "#f97316", 
  INTERSECT: "#f43f5e",  
  PROJECTION: "#06b6d4", 
  TEXT_ORANGE: "#f97316",
  TEXT_CYAN: "#06b6d4",
  DIM: "#94a3b8",
  PIPE_CORE: "#334155",
  AXIS: "rgba(255, 255, 255, 0.25)",
};

const PI_FIELD = 3.14159;

export const ElbowModule: LayoutModule = {
  type: 'gored-elbow',
  label: 'Industrial Gored Elbow',
  procedure: DRAFTING_DATABASE['gored-elbow'],

  calculate: (params) => {
    const npsOD = params.mainDiameter || 6.625;
    const insulThick = params.insulationThickness || 1.5;
    const finishedOD = npsOD + (2 * insulThick);
    const pipeRadius = finishedOD / 2;
    
    const angle = params.angle || 90;
    const nPieces = params.numPieces || 4;
    // Standard Long Radius CLR is 1.5 * Nominal Pipe Size (approximation for insulation fits)
    const clr = params.radius || (npsOD * 1.5); 
    const lap = params.lap || 2.0;
    const bead = params.beadCrimpAllowance || 0.5;

    // Miter Logic:
    // A standard N-piece elbow has (N-1) "joints" or units of turn.
    // End pieces are 1 unit (half gore). Center pieces are 2 units (full gore).
    // Total Units = 2 * 0.5 + (N - 2) * 1 = 1 + N - 2 = N - 1.
    // Unit Angle (Miter Angle) = Total Angle / (2 * (N - 1))
    const miterAngleDeg = angle / (2 * (nPieces - 1));
    const miterAngleRad = miterAngleDeg * Math.PI / 180;
    const tanMiter = Math.tan(miterAngleRad);

    const circumference = finishedOD * PI_FIELD;
    const ordCount = params.ordinateCount || 24;
    
    // Pattern Ordinates for a FULL GORE (Middle Piece)
    // The width of the gore varies sinusoidally around the pipe.
    // Width at angle phi = 2 * (CLR + r*cos(phi)) * tan(alpha)
    // We calculate the FULL WIDTH of the gore strip at each ordinate.
    
    const centerlineWidth = 2 * clr * tanMiter;
    const ordinates = [];

    // Generate ordinates starting from HEEL (0 degrees) -> SIDE (90) -> THROAT (180) -> SIDE (270) -> HEEL (360)
    for (let i = 0; i <= ordCount; i++) {
      const phiDeg = (i * 360 / ordCount);
      const phiRad = phiDeg * Math.PI / 180;
      
      // Calculate deviation from centerline width
      // Cosine gives 1 at 0 (Heel) and -1 at 180 (Throat)
      // Deviation is positive at Heel, negative at Throat.
      const deviation = 2 * pipeRadius * Math.cos(phiRad) * tanMiter;
      const fullWidth = centerlineWidth + deviation;

      ordinates.push({ 
        index: i, 
        label: phiDeg.toFixed(0), 
        value: fullWidth + bead, // Add bead allowance to the total width (usually one side)
        phi: phiRad 
      });
    }

    const heelWidth = ordinates[0].value;
    const throatWidth = ordinates[ordCount / 2].value;

    return {
      results: [
        { label: 'Elbow Centerline Rad', value: clr.toFixed(3), unit: 'in' },
        { label: 'Full Gore Heel', value: heelWidth.toFixed(3), unit: 'in' },
        { label: 'Full Gore Throat', value: throatWidth.toFixed(3), unit: 'in' },
        { label: 'Miter Angle', value: miterAngleDeg.toFixed(2), unit: 'deg' },
        { label: 'Stretchout (+Lap)', value: (circumference + lap).toFixed(3), unit: 'in' }
      ],
      ordinates,
      validation: { isFeasible: clr > pipeRadius, metrics: [] }
    };
  },

  Inputs: ({ params, setParams, pipeSpecs, onPipeSpecsChange }) => (
    <div className="space-y-3 pb-24 animate-in fade-in duration-500">
      <div className="bg-slate-900/80 backdrop-blur-md rounded-[32px] p-5 border border-white/5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <Ruler className="w-3 h-3 text-indigo-400" />
            <span className="text-[9px] font-black text-white uppercase tracking-widest">Sweep Geometry</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Pipe Size</label>
            <div className="relative">
              <select 
                value={pipeSpecs.nominal} 
                onChange={e => onPipeSpecsChange({ nominal: e.target.value })} 
                className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[10px] font-black text-white border border-white/5 outline-none appearance-none focus:border-indigo-500"
              >
                {PIPE_SIZES.filter(s => s.ips > 0).map(s => <option key={s.nominal} value={s.nominal}>{s.nominal}" NPS</option>)}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-500 pointer-events-none" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Gore Count</label>
            <select 
              value={params.numPieces || 4} 
              onChange={e => setParams({...params, numPieces: parseInt(e.target.value)})} 
              className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[10px] font-black text-white border border-white/5 outline-none"
            >
              {[2, 3, 4, 5, 6, 7, 8].map(v => <option key={v} value={v}>{v} Pieces</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="space-y-1">
            <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Total Angle</label>
            <select value={params.angle || 90} onChange={e => setParams({...params, angle: parseInt(e.target.value)})} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[10px] font-black text-white border border-white/5 outline-none">
              {[30, 45, 60, 90].map(v => <option key={v} value={v}>{v}°</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Insulation</label>
            <select value={params.insulationThickness || 1.5} onChange={e => setParams({...params, insulationThickness: parseFloat(e.target.value)})} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[10px] font-black text-white border border-white/5 outline-none">
              {[1, 1.5, 2, 2.5, 3].map(v => <option key={v} value={v}>{v.toFixed(1)}"</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Radius</label>
             <select value={params.radius ? 'Custom' : 'LR'} onChange={e => {
               const isLR = e.target.value === 'LR';
               const od = params.mainDiameter || 6.625;
               setParams({...params, radius: isLR ? od * 1.5 : od * 1.0 });
             }} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[10px] font-black text-white border border-white/5 outline-none">
               <option value="LR">Long (1.5)</option>
               <option value="SR">Short (1.0)</option>
             </select>
          </div>
        </div>
      </div>
    </div>
  ),

  Renderer: ({ view, params, ordinates }) => {
    const npsOD = params.mainDiameter || 6.625;
    const insul = params.insulationThickness || 1.5;
    const finishedOD = npsOD + (2 * insul);
    const pipeR = finishedOD / 2;
    const clr = params.radius || (npsOD * 1.5);
    const numPieces = params.numPieces || 4;
    const totalAngle = params.angle || 90;

    const boundingBox = clr + pipeR + 20;
    const scale = 110 / boundingBox;

    const miterAngle = totalAngle / (2 * (numPieces - 1));
    
    // Geometry Helpers for Elevation
    const rIn = (clr - pipeR) * scale;
    const rOut = (clr + pipeR) * scale;
    const rCenter = clr * scale;
    
    // Calculate Boundaries for Elevation segments
    const boundaries = [0];
    let accum = miterAngle; 
    boundaries.push(accum);
    for(let i=1; i<numPieces-1; i++){
      accum += (miterAngle * 2);
      boundaries.push(accum);
    }
    boundaries.push(totalAngle);

    if (view === DraftView.ELEVATION) {
      return (
        <g transform={`translate(${-rCenter/2}, ${rCenter/2})`}>
          <line x1={0} y1={0} x2={rOut + 20} y2={0} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="10 5" />
          <line x1={0} y1={0} x2={0} y2={-rOut - 20} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="10 5" />
          
          {Array.from({length: numPieces}).map((_, i) => {
            const startAng = (i === 0) ? 0 : boundaries[i-1];
            const endAng = boundaries[i];
            
            const startRad = startAng * Math.PI / 180;
            const endRad = endAng * Math.PI / 180;

            const p1 = { x: rIn * Math.cos(startRad), y: -rIn * Math.sin(startRad) };
            const p2 = { x: rOut * Math.cos(startRad), y: -rOut * Math.sin(startRad) };
            const p3 = { x: rOut * Math.cos(endRad), y: -rOut * Math.sin(endRad) };
            const p4 = { x: rIn * Math.cos(endRad), y: -rIn * Math.sin(endRad) };
            
            const isCenter = i > 0 && i < numPieces - 1;

            return (
              <g key={i}>
                <path 
                  d={`M ${p1.x} ${p1.y} L ${p2.x} ${p2.y} L ${p3.x} ${p3.y} L ${p4.x} ${p4.y} Z`} 
                  fill={isCenter ? "rgba(249, 115, 22, 0.1)" : "rgba(71, 85, 105, 0.2)"}
                  stroke={isCenter ? COLORS.BRANCH_ARC : COLORS.HEADER}
                  strokeWidth="1.5"
                />
                {isCenter && (
                   <CenterPunch x={(p1.x+p3.x)/2} y={(p1.y+p3.y)/2} color={COLORS.TEXT_ORANGE} />
                )}
              </g>
            );
          })}
          
          <text x={rIn/2} y={-rIn/2} fontSize="12" fill={COLORS.TEXT_ORANGE} fontWeight="black" transform={`rotate(-${totalAngle/2})`}>{numPieces}-PC GORED ELBOW</text>
        </g>
      );
    }

    if (view === DraftView.PROFILE) {
      const sR = pipeR * scale * 1.5;
      return (
         <g transform="translate(0, 0)">
            <circle cx={0} cy={0} r={sR} fill="none" stroke={COLORS.HEADER} strokeWidth="2" />
            <line x1={-sR-20} y1={0} x2={sR+20} y2={0} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="10 5" />
            <line x1={0} y1={-sR-20} x2={0} y2={sR+20} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="10 5" />
            {ordinates.map((o, i) => {
               if(i % 6 !== 0) return null; // Show fewer lines for clarity
               const px = sR * Math.cos(o.phi);
               const py = sR * Math.sin(o.phi);
               return (
                  <g key={i}>
                     <line x1={0} y1={0} x2={px} y2={py} stroke={COLORS.PROJECTION} strokeWidth="0.5" />
                     <text x={px*1.2} y={py*1.2} fontSize="8" fill={COLORS.TEXT_CYAN} textAnchor="middle" alignmentBaseline="middle">{o.label}°</text>
                  </g>
               )
            })}
            <text x={0} y={sR + 30} textAnchor="middle" fontSize="10" fill={COLORS.HEADER} fontWeight="black" className="uppercase tracking-[0.2em]">Profile View</text>
         </g>
      )
    }

    if (view === DraftView.PATTERN) {
      const circWidth = 260;
      const sheetHeight = 150;
      // We are plotting the Full Center Gore.
      const maxVal = Math.max(...ordinates.map(o => o.value));
      const pScale = (sheetHeight * 0.7) / maxVal; 

      return (
        <g transform="translate(0, 50)">
          {/* Sheet Background */}
          <MetalSheet d={`M ${-circWidth/2} ${-sheetHeight/2} L ${circWidth/2} ${-sheetHeight/2} L ${circWidth/2} ${sheetHeight/2} L ${-circWidth/2} ${sheetHeight/2} Z`} />
          
          {/* Vertical Grid lines for Heel/Throat/Heel */}
          {[-circWidth/2, 0, circWidth/2].map(x => (
             <line key={x} x1={x} y1={-sheetHeight/2} x2={x} y2={sheetHeight/2} stroke={COLORS.AXIS} strokeWidth="0.5" />
          ))}

          {/* Top Curve */}
          <path 
            d={ordinates.reduce((acc, o, i) => {
              const x = (i / (ordinates.length - 1)) * circWidth - circWidth/2;
              const h = o.value * pScale; 
              const yTop = -h / 2;
              return acc + (i === 0 ? `M ${x} ${yTop}` : ` L ${x} ${yTop}`);
            }, "")} 
            fill="none" stroke={COLORS.INTERSECT} strokeWidth="3" filter="url(#glow)"
          />
          {/* Bottom Curve */}
          <path 
            d={ordinates.reduce((acc, o, i) => {
              const x = (i / (ordinates.length - 1)) * circWidth - circWidth/2;
              const h = o.value * pScale; 
              const yBot = h / 2;
              return acc + (i === 0 ? `M ${x} ${yBot}` : ` L ${x} ${yBot}`);
            }, "")} 
            fill="none" stroke={COLORS.INTERSECT} strokeWidth="3" filter="url(#glow)"
          />

          <text x={0} y={sheetHeight/2 + 20} textAnchor="middle" fontSize="10" fill={COLORS.TEXT_ORANGE} fontWeight="black" className="uppercase tracking-[0.2em]">Full Gore Pattern (Heel-Throat-Heel)</text>
          
          <text x={-circWidth/2} y={-sheetHeight/2 - 10} fontSize="8" fill={COLORS.DIM} textAnchor="middle">HEEL (0°)</text>
          <text x={0} y={-sheetHeight/2 - 10} fontSize="8" fill={COLORS.DIM} textAnchor="middle">THROAT (180°)</text>
          <text x={circWidth/2} y={-sheetHeight/2 - 10} fontSize="8" fill={COLORS.DIM} textAnchor="middle">HEEL (360°)</text>

        </g>
      );
    }

    if (view === DraftView.GHOST) {
        return (
            <g transform="translate(0,20)">
               <ellipse cx="0" cy="0" rx="60" ry="20" fill="none" stroke={COLORS.HEADER} strokeWidth="1" />
               <ellipse cx="0" cy="-40" rx="60" ry="20" fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="2" />
               <line x1="-60" y1="0" x2="-60" y2="-40" stroke={COLORS.HEADER} strokeWidth="1" />
               <line x1="60" y1="0" x2="60" y2="-40" stroke={COLORS.HEADER} strokeWidth="1" />
               <text x="0" y="30" textAnchor="middle" fontSize="8" fill={COLORS.DIM}>WIREFRAME</text>
            </g>
        )
    }

    return null;
  }
};
