const shapes = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M16 3v4M8 3v4M3 10h18m-13 5h2m4 0h2"/>',
  book: '<path d="M12 7c-2-2-5-3-9-2v14c4-1 7 0 9 2 2-2 5-3 9-2V5c-4-1-7 0-9 2Zm0 0v14"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15"/>',
  pin: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  qr: '<path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0v3h3m0-3h4v3m-7 3h3m4-1v2m-14-14h.01m11 0h.01M7 17h.01"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 8-3 8-3 9h18c0-1-3-1-3-9m-8 12a2 2 0 0 0 4 0"/>',
  space: '<path d="M4 20v-9a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9M2 14h20v4H2zm5-5V5m10 4V5m-10 0h10"/>',
  event: '<path d="m12 2 2.8 6.7L22 12l-7.2 3.3L12 22l-2.8-6.7L2 12l7.2-3.3L12 2Z"/>',
  wallet: '<rect x="3" y="6" width="18" height="14" rx="3"/><path d="m4 6 12-3v3m5 5h-5a2 2 0 0 0 0 4h5m-5-2h.01"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 10a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1-1.5 2m0 3h.01"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  chevronRight: '<path d="m9 6 6 6-6 6"/>',
  chevronLeft: '<path d="m15 6-6 6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 4v2"/>',
  shield: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5m-4.1-3a7.5 7.5 0 0 1 12.5-2.7L20 12m-16 0 2.6 5.7A7.5 7.5 0 0 0 19.1 15"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  alert: '<path d="M10.3 4.5 2.8 18A1.4 1.4 0 0 0 4 20h16a1.4 1.4 0 0 0 1.2-2L13.7 4.5a2 2 0 0 0-3.4 0ZM12 9v4m0 3h.01"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  settings: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="9" cy="18" r="2" fill="currentColor"/>',
  door: '<path d="M10 17l5-5-5-5m5 5H3m11-8h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5"/>',
  food: '<path d="M3 3v5a3 3 0 0 0 6 0V3M6 3v18m13 0V3c-3 2-4 5-4 9h4"/>',
  coffee: '<path d="M3 7h15v6a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zm15 1h2a2 2 0 0 1 0 4h-2M3 21h17M8 3v1m5-1v1"/>',
  route: '<circle cx="6" cy="17" r="2.5"/><circle cx="18" cy="7" r="2.5"/><path d="M8.5 17H17a2.5 2.5 0 1 0 0-5H7a2.5 2.5 0 0 1 0-5h8.5"/>',
  building: '<path d="M3 21h18M5 21V8l7-5 7 5v13m-10 0v-5h6v5M9 10h.01m6 0h.01"/>',
  switch: '<path d="M4 7h15m-4-4 4 4-4 4m5 6H5m4-4-4 4 4 4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
};
export const icon = (name, className = '') => `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[name] ?? ''}</svg>`;

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = value => String(value ?? '').replace(/[&<>"']/g, char => entities[char]);
export const initials = name => name.split(' ').map(word => word[0]).slice(0, 2).join('');
export const url = (page, id) => `#${page}${id ? '/' + encodeURIComponent(id) : ''}`;
export const roleName = { student: 'Студент', teacher: 'Преподаватель', admin: 'Администратор' };
export const categoryName = { schedule: 'Учёба', grades: 'Оценки', news: 'Новости', events: 'События' };
export const ticketName = { open: 'Принято', review: 'В работе', done: 'Решено' };
export const formatDay = (day, options = { day: 'numeric', month: 'long' }) => day
  ? new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', ...options }).format(new Date(day + 'T12:00:00Z'))
  : '';
export const timeAt = value => value ? new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Moscow' }).format(new Date(value)) : '—';
export const stamp = value => value ? new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Moscow' }).format(new Date(value)) : '—';
export const money = value => new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(value);
export const addDays = (day, amount) => new Date(Date.parse(day + 'T12:00Z') + amount * 86400000).toISOString().slice(0, 10);
export const building = (data, id) => data.buildings.find(item => item.id === id);
export const location = (data, place) => {
  const b = building(data, place.buildingId);
  return `${b ? 'Корпус ' + b.code : 'Корпус ' + place.buildingId} · ауд. ${place.room}`;
};
export const capsule = (label, type = 'neutral') => `<span class="pill ${type}">${esc(label)}</span>`;
export const tileIcon = (name, tone = 'lilac') => `<span class="tile-icon ${tone}">${icon(name)}</span>`;
export const empty = (name, heading, note) => `<div class="empty">${tileIcon(name)}<strong>${esc(heading)}</strong><p>${esc(note)}</p></div>`;
export const heading = (title, sub, actions = '') => `<div class="page-heading"><div><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div>${actions}</div>`;
export const section = (title, href, label) => `<div class="section-head"><h2>${esc(title)}</h2>${href ? `<a class="text-link" href="${href}">${esc(label)}</a>` : ''}</div>`;
export const button = (label, attributes, type = 'primary', glyph = '') => `<button class="btn ${type}" ${attributes}>${glyph ? icon(glyph) : ''}${esc(label)}</button>`;
export const link = (label, href, type = 'primary', glyph = '') => `<a class="btn ${type}" href="${href}">${glyph ? icon(glyph) : ''}${esc(label)}</a>`;
export const smallButton = (glyph, label, attributes) => `<button type="button" class="icon-button" aria-label="${esc(label)}" title="${esc(label)}" ${attributes}>${icon(glyph)}</button>`;

export const mainNav = [
  ['home', 'Мой кампус', 'home'], ['schedule', 'Расписание', 'calendar'],
  ['grades', 'Зачётная книжка', 'book', 'student'], ['map', 'Карта кампуса', 'map'],
];
export const campusNav = [
  ['pass', 'Электронный пропуск', 'qr', 'student'], ['booking', 'Бронирование', 'space'],
  ['events', 'События', 'event'], ['services', 'Сервисы и оплата', 'wallet'],
];
export const otherNav = [
  ['notifications', 'Уведомления', 'bell'], ['profile', 'Профиль', 'user'],
  ['help', 'Поддержка', 'help'], ['admin', 'Управление', 'shield', 'admin'],
];
export const navigation = [...mainNav, ...campusNav, ...otherNav];
