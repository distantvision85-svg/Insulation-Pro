
import { LayoutModule } from '../LayoutModuleInterface';

// Metadata list for selection UI
export const LAYOUT_LIST = [
  { type: 'tee', label: 'Universal Tee (Saddle/Lateral)' },
  { type: 'offset-tee', label: 'Offset / Eccentric Tee' },
  { type: 'true-wye', label: 'True Y (3-Way Wye)' },
  { type: 'pipe-on-cone', label: 'Pipe on Cone Intersection' },
  { type: 'bullhead-tee', label: 'Bullhead Junction' },
  { type: 'cone', label: '45° Bevel Endcap' },
  { type: 'conical-cap', label: 'Conical Cap / Weather Hood' },
  { type: 'oblique-cone', label: 'Oblique Cone Transition' },
  { type: 'oval-to-round', label: 'Oval to Round Transition' },
  { type: 'pipe-sphere', label: 'Pipe on Sphere / Dish' },
  { type: 'endcap-1pc', label: '1-PC End Cap (Blind)' },
  { type: 'endcap-2pc', label: '2-PC End Cap (Split)' },
  { type: 'valve-box', label: 'Valve / Flange Box (ASME)' },
  { type: 'expansion-joint', label: 'Expansion Joint / Bellows' },
  { type: 'roof-flashing', label: 'Roof Flashing / Pitch Collar' },
  { type: 'vessel-head', label: 'Tank Head / Rect. Duct' },
  { type: 'duct-elbow', label: 'Rectangular Duct Elbow' },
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
    case 'offset-tee':
      return (await import('./specialtyTeeModule')).OffsetTeeModule;
    case 'true-wye':
      return (await import('./specialtyTeeModule')).TrueWyeModule;
    case 'pipe-on-cone':
      return (await import('./specialtyTeeModule')).PipeOnConeModule;
    case 'bullhead-tee':
      return (await import('./bullheadTeeModule')).BullheadTeeModule;
    case 'cone':
      return (await import('./coneModule')).ConeModule;
    case 'conical-cap':
      return (await import('./specialtyConeTransitionModule')).ConicalCapModule;
    case 'oblique-cone':
      return (await import('./specialtyConeTransitionModule')).ObliqueConeModule;
    case 'oval-to-round':
      return (await import('./specialtyConeTransitionModule')).OvalToRoundModule;
    case 'pipe-sphere':
      return (await import('./specialtyConeTransitionModule')).PipeSphereModule;
    case 'endcap-1pc':
      return (await import('./endCapModule')).EndCap1PcModule;
    case 'endcap-2pc':
      return (await import('./endCapModule')).EndCap2PcModule;
    case 'valve-box':
      return (await import('./valveBoxModule')).ValveBoxModule;
    case 'expansion-joint':
      return (await import('./envelopeModule')).ExpansionJointModule;
    case 'roof-flashing':
      return (await import('./envelopeModule')).RoofFlashingModule;
    case 'vessel-head':
      return (await import('./vesselHeadModule')).VesselHeadModule;
    case 'duct-elbow':
      return (await import('./envelopeModule')).DuctElbowModule;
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
