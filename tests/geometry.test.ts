import test from 'node:test';
import assert from 'node:assert/strict';
import { formatInchesFraction, formatLength } from '../utils/units';
import { buildDxfContent } from '../utils/patternExport';
import { ElbowModule } from '../features/layout/modules/elbowModule';
import { ConeModule } from '../features/layout/modules/coneModule';
import { OffsetModule } from '../features/layout/modules/offsetModule';
import { SquareToRoundModule } from '../features/layout/modules/squareToRoundModule';
import { ReducerModule } from '../features/layout/modules/reducerModule';
import { BullheadTeeModule } from '../features/layout/modules/bullheadTeeModule';
import { UnifiedTeeModule } from '../features/layout/modules/unifiedTeeModule';
import { LayoutParams, LayoutType } from '../types';

const makeParams = (type: LayoutType): LayoutParams => ({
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
});

test('formatInchesFraction formats 1/16 and 1/32 tape-measure values cleanly', () => {
  assert.equal(formatInchesFraction(4.5, 16), '4-1/2');
  assert.equal(formatInchesFraction(4.0625, 16), '4-1/16');
  assert.equal(formatInchesFraction(0.03125, 32), '1/32');
  assert.equal(formatInchesFraction(3.0, 16), '3');
  assert.deepEqual(formatLength(4.5, 'imperial', 2, 'fraction16'), { value: '4-1/2', unit: 'in' });
  assert.deepEqual(formatLength(4.5, 'metric', 1, 'fraction16'), { value: '114.3', unit: 'mm' });
});

test('all 7 layout modules calculate valid finite results and ordinates', () => {
  const modules = [
    ElbowModule,
    ConeModule,
    OffsetModule,
    SquareToRoundModule,
    ReducerModule,
    BullheadTeeModule,
    UnifiedTeeModule,
  ];

  for (const mod of modules) {
    const out = mod.calculate(makeParams(mod.type as LayoutType));
    assert.ok(out.results.length > 0, `${mod.type} should return results`);
    assert.ok(Array.isArray(out.ordinates), `${mod.type} should return ordinates array`);
    assert.equal(typeof out.validation.isFeasible, 'boolean', `${mod.type} validation.isFeasible should be boolean`);
    for (const ord of out.ordinates) {
      assert.ok(Number.isFinite(ord.value), `${mod.type} ordinate ${ord.label} must be finite`);
    }
    if (out.chords) {
      for (const ch of out.chords) {
        if (typeof ch.value === 'number') {
          assert.ok(Number.isFinite(ch.value), `${mod.type} chord ${ch.label} must be finite`);
        }
      }
    }
  }
});

test('buildDxfContent emits valid AutoCAD R12 DXF header, entities, and EOF', () => {
  const params = makeParams('tee');
  const out = UnifiedTeeModule.calculate(params);
  const dxf = buildDxfContent(params, out.results, out.ordinates);
  assert.ok(dxf.includes('SECTION'));
  assert.ok(dxf.includes('ENTITIES'));
  assert.ok(dxf.includes('LINE'));
  assert.ok(dxf.trim().endsWith('EOF'));
});
