import { addDays, building, button, capsule, empty, esc, formatDay, heading, icon, link, location, section, smallButton, stamp, tileIcon, timeAt, url } from '../lib/ui.js';
import { eventCards } from './campus.js';

function syncHint(data, offline) {
  const { updatedAt, source } = data.schedule;
  const unavailable = source?.available === false;
  const isStale = !updatedAt || Date.now() - Date.parse(updatedAt) > 15 * 60000;
  if (offline || unavailable || isStale) {
    const title = offline ? 'Работаем без связи' : unavailable ? 'Заглушка 1С недоступна' : 'Расписание могло устареть';
    const detail = updatedAt ? `Сохранено ${stamp(updatedAt)}. Уточните аудиторию в учебной части перед выходом.` : 'Сохранённого расписания пока нет.';
    return `<div class="banner warning">${icon('alert')}<div><strong>${title}</strong><p>${detail}</p></div></div>`;
  }
  return `<span class="sync">${icon('check')} Обновлено в ${timeAt(updatedAt)} · 1С (заглушка)</span>`;
}

function lessonRow(data, lesson) {
  const tone = lesson.change ? 'peach' : lesson.kind === 'Лекция' ? 'teal' : 'lilac';
  return `<a class="lesson-row" href="${url('schedule', lesson.id)}">
    <span class="lesson-time"><strong>${esc(lesson.start)}</strong><span>${esc(lesson.end)}</span></span>
    <span class="lesson-block ${tone}">
      <span class="lesson-info"><strong>${esc(lesson.title)}</strong><small>${esc(lesson.kind)} <span>${icon('pin')}${esc(location(data, lesson))}</span> ${esc(lesson.teacher)}</small></span>
      ${lesson.change ? capsule('Перенос', 'amber') : icon('chevronRight', 'row-chevron')}
    </span>
  </a>`;
}

function weekOf(day) {
  const weekday = new Date(day + 'T12:00Z').getUTCDay();
  const monday = addDays(day, -(weekday + 6) % 7);
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

function weekRange(week) {
  const [first, last] = [week[0], week[6]];
  return first.slice(0, 7) === last.slice(0, 7)
    ? `${Number(first.slice(-2))}–${formatDay(last)}`
    : `${formatDay(first)} – ${formatDay(last)}`;
}

function weekStrip(week, selected, lessons, action) {
  return `<div class="week-grid">${week.map(value => `<button data-action="${action}" data-value="${value}" class="day-button ${value === selected ? 'selected' : ''}" aria-pressed="${value === selected}" aria-label="${esc(formatDay(value, { weekday: 'long', day: 'numeric', month: 'long' }))}">
     <small>${formatDay(value, { weekday: 'short' })}</small><strong>${Number(value.slice(-2))}</strong>
     <span aria-hidden="true" class="week-dot ${lessons.some(item => item.date === value) ? 'visible' : ''}"></span>
  </button>`).join('')}</div>`;
}

function quickLink(page, title, caption, glyph, theme) {
  return `<a class="quick-link" href="${url(page)}">${tileIcon(glyph, theme)}<span><strong>${title}</strong><small>${esc(caption)}</small></span>${icon('chevronRight', 'row-chevron')}</a>`;
}

export function homeView(data, state) {
  const { schedule, profile } = data;
  const today = schedule.lessons.filter(item => item.date === schedule.today);
  const featured = today.find(item => item.change) ?? today[0];
  const day = state.homeDay ?? schedule.today;
  const week = day ? weekOf(day) : [];
  const selectedLessons = schedule.lessons.filter(item => item.date === day);
  const weekday = schedule.today ? formatDay(schedule.today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';
  return `<header class="page-heading home-heading"><div><p class="date-eyebrow">${esc(weekday)}</p><h1>Хороший день, ${esc(profile.first)} <span class="greeting-mark" aria-hidden="true">${icon('event')}</span></h1>
      <p>Твоё расписание и сервисы кампуса в одном месте.</p></div>
      ${week.length ? link(weekRange(week), '#schedule', 'secondary date-label', 'calendar') : ''}</header>
    <section class="hero" aria-label="Ближайшее занятие">
      <div class="hero-content">
        <span class="hero-label"><span></span>${featured ? `Следующая пара в ${esc(featured.start)}` : 'Мой кампус'}</span>
        <h2>Меньше суеты.<br>Больше открытий.</h2>
        ${featured ? `<div class="hero-meta"><strong>${esc(featured.title)}</strong><span>${esc(location(data, featured))} · ${esc(featured.kind)}</span>${featured.change ? capsule('Аудитория изменена', 'amber') : ''}</div>` : '<p>Загляни в расписание на другие дни.</p>'}
        <div class="actions">
          ${featured ? link('Как добраться', url('map', featured.buildingId), 'primary', 'route') : ''}
          ${link('Моё расписание', url('schedule', featured?.id), featured ? 'quiet' : 'primary')}
        </div>
      </div>
      <div class="hero-art" aria-hidden="true">
        <span class="hero-orbit"></span>
        <img src="/assets/glass-campus.webp" width="760" height="700" alt="" fetchpriority="high">
        <span class="hero-float hero-float-book">${icon('book')}</span>
        <span class="hero-float hero-float-star">${icon('event')}</span>
      </div>
    </section>
    <nav class="quick-grid" aria-label="Быстрый доступ">
      ${quickLink('schedule', 'Расписание', today.length ? `Занятий сегодня · ${today.length}` : 'Учебная неделя', 'calendar', 'lilac')}
      ${profile.role === 'student' ? quickLink('grades', 'Мои оценки', 'Зачётная книжка', 'book', 'teal') : quickLink('services', 'Сервисы', 'Услуги кампуса', 'wallet', 'teal')}
      ${quickLink('booking', 'Забронировать', 'Место для команды', 'building', 'peach')}
      ${quickLink('map', 'Карта кампуса', 'Корпуса и аудитории', 'map', 'blue')}
    </nav>
    <div class="dashboard-grid ${profile.role === 'student' ? '' : 'single'}">
      <section class="card day-card today-card">
        ${section('Твой день', '#schedule', 'Всё расписание')}
        ${week.length ? weekStrip(week, day, schedule.lessons, 'home-day') : ''}
        <div class="today-lessons">${selectedLessons.length ? selectedLessons.map(item => lessonRow(data, item)).join('') : empty('calendar', schedule.updatedAt ? 'На этот день занятий нет' : 'Расписание недоступно', schedule.updatedAt ? 'Выбери другую дату в календаре.' : 'Обнови расписание после восстановления связи.')}</div>
        <div class="day-meta">${syncHint(data, state.offline)}</div>
      </section>
      ${profile.role === 'student' ? `<a class="pass-preview" href="#pass" aria-label="Твой пропуск. Открыть QR-код">
        <span class="pass-preview-head"><strong>Твой пропуск</strong>${icon('shield')}</span>
        <span class="pass-preview-brand">${icon('book')} smartcampus</span>
        <span class="pass-orb" aria-hidden="true"></span>
        <span class="pass-identity"><small>Студенческий ID</small><strong>${esc(profile.name)}</strong><small>${esc(profile.group)}</small></span>
        <span class="pass-preview-foot">${capsule('Демо-пропуск', 'lilac')}<span class="pass-mark">${icon('qr')}</span></span>
      </a>` : ''}
    </div>
    ${section('За пределами пар', '#events', 'Все события')}
    ${data.events.length ? eventCards(data, true) : empty('event', 'События недоступны', 'Подключись к сети, чтобы загрузить список.')}`;
}

function lessonDetail(data, item) {
  const prominent = item.change && data.experiment?.routeCta === 'B';
  const mapUrl = url('map', item.buildingId) + (item.change ? '/' + encodeURIComponent(item.id) : '');
  const mapAction = link('Открыть корпус на карте', mapUrl, 'primary', 'map');
  return `<section class="card detail-card">
    <div class="detail-title">${tileIcon(item.change ? 'switch' : 'book', item.change ? 'peach' : 'lilac')}<div><span class="muted">${esc(item.kind)} · ${esc(item.group)}</span><h2>${esc(item.title)}</h2></div>${item.change ? capsule('Аудитория изменена', 'amber') : ''}</div>
    <div class="metadata"><span>${icon('calendar')}${esc(formatDay(item.date))}</span><span>${icon('clock')}${esc(item.start)}–${esc(item.end)}</span><span>${icon('user')}${esc(item.teacher)}</span></div>
    ${prominent ? `<div class="actions experiment-cta">${mapAction}</div>` : ''}
    ${item.change
      ? `<div class="compare"><div class="place old"><small>Было</small><strong>${esc(location(data, item.change.before))}</strong><span>${esc(building(data, item.change.before.buildingId)?.name)}</span></div>
        <div class="place new"><small>Стало</small><strong>${esc(location(data, item))}</strong><span>${esc(building(data, item.buildingId)?.name)}</span></div></div>
        <p class="muted">Изменено ${stamp(item.change.at)} · ${esc(item.change.source)}</p>`
      : `<p class="place new">${icon('pin')} <strong>${esc(location(data, item))}</strong></p>`}
    <div class="actions">${prominent ? '' : mapAction}${link('Сообщить об ошибке', url('help', item.id), 'quiet', 'help')}</div>
  </section>`;
}

export function scheduleView(data, state, id) {
  const { today, lessons, version } = data.schedule;
  if (!today) return heading('Расписание', '') + empty('calendar', 'Расписание недоступно', 'Подключитесь к сети, чтобы загрузить занятия.');
  const selectedLesson = lessons.find(item => item.id === id);
  const day = selectedLesson?.date ?? state.day ?? today;
  const week = weekOf(day);
  const groups = [...new Set(lessons.map(item => item.group))];
  const list = lessons.filter(item => item.date === day && (!state.group || item.group === state.group));
  return `${heading('Расписание', `Персональное расписание · ${data.profile.group}`, button('Обновить из 1С', 'data-action="sync"', 'secondary', 'refresh'))}
    ${id && !selectedLesson ? '<div class="banner warning">Занятие недоступно в расписании этой учётной записи.</div>' : ''}
    ${selectedLesson ? lessonDetail(data, selectedLesson) : ''}
    <section class="card week-card">
      <div class="week-head"><h2>${weekRange(week)}</h2><div class="actions">${button('Сегодня', `data-action="day" data-value="${today}"`, 'quiet')}${smallButton('chevronLeft', 'Предыдущая неделя', `data-action="day" data-value="${addDays(day, -7)}"`)}${smallButton('chevronRight', 'Следующая неделя', `data-action="day" data-value="${addDays(day, 7)}"`)}</div></div>
      ${weekStrip(week, day, lessons, 'day')}
      ${groups.length > 1 ? `<label class="inline-field">Группа <select id="group-filter"><option value="">Все мои группы</option>${groups.map(group => `<option ${state.group === group ? 'selected' : ''}>${esc(group)}</option>`).join('')}</select></label>` : ''}
      <div class="today-lessons">${list.length ? list.map(item => lessonRow(data, item)).join('') : empty('calendar', scheduleStatus(data), 'Выбери другую дату или обнови расписание.')}</div>
      <div class="day-meta">${syncHint(data, state.offline)}${version ? `<small>Версия ${esc(version)}</small>` : ''}</div>
    </section>
    `;
}

function scheduleStatus(data) {
  return data.schedule.updatedAt ? 'На этот день занятий нет' : 'Расписание ещё не загружено';
}

export function gradesView(grades, status) {
  const top = heading('Зачётная книжка', 'Результаты по дисциплинам текущего семестра.');
  if (!grades) return top + empty('book', status || 'Загружаем оценки…', status ? 'Проверьте подключение и откройте раздел снова.' : '');
  const complete = grades.filter(item => item.grade !== null);
  const average = complete.length ? (complete.reduce((sum, item) => sum + item.grade, 0) / complete.length).toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '—';
  return top + `<div class="card grade-summary">
      <div><small>Средний балл</small><strong>${average} <small>/ 5</small></strong></div>
      <div><small>Оценки выставлены</small><strong>${complete.length} <small>из ${grades.length}</small></strong></div>
      <span class="grade-source">${icon('book')} 1С:Университет · заглушка</span>
    </div>
    <div class="card grade-list"><h2>Текущий семестр</h2>${grades.length ? grades.map(item => `<div class="grade-row">${tileIcon('book', 'lilac')}<span><strong>${esc(item.title)}</strong><small>${esc(item.teacher)}</small></span>
      <span class="grade-score"><meter min="0" max="100" value="${item.points ?? 0}" aria-label="Баллы из ста" ${item.points === null ? 'hidden' : ''}></meter><span>${item.points === null ? '—' : `${item.points} / 100`}</span></span>
      ${capsule(item.grade ?? 'Ещё не выставлена', item.grade ? 'green' : 'neutral')}</div>`).join('') : empty('book', 'Нет загруженных оценок', 'Данные появятся после обмена с заглушкой 1С.')}</div>`;
}
