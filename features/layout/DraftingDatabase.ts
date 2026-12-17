import { DraftingProcedure } from '../../types';

export const DRAFTING_DATABASE: Record<string, DraftingProcedure> = {
  'tee': {
    method: 'Parallel Line',
    authority: 'MICA / SMACNA',
    standardReference: 'FIG. 95–99: Parallel-Line Tee & Opening Development',
    steps: [
      {
        phase: 'Descriptive',
        title: 'Side Elevation & Apparent Miter (FIG. 96)',
        description: 'Draw the main pipe circle with the branch centered on top. Divide the branch Profile into 16 equal spaces (1–16) and drop vertical lines onto the main pipe arc to locate apparent miter points A–E–A.',
        technicalNote: 'Station 1 & 9 land on the top crown (E); stations 5 & 13 drop deepest to the sides (A).'
      },
      {
        phase: 'Projection',
        title: 'Front Elevation & Developed Miter (FIG. 97)',
        description: 'Project horizontal lines across from points A–H on the Side Elevation to intersect vertical drop lines from the 90°-rotated Front Profile, tracing the smooth Developed Miter Line.',
        technicalNote: 'Depth at each station = R_header - sqrt(R_header² - (R_branch * sin(φ))²).'
      },
      {
        phase: 'Development',
        title: 'Whole Pattern of Tee (FIG. 98)',
        description: 'Lay out the Line of Stretchout (π·D) into equal spaces 1–16–1 plus Lock/Lap. Measure down from the straight top edge so stations 1 & 9 are shortest (high) and stations 5 & 13 extend deepest (low) to wrap the header.',
        technicalNote: 'Connect all points with a smooth continuous curve; add lock/lap allowance on the seam edge.'
      },
      {
        phase: 'Development',
        title: 'Opening in Main Pipe (FIG. 99)',
        description: 'Lay out the main pipe arc distances A–B–C–D–E–F–G–H–A along a vertical Line of Stretchout and intersect with vertical lines dropped from the Front Elevation to trace the exact header cutout.',
        technicalNote: 'Arc width around header = 2 * R_header * arcsin(R_branch / R_header).'
      }
    ]
  },
  'gored-elbow': {
    method: 'Parallel Line',
    authority: 'A. Dickason',
    standardReference: 'Miter Cutting Principles',
    steps: [
      {
        phase: 'Descriptive',
        title: 'Miter Angle Determination',
        description: 'Calculate the miter angle: Angle = Total Elbow Angle / (2 * (Number of pieces - 1)).',
        technicalNote: 'End pieces are always exactly half the width of center pieces.'
      },
      {
        phase: 'Development',
        title: 'Gore sine-curve marking',
        description: 'Mark the heel and throat heights on the flat pattern. Connect using a smooth sine curve developed from 24 ordinate points.',
        technicalNote: 'Heel is the long side; Throat is the short side.'
      }
    ]
  },
  'cone': {
    method: 'Radial Line',
    authority: 'Radial Development Standards',
    standardReference: 'Conical Sectioning',
    steps: [
      {
        phase: 'Descriptive',
        title: 'Slant Height (s)',
        description: 'Determine the slant height of the cone using the vertical height and the radius difference.',
        technicalNote: 's = sqrt(H² + (R1-R2)²)'
      },
      {
        phase: 'Development',
        title: 'Radial Arc Sweep',
        description: 'Sweep the large and small arcs from the common apex point. The angle of the segment is (Small Radius / Slant Height) * 360 degrees.',
        technicalNote: 'Always add a crimp/bead allowance for the large end.'
      }
    ]
  },
  'reducer': {
    method: 'Triangulation',
    authority: 'Sheet Metal Standards',
    standardReference: 'Eccentric Transitions',
    steps: [
      {
        phase: 'Descriptive',
        title: 'Plan Profile Alignment',
        description: 'Draft both ends in plan view. For eccentric reducers, offset the top circle from the bottom center.',
        technicalNote: 'Triangulation connects 12 points on the top to 12 points on the bottom.'
      },
      {
        phase: 'Projection',
        title: 'True Length Calculation',
        description: 'Find the true length of each triangulation line. True Length = sqrt(Plan Distance² + Vertical Height²).',
        technicalNote: 'Use a set of dividers to transfer these lengths to the metal.'
      }
    ]
  }
};