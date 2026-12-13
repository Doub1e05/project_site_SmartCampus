import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attributionWindow as d, experimentEvent, experimentId, routeVariant, summarizeRouteExperiment } from '../server/route-experiment.js';

test('Route assignment is stable and distributes many subjects across both arms', () => {
  const actors = Array.from({ length: 200 }, (_, index) => 'actor-' + index);
  const variants = actors.map(routeVariant);
  assert.deepEqual(actors.map(routeVariant), variants);
  const a = variants.filter(value => value === 'A').length;
  assert.ok(a > 70 && a < 130);
});

test('A/B measures first exposure, ignores late, duplicate and foreign-arm conversions', () => {
  const now = 40 * d;
  const event = (actor, name, variant, at) => ({ actor, name, at, details: { experiment: experimentId, variant } });
  const result = summarizeRouteExperiment([
    event('1', experimentEvent.exposed, 'A', now - 2 * d),
    event('1', experimentEvent.converted, 'A', now - 2 * d + 2),
    event('1', experimentEvent.converted, 'A', now - 2 * d + 3),
    event('2', experimentEvent.exposed, 'A', now - 2 * d),
    event('2', experimentEvent.converted, 'B', now - 2 * d + 10),
    event('3', experimentEvent.exposed, 'B', now - 2 * d),
    event('3', experimentEvent.converted, 'B', now - 2 * d + d + 100),
    event('3', experimentEvent.wrongBuilding, 'B', now - 2 * d + 10),
    event('4', experimentEvent.exposed, 'B', now - 100),
    event('4', experimentEvent.converted, 'B', now - 50),
  ], now);
  assert.deepEqual(result.groups, [
    { variant: 'A', exposed: 2, eligible: 2, converted: 1, rate: 0.5, wrongBuilding: 0 },
    { variant: 'B', exposed: 2, eligible: 1, converted: 0, rate: 0, wrongBuilding: 1 },
  ]);
});
