import { createHash } from 'node:crypto';

export const experimentId = 'route-cta-v1';
export const attributionWindow = 24 * 3600000;
export const experimentEvent = Object.freeze({
  exposed: 'route_cta_exposed',
  converted: 'route_cta_converted',
  wrongBuilding: 'route_cta_wrong_building',
});

export function routeVariant(actorId) {
  const hash = createHash('sha256').update(experimentId + ':' + actorId).digest();
  return hash[0] % 2 === 0 ? 'A' : 'B';
}

export function summarizeRouteExperiment(rows, now) {
  const from = now - 30 * attributionWindow;
  const people = new Map();
  for (const row of rows.filter(row => row.details.experiment === experimentId && row.at <= now).toSorted((a, b) => a.at - b.at)) {
    if (row.name === experimentEvent.exposed && !people.has(row.actor)) {
      if (!['A', 'B'].includes(row.details.variant)) continue;
      people.set(row.actor, { first: row.at, variant: row.details.variant, converted: false, wrongBuilding: false });
    }
    const person = people.get(row.actor);
    if (!person || row.details.variant !== person.variant || row.at - person.first > attributionWindow) continue;
    if (row.name === experimentEvent.converted) person.converted = true;
    if (row.name === experimentEvent.wrongBuilding) person.wrongBuilding = true;
  }
  return {
    id: experimentId,
    groups: ['A', 'B'].map(variant => {
      const exposed = [...people.values()].filter(person => person.variant === variant && person.first >= from);
      const mature = exposed.filter(person => person.first + attributionWindow <= now);
      const converted = mature.filter(person => person.converted).length;
      return {
        variant, exposed: exposed.length, eligible: mature.length, converted,
        rate: mature.length ? converted / mature.length : null,
        wrongBuilding: mature.filter(person => person.wrongBuilding).length,
      };
    }),
  };
}
