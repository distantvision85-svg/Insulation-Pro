import React, { createContext, useContext } from 'react';
import { Vec3, OrbitAngles, DEFAULT_ORBIT, buildWireframeScene, ptsToPath } from '../../utils/wireframe3d';

export const WireframeOrbitContext = createContext<OrbitAngles>(DEFAULT_ORBIT);

export const DraftingDefs: React.FC = () => (
  <defs>
    <linearGradient id="metalGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stopColor="#1e293b" />
      <stop offset="50%" stopColor="#334155" />
      <stop offset="100%" stopColor="#1e293b" />
    </linearGradient>
    
    <pattern id="gridPattern" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="0.8"/>
      <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="0.4"/>
    </pattern>

    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="1" result="blur" />
      <feComposite in="SourceGraphic" in2="blur" operator="over" />
    </filter>

    <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="10" refY="3.5" orient="auto">
      <polygon points="0 0, 10 3.5, 0 7" fill="#475569" />
    </marker>
    <marker id="arrowhead-rev" markerWidth="10" markerHeight="7" refX="0" refY="3.5" orient="auto">
      <polygon points="10 0, 0 3.5, 10 7" fill="#475569" />
    </marker>
  </defs>
);

export const DimensionLine: React.FC<{ 
  x1: number; 
  y1: number; 
  x2: number; 
  y2: number; 
  label: string; 
  color?: string; 
  fontSize?: number;
  showTicks?: boolean;
}> = ({ x1, y1, x2, y2, label, color = "#64748b", fontSize = 6, showTicks = true }) => {
  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2;
  const angle = Math.atan2(y2 - y1, x2 - x1) * (180 / Math.PI);

  return (
    <g className="dimension group">
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth="0.5" markerStart="url(#arrowhead-rev)" markerEnd="url(#arrowhead)" />
      {showTicks && (
        <g opacity="0.4">
          <line x1={x1} y1={y1 - 5} x2={x1} y2={y1 + 5} stroke={color} strokeWidth="0.5" transform={`rotate(${angle}, ${x1}, ${y1})`} />
          <line x1={x2} y1={y2 - 5} x2={x2} y2={y2 + 5} stroke={color} strokeWidth="0.5" transform={`rotate(${angle}, ${x2}, ${y2})`} />
        </g>
      )}
      <g transform={`translate(${midX}, ${midY})`}>
         <rect x="-22" y="-6" width="44" height="12" fill="#020617" rx="2" />
         <text y="3" textAnchor="middle" fontSize={fontSize} fill={color} fontWeight="900" className="select-none tracking-tight">
           {label}
         </text>
      </g>
    </g>
  );
};

export const FabLine: React.FC<{
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  type: 'bead' | 'crimp' | 'lap' | 'cut';
  label?: string;
}> = ({ x1, y1, x2, y2, type, label }) => {
  const styles = {
    bead: { stroke: "#10b981", dash: "4 2", width: "1" },
    crimp: { stroke: "#f97316", dash: "2 2", width: "1" },
    lap: { stroke: "#3b82f6", dash: "6 3", width: "1" },
    cut: { stroke: "#f43f5e", dash: "none", width: "1.5" }
  };
  const s = styles[type];
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={s.stroke} strokeWidth={s.width} strokeDasharray={s.dash} />
      {label && (
        <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 4} fontSize="4" fill={s.stroke} fontWeight="black" textAnchor="middle" className="uppercase tracking-widest">
          {label}
        </text>
      )}
    </g>
  );
};

export const CoordinateLabel: React.FC<{ x: number, y: number, label: string, color?: string }> = ({ x, y, label, color = "white" }) => (
  <g transform={`translate(${x}, ${y})`}>
    <text y="-8" textAnchor="middle" fontSize="5" fontWeight="black" fill={color} className="select-none opacity-80 uppercase tracking-tighter">
      Pt.{label}
    </text>
  </g>
);

export const CenterPunch: React.FC<{ x: number, y: number, label?: string, color?: string }> = ({ x, y, label, color = "#06b6d4" }) => (
  <g transform={`translate(${x}, ${y})`}>
    <circle r="1.5" fill={color} filter="url(#glow)" />
    <circle r="0.5" fill="#ffffff" />
    {label && <CoordinateLabel x={0} y={0} label={label} color={color} />}
  </g>
);

export const ProjectionLine: React.FC<{ x1: number, y1: number, x2: number, y2: number, type?: 'ghost' | 'axis' | 'ray' | 'miter' }> = ({ x1, y1, x2, y2, type = 'ghost' }) => {
  const styles = {
    ghost: { stroke: "rgba(255, 255, 255, 0.04)", dash: "2 2", width: "0.3" },
    axis: { stroke: "rgba(255, 255, 255, 0.15)", dash: "12 4 1 4", width: "0.6" },
    ray: { stroke: "rgba(6, 182, 212, 0.12)", dash: "3 1", width: "0.4" },
    miter: { stroke: "#f43f5e", dash: "none", width: "1.2" }
  };
  const s = styles[type];
  return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={s.stroke} strokeWidth={s.width} strokeDasharray={s.dash} />;
};

export const MetalSheet: React.FC<{ d: string, className?: string, fill?: string, stroke?: string }> = ({ 
  d, 
  className = "", 
  fill = "rgba(6,182,212,0.02)", 
  stroke = "rgba(255,255,255,0.15)" 
}) => (
  <path 
    d={d} 
    fill={fill} 
    stroke={stroke} 
    strokeWidth="0.8" 
    className={`transition-all duration-700 ${className}`}
  />
);


export const Wireframe3D: React.FC<{
  rawLines: { pts3: Vec3[]; closed?: boolean; stroke: string; strokeWidth?: number; dash?: string; opacity?: number }[];
  title: string;
  subtitle?: string;
}> = ({ rawLines, title, subtitle }) => {
  const orbit = useContext(WireframeOrbitContext);
  const { lines, height } = buildWireframeScene(rawLines, 210, 175, orbit);
  return (
    <g transform="translate(0, -10)">
      {lines.map((l, idx) => (
        <path
          key={idx}
          d={ptsToPath(l.pts, l.closed)}
          fill="none"
          stroke={l.stroke}
          strokeWidth={l.strokeWidth ?? 1.2}
          strokeDasharray={l.dash}
          opacity={l.opacity ?? 0.9}
        />
      ))}
      <text x={0} y={height / 2 + 16} textAnchor="middle" fontSize="9" fill="#f97316" fontWeight="black" className="uppercase tracking-[0.2em]">
        {title}
      </text>
      {subtitle && (
        <text x={0} y={height / 2 + 28} textAnchor="middle" fontSize="7.5" fill="#94a3b8" fontWeight="bold">
          {subtitle}
        </text>
      )}
    </g>
  );
};
