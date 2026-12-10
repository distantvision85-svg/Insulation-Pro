import { DraftingProcedure } from '../../types';

export const DRAFTING_DATABASE: Record<string, DraftingProcedure> = {
  'tee': {
    method: 'Parallel Line',
    authority: 'MICA / SMACNA',
    standardReference: 'MICA Plate 2-100: Developed Saddle Patterns',
    steps: [
      {
        phase: 'Descriptive',
        title: 'Bisection & Profiling',
        description: 'Divide the branch circumference into equal segments. Use 24 points for large bore pipe (NPS > 6).',
        technicalNote: 'Chord length (Divider Step) = 2R * sin(180/N).'
      },
      {
        phase: 'Projection',
        title: 'True Intersection Depth',
        description: 'The depth (Y) of each point is calculated relative to the header center: Depth = R - sqrt(R² - x²).',
        technicalNote: 'This provides a precise "Fishmouth" fit avoiding air gaps at the side points.'
      },
      {
        phase: 'Development',
        title: 'Branch Pattern Layout',
        description: 'Transfer depths to the flat sheet. Locate the longitudinal seam on the "Side" (short side) to reduce fastener stress.',
        technicalNote: 'Always include the 2" lap allowance in the stretchout calculation.'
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