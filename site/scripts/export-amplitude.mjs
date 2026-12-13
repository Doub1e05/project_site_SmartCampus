import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const live = process.argv.includes('--send');
const statePath = fileURLToPath(new URL('../data/campus.sqlite', import.meta.url));
const key = process.env.SMARTCAMPUS_AMPLITUDE_KEY;
const region = process.env.SMARTCAMPUS_AMPLITUDE_REGION ?? 'eu';
const endpoints = {
  eu: 'https://api.eu.amplitude.com/2/httpapi',
  us: 'https://api2.amplitude.com/2/httpapi',
};
if (!Object.hasOwn(endpoints, region)) throw new Error('Choose SMARTCAMPUS_AMPLITUDE_REGION=eu or us.');
if (live && !key) throw new Error('Set SMARTCAMPUS_AMPLITUDE_KEY before sending.');
const db = new DatabaseSync(statePath, { readOnly: true });
const since = Date.now() - 86400000;
const rows = db.prepare('SELECT id,actor,name,at,details FROM analytics_events WHERE at >= ? ORDER BY at').all(since);
db.close();
const events = rows.map(row => ({
  event_type: row.name, user_id: row.actor, time: row.at,
  insert_id: row.id, event_properties: JSON.parse(row.details),
}));
console.log(`${events.length} analytics events in the last 24 hours. Region: ${region}. ${live ? 'Sending.' : 'Dry run.'}`);
if (live) {
  for (let offset = 0; offset < events.length; offset += 500) {
    const chunk = events.slice(offset, offset + 500);
    const response = await fetch(endpoints[region], {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: key, events: chunk }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`Amplitude rejected the batch with HTTP ${response.status}.`);
    const result = await response.json();
    if (result.events_ingested !== chunk.length) throw new Error('Amplitude reported an unexpected ingestion count.');
  }
}
