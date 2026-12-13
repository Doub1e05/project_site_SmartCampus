import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { demoAnalytics } from './analytics-demo.js';
import { summarizeRouteExperiment } from './route-experiment.js';

const dayMs = 86400000;
export const utcDay = value => new Date(Math.floor(value / dayMs) * dayMs).toISOString().slice(0, 10);
const unique = values => new Set(values).size;
const ratio = (value, base) => base ? value / base : null;
const mean = values => ratio(values.reduce((sum, value) => sum + value, 0), values.length);
const usable = row => row.name !== 'survey_response';
const amount = row => row.details.amount;
const actorRole = person => ['student', 'teacher'].includes(person.role);

const funnels = [
  { id: 'schedule', title: 'От расписания до маршрута', steps: [['schedule_viewed', 'Открыл расписание'], ['lesson_opened', 'Открыл занятие'], ['campus_route_opened', 'Построил маршрут']] },
  { id: 'payment', title: 'От сервиса до оплаты', steps: [['services_viewed', 'Открыл сервисы'], ['checkout_started', 'Начал оплату'], ['payment_approved', 'Подтвердил оплату']] },
];

export function orderedFunnel(rows, steps, windowMs) {
  const people = new Map();
  for (const row of rows) {
    if (!people.has(row.actor)) people.set(row.actor, []);
    people.get(row.actor).push(row);
  }
  const counts = steps.map(() => 0);
  for (const all of people.values()) {
    const ordered = all.toSorted((a, b) => a.at - b.at);
    let farthest = 0;
    for (const [index, first] of ordered.entries()) {
      if (first.name !== steps[0]) continue;
      let reached = 1;
      for (let cursor = index + 1; cursor < ordered.length && reached < steps.length; cursor++) {
        const candidate = ordered[cursor];
        if (candidate.at - first.at > windowMs) break;
        if (candidate.name === steps[reached]) reached++;
      }
      farthest = Math.max(farthest, reached);
      if (farthest === steps.length) break;
    }
    for (let index = 0; index < farthest; index++) counts[index]++;
  }
  return counts;
}

export function measureAnalytics(events, now, acquisitionSpend = null) {
  const today = Math.floor(now / dayMs) * dayMs;
  const start = today - 29 * dayMs;
  const completeEvents = events.filter(row => row.at <= now);
  const recent = completeEvents.filter(row => row.at >= start);
  const active = completeEvents.filter(usable);
  const activeRecent = recent.filter(usable);
  const firstSeen = new Map();
  const retainedDays = new Map();
  for (const event of active) {
    const day = Math.floor(event.at / dayMs) * dayMs;
    firstSeen.set(event.actor, Math.min(firstSeen.get(event.actor) ?? Infinity, day));
    if (!retainedDays.has(event.actor)) retainedDays.set(event.actor, new Set());
    retainedDays.get(event.actor).add(day);
  }
  function retention(offset) {
    const matured = [...firstSeen].filter(([, day]) => day >= start && day + offset * dayMs < today);
    const returned = matured.filter(([id, day]) => retainedDays.get(id).has(day + offset * dayMs)).length;
    return { rate: ratio(returned, matured.length), returned, eligible: matured.length };
  }
  const gross = recent.filter(row => row.name === 'payment_approved');
  const revenue = gross.reduce((sum, row) => sum + amount(row), 0);
  const payers = unique(gross.map(row => row.actor));
  const matureCohort = [...firstSeen].filter(([, day]) => day + 30 * dayMs <= today);
  const cohortIds = new Set(matureCohort.map(([actor]) => actor));
  const lifetimeRevenue = completeEvents.filter(row => row.name === 'payment_approved' && cohortIds.has(row.actor)
    && row.at < firstSeen.get(row.actor) + 30 * dayMs).reduce((sum, row) => sum + amount(row), 0);
  const newUsers = [...firstSeen.values()].filter(day => day >= start).length;
  const surveys = new Map();
  for (const row of recent.filter(row => row.name === 'survey_response').toSorted((a, b) => a.at - b.at)) {
    surveys.set(row.actor, row.details);
  }
  const feedback = [...surveys.values()];
  const promoters = feedback.filter(row => row.nps >= 9).length;
  const detractors = feedback.filter(row => row.nps <= 6).length;
  return {
    period: { start: utcDay(start), end: utcDay(today), timezone: 'UTC' },
    engagement: {
      dau: unique(activeRecent.filter(row => row.at >= today).map(row => row.actor)),
      wau: unique(activeRecent.filter(row => row.at >= today - 6 * dayMs).map(row => row.actor)),
      mau: unique(activeRecent.map(row => row.actor)),
      d1: retention(1), d7: retention(7),
    },
    business: {
      revenue, payers, newUsers, acquisitionSpend,
      arpu: ratio(revenue, unique(activeRecent.map(row => row.actor))), arppu: ratio(revenue, payers),
      ltv30: ratio(lifetimeRevenue, matureCohort.length),
      cac: acquisitionSpend === null ? null : ratio(acquisitionSpend, newUsers),
    },
    quality: {
      responses: feedback.length,
      nps: feedback.length ? 100 * (promoters - detractors) / feedback.length : null,
      csat: ratio(feedback.filter(row => row.csat >= 4).length, feedback.length),
      ces: mean(feedback.map(row => row.ces)),
    },
    daily: Array.from({ length: 14 }, (_, index) => {
      const day = today - (13 - index) * dayMs;
      return { day: utcDay(day), users: unique(activeRecent.filter(row => row.at >= day && row.at < day + dayMs).map(row => row.actor)) };
    }),
    funnels: funnels.map(({ id, title, steps }) => {
      const counts = orderedFunnel(recent, steps.map(([name]) => name), 30 * 60000);
      return { id, title, steps: steps.map(([, label], index) => ({ label, users: counts[index] })), conversion: ratio(counts.at(-1), counts[0]) };
    }),
  };
}

export function createAnalytics(store, { now = Date.now, enabled = process.env.SMARTCAMPUS_ANALYTICS !== '0' } = {}) {
  const namespace = 'id-salt';
  store.run('INSERT OR IGNORE INTO analytics_config VALUES (?,?)', namespace, randomBytes(32).toString('hex'));
  const salt = store.one('SELECT value FROM analytics_config WHERE key = ?', namespace).value;
  function actorId(person) {
    return createHmac('sha256', salt).update(person.id).digest('hex').slice(0, 32);
  }

  return {
    actorId,
    record(person, name, details = {}, key = randomUUID()) {
      if (!enabled || !actorRole(person)) return false;
      const actor = actorId(person);
      const eventId = createHash('sha256').update(`${name}:${actor}:${key}`).digest('hex');
      return Boolean(store.run('INSERT OR IGNORE INTO analytics_events VALUES (?,?,?,?,?)',
        eventId, actor, name, now(), JSON.stringify(details)).changes);
    },
    feedback(person, values) {
      return this.record(person, 'survey_response', values, utcDay(now()));
    },
    summary(mode) {
      const current = now();
      const demo = mode === 'demo';
      const source = demo ? demoAnalytics(current) : {
        events: store.all('SELECT actor,name,at,details FROM analytics_events ORDER BY at,rowid')
          .map(row => ({ ...row, details: JSON.parse(row.details) })),
        acquisitionSpend: null,
      };
      return { mode, enabled, ...measureAnalytics(source.events, current, source.acquisitionSpend),
        experiment: summarizeRouteExperiment(source.events, current) };
    },
  };
}
