import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAnalytics, measureAnalytics, orderedFunnel } from '../server/analytics.js';
import { openStore } from '../server/store.js';

const day = 86400000;
const current = Date.parse('2026-12-13T12:00:00Z');
const midnight = Math.floor(current / day) * day;
const row = (actor, name, at, details = {}) => ({ actor, name, at, details });

test('Analytics counts users, completed cohorts, confirmed revenue and survey scores', () => {
  const events = [
    row('a', 'session_started', midnight - 8 * day), row('a', 'home_viewed', midnight - 7 * day),
    row('a', 'home_viewed', midnight - day), row('a', 'home_viewed', midnight),
    row('a', 'payment_approved', midnight + 100, { amount: 320 }),
    row('b', 'session_started', midnight - 3 * day), row('b', 'schedule_viewed', midnight - 100),
    row('c', 'session_started', midnight - 36 * day),
    row('c', 'payment_approved', midnight - 32 * day, { amount: 140 }),
    row('a', 'survey_response', midnight + 1000, { nps: 9, csat: 5, ces: 6 }),
    row('b', 'survey_response', midnight + 2000, { nps: 6, csat: 3, ces: 4 }),
  ];
  const data = measureAnalytics(events, current, 500);
  assert.deepEqual([data.engagement.dau, data.engagement.wau, data.engagement.mau], [1, 2, 2]);
  assert.deepEqual(data.engagement.d1, { rate: 0.5, returned: 1, eligible: 2 });
  assert.equal(data.engagement.d7.rate, 1);
  assert.deepEqual([data.business.arpu, data.business.arppu, data.business.ltv30, data.business.cac], [160, 320, 140, 250]);
  assert.deepEqual(data.quality, { responses: 2, nps: 0, csat: 0.5, ces: 5 });
});

test('Funnels count each participant at the last ordered step within the window', () => {
  const rows = [
    row('a', 'view', 0), row('a', 'open', 1), row('a', 'convert', 2),
    row('a', 'convert', 3), row('b', 'convert', 0), row('b', 'view', 3),
    row('b', 'open', 4), row('b', 'convert', 50), row('c', 'open', 1),
  ];
  assert.deepEqual(orderedFunnel(rows, ['view', 'open', 'convert'], 20), [2, 2, 1]);
});

test('Analytics uses pseudonyms, deduplicates unique operations and isolates demo data', t => {
  const store = openStore(':memory:');
  t.after(() => store.close());
  const analytics = createAnalytics(store, { now: () => current, enabled: true });
  const actor = { id: 'anna', role: 'student' };
  const rolesIgnored = { id: 'admin', role: 'admin' };
  assert.equal(analytics.record(rolesIgnored, 'home_viewed'), false);
  assert.equal(analytics.record(actor, 'payment_approved', { amount: 80 }, 'idempotency-key'), true);
  assert.equal(analytics.record(actor, 'payment_approved', { amount: 80 }, 'idempotency-key'), false);
  assert.equal(analytics.feedback(actor, { nps: 10, csat: 5, ces: 7 }), true);
  assert.equal(analytics.feedback(actor, { nps: 8, csat: 4, ces: 6 }), false);
  assert.equal(analytics.summary('live').business.revenue, 80);
  assert.equal(analytics.summary('live').business.cac, null);
  assert.ok(analytics.summary('demo').engagement.mau > 1);
  assert.equal(analytics.summary('live').engagement.mau, 1);
  assert.match(store.one('SELECT actor FROM analytics_events').actor, /^[a-f0-9]{32}$/);
});
