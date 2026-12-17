export type TradeNotebookDiagramId =
  | 'elbow-gore'
  | 'triangulation'
  | 'jacketing-lap'
  | 'valve-blanket'
  | 'heat-transfer'
  | 'moisture-cui'
  | 'temp-regimes'
  | 'expansion-joint'
  | 'history-timeline';

export type TradeNotebookCategory =
  | 'History'
  | 'Purpose'
  | 'Physics'
  | 'Applications'
  | 'Products & Systems'
  | 'Procedures'
  | 'Pattern Layout'
  | 'Specs & Standards'
  | 'Blankets & Lagging';

export interface TradeNotebookSource {
  title: string;
  authorOrOrg: string;
  yearOrEdition: string;
  license: 'Public Domain' | 'CC-BY 4.0 Open Textbook' | 'Fair-Use Summary / Open Reference';
  url: string;
}

export interface TradeNotebook {
  id: string;
  title: string;
  subtitle: string;
  category: TradeNotebookCategory;
  diagramId: TradeNotebookDiagramId;
  diagramCaption: string;
  rules: string[];
  formulas: { label: string; value: string }[];
  sources: TradeNotebookSource[];
}

export interface InsulationSystemEntry {
  id: string;
  name: string;
  era: 'Current' | 'Past / Legacy';
  category: string;
  astmOrSpec: string;
  tempRangeF: string;
  tempMinF: number;
  tempMaxF: number;
  kValue100F: string;
  moistureBehavior: string;
  cuiNotes: string;
  applications: string;
  fieldNotes: string;
  hazmatWarning?: string;
}

export const TRADE_NOTEBOOK_CATEGORIES: TradeNotebookCategory[] = [
  'History',
  'Purpose',
  'Physics',
  'Applications',
  'Products & Systems',
  'Procedures',
  'Pattern Layout',
  'Specs & Standards',
  'Blankets & Lagging',
];

export const TRADE_NOTEBOOKS: TradeNotebook[] = [
  {
    id: 'nb-history-evolution',
    title: 'History of Thermal Insulation (Ancient to Modern)',
    subtitle: 'From Roman hypocausts & steam-age 85% magnesia to aerogel & CUI-resistant systems',
    category: 'History',
    diagramId: 'history-timeline',
    diagramCaption:
      'Four eras of thermal insulation: vernacular organic materials, industrial steam & asbestos-era laggings, post-1970s mineral/foam safety transition, and modern high-performance hydrophobic systems.',
    rules: [
      'Ancient & Vernacular Era (Pre-1750): Builders and mariners relied on trapped still air inside natural materials—straw-clay cob, sheep wool, cork bark, hollow Roman terracotta flues (hypocausts), and canvas-wrapped hair felt.',
      'Industrial Steam Era (1760s–1960s): High-pressure boilers, locomotives, and naval steam turbines drove standardized pipe laggings—hair-felt, natural corkboard for ice plants, 85% magnesia (85% magnesium carbonate + 15% asbestos binder), corrugated air-cell, and diatomaceous earth (Superex). Early U.S. Bureau of Mines and National Bureau of Standards (NBS) bulletins quantified bare-pipe heat loss.',
      'Health & Regulatory Transition (1970s–1990s): Following occupational lung-disease research, OSHA (1971/1972) and EPA NESHAP phased out friable asbestos pipe coverings, accelerating adoption of mineral wool, fiberglass, asbestos-free calcium silicate, cellular glass, elastomeric foam, and PIR.',
      'Modern Performance Era (2000s–Present): Focus shifted to lifecycle energy codes, hydrophobic silica aerogel blankets, multi-layer cryogenic cellular glass/PIR systems, removable PTFE/silicone valve pads, and Corrosion Under Insulation (CUI) prevention.',
    ],
    formulas: [
      { label: 'Classic 85% Magnesia Limit', value: 'Up to ~600°F (superseded by asbestos-free Cal-Sil)' },
      { label: 'OSHA Asbestos Era Cutoff', value: 'Presume ACM in pre-1981 (and untested) piping' },
      { label: 'Core Principle (All Eras)', value: 'Trap still air/gas pockets to block conduction & convection' },
    ],
    sources: [
      {
        title: 'Heat-Insulating Materials for Steam Pipes (NBS / NIST Archive)',
        authorOrOrg: 'U.S. National Bureau of Standards',
        yearOrEdition: 'Public Domain Federal Research',
        license: 'Public Domain',
        url: 'https://www.nist.gov/publications',
      },
      {
        title: 'Industrial Insulation & Energy Efficiency Overview',
        authorOrOrg: 'U.S. Department of Energy (AMO)',
        yearOrEdition: 'Public Release',
        license: 'Public Domain',
        url: 'https://www.energy.gov/eere/iedo/articles/improve-your-piping-insulation-system',
      },
    ],
  },
  {
    id: 'nb-legacy-hazmat',
    title: 'Legacy & Historical Systems Recognition (Field Safety)',
    subtitle: 'Identifying 85% magnesia, air-cell, mudded fittings, cork & hair-felt before work',
    category: 'History',
    diagramId: 'history-timeline',
    diagramCaption:
      'Legacy industrial insulation recognition: never disturb suspect pre-1981 chalky white block, corrugated air-cell, or hand-troweled mudded fittings without lab clearance.',
    rules: [
      '85% Magnesia & Molded Amosite/Chrysotile: Appears as chalky white/gray block or half-sections wrapped in painted canvas or wire-laced lagging; commonly paired with hand-troweled insulating cement ("mudded" elbows, tees, and valves).',
      'Corrugated Air-Cell Pipe Covering: Layered cardboard-like corrugated paperboard shells (often gray/off-white) on low-pressure steam and domestic hot water lines; friable when dry or damaged.',
      'Legacy Cold-Service Systems: Natural corkboard (dark brown granular blocks bound with pitch/asphalt mastic) and animal hair-felt (layered brown/gray matted felt wrapped with tar paper and canvas) were standard before elastomeric and cellular glass.',
      'Field Stop-Work Rule: Visual inspection alone cannot rule out asbestos. Treat any untested legacy insulation or mudded fitting as Presumed Asbestos-Containing Material (PACM), stop work, and escalate to licensed sampling/abatement per OSHA 29 CFR 1926.1101 / provincial OHS rules.',
    ],
    formulas: [
      { label: 'Presumed ACM Rule', value: 'No lab bulk-sample report = Do NOT cut or strip' },
      { label: 'High-Risk Hotspots', value: 'Mudded elbows/tees, boiler breeching, flange gaskets' },
      { label: 'Regulatory Reference', value: 'OSHA 29 CFR 1926.1101 / EPA NESHAP / WorkSafeBC' },
    ],
    sources: [
      {
        title: 'OSHA Standard 29 CFR 1926.1101 — Asbestos in Construction',
        authorOrOrg: 'U.S. Occupational Safety and Health Administration',
        yearOrEdition: 'Federal Regulation',
        license: 'Public Domain',
        url: 'https://www.osha.gov/laws-regs/regulations/standardnumber/1926/1926.1101',
      },
      {
        title: 'NIOSH Pocket Guide & Asbestos Topic Page',
        authorOrOrg: 'National Institute for Occupational Safety and Health',
        yearOrEdition: 'Public Release',
        license: 'Public Domain',
        url: 'https://www.cdc.gov/niosh/topics/asbestos/',
      },
    ],
  },
  {
    id: 'nb-purpose-functions',
    title: 'Purpose & Engineering Functions of Insulation',
    subtitle: 'Energy conservation, personnel protection, condensation/freeze control, acoustics & fire',
    category: 'Purpose',
    diagramId: 'temp-regimes',
    diagramCaption:
      'Mechanical insulation performs six core engineering jobs—the thickest or strictest governing requirement sets the final specification.',
    rules: [
      'Energy Conservation & Economic Thickness: Reduces fuel/chiller load and CO₂ emissions; optimal thickness balances installed material/labor cost against lifetime energy savings (DOE 3E Plus / ASTM C680 economic method).',
      'Personnel Burn Protection: Limits exposed jacket touch temperatures to ≤140°F (60°C) on metal jacketing (often ≤145°F on non-metallic/low-conductivity jackets) within 7 ft vertically / 3 ft horizontally of walkways and platforms.',
      'Condensation & Freeze Control: Keeps outer surface temperature above ambient dew point on cold/chilled lines so water does not drip or saturate jacketing; slows heat loss on intermittent/heat-traced outdoor piping (note: passive insulation delays freezing but cannot prevent it indefinitely without heat input).',
      'Process Control, Acoustics & Fire Safety: Maintains tight fluid viscosity/reaction temperatures, attenuates valve/duct breakout noise (mineral wool + mass-loaded vinyl/heavy metal cladding), and provides UL-listed firestop or zero-clearance grease-duct fire protection.',
    ],
    formulas: [
      { label: 'Personnel Touch Target', value: '≤140°F (60°C) metal jacket at 80°F–90°F ambient' },
      { label: 'Condensation Criterion', value: 'T_surface > T_dewpoint (at worst-case RH%)' },
      { label: 'Freeze Protection Rule', value: 'Insulation slows freeze time; heat trace holds >32°F' },
    ],
    sources: [
      {
        title: 'Mechanical Insulation Design Guide (MIDG)',
        authorOrOrg: 'NIBS / Whole Building Design Guide',
        yearOrEdition: 'Open Reference',
        license: 'Fair-Use Summary / Open Reference',
        url: 'https://www.wbdg.org/article/resources/introduction-mechanical-insulation',
      },
      {
        title: 'UFGS 23 07 00 — Thermal Insulation for Mechanical Systems',
        authorOrOrg: 'U.S. DoD / Whole Building Design Guide',
        yearOrEdition: 'Aug 2024',
        license: 'Public Domain',
        url: 'https://legacy.wbdg.org/FFC/DOD/UFGS/UFGS%2023%2007%2000.pdf',
      },
    ],
  },
  {
    id: 'nb-physics-heat-transfer',
    title: 'Heat Transfer Physics (Conduction, Convection & Radiation)',
    subtitle: 'Radial pipe resistance, critical radius, k-value vs. R-value & jacket emissivity',
    category: 'Physics',
    diagramId: 'heat-transfer',
    diagramCaption:
      'Cylindrical heat flow combines radial conduction through insulation with exterior convection and thermal radiation; bright aluminum (ε ≈ 0.05) radiates far less than matte/PVC (ε ≈ 0.90).',
    rules: [
      'Conduction (Fourier’s Law): Heat flows through solid/gas pockets proportional to thermal conductivity k (BTU·in / hr·ft²·°F). Lower k = better insulator; k rises with mean temperature and spikes sharply if insulation absorbs liquid water (water k ≈ 4.1 vs. dry fiberglass ≈ 0.25).',
      'Cylindrical Geometry & Critical Radius: Unlike flat walls, adding thickness to a pipe increases outer surface area. Radial resistance scales with ln(r₂/r₁) rather than linearly; on very small tubing, thin high-k material can momentarily increase heat loss until outer radius exceeds r_c = k / h.',
      'Convection (Surface Film): Moving air strips heat from the jacket faster than still air. Higher wind speed raises surface film coefficient h, increasing total heat loss while lowering outer jacket temperature.',
      'Radiation & Emissivity Paradox: Shiny aluminum jacketing (ε ≈ 0.05–0.10) radiates much less heat than dull oxidized metal, painted metal, or PVC (ε ≈ 0.85–0.90). Therefore, for the exact same pipe and insulation thickness, a bright aluminum jacket runs HOTTER to the touch than a matte/PVC jacket—important for burn-protection checks.',
    ],
    formulas: [
      { label: 'Flat Thermal Resistance', value: 'R = thickness (in) ÷ k' },
      { label: 'Radial Pipe Resistance', value: 'R_pipe = ln(r₂ / r₁) ÷ (2 · π · k · L)' },
      { label: 'Jacket Emissivity (ε)', value: 'Bright Al 0.05 • SS 0.30 • Painted/PVC 0.90' },
    ],
    sources: [
      {
        title: 'NIST / NBS Thermal Conductivity & Heat Transfer Basics',
        authorOrOrg: 'National Institute of Standards and Technology',
        yearOrEdition: 'Public Domain Federal Reference',
        license: 'Public Domain',
        url: 'https://www.nist.gov/pml',
      },
      {
        title: 'ASTM C680 Heat Gain/Loss & Surface Temperature Methodology',
        authorOrOrg: 'ASTM International (Summary Reference)',
        yearOrEdition: 'Fair-Use Engineering Summary',
        license: 'Fair-Use Summary / Open Reference',
        url: 'https://www.astm.org/c0680-19.html',
      },
    ],
  },
  {
    id: 'nb-physics-moisture-cui',
    title: 'Moisture, Vapor Drive & CUI Mechanics',
    subtitle: 'Dew point, vapor retarder perm ratings, interstitial condensation & corrosion under insulation',
    category: 'Physics',
    diagramId: 'moisture-cui',
    diagramCaption:
      'Water vapor drives from warm/humid ambient air toward cold pipe surfaces; trapped moisture between 25°F and 350°F accelerates Corrosion Under Insulation (CUI).',
    rules: [
      'Vapor Pressure Drive: On below-ambient piping, ambient air has higher water vapor pressure than the cold pipe surface. Vapor migrates inward through tiny pinholes or unsealed laps and condenses/freezes inside the insulation, destroying thermal R-value.',
      'Vapor Retarder Classes: Class I (≤0.1 perm, e.g., cellular glass, foil laminates, vapor-barrier mastics), Class II (0.1–1.0 perm), and Class III (1.0–10 perms). Cryogenic and chilled-water systems require continuous ≤0.02 perm vapor barriers with zero screw penetrations.',
      'Corrosion Under Insulation (CUI) Window: Carbon steel corrodes fastest under wet insulation between ~25°F and 350°F (peak aggression 140°F–250°F) and in cyclic hot/cold wet-dry zones. Below 25°F water stays frozen; above ~350°F moisture boils off unless trapped.',
      'Austenitic Stainless Steel (300-Series) SCC: Trapped water leaching chlorides from insulation or coastal air causes external Chloride Stress Corrosion Cracking (ESCC) above ~120°F. Specify low-chloride insulation compliant with ASTM C795 and maintain weather-tight watershed jacketing.',
    ],
    formulas: [
      { label: 'Active CUI Band', value: '25°F – 350°F (Peak 140°F – 250°F)' },
      { label: 'SS Chloride SCC Risk', value: '>120°F w/ wet chlorides (require ASTM C795)' },
      { label: 'Cold Vapor Barrier', value: '≤0.02 perms • Vapor stops every 12–21 ft' },
    ],
    sources: [
      {
        title: 'UFGS 23 07 00 — Vapor Retarder & Cold Piping Requirements',
        authorOrOrg: 'U.S. Department of Defense (WBDG)',
        yearOrEdition: 'Aug 2024',
        license: 'Public Domain',
        url: 'https://legacy.wbdg.org/FFC/DOD/UFGS/UFGS%2023%2007%2000.pdf',
      },
      {
        title: 'DTIC ADA125264 — Handbook of Thermal Insulation',
        authorOrOrg: 'Defense Technical Information Center',
        yearOrEdition: 'Public Release',
        license: 'Public Domain',
        url: 'https://archive.org/stream/DTIC_ADA125264/DTIC_ADA125264_djvu.txt',
      },
    ],
  },
  {
    id: 'nb-applications-regimes',
    title: 'Applications Matrix by Temperature Regime',
    subtitle: 'Cryogenic, chilled/cold, dual-temp HVAC, steam/process & high-temp exhaust systems',
    category: 'Applications',
    diagramId: 'temp-regimes',
    diagramCaption:
      'Match insulation chemistry, joint design, and vapor barrier placement to the operating temperature regime—never use one system across all services.',
    rules: [
      'Cryogenic Service (Below -100°F: LNG, LOX, Liquid N₂): Multi-layer staggered cellular glass (ASTM C552) or PIR (C591) with inner contraction joints, bore coating/anti-abrasive where vibrating, dual vapor barriers, and stainless steel jacketing with expansion springs.',
      'Chilled & Cold Service (-100°F to +60°F: Chilled Water, Glycol, Ammonia): Closed-cell cellular glass, elastomeric foam (C534), PIR, or phenolic foam with sealed butt joints, insulated hanger shields, vapor-barrier mastic, and band-only metal cladding (no screws).',
      'Dual-Temperature & HVAC (35°F to 250°F: Supply Ducts, Hydronic Loops): Fiberglass (C547) or elastomeric with continuous ASJ/FSK vapor retarder; treat dual-temp lines as cold lines so summer chilled mode never sweats.',
      'Medium & High-Temp Process (250°F to 1,200°F: Steam, Condensate, Thermal Oil): Mineral wool (C547/C592), calcium silicate (C533), expanded perlite (C610), or hydrophobic silica aerogel (C1728); use double-layer staggered joints above 3" thickness or >600°F and breather mastics only.',
      'Exhaust, Turbine & Refractory (>1,200°F): High-temp alkaline-earth silicate (AES) bio-soluble or ceramic fiber blankets (C892), microporous silica, and removable high-temp stainless mesh/silica cloth blankets.',
    ],
    formulas: [
      { label: 'Cryo / Cold Rule', value: 'Vapor barrier OUTSIDE • Contraction joints • No screws' },
      { label: 'Hot Steam Rule', value: 'Breather mastic ONLY • Staggered 2-layer >600°F' },
      { label: 'Dual-Temp Rule', value: 'Always detail to Cold-Service vapor standard' },
    ],
    sources: [
      {
        title: 'UFGS 23 07 00 — Service Temperature & Material Schedules',
        authorOrOrg: 'U.S. Army / DoD (WBDG)',
        yearOrEdition: 'Aug 2024',
        license: 'Public Domain',
        url: 'https://legacy.wbdg.org/FFC/DOD/UFGS/UFGS%2023%2007%2000.pdf',
      },
      {
        title: 'MIL-STD-769 — Machinery & Piping Thermal Insulation',
        authorOrOrg: 'U.S. Department of Defense',
        yearOrEdition: 'Military Standard',
        license: 'Public Domain',
        url: 'https://www.abbottaerospace.com/downloads/mil-std-769-thermal-insulation-requirements-for-machinery-and-piping/',
      },
    ],
  },
  {
    id: 'nb-cladding-mastics',
    title: 'Jacketing, Cladding, Mastics & Securement',
    subtitle: 'Aluminum/SS/PVC jacketing, Polysurlyn moisture barriers, breather vs. vapor mastics',
    category: 'Products & Systems',
    diagramId: 'jacketing-lap',
    diagramCaption:
      'Outer cladding protects insulation from weather and mechanical abuse; always pair hot lines with breather mastics and cold lines with vapor-barrier mastics.',
    rules: [
      'Metal Jacketing Alloys & Gauges: Aluminum (3003/5005/3105, ASTM B209) at 0.016" indoors and 0.020"–0.024" outdoors; always specify factory Polysurlyn (3-mil poly/Surlyn) moisture barrier on aluminum over alkaline cal-sil/perlite to stop galvanic pitting. Use T304/T316 stainless (0.010"–0.016") in fire, coastal, or chemical zones.',
      'Non-Metallic Cladding: ASJ (All-Service Jacket) and FSK (Foil-Scrim-Kraft) for indoor HVAC; PVC (20–30 mil) for indoor/washdown piping; multi-ply laminated weather barriers (e.g., VentureClad) or FRP for corrosive/coastal plants.',
      'Securement Hardware: 1/2" or 3/4" × 0.020" stainless/aluminum strapping with wing seals at 9"–12" OC; add expansion springs on large hot vessels (>24" OD) and cryogenic lines; use stainless tie wire (16 AWG) on inner insulation layers.',
      'Golden Mastic Rule: Use VAPOR-BARRIER mastic (low perm, elastomeric/butyl) on cold/chilled lines to block moisture ingress. Use BREATHER mastic (high perm) on hot lines so any trapped moisture can escape as steam without blistering the coating.',
    ],
    formulas: [
      { label: 'Polysurlyn Rule', value: 'Mandatory on Aluminum over Cal-Sil / Perlite / CUI zones' },
      { label: 'Hot vs. Cold Mastic', value: 'Hot = Breather (permeable) • Cold = Vapor Barrier' },
      { label: 'Band Allowance', value: 'π × Jacket OD + 3.5" (for wing seal turn-back)' },
    ],
    sources: [
      {
        title: 'UFGS 23 07 00 — Jacketing, Banding & Coating Specifications',
        authorOrOrg: 'U.S. Department of Defense (WBDG)',
        yearOrEdition: 'Aug 2024',
        license: 'Public Domain',
        url: 'https://legacy.wbdg.org/FFC/DOD/UFGS/UFGS%2023%2007%2000.pdf',
      },
      {
        title: 'ASTM C1729 — Aluminum Jacketing for Insulation (Summary)',
        authorOrOrg: 'ASTM International',
        yearOrEdition: 'Fair-Use Standard Reference',
        license: 'Fair-Use Summary / Open Reference',
        url: 'https://www.astm.org/c1729-22.html',
      },
    ],
  },
  {
    id: 'nb-field-procedures',
    title: 'Field Installation Procedures & QA Checklists',
    subtitle: 'Double-layer staggering, expansion/contraction joints, hanger shields & vapor dams',
    category: 'Procedures',
    diagramId: 'expansion-joint',
    diagramCaption:
      'Double-layer staggered joints eliminate straight-through thermal shorts; expansion joints absorb pipe thermal growth while sliding weather sleeves keep rain out.',
    rules: [
      'Double-Layer Staggered Installation: Required whenever total thickness exceeds single-layer stock or operating temp >600°F. Offset circumferential butt joints by at least half a section (18") and rotate longitudinal seams 90°–180° between inner and outer layers.',
      'Expansion & Contraction Joints: On hot piping (>400°F), leave a 1"–2" compressible mineral-wool-packed expansion gap every 12–15 ft (and at every directional change) covered by a 4"–6" sliding metal oversleeve banded on one side only. On cryogenic lines, detail staggered contraction joints with sealed elastomer/vapor stops.',
      'Pipe Hangers & Supports: Never let steel clevis hangers crush soft fiberglass or mineral wool. Install high-density load-bearing inserts (calcium silicate, cellular glass, or high-density PIR) inside galvanized 180° sheet-metal shields sized to distribute weight without thermal bridging.',
      'Cold-Line Vapor Stops & Inspection QA: Install full-circumference vapor-stop dams (mastic/sealant across pipe-to-jacket annulus) every 12–21 ft and at every valve/flange/hanger so a single jacket puncture cannot flood the entire run. Final QA: verify 2" watershed laps, 4/8 o’clock seams, zero unsealed penetrations, and tight 9"–12" banding.',
    ],
    formulas: [
      { label: 'Double-Layer Stagger', value: '≥18" longitudinal offset • 90°–180° radial offset' },
      { label: 'Hot Expansion Spacing', value: 'Every 12–15 ft (>400°F) + sliding oversleeve' },
      { label: 'Cold Vapor-Stop Dam', value: 'Every 12–21 ft & at all valves/flanges/hangers' },
    ],
    sources: [
      {
        title: 'UFGS 23 07 00 — Execution, Hangers & Quality Control',
        authorOrOrg: 'U.S. Department of Defense (WBDG)',
        yearOrEdition: 'Aug 2024',
        license: 'Public Domain',
        url: 'https://legacy.wbdg.org/FFC/DOD/UFGS/UFGS%2023%2007%2000.pdf',
      },
      {
        title: 'MIL-STD-769 — Installation & Expansion Joint Details',
        authorOrOrg: 'U.S. Department of Defense',
        yearOrEdition: 'Military Standard',
        license: 'Public Domain',
        url: 'https://www.abbottaerospace.com/downloads/mil-std-769-thermal-insulation-requirements-for-machinery-and-piping/',
      },
    ],
  },
  {
    id: 'nb-standards-codes',
    title: 'Public-Domain & Industry Standards Cross-Reference',
    subtitle: 'ASTM C-series material specs, UFGS, MIL-STD, OSHA, MICA & TIAC quick map',
    category: 'Specs & Standards',
    diagramId: 'jacketing-lap',
    diagramCaption:
      'Quick cross-reference linking public-domain government specifications and ASTM material designation numbers used on project submittals and spec sheets.',
    rules: [
      'Core ASTM Pipe & Block Material Specs: C533 (Calcium Silicate), C534 (Elastomeric Foam), C547 (Mineral Fiber / Fiberglass & Rockwool Pipe), C552 (Cellular Glass), C591 (PIR Foam), C592 (Mineral Fiber Blanket), C610 (Expanded Perlite), C1126 (Phenolic Foam), C1728 (Flexible Aerogel).',
      'Core ASTM Sizing, Testing & Jacketing Specs: C585 (Inner & Outer Diameters for Rigid Pipe Insulation — basis for stepped nesting), C680 (Heat Gain/Loss & Surface Temperature Calc), C795 (Thermal Insulation for Austenitic Stainless Steel — chloride limits), C1729 (Aluminum Jacketing), C1767 (Stainless Steel Jacketing).',
      'Public-Domain Government Specifications: UFGS 23 07 00 (DoD/USACE/NAVFAC master mechanical insulation spec), MIL-STD-769 (marine/industrial lagging & pads), NAVEDTRA 14251 (Navy sheet-metal layout), OSHA 29 CFR 1926.1101 (asbestos safety).',
      'Trade Association Guides (Fair-Use Reference): MICA (Midwest Insulation Contractors Association — National Commercial & Industrial Insulation Standards), TIAC (Thermal Insulation Association of Canada — Mechanical Insulation Best Practices), and SMACNA (HVAC Duct Construction Standards).',
    ],
    formulas: [
      { label: 'Pipe Nesting Standard', value: 'ASTM C585 (NPS-to-Insulation OD tables)' },
      { label: 'Thermal Calc Standard', value: 'ASTM C680 (Surface Temp & Heat Flux)' },
      { label: 'Stainless CUI Standard', value: 'ASTM C795 (Leachable Chloride / Silicate Ratio)' },
    ],
    sources: [
      {
        title: 'UFGS 23 07 00 Overview & Revisions',
        authorOrOrg: 'Whole Building Design Guide (WBDG)',
        yearOrEdition: 'Aug 2024',
        license: 'Public Domain',
        url: 'https://www.wbdg.org/ffc/dod/unified-facilities-guide-specifications-ufgs/ufgs-23-07-00',
      },
      {
        title: 'ASTM Committee C16 on Thermal Insulation Standards Index',
        authorOrOrg: 'ASTM International',
        yearOrEdition: 'Open Standards Index',
        license: 'Fair-Use Summary / Open Reference',
        url: 'https://www.astm.org/get-involved/technical-committees/committee-c16',
      },
    ],
  },
  {
    id: 'nb-core-theory',
    title: 'Core Pattern Drafting Theory (3 Methods)',
    subtitle: '12-part circle division, parallel-line, radial-line & triangulation fundamentals',
    category: 'Pattern Layout',
    diagramId: 'elbow-gore',
    diagramCaption:
      'Every sheet-metal & jacketing pattern reduces to Parallel-Line (cylinders), Radial-Line (cones/pyramids), or Triangulation (transitions).',
    rules: [
      'Geometric Foundation: Divide circular profiles into 12 equal spaces (30° per station) for standard field hand-layout using compass radius chords, 16 spaces for classic textbook plates (FIG. 95–99), or 36–128 segments for CNC plasma/laser cutting.',
      'Parallel-Line Development (Tees, Bullheads, Elbows, Offsets): Used whenever all surface elements are parallel to the pipe axis; project profile divisions onto the miter/intersection line and transfer true element lengths perpendicular to the Line of Stretchout (π·D).',
      'Radial-Line Development (Cones, Bevel Endcaps, Tapered Collars): Used when surface elements converge to a single apex; swing outer (R = R₁·s / (R₁ − R₂)) and inner (r = R − s) arcs from the apex and verify with chord length 2·R·sin(θ/2).',
      'Triangulation (Eccentric Reducers, Square-to-Round, Oval-to-Round): Used when surfaces neither stay parallel nor share one apex; pair every foreshortened plan-view distance with vertical height H in a right triangle (TL = √(plan² + H²)) and unfold sequentially.',
    ],
    formulas: [
      { label: '12-Div Chord Step', value: 'Radius R (60° arc) bisected → 30° = 0.5176·R' },
      { label: 'True Length (3D)', value: 'TL = √(Δx² + Δy² + H²)' },
      { label: 'Tee Saddle Drop', value: 'R_hdr − √(R_hdr² − (R_br · sin φ)²)' },
    ],
    sources: [
      {
        title: 'Sheet-Metal Pattern Drafting and Shop Problems',
        authorOrOrg: 'James S. Daugherty (Carnegie Inst. of Tech.)',
        yearOrEdition: '1922 (Public Domain Mark 1.0)',
        license: 'Public Domain',
        url: 'https://upload.wikimedia.org/wikipedia/commons/f/f0/Sheet-metal_pattern_drafting_and_shop_problems%2C_%28IA_sheetmetalpatter00daug%29.pdf',
      },
      {
        title: 'Pattern Development: Sheet Metal Level 1 (Line E)',
        authorOrOrg: 'Brian Coey / BCcampus Open Education',
        yearOrEdition: '2021 (CC-BY 4.0)',
        license: 'CC-BY 4.0 Open Textbook',
        url: 'https://pressbooks.atlanticoer-relatlantique.ca/sheetmetalpatterndev/',
      },
      {
        title: "The New York Trade School's Textbook on Pattern Drafting",
        authorOrOrg: 'William Neubecker',
        yearOrEdition: '1905',
        license: 'Public Domain',
        url: 'https://archive.org/details/newyorktradescho00neub',
      },
    ],
  },
  {
    id: 'nb-elbow-gore',
    title: 'Pipe & Elbow Pattern Layout',
    subtitle: 'Parallel-line gore elbows (#1 Throat, #4 CLR, #7 Heel), tees & weather-lap seams',
    category: 'Pattern Layout',
    diagramId: 'elbow-gore',
    diagramCaption:
      '4-Piece 90° Gore Elbow: 15° end half-gores, 30° center gores, mirrored symmetrical stations (4→7→4→1→4 + Lap) & 1.5" lap seam.',
    rules: [
      'Always add 2 × insulation thickness to bare pipe OD before computing jacket stretch-out (π × Jacket OD).',
      'Standard 90° 4-piece gore elbow uses 2 end half-gores (15°) and 2 full center gores (30°); miter angle = 90° ÷ (2 × (pieces − 1)).',
      'Symmetrical Shop Station Convention: #1 = Throat (shortest), #4 = CLR (centerline radius, default seam), #7 = Heel (longest), mirroring 4 → 5 → 6 → 7 → 6 → 5 → 4 → 3 → 2 → 1 → 2 → 3 → 4 + Lap.',
      'Orient longitudinal weather-laps downward at 4 or 8 o’clock so water sheds over the seam rather than pooling inside.',
    ],
    formulas: [
      { label: 'Jacket Stretch-Out', value: 'π × (Pipe OD + 2 × Insul Thk) + Lap' },
      { label: 'Miter Angle (N pcs)', value: 'Total Angle ÷ [2 × (N − 1)]' },
      { label: 'Symmetrical Gore Order', value: '4 → 7 (Heel) → 4 → 1 (Throat) → 4 + Lap' },
    ],
    sources: [
      {
        title: 'Practical Sheet and Plate Metal Work',
        authorOrOrg: 'Evan A. Atkins',
        yearOrEdition: 'Pre-1929 (5th Ed.)',
        license: 'Public Domain',
        url: 'https://archive.org/download/practicalsheetpl00atkirich/practicalsheetpl00atkirich.pdf',
      },
      {
        title: 'The Universal Sheet Metal Pattern Cutter',
        authorOrOrg: 'William Neubecker',
        yearOrEdition: '1922',
        license: 'Public Domain',
        url: 'https://archive.org/details/universalsheetme00neub',
      },
      {
        title: 'The New Metal Worker Pattern Book',
        authorOrOrg: 'George W. & Anson O. Kittredge',
        yearOrEdition: '1896',
        license: 'Public Domain',
        url: 'https://archive.org/details/newmetalworkerpa00kittrich',
      },
    ],
  },
  {
    id: 'nb-triangulation',
    title: 'Triangulation & Transitions',
    subtitle: 'Cones, eccentric reducers, oval-to-round & square-to-round transitions',
    category: 'Pattern Layout',
    diagramId: 'triangulation',
    diagramCaption:
      'True-Length Triangle: vertical height H paired with plan run R gives true element slant L = √(H² + R²).',
    rules: [
      'Plan-view lines are foreshortened whenever endpoints sit at different elevations; always swing true length from height H + plan run R.',
      'For square-to-round transitions, divide each 90° circle quadrant into 3–4 equal stations and triangulate from the nearest rectangular corner.',
      'For concentric cone frustums/bevels, outer apex radius R = R₁·s ÷ (R₁ − R₂) and radial arc angle θ = 360° × ((R₁ − R₂) ÷ s); verify outer & inner chords against π·D₁ and π·D₂.',
      'Mark fold lines (break lines) clearly on rectangular-to-round and oval-to-round patterns and add 1"–1.5" seam allowances.',
    ],
    formulas: [
      { label: 'True Element Length', value: 'L = √(Δx² + Δy² + H²)' },
      { label: 'Cone Frustum Angle', value: 'θ = 360° × ((R₁ − R₂) ÷ s)' },
      { label: 'Trammel Chord', value: '2 × R_arc × sin(θ ÷ 2)' },
    ],
    sources: [
      {
        title: 'Triangulation Applied to Sheet Metal Pattern Cutting',
        authorOrOrg: 'F. S. Kidder',
        yearOrEdition: '1920',
        license: 'Public Domain',
        url: 'https://archive.org/details/gri_33125000091153',
      },
      {
        title: "Sheet Metal Workers' Manual",
        authorOrOrg: 'L. Broemel & J. S. Daugherty',
        yearOrEdition: '1918',
        license: 'Public Domain',
        url: 'https://archive.org/download/sheetmetalworker00broe/sheetmetalworker00broe.pdf',
      },
      {
        title: 'NAVEDTRA 14251 — Steelworker, Volume 2',
        authorOrOrg: 'U.S. Navy',
        yearOrEdition: 'Public Release',
        license: 'Public Domain',
        url: 'https://www.globalsecurity.org/military/library/policy/navy/nrtc/14251_fm.pdf',
      },
    ],
  },
  {
    id: 'nb-ufgs-jacketing',
    title: 'Metal Jacketing, Banding & Vapor Barriers',
    subtitle: 'UFGS 23 07 00 pipe/duct jacketing, band centers & cold-service seals',
    category: 'Specs & Standards',
    diagramId: 'jacketing-lap',
    diagramCaption:
      'UFGS Jacketing Detail: 2" watershed lap, 9"–12" SS/Alum band centers, wing seals & continuous vapor retarder on cold lines.',
    rules: [
      'Aluminum jacketing: use 0.016" smooth/stucco-embossed indoors; step up to 0.020"–0.024" outdoors or on large-OD lines; use 0.010"–0.016" T304/T316 SS in fire/corrosive zones.',
      'Band spacing: 9"–12" on center on straight runs using 1/2" or 3/4" × 0.020" bands with wing seals; double-band at butt joints and vertical support rings.',
      'Cold/chilled service (< ambient dew point): maintain an unbroken ASJ/FSK/PVC vapor retarder; seal every lap and butt strip with vapor-barrier mastic/tape and never pierce with screws.',
      'On horizontal outdoor runs, lap circumferential joints away from prevailing wind/rain and keep longitudinal seams on the lower quadrant.',
    ],
    formulas: [
      { label: 'Band Cut Length', value: 'π × Jacket OD + 3.5" (for wing seal)' },
      { label: 'Band Spacing', value: '9"–12" OC (min 2 bands per 36" sheet)' },
      { label: 'Circumferential Lap', value: '2.0" min (watershed overlap)' },
    ],
    sources: [
      {
        title: 'UFGS 23 07 00 — Thermal Insulation for Mechanical Systems',
        authorOrOrg: 'U.S. Army / DoD (WBDG)',
        yearOrEdition: 'Aug 2024',
        license: 'Public Domain',
        url: 'https://legacy.wbdg.org/FFC/DOD/UFGS/UFGS%2023%2007%2000.pdf',
      },
      {
        title: 'UFGS 23 07 00 Overview & Revisions',
        authorOrOrg: 'Whole Building Design Guide (WBDG)',
        yearOrEdition: 'Aug 2024',
        license: 'Public Domain',
        url: 'https://www.wbdg.org/ffc/dod/unified-facilities-guide-specifications-ufgs/ufgs-23-07-00',
      },
      {
        title: 'Mechanical Insulation Design Guide (MIDG)',
        authorOrOrg: 'NIBS / National Insulation Association',
        yearOrEdition: 'Open Reference',
        license: 'Fair-Use Summary / Open Reference',
        url: 'https://www.wbdg.org/article/resources/introduction-mechanical-insulation',
      },
    ],
  },
  {
    id: 'nb-mil-valves',
    title: 'Valves, Flanges & Removable Blankets',
    subtitle: 'MIL-STD-769 / DTIC lagging, bonnet cutouts & expansion joints',
    category: 'Blankets & Lagging',
    diagramId: 'valve-blanket',
    diagramCaption:
      'Valve Box / Blanket Detail: 2"–3" collar overlap onto pipe insulation, bonnet stem clearance & 3"–4" D-ring lacing centers.',
    rules: [
      'Extend valve/flange boxes or removable blankets 2"–3" past the flange face onto adjacent pipe insulation so thermal bridging is eliminated.',
      'Cut bonnet/stem collars cleanly with 0.5"–1.0" packing clearance around gland/stem hardware so valve operation and repacking remain unobstructed.',
      'Space stainless lacing hooks or D-rings 3"–4" on center along removable pad seams; use PTFE-coated fiberglass cloth + high-temp mat core above 450°F.',
      'Install expansion/contraction joints every 12–15 ft on high-temp lines (>400°F) using double-layer staggered joints or compressible mineral wool.',
    ],
    formulas: [
      { label: 'Pipe Collar Overlap', value: '2.0"–3.0" past flange face' },
      { label: 'Lacing / D-Ring Pitch', value: '3.0"–4.0" OC along seam' },
      { label: 'Expansion Joint Pitch', value: '12–15 ft OC (>400°F service)' },
    ],
    sources: [
      {
        title: 'MIL-STD-769 — Thermal Insulation Requirements for Machinery and Piping',
        authorOrOrg: 'U.S. Department of Defense',
        yearOrEdition: 'Military Standard',
        license: 'Public Domain',
        url: 'https://www.abbottaerospace.com/downloads/mil-std-769-thermal-insulation-requirements-for-machinery-and-piping/',
      },
      {
        title: 'DTIC ADA125264 — Handbook of Thermal Insulation',
        authorOrOrg: 'Defense Technical Information Center',
        yearOrEdition: 'Public Release',
        license: 'Public Domain',
        url: 'https://archive.org/stream/DTIC_ADA125264/DTIC_ADA125264_djvu.txt',
      },
    ],
  },
];

export const INSULATION_SYSTEMS_CATALOG: InsulationSystemEntry[] = [
  // CURRENT SYSTEMS (12)
  {
    id: 'sys-fiberglass',
    name: 'Fiberglass (Glass Mineral Wool)',
    era: 'Current',
    category: 'Fibrous',
    astmOrSpec: 'ASTM C547 (Type I / IV)',
    tempRangeF: '0°F to 850°F (1,000°F select)',
    tempMinF: 0,
    tempMaxF: 850,
    kValue100F: '0.23–0.25',
    moistureBehavior: 'Permeable; loses R-value if wet — requires vapor retarder on cold lines',
    cuiNotes: 'Low chloride options meet ASTM C795; keep weather-jacketed outdoors',
    applications: 'Commercial HVAC, domestic hot/chilled water, low/medium-pressure steam',
    fieldNotes: 'Lightest, lowest-cost standard pipe section; needs high-density inserts at hangers.',
  },
  {
    id: 'sys-mineral-wool',
    name: 'Mineral Wool (Rock / Slag Wool)',
    era: 'Current',
    category: 'Fibrous',
    astmOrSpec: 'ASTM C547 / C592 / C612',
    tempRangeF: '0°F to 1,200°F',
    tempMinF: 0,
    tempMaxF: 1200,
    kValue100F: '0.24–0.28',
    moistureBehavior: 'Water-repellent (WR) grades resist liquid water; permeable to vapor',
    cuiNotes: 'WR grades with low leachable chlorides (ASTM C795) preferred for CUI mitigation',
    applications: 'Industrial steam, refinery process piping, acoustic lagging, fire barriers',
    fieldNotes: 'Non-combustible, high acoustic mass, excellent vibration & high-temp durability.',
  },
  {
    id: 'sys-cellular-glass',
    name: 'Cellular Glass (FOAMGLAS)',
    era: 'Current',
    category: 'Rigid Cellular (Inorganic)',
    astmOrSpec: 'ASTM C552',
    tempRangeF: '-450°F to +900°F',
    tempMinF: -450,
    tempMaxF: 900,
    kValue100F: '0.29–0.31',
    moistureBehavior: 'Zero permeability (0.00 perm), completely waterproof closed glass cells',
    cuiNotes: 'Impermeable to water & hydrocarbons; seal joints tightly and use bore coating on vibrating lines',
    applications: 'Cryogenic LNG/LOX, chilled water, underground/direct-buried piping, high-load hanger inserts',
    fieldNotes: 'High compressive strength; brittle under point impact—always pair with protective jacketing.',
  },
  {
    id: 'sys-cal-sil',
    name: 'Calcium Silicate (Asbestos-Free)',
    era: 'Current',
    category: 'Rigid Granular',
    astmOrSpec: 'ASTM C533 (Type I / II)',
    tempRangeF: '100°F to 1,200°F (1,700°F Type II)',
    tempMinF: 100,
    tempMaxF: 1200,
    kValue100F: '0.38–0.42',
    moistureBehavior: 'Absorptive when unjacketed (water-repellent grades available); hot service only',
    cuiNotes: 'Alkaline (pH ~9–10) inhibits steel corrosion when dry, but wet cal-sil pits aluminum—use Polysurlyn',
    applications: 'High-temp steam, power plants, refineries, abuse-resistant walkways, rigid hanger inserts',
    fieldNotes: 'Extreme compressive strength (can be walked on); cut with dust control / PPE.',
  },
  {
    id: 'sys-perlite',
    name: 'Expanded Perlite (Silicate-Bound)',
    era: 'Current',
    category: 'Rigid Granular',
    astmOrSpec: 'ASTM C610',
    tempRangeF: '100°F to 1,200°F',
    tempMinF: 100,
    tempMaxF: 1200,
    kValue100F: '0.42–0.46',
    moistureBehavior: 'Factory silicone water-repellent treatment sheds liquid water up to ~600°F',
    cuiNotes: 'Contains sodium silicate corrosion inhibitor; use Polysurlyn barrier under aluminum jacketing',
    applications: 'Outdoor industrial steam, petrochemical process piping in wet/coastal CUI zones',
    fieldNotes: 'Similar mechanical toughness to cal-sil with built-in hydrophobic treatment.',
  },
  {
    id: 'sys-elastomeric',
    name: 'Closed-Cell Elastomeric Foam',
    era: 'Current',
    category: 'Flexible Cellular',
    astmOrSpec: 'ASTM C534 (Type I / II)',
    tempRangeF: '-297°F to +220°F (300°F HT)',
    tempMinF: -297,
    tempMaxF: 220,
    kValue100F: '0.25–0.27',
    moistureBehavior: 'Built-in closed-cell vapor retarder (~0.03–0.05 perm); glue all seams airtight',
    cuiNotes: 'Low CUI risk when seams are contact-cemented tight; protect outdoors from UV with paint/jacket',
    applications: 'Refrigeration, chilled water, HVAC condensate, copper/stainless cold tubing',
    fieldNotes: 'Fast slip-on/slit-and-glue install; never stretch longitudinally or butt joints will pull open.',
  },
  {
    id: 'sys-pir',
    name: 'Polyisocyanurate (PIR / Trymer)',
    era: 'Current',
    category: 'Rigid Organic Foam',
    astmOrSpec: 'ASTM C591',
    tempRangeF: '-297°F to +300°F',
    tempMinF: -297,
    tempMaxF: 300,
    kValue100F: '0.18–0.20',
    moistureBehavior: 'Low perm closed-cell foam, but ALWAYS requires an external vapor retarder below ambient',
    cuiNotes: 'Use sealed vapor-barrier jacketing & joint sealant on chilled/cryo lines',
    applications: 'Chilled water, ammonia refrigeration, cryogenic LNG/LPG, cold-storage piping',
    fieldNotes: 'Very low k-value allows thinner wall thickness; combustible—check flame/smoke (25/50) ratings.',
  },
  {
    id: 'sys-phenolic',
    name: 'Phenolic Foam',
    era: 'Current',
    category: 'Rigid Organic Foam',
    astmOrSpec: 'ASTM C1126',
    tempRangeF: '-290°F to +250°F',
    tempMinF: -290,
    tempMaxF: 250,
    kValue100F: '0.15–0.17',
    moistureBehavior: 'Closed-cell with factory foil vapor barrier; requires watertight outdoor cladding',
    cuiNotes: 'Historically acidic when wet—specify modern neutral-pH grades and keep strictly dry',
    applications: 'Space-constrained commercial chilled water, risers, and mechanical rooms',
    fieldNotes: 'Lowest k-value among standard rigid foams; excellent 25/50 flame/smoke performance.',
  },
  {
    id: 'sys-aerogel',
    name: 'Silica Aerogel Blanket (Pyrogel / Cryogel)',
    era: 'Current',
    category: 'Nanoporous Blanket',
    astmOrSpec: 'ASTM C1728',
    tempRangeF: '-328°F to +1,200°F (by grade)',
    tempMinF: -328,
    tempMaxF: 1200,
    kValue100F: '0.13–0.15',
    moistureBehavior: 'Super-hydrophobic (sheds liquid water) while remaining vapor-permeable ("breathable")',
    cuiNotes: 'Top-tier CUI defense on hot cyclic lines; wrap tightly and keep dust controlled during cutting',
    applications: 'Tight clearances, offshore/refinery CUI hotspots, steam tracing, cryogenic retrofits',
    fieldNotes: '2–3× thinner than mineral wool for equal R-value; higher material cost offset by space/CUI savings.',
  },
  {
    id: 'sys-microporous',
    name: 'Microporous Silica Board / Blanket',
    era: 'Current',
    category: 'Nanoporous High-Temp',
    astmOrSpec: 'ASTM C1676',
    tempRangeF: '400°F to 1,800°F',
    tempMinF: 400,
    tempMaxF: 1800,
    kValue100F: '0.16–0.20',
    moistureBehavior: 'Hydrophobic grades available; standard grades must stay strictly dry',
    cuiNotes: 'Primarily high-temp above CUI range; encapsulate in foil/glass cloth',
    applications: 'Gas turbines, exhaust ducts, industrial furnaces, ultra-tight high-temp spaces',
    fieldNotes: 'Ultra-low thermal conductivity at extreme temperatures where fibrous blankets lose efficiency.',
  },
  {
    id: 'sys-aes-ceramic',
    name: 'Bio-Soluble AES / Ceramic Fiber Blanket',
    era: 'Current',
    category: 'Refractory Fiber',
    astmOrSpec: 'ASTM C892',
    tempRangeF: '800°F to 2,300°F',
    tempMinF: 800,
    tempMaxF: 2300,
    kValue100F: '0.26–0.32',
    moistureBehavior: 'Permeable; high-temp dry service only',
    cuiNotes: 'Above CUI range; pin with alloy/Inconel weld pins and stainless mesh',
    applications: 'Boiler walls, turbine exhausts, stacks, expansion joint packing, grease-duct fire wrap',
    fieldNotes: 'Prefer low-biopersistence AES (alkaline-earth silicate) wool over RCF wherever temp allows.',
  },
  {
    id: 'sys-removable-blanket',
    name: 'Removable PTFE / Silicone Thermal Blankets',
    era: 'Current',
    category: 'Custom Fabricated Pad',
    astmOrSpec: 'MIL-STD-769 / ASTM C1695',
    tempRangeF: '100°F to 1,000°F+ (by cloth/core)',
    tempMinF: 100,
    tempMaxF: 1000,
    kValue100F: '0.24–0.28 (core)',
    moistureBehavior: 'PTFE or silicone-impregnated fiberglass cloth resists oil, chemicals, and washdown',
    cuiNotes: 'Include bottom drain grommets on outdoor pads so trapped condensate/rain can drain',
    applications: 'Control valves, flanges, strainers, steam traps, pumps, heat-exchanger heads',
    fieldNotes: 'Overlap pipe insulation 2"–3", lace with SS D-rings/hooks at 3"–4" OC, tag with embossed SS ID.',
  },

  // PAST / LEGACY SYSTEMS (6)
  {
    id: 'sys-legacy-85mag',
    name: '85% Magnesia (Legacy Block & Pipe)',
    era: 'Past / Legacy',
    category: 'Historical Industrial',
    astmOrSpec: 'Pre-1973 Fed Spec HH-I-551 (Obsolete)',
    tempRangeF: '100°F to 600°F',
    tempMinF: 100,
    tempMaxF: 600,
    kValue100F: '0.40–0.48',
    moistureBehavior: 'Highly absorptive; softened into chalky paste when wet',
    cuiNotes: 'Prone to severe CUI under leaking canvas/paste jackets',
    applications: '1880s–1970s steam headers, powerhouses, ships, and commercial boiler rooms',
    fieldNotes: 'Composed of ~85% basic magnesium carbonate + ~15% asbestos fiber binder; replaced by asbestos-free Cal-Sil.',
    hazmatWarning: 'HIGH ACM RISK: Presume asbestos-containing until cleared by accredited lab analysis.',
  },
  {
    id: 'sys-legacy-aircell',
    name: 'Corrugated Air-Cell Pipe Covering',
    era: 'Past / Legacy',
    category: 'Historical Commercial',
    astmOrSpec: 'Pre-1975 Commercial Standard (Obsolete)',
    tempRangeF: '60°F to 300°F',
    tempMinF: 60,
    tempMaxF: 300,
    kValue100F: '0.45–0.55',
    moistureBehavior: 'Delaminates and sags rapidly when exposed to water',
    cuiNotes: 'Frequently paired with hand-troweled asbestos cement on elbows and tees',
    applications: '1900s–1970s low-pressure steam, radiators, and domestic hot water piping',
    fieldNotes: 'Recognizable by layered corrugated paperboard cross-section wrapped in paste-glued canvas.',
    hazmatWarning: 'HIGH ACM RISK: Friable corrugated chrysotile paper; never cut, crush, or strip without abatement.',
  },
  {
    id: 'sys-legacy-molded-acm',
    name: 'Molded Amosite / Chrysotile & Mudded Fittings',
    era: 'Past / Legacy',
    category: 'Historical Marine & Heavy Industrial',
    astmOrSpec: 'Legacy MIL / Navy & Plant Specs (Obsolete)',
    tempRangeF: '100°F to 1,200°F',
    tempMinF: 100,
    tempMaxF: 1200,
    kValue100F: '0.38–0.50',
    moistureBehavior: 'Fibrous/chalky; wire-laced and finished with hard-setting asbestos cement',
    cuiNotes: 'Often hidden beneath newer fiberglass straight runs at old elbow/tee fittings',
    applications: 'Pre-1981 shipboard steam, pulp mills, refineries, institutional tunnels',
    fieldNotes: 'Even when straight runs were upgraded to fiberglass, legacy mudded elbows/valves often remain.',
    hazmatWarning: 'HIGH ACM RISK: Stop work immediately and notify licensed abatement personnel.',
  },
  {
    id: 'sys-legacy-cork',
    name: 'Natural Corkboard & Molded Cork Pipe Covering',
    era: 'Past / Legacy',
    category: 'Historical Cold / Cryo',
    astmOrSpec: 'Pre-1960 Cold Storage Standard',
    tempRangeF: '-100°F to +150°F',
    tempMinF: -100,
    tempMaxF: 150,
    kValue100F: '0.27–0.32',
    moistureBehavior: 'Naturally semi-closed-cell bark; sealed with hot asphalt/bitumen mastic',
    cuiNotes: 'Brittle with age; asphalt vapor seals crack over decades, allowing ice buildup',
    applications: 'Early 1900s–1960s ice plants, breweries, brine lines, and cold-storage rooms',
    fieldNotes: 'Replaced by cellular glass, PIR, and elastomeric foam; dark brown granular texture.',
  },
  {
    id: 'sys-legacy-hairfelt',
    name: 'Animal Hair-Felt & Tar-Paper Anti-Sweat',
    era: 'Past / Legacy',
    category: 'Historical Anti-Sweat',
    astmOrSpec: 'Pre-1960s Trade Practice',
    tempRangeF: '32°F to 180°F',
    tempMinF: 32,
    tempMaxF: 180,
    kValue100F: '0.26–0.30',
    moistureBehavior: 'Absorbs moisture if tar-paper/canvas jacket fails; prone to rot and odor',
    cuiNotes: 'Saturated hair-felt holds water directly against iron/copper pipe walls',
    applications: 'Historic cold-water anti-sweat lines, shipboard piping, early HVAC',
    fieldNotes: 'Layered brown/gray cattle-hair felt bound with twine and painted canvas; check adjacent fittings for ACM.',
  },
  {
    id: 'sys-legacy-diatomaceous',
    name: 'Diatomaceous Earth / Superex High-Temp Block',
    era: 'Past / Legacy',
    category: 'Historical High-Temp',
    astmOrSpec: 'Legacy High-Temp Standard (Superseded)',
    tempRangeF: '600°F to 1,900°F',
    tempMinF: 600,
    tempMaxF: 1900,
    kValue100F: '0.50–0.65',
    moistureBehavior: 'Porous silica skeleton; used as inner high-temp layer under 85% magnesia',
    cuiNotes: 'Operated above CUI range; brittle during demolition',
    applications: '1920s–1970s superheated steam headers, boilers, and kiln ducts',
    fieldNotes: 'Historically used as inner layer with outer 85% magnesia; often contained asbestos binder.',
    hazmatWarning: 'ACM & SILICA RISK: Historical blends frequently contained asbestos + crystalline silica.',
  },
];
