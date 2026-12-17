import ZoomableSvgBox from '../../components/ZoomableSvgBox';
import React from 'react';
import { TradeNotebookDiagramId } from '../../utils/tradeNotebooks';

interface TradeNotebookDiagramProps {
  diagramId: TradeNotebookDiagramId;
}

const TradeNotebookDiagramInner: React.FC<TradeNotebookDiagramProps> = ({ diagramId }) => {
  if (diagramId === 'history-timeline') {
    return (
      <svg viewBox="0 0 360 150" className="w-full h-full">
        <defs>
          <pattern id="grid-hist" width="15" height="15" patternUnits="userSpaceOnUse">
            <path d="M 15 0 L 0 0 0 15" fill="none" stroke="#1e293b" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="360" height="150" fill="url(#grid-hist)" />
        <line x1="24" y1="74" x2="336" y2="74" stroke="#38bdf8" strokeWidth="2" />
        {[
          { x: 48, era: 'ANCIENT', yrs: 'Pre-1750', desc: 'Cork • Wool • Clay', color: '#94a3b8' },
          { x: 136, era: 'STEAM ERA', yrs: '1760–1960s', desc: '85% Mag • Hair-Felt', color: '#f59e0b' },
          { x: 226, era: 'SAFE TRANS.', yrs: '1970s–1990s', desc: 'Fiberglass • Cal-Sil', color: '#38bdf8' },
          { x: 312, era: 'MODERN', yrs: '2000s–Now', desc: 'Aerogel • PIR • CUI', color: '#10b981' },
        ].map((n) => (
          <g key={n.era}>
            <circle cx={n.x} cy="74" r="6" fill="#0f172a" stroke={n.color} strokeWidth="2.4" />
            <text x={n.x} y="46" fill={n.color} fontSize="7.5" fontWeight="800" textAnchor="middle">{n.era}</text>
            <text x={n.x} y="58" fill="#cbd5e1" fontSize="6.8" fontWeight="700" textAnchor="middle">{n.yrs}</text>
            <text x={n.x} y="96" fill="#e2e8f0" fontSize="6.8" fontWeight="700" textAnchor="middle">{n.desc}</text>
          </g>
        ))}
        <rect x="24" y="114" width="312" height="22" rx="6" fill="#f43f5e" fillOpacity="0.14" stroke="#f43f5e" strokeWidth="1" />
        <text x="180" y="128" fill="#fda4af" fontSize="7.5" fontWeight="800" textAnchor="middle">
          FIELD SAFETY: PRESUME ACM IN UNTESTED PRE-1981 LAGGING &amp; MUDDED FITTINGS
        </text>
      </svg>
    );
  }

  if (diagramId === 'heat-transfer') {
    return (
      <svg viewBox="0 0 360 150" className="w-full h-full">
        <defs>
          <pattern id="grid-ht" width="15" height="15" patternUnits="userSpaceOnUse">
            <path d="M 15 0 L 0 0 0 15" fill="none" stroke="#1e293b" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="360" height="150" fill="url(#grid-ht)" />
        {/* Concentric pipe + insulation + jacket */}
        <circle cx="88" cy="76" r="50" fill="#38bdf8" fillOpacity="0.12" stroke="#38bdf8" strokeWidth="1.8" />
        <circle cx="88" cy="76" r="44" fill="#6366f1" fillOpacity="0.18" stroke="#818cf8" strokeWidth="1.2" strokeDasharray="3,2" />
        <circle cx="88" cy="76" r="20" fill="#f97316" fillOpacity="0.3" stroke="#f97316" strokeWidth="2" />
        <text x="88" y="79" fill="#fed7aa" fontSize="7.5" fontWeight="800" textAnchor="middle">HOT PIPE</text>
        <line x1="108" y1="76" x2="152" y2="76" stroke="#fbbf24" strokeWidth="1.8" />
        <polygon points="152,76 146,72 146,80" fill="#fbbf24" />
        <text x="88" y="140" fill="#38bdf8" fontSize="7.2" fontWeight="700" textAnchor="middle">
          R = ln(r₂/r₁) ÷ (2πkL)
        </text>

        {/* Emissivity comparison */}
        <rect x="172" y="20" width="170" height="46" rx="8" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.2" />
        <text x="182" y="36" fill="#f8fafc" fontSize="8" fontWeight="800">BRIGHT ALUMINUM (ε ≈ 0.05)</text>
        <text x="182" y="50" fill="#fbbf24" fontSize="7.2" fontWeight="700">Low radiation → HIGHER touch temp</text>
        <text x="182" y="60" fill="#94a3b8" fontSize="6.8" fontWeight="600">Check ASTM C680 burn limit carefully</text>

        <rect x="172" y="80" width="170" height="46" rx="8" fill="#1e293b" stroke="#10b981" strokeWidth="1.2" />
        <text x="182" y="96" fill="#f8fafc" fontSize="8" fontWeight="800">MATTE / PAINTED / PVC (ε ≈ 0.90)</text>
        <text x="182" y="110" fill="#6ee7b7" fontSize="7.2" fontWeight="700">High radiation → LOWER touch temp</text>
        <text x="182" y="120" fill="#94a3b8" fontSize="6.8" fontWeight="600">Slightly higher heat flux, cooler skin</text>
      </svg>
    );
  }

  if (diagramId === 'moisture-cui') {
    return (
      <svg viewBox="0 0 360 150" className="w-full h-full">
        <defs>
          <pattern id="grid-cui" width="15" height="15" patternUnits="userSpaceOnUse">
            <path d="M 15 0 L 0 0 0 15" fill="none" stroke="#1e293b" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="360" height="150" fill="url(#grid-cui)" />
        {/* CUI Temperature Danger Band */}
        <text x="18" y="22" fill="#94a3b8" fontSize="7.5" fontWeight="800">CORROSION UNDER INSULATION (CUI) TEMPERATURE WINDOW</text>
        <rect x="18" y="30" width="324" height="24" rx="6" fill="#0f172a" stroke="#334155" strokeWidth="1" />
        <rect x="18" y="30" width="54" height="24" rx="6" fill="#38bdf8" fillOpacity="0.22" />
        <rect x="72" y="30" width="176" height="24" fill="#f59e0b" fillOpacity="0.28" />
        <rect x="128" y="30" width="68" height="24" fill="#f43f5e" fillOpacity="0.45" />
        <rect x="248" y="30" width="94" height="24" rx="6" fill="#64748b" fillOpacity="0.22" />
        <text x="45" y="45" fill="#7dd3fc" fontSize="6.8" fontWeight="800" textAnchor="middle">&lt;25°F ICE</text>
        <text x="162" y="45" fill="#fecdd3" fontSize="7.2" fontWeight="800" textAnchor="middle">PEAK 140–250°F</text>
        <text x="295" y="45" fill="#cbd5e1" fontSize="6.8" fontWeight="800" textAnchor="middle">&gt;350°F DRY</text>
        <text x="72" y="65" fill="#fbbf24" fontSize="6.8" fontWeight="700">25°F</text>
        <text x="242" y="65" fill="#fbbf24" fontSize="6.8" fontWeight="700">350°F</text>

        {/* Cold line vapor drive + vapor stop */}
        <rect x="24" y="84" width="312" height="44" rx="6" fill="#38bdf8" fillOpacity="0.12" stroke="#38bdf8" strokeWidth="1.4" />
        <rect x="24" y="99" width="312" height="14" fill="#1e3a8a" stroke="#60a5fa" strokeWidth="1" />
        <rect x="174" y="84" width="12" height="44" fill="#f97316" fillOpacity="0.7" />
        <text x="180" y="79" fill="#fbbf24" fontSize="7.2" fontWeight="800" textAnchor="middle">VAPOR-STOP DAM (12–21 FT)</text>
        <text x="95" y="109" fill="#e0f2fe" fontSize="7" fontWeight="800" textAnchor="middle">COLD PIPE (&lt; DEW POINT)</text>
        <text x="265" y="109" fill="#e0f2fe" fontSize="7" fontWeight="800" textAnchor="middle">SEALED ≤0.02 PERM</text>
        <text x="180" y="142" fill="#94a3b8" fontSize="7" fontWeight="700" textAnchor="middle">
          WARM AMBIENT VAPOR DRIVES INWARD → SEAL ALL LAPS • NO SCREWS
        </text>
      </svg>
    );
  }

  if (diagramId === 'temp-regimes') {
    return (
      <svg viewBox="0 0 360 150" className="w-full h-full">
        <defs>
          <pattern id="grid-reg" width="15" height="15" patternUnits="userSpaceOnUse">
            <path d="M 15 0 L 0 0 0 15" fill="none" stroke="#1e293b" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="360" height="150" fill="url(#grid-reg)" />
        {[
          { y: 14, label: 'CRYO  <-100°F', mat: 'Cellular Glass • PIR (Multi-Layer)', color: '#38bdf8' },
          { y: 40, label: 'COLD  -100 to 60°F', mat: 'Cellular Glass • Elastomeric • PIR', color: '#60a5fa' },
          { y: 66, label: 'HVAC  35 to 250°F', mat: 'Fiberglass • Elastomeric • Phenolic', color: '#10b981' },
          { y: 92, label: 'STEAM 250–1200°F', mat: 'Mineral Wool • Cal-Sil • Perlite • Aerogel', color: '#f97316' },
          { y: 118, label: 'EXHAUST >1200°F', mat: 'Bio-Soluble AES • Ceramic • Microporous', color: '#f43f5e' },
        ].map((r) => (
          <g key={r.label}>
            <rect x="14" y={r.y} width="114" height="20" rx="5" fill={r.color} fillOpacity="0.2" stroke={r.color} strokeWidth="1.2" />
            <text x="71" y={r.y + 13} fill={r.color} fontSize="7.2" fontWeight="800" textAnchor="middle">{r.label}</text>
            <rect x="134" y={r.y} width="212" height="20" rx="5" fill="#0f172a" stroke="#334155" strokeWidth="1" />
            <text x="144" y={r.y + 13} fill="#e2e8f0" fontSize="7.5" fontWeight="700">{r.mat}</text>
          </g>
        ))}
      </svg>
    );
  }

  if (diagramId === 'expansion-joint') {
    return (
      <svg viewBox="0 0 360 150" className="w-full h-full">
        <defs>
          <pattern id="grid-exp" width="15" height="15" patternUnits="userSpaceOnUse">
            <path d="M 15 0 L 0 0 0 15" fill="none" stroke="#1e293b" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="360" height="150" fill="url(#grid-exp)" />
        {/* Inner & outer staggered insulation layers */}
        <rect x="20" y="62" width="136" height="24" fill="#6366f1" fillOpacity="0.22" stroke="#818cf8" strokeWidth="1.2" />
        <rect x="180" y="62" width="160" height="24" fill="#6366f1" fillOpacity="0.22" stroke="#818cf8" strokeWidth="1.2" />
        <rect x="20" y="38" width="152" height="24" fill="#38bdf8" fillOpacity="0.16" stroke="#38bdf8" strokeWidth="1.2" />
        <rect x="196" y="38" width="144" height="24" fill="#38bdf8" fillOpacity="0.16" stroke="#38bdf8" strokeWidth="1.2" />
        {/* Compressible mineral wool pack */}
        <rect x="156" y="62" width="24" height="24" fill="#fbbf24" fillOpacity="0.35" stroke="#fbbf24" strokeWidth="1.2" strokeDasharray="3,2" />
        <rect x="172" y="38" width="24" height="24" fill="#fbbf24" fillOpacity="0.35" stroke="#fbbf24" strokeWidth="1.2" strokeDasharray="3,2" />
        {/* Sliding oversleeve jacket */}
        <rect x="136" y="31" width="96" height="7" rx="2" fill="#10b981" fillOpacity="0.35" stroke="#10b981" strokeWidth="1.4" />
        <rect x="148" y="28" width="6" height="14" fill="#fbbf24" />
        {/* Pipe core */}
        <rect x="20" y="86" width="320" height="18" fill="#334155" stroke="#94a3b8" strokeWidth="1.2" />
        <text x="180" y="98" fill="#f8fafc" fontSize="7.5" fontWeight="800" textAnchor="middle">HOT PIPE (&gt;400°F) — THERMAL GROWTH →</text>
        <text x="184" y="22" fill="#6ee7b7" fontSize="7.5" fontWeight="800" textAnchor="middle">SLIDING OVERSLEEVE (BANDED 1 SIDE ONLY)</text>
        <text x="180" y="124" fill="#fbbf24" fontSize="7.2" fontWeight="800" textAnchor="middle">
          1"–2" COMPRESSIBLE MINERAL WOOL GAP • STAGGERED LAYERS
        </text>
        <text x="180" y="138" fill="#94a3b8" fontSize="6.8" fontWeight="700" textAnchor="middle">
          SPACE EXPANSION JOINTS EVERY 12–15 FT &amp; AT DIRECTIONAL CHANGES
        </text>
      </svg>
    );
  }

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
        <text x="215" y="42" fill="#38bdf8" fontSize="8" fontWeight="700">
          4 → 7 (HEEL) → 4 → 1 (THROAT) → 4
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
