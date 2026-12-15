
import { LayoutModule } from '../LayoutModuleInterface';

// Metadata list for selection UI
export const LAYOUT_LIST = [
  { type: 'tee', label: 'Universal Tee (Saddle/Lateral)' },
  { type: 'bullhead-tee', label: 'Bullhead Junction' },
  { type: 'cone', label: '45° Bevel Endcap' },
  { type: 'endcap-1pc', label: '1-PC End Cap (Blind)' },
  { type: 'endcap-2pc', label: '2-PC End Cap (Split)' },
  { type: 'valve-box', label: 'Valve / Flange Box (ASME)' },
  { type: 'vessel-head', label: 'Tank Head / Rect. Duct' },
  { type: 'reducer', label: 'Eccentric Reducer' },
  { type: 'offset', label: 'Offset Pipe' },
  { type: 'square-to-round', label: 'Square to Round' },
  { type: 'gored-elbow', label: 'Gored Elbow / Sweep' },
];

/**
 * Dynamically imports and returns the requested LayoutModule.
 */
export const loadLayoutModule = async (type: string): Promise<LayoutModule> => {
  switch (type) {
    case 'tee':
    case 'equal-tee-bisecting':
    case 'equal-tee-45':
      return (await import('./unifiedTeeModule')).UnifiedTeeModule;
    case 'bullhead-tee':
      return (await import('./bullheadTeeModule')).BullheadTeeModule;
    case 'cone':
      return (await import('./coneModule')).ConeModule;
    case 'endcap-1pc':
      return (await import('./endCapModule')).EndCap1PcModule;
    case 'endcap-2pc':
      return (await import('./endCapModule')).EndCap2PcModule;
    case 'valve-box':
      return (await import('./valveBoxModule')).ValveBoxModule;
    case 'vessel-head':
      return (await import('./vesselHeadModule')).VesselHeadModule;
    case 'gored-elbow':
      return (await import('./elbowModule')).ElbowModule;
    case 'reducer':
      return (await import('./reducerModule')).ReducerModule;
    case 'offset':
      return (await import('./offsetModule')).OffsetModule;
    case 'square-to-round':
      return (await import('./squareToRoundModule')).SquareToRoundModule;
    default:
      return (await import('./unifiedTeeModule')).UnifiedTeeModule;
  }
};
