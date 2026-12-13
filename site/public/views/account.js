import { analyticsView, feedbackForm } from './analytics.js';
import { button, capsule, categoryName, empty, esc, heading, icon, initials, link, roleName, section, stamp, ticketName, tileIcon, url } from '../lib/ui.js';

const categoryIcon = { schedule: 'calendar', grades: 'book', news: 'bell', events: 'event' };
const categoryTheme = { schedule: 'peach', grades: 'teal', news: 'lilac', events: 'blue' };

export function notificationsView(data, state, id) {
  const unread = data.notifications.filter(item => !item.read).length;
  const tabs = `<nav class="tabs" aria-label="Уведомления"><a href="#notifications" class="${id !== 'settings' ? 'active' : ''}">Входящие${unread ? ` <span>${unread}</span>` : ''}</a><a href="#notifications/settings" class="${id === 'settings' ? 'active' : ''}">Настройки</a></nav>`;
  const header = heading('Уведомления', 'Переносы занятий, оценки и новости кампуса.');
  const prefs = data.preferences;
  if (id === 'settings') {
    return header + tabs + `<form id="preferences-form" class="card detail-card"><h2>Оповещения в браузере</h2><p class="muted">Категории применяются к оповещениям, пока открыт SmartCampus. Все сообщения остаются во входящих.</p>
      ${Object.entries(categoryName).map(([key, title]) => `<label class="pref-row">${tileIcon(categoryIcon[key], categoryTheme[key])}<span>${esc(title)}</span><input type="checkbox" class="toggle" name="${key}" ${prefs[key] ? 'checked' : ''}></label>`).join('')}
      <label class="pref-row">${tileIcon('bell')}<span>Включить оповещения браузера</span><input type="checkbox" class="toggle" name="browser" ${prefs.browser ? 'checked' : ''}></label>
      <label class="field compact">Частота<select name="frequency"><option value="instant" ${prefs.frequency === 'instant' ? 'selected' : ''}>Сразу</option><option value="daily" ${prefs.frequency === 'daily' ? 'selected' : ''}>Раз в день</option></select></label>
      ${button('Сохранить настройки', 'type="submit"')}</form>`;
  }
  const visible = data.notifications.filter(item => !state.category || item.category === state.category);
  return header + tabs + `<div class="filter-row">${[['', 'Все'], ...Object.entries(categoryName)].map(([key, label]) => `<button class="filter-chip ${state.category === key ? 'active' : ''}" aria-pressed="${state.category === key}" data-action="notice-filter" data-id="${key}">${esc(label)}</button>`).join('')}
      ${unread ? button('Прочитать все', 'data-action="read-all"', 'quiet', 'check') : ''}</div>
    <section class="card notice-list">${visible.length ? visible.map(item => `<a class="resource-row notice ${item.read ? '' : 'unread'}" href="${esc(item.href)}" data-notice="${esc(item.id)}">
      ${tileIcon(categoryIcon[item.category], categoryTheme[item.category])}<span><small>${esc(categoryName[item.category])} · ${stamp(item.date)}${item.read ? '' : ' · Новое'}</small><strong>${esc(item.title)}</strong><small>${esc(item.text)}</small></span>${icon('chevronRight', 'row-chevron')}
    </a>`).join('') : empty('bell', 'Здесь пока пусто', 'Сообщения появятся при обновлении кампусных данных.')}</section>`;
}

export function profileView(data) {
  const person = data.profile;
  return `${heading('Профиль', 'Учётная запись SmartCampus.')}
    <section class="card detail-card profile-card"><div class="avatar large">${esc(initials(person.name))}</div><div><h2>${esc(person.name)}</h2><p>${esc(roleName[person.role])} · ${esc(person.group)} · ${esc(person.note)}</p>${capsule('Демонстрационная учётная запись', 'lilac')}</div></section>
    ${person.role === 'student' ? `<section class="card detail-card"><h2>Одногруппники</h2><p class="muted">В каталоге отображаются профили студентов, включивших видимость.</p>
      <form id="directory-form"><label class="pref-row"><span>Показывать мой профиль в каталоге</span><input type="checkbox" name="listed" class="toggle" ${person.listed ? 'checked' : ''}></label>${button('Сохранить', 'type="submit"', 'secondary')}</form>
      <label class="field compact">Поиск по имени или группе<input id="people-search" type="search" placeholder="Имя или группа"></label>
      <div id="people-results">${directoryResults(data, '')}</div></section>` : ''}
    ${person.role !== 'admin' ? feedbackForm() : ''}
    <div class="actions">${link('Настройки уведомлений', '#notifications/settings', 'secondary', 'settings')}${button('Сменить учётную запись', 'data-action="logout"', 'quiet', 'door')}</div>`;
}

export function directoryResults(data, search) {
  const term = search.trim().toLowerCase();
  const matches = data.directory.filter(item => item.group === data.profile.group && [item.name, item.group].some(value => value.toLowerCase().includes(term)));
  return matches.length ? matches.map(item => `<div class="person-row"><span class="avatar">${esc(initials(item.name))}</span><span><strong>${esc(item.name)}</strong><small>${esc(item.group)}</small></span></div>`).join('') : '<p class="muted">В вашей группе нет подходящих открытых профилей.</p>';
}

export function helpView(data, id) {
  const lesson = data.schedule.lessons.find(item => item.id === id);
  const ownTicket = data.tickets.find(item => item.id === id);
  return `${heading('Поддержка', 'Сообщите о расхождении в расписании или задайте вопрос.')}
    <div class="content-grid">
      <section class="card detail-card"><h2>Новое обращение</h2>
      ${lesson ? `<div class="banner pale">${icon('calendar')}<div><strong>${esc(lesson.title)}</strong><p>ID ${esc(lesson.id)} · версия ${esc(data.schedule.version)}</p></div></div>` : ''}
      <form id="ticket-form">${lesson ? `<input type="hidden" name="lesson" value="${esc(lesson.id)}"><input type="hidden" name="version" value="${esc(data.schedule.version)}">` : ''}
        <label class="field">Описание<textarea name="text" rows="5" maxlength="900" required placeholder="Расскажите, что произошло"></textarea></label>
        <p class="muted fine">Укажите детали ситуации. Оценки, пароли и коды пропусков в обращении не нужны.</p>
        ${button('Отправить обращение', 'type="submit"', 'primary')}
      </form></section>
      <section><div class="section-head"><h2>Мои обращения</h2></div>
        <div class="card">${data.tickets.length ? data.tickets.map(item => `<a class="resource-row" href="${url('help', item.id)}"><span><strong>${esc(item.id)}</strong><small>${stamp(item.created)}</small></span>${capsule(ticketName[item.status], item.status === 'done' ? 'green' : 'lilac')}</a>`).join('') : empty('help', 'Обращений пока нет', 'Здесь можно будет проверить статус отправки.')}</div>
        ${ownTicket ? `<div class="card detail-card"><h2>${esc(ownTicket.id)}</h2><p>${esc(ownTicket.body)}</p>${capsule(ticketName[ownTicket.status], 'lilac')}</div>` : ''}
      </section>
    </div>`;
}

export const audienceName = { all: 'Весь кампус', student: 'Студенты', teacher: 'Преподаватели' };

export function adminView(admin, id, status, analytics) {
  const top = heading('Управление кампусом', 'Объявления, учётные записи, поддержка и состояние сервиса.');
  const page = id ?? 'news';
  const tabs = `<nav class="tabs" aria-label="Управление">${[['news', 'Объявления'], ['people', 'Пользователи'], ['tickets', 'Обращения'], ['one-c', '1С:Университет'], ['analytics', 'Аналитика'], ['health', 'Состояние и журнал']].map(([key, label]) => `<a class="${page === key ? 'active' : ''}" href="${url('admin', key)}">${label}</a>`).join('')}</nav>`;
  if (!admin) return top + tabs + empty('shield', status || 'Загружаем панель…', '');
  const pages = {
    news: () => `<form id="announcement-form" class="card detail-card"><h2>Новое объявление</h2><label class="field">Заголовок<input name="title" maxlength="100" required></label><label class="field">Текст<textarea name="text" rows="5" maxlength="800" required></textarea></label><label class="field compact">Аудитория<select name="audience">${Object.entries(audienceName).map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}</select></label>${button('Предпросмотр', 'type="submit"', 'primary')}</form>`,
    people: () => `<section class="card">${admin.people.map(person => `<form class="resource-row admin-form account-form"><input type="hidden" name="id" value="${esc(person.id)}">${tileIcon('user')}<strong>${esc(person.name)}</strong>
      ${person.role === 'admin' ? capsule('Администратор', 'lilac') : `<select name="role" aria-label="Роль ${esc(person.name)}">${['student', 'teacher'].map(role => `<option value="${role}" ${role === person.role ? 'selected' : ''}>${roleName[role]}</option>`).join('')}</select>
      <label class="check-line"><input type="checkbox" name="blocked" ${person.blocked ? 'checked' : ''}> Заблокирован</label>${button('Сохранить', 'type="submit"', 'secondary')}`}</form>`).join('')}</section>`,
    tickets: () => `<section class="card">${admin.tickets.length ? admin.tickets.map(item => `<form class="resource-row admin-form ticket-status-form"><input type="hidden" name="id" value="${esc(item.id)}"><span><strong>${esc(item.id)} · ${esc(item.name)}</strong><small>${esc(item.body)}</small>${item.lesson ? `<small>${esc(item.lesson)} · ${esc(item.version)}</small>` : ''}</span>
      <select name="status" aria-label="Статус обращения ${esc(item.id)}">${Object.entries(ticketName).map(([key, label]) => `<option value="${key}" ${item.status === key ? 'selected' : ''}>${label}</option>`).join('')}</select>${button('Сохранить', 'type="submit"', 'secondary')}</form>`).join('') : empty('help', 'Новых обращений пока нет', '')}</section>`,
    'one-c': () => oneCPanel(admin.oneC),
    analytics: () => analyticsView(analytics),
    health: () => `<div class="stat-grid">${[['Запросы к серверу', admin.metrics.requests], ['Ошибки сервера', admin.metrics.serverErrors], ['Время работы, сек.', admin.metrics.uptimeSeconds]].map(([label, value]) => `<div class="card stat"><small>${label}</small><strong>${value}</strong></div>`).join('')}</div>
      <p class="muted">Версия расписания · ${esc(admin.metrics.scheduleVersion)}</p>
      ${section('Журнал действий')}<section class="card">${admin.audit.map(item => `<div class="resource-row"><span><strong>${esc(item.action)}</strong><small>${esc(item.actor)} · ${stamp(item.created)}</small></span>${item.ref ? `<small>${esc(item.ref)}</small>` : ''}</div>`).join('')}</section>`,
  };
  return top + tabs + (pages[page] ?? pages.news)();
}

function oneCPanel(info) {
  return `<div class="content-grid">
    <section class="card detail-card">
      <div class="detail-title">${tileIcon('switch')}<div><h2>1С:Университет</h2><p class="muted">Обмен расписанием и оценками</p></div>${capsule('Локальная заглушка', 'lilac')}</div>
      <div class="actions">${capsule(info.available ? 'Источник доступен' : 'Источник недоступен', info.available ? 'green' : 'amber')}</div>
      <dl class="exchange-status">
        <div><dt>Последнее успешное обновление</dt><dd>${stamp(info.updatedAt)}</dd></div>
        <div><dt>Последняя попытка</dt><dd>${stamp(info.lastAttemptAt)}</dd></div>
        <div><dt>Версия расписания</dt><dd>${esc(info.version || '—')}</dd></div>
        <div><dt>Занятий загружено</dt><dd>${info.lessons}</dd></div>
      </dl>
      ${info.lastError ? `<div class="banner warning">${icon('alert')}${esc(info.lastError)}</div>` : ''}
      ${button('Обновить из 1С', 'type="button" data-action="sync"', 'primary', 'refresh')}
    </section>
    <form class="card detail-card" id="one-c-form">
      <h2>Сценарий обмена</h2>
      <label class="pref-row"><span>Источник доступен</span><input type="checkbox" class="toggle" name="available" ${info.configuredAvailable ? 'checked' : ''}></label>
      <label class="field">Данные расписания<select name="scenario">
        <option value="original" ${info.scenario === 'original' ? 'selected' : ''}>Исходная аудитория · А-204</option>
        <option value="transfer" ${info.scenario === 'transfer' ? 'selected' : ''}>Перенос пары · Б-306</option>
      </select></label>
      <p class="muted fine">Сохрани настройки и запусти обновление, чтобы проверить обмен. При сбое в расписании остаётся последняя успешная выгрузка.</p>
      <div class="actions">${button('Сохранить настройки', 'type="submit"', 'secondary')}</div>
    </form>
  </div>`;
}

export function loginView(accounts, error = '') {
  return `<main class="login-layout" id="main"><div class="login-art"><a class="brand" href="/"><img src="/assets/mark.svg" alt="" width="44" height="44"><span>smartcampus</span></a>
    <img class="login-campus" src="/assets/glass-campus.webp" width="760" height="700" alt="">
    <div><h1>Твой университет<br>в одном месте.</h1><p>Расписание, корпуса и студенческие сервисы.</p></div></div>
    <section class="login-panel"><h2>Вход в SmartCampus</h2><p>Выберите учётную запись учебного стенда.</p>
    ${error ? `<div class="banner warning" role="alert">${icon('alert')}${esc(error)}</div>` : ''}
    <div class="login-accounts">${accounts.map(person => `<button class="login-account" data-action="login" data-id="${esc(person.id)}"><span class="avatar">${esc(initials(person.name))}</span><span><strong>${esc(person.name)}</strong><small>${esc(roleName[person.role])}</small></span>${icon('chevronRight')}</button>`).join('')}</div>
    ${!accounts.length ? button('Повторить подключение', 'data-action="reload"', 'secondary', 'refresh') : ''}</section></main>`;
}
