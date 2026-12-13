import { api, clearOffline, readOffline, saveOffline } from './lib/client.js';
import { paintQr } from './lib/qr.js';
import { button, campusNav, empty, esc, heading, icon, initials, mainNav, money, navigation, otherNav, roleName, smallButton, url } from './lib/ui.js';
import { gradesView, homeView, scheduleView } from './views/study.js';
import { bookingView, eventsView, mapView, matchBuildings, passView, servicesView } from './views/campus.js';
import { adminView, audienceName, directoryResults, helpView, loginView, notificationsView, profileView } from './views/account.js';

const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#toast');
const state = { data: null, accounts: [], mobileMenu: false, category: '', offline: false };
let toastTimer;
let dialogAction;
let passTimer;
let viewLoad = 0;
let lastFocus;
const delivered = new Set();

function route() {
  const [page, id, context] = window.location.hash.slice(1).split('/');
  try {
    return { page: page || 'home', id: id && decodeURIComponent(id), context: page === 'map' && context ? decodeURIComponent(context) : undefined };
  } catch {
    return { page: 'home' };
  }
}
function go(hash) {
  if (window.location.hash === hash) render();
  else window.location.hash = hash;
}
function showToast(message, error = false) {
  toast.textContent = message;
  toast.classList.toggle('is-error', error);
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 4800);
}
function openDialog(title, body, onSubmit) {
  lastFocus = document.activeElement;
  dialogAction = onSubmit;
  dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${esc(title)}</h2>${smallButton('close', 'Закрыть', 'data-action="dialog-close"')}</div>${body}`;
  if (!dialog.open) dialog.showModal();
}
dialog.addEventListener('close', () => {
  dialogAction = null;
  if (lastFocus?.isConnected) lastFocus.focus();
});

function navLinks(items, page, role) {
  return items.filter(([, , , access]) => !access || access === role).map(([key, title, glyph]) =>
    `<a href="#${key}" ${key === page ? 'aria-current="page"' : ''}>${icon(glyph)}<span>${title}</span></a>`).join('');
}

function shell(content, page) {
  const { profile, notifications, schedule } = state.data;
  const unread = notifications.filter(item => !item.read).length;
  const pageName = navigation.find(([key]) => key === page)?.[1] ?? 'SmartCampus';
  const footerText = schedule.source?.available === false ? 'Заглушка 1С недоступна' : 'Учебный стенд · 1С:Университет';
  return `<div class="layout ${state.mobileMenu ? 'mobile-open' : ''}">
    <aside id="sidebar" class="sidebar">
      <a class="brand" href="#home"><img src="/assets/mark.svg" alt="" width="39" height="39"><span>smartcampus<small>Твой университет онлайн</small></span></a>
      <a class="university-link" href="#map">${icon('building')}<span><strong>Мой университет</strong><small>Карта и корпуса</small></span>${icon('chevronRight', 'row-chevron')}</a>
      <nav class="site-nav" aria-label="Основная навигация">
        <p>Пространство</p>${navLinks([...mainNav, ...campusNav.filter(([key]) => key !== 'pass' && key !== 'services')], page, profile.role)}
        <div class="sidebar-tools">${navLinks(campusNav.filter(([key]) => key === 'services'), page, profile.role)}
        ${navLinks(otherNav.filter(([key]) => key === 'admin'), page, profile.role)}</div>
      </nav>
      <div class="sidebar-footer"><a class="sidebar-idea" href="#help">${icon('event')}<span><strong>Есть идея для кампуса?</strong><small>Напиши в поддержку</small></span></a><a href="#help" ${page === 'help' ? 'aria-current="page"' : ''}>${icon('help')} Помощь и поддержка</a>
      <a class="sidebar-profile" href="#profile"><span class="avatar">${esc(initials(profile.name))}</span><span class="user-name"><strong>${esc(profile.name)}</strong><small>${esc(profile.group)}</small></span>${icon('settings', 'row-chevron')}</a></div>
    </aside>
    ${state.mobileMenu ? '<button class="nav-overlay" aria-label="Закрыть меню" data-action="menu"></button>' : ''}
    <div class="workspace">
      <header class="topbar"><div class="topbar-left"><div class="menu-button">${smallButton('menu', 'Меню', `data-action="menu" aria-controls="sidebar" aria-expanded="${state.mobileMenu}"`)}</div><span class="topbar-crumb">Моё пространство ${icon('chevronRight')}</span><span class="topbar-title">${pageName}</span></div>
        <div class="topbar-actions"><button class="search-button" data-action="search" aria-label="Поиск по кампусу">${icon('search')}<span>Найти в кампусе</span><kbd aria-hidden="true"> / </kbd></button>
        <a class="icon-button notification-button" aria-label="Уведомления${unread ? ', новых: ' + unread : ''}" href="#notifications">${icon('bell')}${unread ? '<i></i>' : ''}</a>
        <a class="user-link" href="#profile" aria-label="Профиль ${esc(profile.name)}"><span class="avatar">${esc(initials(profile.name))}</span></a></div>
      </header>
      <main class="content" id="main" tabindex="-1">${state.offline && !['schedule', 'home'].includes(page) ? '<p class="banner warning">Нет соединения. Доступны сохранённое расписание и схема кампуса.</p>' : ''}${content}</main>
      <footer class="workspace-footer"><span>${icon(schedule.source?.available === false ? 'alert' : 'shield')}${footerText}</span><span>SmartCampus</span></footer>
    </div>
  </div>`;
}

function render() {
  if (!state.data) {
    document.title = 'Вход · SmartCampus';
    app.innerHTML = loginView(state.accounts, state.loginError);
    return;
  }
  clearTimeout(passTimer);
  const { page, id, context } = route();
  const data = state.data;
  const actions = {
    home: () => homeView(data, state),
    schedule: () => scheduleView(data, state, id),
    grades: () => state.offline
      ? gradesView(null, 'Оценки доступны при подключении к сети')
      : gradesView(state.grades, state.viewError),
    map: () => mapView(data, state, id, context),
    pass: () => passView(data, state),
    booking: () => bookingView(data, state),
    events: () => eventsView(data, id),
    services: () => servicesView(data, id),
    notifications: () => notificationsView(data, state, id),
    profile: () => profileView(data),
    help: () => helpView(data, id),
    admin: () => adminView(state.admin, id, state.viewError, state.analytics),
  };
  const nav = navigation.find(([key]) => key === page);
  const forbidden = nav?.[3] && nav[3] !== data.profile.role;
  const view = nav && !forbidden
    ? actions[page]()
    : heading('Раздел недоступен', '') + empty('help', forbidden ? 'Проверьте роль учётной записи' : 'Такого раздела нет', 'Выберите раздел в меню SmartCampus.');
  app.innerHTML = shell(view, page);
  document.title = `${nav?.[1] ?? 'SmartCampus'} · SmartCampus`;
  if (page === 'pass' && !forbidden) refreshPassTimer();
}

function refreshPassTimer() {
  if (!state.pass || state.pass.checked) return;
  const canvas = document.querySelector('#pass-qr');
  if (canvas) paintQr(canvas, state.pass.code);
  function tick() {
    const countdown = document.querySelector('#pass-seconds');
    if (!countdown) return;
    const remaining = Math.max(0, Math.ceil((state.pass.expires - Date.now()) / 1000));
    if (!remaining) return render();
    countdown.textContent = remaining;
    passTimer = setTimeout(tick, 250);
  }
  tick();
}
async function loadView() {
  const request = ++viewLoad;
  const { page, id } = route();
  const current = state.data;
  state.viewError = '';
  if (!current || state.offline) return;
  if (page === 'grades' && current.profile.role === 'student' && !state.grades) {
    try {
      const result = await api('/grades');
      if (request === viewLoad) state.grades = result;
    } catch (error) {
      if (request === viewLoad) state.viewError = error.message;
    }
  } else if (page === 'admin' && current.profile.role === 'admin') {
    try {
      const analyticsRequest = id === 'analytics' ? api('/admin/analytics/' + (state.analyticsMode ?? 'demo')) : null;
      const [result, analytics] = await Promise.all([api('/admin/overview'), analyticsRequest]);
      if (request === viewLoad) {
        state.admin = result;
        state.analytics = analytics;
      }
    } catch (error) {
      if (request === viewLoad) state.viewError = error.message;
    }
  } else {
    return;
  }
  if (request === viewLoad) render();
}
async function refresh() {
  try {
    state.data = await api('/dashboard');
    state.offline = false;
    saveOffline(state.data);
  } catch (error) {
    if (error.status === 401) {
      clearOffline();
      state.data = null;
      state.grades = null;
      state.admin = null;
    state.analytics = null;
      state.pass = null;
    } else {
      state.offline = true;
      state.data = readOffline();
      if (!state.data) state.loginError = 'Связи с сервером нет, сохранённое расписание пока недоступно.';
    }
    throw error;
  }
}
async function loadAccounts() {
  try {
    state.accounts = await api('/accounts');
  } catch {
    state.loginError = 'Сервер SmartCampus недоступен.';
  }
}
async function login(account, keepRoute = false) {
  await api('/session', 'POST', { account });
  sessionStorage.setItem('smartcampus:visited', 'yes');
  state.loginError = '';
  state.day = null;
  state.homeDay = null;
  state.group = '';
  state.space = null;
  state.spaceKind = '';
  state.bookingDay = null;
  state.pass = null;
  state.admin = null;
  state.analytics = null;
  state.grades = null;
  delivered.clear();
  await refresh();
  if (!keepRoute) window.location.hash = '#home';
}
async function logout() {
  await api('/session', 'DELETE');
  sessionStorage.setItem('smartcampus:visited', 'yes');
  clearOffline();
  state.data = null;
  state.grades = null;
  state.admin = null;
  state.analytics = null;
  state.pass = null;
  state.mobileMenu = false;
  history.replaceState(null, '', '/');
  await loadAccounts();
}
async function mutate(path, method, data, message) {
  const result = await api(path, method, data);
  await refresh();
  if (message) showToast(typeof message === 'function' ? message(result) : message);
  return result;
}
function searchResults(query) {
  const input = query.trim().toLowerCase();
  const matches = [
    ...navigation.filter(([, name, , role]) => (!role || role === state.data.profile.role) && name.toLowerCase().includes(input))
      .map(([key, name, glyph]) => ({ name, glyph, href: url(key), hint: '' })),
    ...matchBuildings(state.data, input).map(item => ({ name: item.name, hint: 'Корпус ' + item.code, href: url('map', item.id), glyph: 'map' })),
    ...new Map((input ? state.data.schedule.lessons.filter(item => item.title.toLowerCase().includes(input)).toReversed() : []).map(item =>
      [item.title, { name: item.title, hint: item.start, href: url('schedule', item.id), glyph: 'calendar' }])).values(),
  ].slice(0, 9);
  return matches.length ? matches.map(item => `<a href="${item.href}" class="search-result">${icon(item.glyph)}<span>${esc(item.name)}</span><small>${esc(item.hint)}</small></a>`).join('') : '<p class="muted">Совпадений нет.</p>';
}

const commands = {
  menu() {
    state.mobileMenu = !state.mobileMenu;
    render();
    document.querySelector(state.mobileMenu ? '.site-nav a' : '.menu-button button')?.focus();
    return false;
  },
  reload() { window.location.reload(); },
  login: item => login(item.dataset.id),
  logout,
  search() {
    openDialog('Поиск по кампусу', `<label class="sr-only" for="global-search">Раздел, предмет или аудитория</label><input id="global-search" type="search" placeholder="Раздел, предмет или аудитория" autocomplete="off" autofocus><div id="global-results" class="search-results">${searchResults('')}</div>`);
    document.querySelector('#global-search').focus();
    return false;
  },
  'dialog-close'() { dialog.close(); return false; },
  async sync() {
    try {
      await api('/schedule/sync', 'POST');
    } catch (error) {
      if (error.status === 503) {
        await refresh();
        await loadView();
        render();
      }
      throw error;
    }
    state.grades = null;
    await refresh();
    await loadView();
    showToast('Данные из заглушки 1С обновлены');
  },
  day(item) { state.day = item.dataset.value; go('#schedule'); },
  'home-day'(item) {
    state.homeDay = item.dataset.value;
    render();
    document.querySelector('.today-card [aria-pressed="true"]')?.focus();
    return false;
  },
  'map-route'() {
    state.routeMap = !state.routeMap;
    if (state.routeMap) {
      const { id, context } = route();
      track({ action: 'route', building: id ?? state.data.buildings[0]?.id, lesson: context });
    }
  },
  async 'analytics-mode'(item) {
    state.analyticsMode = item.dataset.value;
    await loadView();
  },
  'space-filter'(item) { state.spaceKind = item.dataset.id; state.space = null; },
  space(item) {
    state.space = item.dataset.id;
    render();
    document.querySelector('#booking-day')?.focus();
    return false;
  },
  'notice-filter'(item) { state.category = item.dataset.id; },
  'read-all'() { return mutate('/notifications/read', 'POST', { id: '*' }, 'Все уведомления отмечены прочитанными'); },
  async 'pass-issue'() { state.pass = await api('/pass', 'POST'); },
  async 'pass-check'() {
    const result = await api('/pass/validate', 'POST', { code: state.pass.code });
    state.pass.checked = result.reason;
    showToast(result.reason, !result.accepted);
  },
  'event-register'(item) {
    const active = item.dataset.registered === 'true';
    return mutate('/events/register', active ? 'DELETE' : 'POST', { id: item.dataset.id }, active ? 'Запись отменена' : 'Вы записаны на событие');
  },
  'booking-cancel'(item) {
    const id = item.dataset.id;
    openDialog('Отменить бронирование?', `<p>Интервал снова станет доступен другим участникам кампуса.</p><form id="dialog-form" class="actions">${button('Отменить бронь', 'type="submit"')}${button('Оставить бронь', 'type="button" data-action="dialog-close"', 'secondary')}</form>`,
      () => mutate('/bookings', 'DELETE', { id }, 'Бронирование отменено'));
    return false;
  },
  checkout(item) {
    const product = state.data.products.find(value => value.id === item.dataset.id);
    if (!product) return false;
    const key = crypto.randomUUID();
    track({ action: 'checkout', product: product.id });
    openDialog('Демооплата', `<div class="service-summary"><strong>${esc(product.title)}</strong><strong>${money(product.price)}</strong></div><p>Учебная операция без списания денег. Выберите ответ платёжного партнёра.</p>
      <form id="dialog-form"><label class="field">Результат<select name="outcome"><option value="approved">Подтвердить оплату</option><option value="declined">Имитировать отказ</option></select></label>${button('Провести операцию', 'type="submit"')}</form>`,
      values => mutate('/payments', 'POST', { product: product.id, key, outcome: values.outcome }, result => result.status === 'approved' ? 'Демооплата подтверждена' : 'Оплата отклонена. Подробности доступны в поддержке.'));
    return false;
  },
};

const forms = {
  async 'preferences-form'(values, form) {
    const prefs = Object.fromEntries([...form.querySelectorAll('input[type="checkbox"]')].map(input => [input.name, input.checked]));
    prefs.frequency = values.frequency;
    if (prefs.browser && 'Notification' in window) {
      prefs.browser = await Notification.requestPermission() === 'granted';
      if (!prefs.browser) showToast('Браузер не разрешил оповещения');
    } else if (prefs.browser) {
      prefs.browser = false;
      showToast('Браузер не поддерживает оповещения');
    }
    for (const notice of state.data.notifications) delivered.add(notice.id);
    await mutate('/preferences', 'PATCH', prefs, 'Настройки сохранены');
  },
  async 'feedback-form'(values) {
    const { recorded } = await api('/analytics/feedback', 'POST', {
      nps: Number(values.nps), csat: Number(values.csat), ces: Number(values.ces),
    });
    showToast(recorded ? 'Оценка сохранена' : 'Новая оценка пока недоступна');
  },
  'directory-form': values => mutate('/directory', 'PATCH', { listed: values.listed === 'on' }, 'Настройка видимости сохранена'),
  async 'booking-form'(values) {
    try {
      await mutate('/bookings', 'POST', values, result => `Бронь подтверждена · ${result.id}`);
    } catch (error) {
      if (error.status === 409) {
        await refresh();
        render();
      }
      throw error;
    }
  },
  async 'ticket-form'(values) {
    const result = await mutate('/tickets', 'POST', values, item => `Обращение принято · ${item.id}`);
    go(url('help', result.id));
  },
  'announcement-form'(values) {
    openDialog('Предпросмотр объявления', `<p class="muted">Аудитория · ${esc(audienceName[values.audience])}</p><h3>${esc(values.title)}</h3><p class="pre-wrap">${esc(values.text)}</p><form id="dialog-form">${button('Опубликовать', 'type="submit"')}</form>`,
      async () => { await mutate('/admin/announcements', 'POST', values, 'Объявление опубликовано'); await loadView(); });
    return false;
  },
  async 'account-form'(values) {
    await mutate('/admin/accounts', 'PATCH', { ...values, blocked: values.blocked === 'on' }, 'Учётная запись обновлена');
    await loadView();
  },
  async 'one-c-form'(values) {
    await mutate('/admin/one-c', 'PATCH', { scenario: values.scenario, available: values.available === 'on' }, 'Настройки заглушки сохранены');
    await loadView();
  },
  async 'ticket-status-form'(values) {
    await mutate('/admin/tickets', 'PATCH', values, 'Статус обращения обновлён');
    await loadView();
  },
  async 'dialog-form'(values) {
    await dialogAction?.(values);
    dialog.close();
  },
};

async function run(control, action, continueRendering) {
  if (control?.disabled) return;
  if (control) control.disabled = true;
  try {
    const result = await action();
    if (result !== false && continueRendering) render();
  } catch (error) {
    if (error.status === 401 && state.data) {
      try { await refresh(); } catch { await loadAccounts(); }
      render();
    }
    showToast(error.message, true);
  } finally {
    if (control) control.disabled = false;
  }
}

document.addEventListener('click', event => {
  if (event.target.closest('.skip')) {
    event.preventDefault();
    document.querySelector('#main')?.focus();
    return;
  }
  const action = event.target.closest('[data-action]');
  if (action) {
    const command = commands[action.dataset.action];
    if (command) {
      event.preventDefault();
      void run(action, () => command(action), true);
    }
    return;
  }
  const item = event.target.closest('a[data-notice]');
  if (item) void api('/notifications/read', 'POST', { id: item.dataset.notice }).then(() => {
    const notice = state.data?.notifications.find(notice => notice.id === item.dataset.notice);
    if (notice) {
      notice.read = true;
      const bell = document.querySelector('.notification-button');
      const count = state.data.notifications.filter(value => !value.read).length;
      bell?.setAttribute('aria-label', count ? `Уведомления, новых: ${count}` : 'Уведомления');
      if (!count) bell?.querySelector('i')?.remove();
    }
  }).catch(() => {});
  if (event.target.closest('dialog a[href^="#"]')) dialog.close();
  if (state.mobileMenu && event.target.closest('.sidebar a')) {
    state.mobileMenu = false;
    render();
  }
});
document.addEventListener('submit', event => {
  const form = event.target;
  const handler = forms[form.id] ?? [...form.classList].map(name => forms[name]).find(Boolean);
  if (!handler) return;
  event.preventDefault();
  const values = Object.fromEntries(new FormData(form));
  void run(event.submitter, () => handler(values, form), true);
});
document.addEventListener('input', event => {
  const { id, value } = event.target;
  if (id === 'global-search') document.querySelector('#global-results').innerHTML = searchResults(value);
  if (id === 'people-search') document.querySelector('#people-results').innerHTML = directoryResults(state.data, value);
  if (id === 'map-search') {
    const target = document.querySelector('#map-results');
    target.hidden = !value.trim();
    const lesson = route().context;
    const context = lesson ? '/' + encodeURIComponent(lesson) : '';
    target.innerHTML = matchBuildings(state.data, value).map(item => `<a class="search-result" href="${url('map', item.id) + context}">${icon('pin')}${esc(item.name)} · ${esc(item.code)}</a>`).join('') || '<p class="muted">Совпадений нет.</p>';
  }
});
document.addEventListener('change', event => {
  if (event.target.id === 'group-filter') {
    state.group = event.target.value;
    render();
    document.querySelector('#group-filter')?.focus();
  }
  if (event.target.id === 'booking-day' && event.target.reportValidity()) {
    state.bookingDay = event.target.value;
    render();
    document.querySelector('#booking-day')?.focus();
  }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && state.mobileMenu && !dialog.open) commands.menu();
  if (event.key === '/' && state.data && !dialog.open && !/^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) {
    event.preventDefault();
    commands.search();
  }
});
const trackedPages = new Set(['home', 'schedule', 'map', 'booking', 'events', 'grades', 'services']);
function track(event) {
  if (state.data && state.data.profile.role !== 'admin' && !state.offline) {
    void api('/analytics/events', 'POST', event).catch(() => {});
  }
}
function trackPage() {
  const { page, id } = route();
  if (trackedPages.has(page)) track({ action: 'view', page, id });
}

window.addEventListener('hashchange', () => {
  state.mobileMenu = false;
  state.routeMap = false;
  state.viewError = '';
  render();
  document.querySelector('#main')?.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  trackPage();
  void loadView();
});
window.addEventListener('offline', () => { state.offline = true; render(); });
window.addEventListener('online', () => { void run(null, refresh, true); });

async function notifyNew() {
  if (!state.data?.preferences.browser || !navigator.onLine || !('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const data = await api('/dashboard');
    const fresh = data.notifications.filter(item => !item.read && !delivered.has(item.id) && data.preferences[item.category]);
    if (!fresh.length) return;
    const key = 'smartcampus:digest:' + data.profile.id;
    if (data.preferences.frequency === 'daily') {
      if (localStorage.getItem(key) === data.schedule.today) return;
      localStorage.setItem(key, data.schedule.today);
    }
    const registration = await navigator.serviceWorker?.getRegistration();
    const messages = data.preferences.frequency === 'daily'
      ? [{ id: 'digest', title: 'SmartCampus · новые сообщения', text: `Непрочитанных сообщений по выбранным категориям: ${fresh.length}`, href: '#notifications' }]
      : fresh;
    for (const message of messages) {
      if (registration) await registration.showNotification(message.title, { body: message.text, tag: message.id, data: { href: message.href } });
      else new Notification(message.title, { body: message.text, tag: message.id });
    }
    for (const item of fresh) delivered.add(item.id);
  } catch {
    // The inbox stays available when the browser delivery channel fails.
  }
}

async function start() {
  try {
    await refresh();
  } catch (error) {
    if (error.status === 401 && !sessionStorage.getItem('smartcampus:visited')) {
      try { await login('anna', true); } catch { await loadAccounts(); }
    } else if (!state.data) {
      await loadAccounts();
    }
  }
  render();
  trackPage();
  void loadView();
  if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js').catch(() => {});
  setInterval(notifyNew, 30000);
}
void start();
