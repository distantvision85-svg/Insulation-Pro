export type TradeNotebookDiagramId =
  | 'elbow-gore'
  | 'triangulation'
  | 'jacketing-lap'
  | 'valve-blanket';

export interface TradeNotebookSource {
  title: string;
  authorOrOrg: string;
  yearOrEdition: string;
  license: 'Public Domain' | 'CC-BY 4.0 Open Textbook' | 'Free Open-Access (Copyrighted)';
  url: string;
}

export interface TradeNotebook {
  id: string;
  title: string;
  subtitle: string;
  category: 'Pattern Layout' | 'Specs & Standards' | 'Blankets & Lagging';
  diagramId: TradeNotebookDiagramId;
  diagramCaption: string;
  rules: string[];
  formulas: { label: string; value: string }[];
  sources: TradeNotebookSource[];
}

export const TRADE_NOTEBOOKS: TradeNotebook[] = [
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
      'Triangulation (Eccentric Reducers, Square-to-Round): Used when surfaces neither stay parallel nor share one apex; pair every foreshortened plan-view distance with vertical height H in a right triangle (TL = √(plan² + H²)) and unfold sequentially.',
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
    subtitle: 'Parallel-line gore elbows, tees, miters & weather-lap seams',
    category: 'Pattern Layout',
    diagramId: 'elbow-gore',
    diagramCaption:
      '4-Piece 90° Gore Elbow: 15° end half-gores, 30° center gores, 12-station half-profile projection & 1.5" lap seam.',
    rules: [
      'Always add 2 × insulation thickness to bare pipe OD before computing jacket stretch-out (π × Jacket OD).',
      'Standard 90° 4-piece gore elbow uses 2 end half-gores (15°) and 2 full center gores (30°); miter angle = 90° ÷ (2 × (pieces − 1)).',
      'Orient longitudinal weather-laps downward at 4 or 8 o’clock so water sheds over the seam rather than pooling inside.',
      'Add 1.5"–2.0" circumferential overlap on straight jacketing and 1.0"–1.5" swedged/crimped gore lap on metal fittings.',
    ],
    formulas: [
      { label: 'Jacket Stretch-Out', value: 'π × (Pipe OD + 2 × Insul Thk) + Lap' },
      { label: 'Miter Angle (N pcs)', value: 'Total Angle ÷ [2 × (N − 1)]' },
      { label: 'Division Step (12-div)', value: 'Stretch-Out ÷ 12 (or ÷ 16 large OD)' },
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
    subtitle: 'Cones, eccentric reducers, breeches & square-to-round transitions',
    category: 'Pattern Layout',
    diagramId: 'triangulation',
    diagramCaption:
      'True-Length Triangle: vertical height H paired with plan run R gives true element slant L = √(H² + R²).',
    rules: [
      'Plan-view lines are foreshortened whenever endpoints sit at different elevations; always swing true length from height H + plan run R.',
      'For square-to-round transitions, divide each 90° circle quadrant into 3–4 equal stations and triangulate from the nearest rectangular corner.',
      'For concentric cone frustums/bevels, outer apex radius R = R₁·s ÷ (R₁ − R₂) and radial arc angle θ = 360° × (R₁ ÷ R) = 360° × ((R₁ − R₂) ÷ s); verify outer & inner chords against π·D₁ and π·D₂.',
      'Mark fold lines (break lines) clearly on rectangular-to-round patterns and add 1"–1.5" Pittsburgh or standing-seam allowances.',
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
        yearOrEdition: 'Aug 2024 Master',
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
        yearOrEdition: 'Online Reference',
        license: 'Free Open-Access (Copyrighted)',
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
