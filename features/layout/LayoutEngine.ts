
import { LayoutParams, Ordinate, CalculationResult } from '../../types';

export const calculateLayout = (params: LayoutParams) => {
  const results: CalculationResult[] = [];
  const ordinates: Ordinate[] = [];
  const ordCount = params.ordinateCount || 16;

  switch (params.type) {
    case 'gored-elbow':
      const od = params.mainDiameter; // Effective OD (Pipe + 2*Insul)
      const rad = params.radius || 1.5 * (od / 1.1); 
      const nPieces = params.numPieces || 4;
      const totalAngle = params.angle || 90;
      const allowance = params.beadCrimpAllowance || 0;
      const lap = params.lap || 2;
      const startNo = params.startNumber || 1;

      // Miter Angle = Elbow Angle / (2 * (Number of Pieces - 1))
      const miterAngle = totalAngle / (2 * (nPieces - 1));
      const miterRad = miterAngle * (Math.PI / 180);
      const circumference = Math.PI * od;
      
      const radius = od / 2;
      const heelRadius = rad + radius;
      const throatRadius = rad - radius;

      results.push({ label: 'Miter Angle', value: miterAngle.toFixed(2), unit: 'deg' });
      results.push({ label: 'Stretch Out (Full)', value: (circumference + lap).toFixed(3), unit: 'in' });
      results.push({ label: '90° Heel Arc', value: (heelRadius * Math.PI / 2).toFixed(3), unit: 'in' });
      results.push({ label: '90° Throat Arc', value: (throatRadius * Math.PI / 2).toFixed(3), unit: 'in' });

      // Pattern logic: L = (R + r*cos(theta)) * tan(miterAngle)
      const allowanceFactor = allowance * Math.cos(miterRad);
      
      // Shift logic: Point #1 corresponds to the 'startNumber' index in the mathematical cycle.
      const shiftIndex = (startNo - 1);

      for (let i = 0; i <= ordCount; i++) {
        const currentPointIndex = (i + shiftIndex) % ordCount;
        const theta = (currentPointIndex * 360) / ordCount;
        const thetaRad = theta * (Math.PI / 180);
        
        // Ordinate height from baseline
        const ordinateHeight = (rad + radius * Math.cos(thetaRad)) * Math.tan(miterRad);
        const finalValue = Math.max(0, ordinateHeight - allowanceFactor);

        ordinates.push({
          index: i,
          label: `#${i + 1}`,
          value: parseFloat(finalValue.toFixed(4))
        });
      }
      break;

    case 'tee':
    case 'bullhead-tee':
      const mainR = params.mainDiameter / 2;
      const branchR = params.branchDiameter! / 2;
      const circumferenceTee = Math.PI * params.branchDiameter!;
      
      results.push({ label: 'Branch Circumference', value: circumferenceTee.toFixed(3), unit: 'in' });
      results.push({ label: 'Stretch Out', value: (circumferenceTee + (params.lap || 2)).toFixed(3), unit: 'in' });

      for (let i = 0; i <= ordCount; i++) {
        const angle = (i * 360) / ordCount;
        const radian = (angle * Math.PI) / 180;
        const y = mainR - Math.sqrt(Math.pow(mainR, 2) - Math.pow(branchR * Math.sin(radian), 2));
        ordinates.push({
          index: i,
          label: `${angle.toFixed(0)}°`,
          value: parseFloat(y.toFixed(4))
        });
      }
      break;

    case 'cone':
    case 'reducer':
      const r1 = params.branchDiameter! / 2;
      const r2 = params.mainDiameter / 2;
      const h = params.height!;
      const off = params.offset || 0;
      
      if (off === 0) {
        // Concentric Case
        const slant = Math.sqrt(Math.pow(r2 - r1, 2) + Math.pow(h, 2));
        const bigR = (r2 * slant) / (r2 - r1 || 1);
        const smallR = bigR - slant;
        const arcAngle = (360 * r2) / (bigR || 1);

        results.push({ label: 'Slant Height', value: slant.toFixed(3), unit: 'in' });
        results.push({ label: 'Large Radius (R)', value: bigR.toFixed(3), unit: 'in' });
        results.push({ label: 'Small Radius (r)', value: smallR.toFixed(3), unit: 'in' });
        results.push({ label: 'Arc Angle', value: arcAngle.toFixed(2), unit: 'deg' });
      } else {
        // Eccentric Case
        // Using Triangulation logic for field reference
        const maxSlant = Math.sqrt(Math.pow(h, 2) + Math.pow(r2 - r1 + off, 2));
        const minSlant = Math.sqrt(Math.pow(h, 2) + Math.pow(Math.abs(r2 - r1 - off), 2));
        
        results.push({ label: 'Max Slant Ht', value: maxSlant.toFixed(3), unit: 'in' });
        results.push({ label: 'Min Slant Ht', value: minSlant.toFixed(3), unit: 'in' });
        results.push({ label: 'Vertical Height', value: h.toFixed(3), unit: 'in' });
        results.push({ label: 'Offset Dist', value: off.toFixed(3), unit: 'in' });
        
        // Provide 4 quadrant slant heights for triangulation
        const sideSlant = Math.sqrt(Math.pow(h, 2) + Math.pow(r2 - r1, 2) + Math.pow(off, 2));
        results.push({ label: 'Side Slant Ht', value: sideSlant.toFixed(3), unit: 'in' });
      }
      break;

    case 'offset':
      const offDiameter = params.mainDiameter;
      const offDist = params.offset || 0;
      const offLen = params.height || 12;
      const hyp = Math.sqrt(Math.pow(offDist, 2) + Math.pow(offLen, 2));
      const offAngle = Math.atan(offDist / offLen) * (180 / Math.PI);
      
      results.push({ label: 'Centerline Length', value: hyp.toFixed(3), unit: 'in' });
      results.push({ label: 'Offset Angle', value: offAngle.toFixed(2), unit: 'deg' });
      results.push({ label: 'Stretch Out', value: (Math.PI * offDiameter).toFixed(3), unit: 'in' });
      break;

    case 'square-to-round':
      const baseSide = params.sideLength || 8;
      const topDiam = params.branchDiameter || 6;
      const transHeight = params.height || 10;
      const topRad = topDiam / 2;
      
      const cornerSlant = Math.sqrt(Math.pow(baseSide/2 - topRad, 2) + Math.pow(transHeight, 2));
      
      results.push({ label: 'Base Perimeter', value: (baseSide * 4).toFixed(3), unit: 'in' });
      results.push({ label: 'Top Circumference', value: (Math.PI * topDiam).toFixed(3), unit: 'in' });
      results.push({ label: 'Corner Slant Height', value: cornerSlant.toFixed(3), unit: 'in' });
      break;
  }

  return { results, ordinates };
};
