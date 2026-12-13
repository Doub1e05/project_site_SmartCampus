import { addDays, building, button, capsule, empty, esc, formatDay, heading, icon, link, location, money, section, stamp, tileIcon, url } from '../lib/ui.js';

function campusLink(id, lesson) {
  return url('map', id) + (lesson ? '/' + encodeURIComponent(lesson) : '');
}

function campusDiagram(data, selected, route, lesson) {
  const routePaths = {
    a: 'M41 62 47 59 34 31 22 27', b: 'M41 62 68 47 75 54',
    c: 'M41 62 52 56 65 83', d: 'M41 62 47 59 33 31 71 15',
  };
  return `<div class="campus-diagram" aria-label="Схема кампуса">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" class="map-art" aria-hidden="true">
      <path d="M-8 88 107 24 M20 -6 74 109 M33 31 72 14" stroke="#f8f6ef" stroke-width="6.8" fill="none"/>
      <path d="M-8 88 107 24 M20 -6 74 109 M33 31 72 14" stroke="#fffdf5" stroke-width="3.2" fill="none"/>
      <rect x="48" y="24" width="17" height="19" rx="3" transform="rotate(-27 56.5 33.5)" fill="#cfded4" stroke="#f8f7ee" stroke-width=".9"/>
      <rect x="19" y="70" width="18" height="20" rx="3" transform="rotate(-29 28 80)" fill="#cfded4" stroke="#f8f7ee" stroke-width=".9"/>
      ${route && routePaths[selected?.id] ? `<path d="${routePaths[selected.id]}" stroke="#6b4bec" stroke-width="1.25" stroke-linecap="round" stroke-dasharray="2 1" fill="none"/>` : ''}
      <circle cx="41" cy="62" r="1.4" fill="#7967c8" stroke="#fff" stroke-width=".85"/>
    </svg>
    <span class="map-entry">Главный вход</span>
    ${data.buildings.map(item => `<a href="${campusLink(item.id, lesson)}" style="--x:${item.x}%;--y:${item.y}%" class="map-pin ${selected?.id === item.id ? 'active' : ''}" aria-label="${esc(item.name)}" ${selected?.id === item.id ? 'aria-current="true"' : ''}>${icon('building')}<span>Корпус ${esc(item.code)}</span></a>`).join('')}
  </div>`;
}

export function mapView(data, state, id, lesson) {
  const selected = id ? building(data, id) : data.buildings[0];
  const next = data.schedule.lessons.find(item => item.buildingId === selected?.id);
  return `${heading('Карта кампуса', 'Найди нужный корпус, аудиторию или маршрут.')}
    <div class="card campus-map-grid">
    <aside class="map-detail">
      <h2>Места в кампусе</h2>
      <label class="field">Поиск аудитории или корпуса<input id="map-search" type="search" placeholder="Например, 306" autocomplete="off"></label>
      <div id="map-results" class="search-results" hidden></div>
      <div class="building-links">${data.buildings.map(item => `<a class="${selected?.id === item.id ? 'active' : ''}" href="${campusLink(item.id, lesson)}">${tileIcon('building')}<span><strong>Корпус ${esc(item.code)}</strong><small>${esc(item.name)}</small></span>${icon('chevronRight', 'row-chevron')}</a>`).join('')}</div>
      ${selected ? `<div class="map-building"><h2>${esc(selected.name)}</h2>
      <div class="metadata stacked"><span>${icon('pin')}${esc(selected.address)}</span><span>${icon('clock')}${esc(selected.hours)}</span></div>
      ${next ? `<div class="banner pale">${icon('calendar')}<div><strong>Ближайшее ваше занятие</strong><p>${esc(next.title)} · ${esc(next.start)}, ауд. ${esc(next.room)}</p></div></div>` : ''}
      ${button(state.routeMap ? 'Скрыть маршрут' : 'Маршрут от главного входа', 'data-action="map-route"', 'primary', 'route')}
      ${state.routeMap ? `<p class="route-info"><strong>Около ${selected.minutes} мин пешком.</strong> ${esc(selected.route)}</p>` : ''}</div>`
      : empty('map', 'Корпус отсутствует на схеме', data.schedule.lessons.find(item => item.buildingId === id) ? location(data, data.schedule.lessons.find(item => item.buildingId === id)) : `Корпус ${id}. Уточните адрес в учебной части.`)}
    </aside>
    <section class="map-panel" aria-label="Схема кампуса">${campusDiagram(data, selected, state.routeMap, lesson)}</section></div>`;
}

export function matchBuildings(data, search) {
  const term = search.trim().toLowerCase();
  if (!term) return [];
  return data.buildings.filter(item => [item.code, item.name, item.address, ...item.rooms].some(text => text.toLowerCase().includes(term)));
}

export function passView(data, state) {
  const pass = state.pass;
  const seconds = pass ? Math.max(0, Math.ceil((pass.expires - Date.now()) / 1000)) : 0;
  return `${heading('Электронный пропуск', 'Профиль студента и запасной способ прохода.')}
    <div class="content-grid">
      <section class="card pass-screen"><div class="pass-screen-head">${tileIcon('qr')}<div><h2>${esc(data.profile.name)}</h2><p>${esc(data.profile.group)} · студенческий пропуск</p></div>${capsule('Демо', 'lilac')}</div>
      <div class="qr-stage">${seconds && !pass.checked
        ? `<canvas id="pass-qr" role="img" aria-label="Демонстрационный QR-код"></canvas><p class="pass-count">Действует ещё <strong id="pass-seconds">${seconds}</strong> сек.</p>`
        : `<div class="qr-placeholder">${icon('qr')}</div><strong>${pass?.checked ? esc(pass.checked) : pass ? 'Срок действия кода истёк' : 'Получите временный QR-код'}</strong><p>Учебная симуляция считывателя кампуса</p>`
      }</div>
      <div class="actions centered">${button(pass ? 'Запросить новый код' : 'Получить QR-код', 'data-action="pass-issue"', 'primary', 'qr')}
      ${seconds && !pass.checked ? button('Проверить в демосчитывателе', 'data-action="pass-check"', 'secondary') : ''}</div>
      </section>
      <aside class="card detail-card"><h2>Если код недоступен</h2><ol class="steps"><li>При наличии связи запросите новый QR-код.</li><li>Воспользуйтесь физическим студенческим пропуском.</li><li>За помощью обратитесь к дежурному у главного входа корпуса А.</li></ol>${link('Найти главный вход', '#map/a', 'secondary', 'map')}</aside>
    </div>`;
}

export function bookingView(data, state) {
  const { today } = data.schedule;
  if (!today) return heading('Бронирование', '') + empty('space', 'Сервис временно недоступен', 'Подключитесь к сети.');
  const day = state.bookingDay ?? today;
  const filters = [['', 'Все'], ...[...new Set(data.spaces.map(item => item.kind))].map(kind => [kind, kind])];
  const shown = data.spaces.filter(item => !state.spaceKind || item.kind === state.spaceKind);
  const selected = shown.find(item => item.id === state.space);
  const active = data.bookings.filter(item => item.active && item.day >= today);
  return `${heading('Бронирование', 'Выберите пространство и свободное время.')}
    <div class="filter-row">${filters.map(([key, title]) => `<button class="filter-chip ${(state.spaceKind ?? '') === key ? 'active' : ''}" data-action="space-filter" data-id="${esc(key)}" aria-pressed="${(state.spaceKind ?? '') === key}">${esc(title)}</button>`).join('')}</div>
    <div class="catalog-grid">${shown.map(item => `<article class="card catalog-card booking-card ${selected?.id === item.id ? 'chosen' : ''}">
      <div class="space-art ${esc(item.theme)}">${icon('building')}${capsule(item.kind, 'neutral')}</div><h2>${esc(item.title)}</h2><span>${esc(item.description)}</span><span class="metadata">${icon('users')}до ${item.seats} чел. · корпус ${esc(building(data, item.buildingId)?.code)}</span>
      ${button('Выбрать время', `type="button" data-action="space" data-id="${esc(item.id)}" aria-expanded="${selected?.id === item.id}"`)}</article>`).join('')}</div>
    ${selected ? `<section class="card detail-card"><h2>Свободные интервалы · ${esc(selected.title)}</h2><p class="muted">Один интервал длится 60 минут. Доступ по университетскому пропуску.</p>
    <form id="booking-form"><input type="hidden" name="space" value="${esc(selected.id)}"><label class="field compact">Дата<input id="booking-day" name="day" type="date" min="${today}" max="${addDays(today, 14)}" value="${day}" required></label>
    <fieldset class="slots"><legend>Время начала</legend>${data.slots.map(slot => {
      const occupied = data.occupied.some(item => item.day === day && item.space === selected.id && item.slot === slot);
      return `<label class="slot"><input type="radio" name="slot" value="${slot}" ${occupied ? 'disabled' : 'required'}><span>${slot}${occupied ? ' · занято' : ''}</span></label>`;
    }).join('')}</fieldset>${button('Подтвердить бронь', 'type="submit"', 'primary', 'calendar')}</form></section>` : ''}
    ${section('Мои бронирования')}<section class="card">${active.length ? active.map(item => `<div class="resource-row">${tileIcon('calendar', 'teal')}<span><strong>${esc(data.spaces.find(space => space.id === item.space)?.title)}</strong><small>${formatDay(item.day)} · ${esc(item.slot)} · ${esc(item.id)}</small></span>${button('Отменить', `data-action="booking-cancel" data-id="${esc(item.id)}"`, 'secondary')}</div>`).join('') : empty('space', 'Будущих броней пока нет', 'Выберите пространство, чтобы создать бронь.')}</section>`;
}

export function eventsView(data, id) {
  const active = data.events.find(item => item.id === id);
  const top = heading('События кампуса', 'Лекции, встречи и новости университета.');
  const tabs = `<nav class="tabs" aria-label="Материалы кампуса"><a href="#events" class="${id !== 'news' ? 'active' : ''}">Мероприятия</a><a href="#events/news" class="${id === 'news' ? 'active' : ''}">Новости</a></nav>`;
  if (id === 'news') {
    return top + tabs + `<section class="card detail-card"><h2>Новые часы работы библиотеки</h2><p>Читальные залы открыты до 20:00.</p>${link('Библиотека на карте', '#map/c', 'secondary', 'map')}</section>`
      + data.announcements.map(item => `<article class="card detail-card"><small class="muted">${stamp(item.created)}</small><h2>${esc(item.title)}</h2><p>${esc(item.body)}</p></article>`).join('');
  }
  if (active) {
    const registered = data.registrations.includes(active.id);
    return top + tabs + `<article class="card detail-card event-detail"><div class="event-art ${esc(active.theme)}">${icon('event')}</div>
      <div class="actions">${capsule(active.type, 'lilac')}${registered ? capsule('Вы записаны', 'green') : ''}</div>
      <h2>${esc(active.title)}</h2><p>${esc(active.description)}</p><div class="metadata"><span>${icon('calendar')}${formatDay(active.date)} · ${esc(active.time)}</span><span>${icon('pin')}${esc(location(data, active))}</span></div>
      <div class="actions">${active.closed ? capsule('Регистрация завершена', 'neutral') : button(registered ? 'Отменить запись' : 'Записаться', `data-action="event-register" data-id="${esc(active.id)}" data-registered="${registered}"`, registered ? 'secondary' : 'primary', 'calendar')}
      ${link('На карте', url('map', active.buildingId), 'quiet', 'map')}</div></article>`;
  }
  return top + tabs + (data.events.length ? eventCards(data) : empty('event', 'События недоступны', 'Подключитесь к сети, чтобы загрузить список.'));
}

export function eventCards(data, compact = false) {
  const artIcons = { lilac: 'event', peach: 'users', teal: 'settings' };
  return `<div class="catalog-grid events-grid">${data.events.map(item => `<a class="card event-card" href="${url('events', item.id)}">
    <div class="event-art ${esc(item.theme)}">${capsule(item.type, 'neutral')}${icon(artIcons[item.theme] ?? 'event')}</div>
    <div class="event-card-body"><h2>${esc(item.title)}</h2>${compact ? '' : `<p>${esc(item.description)}</p>`}<small class="muted">${formatDay(item.date)} · ${esc(item.time)} · ${esc(building(data, item.buildingId)?.name)}</small></div>
  </a>`).join('')}</div>`;
}

export function servicesView(data, id) {
  const total = data.payments.filter(item => item.status === 'approved').reduce((sum, item) => sum + item.price, 0);
  const primary = [['#services/food', 'Питание', 'Меню столовой и кафе', 'coffee'], ['#services/wallet', 'Кампусный счёт', 'Оплата услуг и история операций', 'wallet']];
  if (data.profile.role === 'student') primary.push(['#pass', 'Электронный пропуск', 'Временный QR и правила входа', 'shield']);
  const items = data.products.filter(item => id !== 'food' || item.icon !== 'book');
  return `${heading('Сервисы', 'Университетские сервисы под рукой.')}
    <div class="catalog-grid service-grid">${primary.map(([href, title, caption, glyph]) => `<a class="card service-tile ${href === url('services', id) ? 'active' : ''}" href="${href}">${tileIcon(glyph)}${icon('chevronRight', 'row-chevron')}<h2>${title}</h2><small>${caption}</small></a>`).join('')}</div>
    ${id === 'wallet' ? `<div class="card service-banner">${tileIcon('wallet')}<div><h2>Кампусный счёт</h2><p>Успешные демооплаты · <strong>${money(total)}</strong></p></div></div>` : ''}
    ${id ? `${section(id === 'food' ? 'Меню кампуса' : 'Доступные услуги')}<div class="catalog-grid">${items.map(item => `<article class="card catalog-card">${tileIcon(item.icon, 'peach')}<h2>${esc(item.title)}</h2><span>${esc(item.description)}</span><strong>${money(item.price)}</strong>${button('К оплате', `data-action="checkout" data-id="${esc(item.id)}"`)}</article>`).join('')}</div>` : ''}
    ${id === 'wallet' ? `${section('История операций')}<section class="card">${data.payments.length ? data.payments.map(item => `<div class="resource-row">${tileIcon('wallet')}<span><strong>${esc(data.products.find(product => product.id === item.product)?.title)} · ${money(item.price)}</strong><small>${stamp(item.created)}</small></span>${capsule(item.status === 'approved' ? 'Подтверждена' : 'Отклонена', item.status === 'approved' ? 'green' : 'amber')}</div>`).join('') : empty('wallet', 'Операций пока нет', 'Демооперации появятся здесь после подтверждения.')}</section>` : ''}`;
}
