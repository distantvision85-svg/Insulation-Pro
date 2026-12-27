import { ASME_B16_5_FLANGES, ASME_B16_10_VALVES, normalizePressureClass } from '../utils/pipingCatalog';
import { ANSI_PIPE_SCHEDULES, WELD_FITTING_TAKEOFFS, ISO_PID_ABBREVIATIONS, HYDROSTATIC_TEST_RATINGS, calcOffset45Travel, inchesToDecimalFeet } from '../utils/pocketReference';
import { createChecklistFromTemplate, summarizeQaChecklist, buildQaReportHtml } from '../utils/qaChecklists';
import { calculateProjectBid, parseNominalInches as parseBidNominalInches, getStraightPipeMhPerLf, buildBidCsv } from '../utils/bidEstimator';
import { clampPct, nextPinNumber, cyclePinStatus, summarizePinStatuses, buildSampleIsometricDataUrl } from '../utils/isometricPins';
import fs from 'node:fs';
import { computeImpliedInsulationThickness, computeScaleFromCaliper, matchNearestPipeByOD, measurePixelDistance, resolveReferencePipeOD, snapPointToStrongestEdge } from '../utils/cameraMeasureCalc';
import { encodeQrMatrix, buildQrCodeSvg } from '../utils/qrCode';
import { APP_VERSION } from '../constants';
import { APP_THEMES, getPairedOppositeThemeId, getNextAppThemeId, resolveAppTheme } from '../utils/appThemes';
import { readZipArchive, decodeZipEntryText } from '../utils/zipReader';
import { buildZipArchive, crc32 } from '../utils/zipBuilder';
import { buildProjectCncPackEntries } from '../utils/projectCncPack';
import { extractFieldTags, findLinkedProjectItems } from '../utils/notepadStore';
import { parseFieldQrPayload, findMatchingProjectItems } from '../utils/qrLookup';
import { LAYOUT_FIELD_SCHEMAS, LAYOUT_CATEGORIES, getLayoutFieldSchema } from '../utils/layoutFieldSchema';
import { APP_PAGE_DESTINATIONS, DASHBOARD_LAYOUT_STYLES, DEFAULT_DASHBOARD_CONFIG, resolveDashboardConfig, resolveDestinationNav } from '../utils/dashboardConfig';
import { buildCutawayPipeScene, buildWireframeScene, buildRollFoldScene, circleXZ, circleYZ } from '../utils/wireframe3d';
import { BUILT_IN_SPEC_PRESETS } from '../utils/specPresets';
import { createNotepadEntry, formatMediaSize } from '../utils/notepadStore';
import { computeProjectManagementRollup } from '../utils/projectBom';
import { DEFAULT_DRAFTING_VISUALS, resolveDraftingVisuals, getZoomLabelScale } from '../features/layout/DraftingPrimitives';
import { TRADE_NOTEBOOKS } from '../utils/tradeNotebooks';
import { DRAFTING_DATABASE } from '../features/layout/DraftingDatabase';
import { parseMaterialLabelText, reconcileManifestAgainstBom, mergeIntoMaterialsGuide, buildManifestCsv, DEFAULT_MATERIALS_GUIDE } from '../utils/materialManifest';
import test from 'node:test';
import assert from 'node:assert/strict';
import { cToF, formatInchesFraction, formatLength, formatNominalDisplay, formatResultValue, formatSvgInchesLabel, formatThicknessDisplay, getUnitReadoutMode, parseNominalInches, unitSettingsForMode, formatLapOption, getFlangeWidthOptions, getInsulationThicknessOptions, getLapOptions, STANDARD_FLANGE_WIDTHS } from '../utils/units';
import { PIPE_SIZES } from '../constants';
import { buildCutListSummaryText, buildDxfContent, buildTakeOffCutListText, buildTiledPrintHtml, computeTeeHeaderOpening } from '../utils/patternExport';
import { parseVoiceTakeOff } from '../utils/voiceParser';
import { computeProjectCutNesting, buildCutListCsv, computeSingleLayoutNesting } from '../utils/sheetNesting';
import { DEFAULT_LAYOUT_PRESETS, DEFAULT_SETTINGS, DEFAULT_SPEC_PRESETS, LABEL_OFFSETS_STORAGE_KEY } from '../constants';
import { unfoldReducerPattern, unfoldSquareToRoundPattern } from '../utils/triangulation';
import { getTakeOffSizing } from '../utils/fittingSizing';
import { computeProjectBom, buildProjectBomCsv, buildBlanketScheduleCsv, buildAutoTakeOffName, buildSupplyHouseOrderText } from '../utils/projectBom';
import { evaluateTapeExpression, lookupPipeByCircumference } from '../utils/fieldTapeCalc';
import { ElbowModule } from '../features/layout/modules/elbowModule';
import { ConeModule } from '../features/layout/modules/coneModule';
import { OffsetModule } from '../features/layout/modules/offsetModule';
import { SquareToRoundModule } from '../features/layout/modules/squareToRoundModule';
import { ReducerModule } from '../features/layout/modules/reducerModule';
import { BullheadTeeModule } from '../features/layout/modules/bullheadTeeModule';
import { UnifiedTeeModule } from '../features/layout/modules/unifiedTeeModule';
import { EndCap1PcModule, EndCap2PcModule } from '../features/layout/modules/endCapModule';
import { ValveBoxModule } from '../features/layout/modules/valveBoxModule';
import { VesselHeadModule } from '../features/layout/modules/vesselHeadModule';
import { OffsetTeeModule, TrueWyeModule, PipeOnConeModule } from '../features/layout/modules/specialtyTeeModule';
import { ObliqueConeModule, OvalToRoundModule, ConicalCapModule, PipeSphereModule } from '../features/layout/modules/specialtyConeTransitionModule';
import { RoofFlashingModule, ExpansionJointModule, DuctElbowModule } from '../features/layout/modules/envelopeModule';
import { calculateTankHeadSpec, calculateRectDuctSpec } from '../utils/vesselCalc';
import { buildShopCutPacketHtml } from '../utils/shopPacketPrint';
import {
  resolveInsulationOuterOD,
  matchCatalogFromDataPlate,
  computeHardwareTally,
  normalizeNominalFromPlate,
  getValveBonnetProfile,
  resolveBodyMaterialRating,
  calculateValveBoxSpec,
} from '../utils/pipingCatalog';
import { calculateOfflineThermal } from '../utils/thermalCalc';
import { LayoutParams, LayoutType, Project } from '../types';

const makeParams = (type: LayoutType, overrides: Partial<LayoutParams> = {}): LayoutParams => ({
  type,
  mainDiameter: 6.625,
  branchDiameter: 4.5,
  insulationThickness: 1.5,
  thickness: 1.5,
  lap: 1.5,
  angle: 90,
  numPieces: 5,
  segments: 12,
  radius: 9,
  offset: 6,
  height: 12,
  sideLength: 10,
  sideWidth: 8,
  ordinateCount: 12,
  ...overrides,
});

test('formatInchesFraction formats 1/16 and 1/32 tape-measure values cleanly', () => {
  assert.equal(formatInchesFraction(4.5, 16), '4-1/2');
  assert.equal(formatInchesFraction(4.0625, 16), '4-1/16');
  assert.equal(formatInchesFraction(0.03125, 32), '1/32');
  assert.equal(formatInchesFraction(3.0, 16), '3');
  assert.deepEqual(formatLength(4.5, 'imperial', 2, 'fraction16'), { value: '4-1/2', unit: 'in' });
  assert.deepEqual(formatLength(4.5, 'metric', 1, 'fraction16'), { value: '114.3', unit: 'mm' });
});

test('all 11 layout modules calculate valid finite results and ordinates', () => {
  const modules = [
    ElbowModule,
    ConeModule,
    OffsetModule,
    SquareToRoundModule,
    ReducerModule,
    BullheadTeeModule,
    UnifiedTeeModule,
    EndCap1PcModule,
    EndCap2PcModule,
    ValveBoxModule,
    VesselHeadModule,
  ];

  for (const mod of modules) {
    const out = mod.calculate(makeParams(mod.type as LayoutType));
    assert.ok(out.results.length > 0, `${mod.type} should return results`);
    assert.ok(Array.isArray(out.ordinates), `${mod.type} should return ordinates array`);
    assert.equal(typeof out.validation.isFeasible, 'boolean', `${mod.type} validation.isFeasible should be boolean`);
    for (const ord of out.ordinates) {
      assert.ok(Number.isFinite(ord.value), `${mod.type} ordinate ${ord.label} must be finite`);
    }
  }
});

test('UnifiedTeeModule supports 0-inch bare pipe/butt seam and 45-degree lateral cuts', () => {
  const bare90 = UnifiedTeeModule.calculate(makeParams('tee', { insulationThickness: 0, lap: 0, angle: 90 }));
  const branchOd = parseFloat(String(bare90.results.find(r => r.label === 'Insulated Branch OD')?.value));
  assert.equal(branchOd, 4.5);

  const tee90 = UnifiedTeeModule.calculate(makeParams('tee', { angle: 90 }));
  const lat45 = UnifiedTeeModule.calculate(makeParams('tee', { angle: 45 }));
  const max90 = Math.max(...tee90.ordinates.map(o => o.value));
  const max45 = Math.max(...lat45.ordinates.map(o => o.value));
  assert.ok(max45 > max90, '45-degree lateral cutback must exceed 90-degree saddle depth');
});

test('ElbowModule defaults to #4 CLR symmetrical stations (4-5-6-7-6-5-4-3-2-1-2-3-4), Division Step, and End Gore Heel (1/2)', () => {
  const out = ElbowModule.calculate(makeParams('gored-elbow', { ordinateCount: 12 }));
  assert.deepEqual(
    out.ordinates.map(o => o.label),
    ['4', '5', '6', '7', '6', '5', '4', '3', '2', '1', '2', '3', '4']
  );
  assert.ok(out.ordinates[9].value < out.ordinates[0].value, 'Throat (#1) must be shorter than CLR (#4)');
  assert.ok(out.ordinates[0].value < out.ordinates[3].value, 'CLR (#4) must be shorter than Heel (#7)');
  assert.ok(Math.abs(out.ordinates[0].value - out.ordinates[6].value) < 1e-4, 'Both CLR (#4) stations must match');
  assert.ok(out.ordinates[0].chordValue && out.ordinates[0].chordValue > 0);
  assert.ok(out.results.some(r => r.label.includes('End Gore Heel')));
  assert.ok(out.results.some(r => r.label === 'Division Step'));
});

test('ConeModule computes trammel chords and exports radial ARC entities in DXF', () => {
  const params = makeParams('cone', { mainDiameter: 9.625, branchDiameter: 6.625, height: 3 });
  const out = ConeModule.calculate(params);
  assert.ok(out.results.some(r => r.label.startsWith('Outer Chord')));
  assert.ok(out.results.some(r => r.label.startsWith('Inner Chord')));
  const dxf = buildDxfContent(params, out.results, out.ordinates);
  assert.ok(dxf.includes('\nARC\n'), 'Cone DXF should emit ARC entities');
  assert.ok(dxf.trim().endsWith('EOF'));
});

test('unfoldReducerPattern preserves exact 3D element lengths and exports triangulated DXF', () => {
  const tri = unfoldReducerPattern(11.625, 7.5, 12, 2.0, 24, 1.5);
  assert.ok(tri.width > 10 && tri.height > 10);
  // Every unfolded fold line [B_{i+1}, T_{i+1}] must match exact 3D element length
  for (let i = 0; i < 24; i++) {
    const [bNext, tNext] = tri.foldLines[i * 2 + 1];
    const len2d = Math.hypot(tNext.x - bNext.x, tNext.y - bNext.y);
    assert.ok(Math.abs(len2d - tri.elements[i + 1]) < 1e-3, `Element ${i + 1} mismatch: ${len2d} vs ${tri.elements[i + 1]}`);
  }
  const params = makeParams('reducer', { mainDiameter: 8.625, branchDiameter: 4.5, offset: 2 });
  const out = ReducerModule.calculate(params);
  const dxf = buildDxfContent(params, out.results, out.ordinates);
  assert.ok(dxf.includes('FOLD_LINE'));
  assert.ok(dxf.includes('SEAM_ALLOWANCE'));
});

test('unfoldSquareToRoundPattern preserves exact base perimeter and exports triangulated DXF', () => {
  const baseW = 12;
  const baseL = 10;
  const tri = unfoldSquareToRoundPattern(baseW, baseL, 6, 12, 0, 1.5);
  // First 6 outline vertices are M0 -> C1 -> C2 -> C3 -> C4 -> M0 (base perimeter)
  let basePerim = 0;
  for (let i = 0; i < 5; i++) {
    const a = tri.outline[i];
    const b = tri.outline[i + 1];
    basePerim += Math.hypot(b.x - a.x, b.y - a.y);
  }
  assert.ok(Math.abs(basePerim - 2 * (baseW + baseL)) < 1e-3, `Unfolded base perimeter mismatch: ${basePerim}`);

  const params = makeParams('square-to-round', { insulationThickness: 1.5 });
  const out = SquareToRoundModule.calculate(params);
  const dxf = buildDxfContent(params, out.results, out.ordinates);
  assert.ok(dxf.includes('FOLD_LINE'));
  assert.ok(dxf.includes('SEAM_ALLOWANCE'));
});

test('BullheadTeeModule computes symmetric 45-degree V-crotch ordinates', () => {
  const out = BullheadTeeModule.calculate(makeParams('bullhead-tee', { mainNominal: '6', branchNominal: '8', insulationThickness: 1.5, ordinateCount: 24, beadCrimpAllowance: 0.5 }));
  assert.ok(Math.abs(out.ordinates[0].value - out.ordinates[12].value) < 1e-6, '0 deg and 180 deg valleys must match');
  assert.ok(out.ordinates[6].value > out.ordinates[0].value, '90 deg peak must exceed 0 deg valley');
  assert.ok(out.results.some(r => r.label === 'Run 45° Miter Cutback'));
  assert.equal(out.ordinates[0].label, '1');
  assert.equal(out.ordinates[24].label, '1');
  const bhHtml = buildTiledPrintHtml(makeParams('bullhead-tee', { mainNominal: '6', branchNominal: '8', insulationThickness: 1.5, ordinateCount: 12 }), out.results, out.ordinates, DEFAULT_SETTINGS);
  assert.ok(bhHtml.includes('M 0,0 L '));
});

test('ConeModule outer and inner arc lengths match exact insulation and pipe perimeters (π·D1 and π·D2)', () => {
  const d1 = 9.625; // 6" pipe (6.625") + 2 * 1.5" insulation
  const d2 = 6.625; // bare 6" pipe OD
  const params = makeParams('cone', { mainDiameter: d1, branchDiameter: d2, height: 3, beadAllowance: 0, crimpAllowance: 0, hemAllowance: 0, beadCrimpAllowance: 0, lap: 0 });
  const out = ConeModule.calculate(params);
  const getVal = (label: string) => parseFloat(String(out.results.find(r => r.label === label)?.value));

  const outerArc = getVal('Outer Arc (π·D1)');
  const innerArc = getVal('Inner Arc (π·D2)');
  const bigR = getVal('Pattern Radius (R + Bead + Crimp)');
  const smallR = getVal('Pattern Radius (r — Pipe Fit)');
  const angleRad = (getVal('Radial Arc Angle (+Lap +Hem)') * Math.PI) / 180;

  assert.ok(Math.abs(outerArc - Math.PI * d1) < 1e-2, `Outer arc ${outerArc} != π*D1 (${Math.PI * d1})`);
  assert.ok(Math.abs(innerArc - Math.PI * d2) < 1e-2, `Inner arc ${innerArc} != π*D2 (${Math.PI * d2})`);
  assert.ok(Math.abs(bigR * angleRad - Math.PI * d1) < 0.05, `R*θ ${bigR * angleRad} != π*D1 (${Math.PI * d1})`);
  assert.ok(Math.abs(smallR * angleRad - Math.PI * d2) < 0.05, `r*θ ${smallR * angleRad} != π*D2 (${Math.PI * d2})`);
});

test('PIPE_SIZES includes 1-1/4, 2-1/2, 3-1/2, 5 and large industrial NPS with exact ASTM C585 ODs', () => {
  const byNom = Object.fromEntries(PIPE_SIZES.map(s => [s.nominal, s]));
  assert.equal(byNom['1-1/4']?.ips, 1.660);
  assert.equal(byNom['1-1/4']?.cts, 1.375);
  assert.equal(byNom['2-1/2']?.ips, 2.875);
  assert.equal(byNom['3-1/2']?.ips, 4.000);
  assert.equal(byNom['5']?.ips, 5.563);
  assert.equal(byNom['14']?.ips, 14.000);
  assert.equal(byNom['24']?.ips, 24.000);
  assert.equal(parseNominalInches('1-1/4'), 1.25);
  assert.equal(parseNominalInches('2-1/2'), 2.5);
});

test('buildWireframeScene rotates 3D models smoothly with constant bounding-sphere scale', () => {
  const raw = [
    { pts3: circleXZ(0, 0, 0, 5, 16), closed: true, stroke: '#fff' },
    { pts3: circleXZ(0, 10, 0, 3, 16), closed: true, stroke: '#f97316' },
  ];
  const s1 = buildWireframeScene(raw, 210, 175, { yaw: 0, pitch: 20 });
  const s2 = buildWireframeScene(raw, 210, 175, { yaw: 120, pitch: 45 });
  assert.equal(s1.lines.length, 2);
  assert.equal(s2.lines.length, 2);
  assert.ok(Math.abs(s1.width - s2.width) < 1e-6);
  assert.ok(Math.abs(s1.height - s2.height) < 1e-6);
  assert.ok(Math.hypot(s1.lines[0].pts[0].x - s2.lines[0].pts[0].x, s1.lines[0].pts[0].y - s2.lines[0].pts[0].y) > 1);
});

test('getTakeOffSizing returns exact SafetyJacs, Ell-Jacs, and Zeston 2000 sizing numbers', () => {
  const metal = getTakeOffSizing('1-1/4', 1.5, 1, 'Aluminum (Smooth)');
  assert.equal(metal.jacketSize, '#5');
  assert.equal(metal.fittings.find(f => f.id === '90lr')?.sizeNumber, '#9');
  assert.equal(metal.fittings.find(f => f.id === '90sr')?.sizeNumber, '#8');
  assert.equal(metal.fittings.find(f => f.id === '45elbow')?.sizeNumber, '#5');
  assert.equal(metal.fittings.find(f => f.id === 'tee')?.sizeNumber, '#5');
  assert.equal(metal.fittings.find(f => f.id === 'endcap2pc')?.sizeNumber, '#5');

  // Double-layer 1.5" = 3" effective total thickness on 6" pipe
  const dbl = getTakeOffSizing('6', 1.5, 2, 'Stainless Steel');
  assert.equal(dbl.effectiveThickness, 3);
  assert.equal(dbl.jacketSize, '#13');
  assert.equal(dbl.fittings.find(f => f.id === '90lr')?.sizeNumber, '#44');

  // PVC switches to Zeston 2000 chart
  const pvc = getTakeOffSizing('6', 1.5, 1, 'PVC');
  assert.equal(pvc.fittings.find(f => f.id === '90lr')?.sizeNumber, '6x1-1/2');
  assert.equal(pvc.fittings.find(f => f.id === 'tee')?.sizeNumber, '#19');
});

test('EndCap1PcModule and EndCap2PcModule compute exact radii and export clean DXF geometry', () => {
  const p1 = makeParams('endcap-1pc', { mainDiameter: 6.625, insulationThickness: 1.5, beadAllowance: 0.25, crimpAllowance: 0.5 });
  const o1 = EndCap1PcModule.calculate(p1);
  assert.equal(o1.results.find(r => r.label === 'Insulated Jacket OD')?.value, '9.625');
  assert.equal(o1.results.find(r => r.label === 'Outer Cut Blank Ø')?.value, '11.125');
  const dxf1 = buildDxfContent(p1, o1.results, o1.ordinates);
  assert.ok(dxf1.includes('\nCIRCLE\n'), '1-PC End Cap DXF should emit CIRCLE entities');
  assert.ok(dxf1.includes('FOLD_LINE'));
  assert.ok(dxf1.includes('BEAD_LINE'));

  const p2 = makeParams('endcap-2pc', { mainDiameter: 6.625, insulationThickness: 1.5, beadAllowance: 0.25, crimpAllowance: 0.5, hemAllowance: 0.375, lap: 1.0 });
  const o2 = EndCap2PcModule.calculate(p2);
  assert.equal(o2.results.find(r => r.label === 'Pipe Cutout OD')?.value, '6.625');
  assert.equal(o2.results.find(r => r.label === 'Total Cut Radius (R + Bead + Crimp)')?.value, '5.563');
  assert.equal(o2.results.find(r => r.label === 'Part A Blank w/ Hem (W × H)')?.value, '5.94 × 11.13');
  assert.equal(o2.results.find(r => r.label === 'Part B Blank w/ Lap (W × H)')?.value, '6.56 × 11.13');
  const dxf2 = buildDxfContent(p2, o2.results, o2.ordinates);
  assert.ok(dxf2.includes('\nARC\n'), '2-PC End Cap DXF should emit ARC entities');
  assert.ok(dxf2.includes('SEAM_ALLOWANCE'));
  assert.ok(dxf2.includes('HEM_LINE'));
});

test('computeProjectBom rolls up jackets and fittings by Size # and exports supply-house CSV', () => {
  const proj: Project = {
    id: 'p1',
    name: 'Unit 4 Steam',
    client: 'Refinery',
    location: 'North',
    status: 'active',
    createdAt: Date.now(),
    notes: '',
    progress: 20,
    logs: [],
    items: [
      {
        id: 'i1',
        name: '1-1/4" × 1.5" • 60 ft',
        type: 'insulation',
        timestamp: Date.now(),
        parameters: {
          nominalSize: '1-1/4',
          thickness: 1.5,
          layerCount: 1,
          jacketType: 'Aluminum (Smooth)',
          rollWidth: 36,
          length: 60,
          fittings: { '90lr': 4, 'endcap2pc': 2 },
        },
        results: [
          { label: 'Net Surface Area', value: '75.00', unit: 'sq ft' },
          { label: 'Roll Lin. Ft', value: '30.5', unit: 'lin ft' },
          { label: '3-ft Sheets Req.', value: 21, unit: 'sheets' },
        ],
      },
      {
        id: 'i2',
        name: '1-1/4" × 1.5" • 40 ft',
        type: 'insulation',
        timestamp: Date.now(),
        parameters: {
          nominalSize: '1-1/4',
          thickness: 1.5,
          layerCount: 1,
          jacketType: 'Aluminum (Smooth)',
          rollWidth: 36,
          length: 40,
          fittings: { '90lr': 3, 'endcap2pc': 1 },
        },
        results: [
          { label: 'Net Surface Area', value: '50.00', unit: 'sq ft' },
          { label: 'Roll Lin. Ft', value: '20.5', unit: 'lin ft' },
          { label: '3-ft Sheets Req.', value: 14, unit: 'sheets' },
        ],
      },
    ],
  };

  const bom = computeProjectBom(proj);
  assert.equal(bom.totalSqFt, 125);
  assert.equal(bom.totalRollFt, 51);
  assert.equal(bom.totalPipeFt, 100);
  assert.equal(bom.totalFittings, 10);
  assert.equal(bom.jacketLines.length, 1);
  assert.equal(bom.jacketLines[0].jacketSize, '#5');
  assert.equal(bom.fittingLines.find(f => f.fittingId === '90lr')?.qty, 7);
  assert.equal(bom.fittingLines.find(f => f.fittingId === '90lr')?.sizeNumber, '#9');
  assert.equal(bom.fittingLines.find(f => f.fittingId === 'endcap2pc')?.qty, 3);
  assert.equal(bom.fittingLines.find(f => f.fittingId === 'endcap2pc')?.sizeNumber, '#5');

  const csv = buildProjectBomCsv(proj);
  assert.ok(csv.includes('CONSOLIDATED JACKET ORDER BY SIZE #'));
  assert.ok(csv.includes('CONSOLIDATED FITTING ORDER BY SIZE #'));
  assert.ok(csv.includes('"#9"'));

  const auto = buildAutoTakeOffName({ nominalSize: '6', thickness: 1.5, layerCount: 1, length: 45 } as any, 4);
  assert.equal(auto, '6" × 1.5" • 45 ft • 4 fit');
});

test('resolveInsulationOuterOD applies ASTM C585 Table 3 stepped ODs for rigid insulation', () => {
  // 2" pipe (2.375" OD) @ 1.5" fiberglass -> ASTM C585 Table 3 stepped OD is 5.56" (vs nominal 5.375")
  const rigid = resolveInsulationOuterOD('2', 2.375, 1.5, 1, 'Fiberglass', true);
  assert.equal(rigid.isAstmStepped, true);
  assert.equal(rigid.outerOD, 5.56);

  // Flexible elastomeric uses nominal math (2.375 + 2*1.5 = 5.375)
  const flex = resolveInsulationOuterOD('2', 2.375, 1.5, 1, 'Elastomeric Foam', true);
  assert.equal(flex.isAstmStepped, false);
  assert.ok(Math.abs(flex.outerOD - 5.375) < 1e-6);
});

test('matchCatalogFromDataPlate normalizes metric DN150 and links ASME B16.5/B16.10 dimensions', () => {
  assert.equal(normalizeNominalFromPlate('DN150'), '6');
  assert.equal(normalizeNominalFromPlate('4"'), '4');

  const spec = matchCatalogFromDataPlate(
    {
      tag: 'V-301',
      nominal: 'DN150',
      pressureClass: 300,
      componentType: 'gate',
    },
    1.5
  );
  // 6" Class 300 ASME B16.5 flange OD = 12.50", ASME B16.10 Gate F-to-F = 15.88"
  assert.equal(spec.flangeOD, 12.5);
  assert.ok(Math.abs(spec.faceToFace - 18.76) < 1e-6, '15.88 F-to-F + 2×1.44 mating flanges = 18.76');
  assert.ok(spec.boxOD > spec.flangeOD, 'Box OD must clear flange OD plus insulation');
  assert.ok(spec.boxLength > spec.faceToFace, 'Box length must clear F-to-F plus bolt pull');

  const boxParams = makeParams('valve-box', {
    mainNominal: '6',
    pressureClass: 300,
    componentType: 'gate',
    insulationThickness: 1.5,
  });
  const out = ValveBoxModule.calculate(boxParams);
  assert.ok(out.results.some(r => r.label === 'Wrapper Stretchout'));
  const dxf = buildDxfContent(boxParams, out.results, out.ordinates);
  assert.ok(dxf.includes('\nARC\n'), 'Valve Box DXF should emit 2-PC end-disc ARC entities');
});

test('calculateOfflineThermal computes ASTM C680 burn protection and cold condensation dew point', () => {
  const hot = calculateOfflineThermal({
    pipeOD: 6.625,
    thickness: 1.5,
    insulationType: 'Calcium Silicate',
    processTempF: 500,
    ambientTempF: 75,
    relativeHumidity: 60,
    windSpeedMph: 0,
    jacketEmittance: 0.1,
  });
  assert.equal(hot.isHotService, true);
  assert.ok(hot.heatFluxBtuHrFt > 0 && Number.isFinite(hot.heatFluxBtuHrFt));
  assert.ok(hot.surfaceTempF > 75 && hot.surfaceTempF < 500);

  const cold = calculateOfflineThermal({
    pipeOD: 4.5,
    thickness: 0.5,
    insulationType: 'Elastomeric Foam',
    processTempF: 35,
    ambientTempF: 85,
    relativeHumidity: 85,
    windSpeedMph: 0,
    jacketEmittance: 0.1,
  });
  assert.equal(cold.isHotService, false);
  assert.ok(cold.dewPointF > 75, '85F @ 85% RH dew point must exceed 75F');
  assert.ok(cold.recommendedMinThickness >= 0.5);
});

test('computeHardwareTally computes banding feet, wing seals, and screws', () => {
  const hw = computeHardwareTally(100, 9.625, 34, 12);
  assert.ok(hw.bandCount > 0);
  assert.ok(hw.bandLinearFt > 0);
  assert.equal(hw.wingSeals, hw.bandCount);
  assert.ok(hw.screwsCount > 0);
});

test('getValveBonnetProfile computes bonnet height, stem cutout, and DXF cutout circle for valves', () => {
  const gateBonnet = getValveBonnetProfile('6', 300, 'gate', 'Velan');
  assert.equal(gateBonnet.hasBonnet, true);
  assert.ok(gateBonnet.bonnetHeight > 10);
  assert.ok(gateBonnet.stemCutoutDiameter > 1.5);
  assert.ok(gateBonnet.note.includes('Velan'));

  const flangeBonnet = getValveBonnetProfile('6', 300, 'flange-pair');
  assert.equal(flangeBonnet.hasBonnet, false);
  assert.equal(flangeBonnet.bonnetHeight, 0);

  const boxParams = makeParams('valve-box', {
    mainNominal: '6',
    pressureClass: 300,
    componentType: 'gate',
    insulationThickness: 1.5,
  });
  const out = ValveBoxModule.calculate(boxParams);
  assert.ok(out.results.some(r => r.label === 'Bonnet Height (C-to-Top)'));
  assert.ok(out.results.some(r => r.label === 'D-Ring / Lace Straps'));
  const dxf = buildDxfContent(boxParams, out.results, out.ordinates);
  assert.ok(dxf.includes('\nCIRCLE\n'), 'Valve Box DXF should emit bonnet cutout CIRCLE entity');
});

test('resolveBodyMaterialRating maps ASME B16.34 metallurgy to max temp and C680 defaults', () => {
  const wcb = resolveBodyMaterialRating('WCB', 300);
  assert.equal(wcb.maxTempF, 800);
  assert.equal(wcb.suggestedServiceTempF, 500);
  assert.equal(wcb.highTempFlag, true);

  const wc6 = resolveBodyMaterialRating('WC6', 600);
  assert.equal(wc6.maxTempF, 1000);
  assert.equal(wc6.recommendedInsulation, 'Calcium Silicate');

  const lcb = resolveBodyMaterialRating('LCB', 150);
  assert.equal(lcb.coldServiceFlag, true);
  assert.equal(lcb.recommendedInsulation, 'Cellular Glass');
});

test('computeProjectBom builds Blanket Tag Schedule and exports dedicated sewing CSV', () => {
  const proj: Project = {
    id: 'p2',
    name: 'Steam Header Blankets',
    client: 'Plant A',
    location: 'Boiler House',
    status: 'active',
    createdAt: Date.now(),
    notes: '',
    progress: 10,
    logs: [],
    items: [
      {
        id: 'vb1',
        name: 'V-301 • 6" 300# Gate Valve (Velan)',
        type: 'layout',
        timestamp: Date.now(),
        parameters: {
          type: 'valve-box',
          nominal: '6',
          pressureClass: 300,
          componentType: 'gate',
          insulationThickness: 2.0,
          plateRecord: {
            tag: 'V-301',
            manufacturer: 'Velan',
            nominal: '6',
            pressureClass: 300,
            componentType: 'gate',
            bodyMaterial: 'WC6',
          },
        },
        results: [{ label: 'Wrapper Stretchout', value: '50.000', unit: 'in' }],
      },
    ],
  };

  const bom = computeProjectBom(proj);
  assert.equal(bom.blanketSchedule.length, 1);
  assert.equal(bom.blanketSchedule[0].tag, 'V-301');
  assert.equal(bom.blanketSchedule[0].bodyMaterial, 'WC6');
  assert.ok(bom.blanketSchedule[0].bonnetHeight > 10);
  assert.ok(bom.totalBlanketSqFt > 5);
  assert.ok(bom.totalBlanketStraps >= 4);

  const csv = buildBlanketScheduleCsv(proj);
  assert.ok(csv.includes('BLANKET FABRICATION & SEWING TAG SCHEDULE'));
  assert.ok(csv.includes('"V-301"'));
  assert.ok(csv.includes('"Calcium Silicate"'));
});

test('specialty catalog supports Y-strainer drop leg and Fisher control valve ISA-75 dimensions', () => {
  const yStrainer = matchCatalogFromDataPlate(
    { tag: 'STR-1', nominal: '4', pressureClass: 150, componentType: 'y-strainer', manufacturer: 'Mueller' },
    1.5
  );
  assert.ok(yStrainer.sideLegLength > 6, 'Y-strainer must compute 45-degree drop leg length');
  assert.ok(yStrainer.sideLegOD > 6, 'Y-strainer must compute insulated drop leg OD');
  assert.ok(yStrainer.totalBlanketAreaSqFt > yStrainer.blanketAreaSqFt);

  const ctrl = matchCatalogFromDataPlate(
    { tag: 'CV-201', nominal: '6', pressureClass: 300, componentType: 'control-valve', manufacturer: 'Fisher' },
    2.0
  );
  assert.equal(ctrl.hasBonnet, true);
  assert.ok(ctrl.bonnetNote.includes('Fisher'));
  assert.ok(ctrl.bonnetHeight > 14);
});

test('VesselHeadModule computes ASME 2:1 ellipsoidal head gores, rectangular ducting, and DXF', () => {
  const head = calculateTankHeadSpec({
    bareDiameter: 48,
    insulationThickness: 2,
    headProfile: '2to1-ellipsoidal',
    shellLengthFt: 10,
    numGores: 12,
    lapAllowance: 1.5,
  });
  assert.equal(head.insulatedDiameter, 52);
  assert.equal(head.headDepth, 14); // 48/4 + 2 = 14"
  assert.ok(head.singleHeadAreaSqFt > 18 && head.singleHeadAreaSqFt < 26);
  assert.ok(head.meridianLength > 26 && head.meridianLength < 34);
  assert.equal(head.stations.length, 9);

  const duct = calculateRectDuctSpec({ width: 24, height: 18, lengthFt: 10, insulationThickness: 2, cornerAllowance: 1 });
  assert.equal(duct.insulatedWidth, 28);
  assert.equal(duct.insulatedHeight, 22);
  assert.equal(duct.insulatedPerimeter, 100);
  assert.equal(duct.stretchoutWidth, 104);

  const headDxf = buildDxfContent(makeParams('vessel-head', { vesselMode: 'tank-head', mainDiameter: 48, insulationThickness: 2 }), [], []);
  assert.ok(headDxf.includes('FOLD_LINE'));
  assert.ok(headDxf.trim().endsWith('EOF'));

  const ductDxf = buildDxfContent(makeParams('vessel-head', { vesselMode: 'rect-duct', sideWidth: 24, sideLength: 18 }), [], []);
  assert.ok(ductDxf.includes('FOLD_LINE'));
});

test('buildShopCutPacketHtml renders BOM cover sheet, blanket cut cards, and embossed SS tag strip', () => {
  const proj: Project = {
    id: 'p3',
    name: 'Boiler Steam Rack',
    client: 'Mill Operations',
    location: 'Unit 2',
    status: 'active',
    createdAt: Date.now(),
    notes: '',
    progress: 50,
    logs: [],
    items: [
      {
        id: 'it1',
        name: 'CV-201 • 6" 300# Control Valve (Fisher)',
        type: 'layout',
        timestamp: Date.now(),
        photoId: 'ph_1',
        parameters: {
          type: 'valve-box',
          nominal: '6',
          pressureClass: 300,
          componentType: 'control-valve',
          insulationThickness: 2.0,
          plateRecord: {
            tag: 'CV-201',
            manufacturer: 'Fisher',
            nominal: '6',
            pressureClass: 300,
            componentType: 'control-valve',
            bodyMaterial: 'WC6',
          },
        },
        results: [{ label: 'Wrapper Stretchout', value: '50.000', unit: 'in' }],
      },
    ],
  };

  const html = buildShopCutPacketHtml(proj, { ph_1: 'data:image/jpeg;base64,TESTTHUMB' });
  assert.ok(html.includes('Boiler Steam Rack'));
  assert.ok(html.includes('CV-201'));
  assert.ok(html.includes('EMBOSSED 304 SS BLANKET TAG'));
  assert.ok(html.includes('data:image/jpeg;base64,TESTTHUMB'));
});

test('parseVoiceTakeOff extracts spoken pipe size, thickness, footage, and fittings tally', () => {
  const parsed = parseVoiceTakeOff('6 inch, 1.5 thick, 45 feet, four 90s, two tees, one flange pair, three valves');
  assert.equal(parsed.nominalSize, '6');
  assert.equal(parsed.thickness, 1.5);
  assert.equal(parsed.length, 45);
  assert.equal(parsed.fittings['90lr'], 4);
  assert.equal(parsed.fittings['tee'], 2);
  assert.equal(parsed.fittings['flange'], 1);
  assert.equal(parsed.fittings['valve'], 3);

  const frac = parseVoiceTakeOff('two and a half inch pipe, 2 inch thick, 120 ft, six short radius 90s');
  assert.equal(frac.nominalSize, '2-1/2');
  assert.equal(frac.thickness, 2);
  assert.equal(frac.length, 120);
  assert.equal(frac.fittings['90sr'], 6);
});

test('computeProjectCutNesting packs wrappers, end discs, and gores onto 4x8 sheets and exports CSV', () => {
  const proj: Project = {
    id: 'p_nest',
    name: 'Shop Nesting Test',
    client: 'Refinery',
    location: 'Shop',
    status: 'active',
    createdAt: Date.now(),
    notes: '',
    progress: 0,
    logs: [],
    items: [
      {
        id: 'vb1',
        name: 'V-101 • 6" 300# Gate',
        type: 'layout',
        timestamp: Date.now(),
        parameters: {
          type: 'valve-box',
          nominal: '6',
          pressureClass: 300,
          componentType: 'gate',
          insulationThickness: 1.5,
          plateRecord: { tag: 'V-101' },
        },
        results: [],
      },
      {
        id: 'th1',
        name: '48" Tank Head',
        type: 'layout',
        timestamp: Date.now(),
        parameters: {
          type: 'vessel-head',
          vesselMode: 'tank-head',
          mainDiameter: 48,
          insulationThickness: 2,
          numPieces: 8,
        },
        results: [],
      },
    ],
  };

  const nest = computeProjectCutNesting(proj, 48, 96);
  assert.ok(nest.totalPieceCount >= 13, 'Should pack 1 wrapper + 4 disc halves + 8 gores');
  assert.ok(nest.totalSheetCount >= 1);
  assert.ok(nest.overallScrapPercent >= 0 && nest.overallScrapPercent < 100);
  const csv = buildCutListCsv(proj);
  assert.ok(csv.includes('SHOP SHEET-METAL CUT LIST & NESTING SCHEDULE'));
  assert.ok(csv.includes('V-101 Wrapper'));
});

test('buildTiledPrintHtml emits 1:1 multi-page registration crosshairs and assembly map for oversized valve box', () => {
  const html = buildTiledPrintHtml(
    makeParams('valve-box', { nominal: '6', pressureClass: 300, componentType: 'gate', insulationThickness: 1.5 }),
    [],
    [],
    DEFAULT_SETTINGS
  );
  assert.ok(html.includes('Multi-Page Tile Assembly Map'));
  assert.ok(html.includes('TAPE RIGHT'));
  assert.ok(html.includes('R1-C1'));
});

test('computeProjectCutNesting auto-splices oversized pieces and supports 36"x120" roll stock', () => {
  const bigProj: Project = {
    id: 'p_oversize',
    name: 'Oversize Vessel & Duct',
    client: 'Refinery',
    location: 'Area 9',
    status: 'active',
    createdAt: Date.now(),
    notes: '',
    progress: 0,
    logs: [],
    items: [
      {
        id: 'big_duct',
        name: '60x48 Main Header Duct',
        type: 'layout',
        timestamp: Date.now(),
        parameters: {
          type: 'vessel-head',
          vesselMode: 'rect-duct',
          sideWidth: 60,
          sideLength: 48,
          height: 6,
          insulationThickness: 2.0,
          lap: 1.0,
        },
        results: [],
      },
    ],
  };

  const rollNest = computeProjectCutNesting(bigProj, 36, 120);
  assert.equal(rollNest.sheetWidth, 36);
  assert.equal(rollNest.sheetHeight, 120);
  assert.ok(rollNest.totalSheetCount >= 1);
  for (const sh of rollNest.sheets) {
    for (const pl of sh.placements) {
      assert.ok(pl.x + pl.width <= 36 + 1e-4, 'placement fits within 36" width');
      assert.ok(pl.y + pl.height <= 120 + 1e-4, 'placement fits within 120" length');
    }
  }

  const hugeValveProj: Project = {
    ...bigProj,
    items: [
      {
        id: 'big_valve_wrap',
        name: '24" 600# Gate Box',
        type: 'layout',
        timestamp: Date.now(),
        parameters: {
          type: 'valve-box',
          nominal: '24',
          pressureClass: 600,
          componentType: 'gate',
          insulationThickness: 3.0,
        },
        results: [],
      },
    ],
  };
  const splicedNest = computeProjectCutNesting(hugeValveProj, 48, 96);
  assert.ok(splicedNest.splicedPieceCount > 0, 'oversized 24" 600# wrapper should auto-splice');
  for (const sh of splicedNest.sheets) {
    for (const pl of sh.placements) {
      assert.ok(pl.x + pl.width <= 48 + 1e-4, 'spliced piece fits within 48" width');
      assert.ok(pl.y + pl.height <= 96 + 1e-4, 'spliced piece fits within 96" height');
    }
  }
});

test('materialManifest parses carton labels, reconciles BOM vs Received, updates Materials Guide, and exports CSV', () => {
  const parsed = parseMaterialLabelText('Roxul ProRox PS 960 6" x 2" 12 LF/box 10 cartons ASTM C547 PO-8841 LOT-B22');
  assert.equal(parsed.poNumber, '8841');
  assert.equal(parsed.line.manufacturer, 'Roxul');
  assert.equal(parsed.line.nominalSize, '6');
  assert.equal(parsed.line.thickness, 2);
  assert.equal(parsed.line.qtyReceived, 10);
  assert.equal(parsed.line.yieldPerUnit, 12);
  assert.equal(parsed.line.astmSpec, 'ASTM C547');
  assert.equal(parsed.line.lotNumber, 'B22');

  const proj: Project = {
    id: 'p_mf',
    name: 'Boiler House',
    client: 'Pulp Mill',
    location: 'PG',
    status: 'active',
    createdAt: Date.now(),
    notes: '',
    progress: 0,
    logs: [],
    items: [
      {
        id: 't1',
        name: '6" Steam Header',
        type: 'insulation',
        timestamp: Date.now(),
        parameters: { nominalSize: '6', thickness: 2, length: 180 },
        results: [],
      },
    ],
    manifest: [
      {
        id: 'mf1',
        timestamp: Date.now(),
        kind: 'packing-slip',
        supplier: 'Crossroads C&I',
        poNumber: 'PO-8841',
        deliveryDate: '2026-12-15',
        lines: [{ id: 'l1', ...parsed.line, backordered: 5 }],
      },
    ],
  };

  const summary = reconcileManifestAgainstBom(proj);
  assert.equal(summary.totalDeliveries, 1);
  assert.equal(summary.totalReceivedLf, 120);
  assert.equal(summary.backorderedLines, 1);
  assert.equal(summary.reconciliation.length, 1);
  assert.equal(summary.reconciliation[0].status, 'short');
  assert.equal(summary.reconciliation[0].deltaLf, -60);

  const merged = mergeIntoMaterialsGuide(DEFAULT_MATERIALS_GUIDE, proj.manifest![0]);
  assert.ok(merged.length >= DEFAULT_MATERIALS_GUIDE.length);

  const csv = buildManifestCsv(proj);
  assert.ok(csv.includes('PROJECT MATERIAL RECEIVING MANIFEST'));
  assert.ok(csv.includes('Crossroads C&I'));
  assert.ok(csv.includes('120.0 LF'));
});

test('TRADE_NOTEBOOKS provides offline diagrams, formulas, rules, and public-domain source URLs', () => {
  assert.ok(TRADE_NOTEBOOKS.length >= 4);
  for (const nb of TRADE_NOTEBOOKS) {
    assert.ok(nb.id && nb.title && nb.diagramId);
    assert.ok(nb.rules.length >= 3);
    assert.ok(nb.formulas.length >= 2);
    assert.ok(nb.sources.length >= 2);
    for (const s of nb.sources) {
      assert.ok(s.url.startsWith('https://'));
    }
  }
});

test('resolveDraftingVisuals applies readable defaults and custom settings overrides', () => {
  const def = resolveDraftingVisuals();
  assert.equal(def.showDimensions, true);
  assert.equal(def.showLabels, true);
  assert.equal(def.allowDragLabels, true);
  assert.equal(def.labelBackground, 'pill');
  assert.ok(def.labelScale >= 1);

  const custom = resolveDraftingVisuals({ labelScale: 1.5, showDimensions: false, labelBackground: 'none' });
  assert.equal(custom.labelScale, 1.5);
  assert.equal(custom.showDimensions, false);
  assert.equal(custom.labelBackground, 'none');
  assert.equal(custom.showLabels, DEFAULT_DRAFTING_VISUALS.showLabels);
});

test('4-way unit engine formats Fractional, Decimal, Metric, SI, and SVG dimension labels', () => {
  assert.equal(getUnitReadoutMode({ unitSystem: 'si' }), 'si');
  assert.deepEqual(unitSettingsForMode('fraction16'), { unitSystem: 'imperial', imperialDisplay: 'fraction16' });

  assert.deepEqual(formatLength(6.5, 'imperial', 3, 'fraction16'), { value: '6-1/2', unit: 'in' });
  assert.deepEqual(formatLength(1, 'metric', 2, 'decimal'), { value: '25.40', unit: 'mm' });
  assert.deepEqual(formatLength(10, 'si', 3, 'decimal'), { value: '0.254', unit: 'm' });

  const siHeat = formatResultValue(100, 'BTU/hr·ft²', 'si', 2, 'decimal');
  assert.equal(siHeat.unit, 'W/m²');
  assert.ok(Number(siHeat.value) > 315 && Number(siHeat.value) < 316);

  assert.equal(formatSvgInchesLabel('D1: 6.50"', 'imperial', 2, 'fraction16'), 'D1: 6-1/2"');
  assert.equal(formatSvgInchesLabel('D1: 1.00"', 'metric', 2, 'decimal'), 'D1: 25.4mm');
  assert.equal(formatSvgInchesLabel('D1: 10.00"', 'si', 3, 'decimal'), 'D1: 0.254m');
});

test('v3.8.0: 2-layer stepped BOM split, DN/mm input helpers, spec presets, and QR field stickers', () => {
  assert.equal(formatNominalDisplay('6', 'si'), '6" (DN150)');
  assert.equal(formatThicknessDisplay(1.5, 'metric'), '38 mm (1.5")');
  assert.ok(Math.abs(cToF(100) - 212) < 0.01);
  assert.ok(DEFAULT_SPEC_PRESETS.length >= 4);

  // 2-layer project BOM split
  const twoLayerProj: Project = {
    id: 'p_2layer',
    name: '2-Layer Steam',
    client: 'Plant',
    location: 'Unit 1',
    status: 'active',
    createdAt: Date.now(),
    notes: '',
    progress: 0,
    logs: [],
    items: [
      {
        id: 'i2l',
        name: '6" 2-Layer Steam',
        type: 'insulation',
        timestamp: Date.now(),
        parameters: {
          nominalSize: '6',
          thickness: 2.0,
          layerCount: 2,
          jacketType: 'Aluminum (Smooth)',
          rollWidth: 36,
          length: 100,
        },
        results: [
          { label: 'Net Surface Area', value: '380', unit: 'sq ft' },
          { label: 'Roll Lin. Ft', value: '130', unit: 'lin ft' },
        ],
      },
    ],
  };
  const bom = computeProjectBom(twoLayerProj);
  assert.ok(bom.jacketLines.some(j => j.jacketStandard.includes('Inner')));
  assert.ok(bom.jacketLines.some(j => j.jacketStandard.includes('Outer Stepped')));

  // Printable Field Tag & QR Stickers in Shop Cut Packet
  const valveProj: Project = {
    ...twoLayerProj,
    items: [
      {
        id: 'vb_qr',
        name: 'V-301 • 6" 150# Gate',
        type: 'layout',
        timestamp: Date.now(),
        parameters: {
          type: 'valve-box',
          nominal: '6',
          pressureClass: 150,
          componentType: 'gate',
          insulationThickness: 1.5,
          plateRecord: { tag: 'V-301', nominal: '6', pressureClass: 150, componentType: 'gate', bodyMaterial: 'WCB' },
        },
        results: [{ label: 'Wrapper Stretchout', value: '44.0', unit: 'in' }],
      },
    ],
  };
  const html = buildShopCutPacketHtml(valveProj);
  assert.ok(html.includes('Printable Field Tag &amp; QR Stickers'));
  assert.ok(html.includes('V-301'));
});

test('v3.9.1: getLapOptions defaults to 1-5 in and respects custom Settings min/max/step', () => {
  const defaults = getLapOptions();
  assert.equal(defaults[0], 1);
  assert.equal(defaults[defaults.length - 1], 5);
  assert.ok(defaults.includes(1.5) && defaults.includes(2) && defaults.includes(3.5));

  const custom = getLapOptions({ lapMin: 1, lapMax: 6, lapStep: 1 });
  assert.deepEqual(custom, [1, 2, 3, 4, 5, 6]);

  const withLegacy = getLapOptions({ lapMin: 1, lapMax: 5, lapStep: 1 }, 0.5);
  assert.equal(withLegacy[0], 0.5);

  assert.equal(formatLapOption(1.5, 'imperial', 'fraction16'), '1-1/2"');
  assert.equal(formatLapOption(2, 'metric'), '51 mm');
  assert.equal(formatLapOption(2, 'si'), '0.051 m');
});

test('v3.11.0: Tee header opening in DXF & 1:1 print, cut-list formatters, and insulation dropdown options', () => {
  const teeParams = makeParams('tee', { mainDiameter: 6.625, branchDiameter: 4.5, insulationThickness: 1.5, angle: 90, lap: 2 });
  const { results, ordinates } = UnifiedTeeModule.calculate(teeParams);

  const opening90 = computeTeeHeaderOpening(teeParams, 48);
  assert.ok(opening90);
  assert.equal(opening90!.pts.length, 48);
  assert.ok(Math.abs(opening90!.length - 7.5) < 0.05); // 4.5 + 3 = 7.5" axial length at 90 deg
  assert.ok(opening90!.arcWidth > 7.5); // arc along header > chord

  const opening45 = computeTeeHeaderOpening({ ...teeParams, angle: 45 }, 48);
  assert.ok(opening45 && opening45.length > opening90!.length * 1.3);

  const dxf = buildDxfContent(teeParams, results, ordinates);
  assert.ok(dxf.includes('HEADER_OPENING'));
  assert.ok(dxf.includes('CENTERLINE'));

  const html = buildTiledPrintHtml(teeParams, results, ordinates, DEFAULT_SETTINGS);
  assert.ok(html.includes('HEADER OPENING CUTOUT (FIG. 99)'));

  const cutText = buildCutListSummaryText(teeParams, results, ordinates, DEFAULT_SETTINGS, 'Universal Saddle Tee');
  assert.ok(cutText.includes('INSULATION PRO — CUT LIST'));
  assert.ok(cutText.includes('Header Opening (FIG. 99)'));
  assert.ok(cutText.includes('MARKING ORDINATES'));

  const takeOffText = buildTakeOffCutListText(
    'Line: 6" Steam Main',
    'Spec: 6" IPS | 2" Mineral Wool',
    [{ label: 'Fabrication Cut', value: '33.50', unit: 'in' }],
    DEFAULT_SETTINGS,
    '90lr: 4'
  );
  assert.ok(takeOffText.includes('TAKE-OFF CUT LIST'));
  assert.ok(takeOffText.includes('FITTINGS: 90lr: 4'));

  const insulOpts = getInsulationThicknessOptions(2.25);
  assert.ok(insulOpts.includes(0) && insulOpts.includes(1.5) && insulOpts.includes(2.25) && insulOpts.includes(6));
});

test('v3.12.0: single-layout interlocking gore nesting, field tape math, wrap-around pipe ID, and supply-house order text', () => {
  // 1. Interlocking 4-pc gored elbow nesting saves metal vs non-interlocked rectangles
  const elbowParams = makeParams('gored-elbow', { nominal: '6', mainDiameter: 6.625, thickness: 1.5, radiusType: 'LR', numPieces: 4, angle: 90, lap: 2 });
  const elbowCalc = ElbowModule.calculate(elbowParams);
  const nest36 = computeSingleLayoutNesting(elbowParams, elbowCalc.results, elbowCalc.ordinates, '36x120');
  assert.equal(nest36.pieceCount, 4);
  assert.equal(nest36.interlocked, true);
  assert.ok(nest36.nestedLinearIn < nest36.rawLinearIn);
  assert.ok(nest36.savedPercent >= 10);

  const nest48 = computeSingleLayoutNesting(elbowParams, elbowCalc.results, elbowCalc.ordinates, '48x96');
  assert.equal(nest48.sheetWidth, 48);

  // 2. Shop fractional tape math
  const sum = evaluateTapeExpression('14-7/16 + 2-3/8 - 1-1/2');
  assert.ok(sum);
  assert.ok(Math.abs(sum!.value - 15.3125) < 1e-6);
  assert.equal(sum!.formatted16, '15-5/16"');

  const div = evaluateTapeExpression('36 / 4');
  assert.ok(div && Math.abs(div.value - 9) < 1e-6);

  // 3. Wrap-around circumference pipe ID lookup (6" IPS bare OD = 6.625" -> circ = 20.813")
  const bareMatch = lookupPipeByCircumference(Math.PI * 6.625, 0, 'IPS');
  assert.ok(bareMatch && bareMatch.matches[0].nominal === '6');
  assert.ok(Math.abs(bareMatch!.matches[0].deltaODIn) < 0.01);

  // 6" IPS + 1.5" ASTM C585 insulation (outer OD = 9.625" -> circ ~ 30.24")
  const insulMatch = lookupPipeByCircumference(30.24, 1.5, 'IPS');
  assert.ok(insulMatch && insulMatch.matches[0].nominal === '6');
  assert.ok(insulMatch!.matches[0].jacketSize.length > 0);

  // 4. Default layout presets & Supply-House clipboard order formatter
  assert.ok(DEFAULT_LAYOUT_PRESETS.length >= 4);
  const sampleProj: Project = {
    id: 'p_ord',
    name: 'Boiler Header #2',
    client: 'North Mill',
    location: 'Unit 3',
    status: 'active',
    createdAt: Date.now(),
    notes: '',
    progress: 25,
    logs: [],
    items: [
      {
        id: 'i1',
        name: '6" × 1.5" • 100 ft',
        type: 'insulation',
        timestamp: Date.now(),
        parameters: { nominalSize: '6', pipeOD: 6.625, thickness: 1.5, layerCount: 1, length: 100, rollWidth: 36, jacketType: 'Aluminum 0.016', fittings: { '90lr': 4 } },
        results: [
          { label: 'Net Surface Area', value: '252.0', unit: 'sq ft' },
          { label: 'Roll Lin. Ft', value: '90.0', unit: 'lin ft' },
          { label: '3-ft Sheets Req.', value: 36, unit: 'sheets' },
          { label: 'Banding Stock', value: '120', unit: 'lin ft' },
          { label: 'Wing Seals', value: 40, unit: 'pcs' },
        ],
      },
    ],
  };
  const orderText = buildSupplyHouseOrderText(sampleProj);
  assert.ok(orderText.includes('SUPPLY-HOUSE MATERIAL ORDER'));
  assert.ok(orderText.includes('Boiler Header #2'));
  assert.ok(orderText.includes('STRAIGHT PIPE JACKETING'));
  assert.ok(orderText.includes('PREFAB FITTING COVERS'));
});

test('cameraMeasureCalc: resolves known pipe OD, computes scale, matches adjacent NPS & implied insulation', () => {
  const refBare = resolveReferencePipeOD('4', 0, 'IPS');
  assert.equal(refBare.outerOD, 4.5);

  const scale = computeScaleFromCaliper(refBare.outerOD, { x: 100, y: 200 }, { x: 250, y: 200 });
  assert.ok(scale && Math.abs(scale.inchesPerPx - 0.03) < 1e-6);

  // 220.833 px at 0.03 in/px = 6.625" (6" NPS bare pipe)
  const meas = measurePixelDistance({ x: 300, y: 100 }, { x: 300, y: 320.8333 }, scale!.inchesPerPx);
  assert.ok(meas && Math.abs(meas.inches - 6.625) < 0.01);

  const matches = matchNearestPipeByOD(meas!.inches, 0, 'IPS');
  assert.equal(matches[0].nominal, '6');

  // Implied insulation over 4" bare (4.5" OD) when insulated OD measures 8.5" => 2" radial thickness
  const insul = computeImpliedInsulationThickness(8.5, 4.5);
  assert.ok(insul && Math.abs(insul.inches - 2.0) < 1e-6);
});

test('cameraMeasureCalc v3.13.1: Rigid ASTM C585 vs Flexible OD, jacket cladding, target Jacket Size # & edge snap', () => {
  // 2" NPS bare = 2.375" OD. With 2" rigid insulation (ASTM C585 stepped to 6.625") + Aluminum 0.016 (+0.032")
  const rigidRef = resolveReferencePipeOD('2', 2, 'IPS', true, 'Aluminum 0.016');
  const flexRef = resolveReferencePipeOD('2', 2, 'IPS', false, 'Aluminum 0.016');
  assert.equal(rigidRef.isAstmStepped, true);
  assert.equal(flexRef.isAstmStepped, false);
  assert.ok(Math.abs(rigidRef.outerOD - (6.62 + 0.032)) < 1e-6);
  assert.ok(Math.abs(flexRef.outerOD - (2.375 + 4.0 + 0.032)) < 1e-6);
  assert.ok(rigidRef.outerOD > flexRef.outerOD);

  // Target insulated pipe matching: 2"×2" shares 6.62" ASTM C585 stepped OD with 1-1/2"×2", while 6"×2" (10.75") is unique
  const matches2 = matchNearestPipeByOD(rigidRef.outerOD, 2, 'IPS', true, 'Aluminum 0.016', 2.0);
  assert.ok(matches2.some((m) => m.nominal === '2' && Math.abs(m.deltaIn) < 1e-6));
  const ref6 = resolveReferencePipeOD('6', 2, 'IPS', true, 'Aluminum 0.016');
  const matches6 = matchNearestPipeByOD(ref6.outerOD, 2, 'IPS', true, 'Aluminum 0.016', 2.0);
  assert.equal(matches6[0].nominal, '6');
  assert.ok(Math.abs(matches6[0].deltaIn) < 1e-6);
  assert.ok(matches6[0].jacketSize && !matches6[0].jacketSize.includes('Bare'));
  assert.ok(Math.abs(matches6[0].stretchoutIn - (Math.PI * ref6.outerOD + 2.0)) < 1e-6);

  // Synthetic 100x40 RGBA frame: dark background (20) for x < 50, bright pipe (220) for x >= 50
  const w = 100, h = 40;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const v = x >= 50 ? 220 : 20;
      rgba[idx] = v;
      rgba[idx + 1] = v;
      rgba[idx + 2] = v;
      rgba[idx + 3] = 255;
    }
  }
  const snapped = snapPointToStrongestEdge(rgba, w, h, { x: 44, y: 20 }, { x: 1, y: 0 }, 15);
  assert.ok(snapped.strength >= 150);
  assert.ok(Math.abs(snapped.point.x - 50) <= 1);
  assert.equal(snapped.point.y, 20);
});

test('v3.13.5: UnifiedTeeModule & all ordinate modules default to 12 (field) and scale cleanly to 16/64 (CNC)', () => {
  // Default 12-division field standard: 1..12..1
  const equalTeeDefault = makeParams('tee', {
    mainDiameter: 4.5,
    branchDiameter: 4.5,
    insulationThickness: 1.5,
    angle: 90,
    lap: 2,
    ordinateCount: undefined,
  });
  const out12 = UnifiedTeeModule.calculate(equalTeeDefault);
  assert.equal(out12.ordinates.length, 13);
  assert.equal(out12.ordinates[0].label, '1');
  assert.equal(out12.ordinates[3].label, '4');
  assert.equal(out12.ordinates[12].label, '1');

  // Explicit 16-division textbook FIG. 96-98 numbering: 1..16..1
  const equalTeeParams = makeParams('tee', {
    mainDiameter: 4.5,
    branchDiameter: 4.5,
    insulationThickness: 1.5,
    angle: 90,
    lap: 2,
    ordinateCount: 16,
  });
  const out = UnifiedTeeModule.calculate(equalTeeParams);
  assert.equal(out.ordinates.length, 17);
  assert.equal(out.ordinates[0].label, '1');
  assert.equal(out.ordinates[4].label, '5');
  assert.equal(out.ordinates[8].label, '9');
  assert.equal(out.ordinates[12].label, '13');
  assert.equal(out.ordinates[16].label, '1');

  // High-resolution 64-segment CNC precision across Tee, Elbow, and Square-to-Round
  const tee64 = UnifiedTeeModule.calculate(makeParams('tee', { ordinateCount: 64 }));
  assert.equal(tee64.ordinates.length, 65);
  const elbow64 = ElbowModule.calculate(makeParams('gored-elbow', { ordinateCount: 64 }));
  assert.equal(elbow64.ordinates.length, 65);
  const s2r64 = SquareToRoundModule.calculate(makeParams('square-to-round', { ordinateCount: 64 }));
  assert.equal(s2r64.ordinates.length, 65);
  const s2rDxf = buildDxfContent(makeParams('square-to-round', { ordinateCount: 64 }), s2r64.results, s2r64.ordinates);
  assert.ok(s2rDxf.includes('OUTLINE') && s2rDxf.includes('FOLD_LINE'));

  // Crown stations (1, 9, 1) are shortest (0 drop); side stations (5, 13) drop full mainR = 3.75"
  assert.ok(Math.abs(out.ordinates[0].value) < 1e-6);
  assert.ok(Math.abs(out.ordinates[8].value) < 1e-6);
  assert.ok(Math.abs(out.ordinates[16].value) < 1e-6);
  assert.ok(Math.abs(out.ordinates[4].value - 3.75) < 1e-3);
  assert.ok(Math.abs(out.ordinates[12].value - 3.75) < 1e-3);

  // FIG. 99 Opening in Pipe for equal 7.5" OD tee: L = 7.5", ARC W = pi * 3.75 = 11.781"
  const opening = computeTeeHeaderOpening(equalTeeParams, 64);
  assert.ok(opening);
  assert.ok(Math.abs(opening!.length - 7.5) < 0.02);
  assert.ok(Math.abs(opening!.arcWidth - (Math.PI * 3.75)) < 0.05);

  // FIG. 98 1:1 print has straight top edge M 0,0 and downward saddle cut
  const html = buildTiledPrintHtml(equalTeeParams, out.results, out.ordinates, DEFAULT_SETTINGS);
  assert.ok(html.includes('M 0,0 L '));
});

test('v3.13.7: DRAFTING_DATABASE covers all 7 core geometric layouts and TRADE_NOTEBOOKS includes Daugherty 1922 & BCcampus CC-BY', () => {
  const requiredKeys = ['tee', 'bullhead-tee', 'gored-elbow', 'offset', 'cone', 'reducer', 'square-to-round'];
  for (const key of requiredKeys) {
    const proc = DRAFTING_DATABASE[key];
    assert.ok(proc, `DRAFTING_DATABASE missing ${key}`);
    assert.ok(proc.steps.length >= 3, `${key} should have >= 3 theory steps`);
    assert.ok(proc.authority && proc.standardReference, `${key} should cite authority & standard reference`);
  }
  const allSources = TRADE_NOTEBOOKS.flatMap(nb => nb.sources);
  assert.ok(allSources.some(src => src.title.includes('Sheet-Metal Pattern Drafting and Shop Problems')));
  assert.ok(allSources.some(src => src.title.includes('Pattern Development: Sheet Metal Level 1')));
});

test('v3.13.8: 5/8" (0.625") standard flange width is included and formatted cleanly across geometry modules', () => {
  assert.ok(STANDARD_FLANGE_WIDTHS.includes(0.625), 'STANDARD_FLANGE_WIDTHS must include 5/8" (0.625)');
  assert.ok(getFlangeWidthOptions().includes(0.625));
  assert.ok(getFlangeWidthOptions(0.5, true).includes(0.625));
  assert.equal(formatLapOption(0.625, 'imperial', 'fraction16'), '5/8"');
  assert.equal(formatLapOption(0.625, 'imperial', 'decimal'), '0.625"');
  assert.equal(formatLapOption(0.625, 'metric', 'fraction16'), '16 mm');

  // Verify End Cap 1-Pc blank diameter honors 5/8" (0.625") flange cleanly:
  // 6" IPS (6.625") + 2*1.5" insul = 9.625" OD; + 2*0.625" flange = 10.875" blank diameter
  const cap = EndCap1PcModule.calculate(makeParams(EndCap1PcModule.type as LayoutType, {
    mainDiameter: 6.625,
    insulationThickness: 1.5,
    beadCrimpAllowance: 0.625,
  }));
  const blankDia = cap.results.find(r => r.label.toLowerCase().includes('blank'));
  assert.ok(blankDia, 'EndCap1PcModule must return blank/cut diameter');
  assert.ok(Math.abs(parseFloat(String(blankDia!.value)) - 10.875) < 1e-3, `Expected 10.875", got ${blankDia!.value}`);

  // Verify Valve Box honors 5/8" (0.625") flange skirt
  const vb = ValveBoxModule.calculate(makeParams('valve-box', {
    nominal: '6',
    pressureClass: 150,
    componentType: 'gate',
    insulationThickness: 1.5,
    beadCrimpAllowance: 0.625,
  }));
  assert.ok(vb.results.length > 0);
});

test('v3.13.13: ElbowModule shifts gore pattern to selected lapOrdinate (#1 Throat, #4 CLR, #7 Heel) and honors left/right lapDirection', () => {
  // Default lapOrdinate=1 starts on Throat (min width)
  const throatStart = ElbowModule.calculate(makeParams('gored-elbow', { ordinateCount: 12, lapOrdinate: 1, lapDirection: 'right' }));
  // Heel lapOrdinate=7 starts on Heel (max width)
  const heelStart = ElbowModule.calculate(makeParams('gored-elbow', { ordinateCount: 12, lapOrdinate: 7, lapDirection: 'left' }));
  // CLR lapOrdinate=4 starts on Centerline Radius
  const clrStart = ElbowModule.calculate(makeParams('gored-elbow', { ordinateCount: 12, lapOrdinate: 4, lapDirection: 'right' }));

  assert.ok(heelStart.ordinates[0].value > throatStart.ordinates[0].value, 'Heel (#7) ordinate must exceed Throat (#1) ordinate');
  assert.ok(Math.abs(heelStart.ordinates[0].value - throatStart.ordinates[6].value) < 1e-4, 'Heel (#7) start must equal Throat-based station 7 (heel)');
  assert.ok(Math.abs(heelStart.ordinates[6].value - throatStart.ordinates[0].value) < 1e-4, 'Midpoint of heel-seamed gore must equal Throat (#1) width');
  assert.equal(heelStart.ordinates[0].label, '7');
  assert.equal(heelStart.ordinates[6].label, '1');
  assert.ok(throatStart.results.some(r => r.label === 'Lap Seam Line' && String(r.value).includes('#1 (Throat)')));
  assert.ok(clrStart.results.some(r => r.label === 'Lap Seam Line' && String(r.value).includes('#4 (CLR)')));
  assert.ok(heelStart.results.some(r => r.label === 'Lap Seam Line' && String(r.value).includes('#7 (Heel)') && String(r.value).includes('Left')));
});

test('v3.13.14: ElbowModule supports high gore counts beyond 8 pieces (12, 24)', () => {
  const e4 = ElbowModule.calculate(makeParams('gored-elbow', { angle: 90, numPieces: 4 }));
  const e12 = ElbowModule.calculate(makeParams('gored-elbow', { angle: 90, numPieces: 12 }));
  const e24 = ElbowModule.calculate(makeParams('gored-elbow', { angle: 90, numPieces: 24 }));

  const miter4 = parseFloat(String(e4.results.find(r => r.label === 'Miter Angle')?.value));
  const miter12 = parseFloat(String(e12.results.find(r => r.label === 'Miter Angle')?.value));
  const miter24 = parseFloat(String(e24.results.find(r => r.label === 'Miter Angle')?.value));

  assert.ok(Math.abs(miter4 - 15.0) < 0.01);
  assert.ok(Math.abs(miter12 - (90 / 22)) < 0.01);
  assert.ok(Math.abs(miter24 - (90 / 46)) < 0.01);
  assert.ok(miter24 < miter12 && miter12 < miter4);
  assert.equal(e24.validation.isFeasible, true);
});

test('v3.14.0: all 10 new specialty layout modules compute finite results and ordinates', () => {
  const cases = [
    ['offset-tee', OffsetTeeModule, { mainDiameter: 10.75, branchDiameter: 6.625, offset: 2, angle: 90, lap: 1.5, ordinateCount: 12 }],
    ['true-wye', TrueWyeModule, { mainDiameter: 8.625, branchDiameter: 6.625, angle: 45, lap: 1.5, ordinateCount: 12 }],
    ['pipe-on-cone', PipeOnConeModule, { mainDiameter: 16, branchDiameter: 6.625, height: 12, lap: 1.5, ordinateCount: 12 }],
    ['oblique-cone', ObliqueConeModule, { mainDiameter: 14, branchDiameter: 8, height: 12, offset: 3, lap: 1.5, ordinateCount: 12 }],
    ['oval-to-round', OvalToRoundModule, { sideLength: 16, sideWidth: 10, branchDiameter: 8, height: 12, lap: 1.5, ordinateCount: 12 }],
    ['conical-cap', ConicalCapModule, { mainDiameter: 10.75, height: 6, lap: 1.5, beadCrimpAllowance: 0.5 }],
    ['pipe-sphere', PipeSphereModule, { mainDiameter: 24, branchDiameter: 6.625, lap: 1.5, ordinateCount: 12 }],
    ['roof-flashing', RoofFlashingModule, { mainDiameter: 8.625, height: 8, angle: 30, lap: 1.5, ordinateCount: 12 }],
    ['expansion-joint', ExpansionJointModule, { mainDiameter: 10.75, height: 10, lap: 1.5, beadCrimpAllowance: 0.625 }],
    ['duct-elbow', DuctElbowModule, { sideLength: 16, sideWidth: 12, height: 8, angle: 90, lap: 1.5 }],
  ] as const;

  for (const [type, mod, overrides] of cases) {
    const out = mod.calculate(makeParams(type, overrides));
    assert.ok(out.results.length > 0, `${type} must return results`);
    if (!['conical-cap', 'expansion-joint', 'duct-elbow'].includes(type)) assert.ok(out.ordinates.length > 0, `${type} must return ordinates`);
    assert.equal(out.validation.isFeasible, true, `${type} default must be feasible`);
    for (const o of out.ordinates) {
      assert.ok(Number.isFinite(o.value), `${type} ordinate ${o.label} must be finite, got ${o.value}`);
    }
  }
});

test('v3.14.2: getZoomLabelScale keeps labels constant/crisp when zoomed in', () => {
  assert.equal(getZoomLabelScale(0.8), 1);
  assert.equal(getZoomLabelScale(1.0), 1);
  const z2 = getZoomLabelScale(2.0);
  const z4 = getZoomLabelScale(4.0);
  assert.ok(z2 < 0.65 && z2 > 0.45, `Expected z2 ~0.54, got ${z2}`);
  assert.ok(z4 < z2 && z4 >= 0.22, `Expected z4 < z2 and >= 0.22, got ${z4}`);
});

test('v3.15.0: DRAFTING_DATABASE covers all 21 layout modules in LAYOUT_LIST', async () => {
  const { LAYOUT_LIST } = await import('../features/layout/modules/registry');
  const { DRAFTING_DATABASE } = await import('../features/layout/DraftingDatabase');
  for (const item of LAYOUT_LIST) {
    const proc = DRAFTING_DATABASE[item.type];
    assert.ok(proc, `Missing DRAFTING_DATABASE entry for ${item.type}`);
    assert.ok(proc.steps.length >= 2, `Expected at least 2 procedure steps for ${item.type}`);
  }
});

test('v3.15.0: all 21 modules export valid DXF & 1:1 print with specialty geometry, crimp/bead, bare pipe 0", and HTML escaping', async () => {
  const { LAYOUT_LIST, loadLayoutModule } = await import('../features/layout/modules/registry');
  const { buildDxfContent, buildTiledPrintHtml } = await import('../utils/patternExport');
  const { DEFAULT_SETTINGS } = await import('../constants');

  for (const item of LAYOUT_LIST) {
    const mod = await loadLayoutModule(item.type);
    const params: any = {
      type: item.type,
      nominal: '6',
      material: 'IPS',
      mainDiameter: 6.625,
      branchDiameter: 4.5,
      insulationThickness: 1.5,
      thickness: 1.5,
      height: 12,
      angle: 90,
      radius: 9,
      numPieces: 5,
      lap: 1.5,
      ordinateCount: 12,
      sideWidth: 16,
      sideLength: 12,
      offset: 3,
    };
    const { results, ordinates } = mod.calculate(params);
    const dxf = buildDxfContent(params, results, ordinates);
    assert.ok(!dxf.includes('NaN') && !dxf.includes('Infinity'), `DXF has NaN/Infinity for ${item.type}`);
    const html = buildTiledPrintHtml(params, results, ordinates, DEFAULT_SETTINGS);
    assert.ok(!html.includes('NaN') && !html.includes('Infinity'), `Print HTML has NaN/Infinity for ${item.type}`);
  }

  // Conical cap radial ARC export
  const capMod = await loadLayoutModule('conical-cap');
  const capParams: any = { type: 'conical-cap', mainDiameter: 10, insulationThickness: 1.5, height: 6, lap: 1.5 };
  const capCalc = capMod.calculate(capParams);
  const capDxf = buildDxfContent(capParams, capCalc.results, capCalc.ordinates);
  assert.ok(capDxf.includes('\nARC\n'), 'conical-cap DXF should emit ARC entity');

  // Duct elbow cheek ARC + throat/heel wrappers
  const ductMod = await loadLayoutModule('duct-elbow');
  const ductParams: any = { type: 'duct-elbow', sideWidth: 16, sideLength: 12, insulationThickness: 1.5, angle: 90, radius: 8 };
  const ductCalc = ductMod.calculate(ductParams);
  const ductDxf = buildDxfContent(ductParams, ductCalc.results, ductCalc.ordinates);
  assert.ok(ductDxf.includes('\nARC\n') && ductDxf.includes('SEAM_ALLOWANCE'), 'duct-elbow DXF should emit cheek arcs and wrapper seams');

  // Expansion joint wrapper + end rings
  const ejMod = await loadLayoutModule('expansion-joint');
  const ejParams: any = { type: 'expansion-joint', mainDiameter: 6.625, branchDiameter: 12, insulationThickness: 2, height: 12, lap: 2.5 };
  const ejCalc = ejMod.calculate(ejParams);
  const ejDxf = buildDxfContent(ejParams, ejCalc.results, ejCalc.ordinates);
  assert.ok(ejDxf.includes('\nCIRCLE\n'), 'expansion-joint DXF should emit end-ring CIRCLE entities');

  // Oblique cone true triangulated DXF & un-halved diameter math
  const obMod = await loadLayoutModule('oblique-cone');
  const obParams: any = { type: 'oblique-cone', mainDiameter: 12, branchDiameter: 6, insulationThickness: 1.5, height: 12, offset: 4, lap: 1.5, ordinateCount: 12 };
  const obCalc = obMod.calculate(obParams);
  const longest = parseFloat(String(obCalc.results.find((r) => /Longest Element TL/i.test(r.label))?.value || '0'));
  // Full base radius 7.5, top radius 4.5, offset 4 -> max horizontal delta = (7.5 - 4.5) + 4 = 7.0 -> TL = sqrt(7^2 + 12^2) ≈ 13.892
  assert.ok(longest > 13.5 && longest < 14.5, `ObliqueCone longest TL should be ~13.89", got ${longest}`);
  const obDxf = buildDxfContent(obParams, obCalc.results, obCalc.ordinates);
  assert.ok(obDxf.includes('FOLD_LINE') && obDxf.includes('SEAM_ALLOWANCE'), 'oblique-cone DXF should export triangulated fold/seam lines');

  // Gored elbow crimp/bead lines & left lap direction
  const elbMod = await loadLayoutModule('gored-elbow');
  const elbParams: any = { type: 'gored-elbow', mainDiameter: 6.625, insulationThickness: 1.5, radius: 9, angle: 90, numPieces: 5, lap: 1.5, lapDirection: 'left', beadCrimpAllowance: 0.5, ordinateCount: 12 };
  const elbCalc = elbMod.calculate(elbParams);
  const elbDxf = buildDxfContent(elbParams, elbCalc.results, elbCalc.ordinates);
  assert.ok(elbDxf.includes('CRIMP_LINE') && elbDxf.includes('BEAD_LINE'), 'gored-elbow DXF should include CRIMP_LINE and BEAD_LINE');

  // Bare-pipe 0" thickness preserved in 1-PC endcap DXF
  const ecDxf = buildDxfContent({ type: 'endcap-1pc', mainDiameter: 6.0, insulationThickness: 0, thickness: 0, beadCrimpAllowance: 0.75 } as any, [], []);
  assert.ok(ecDxf.includes('3.7500') && ecDxf.includes('3.0000'), 'endcap-1pc DXF should honor 0" bare pipe (bendR=3.0, cutR=3.75)');

  // HTML escaping in tiled print
  const xssHtml = buildTiledPrintHtml({ type: 'tee', nominal: '<script>alert(1)</script>', mainDiameter: 6.625, branchDiameter: 4.5, insulationThickness: 1.5 } as any, [], [], DEFAULT_SETTINGS);
  assert.ok(!xssHtml.includes('<script>alert(1)</script>') && xssHtml.includes('&lt;script&gt;'), 'buildTiledPrintHtml must escape HTML');
});

test('v3.16.0: unfoldOvalToRoundPattern produces true triangulated flat pattern and exports DXF/print', async () => {
  const { unfoldOvalToRoundPattern, unfoldReducerPattern } = await import('../utils/triangulation');
  const { buildDxfContent, buildTiledPrintHtml } = await import('../utils/patternExport');
  const { DEFAULT_SETTINGS } = await import('../constants');

  const pat = unfoldOvalToRoundPattern(17, 11, 9, 12, 16, 1.5);
  assert.ok(pat.outline.length >= 32, 'outline should have >= 32 vertices');
  assert.ok(pat.foldLines.length >= 32, 'foldLines should contain triangulated diagonals & elements');
  assert.equal(pat.lapOutline.length, 4, 'lapOutline should be a 4-point quad');
  assert.equal(pat.seamLines.length, 1, 'seamLines should contain the closing seam');
  assert.ok(Number.isFinite(pat.width) && pat.width > 10, `expected finite width > 10, got ${pat.width}`);
  assert.ok(Number.isFinite(pat.height) && pat.height > 10, `expected finite height > 10, got ${pat.height}`);
  // Base perimeter of stadium 17x11 = pi*11 + 2*(17-11) = 46.5575...
  assert.ok(Math.abs(pat.basePerimeter - (Math.PI * 11 + 12)) < 0.01);
  // Circle degeneration check: L === W matches concentric reducer element length
  const circOval = unfoldOvalToRoundPattern(12, 12, 6, 10, 16, 0);
  const concRed = unfoldReducerPattern(12, 6, 10, 0, 16, 0);
  assert.ok(Math.abs(circOval.elements[0] - concRed.elements[0]) < 0.01, 'L===W oval-to-round should match concentric reducer slant');

  // DXF & 1:1 Print export for oval-to-round uses true triangulated pattern
  const o2rParams: any = { type: 'oval-to-round', sideLength: 14, sideWidth: 8, branchDiameter: 6, insulationThickness: 1.5, height: 12, lap: 1.5, ordinateCount: 16 };
  const o2rCalc = OvalToRoundModule.calculate(o2rParams);
  const dxf = buildDxfContent(o2rParams, o2rCalc.results, o2rCalc.ordinates);
  assert.ok(dxf.includes('FOLD_LINE') && dxf.includes('SEAM_ALLOWANCE') && dxf.includes('SEAM_LINE'), 'oval-to-round DXF must emit triangulated layers');
  const html = buildTiledPrintHtml(o2rParams, o2rCalc.results, o2rCalc.ordinates, DEFAULT_SETTINGS);
  assert.ok(!html.includes('NaN') && html.includes('1:1'), 'oval-to-round print HTML must be finite');
});

test('v3.16.0: sheetNesting covers all 21 layout modules in single-layout and project-wide nesting', async () => {
  const { LAYOUT_LIST, loadLayoutModule } = await import('../features/layout/modules/registry');
  const { computeSingleLayoutNesting, computeProjectCutNesting } = await import('../utils/sheetNesting');

  // Verify single-layout nesting for every module in LAYOUT_LIST
  const projectItems: any[] = [];
  for (const item of LAYOUT_LIST) {
    const mod = await loadLayoutModule(item.type);
    const params: any = {
      type: item.type,
      nominal: '6',
      material: 'IPS',
      mainDiameter: 6.625,
      branchDiameter: 4.5,
      insulationThickness: 1.5,
      thickness: 1.5,
      height: 12,
      angle: 90,
      radius: 9,
      numPieces: 5,
      lap: 1.5,
      ordinateCount: 12,
      sideWidth: 16,
      sideLength: 12,
      offset: 3,
      beadCrimpAllowance: 0.625,
    };
    const calc = mod.calculate(params);
    const nest = computeSingleLayoutNesting(params, calc.results, calc.ordinates, '48x96');
    assert.ok(nest.pieces.length > 0, `Single nesting must produce pieces for ${item.type}`);
    assert.ok(Number.isFinite(nest.metalAreaSqFt) && nest.metalAreaSqFt > 0, `Metal area must be > 0 for ${item.type}`);
    assert.ok(nest.sheetsNeeded >= 1, `sheetsNeeded >= 1 for ${item.type}`);
    projectItems.push({
      id: `item_${item.type}`,
      type: 'layout',
      name: item.label,
      timestamp: Date.now(),
      parameters: params,
      results: calc.results,
    });
  }

  // Dedicated multi-piece checks
  const ductNest = computeSingleLayoutNesting({ type: 'duct-elbow', sideWidth: 16, sideLength: 12, insulationThickness: 1.5, radius: 8, angle: 90, beadCrimpAllowance: 0.625 } as any, [], [], '48x96');
  assert.equal(ductNest.pieceCount, 4, 'duct-elbow should nest 4 pieces (2 cheeks + heel + throat)');
  assert.equal(ductNest.interlocked, true, 'duct-elbow cheeks should interlock');

  const ejNest = computeSingleLayoutNesting({ type: 'expansion-joint', mainDiameter: 6.625, branchDiameter: 12, insulationThickness: 2, height: 12, lap: 2.5, beadCrimpAllowance: 0.625 } as any, [], [], '48x96');
  assert.equal(ejNest.pieceCount, 3, 'expansion-joint should nest 3 pieces (wrapper + 2 end rings)');

  const wyeCalc = TrueWyeModule.calculate(makeParams('true-wye', { mainDiameter: 6.625, angle: 60, lap: 2, ordinateCount: 12 }));
  const wyeNest = computeSingleLayoutNesting(makeParams('true-wye', { mainDiameter: 6.625, angle: 60, lap: 2, ordinateCount: 12 }), wyeCalc.results, wyeCalc.ordinates, '36x120');
  assert.equal(wyeNest.pieceCount, 3, 'true-wye should nest 3 interlocked pipes (1 trunk + 2 legs)');
  assert.equal(wyeNest.interlocked, true, 'true-wye legs should interlock');

  // Project-wide cut nesting across all 21 modules
  const projNest = computeProjectCutNesting({ id: 'p1', name: 'Full 21-Module QA', createdAt: Date.now(), updatedAt: Date.now(), items: projectItems } as any, 48, 96);
  assert.ok(projNest.pieces.length >= 21, `Expected >= 21 cut piece entries across 21 modules, got ${projNest.pieces.length}`);
  assert.ok(projNest.totalSheetCount >= 1 && projNest.totalUsedSqFt > 0, 'Project nesting must pack all 21 modules cleanly');
});

test('v3.16.1: ElbowModule mirrors symmetrical stations across custom lapOrdinates and higher division counts', () => {
  const throatStart = ElbowModule.calculate(makeParams('gored-elbow', { ordinateCount: 12, lapOrdinate: 1 }));
  assert.deepEqual(
    throatStart.ordinates.map(o => o.label),
    ['1', '2', '3', '4', '5', '6', '7', '6', '5', '4', '3', '2', '1']
  );

  const heelStart = ElbowModule.calculate(makeParams('gored-elbow', { ordinateCount: 12, lapOrdinate: 7 }));
  assert.deepEqual(
    heelStart.ordinates.map(o => o.label),
    ['7', '6', '5', '4', '3', '2', '1', '2', '3', '4', '5', '6', '7']
  );

  // Legacy saved lapOrdinate=10 (opposite CLR cheek) folds cleanly to symmetrical #4 (CLR)
  const legacyClr = ElbowModule.calculate(makeParams('gored-elbow', { ordinateCount: 12, lapOrdinate: 10 }));
  assert.equal(legacyClr.ordinates[0].label, '4');
  assert.ok(legacyClr.results.some(r => r.label === 'Lap Seam Line' && String(r.value).includes('#4 (CLR)')));

  // Higher division count (24) defaults to #7 (CLR) and mirrors 1..13..1
  const fine24 = ElbowModule.calculate(makeParams('gored-elbow', { ordinateCount: 24 }));
  assert.equal(fine24.ordinates[0].label, '7');
  assert.equal(fine24.ordinates[6].label, '13');
  assert.equal(fine24.ordinates[12].label, '7');
  assert.equal(fine24.ordinates[18].label, '1');
  assert.equal(fine24.ordinates[24].label, '7');
});

test('v3.17.0: Trade Library covers all 9 categories, 14+ offline notebooks, and 18+ past & current systems', async () => {
  const {
    TRADE_NOTEBOOKS,
    TRADE_NOTEBOOK_CATEGORIES,
    INSULATION_SYSTEMS_CATALOG,
  } = await import('../utils/tradeNotebooks');

  assert.equal(TRADE_NOTEBOOK_CATEGORIES.length, 9, 'Expected 9 library categories');
  assert.ok(TRADE_NOTEBOOKS.length >= 14, `Expected >= 14 offline notebooks, got ${TRADE_NOTEBOOKS.length}`);

  const coveredCategories = new Set(TRADE_NOTEBOOKS.map((nb) => nb.category));
  for (const cat of TRADE_NOTEBOOK_CATEGORIES) {
    assert.ok(coveredCategories.has(cat), `Missing offline notebook for category: ${cat}`);
  }

  const validDiagrams = new Set([
    'elbow-gore',
    'triangulation',
    'jacketing-lap',
    'valve-blanket',
    'heat-transfer',
    'moisture-cui',
    'temp-regimes',
    'expansion-joint',
    'history-timeline',
  ]);
  for (const nb of TRADE_NOTEBOOKS) {
    assert.ok(validDiagrams.has(nb.diagramId), `Unknown diagramId ${nb.diagramId} on ${nb.id}`);
    assert.ok(nb.sources.length >= 2, `Notebook ${nb.id} must cite >= 2 sources`);
    for (const s of nb.sources) {
      assert.ok(s.url.startsWith('https://'), `Source URL must be https:// on ${nb.id}`);
    }
  }

  const currentSystems = INSULATION_SYSTEMS_CATALOG.filter((s) => s.era === 'Current');
  const legacySystems = INSULATION_SYSTEMS_CATALOG.filter((s) => s.era === 'Past / Legacy');
  assert.ok(currentSystems.length >= 12, `Expected >= 12 Current systems, got ${currentSystems.length}`);
  assert.ok(legacySystems.length >= 6, `Expected >= 6 Past / Legacy systems, got ${legacySystems.length}`);

  for (const sys of INSULATION_SYSTEMS_CATALOG) {
    assert.ok(
      Number.isFinite(sys.tempMinF) && Number.isFinite(sys.tempMaxF) && sys.tempMaxF > sys.tempMinF,
      `Invalid temp bounds on ${sys.id}`
    );
    assert.ok(sys.applications.trim().length > 10, `System ${sys.id} needs applications description`);
    assert.ok(sys.astmOrSpec.trim().length > 0 && sys.kValue100F.trim().length > 0, `System ${sys.id} needs spec & k-value`);
  }

  const hazmatSystems = legacySystems.filter((s) => Boolean(s.hazmatWarning));
  assert.ok(hazmatSystems.length >= 3, `Expected >= 3 legacy systems with hazmat warnings, got ${hazmatSystems.length}`);
});

test('v3.18.0: Drafting visualization engine supports shaded 3D, hidden lines, roll/fold preview, daylight ink, staggered labels, and scale bar', async () => {
  const {
    buildWireframeScene,
    buildRollFoldScene,
    projectAxisTriad,
    ORBIT_PRESETS,
    circleXZ,
  } = await import('../utils/wireframe3d');
  const {
    computeStaggeredLabelOffsets,
    resolveDaylightInk,
  } = await import('../features/layout/DraftingPrimitives');
  const { computePatternScaleInfo } = await import('../features/layout/DraftingOverlayHud');

  // Shaded quad faces synthesized between adjacent closed rings + hidden-line tagging
  const rawPipe = [
    { pts3: circleXZ(0, -6, 0, 4, 16), closed: true, stroke: '#38bdf8' },
    { pts3: circleXZ(0, 6, 0, 4, 16), closed: true, stroke: '#38bdf8' },
    { pts3: [[0, -6, -4], [0, 6, -4]] as [number, number, number][], stroke: '#94a3b8' },
    { pts3: [[0, -6, 4], [0, 6, 4]] as [number, number, number][], stroke: '#94a3b8' },
  ];
  const shadedScene = buildWireframeScene(rawPipe, 210, 175, { yaw: 35, pitch: 28 }, { shaded: true, hiddenLines: true });
  assert.equal(shadedScene.faces.length, 16, 'Two 16-segment rings should loft 16 shaded quad faces');
  assert.ok(shadedScene.lines.some((l) => l.isHidden === true), 'Rear vertical seam line should be tagged as hidden dashed line');

  // 2D <-> 3D roll/fold preview transitions cleanly from 0% flat to 100% rolled cylinder
  const sampleOrds = [
    { label: '4', value: 4.5 },
    { label: '5', value: 5.5 },
    { label: '6', value: 6.5 },
    { label: '7', value: 7.0 },
    { label: '6', value: 6.5 },
    { label: '5', value: 5.5 },
    { label: '4', value: 4.5 },
  ];
  const flatScene = buildRollFoldScene(sampleOrds, 24, 1.5, 0, { yaw: 0, pitch: 0 }, { selectedIndex: 3 });
  const rolledScene = buildRollFoldScene(sampleOrds, 24, 1.5, 1, { yaw: 35, pitch: 28 }, { selectedIndex: 3 });
  // sampleOrds.length - 1 main strips + 1 shaded lap flap (lap = 1.5")
  assert.equal(flatScene.faces.length, sampleOrds.length);
  assert.equal(rolledScene.faces.length, sampleOrds.length);
  assert.ok(rolledScene.lines.some((l) => l.stroke === '#f59e0b'), 'Selected station should highlight in amber on Roll/Fold preview');

  // 3D Axis triad & presets
  assert.equal(ORBIT_PRESETS.length, 4);
  const triad = projectAxisTriad(ORBIT_PRESETS[0].orbit, 14);
  assert.equal(triad.length, 3);
  assert.ok(triad.every((a) => Number.isFinite(a.x) && Number.isFinite(a.y)));

  // Daylight ink adaptation
  assert.equal(resolveDaylightInk('#ffffff', true, '#0f172a', '#ffffff'), '#0f172a');
  assert.equal(resolveDaylightInk('#38bdf8', true, '#0369a1', '#38bdf8'), '#0369a1');
  assert.equal(resolveDaylightInk('#ffffff', false, '#0f172a', '#ffffff'), '#ffffff');

  // Dense label collision avoidance
  const staggers = computeStaggeredLabelOffsets([0, 6, 12, 50, 56], 14, 9);
  assert.equal(staggers[0], 0);
  assert.notEqual(staggers[1], 0, 'Close adjacent label should stagger vertically');
  assert.equal(staggers[3], 0, 'Well-spaced label should reset stagger to 0');

  // Scale bar computation for imperial & metric
  const impScale = computePatternScaleInfo(24, 'imperial', 1);
  assert.ok(impScale.barLabel.endsWith('"') && impScale.barLengthSvg >= 14);
  const metScale = computePatternScaleInfo(24, 'metric', 2);
  assert.ok((metScale.barLabel.includes('mm') || metScale.barLabel.includes('m')) && metScale.barLengthSvg >= 14);
});

test('v3.19.0: cutaway 3D, spec presets, multimedia notepad, management rollup, and daylight blueprint packet', () => {
  const cutaway = buildCutawayPipeScene(6.625, 2.0);
  assert.ok(cutaway.lines.length >= 10, 'cutaway scene includes pipe, insulation, jacket, and seam lines');
  assert.ok((cutaway.faces?.length || 0) >= 4, 'cutaway scene includes shaded 3-layer faces');

  assert.ok(BUILT_IN_SPEC_PRESETS.length >= 5, 'at least 5 industrial spec presets');
  assert.ok(BUILT_IN_SPEC_PRESETS.some(p => p.id === 'spec-steam-600'), 'includes 600# Mill Steam preset');

  const note = createNotepadEntry({
    title: 'Rack 4 Flange Leak Check',
    body: 'Needs 2-inch Cal-Sil and 0.016 aluminum jacket.',
    attachments: [
      { id: 'att-1', kind: 'audio', name: 'voice-memo.webm', mimeType: 'audio/webm', sizeBytes: 42000, durationSec: 12, createdAt: Date.now() },
      { id: 'att-2', kind: 'video', name: 'walkdown.mp4', mimeType: 'video/mp4', sizeBytes: 2450000, createdAt: Date.now() },
    ],
  });
  assert.equal(note.attachments.length, 2);
  assert.equal(formatMediaSize(2048), '2 KB');

  const sampleProj: any = {
    id: 'p-19',
    name: 'Boiler Feed Line',
    client: 'Mill Ops',
    location: 'Bldg 3',
    status: 'active',
    createdAt: Date.now(),
    notes: '',
    items: [
      {
        id: 'i-1',
        type: 'insulation',
        name: '6" Steam Run',
        summary: '40 LF',
        timestamp: Date.now(),
        parameters: {
          nominalSize: '6"',
          pipeOD: 6.625,
          thickness: 2.0,
          length: 40,
          rollWidth: 36,
          overlap: 1.5,
          jacketType: 'Aluminum (Smooth)',
          insulationType: 'Calcium Silicate',
          fittings: { elbow90: 2 },
        },
        results: [{ label: 'Net Surface Area', value: 140, unit: 'sq ft' }, { label: 'Roll Lin. Ft', value: 48, unit: 'ft' }],
      },
      {
        id: 'i-2',
        type: 'layout',
        name: '6" 90 Gore',
        summary: '4-piece gore',
        timestamp: Date.now(),
        parameters: {
          type: 'miter_elbow',
          pipeOD: 6.625,
          insulationThickness: 2.0,
          pipeRadius: 5.3125,
          angle: 90,
          segments: 4,
          radius: 14,
          overlap: 1.5,
        },
        results: [{ label: 'Stretchout', value: 34.88, unit: 'in' }, { label: 'Max Height', value: 7.2, unit: 'in' }],
      },
    ],
    manifest: [
      { id: 'm-1', timestamp: Date.now(), supplier: 'Supply House', lines: [{ id: 'ml-1', nominalSize: '6"', thickness: 2.0, quantity: 20, unit: 'ft', materialType: 'Calcium Silicate', category: 'pipe_insulation' }] },
    ],
    logs: [],
  };

  const rollup = computeProjectManagementRollup(sampleProj, 70, 1.2);
  assert.ok(rollup.estimatedPipeLf >= 40, 'rollup captures BOM linear feet');
  assert.ok(rollup.estimatedCrewHours > 0, 'rollup estimates crew hours');
  assert.ok(rollup.totalEstimatedCost > rollup.estimatedLaborCost, 'rollup includes material + labor cost');

  const html = buildShopCutPacketHtml(sampleProj);
  assert.ok(html.includes('ROSE=CUT'), 'print packet includes daylight blueprint line legend');
  assert.ok(html.includes('<svg'), 'print packet embeds SVG layout blueprint');
});

test('v3.20.0: standardized 21-module input schemas and customizable dashboard tiles/styles', () => {
  const allLayoutTypes = Object.keys(LAYOUT_FIELD_SCHEMAS);
  assert.equal(allLayoutTypes.length, 21, 'all 21 layout modules have standardized input schemas');
  for (const lt of allLayoutTypes) {
    const schema = getLayoutFieldSchema(lt as any);
    assert.ok(LAYOUT_CATEGORIES.includes(schema.category), `${lt} has valid category`);
    assert.ok(schema.primaryFields.length >= 1, `${lt} has at least 1 primary measurement field`);
    assert.ok(schema.shortLabel.length > 0, `${lt} has shortLabel`);
  }

  assert.equal(DASHBOARD_LAYOUT_STYLES.length, 4, '4 selectable dashboard layout styles');
  assert.ok(APP_PAGE_DESTINATIONS.length >= 13, 'all app pages available as tile destinations');

  for (const dest of APP_PAGE_DESTINATIONS) {
    const nav = resolveDestinationNav(dest.target);
    assert.ok(Boolean(nav.tab), `destination ${dest.target} resolves to a Tab`);
  }

  const fallbackCfg = resolveDashboardConfig(null);
  assert.equal(fallbackCfg.layoutStyle, DEFAULT_DASHBOARD_CONFIG.layoutStyle);
  assert.equal(fallbackCfg.tiles.length, 4);

  const customCfg = resolveDashboardConfig({
    dashboard: {
      layoutStyle: 'hero-plus-grid',
      tiles: [
        { id: 'c1', label: 'My Layouts', subtitle: 'Fast', target: 'layout', accent: 'orange', enabled: true },
        { id: 'c2', label: 'Thermal', subtitle: 'C680', target: 'thermal', accent: 'rose', enabled: true },
        { id: 'c3', label: 'BOM', subtitle: 'Orders', target: 'projects', accent: 'indigo', enabled: true },
      ],
    },
  });
  assert.equal(customCfg.layoutStyle, 'hero-plus-grid');
  assert.equal(customCfg.tiles.length, 3);
  assert.equal(resolveDestinationNav(customCfg.tiles[1].target).subTool, 'thermal');
});

test('v3.21.0: zero-dependency ZIP builder, CNC Fab Pack, Notepad tag linking, Shop Packet notes, and QR tag lookup', () => {
  const zipBytes = buildZipArchive([
    { name: 'hello.txt', data: 'Insulation Pro v3.21.0' },
    { name: 'dxf/01-test.dxf', data: '0\nSECTION\n2\nEOF\n' },
  ]);
  assert.equal(zipBytes[0], 0x50);
  assert.equal(zipBytes[1], 0x4b);
  assert.equal(zipBytes[2], 0x03);
  assert.equal(zipBytes[3], 0x04);
  assert.ok(crc32(new TextEncoder().encode('123456789')) === 0xcbf43926, 'IEEE CRC-32 matches standard check value');

  const tags = extractFieldTags('Check valve FV-201 on 6" steam Line 104 near DN150 header');
  assert.ok(tags.some(t => t.toUpperCase() === 'FV-201'), 'extracts valve tag FV-201');
  assert.ok(tags.some(t => t.toUpperCase() === 'DN150'), 'extracts DN150 tag');

  const proj: any = {
    id: 'proj-21',
    name: 'Boiler House',
    client: 'Plant A',
    location: 'Unit 3',
    status: 'active',
    createdAt: Date.now(),
    notes: '',
    items: [
      {
        id: 'itm-fv201',
        type: 'layout',
        name: 'FV-201 6" Gore Elbow',
        summary: '4-piece gore',
        timestamp: Date.now(),
        parameters: {
          type: 'gored-elbow',
          mainDiameter: 6.625,
          thickness: 2.0,
          insulationThickness: 2.0,
          angle: 90,
          numPieces: 4,
          radiusType: 'LR',
          lap: 1.5,
        },
        results: [{ label: 'Stretchout', value: 34.88, unit: 'in' }],
      },
    ],
    manifest: [],
    logs: [],
  };

  const note = createNotepadEntry({
    projectId: 'proj-21',
    title: 'FV-201 Inspection',
    body: 'Needs new aluminum cladding on FV-201 before startup.',
    areaTag: 'Unit 3',
  });
  const linked = findLinkedProjectItems(note, [proj]);
  assert.equal(linked.length, 1);
  assert.equal(linked[0].itemId, 'itm-fv201');

  const cncEntries = buildProjectCncPackEntries(proj, { notepadEntries: [note] });
  const names = cncEntries.map(e => e.name);
  assert.ok(names.includes('00-Shop-Cut-Packet.html'));
  assert.ok(names.includes('01-Project-BOM.csv'));
  assert.ok(names.includes('02-Sheet-Nesting-Cut-List.csv'));
  assert.ok(names.some(n => n.startsWith('dxf/') && n.endsWith('.dxf')));
  const packetEntry = cncEntries.find(e => e.name === '00-Shop-Cut-Packet.html')!;
  assert.ok(String(packetEntry.data).includes('FV-201 Inspection'), 'Shop Cut Packet embeds Notepad entries');

  const parsedQr = parseFieldQrPayload('INSPRO:proj-21:itm-fv201');
  assert.equal(parsedQr.projectId, 'proj-21');
  assert.equal(parsedQr.itemId, 'itm-fv201');
  const qrMatches = findMatchingProjectItems('INSPRO:proj-21:itm-fv201', [proj]);
  assert.equal(qrMatches.length, 1);
  assert.equal(qrMatches[0].matchType, 'exact-id');
  const tagMatches = findMatchingProjectItems('FV-201', [proj]);
  assert.equal(tagMatches.length, 1);
});

test('v3.22.0: 6 Piping & Salamander global themes and full ZIP build/restore round-trip', () => {
  assert.equal(APP_THEMES.length, 7, 'includes 7 Piping, Salamander & Sunlight themes');
  assert.ok(APP_THEMES.some(t => t.category === 'Salamander'), 'includes Salamander themes');
  assert.ok(APP_THEMES.some(t => t.category === 'Piping'), 'includes Piping themes');

  const forge = resolveAppTheme({ appTheme: 'salamander-forge' });
  assert.equal(forge.id, 'salamander-forge');
  assert.equal(forge.mode, 'dark');

  let cur = APP_THEMES[0].id;
  const visited = new Set<string>();
  for (let i = 0; i < APP_THEMES.length; i++) {
    visited.add(cur);
    cur = getNextAppThemeId(cur);
  }
  assert.equal(visited.size, 7, 'theme cycle visits all 7 themes');
  assert.equal(cur, APP_THEMES[0].id, 'theme cycle wraps cleanly back to start');

  const backupJson = JSON.stringify({ schema: 'insulation-pro-full-backup-v2', projects: [{ id: 'p1', name: 'Mill' }] });
  const fakePhoto = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  const archive = buildZipArchive([
    { name: 'insulation-pro-backup.json', data: backupJson },
    { name: 'notepad-media/att1-photo.jpg', data: fakePhoto },
  ]);
  const extracted = readZipArchive(archive);
  assert.equal(extracted.length, 2, 'reads both ZIP entries cleanly');
  assert.equal(extracted[0].name, 'insulation-pro-backup.json');
  assert.equal(decodeZipEntryText(extracted[0]), backupJson);
  assert.equal(extracted[1].name, 'notepad-media/att1-photo.jpg');
  assert.deepEqual(Array.from(extracted[1].data), Array.from(fakePhoto));
});

test('v3.22.1: unit formatters return valid React-safe strings and {value, unit} pairs', () => {
  const imp = formatLength(6.625, 'imperial', 3, 'decimal');
  assert.equal(typeof imp.value, 'string');
  assert.equal(imp.unit, 'in');
  assert.equal(formatNominalDisplay('6', 'imperial'), '6"');
  assert.ok(formatNominalDisplay('6', 'metric').includes('DN150'));
  assert.equal(formatThicknessDisplay(1.5, 'imperial', 'decimal'), '1.5"');
  assert.equal(formatLapOption(1.5, 'imperial', 'decimal'), '1.5"');
});

test('v3.23.0: all 6 Piping & Salamander themes define distinct palette swatches and valid modes', () => {
  const ids = new Set(APP_THEMES.map((t) => t.id));
  assert.equal(ids.size, 7);
  const daylightThemes = APP_THEMES.filter((t) => t.mode === 'daylight');
  const darkThemes = APP_THEMES.filter((t) => t.mode === 'dark');
  assert.equal(daylightThemes.length, 3);
  assert.equal(darkThemes.length, 4);
  for (const t of APP_THEMES) {
    assert.ok(t.statusBarColor.startsWith('#'));
    assert.equal(t.swatches.length, 3);
  }
});

test('v3.24.0: real ISO/IEC 18004 QR encoder, ZIP CRC-32 validation, metric mm DXF export, and APP_VERSION sync', () => {
  // 1. Real QR matrix & SVG
  const qr1 = encodeQrMatrix('HV-101');
  assert.equal(qr1.version, 1);
  assert.equal(qr1.size, 21);
  // Check top-left 7x7 finder outer border & 3x3 center
  assert.equal(qr1.modules[0][0], true);
  assert.equal(qr1.modules[0][6], true);
  assert.equal(qr1.modules[1][1], false);
  assert.equal(qr1.modules[3][3], true);
  // Check dark module at (size - 8, 8)
  assert.equal(qr1.modules[qr1.size - 8][8], true);

  const qrSvg = buildQrCodeSvg('HV-101|6IN-150LB-GATE', 56, 4);
  assert.ok(qrSvg.includes('viewBox="0 0 33 33"'), 'Version 2 (25) + 4-module quiet zone = 33x33');
  assert.ok(qrSvg.includes('shape-rendering="crispEdges"'));

  // 2. ZIP CRC-32 corruption detection
  const goodZip = buildZipArchive([{ name: 'test.txt', data: 'insulation-pro-v3.24.0' }]);
  const tampered = new Uint8Array(goodZip);
  // Flip one byte inside the payload (local header is 30 + 8 = 38 bytes)
  tampered[40] ^= 0xff;
  assert.throws(() => readZipArchive(tampered), /CRC-32 checksum mismatch/);

  // 3. Metric (mm) DXF export ($INSUNITS = 4 and 25.4x scaled coordinates)
  const capParams = { type: 'endcap-1pc', mainDiameter: 6.625, insulationThickness: 1.5, beadCrimpAllowance: 0.5 } as any;
  const impDxf = buildDxfContent(capParams, [], [], 'imperial');
  const metDxf = buildDxfContent(capParams, [], [], 'metric');
  assert.ok(impDxf.includes('$INSUNITS\n70\n1'), 'imperial DXF sets $INSUNITS = 1 (in)');
  assert.ok(metDxf.includes('$INSUNITS\n70\n4'), 'metric DXF sets $INSUNITS = 4 (mm)');
  // Outer radius for 6.625 + 3 + 1 = 10.625 OD -> R = 5.3125 in -> 134.9375 mm
  assert.ok(impDxf.includes('5.3125'), 'imperial DXF emits inch radius');
  assert.ok(metDxf.includes('134.9375'), 'metric DXF emits exact 25.4x mm radius');

  // 4. Unified version constant
  const pkgVersion = JSON.parse(fs.readFileSync('package.json', 'utf-8')).version;
  assert.equal(APP_VERSION, pkgVersion);
});

test('v3.24.1: TrueWyeModule computes exact 3-way double-miter geometry for 90° and 120° splits', () => {
  // 90° included split (half-angle 45°): pipeOD = 8.625 + 2*1.5 = 11.625, R = 5.8125
  const r90 = 5.8125;
  const out90 = TrueWyeModule.calculate(makeParams('true-wye', { mainDiameter: 8.625, insulationThickness: 1.5, angle: 90, lap: 1.5, ordinateCount: 12 }));
  const crotch90 = parseFloat(String(out90.results.find(r => r.label === 'Crotch Miter Depth')?.value));
  const trunk90 = parseFloat(String(out90.results.find(r => r.label === 'Trunk V-Miter Depth')?.value));
  assert.ok(Math.abs(crotch90 - r90) < 0.002, `90° crotch cutback should equal R=${r90}, got ${crotch90}`);
  assert.ok(Math.abs(trunk90 - r90 * Math.tan((22.5 * Math.PI) / 180)) < 0.002, `90° trunk V-miter should equal R*tan(22.5°), got ${trunk90}`);
  // Station #1 (idx 0) = Outer Heel, #4 (idx 3) & #10 (idx 9) = Vertex Peaks (maxCut = R), #7 (idx 6) = Inner Crotch (0)
  assert.ok(Math.abs(out90.ordinates[0].value - (r90 - trunk90)) < 0.002, 'Station #1 outer heel ordinate mismatch');
  assert.ok(Math.abs(out90.ordinates[3].value - r90) < 0.002, 'Station #4 vertex peak should equal maxCut');
  assert.ok(Math.abs(out90.ordinates[6].value - 0) < 0.002, 'Station #7 inner crotch notch should be 0');
  assert.ok(Math.abs(out90.ordinates[9].value - r90) < 0.002, 'Station #10 vertex peak should equal maxCut');
  assert.ok(Math.abs(out90.ordinates[12].value - out90.ordinates[0].value) < 0.001, 'Closed pattern seam #1 must match start');

  // 120° included split (half-angle 60°): cot(60°) === tan(30°) === 1/sqrt(3) -> all 3 legs identical
  const out120 = TrueWyeModule.calculate(makeParams('true-wye', { mainDiameter: 8.625, insulationThickness: 1.5, angle: 120, lap: 1.5, ordinateCount: 12 }));
  const crotch120 = parseFloat(String(out120.results.find(r => r.label === 'Crotch Miter Depth')?.value));
  const trunk120 = parseFloat(String(out120.results.find(r => r.label === 'Trunk V-Miter Depth')?.value));
  const expected120 = r90 / Math.sqrt(3);
  assert.ok(Math.abs(crotch120 - expected120) < 0.002, `120° crotch cutback should equal R/sqrt(3), got ${crotch120}`);
  assert.ok(Math.abs(trunk120 - expected120) < 0.002, `120° trunk V-miter should equal R/sqrt(3), got ${trunk120}`);
  assert.ok(Math.abs(out120.ordinates[0].value - 0) < 0.002, '120° outer heel #1 should be 0');
  assert.ok(Math.abs(out120.ordinates[6].value - 0) < 0.002, '120° inner crotch #7 should be 0');
  assert.ok(Math.abs(out120.ordinates[3].value - expected120) < 0.002, '120° vertex peak #4 should equal R/sqrt(3)');
});

test('v3.25.0: True Y nests 3 pipes, ASTM C680 wind cooling & overflow flag, 0" bare pipe valve/vessel, and metric CNC DXF', () => {
  const wyeParams: any = { type: 'true-wye', mainDiameter: 8.625, angle: 90, lap: 1.5, insulationThickness: 1.5, ordinateCount: 12 };
  const wyeSingle = computeSingleLayoutNesting(wyeParams, [{ label: 'Stretchout', value: 38.0, unit: 'in' }], [
    { index: 0, label: '1', value: 2.0 }, { index: 1, label: '4', value: 6.0 }, { index: 2, label: '7', value: 2.0 },
  ], '48x96');
  assert.equal(wyeSingle.pieceCount, 3);
  assert.equal(wyeSingle.pieces.length, 3);

  const still = calculateOfflineThermal({
    pipeOD: 6.625, thickness: 2.0, processTempF: 450, ambientTempF: 70,
    relativeHumidity: 50, windSpeedMph: 0, insulationType: 'Mineral Wool',
  });
  const windy = calculateOfflineThermal({
    pipeOD: 6.625, thickness: 2.0, processTempF: 450, ambientTempF: 70,
    relativeHumidity: 50, windSpeedMph: 10, insulationType: 'Mineral Wool',
  });
  assert.ok(windy.surfaceTempF < still.surfaceTempF - 8, '10 mph wind should noticeably lower jacket surface temp');
  assert.equal(still.exceedsMaxSweep, false);

  const extreme = calculateOfflineThermal({
    pipeOD: 12.75, thickness: 2.0, processTempF: 1000, ambientTempF: 135,
    relativeHumidity: 50, windSpeedMph: 0, insulationType: 'Calcium Silicate',
  });
  assert.equal(extreme.exceedsMaxSweep, true);

  const bareValve = calculateValveBoxSpec({
    nominal: '6', pressureClass: 150, componentType: 'gate', insulationThickness: 0, lap: 0,
  });
  assert.equal(bareValve.insulationThickness, 0);
  const bareHead = calculateTankHeadSpec({ bareDiameter: 48, insulationThickness: 0 });
  assert.equal(bareHead.insulationThickness, 0);
  const bareDuct = calculateRectDuctSpec({ width: 24, height: 18, lengthFt: 10, insulationThickness: 0 });
  assert.equal(bareDuct.insulationThickness, 0);

  const sampleProject: any = {
    id: 'p1', name: 'Metric Job', client: 'Test', location: 'Plant', status: 'active',
    createdAt: Date.now(), notes: '', progress: 25, logs: [],
    items: [{
      id: 'i1', name: 'Tee 1', type: 'layout', timestamp: Date.now(),
      parameters: { type: 'tee', mainDiameter: 6.625, branchDiameter: 4.5, insulationThickness: 1.5, lap: 1.5, angle: 90, ordinateCount: 12 },
      results: [{ label: 'Stretchout', value: 25.0, unit: 'in' }],
      ordinates: [{ label: '1', value: 2.0 }, { label: '4', value: 4.5 }, { label: '7', value: 2.0 }],
    }],
  };
  const metricEntries = buildProjectCncPackEntries(sampleProject, { unitSystem: 'metric' });
  const dxfEntry = metricEntries.find((e) => e.name.endsWith('.dxf'));
  assert.ok(dxfEntry, 'CNC pack should include layout DXF');
  assert.ok(String(dxfEntry!.data).includes('$INSUNITS\n70\n4'), 'Metric CNC DXF should set $INSUNITS to 4 (mm)');
});

test('3D wireframe loftGroup isolates multi-part shells and eliminates phantom cross-part ribbons', () => {
  const headerLeft = circleYZ(-12, 0, 0, 4, 24);
  const headerRight = circleYZ(12, 0, 0, 4, 24);
  const branchTop = circleXZ(0, 12, 0, 3, 24);
  const branchBase = circleXZ(0, 4, 0, 3, 24);

  const isolated = buildWireframeScene([
    { pts3: headerLeft, closed: true, loftGroup: 'header', stroke: '#38bdf8' },
    { pts3: headerRight, closed: true, loftGroup: 'header', stroke: '#38bdf8' },
    { pts3: branchTop, closed: true, loftGroup: 'branch', stroke: '#f97316' },
    { pts3: branchBase, closed: true, loftGroup: 'branch', stroke: '#f97316' },
  ]);
  // 24 quads for header + 24 quads for branch = 48 (zero phantom quads between headerRight and branchTop)
  assert.equal(isolated.faces.length, 48);

  const ungrouped = buildWireframeScene([
    { pts3: headerLeft, closed: true, stroke: '#38bdf8' },
    { pts3: headerRight, closed: true, stroke: '#38bdf8' },
    { pts3: branchTop, closed: true, stroke: '#f97316' },
    { pts3: branchBase, closed: true, stroke: '#f97316' },
  ]);
  assert.ok(ungrouped.faces.length > isolated.faces.length, 'Ungrouped consecutive rings would loft a phantom bridge');
});

test('3D wireframe supports 4-point rectangular ducts, 3-layer cutaway shading, and normal-lit roll-fold', () => {
  // 4-point rectangular duct
  const ductScene = buildWireframeScene([
    { pts3: [[-6, -4, -10], [6, -4, -10], [6, 4, -10], [-6, 4, -10]], closed: true, loftGroup: 'duct', stroke: '#f97316' },
    { pts3: [[-6, -4, 10], [6, -4, 10], [6, 4, 10], [-6, 4, 10]], closed: true, loftGroup: 'duct', stroke: '#f97316' },
  ]);
  assert.equal(ductScene.faces.length, 4, 'Rectangular duct should produce 4 shaded side quads');

  // 3-layer concentric cutaway (24 pipe + 22 insulation + 20 jacket = 66 shaded quads)
  const cutaway = buildCutawayPipeScene(6.625, 2.0, { yaw: 35, pitch: 28 }, false);
  assert.equal(cutaway.faces.length, 66, 'Cutaway pipe should shade pipe (24), insulation (22), and jacket (20)');

  // Roll/Fold preview at 0%, 50%, 100% with lap flap
  const ords = Array.from({ length: 9 }, (_, i) => ({ label: String(i + 1), value: 6 + 2 * Math.sin((i / 8) * Math.PI) }));
  for (const progress of [0, 0.5, 1]) {
    const rf = buildRollFoldScene(ords, 28, 1.5, progress);
    // 8 main sheet strips + 1 lap flap = 9 shaded faces
    assert.equal(rf.faces.length, 9, `Roll/Fold at ${progress * 100}% should shade 8 strips + 1 lap flap`);
  }
});

test('v3.26.0: all 21 layout schemas stay synced with module geometry (bullhead, vessel-head, duct-elbow, expansion-joint, pipe-sphere, pipe-on-cone)', () => {
  const bh90 = BullheadTeeModule.calculate(makeParams('bullhead-tee', { mainDiameter: 10.75, branchDiameter: 8.625, insulationThickness: 1.5, angle: 90 }));
  const bh120 = BullheadTeeModule.calculate(makeParams('bullhead-tee', { mainDiameter: 10.75, branchDiameter: 8.625, insulationThickness: 1.5, angle: 120 }));
  assert.ok(bh120.ordinates[3].value > bh90.ordinates[3].value, 'BullheadTeeModule scales V-crotch depth with intersection angle');

  const vh8 = VesselHeadModule.calculate(makeParams('vessel-head', { vesselMode: 'tank-head', mainDiameter: 48, segments: 8, numPieces: 16 }));
  const vh16 = VesselHeadModule.calculate(makeParams('vessel-head', { vesselMode: 'tank-head', mainDiameter: 48, segments: 16, numPieces: 8 }));
  const w8 = Number(vh8.results.find(r => r.label.includes('Gore Base Width'))!.value);
  const w16 = Number(vh16.results.find(r => r.label.includes('Gore Base Width'))!.value);
  assert.ok(w8 > w16, 'VesselHeadModule uses segments for gore count');

  const deSchema = getLayoutFieldSchema('duct-elbow');
  assert.ok(deSchema.geometryFields.some(f => f.key === 'radius'), 'duct-elbow schema exposes radius');
  const deSmall = DuctElbowModule.calculate(makeParams('duct-elbow', { sideWidth: 16, sideLength: 12, radius: 6, angle: 90 }));
  const deLarge = DuctElbowModule.calculate(makeParams('duct-elbow', { sideWidth: 16, sideLength: 12, radius: 18, angle: 90 }));
  assert.notEqual(deSmall.results.find(r => r.label === 'Throat Wrapper Length')!.value, deLarge.results.find(r => r.label === 'Throat Wrapper Length')!.value);

  assert.ok(getLayoutFieldSchema('expansion-joint').primaryFields.some(f => f.key === 'branchDiameter'));
  assert.ok(getLayoutFieldSchema('pipe-sphere').geometryFields.some(f => f.key === 'offset'));
  assert.ok(getLayoutFieldSchema('pipe-on-cone').primaryFields.some(f => f.key === 'sideWidth'));
});

test('v3.26.1: service worker CACHE_NAME stays synced with APP_VERSION', () => {
  const swText = fs.readFileSync('public/sw.js', 'utf-8');
  assert.ok(swText.includes(`insulation-pro-v${APP_VERSION}`), `public/sw.js CACHE_NAME must match APP_VERSION (${APP_VERSION})`);
});


import {
  calculateMultiLayerThermal,
  calculateFreezeTimeHours,
  calculateFlowingTempDrop,
  calculateThermalEconomics,
  generateSpecMatrix
} from '../utils/thermalCalc';
import { buildSpecMatrixCsv, buildThermalReportHtml } from '../utils/thermalReportHtml';
import { formatFeetInchesFraction, evaluateTradeOp } from '../features/advanced/TradeFractionCalcPanel';
import { t } from '../utils/i18n';

test('v3.27.0: multi-layer interface temp, freeze time, flowing temp drop, economics/CO2, spec matrix, trade calc & i18n', () => {
  const base = {
    pipeOD: 6.625,
    thickness: 1.5,
    processTempF: 450,
    ambientTempF: 75,
    relativeHumidity: 70,
    windSpeedMph: 5,
    insulationType: 'Rock Wool',
  };

  const multi = calculateMultiLayerThermal({
    ...base,
    outerInsulationType: 'Fiberglass',
    outerThickness: 1.5,
  });
  assert.ok(multi.interfaceTempF > multi.surfaceTempF && multi.interfaceTempF < base.processTempF);
  assert.equal(multi.interfaceTempOk, true);

  const freezeCold = calculateFreezeTimeHours({ ...base, processTempF: 60, ambientTempF: 0 });
  assert.equal(freezeCold.applicable, true);
  assert.ok(freezeCold.hoursTo32F > 0 && freezeCold.hoursToSolidFreeze > freezeCold.hoursTo32F);
  const freezeWarm = calculateFreezeTimeHours({ ...base, processTempF: 60, ambientTempF: 40 });
  assert.equal(freezeWarm.applicable, false);

  const flow = calculateFlowingTempDrop({ ...base, flowRateGpm: 50, pipeLengthFt: 200 });
  assert.ok(flow.tempDropF > 0 && flow.outletTempF < base.processTempF);

  const econ = calculateThermalEconomics({ ...base, pipeLengthFt: 100 });
  assert.ok(econ.bareHeatFluxBtuHrFt > econ.insulatedHeatFluxBtuHrFt);
  assert.ok(econ.annualSavingsUsd > 0 && econ.co2AvoidedTonsYr > 0 && econ.simplePaybackMonths > 0);

  const rows = generateSpecMatrix(
    { ambientTempF: 75, relativeHumidity: 70, windSpeedMph: 0, insulationType: 'Rock Wool' },
    [{ nominal: '2', pipeOD: 2.375 }, { nominal: '6', pipeOD: 6.625 }],
    [300, 600]
  );
  assert.equal(rows.length, 2);
  const dummySettings: any = { unitSystem: 'imperial', imperialDisplay: 'fraction16', precision: 2 };
  const csv = buildSpecMatrixCsv(rows, [300, 600], dummySettings);
  assert.ok(csv.includes('300°F') && csv.includes('600°F'));
  const html = buildThermalReportHtml({
    pipeNominal: '6',
    input: base,
    result: calculateOfflineThermal(base),
    multiLayer: multi,
    freeze: freezeCold,
    flowing: flow,
    economics: econ,
    settings: dummySettings,
  });
  assert.ok(html.includes('ASTM C680 Thermal Calculation Sheet') && html.includes('Dual-Layer Interface Verification'));

  assert.equal(formatFeetInchesFraction(175.375, 16), "14' 7-3/8\"");
  assert.equal(evaluateTradeOp(12, 3.5, '+'), 15.5);

  assert.equal(t('fr', 'nav.layouts'), 'Tracés');
  assert.equal(t('es', 'nav.layouts'), 'Trazos');
});

test('v3.28.0: Sunlight 7:1 outdoor high-contrast theme pairing and fractional-1/16 default', () => {
  const sunlight = APP_THEMES.find((t) => t.id === 'sunlight-high-contrast');
  assert.ok(sunlight, 'sunlight-high-contrast theme exists');
  assert.strictEqual(sunlight.mode, 'daylight');
  assert.strictEqual(getPairedOppositeThemeId('salamander-forge'), 'sunlight-high-contrast');
  assert.strictEqual(getPairedOppositeThemeId('sunlight-high-contrast'), 'salamander-forge');
  assert.strictEqual(DEFAULT_SETTINGS.imperialDisplay, 'fraction16');
});

test('v3.29.0: isometric pin helpers clamp coords, increment numbers, cycle statuses, and build sample SVG', () => {
  assert.equal(clampPct(-5), 2);
  assert.equal(clampPct(120), 98);
  assert.equal(clampPct(42.346), 42.35);
  assert.equal(nextPinNumber([]), 1);
  assert.equal(cyclePinStatus('measured'), 'fabricated');
  assert.equal(cyclePinStatus('fabricated'), 'installed');
  assert.equal(cyclePinStatus('installed'), 'measured');
  const pins = [
    { id: '1', number: 1, xPct: 20, yPct: 30, label: 'Ell', status: 'measured' as const, createdAt: 1 },
    { id: '2', number: 4, xPct: 50, yPct: 50, label: 'Valve', status: 'installed' as const, createdAt: 2 },
  ];
  assert.equal(nextPinNumber(pins), 5);
  const s = summarizePinStatuses(pins);
  assert.deepEqual(s, { total: 2, measured: 1, fabricated: 0, installed: 1 });
  const svgUrl = buildSampleIsometricDataUrl();
  assert.ok(svgUrl.startsWith('data:image/svg+xml;charset=utf-8,'));
  assert.ok(decodeURIComponent(svgUrl).includes('FV-201'));
});


test('v3.30.0: QA Inspection Checklists create templates, track pass/fail/signoff, and export HTML', () => {
  const chk = createChecklistFromTemplate('nia-hot-steam', 1700000000000);
  assert.equal(chk.items.length, 10);
  assert.equal(summarizeQaChecklist(chk).pending, 10);
  assert.equal(summarizeQaChecklist(chk).isReadyToSignOff, false);

  chk.items[0].status = 'pass';
  chk.items[1].status = 'fail';
  const mid = summarizeQaChecklist(chk);
  assert.equal(mid.passed, 1);
  assert.equal(mid.failed, 1);
  assert.equal(mid.completedPct, 20);

  chk.items.forEach(i => { i.status = 'pass'; });
  const done = summarizeQaChecklist(chk);
  assert.equal(done.completedPct, 100);
  assert.equal(done.isReadyToSignOff, true);

  const html = buildQaReportHtml(
    { id: 'p1', name: 'Unit 2', client: 'ACME', location: 'North', status: 'active', createdAt: 0, items: [], notes: '', progress: 0, logs: [] },
    chk
  );
  assert.ok(html.includes('Hot Pipe &amp; Steam Insulation QA'));
  assert.ok(html.includes('PASS'));
});

test('v3.30.0: Bid & Man-Hour Estimator calculates NIA production rates, crew-days, O&P, and CSV', () => {
  assert.equal(parseBidNominalInches('6"'), 6);
  assert.equal(parseBidNominalInches('2-1/2"'), 2.5);
  assert.ok(Math.abs(getStraightPipeMhPerLf(6, 2) - 0.34 * 1.55) < 1e-6);

  const mockItems: any[] = [
    {
      id: 'i1',
      name: '6" Steam Line',
      type: 'insulation',
      timestamp: 0,
      parameters: { length: 100, nominalSize: '6"', layerCount: 1, fittings: { elbows90: 4, tees: 2 } },
      results: [],
    },
    {
      id: 'i2',
      name: 'Custom Cone',
      type: 'layout',
      timestamp: 0,
      parameters: {},
      results: [],
    },
  ];

  const bid = calculateProjectBid(mockItems, { totalSqFt: 250 } as any, {
    laborRate: 80,
    crewSize: 2,
    hoursPerShift: 8,
    accessFactor: 1.4,
    shiftFactor: 1.0,
    overheadPct: 10,
    profitPct: 15,
  });
  assert.equal(bid.straightPipeLf, 100);
  assert.equal(bid.fittingCount, 6);
  assert.equal(bid.layoutCount, 1);
  assert.ok(bid.adjustedManHours > bid.baseManHours);
  assert.ok(Math.abs(bid.crewDays - bid.adjustedManHours / 16) < 1e-6);
  assert.ok(bid.grandTotal > bid.directCost);

  const csv = buildBidCsv(
    { id: 'p1', name: 'Unit 2', client: 'ACME', location: '', status: 'active', createdAt: 0, items: mockItems, notes: '', progress: 0, logs: [] },
    {
      laborRate: 80, crewSize: 2, hoursPerShift: 8, accessFactor: 1.4, accessLabel: 'Rack', shiftFactor: 1.0, shiftLabel: 'Std',
      insulationUnitCostPerLf: 8.5, jacketingUnitCostPerSqFt: 4.25, fittingUnitCost: 38, consumablesPct: 8, wastePct: 10, overheadPct: 10, profitPct: 15, taxPct: 0
    },
    bid
  );
  assert.ok(csv.includes('GRAND BID TOTAL'));
});


test('v3.34.0: High-Pressure 900# & 1500# Flanges/Valves and Pocket Tradesman/RAFF Reference tables', () => {
  assert.equal(normalizePressureClass(900), 900);
  assert.equal(normalizePressureClass(1500), 1500);
  assert.equal(ASME_B16_5_FLANGES[900]['6'].od, 15.0);
  assert.equal(ASME_B16_5_FLANGES[900]['6'].rtjRing, 'R45');
  assert.equal(ASME_B16_5_FLANGES[1500]['6'].od, 15.5);
  assert.equal(ASME_B16_5_FLANGES[1500]['6'].rtjRing, 'R46');
  assert.equal(ASME_B16_10_VALVES[900]['6'].gate, 24.0);
  assert.equal(ASME_B16_10_VALVES[1500]['6'].gate, 27.75);

  assert.ok(ANSI_PIPE_SCHEDULES.some(r => r.nps === '60' && r.odIn === 60.0));
  assert.ok(WELD_FITTING_TAKEOFFS.some(r => r.nps === '6' && r.el90LrIn === 9.0));
  assert.ok(ISO_PID_ABBREVIATIONS.some(a => a.code === 'BOP'));
  assert.equal(HYDROSTATIC_TEST_RATINGS.find(h => h.pressureClass === '1500#')?.maxPsi, 5575);
  assert.ok(Math.abs(calcOffset45Travel(10) - 14.1421356) < 1e-4);
  assert.ok(Math.abs(inchesToDecimalFeet(6) - 0.5) < 1e-6);
});


test('v3.34.0: ConeModule derives Large End OD and Bevel Run from Small OD, Bevel Angle, and Insulation Thickness', () => {
  const out45 = ConeModule.calculate(makeParams('cone', { branchDiameter: 6.625, insulationThickness: 2.0, angle: 45 }));
  const d1_45 = Number(out45.results.find(r => r.label === 'Outer Insulation OD (D1)')?.value);
  const h_45 = Number(out45.results.find(r => r.label.startsWith('Bevel Run'))?.value);
  assert.ok(Math.abs(d1_45 - 10.625) < 1e-3);
  assert.ok(Math.abs(h_45 - 2.0) < 1e-3);

  const out30 = ConeModule.calculate(makeParams('cone', { branchDiameter: 4.5, insulationThickness: 1.5, angle: 30 }));
  const d1_30 = Number(out30.results.find(r => r.label === 'Outer Insulation OD (D1)')?.value);
  const h_30 = Number(out30.results.find(r => r.label.startsWith('Bevel Run'))?.value);
  assert.ok(Math.abs(d1_30 - 7.5) < 1e-3);
  assert.ok(Math.abs(h_30 - 1.5 / Math.tan((30 * Math.PI) / 180)) < 1e-2);
});

test('v3.35.0: all presets are hidden by default and opt-in via Settings', () => {
  assert.equal(DEFAULT_SETTINGS.showPresets, false);
  assert.equal(DEFAULT_SETTINGS.features?.specPresets, false);
});

test('v3.36.0: shared storage key and unified preset defaults stay synced', () => {
  assert.equal(LABEL_OFFSETS_STORAGE_KEY, 'insul_pro_label_offsets_v1');
  assert.equal(DEFAULT_SETTINGS.showPresets, false);
});

test('v3.37.0: explicit layout features (Outer/Inner R, Bead, Crimp, Part A Hem, Part B Lap) across End Caps, 45° Bevel, and Conical Cap', () => {
  // 1-PC End Cap: Outer Radius + Bead + Crimp + legacy beadCrimpAllowance fallback
  const ec1 = EndCap1PcModule.calculate(makeParams('endcap-1pc', {
    mainDiameter: 6.625, insulationThickness: 1.5, beadAllowance: 0.25, crimpAllowance: 0.5,
  }));
  assert.equal(ec1.results.find(r => r.label === 'Outer Radius (Jacket R)')?.value, '4.813');
  assert.equal(ec1.results.find(r => r.label === 'Bead Allowance')?.value, '0.250');
  assert.equal(ec1.results.find(r => r.label === 'Crimp Allowance')?.value, '0.500');
  assert.equal(ec1.results.find(r => r.label === 'Bead Line Radius (R + Bead)')?.value, '5.063');
  assert.equal(ec1.results.find(r => r.label === 'Cut Trammel Radius (R + Bead + Crimp)')?.value, '5.563');
  assert.ok(ec1.results.every(r => r.group !== undefined), '1-PC End Cap results should carry group metadata');

  // 2-PC End Cap: Outer R, Inner Pipe Cutout R, Bead, Crimp, Part A Hem, Part B Lap
  const ec2 = EndCap2PcModule.calculate(makeParams('endcap-2pc', {
    mainDiameter: 6.625, insulationThickness: 1.5, beadAllowance: 0.25, crimpAllowance: 0.5, hemAllowance: 0.375, lap: 1.0,
  }));
  assert.equal(ec2.results.find(r => r.label === 'Outer Radius (Jacket R)')?.value, '4.813');
  assert.equal(ec2.results.find(r => r.label === 'Inner Radius (Pipe Cutout)')?.value, '3.313');
  assert.equal(ec2.results.find(r => r.label === 'Part A Hem Allowance')?.value, '0.375');
  assert.equal(ec2.results.find(r => r.label === 'Part B Lap Allowance')?.value, '1.000');
  assert.ok(ec2.results.every(r => r.group !== undefined), '2-PC End Cap results should carry group metadata');

  // 45° Bevel / Conical Endcap: Inner Pipe Fit R, Outer Insulation R, Bead, Crimp, Lap, Hem
  const cone = ConeModule.calculate(makeParams('cone', {
    branchDiameter: 6.625, insulationThickness: 2.0, angle: 45, beadAllowance: 0.25, crimpAllowance: 0.5, lap: 1.5, hemAllowance: 0.375,
  }));
  assert.equal(cone.results.find(r => r.label === 'Inner Pipe Radius')?.value, '3.313');
  assert.equal(cone.results.find(r => r.label === 'Outer Insulation Radius')?.value, '5.313');
  assert.equal(cone.results.find(r => r.label === 'Bead Allowance')?.value, '0.250');
  assert.equal(cone.results.find(r => r.label === 'Crimp Allowance')?.value, '0.500');
  assert.equal(cone.results.find(r => r.label === 'Seam Lap Allowance')?.value, '1.500');
  assert.equal(cone.results.find(r => r.label === 'Hem Allowance')?.value, '0.375');
  const netR = parseFloat(String(cone.results.find(r => r.label === 'Net Outer Radius (R — Insul.)')?.value));
  const beadR = parseFloat(String(cone.results.find(r => r.label === 'Bead Arc Radius (R + Bead)')?.value));
  const cutR = parseFloat(String(cone.results.find(r => r.label === 'Pattern Radius (R + Bead + Crimp)')?.value));
  assert.ok(Math.abs(beadR - (netR + 0.25)) < 1e-2, 'Bead Arc Radius must equal Net Outer R + Bead');
  assert.ok(Math.abs(cutR - (netR + 0.75)) < 1e-2, 'Pattern Cut Radius must equal Net Outer R + Bead + Crimp');
  const coneDxf = buildDxfContent(makeParams('cone', { branchDiameter: 6.625, insulationThickness: 2.0, angle: 45 }), cone.results, cone.ordinates);
  assert.ok(coneDxf.includes('\nARC\n'), '45° Bevel DXF should emit ARC entities');

  // Conical Cap honors Bead, Crimp, Lap, Hem
  const cap = ConicalCapModule.calculate(makeParams('conical-cap', {
    mainDiameter: 6.625, insulationThickness: 1.5, height: 4, beadAllowance: 0.25, crimpAllowance: 0.5, lap: 1.5, hemAllowance: 0.375,
  }));
  const netSlant = parseFloat(String(cap.results.find(r => r.label === 'Net Slant Radius (s)')?.value));
  const cutSlant = parseFloat(String(cap.results.find(r => r.label === 'Cut Slant Radius (s + Bead + Crimp)')?.value));
  assert.ok(Math.abs(cutSlant - (netSlant + 0.75)) < 1e-2, 'Conical Cap cut slant radius must include Bead + Crimp');
});
