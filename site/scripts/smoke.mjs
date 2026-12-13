import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';

const root = new URL(process.argv[2] ?? 'http://127.0.0.1:3000/');
const failures = [];
let healthy = false;
for (let attempt = 0; attempt < 30 && !healthy; attempt++) {
  try {
    const response = await fetch(new URL('/api/health', root), { signal: AbortSignal.timeout(1000) });
    healthy = response.ok && (await response.json()).status === 'ok';
  } catch (error) {
    failures.push(error.message);
  }
  if (!healthy) await delay(250);
}
assert.ok(healthy, 'Test server did not start: ' + failures.at(-1));

let cookie = '';
async function get(path, status = 200, body) {
  const response = await fetch(new URL(path, root), {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? { cookie } : { cookie, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(3000),
  });
  assert.equal(response.status, status, path);
  const session = response.headers.get('set-cookie');
  if (session) cookie = session.split(';')[0];
  return response;
}
assert.match(await (await get('/')).text(), /SmartCampus/);
assert.match(await (await get('/app.js')).text(), /function render/);
assert.match(await (await get('/sw.js')).text(), /smartcampus-glass/);
await get('/api/dashboard', 401);
await get('/api/session', 200, { account: 'anna' });
const state = await (await get('/api/dashboard')).json();
assert.equal(state.profile.id, 'anna');
assert.equal(state.schedule.source.mode, 'stub');
assert.equal(state.schedule.lessons.find(item => item.change).room, '306');
assert.ok((await (await get('/api/grades')).json()).length);
await get('/api/admin/overview', 403);
await get('/api/admin/analytics/demo', 403);
const changed = state.schedule.lessons.find(item => item.change);
await get('/api/analytics/events', 200, { action: 'view', page: 'schedule', id: changed.id });
await get('/api/analytics/events', 200, { action: 'route', building: changed.buildingId, lesson: changed.id });
await get('/api/session', 200, { account: 'admin' });
const demo = await (await get('/api/admin/analytics/demo')).json();
const live = await (await get('/api/admin/analytics/live')).json();
assert.ok(demo.engagement.mau > live.engagement.mau);
assert.equal(live.funnels[0].steps[2].users, 1);
assert.equal(live.experiment.groups.reduce((total, arm) => total + arm.exposed, 0), 1);
console.log('Staging smoke passed: health, app shell, login, 1C schedule, grades, roles, analytics and A/B exposure');
