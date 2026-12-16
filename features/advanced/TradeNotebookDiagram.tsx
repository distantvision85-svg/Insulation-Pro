import ZoomableSvgBox from '../../components/ZoomableSvgBox';
import React from 'react';
import { TradeNotebookDiagramId } from '../../utils/tradeNotebooks';

interface TradeNotebookDiagramProps {
  diagramId: TradeNotebookDiagramId;
}

const TradeNotebookDiagramInner: React.FC<TradeNotebookDiagramProps> = ({ diagramId }) => {
  if (diagramId === 'elbow-gore') {
    return (
      <svg viewBox="0 0 360 150" className="w-full h-full">
        <defs>
          <pattern id="grid-elbow" width="15" height="15" patternUnits="userSpaceOnUse">
            <path d="M 15 0 L 0 0 0 15" fill="none" stroke="#1e293b" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="360" height="150" fill="url(#grid-elbow)" />
        {/* 4-piece 90° elbow elevation */}
        <path d="M 35 125 L 35 90 L 65 90 L 65 125 Z" fill="none" stroke="#818cf8" strokeWidth="1.6" />
        <path d="M 35 90 L 56 56 L 82 74 L 65 90" fill="none" stroke="#818cf8" strokeWidth="1.6" />
        <path d="M 56 56 L 95 35 L 106 64 L 82 74" fill="none" stroke="#818cf8" strokeWidth="1.6" />
        <path d="M 95 35 L 135 35 L 135 64 L 106 64" fill="none" stroke="#818cf8" strokeWidth="1.6" />
        {/* Miter lines */}
        <line x1="35" y1="90" x2="65" y2="90" stroke="#fbbf24" strokeWidth="1.2" strokeDasharray="3,2" />
        <line x1="56" y1="56" x2="82" y2="74" stroke="#fbbf24" strokeWidth="1.2" strokeDasharray="3,2" />
        <line x1="95" y1="35" x2="106" y2="64" stroke="#fbbf24" strokeWidth="1.2" strokeDasharray="3,2" />
        <text x="16" y="112" fill="#94a3b8" fontSize="8" fontWeight="700">15°</text>
        <text x="26" y="68" fill="#94a3b8" fontSize="8" fontWeight="700">30°</text>
        <text x="68" y="34" fill="#94a3b8" fontSize="8" fontWeight="700">30°</text>
        <text x="140" y="52" fill="#94a3b8" fontSize="8" fontWeight="700">15°</text>

        {/* Stretch-out gore pattern */}
        <path
          d="M 185 110 L 185 78 Q 225 46 265 78 Q 305 110 345 78 L 345 110 Z"
          fill="#6366f1"
          fillOpacity="0.14"
          stroke="#38bdf8"
          strokeWidth="1.6"
        />
        <line x1="185" y1="118" x2="345" y2="118" stroke="#fbbf24" strokeWidth="1" />
        <text x="220" y="131" fill="#fbbf24" fontSize="8" fontWeight="700">
          STRETCH-OUT = π × OD + 1.5" LAP
        </text>
        <text x="224" y="42" fill="#38bdf8" fontSize="8" fontWeight="700">
          12-STATION GORE CURVE
        </text>
      </svg>
    );
  }

  if (diagramId === 'triangulation') {
    return (
      <svg viewBox="0 0 360 150" className="w-full h-full">
        <defs>
          <pattern id="grid-tri" width="15" height="15" patternUnits="userSpaceOnUse">
            <path d="M 15 0 L 0 0 0 15" fill="none" stroke="#1e293b" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="360" height="150" fill="url(#grid-tri)" />
        {/* True length right triangle */}
        <line x1="35" y1="120" x2="35" y2="30" stroke="#818cf8" strokeWidth="2" />
        <line x1="35" y1="120" x2="145" y2="120" stroke="#38bdf8" strokeWidth="2" />
        <line x1="35" y1="30" x2="145" y2="120" stroke="#fbbf24" strokeWidth="2" />
        <rect x="35" y="110" width="10" height="10" fill="none" stroke="#64748b" strokeWidth="1" />
        <text x="16" y="78" fill="#818cf8" fontSize="9" fontWeight="700">H</text>
        <text x="82" y="134" fill="#38bdf8" fontSize="8" fontWeight="700">PLAN RUN R</text>
        <text x="90" y="66" fill="#fbbf24" fontSize="8" fontWeight="700">L = √(H² + R²)</text>

        {/* Square-to-round plan */}
        <rect x="205" y="25" width="120" height="96" fill="none" stroke="#818cf8" strokeWidth="1.6" />
        <circle cx="265" cy="73" r="30" fill="#6366f1" fillOpacity="0.14" stroke="#38bdf8" strokeWidth="1.6" />
        {/* Triangulation rays */}
        <line x1="205" y1="25" x2="265" y2="43" stroke="#fbbf24" strokeWidth="1" strokeDasharray="3,2" />
        <line x1="205" y1="25" x2="244" y2="52" stroke="#fbbf24" strokeWidth="1" strokeDasharray="3,2" />
        <line x1="205" y1="25" x2="235" y2="73" stroke="#fbbf24" strokeWidth="1" strokeDasharray="3,2" />
        <line x1="325" y1="25" x2="265" y2="43" stroke="#94a3b8" strokeWidth="0.9" strokeDasharray="3,2" />
        <line x1="325" y1="25" x2="286" y2="52" stroke="#94a3b8" strokeWidth="0.9" strokeDasharray="3,2" />
        <text x="214" y="136" fill="#94a3b8" fontSize="8" fontWeight="700">
          SQ-TO-ROUND QUADRANT RAYS
        </text>
      </svg>
    );
  }

  if (diagramId === 'jacketing-lap') {
    return (
      <svg viewBox="0 0 360 150" className="w-full h-full">
        <defs>
          <pattern id="grid-jack" width="15" height="15" patternUnits="userSpaceOnUse">
            <path d="M 15 0 L 0 0 0 15" fill="none" stroke="#1e293b" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="360" height="150" fill="url(#grid-jack)" />
        {/* Insulated pipe side view */}
        <rect x="25" y="42" width="160" height="66" rx="4" fill="#6366f1" fillOpacity="0.14" stroke="#818cf8" strokeWidth="1.6" />
        <rect x="173" y="40" width="160" height="70" rx="4" fill="#38bdf8" fillOpacity="0.12" stroke="#38bdf8" strokeWidth="1.6" />
        {/* Bands */}
        <rect x="55" y="39" width="6" height="72" fill="#fbbf24" />
        <rect x="135" y="39" width="6" height="72" fill="#fbbf24" />
        <rect x="215" y="37" width="6" height="76" fill="#fbbf24" />
        <rect x="295" y="37" width="6" height="76" fill="#fbbf24" />
        {/* Lap callout */}
        <line x1="173" y1="25" x2="185" y2="25" stroke="#fbbf24" strokeWidth="1.4" />
        <text x="148" y="18" fill="#fbbf24" fontSize="8" fontWeight="700">2.0" WATERSHED LAP</text>
        {/* Band spacing */}
        <line x1="58" y1="125" x2="138" y2="125" stroke="#38bdf8" strokeWidth="1.2" />
        <text x="64" y="138" fill="#38bdf8" fontSize="8" fontWeight="700">9"–12" BAND OC</text>
        <text x="216" y="138" fill="#94a3b8" fontSize="8" fontWeight="700">NO SCREWS ON COLD</text>
      </svg>
    );
  }

  // valve-blanket
  return (
    <svg viewBox="0 0 360 150" className="w-full h-full">
      <defs>
        <pattern id="grid-valve" width="15" height="15" patternUnits="userSpaceOnUse">
          <path d="M 15 0 L 0 0 0 15" fill="none" stroke="#1e293b" strokeWidth="0.6" />
        </pattern>
      </defs>
      <rect width="360" height="150" fill="url(#grid-valve)" />
      {/* Adjacent pipe insulation */}
      <rect x="25" y="55" width="75" height="44" fill="#6366f1" fillOpacity="0.14" stroke="#818cf8" strokeWidth="1.5" />
      <rect x="260" y="55" width="75" height="44" fill="#6366f1" fillOpacity="0.14" stroke="#818cf8" strokeWidth="1.5" />
      {/* Removable valve blanket / box */}
      <rect x="82" y="34" width="196" height="86" rx="8" fill="#38bdf8" fillOpacity="0.14" stroke="#38bdf8" strokeWidth="1.8" />
      {/* Bonnet stem cutout */}
      <rect x="164" y="12" width="32" height="28" fill="#0f172a" stroke="#fbbf24" strokeWidth="1.4" />
      <line x1="154" y1="12" x2="206" y2="12" stroke="#94a3b8" strokeWidth="2.4" />
      {/* D-ring lacing points */}
      <circle cx="110" cy="77" r="3" fill="#fbbf24" />
      <circle cx="145" cy="77" r="3" fill="#fbbf24" />
      <circle cx="180" cy="77" r="3" fill="#fbbf24" />
      <circle cx="215" cy="77" r="3" fill="#fbbf24" />
      <circle cx="250" cy="77" r="3" fill="#fbbf24" />
      <text x="116" y="95" fill="#fbbf24" fontSize="8" fontWeight="700">D-RING LACING 3"–4" OC</text>
      <text x="58" y="137" fill="#38bdf8" fontSize="8" fontWeight="700">2"–3" COLLAR OVERLAP</text>
      <text x="210" y="25" fill="#fbbf24" fontSize="8" fontWeight="700">STEM CLEARANCE</text>
    </svg>
  );
};

const TradeNotebookDiagram: React.FC<TradeNotebookDiagramProps> = ({ diagramId }) => (
  <ZoomableSvgBox theme="dark" className="w-full h-40 rounded-2xl bg-slate-950 border border-slate-800">
    <TradeNotebookDiagramInner diagramId={diagramId} />
  </ZoomableSvgBox>
);

export default TradeNotebookDiagram;
