import { experimentEvent, experimentId } from './route-experiment.js';

const dayMs = 86400000;

export function demoAnalytics(now) {
  const today = Math.floor(now / dayMs) * dayMs;
  const events = [];
  for (let index = 0; index < 120; index++) {
    const actor = `synthetic-${index + 1}`;
    const age = 1 + (index * 17) % 46;
    const first = today - age * dayMs + 9 * 3600000;
    const record = (name, at, details = {}) => events.push({ actor, name, at, details });
    record('session_started', first);
    for (let offset = 0; offset <= age; offset++) {
      const active = offset === 0 || (index + offset) % 4 === 0 || (offset === 7 && index % 3 === 0);
      if (!active) continue;
      const time = Math.min(now - 600000, first + offset * dayMs);
      record('schedule_viewed', time + 1000);
      if ((index + offset) % 5 !== 0) record('lesson_opened', time + 25000);
      if ((index + offset) % 3 !== 0) record('campus_route_opened', time + 60000);
      if (index % 4 === 0 && offset % 3 === 0) {
        record('services_viewed', time + 120000);
        if (index % 12 !== 0) record('checkout_started', time + 150000);
        if (index % 16 === 0 && index % 12 !== 0) record('payment_approved', time + 180000, { amount: [80, 140, 320][index % 3] });
      }
    }
    const variant = index % 2 ? 'B' : 'A';
    const trial = { experiment: experimentId, variant };
    const exposed = first + 2000;
    record(experimentEvent.exposed, exposed, trial);
    if ((index * 19) % 100 < (variant === 'B' ? 50 : 40)) {
      record(experimentEvent.converted, exposed + 60000, trial);
    }
    if (index % 27 === 0) record(experimentEvent.wrongBuilding, exposed + 90000, trial);
    if (index % 3 === 0) {
      record('survey_response', Math.min(now - 20000, first + 2 * dayMs), {
        nps: 4 + (index / 3) % 7, csat: 2 + (index / 3) % 4, ces: 4 + (index / 3) % 4,
      });
    }
  }
  return { events, acquisitionSpend: 6200 };
}
