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
        title: 'Trammel Arc Sweep & Chord Verification',
        description: 'From a common center punch, sweep the outer arc at (R + bead) and the inner arc at r. Step off the outer and inner chords (or half-chords ×2 when θ > 180°) to verify exact circumference before cutting.',
        technicalNote: 'Chord = 2·R_arc·sin(θ/2); add circumferential lap angle Δθ = (Lap / R) × (180/π).'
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
};