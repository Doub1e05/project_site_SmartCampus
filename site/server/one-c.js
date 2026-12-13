import { campusDate } from './demo-source.js';
import { createOneCStub, OneCUnavailable } from './one-c-fixtures.js';

export function openOneC({ gateway = createOneCStub(), today = campusDate, now = () => new Date() } = {}) {
  let settings = { available: true, scenario: 'transfer' };
  let snapshot = null;
  let lastAttemptAt = null;
  let lastError = null;

  function refresh() {
    const day = today();
    lastAttemptAt = now().toISOString();
    try {
      const incoming = gateway.read(day);
      snapshot = { ...incoming, today: day, updatedAt: lastAttemptAt };
      lastError = null;
    } catch (error) {
      if (!(error instanceof OneCUnavailable)) throw error;
      lastError = error.message;
      throw error;
    }
  }

  function load() {
    const day = today();
    if (settings.available && snapshot?.today !== day && !lastError) {
      try { refresh(); } catch (error) { if (!(error instanceof OneCUnavailable)) throw error; }
    }
    return {
      today: day,
      lessons: snapshot?.lessons ?? [],
      version: snapshot?.version ?? null,
      updatedAt: snapshot?.updatedAt ?? null,
      source: { name: '1С:Университет', mode: 'stub', available: settings.available && !lastError },
    };
  }

  return {
    load,
    refresh,
    grades(studentId) {
      load();
      return snapshot?.grades.get(studentId) ?? [];
    },
    configure(next) {
      gateway.configure(next);
      settings = next;
    },
    status() {
      const { source, version, updatedAt, lessons } = load();
      return {
        ...source, configuredAvailable: settings.available, scenario: settings.scenario,
        version, updatedAt, lastAttemptAt, lastError, lessons: lessons.length,
      };
    },
  };
}
