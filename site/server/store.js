import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { people } from './demo-source.js';

export function openStore(filename) {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, first TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('student','teacher','admin')),
      cohort TEXT NOT NULL, note TEXT NOT NULL, listed INTEGER NOT NULL,
      blocked INTEGER NOT NULL, prefs TEXT NOT NULL DEFAULT '{}'
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES profiles(id), expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS read_notices (
      owner TEXT REFERENCES profiles(id), notice TEXT, PRIMARY KEY(owner, notice)
    );
    CREATE TABLE IF NOT EXISTS regs (
      owner TEXT REFERENCES profiles(id), event TEXT, PRIMARY KEY(owner, event)
    );
    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES profiles(id),
      space TEXT NOT NULL, day TEXT NOT NULL, slot TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1
    );
    CREATE UNIQUE INDEX IF NOT EXISTS booking_slot ON bookings(space, day, slot) WHERE active = 1;
    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES profiles(id),
      product TEXT NOT NULL, price INTEGER NOT NULL, status TEXT NOT NULL, created TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS announcements (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL,
      audience TEXT NOT NULL, created TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS tickets (
      id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES profiles(id),
      lesson TEXT, version TEXT, body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', created TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS passes (
      code TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES profiles(id),
      expires INTEGER NOT NULL, status TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS analytics_config (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS analytics_events (
      id TEXT PRIMARY KEY, actor TEXT NOT NULL, name TEXT NOT NULL, at INTEGER NOT NULL, details TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS analytics_event_time ON analytics_events(at);
    CREATE TABLE IF NOT EXISTS audit (
      seq INTEGER PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL, ref TEXT, created TEXT NOT NULL
    );
  `);
  const seed = db.prepare('INSERT OR IGNORE INTO profiles(id,name,first,role,cohort,note,listed,blocked) VALUES (?,?,?,?,?,?,?,?)');
  for (const p of people) seed.run(p.id, p.name, p.first, p.role, p.group, p.note, p.listed ?? 0, p.blocked ?? 0);
  return {
    one: (sql, ...args) => db.prepare(sql).get(...args),
    all: (sql, ...args) => db.prepare(sql).all(...args),
    run: (sql, ...args) => db.prepare(sql).run(...args),
    close: () => db.close(),
    atomic(work) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const value = work();
        db.exec('COMMIT');
        return value;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
}
