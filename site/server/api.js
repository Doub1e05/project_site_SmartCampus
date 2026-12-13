import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';
import { addDays, buildings, campusEvents, preferences, products, slots, spaces } from './demo-source.js';
import { createAnalytics } from './analytics.js';
import { experimentEvent, experimentId, routeVariant } from './route-experiment.js';
import { OneCUnavailable } from './one-c-fixtures.js';

const timestamp = () => new Date().toISOString();
const digest = value => createHash('sha256').update(value).digest('hex');
const shortId = prefix => prefix + '-' + randomBytes(5).toString('hex').toUpperCase();
const profile = row => ({ id: row.id, name: row.name, first: row.first, role: row.role, group: row.cohort, note: row.note, listed: Boolean(row.listed) });
const paymentView = 'id, product, price, status, created';
const sessionName = 'sc_session';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
function requireValue(condition, message, status = 400) {
  if (!condition) throw new HttpError(status, message);
}
function input(value, maxLength, label) {
  const clean = typeof value === 'string' ? value.trim() : '';
  requireValue(clean && clean.length <= maxLength, `${label} — до ${maxLength} символов.`);
  return clean;
}
function sessionToken(request) {
  return request.headers.cookie?.match(/(?:^|;\s*)sc_session=([a-f0-9]{64})(?:;|$)/)?.[1];
}
function sessionCookie(value, maxAge) {
  return `${sessionName}=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}`;
}

export function createApi(store, source, metrics, analytics = createAnalytics(store)) {
  const viewEvents = {
    home: 'home_viewed', schedule: 'schedule_viewed', map: 'map_viewed', booking: 'booking_viewed',
    events: 'events_viewed', grades: 'grades_viewed', services: 'services_viewed',
  };
  function variantFor(person) {
    return person.role === 'student' && process.env.SMARTCAMPUS_ROUTE_EXPERIMENT !== '0'
      ? routeVariant(analytics.actorId(person)) : null;
  }
  function recordRouteExperiment(person, name) {
    const variant = variantFor(person);
    if (variant) analytics.record(person, name, { experiment: experimentId, variant });
  }
  function userFor(request) {
    const raw = sessionToken(request);
    if (!raw) return null;
    return store.one(`SELECT profiles.* FROM sessions JOIN profiles ON owner = profiles.id
      WHERE token = ? AND expires > ? AND blocked = 0`, digest(raw), Date.now());
  }
  function audit(actor, action, ref = null) {
    store.run('INSERT INTO audit(actor,action,ref,created) VALUES (?,?,?,?)', actor, action, ref, timestamp());
  }
  function lessonsFor(lessons, person) {
    if (person.role === 'teacher') return lessons.filter(lesson => lesson.teacher === person.name);
    if (person.role === 'student') return lessons.filter(lesson => lesson.group === person.cohort);
    return [];
  }
  function announcementsFor(person) {
    return store.all('SELECT * FROM announcements WHERE audience IN (?, ?) ORDER BY created DESC', 'all', person.role);
  }
  function noticesFor(person, today, lessons, announcements) {
    const read = new Set(store.all('SELECT notice FROM read_notices WHERE owner = ?', person.id).map(row => row.notice));
    const transfers = lessons.filter(lesson => lesson.change).map(lesson => ({
      id: `move-${lesson.id}-${lesson.date}`, category: 'schedule', title: 'Изменилась аудитория',
      text: `${lesson.title} · корпус ${buildings.find(b => b.id === lesson.buildingId)?.code ?? lesson.buildingId}, ауд. ${lesson.room}`,
      date: lesson.change.at, href: `#schedule/${lesson.id}`,
    }));
    const published = announcements.map(news => ({
      id: news.id, category: 'news', title: news.title, text: news.body, date: news.created, href: '#events/news',
    }));
    const base = [
      { id: 'news-library', category: 'news', title: 'Новые часы работы библиотеки', text: 'Читальные залы открыты до 20:00.', date: `${today}T08:30:00+03:00`, href: '#map/c' },
      { id: 'event-design-talk', category: 'events', title: 'Открыта запись на «Дизайн изнутри»', text: 'Лекция о том, как собрать первое портфолио.', date: `${today}T08:10:00+03:00`, href: '#events/design-talk' },
    ];
    if (person.role === 'student') base.push({ id: 'grade-algorithms', category: 'grades', title: 'Обновлена зачётная книжка', text: 'Доступен результат по дисциплине «Алгоритмы и структуры данных».', date: `${today}T08:00:00+03:00`, href: '#grades' });
    return [...new Map([...transfers, ...base, ...published].map(notice => [notice.id, notice])).values()]
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
      .map(notice => ({ ...notice, read: read.has(notice.id) }));
  }
  function current(person) {
    const { lessons, ...schedule } = source.load();
    const pairs = lessonsFor(lessons, person);
    const announcements = announcementsFor(person);
    const events = campusEvents(schedule.today);
    return {
      profile: profile(person), experiment: { routeCta: variantFor(person) }, schedule: { ...schedule, lessons: pairs },
      notifications: noticesFor(person, schedule.today, pairs, announcements),
      preferences: { ...preferences, ...JSON.parse(person.prefs) },
      buildings, announcements, events, spaces, slots, products,
      registrations: store.all('SELECT event FROM regs WHERE owner = ?', person.id).map(row => row.event),
      bookings: store.all('SELECT id, space, day, slot, active FROM bookings WHERE owner = ? ORDER BY day, slot', person.id),
      occupied: store.all('SELECT space, day, slot FROM bookings WHERE active = 1 AND day >= ?', schedule.today),
      payments: store.all(`SELECT ${paymentView} FROM payments WHERE owner = ? ORDER BY created DESC`, person.id),
      tickets: store.all('SELECT * FROM tickets WHERE owner = ? ORDER BY created DESC', person.id),
      directory: store.all('SELECT id, name, cohort AS "group" FROM profiles WHERE role = ? AND listed = 1 AND blocked = 0 AND id != ?', 'student', person.id),
    };
  }
  function only(person, role) {
    requireValue(person.role === role, 'Для этого действия нужна другая роль.', 403);
  }
  function login(request, body, response) {
    const person = store.one('SELECT * FROM profiles WHERE id = ?', String(body.account ?? ''));
    requireValue(person, 'Выберите демонстрационную учётную запись.', 400);
    requireValue(!person.blocked, 'Учётная запись заблокирована. Обратитесь в учебную часть.', 403);
    const raw = randomBytes(32).toString('hex');
    const old = sessionToken(request);
    store.atomic(() => {
      if (old) store.run('DELETE FROM sessions WHERE token = ?', digest(old));
      store.run('DELETE FROM sessions WHERE expires <= ?', Date.now());
      store.run('INSERT INTO sessions VALUES (?,?,?)', digest(raw), person.id, Date.now() + 8 * 3600000);
      audit(person.id, 'Вход в деморежим');
      analytics.record(person, 'session_started');
    });
    response.setHeader('Set-Cookie', sessionCookie(raw, 8 * 3600));
    return { profile: profile(person) };
  }

  return function api(request, response, path, body) {
    const method = request.method;
    const route = `${method} ${path}`;
    if (route === 'GET /api/health') return { status: 'ok', mode: 'demo' };
    if (route === 'GET /api/accounts') return store.all('SELECT id, name, role FROM profiles ORDER BY rowid');
    if (route === 'POST /api/session') return login(request, body, response);
    if (route === 'DELETE /api/session') {
      const token = sessionToken(request);
      if (token) store.run('DELETE FROM sessions WHERE token = ?', digest(token));
      response.setHeader('Set-Cookie', sessionCookie('', 0));
      return { ok: true };
    }

    const person = userFor(request);
    requireValue(person, 'Войдите в SmartCampus, чтобы продолжить.', 401);
    const today = source.load().today;
    if (route === 'POST /api/analytics/events') {
      if (body.action === 'view' && typeof body.page === 'string' && Object.hasOwn(viewEvents, body.page)) {
        analytics.record(person, viewEvents[body.page]);
        if (body.page === 'schedule' && typeof body.id === 'string') {
          const lesson = lessonsFor(source.load().lessons, person).find(item => item.id === body.id);
          if (lesson) {
            analytics.record(person, 'lesson_opened');
            if (lesson.change) recordRouteExperiment(person, experimentEvent.exposed);
          }
        }
      } else if (body.action === 'route' && buildings.some(item => item.id === body.building)) {
        analytics.record(person, 'campus_route_opened');
        if (typeof body.lesson === 'string') {
          const origin = lessonsFor(source.load().lessons, person).find(item => item.id === body.lesson && item.change);
          if (origin) {
            recordRouteExperiment(person, origin.buildingId === body.building
              ? experimentEvent.converted : experimentEvent.wrongBuilding);
          }
        }
      } else if (body.action === 'checkout' && products.some(item => item.id === body.product)) {
        analytics.record(person, 'checkout_started');
      } else {
        throw new HttpError(400, 'Неизвестное событие аналитики.');
      }
      return { ok: true };
    }
    if (route === 'POST /api/analytics/feedback') {
      requireValue(['student', 'teacher'].includes(person.role), 'Анкета для участников кампуса.', 403);
      const scores = [['nps', 0, 10], ['csat', 1, 5], ['ces', 1, 7]];
      requireValue(scores.every(([key, min, max]) => Number.isInteger(body[key]) && body[key] >= min && body[key] <= max), 'Заполните три оценки по указанным шкалам.');
      return { recorded: analytics.feedback(person, { nps: body.nps, csat: body.csat, ces: body.ces }) };
    }
    if (route === 'GET /api/dashboard') return current(person);
    if (route === 'POST /api/schedule/sync') {
      try {
        source.refresh();
      } catch (error) {
        if (error instanceof OneCUnavailable) throw new HttpError(503, error.message);
        throw error;
      }
      if (person.role === 'admin') audit(person.id, 'Обновлены данные из заглушки 1С', source.load().version);
      return current(person).schedule;
    }
    if (route === 'GET /api/grades') {
      only(person, 'student');
      audit(person.id, 'Просмотр своей зачётной книжки');
      return source.grades(person.id);
    }
    if (route === 'PATCH /api/preferences') {
      const next = { ...preferences, ...JSON.parse(person.prefs) };
      for (const key of ['schedule', 'grades', 'news', 'events', 'browser']) {
        if (typeof body[key] === 'boolean') next[key] = body[key];
      }
      if (['instant', 'daily'].includes(body.frequency)) next.frequency = body.frequency;
      store.run('UPDATE profiles SET prefs = ? WHERE id = ?', JSON.stringify(next), person.id);
      return next;
    }
    if (route === 'PATCH /api/directory') {
      only(person, 'student');
      requireValue(typeof body.listed === 'boolean', 'Укажите согласие на публикацию профиля.');
      store.run('UPDATE profiles SET listed = ? WHERE id = ?', Number(body.listed), person.id);
      return { listed: body.listed };
    }
    if (route === 'POST /api/notifications/read') {
      const notices = current(person).notifications;
      requireValue(body.id === '*' || notices.some(notice => notice.id === body.id), 'Уведомление не найдено.', 404);
      const ids = body.id === '*' ? notices.map(notice => notice.id) : [body.id];
      store.atomic(() => {
        for (const id of ids) store.run('INSERT OR IGNORE INTO read_notices VALUES (?,?)', person.id, id);
      });
      return { ok: true };
    }
    if (route === 'POST /api/events/register' || route === 'DELETE /api/events/register') {
      const event = campusEvents(today).find(item => item.id === body.id);
      requireValue(event, 'Событие не найдено.', 404);
      if (method === 'POST') {
        requireValue(!event.closed, 'Регистрация завершена.', 409);
        store.run('INSERT OR IGNORE INTO regs VALUES (?,?)', person.id, event.id);
      } else {
        store.run('DELETE FROM regs WHERE owner = ? AND event = ?', person.id, event.id);
      }
      return { registered: method === 'POST' };
    }
    if (route === 'POST /api/bookings') {
      const space = spaces.find(item => item.id === body.space);
      requireValue(space && typeof body.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.day)
        && body.day >= today && body.day <= addDays(today, 14) && slots.includes(body.slot),
      'Выберите доступное пространство, дату и время.');
      const day = new Date(body.day + 'T12:00Z');
      requireValue(Number.isFinite(day.valueOf()) && day.toISOString().slice(0, 10) === body.day, 'Дата недействительна.');
      const id = shortId('BR');
      const result = store.run('INSERT OR IGNORE INTO bookings(id,owner,space,day,slot) VALUES (?,?,?,?,?)', id, person.id, space.id, body.day, body.slot);
      requireValue(result.changes, 'Этот интервал уже занят. Выберите другое время.', 409);
      return { id };
    }
    if (route === 'DELETE /api/bookings') {
      const row = store.one('SELECT id FROM bookings WHERE id = ? AND owner = ?', String(body.id), person.id);
      requireValue(row, 'Бронирование не найдено.', 404);
      store.run('UPDATE bookings SET active = 0 WHERE id = ? AND owner = ?', row.id, person.id);
      return { ok: true };
    }
    if (route === 'POST /api/payments') {
      const product = products.find(item => item.id === body.product);
      requireValue(product, 'Услуга не найдена.', 404);
      requireValue(typeof body.key === 'string' && /^[a-f0-9-]{36}$/.test(body.key), 'Обновите форму оплаты.');
      requireValue(['approved', 'declined'].includes(body.outcome), 'Выберите результат демооплаты.');
      const id = `${person.id}-${body.key}`;
      return store.atomic(() => {
        store.run('INSERT OR IGNORE INTO payments VALUES (?,?,?,?,?,?)', id, person.id, product.id, product.price, body.outcome, timestamp());
        const payment = store.one(`SELECT ${paymentView} FROM payments WHERE id = ?`, id);
        if (payment.status === 'approved') analytics.record(person, 'payment_approved', { amount: payment.price }, payment.id);
        return payment;
      });
    }
    if (route === 'POST /api/pass') {
      only(person, 'student');
      return store.atomic(() => {
        store.run("UPDATE passes SET status = 'revoked' WHERE owner = ? AND status = 'active'", person.id);
        store.run('DELETE FROM passes WHERE expires < ?', Date.now() - 86400000);
        const code = Array.from({ length: 2 }, () => String(randomInt(1e10)).padStart(10, '0')).join('');
        const expires = Date.now() + 30000;
        store.run("INSERT INTO passes VALUES (?,?,?,'active')", digest(code), person.id, expires);
        audit(person.id, 'Запрошен учебный QR');
        return { code, expires };
      });
    }
    if (route === 'POST /api/pass/validate') {
      const testOwnPass = person.role === 'student';
      requireValue(testOwnPass || person.role === 'admin', 'Доступ к учебному считывателю ограничен.', 403);
      return store.atomic(() => {
        const token = digest(String(body.code ?? ''));
        const pass = store.one('SELECT * FROM passes WHERE code = ?', token);
        const owner = pass && store.one('SELECT blocked,role FROM profiles WHERE id = ?', pass.owner);
        let reason = 'Код не найден';
        if (pass && (!testOwnPass || pass.owner === person.id) && !owner.blocked && owner.role === 'student') {
          if (pass.status === 'used') reason = 'Код уже использован';
          else if (pass.status === 'revoked') reason = 'Код отозван';
          else if (pass.expires <= Date.now()) reason = 'Срок действия истёк';
          else {
            store.run("UPDATE passes SET status = 'used' WHERE code = ?", token);
            audit(person.id, 'Учебный QR принят');
            return { accepted: true, reason: 'Учебный QR принят' };
          }
        }
        audit(person.id, 'Учебный QR отклонён');
        return { accepted: false, reason };
      });
    }
    if (route === 'POST /api/tickets') {
      const snapshot = source.load();
      const lessonId = typeof body.lesson === 'string' ? body.lesson : null;
      const lesson = lessonsFor(snapshot.lessons, person).find(item => item.id === lessonId);
      requireValue(!lessonId || lesson, 'Занятие не найдено.', 404);
      const text = input(body.text, 900, 'Опишите, что произошло');
      const id = shortId('SC');
      const version = lesson && typeof body.version === 'string' && /^demo-\d{4}-\d{2}-\d{2}-\d+$/.test(body.version) ? body.version : snapshot.version;
      store.run('INSERT INTO tickets(id,owner,lesson,version,body,created) VALUES (?,?,?,?,?,?)', id, person.id, lesson?.id ?? null, lesson ? version : null, text, timestamp());
      return { id };
    }
    if (path.startsWith('/api/admin/')) {
      only(person, 'admin');
      if (route === 'GET /api/admin/analytics/live' || route === 'GET /api/admin/analytics/demo') {
        return analytics.summary(path.endsWith('/demo') ? 'demo' : 'live');
      }
      if (route === 'GET /api/admin/overview') {
        return {
          people: store.all('SELECT id,name,role,blocked FROM profiles ORDER BY rowid'),
          tickets: store.all('SELECT t.*, p.name FROM tickets t JOIN profiles p ON p.id = t.owner ORDER BY t.created DESC'),
          audit: store.all('SELECT * FROM audit ORDER BY seq DESC LIMIT 40'),
          oneC: source.status(),
          metrics: { ...metrics, uptimeSeconds: Math.floor(process.uptime()), scheduleVersion: source.load().version },
        };
      }
      if (route === 'PATCH /api/admin/one-c') {
        requireValue(typeof body.available === 'boolean' && ['original', 'transfer'].includes(body.scenario), 'Выберите состояние заглушки и сценарий.');
        source.configure({ available: body.available, scenario: body.scenario });
        audit(person.id, 'Изменена настройка заглушки 1С', body.scenario);
        return source.status();
      }
      if (route === 'POST /api/admin/announcements') {
        const title = input(body.title, 100, 'Заголовок');
        const text = input(body.text, 800, 'Текст новости');
        requireValue(['all', 'student', 'teacher'].includes(body.audience), 'Выберите аудиторию.');
        const id = randomUUID();
        store.atomic(() => {
          store.run('INSERT INTO announcements VALUES (?,?,?,?,?)', id, title, text, body.audience, timestamp());
          audit(person.id, 'Опубликовано объявление', id);
        });
        return { id };
      }
      if (route === 'PATCH /api/admin/accounts') {
        const id = String(body.id ?? '');
        const target = store.one('SELECT role FROM profiles WHERE id = ?', id);
        requireValue(target && target.role !== 'admin', 'Эту учётную запись нельзя изменить.', 403);
        requireValue(['student', 'teacher'].includes(body.role) && typeof body.blocked === 'boolean', 'Проверьте роль и статус.');
        store.atomic(() => {
          store.run('UPDATE profiles SET role = ?, blocked = ? WHERE id = ?', body.role, Number(body.blocked), id);
          store.run('DELETE FROM sessions WHERE owner = ?', id);
          audit(person.id, 'Обновлена учётная запись', id);
        });
        return { ok: true };
      }
      if (route === 'PATCH /api/admin/tickets') {
        requireValue(['open', 'review', 'done'].includes(body.status), 'Выберите статус.');
        store.atomic(() => {
          const updated = store.run('UPDATE tickets SET status = ? WHERE id = ?', body.status, String(body.id));
          requireValue(updated.changes, 'Обращение не найдено.', 404);
          audit(person.id, 'Обновлено обращение', body.id);
        });
        return { ok: true };
      }
    }
    throw new HttpError(404, 'Запрошенный раздел не найден.');
  };
}
