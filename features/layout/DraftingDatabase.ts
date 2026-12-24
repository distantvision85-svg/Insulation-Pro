import { DraftingProcedure } from '../../types';

export const DRAFTING_DATABASE: Record<string, DraftingProcedure> = {
  'tee': {
    method: 'Parallel Line',
    authority: 'Daugherty (1922) & BCcampus Level 1 (CC-BY 4.0)',
    standardReference: 'FIG. 95–99: Parallel-Line Tee & Header Opening Development',
    steps: [
      {
        phase: 'Descriptive',
        title: 'Side Elevation & Apparent Miter (FIG. 96)',
        description: 'Draw the main pipe circle with the branch centered on top. Divide the branch Profile into equal spaces (12 standard in the field, 16 textbook, or higher for CNC) and drop vertical lines onto the main pipe arc to locate apparent miter points A–E–A.',
        technicalNote: 'Station 1 & mid-station land on the top crown (E); quarter-circle side stations drop deepest onto the header walls (A).'
      },
      {
        phase: 'Projection',
        title: 'Front Elevation & Developed Miter (FIG. 97)',
        description: 'Project horizontal lines across from points A–H on the Side Elevation to intersect vertical drop lines from the 90°-rotated Front Profile, tracing the smooth Developed Miter Line.',
        technicalNote: 'Depth at azimuth φ = (R_hdr − √(R_hdr² − (R_br·sin φ)²)) / sin α + R_br·(1 + cos φ)·cot α.'
      },
      {
        phase: 'Development',
        title: 'Whole Pattern of Tee (FIG. 98)',
        description: 'Lay out the Line of Stretchout (π·D) into equal spaces 1–N–1 plus Lock/Lap. Measure down from the straight top edge so crown stations are shortest (high) and side stations extend deepest (low) to wrap the header.',
        technicalNote: 'Connect all points with a smooth continuous curve; add lock/lap allowance on the longitudinal seam.'
      },
      {
        phase: 'Development',
        title: 'Opening in Main Pipe (FIG. 99)',
        description: 'Step off the true main-pipe arc distances A–B–C–D–E–F–G–H–A along a vertical Line of Stretchout and intersect with vertical lines dropped from the Front Elevation to trace the exact header cutout.',
        technicalNote: 'Arc width around header = 2 · R_hdr · arcsin(R_br / R_hdr); axial length at 90° = Branch OD.'
      }
    ]
  },
  'bullhead-tee': {
    method: 'Parallel Line',
    authority: 'Daugherty (1922) / Neubecker (1905) / NAVEDTRA 14251',
    standardReference: '45° Mitered Bullhead V-Crotch Parallel-Line Development',
    steps: [
      {
        phase: 'Descriptive',
        title: '45° V-Crotch Elevation & Profile',
        description: 'Draw both opposing runs and the centered bull branch. Strike two 45° miter planes inward from the top shoulders (±R_branch, top of run) to meet at the V-crotch apex on the branch centerline, with a vertical butt seam below the apex.',
        technicalNote: 'At 45°, vertical V-crotch drop = R_branch · tan(45°) = R_branch (meets exact run centerline for equal ODs).'
      },
      {
        phase: 'Projection',
        title: 'Branch Profile Division & Element Drop',
        description: 'Divide the bull branch half-profile into equal spaces (12 standard in field, up to 128 for CNC) and drop vertical element lines down to intersect the left and right 45° miter lines.',
        technicalNote: 'Cutback at station φ = R_branch · (1 − |cos φ|) + bead allowance.'
      },
      {
        phase: 'Development',
        title: 'Downward V-Crotch Branch Pattern',
        description: 'Lay out the Line of Stretchout (π·D_branch) plus Lap from a straight top edge. Transfer element drops downward so shoulders (1 & mid) are shortest (high) and front/back centerline ears drop deepest into the V-crotch.',
        technicalNote: 'Connect stations with smooth symmetric arches meeting cleanly at the two downward V-crotch points.'
      },
      {
        phase: 'Development',
        title: 'Opposing Run 45° Miter Cuts',
        description: 'Develop each opposing run with a 45° miter above the apex and a square butt cut below the centerline; add concentric reducer collars when Run OD differs from Branch OD.',
        technicalNote: 'Full run 45° miter cutback = 2 · R_run · tan(45°) = Run OD.'
      }
    ]
  },
  'gored-elbow': {
    method: 'Parallel Line',
    authority: 'F. S. Kidder (1918) & BCcampus Level 1 (CC-BY 4.0)',
    standardReference: 'Multi-Piece Round Elbow Parallel-Line Miter Method',
    steps: [
      {
        phase: 'Descriptive',
        title: 'Elbow Sweep & Miter Angle Division',
        description: 'Strike the inner throat, centerline (CLR), and outer heel arcs for the total elbow angle. Divide into N pieces using two half-size end gores and (N − 2) full center gores.',
        technicalNote: 'Miter angle θ = Total Angle ÷ [2 × (N − 1)]; end gore angle = θ, center gore angle = 2θ.'
      },
      {
        phase: 'Projection',
        title: 'Half-Profile Division onto First Miter',
        description: 'Draw a half-circle profile on the square end of the first gore, divide it into equal spaces (12 field standard = 6 half-spaces, or higher for CNC), and project parallel lines up to intersect the first miter line.',
        technicalNote: 'Full center gore ordinate at azimuth φ = 2·(CLR + R·cos φ)·tan(θ) + crimp/bead allowance.'
      },
      {
        phase: 'Development',
        title: 'Stretchout & Symmetric Gore Sine Curve',
        description: 'Lay out π·D plus lap along the horizontal Centerline / Line of Stretchout. Measure half of each full-gore ordinate above and below the centerline to trace both symmetric miter edges.',
        technicalNote: 'End gore pattern is exactly half the center-gore height from a flat square base up to the first miter curve.'
      },
      {
        phase: 'Development',
        title: 'Alternating Seam Nesting & Weather Lap',
        description: 'Rotate alternate gores 180° when nesting on flat sheet stock to eliminate scrap between sine waves, and orient longitudinal seams downward at 4 or 8 o’clock to shed water.',
        technicalNote: 'Add 1.5"–2.0" lap on longitudinal seam and 0.5" swedge/crimp allowance on mating gore edges.'
      }
    ]
  },
  'offset': {
    method: 'Parallel Line',
    authority: 'Daugherty (1922) & BCcampus Level 1 (CC-BY 4.0)',
    standardReference: 'Pipe on a Miter — Parallel-Line Double-Miter Offset',
    steps: [
      {
        phase: 'Descriptive',
        title: 'Offset Triangle & Travel Centerline',
        description: 'Lay out the horizontal Offset and vertical Run at 90° to form the right triangle. The hypotenuse is the true centerline Travel length of the diagonal middle section.',
        technicalNote: 'Travel = √(Offset² + Run²); total deflection angle = arctan(Offset / Run).'
      },
      {
        phase: 'Projection',
        title: 'Half-Angle Miter & Profile Projection',
        description: 'Bisect the deflection angle at both elbows so each joint uses an identical half-miter angle. Divide the end profile into equal spaces (12 field default) and project parallel lines to the miter line.',
        technicalNote: 'Miter angle θ = ½ · arctan(Offset / Run); max heel-to-throat cutback = OD · tan(θ).'
      },
      {
        phase: 'Development',
        title: 'Flat Stretchout & Miter Cut Curve',
        description: 'Lay out the Line of Stretchout (π·D + lap) along a straight square baseline. Plot baseline-shifted ordinates upward to trace the smooth cosine miter curve.',
        technicalNote: 'Ordinate at azimuth φ = R · (1 + cos φ) · tan(θ); throat = 0, heel = 2·R·tan(θ).'
      }
    ]
  },
  'cone': {
    method: 'Radial Line',
    authority: 'Daugherty (1922), Atkins & BCcampus Level 1 (CC-BY 4.0)',
    standardReference: 'Right Circular Cone Frustum — Radial-Line Development',
    steps: [
      {
        phase: 'Descriptive',
        title: 'Elevation & True Slant Height (s)',
        description: 'Draw the right-cone frustum elevation with Base OD (D₁), Top OD (D₂), and vertical Height (H). Extend the tapering sides upward until they meet at the true apex.',
        technicalNote: 'Slant height s = √(H² + (R₁ − R₂)²); full outer apex radius R = R₁·s / (R₁ − R₂).'
      },
      {
        phase: 'Projection',
        title: 'Inner Radius & Radial Sector Angle (θ)',
        description: 'Subtract the frustum slant height from the outer apex radius to get the inner cut radius (r = R − s). Compute the exact central sweep angle from the base circumference divided by R.',
        technicalNote: 'Sector angle θ = (π·D₁ / R) × (180/π) = 360° × (R₁ / R) = 360° × ((R₁ − R₂) / s).'
      },
      {
        phase: 'Development',
        title: 'Trammel Arc Sweep: Pipe Fit r, Insul. R, Bead, Crimp, Hem & Lap',
        description: 'From a common center punch, sweep the Inner Pipe Fit arc at r, Net Outer Insulation arc at R, Bead arc at (R + Bead), and Outer Cut arc at (R + Bead + Crimp). Add the Hem fold along one radial edge and Seam Lap along the mating edge, then step off the outer/inner chords before cutting.',
        technicalNote: 'Chord = 2·R_arc·sin(θ/2); total sweep θ = (π·D₁ + Lap + Hem) / R × (180/π).'
      }
    ]
  },
  'reducer': {
    method: 'Triangulation',
    authority: 'F. S. Kidder (1920) & NAVEDTRA 14251',
    standardReference: 'Concentric & Eccentric Transition — Triangulation Method',
    steps: [
      {
        phase: 'Descriptive',
        title: 'Plan View Alignment & Circle Division',
        description: 'Draw both large (D₁) and small (D₂) circles in Plan view (shifted by Offset for eccentric reducers). Divide both circles into equal corresponding stations (12 field default, up to 128 CNC).',
        technicalNote: 'Every foreshortened plan line between top and bottom stations is paired with vertical Height (H).'
      },
      {
        phase: 'Projection',
        title: 'True-Length Right-Triangle Diagram',
        description: 'Compute true lengths for both primary elements (B_i → T_i) and secondary diagonals (B_i → T_{i+1}) using a right-angle true-length diagram with vertical leg H and horizontal leg equal to plan distance.',
        technicalNote: 'True Length = √(Δx² + Δy² + H²); chord step = 2·R·sin(π/N) on each circle.'
      },
      {
        phase: 'Development',
        title: 'Sequential Triangle Unfolding',
        description: 'Start along the seam element, then alternate swinging true diagonal arcs and top/bottom chord arcs with dividers to lock each triangle in flat metal without distortion.',
        technicalNote: 'Add tangent lap along the final closing element so the seam rolls cleanly without binding.'
      }
    ]
  },
  'square-to-round': {
    method: 'Triangulation',
    authority: 'BCcampus Level 1 (CC-BY 4.0) & Broemel / Daugherty (1918)',
    standardReference: 'On-Centre & Off-Centre Square-to-Round Triangulation',
    steps: [
      {
        phase: 'Descriptive',
        title: 'Plan View Quadrant Division',
        description: 'Draw the rectangular/square base (W × L) and round top collar (D) in Plan view. Divide the round collar into equal quadrant stations (12 field default = 3 per quadrant, or higher for CNC) and connect each quadrant to its nearest base corner.',
        technicalNote: 'Each flat triangular side is bounded by a base edge and two corner-to-quadrant fold lines.'
      },
      {
        phase: 'Projection',
        title: 'True-Length Fan Lines from Base Corners',
        description: 'Transfer every plan-view radial distance from corners C1–C4 to the round collar stations onto a true-length triangle of height H to find the true slant length of every triangulation rib.',
        technicalNote: 'True Length = √((x_top − x_corner)² + (y_top − y_corner)² + H²); top chord = D·sin(π/N).'
      },
      {
        phase: 'Development',
        title: 'Base-Edge & Quadrant Fan Unfolding',
        description: 'Start at the back-side midpoint seam (M0 → T0), swing to corner C1, fan through all Q1 top stations using top-chord steps, then swing to C2 and repeat around all four quadrants back to M0.',
        technicalNote: 'Lightly brake-crease along the corner fan lines (fold lines) to transition smoothly from square to round.'
      }
    ]
  }
  ,
  'offset-tee': {
    method: 'Parallel Line',
    authority: 'Daugherty (1922) & MICA Commercial/Industrial Standards',
    standardReference: 'Eccentric / Offset Branch-on-Header Parallel-Line Development',
    steps: [
      {
        phase: 'Descriptive',
        title: 'Eccentric End Elevation',
        description: 'Draw the main header circle and shift the branch centerline laterally by the eccentricity offset (e). Verify the outer branch wall stays tangent to or inside the header OD.',
        technicalNote: 'Maximum feasible offset without overhang is e_max = R_hdr − R_br.'
      },
      {
        phase: 'Projection',
        title: 'Asymmetric Station Drop',
        description: 'Divide the branch profile into equal spaces (12 field standard) and drop vertical projection lines onto the main header arc to capture the asymmetric high-side and low-side miter drops.',
        technicalNote: 'Drop at azimuth φ = R_hdr − √(R_hdr² − (e + R_br·sin φ)²).'
      },
      {
        phase: 'Development',
        title: 'Offset Saddle Pattern & Orientation Mark',
        description: 'Lay out π·D_branch + lap along the stretchout line, transfer each asymmetric drop downward, and stamp the HIGH / OFFSET side on the metal so the saddle cannot be rolled backwards.',
        technicalNote: 'Always verify seam placement on the dry/downward side before cutting.'
      }
    ]
  },
  'true-wye': {
    method: 'Parallel Line',
    authority: 'NAVEDTRA 14251 & SMACNA Sheet Metal Layout',
    standardReference: '3-Way True Y (Breeching / Y-Branch) Parallel-Line Development',
    steps: [
      {
        phase: 'Descriptive',
        title: 'Y-Junction Bisector Miter Planes',
        description: 'Lay out the main trunk and both symmetrical branch centerlines at the branch spread angle. Bisect the angle between trunk and each branch, plus the vertical crotch seam between the two branches.',
        technicalNote: 'Symmetric branches share an identical pattern rolled in mirror pairs.'
      },
      {
        phase: 'Projection',
        title: 'Branch Profile Projection to Crotch & Trunk Miters',
        description: 'Divide the branch half-profile into equal spaces and project parallel elements onto both the trunk-to-branch miter and the inner branch-to-branch crotch miter.',
        technicalNote: 'Each ordinate takes the shorter intersection where the two miter planes cross.'
      },
      {
        phase: 'Development',
        title: 'Pair of Mirror Branch Patterns',
        description: 'Develop π·D_branch + lap along a straight baseline, plot all ordinates smoothly across the crotch apex, and cut two matching pieces (left and right branch) with alternating weather laps.',
        technicalNote: 'Add 0.5"–0.625" crimp or bead allowance on mating crotch edges.'
      }
    ]
  },
  'pipe-on-cone': {
    method: 'Parallel Line',
    authority: 'A. Dickason (Geometry of Sheet Metal Work) & Kidder',
    standardReference: 'Cylindrical Branch Intersecting Right Cone Frustum',
    steps: [
      {
        phase: 'Descriptive',
        title: 'Cone Frustum & Branch Elevation',
        description: 'Draw the cone frustum with Base OD, Top OD, and vertical Height, then position the branch axis at the specified elevation height and intersection angle.',
        technicalNote: 'Local cone radius decreases linearly with elevation: R(z) = R_base − (R_base − R_top)·(z / H).'
      },
      {
        phase: 'Projection',
        title: 'Horizontal Cutting-Plane Intersections',
        description: 'Divide the branch circle into equal stations. At each station height, find the circular horizontal section of the cone and locate where the branch element pierces that circle.',
        technicalNote: 'Station reach adjusts for both cone taper slope and branch inclination.'
      },
      {
        phase: 'Development',
        title: 'Branch Saddle Stretchout',
        description: 'Transfer every true element length onto the branch stretchout (π·D_branch + lap) and fair a smooth curve through the stations, adding seam lap on the downhill side.',
        technicalNote: 'Test-fit the collar on the cone before scribing the cone cutout opening.'
      }
    ]
  },
  'conical-cap': {
    method: 'Radial Line',
    authority: 'Daugherty (1922) & MICA Weatherproofing Standards',
    standardReference: 'Full Conical Weather Hood / Tank Cap Radial-Line Pattern',
    steps: [
      {
        phase: 'Descriptive',
        title: 'Base Diameter & Peak Height',
        description: 'Establish the insulated base OD (D) and peak rise (H) to guarantee positive rainwater runoff (typically 15°–30° minimum pitch).',
        technicalNote: 'Slant radius s = √((D/2)² + H²).'
      },
      {
        phase: 'Projection',
        title: 'Sector Angle & Chord Verification',
        description: 'Calculate the flat pattern sector angle θ = 360° × (R_base / s) and outer chord = 2·s·sin(θ/2) to check sheet-width fit.',
        technicalNote: 'A steeper peak reduces θ and leaves a larger pie-slice cutout.'
      },
      {
        phase: 'Development',
        title: 'Radial Arc Sweep & Seam Lap',
        description: 'Center-punch the apex on flat sheet, swing the outer arc at radius s, step off the chord to verify arc length π·D, and add a straight seam lap tab along one radial edge.',
        technicalNote: 'Snip a small 1/4" relief hole at the apex before forming so the peak closes cleanly without kinking.'
      }
    ]
  },
  'oblique-cone': {
    method: 'Triangulation',
    authority: 'F. S. Kidder (1920) & A. Dickason',
    standardReference: 'Oblique / Scalene Cone Frustum Triangulation',
    steps: [
      {
        phase: 'Descriptive',
        title: 'Plan View Offset & Circle Stations',
        description: 'Plot the base circle (D₁) and shifted top circle (D₂) separated by slant offset (e) in Plan view. Divide both circles into equal numbered stations.',
        technicalNote: 'Because the axis is tilted, element lengths vary continuously from shortest throat to longest heel.'
      },
      {
        phase: 'Projection',
        title: 'True-Length Elements & Diagonals',
        description: 'Compute primary element lengths (B_i → T_i) and secondary diagonals (B_i → T_{i+1}) using vertical Height (H) in a true-length right-triangle diagram.',
        technicalNote: 'True Length = √(Δx² + Δy² + H²).'
      },
      {
        phase: 'Development',
        title: 'Triangulated Flat Unfolding',
        description: 'Unfold sequentially from the seam line using dividers set to true element lengths, diagonals, and base/top chord steps, then add longitudinal seam lap.',
        technicalNote: 'Keep the seam along the shortest or side element to minimize forming twist.'
      }
    ]
  },
  'oval-to-round': {
    method: 'Triangulation',
    authority: 'SMACNA HVAC & Industrial Sheet Metal Layout',
    standardReference: 'Flat-Oval to Round Transition Triangulation',
    steps: [
      {
        phase: 'Descriptive',
        title: 'Oval Base & Round Collar Plan',
        description: 'Draw the flat-oval base (overall length L, width W, straight flats L − W) and centered round collar (OD) in Plan view, dividing both perimeters into matching stations.',
        technicalNote: 'Base perimeter = π·W + 2·(L − W).'
      },
      {
        phase: 'Projection',
        title: 'True-Length Element Calculation',
        description: 'Measure horizontal plan distances between matching base and top stations and combine with transition Height (H) to obtain true element lengths.',
        technicalNote: 'Straight oval flats form flat triangular facets; semi-circular ends form conical fans.'
      },
      {
        phase: 'Development',
        title: 'Pattern Unfolding & Brake Creases',
        description: 'Lay out the triangulated flat pattern symmetrically from the seam, mark the transition lines between flat sides and curved ends, and roll the curved ends gently.',
        technicalNote: 'Add 1.5"–2.0" lap along the closing seam.'
      }
    ]
  },
  'pipe-sphere': {
    method: 'Parallel Line',
    authority: 'MICA Industrial Insulation & Vessel Nozzle Standards',
    standardReference: 'Cylindrical Nozzle Intersecting Spherical Vessel / Dish Head',
    steps: [
      {
        phase: 'Descriptive',
        title: 'Sphere Radius & Nozzle Eccentricity',
        description: 'Establish the insulated sphere OD and nozzle OD, plus any radial offset (e) from the sphere pole.',
        technicalNote: 'For a centered nozzle (e = 0), every ordinate is identical; radial offset produces an asymmetric saddle.'
      },
      {
        phase: 'Projection',
        title: 'Spherical Surface Drop at Each Station',
        description: 'Divide the nozzle circumference into equal stations and compute the vertical drop from the sphere pole to the spherical shell surface at each point.',
        technicalNote: 'Drop = R_sphere − √(R_sphere² − (x² + z²)).'
      },
      {
        phase: 'Development',
        title: 'Nozzle Collar Pattern & Flashing Flange',
        description: 'Lay out π·D_nozzle + lap along a straight baseline, transfer each station drop downward, and add a 5/8"–3/4" notched flange if flashing directly onto the head jacket.',
        technicalNote: 'Caulk and band the notched flange under the uphill head gore.'
      }
    ]
  },
  'endcap-1pc': {
    method: 'Radial Line',
    authority: 'MICA Plate 15 & Standard Jacketing Practice',
    standardReference: '1-Piece Blind End Cap (Turned Flange Disc)',
    steps: [
      {
        phase: 'Descriptive',
        title: 'Insulated Bend Radius & Flange Allowance',
        description: 'Compute the insulated outer radius R_bend = (Pipe OD + 2 × Insulation Thickness) / 2 and add the turned flange width (typically 5/8" or 3/4") for the cut radius R_cut.',
        technicalNote: 'Blank square required = 2 × R_cut.'
      },
      {
        phase: 'Development',
        title: 'Scribe Concentric Circles & Crimp Flange',
        description: 'Center-punch flat sheet, scribe the inner bend circle (R_bend) and outer cut circle (R_cut), cut the outer disc, and notch or burring-machine the flange 90° to slip over the pipe jacket.',
        technicalNote: 'Seal the perimeter joint with elastomeric caulk and secure with a stainless band or screws.'
      }
    ]
  },
  'endcap-2pc': {
    method: 'Radial Line',
    authority: 'MICA Pipe Penetration & Split End Cap Convention',
    standardReference: '2-Piece Split Penetration End Cap (Inner Tab + Outer Flush)',
    steps: [
      {
        phase: 'Descriptive',
        title: 'Concentric Pipe Hole, Bend Circle & Cut Circle',
        description: 'Determine three radii from a shared centerline: inner pipe hole (R_pipe), insulation jacket bend circle (R_bend), and outer flange cut circle (R_cut = R_bend + flange).',
        technicalNote: 'Use a 2-piece split cap whenever the cap must close around a continuous pipe or hanger.'
      },
      {
        phase: 'Development',
        title: 'Inner Half (Full Lap Tab) & Outer Half (Flush Centerline)',
        description: 'Cut the Inner Half extending past the centerline by the full Lap allowance (e.g. 1.0"–1.5") on both legs. Cut the Outer Half flush at the exact centerline so it overlaps cleanly over the Inner Half.',
        technicalNote: 'Orient the horizontal split seam so the upper/outer half sheds water over the lower/inner lap tab.'
      }
    ]
  },
  'valve-box': {
    method: 'Parallel Line',
    authority: 'ASME B16.5 / B16.10 & MICA Removable Box Standards',
    standardReference: 'ASME Valve & Flange Box Wrapper + 2-PC Split End Discs',
    steps: [
      {
        phase: 'Descriptive',
        title: 'ASME Envelope & Bolt-Pull Clearance',
        description: 'Look up the ASME B16.5 flange OD and B16.10 face-to-face length for the pipe size and pressure class. Add insulation thickness to the flange OD and bolt-pull clearance to both ends.',
        technicalNote: 'Box OD = Flange OD + 2 × Insulation Thickness; Box Length = Face-to-Face + 2 × Bolt Pull.'
      },
      {
        phase: 'Projection',
        title: 'Bonnet Neck & Stem Cutout',
        description: 'For gate, globe, ball, or control valves, locate the centered bonnet neck cutout on top of the rectangular wrapper so the packing gland and handwheel remain accessible.',
        technicalNote: 'Keep the bonnet cutout clear of the packing nuts for routine plant maintenance.'
      },
      {
        phase: 'Development',
        title: 'Box Wrapper & Matched 2-PC Split End Discs',
        description: 'Cut the rectangular body wrapper (π·Box OD + Lap × Box Length) with longitudinal seam at the bottom, and fabricate two pairs of 2-PC split end discs sized to step down to the insulated pipe OD.',
        technicalNote: 'Install toggle latches or stainless banding for removable inspection access.'
      }
    ]
  },
  'expansion-joint': {
    method: 'Parallel Line',
    authority: 'MICA Expansion Joint & Removable Blanket Standards',
    standardReference: 'Bellows Expansion Joint Oversized Cover & End Collars',
    steps: [
      {
        phase: 'Descriptive',
        title: 'Bellows OD Clearance & Axial Movement',
        description: 'Size the cover OD over the widest bellows convolution or tie-rod diameter plus insulation thickness, and add 3" minimum overlapping collar length on each side of the bellows.',
        technicalNote: 'Never restrict axial bellows compression; allow one end collar to slide freely.'
      },
      {
        phase: 'Development',
        title: 'Cylindrical Wrapper, End Rings & Lacing Hardware',
        description: 'Lay out the rectangular cover wrapper (π·Cover OD + Lap × Total Cover Length) and two stepped end rings. Space D-rings or lacing hooks every 3.5" along the removable seam.',
        technicalNote: 'Double-check hot/cold thermal travel so the sliding end never uncovers bare pipe.'
      }
    ]
  },
  'roof-flashing': {
    method: 'Parallel Line',
    authority: 'SMACNA Architectural Sheet Metal & MICA Roof Penetration',
    standardReference: 'Pitched Roof Pipe Flashing / Storm Collar Development',
    steps: [
      {
        phase: 'Descriptive',
        title: 'Roof Pitch Angle & Elliptical Opening',
        description: 'Convert roof slope (rise/12) to pitch angle θ. The roof opening around the vertical insulated stack is an ellipse with minor axis = Stack OD and major axis = Stack OD / cos(θ).',
        technicalNote: 'Max collar vertical drop from uphill to downhill side = Stack OD · tan(θ).'
      },
      {
        phase: 'Projection',
        title: 'Parallel-Line Collar Ordinates',
        description: 'Divide the vertical stack circumference into equal stations and project downward to the pitched roof plane to determine each station drop.',
        technicalNote: 'Drop at azimuth φ = R_stack · (1 − cos φ) · tan(θ).'
      },
      {
        phase: 'Development',
        title: 'Flashing Cone/Collar & Uphill Storm Collar',
        description: 'Develop π·D_stack + lap along the top baseline, plot the smooth roof-pitch curve, add a notched base flange to rivet/solder to the roof deck plate, and cap with a caulked storm collar.',
        technicalNote: 'Place the longitudinal seam on the downhill side away from direct roof runoff.'
      }
    ]
  },
  'vessel-head': {
    method: 'Parallel Line',
    authority: 'ASME Sec. VIII (2:1 Ellipsoidal / Hemispherical) & MICA Tank Standards',
    standardReference: 'Orange-Peel Vessel Head Gores & Rectangular Duct Wrapper',
    steps: [
      {
        phase: 'Descriptive',
        title: 'Head Profile Meridian & Gore Count',
        description: 'Determine the insulated vessel diameter and head profile (2:1 ellipsoidal, hemispherical, or torispherical). Select gore count (typically 8–24) so base gore width fits standard 36" or 48" sheet stock.',
        technicalNote: 'In Rectangular Duct mode, stretchout = 2·(W_insul + H_insul) + corner/seam allowance.'
      },
      {
        phase: 'Projection',
        title: 'Meridian Arc Stations & Half-Widths',
        description: 'Divide the curved meridian from knuckle (0°) to pole (90°) into equal arc stations. At each station, compute the local circumferential gore width = (π·D_local / N_gores) + lap.',
        technicalNote: 'Add a circular crown cap disc at the pole so narrow gore tips do not bunch.'
      },
      {
        phase: 'Development',
        title: 'Symmetric Gore Template & Interlocking Nest',
        description: 'Draw a vertical gore centerline, mark each meridian station height, plot half-widths left and right, fair both curved edges, and invert alternate gores on the sheet to minimize scrap.',
        technicalNote: 'Pre-roll gores gently along the meridian curve and band with circumferential floating rings.'
      }
    ]
  },
  'duct-elbow': {
    method: 'Radial Line',
    authority: 'SMACNA HVAC Duct Construction Standards',
    standardReference: 'Rectangular Radiused Duct Elbow (Cheeks, Throat & Heel)',
    steps: [
      {
        phase: 'Descriptive',
        title: 'Insulated Duct Dimensions & Throat/Heel Radii',
        description: 'Add 2 × insulation thickness to both duct width (W in turn plane) and depth (D). Set the inner throat radius (r_t) and outer heel radius (r_h = r_t + W).',
        technicalNote: 'Standard full-radius elbows use r_t = W (centerline radius = 1.5·W).'
      },
      {
        phase: 'Development',
        title: 'Two Curved Cheeks + Throat & Heel Wrappers',
        description: 'Sweep concentric inner (r_t) and outer (r_h) arcs across the turn angle to cut two identical cheek plates. Cut straight rectangular wrappers for the throat (2·π·r_t·θ/360) and heel (2·π·r_h·θ/360) plus Pittsburgh/standing-seam allowances.',
        technicalNote: 'Add 5/8"–1" seam allowance along both curved cheek edges for Pittsburgh lock or drive cleats.'
      }
    ]
  }
};
