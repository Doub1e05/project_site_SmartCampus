import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { createApi } from '../server/api.js';
import { buildings } from '../server/demo-source.js';
import { openOneC } from '../server/one-c.js';
import { openStore } from '../server/store.js';
import { numericQr } from '../public/lib/qr.js';
import { homeView, scheduleView } from '../public/views/study.js';
import { mapView } from '../public/views/campus.js';

function setup(context, source = openOneC()) {
  const store = openStore(':memory:');
  context.after(() => store.close());
  const dispatch = createApi(store, source, { requests: 0, serverErrors: 0 });
  function client() {
    let cookie;
    const response = { setHeader: (name, value) => { if (name === 'Set-Cookie') cookie = value.split(';')[0]; } };
    const call = (path, method = 'GET', body = {}) => dispatch({ method, headers: { cookie } }, response, '/api' + path, body);
    return { call, dashboard: () => call('/dashboard'), login: account => call('/session', 'POST', { account }) };
  }
  return { client, store };
}
function isStatus(status) {
  return { status };
}

test('SC01–SC06 · уведомление ведёт к конкретной паре, а перенос — к новому корпусу', t => {
  const { client } = setup(t);
  const anna = client();
  anna.login('anna');
  const data = anna.dashboard();
  const moved = data.schedule.lessons.find(lesson => lesson.change);
  assert.equal(moved.room, '306');
  assert.equal(moved.change.before.room, '204');
  assert.equal(buildings.find(item => item.id === moved.buildingId).code, 'Б');
  const incoming = data.notifications.filter(item => item.category === 'schedule');
  assert.equal(incoming.length, 1);
  assert.equal(incoming[0].href, '#schedule/' + moved.id);
  anna.call('/notifications/read', 'POST', { id: incoming[0].id });
  anna.call('/schedule/sync', 'POST');
  assert.deepEqual(anna.dashboard().notifications.filter(item => item.category === 'schedule').map(item => item.read), [true]);
  const home = homeView(data, { offline: false });
  assert.match(home, /Аудитория изменена/);
  const schedule = scheduleView(data, {}, moved.id);
  assert.match(schedule, /Было[\s\S]*204[\s\S]*Стало[\s\S]*306/);
  assert.match(schedule, /href="#map\/b\/algorithms-transfer"/);
  assert.match(mapView(data, { routeMap: true }, 'b'), /Около 5 мин пешком/);
  assert.match(mapView(data, {}, 'missing'), /Корпус отсутствует на схеме/);
  assert.match(scheduleView(data, { offline: true }), /Сохранено [\s\S]*Уточните аудиторию/);
});

test('SC11–SC12 · категории независимы, входящий перенос сохраняется', t => {
  const { client } = setup(t);
  const max = client();
  max.login('max');
  const preferences = max.call('/preferences', 'PATCH', { news: false, frequency: 'daily' });
  assert.equal(preferences.schedule, true);
  max.call('/session', 'DELETE');
  max.login('max');
  const dashboard = max.dashboard();
  assert.equal(dashboard.preferences.news, false);
  assert.equal(dashboard.preferences.frequency, 'daily');
  assert.ok(dashboard.notifications.some(item => item.category === 'schedule'));
  assert.ok(dashboard.notifications.some(item => item.category === 'news'));
});

test('SC13 · записаться, отменить и получить отказ при закрытой регистрации', t => {
  const { client } = setup(t);
  const anna = client();
  anna.login('anna');
  for (let i = 0; i < 2; i++) anna.call('/events/register', 'POST', { id: 'design-talk' });
  assert.deepEqual(anna.dashboard().registrations, ['design-talk']);
  assert.throws(() => anna.call('/events/register', 'POST', { id: 'robotics' }), isStatus(409));
  anna.call('/events/register', 'DELETE', { id: 'design-talk' });
  assert.deepEqual(anna.dashboard().registrations, []);
});

test('SC14–SC15 · роли, блокировка, персональные оценки и расписание нескольких групп', t => {
  const { client } = setup(t);
  const anna = client(), max = client(), teacher = client(), blocked = client();
  assert.throws(() => anna.dashboard(), isStatus(401));
  assert.throws(() => blocked.login('daria'), isStatus(403));
  anna.login('anna');
  max.login('max');
  teacher.login('irina');
  assert.notDeepEqual(anna.call('/grades'), max.call('/grades'));
  assert.equal(anna.call('/grades').at(-1).grade, null);
  assert.throws(() => teacher.call('/grades'), isStatus(403));
  assert.equal(new Set(teacher.dashboard().schedule.lessons.map(item => item.group)).size, 2);
  assert.throws(() => anna.call('/admin/overview'), isStatus(403));
  assert.equal(anna.dashboard().directory[0].id, 'max');
  max.call('/directory', 'PATCH', { listed: false });
  assert.deepEqual(anna.dashboard().directory, []);
});

test('SC16–SC17 · учебный QR отклоняется после использования, отзыва и истечения', t => {
  const { client, store } = setup(t);
  const anna = client(), max = client();
  anna.login('anna');
  max.login('max');
  const issue = () => anna.call('/pass', 'POST');
  const validate = (user, pass) => user.call('/pass/validate', 'POST', { code: pass.code });
  const first = issue();
  assert.match(first.code, /^\d{20}$/);
  assert.equal(numericQr(first.code).flat().length, 441);
  assert.equal(validate(max, first).accepted, false);
  assert.equal(validate(anna, first).accepted, true);
  assert.equal(validate(anna, first).reason, 'Код уже использован');
  const revoked = issue();
  const expired = issue();
  assert.equal(validate(anna, revoked).reason, 'Код отозван');
  store.run('UPDATE passes SET expires = 0 WHERE code = ?', createHash('sha256').update(expired.code).digest('hex'));
  assert.equal(validate(anna, expired).reason, 'Срок действия истёк');
});

test('SC18–SC19 · один владелец подтверждает интервал и может его освободить', t => {
  const { client } = setup(t);
  const anna = client(), max = client();
  anna.login('anna');
  max.login('max');
  const day = anna.dashboard().schedule.today;
  const slot = { space: 'studio', day, slot: '11:00' };
  const booking = anna.call('/bookings', 'POST', slot);
  assert.equal(anna.dashboard().bookings[0].id, booking.id);
  assert.deepEqual(max.dashboard().bookings, []);
  assert.throws(() => max.call('/bookings', 'POST', slot), isStatus(409));
  assert.throws(() => max.call('/bookings', 'DELETE', booking), isStatus(404));
  anna.call('/bookings', 'DELETE', booking);
  anna.call('/bookings', 'DELETE', booking);
  assert.ok(max.call('/bookings', 'POST', slot).id);
});

test('SC20 · цена задаётся на сервере, повтор не создаёт вторую оплату', t => {
  const { client } = setup(t);
  const anna = client();
  anna.login('anna');
  const order = { product: 'lunch', outcome: 'approved', key: randomUUID(), price: 1 };
  const initial = anna.call('/payments', 'POST', order);
  const duplicate = anna.call('/payments', 'POST', { ...order, outcome: 'declined' });
  assert.equal(initial.price, 320);
  assert.deepEqual(duplicate, initial);
  assert.equal(anna.dashboard().payments.length, 1);
  assert.equal(anna.call('/payments', 'POST', { ...order, key: randomUUID(), outcome: 'declined' }).status, 'declined');
});

test('SC21–SC22 · публикация по аудитории, обращение с контекстом, статус и журнал', t => {
  const { client } = setup(t);
  const anna = client(), teacher = client(), admin = client();
  anna.login('anna');
  teacher.login('irina');
  admin.login('admin');
  const message = { title: 'Пилот', audience: 'student', text: 'Учебное объявление' };
  assert.throws(() => anna.call('/admin/announcements', 'POST', message), isStatus(403));
  const published = admin.call('/admin/announcements', 'POST', message);
  assert.equal(anna.dashboard().announcements[0].id, published.id);
  assert.deepEqual(teacher.dashboard().announcements, []);
  const { version, lessons } = anna.dashboard().schedule;
  const ticket = anna.call('/tickets', 'POST', { lesson: lessons[0].id, version, text: 'Проверить аудиторию' });
  assert.equal(anna.dashboard().tickets[0].version, version);
  assert.deepEqual(teacher.dashboard().tickets, []);
  admin.call('/admin/tickets', 'PATCH', { id: ticket.id, status: 'done' });
  assert.equal(anna.dashboard().tickets[0].status, 'done');
  assert.equal(admin.call('/admin/overview').audit[0].ref, ticket.id);
  admin.call('/admin/accounts', 'PATCH', { id: 'anna', blocked: true, role: 'student' });
  assert.throws(() => anna.dashboard(), isStatus(401));
});

test('Заглушка 1С · ошибка сохраняет снимок, повторный обмен применяет сценарий', t => {
  let time = new Date('2026-12-13T08:00:00Z');
  const { client } = setup(t, openOneC({ today: () => '2026-12-13', now: () => time }));
  const anna = client(), admin = client();
  anna.login('anna');
  admin.login('admin');
  const initial = anna.dashboard().schedule;
  assert.equal(initial.source.mode, 'stub');
  const originalGrades = anna.call('/grades');
  assert.throws(() => anna.call('/admin/one-c', 'PATCH', { available: false, scenario: 'original' }), isStatus(403));
  admin.call('/admin/one-c', 'PATCH', { available: false, scenario: 'original' });
  time = new Date('2026-12-13T08:05:00Z');
  assert.throws(() => anna.call('/schedule/sync', 'POST'), isStatus(503));
  const cached = anna.dashboard().schedule;
  assert.equal(cached.source.available, false);
  assert.equal(cached.updatedAt, initial.updatedAt);
  assert.equal(cached.version, initial.version);
  assert.deepEqual(cached.lessons, initial.lessons);
  assert.deepEqual(anna.call('/grades'), originalGrades);
  let integration = admin.call('/admin/overview').oneC;
  assert.equal(integration.lastAttemptAt, time.toISOString());
  assert.match(integration.lastError, /1С недоступна/);
  admin.call('/admin/one-c', 'PATCH', { available: true, scenario: 'original' });
  time = new Date('2026-12-13T08:10:00Z');
  admin.call('/schedule/sync', 'POST');
  const recovered = anna.dashboard().schedule;
  assert.equal(recovered.source.available, true);
  assert.equal(recovered.updatedAt, time.toISOString());
  assert.notEqual(recovered.version, initial.version);
  assert.equal(recovered.lessons[0].id, initial.lessons[0].id);
  assert.equal(recovered.lessons[0].room, '204');
  assert.equal(recovered.lessons[0].change, null);
  integration = admin.call('/admin/overview').oneC;
  assert.equal(integration.lastError, null);
  admin.call('/admin/one-c', 'PATCH', { available: true, scenario: 'transfer' });
  anna.call('/schedule/sync', 'POST');
  assert.equal(anna.dashboard().notifications.filter(item => item.category === 'schedule').length, 1);
});
