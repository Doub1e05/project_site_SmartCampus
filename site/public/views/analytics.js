import { button, capsule, empty, esc, money, section } from '../lib/ui.js';

const decimal = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
const percent = new Intl.NumberFormat('ru-RU', { style: 'percent', maximumFractionDigits: 1 });
const measure = (value, format = decimal) => value === null ? '—' : format.format(value);
const cost = value => value === null ? '—' : money(value);
const metric = (label, value, note = '') => `<div class="card stat"><small>${esc(label)}</small><strong>${esc(value)}</strong>${note ? `<small>${esc(note)}</small>` : ''}</div>`;

export function analyticsView(data) {
  if (!data) return empty('clock', 'Загружаем метрики…', '');
  const { engagement, business, quality } = data;
  const demo = data.mode === 'demo';
  return `<div class="analytics-toolbar"><div class="actions">
      ${button('Синтетические данные', 'type="button" data-action="analytics-mode" data-value="demo" aria-pressed="' + demo + '"', demo ? 'primary' : 'secondary')}
      ${button('События стенда', 'type="button" data-action="analytics-mode" data-value="live" aria-pressed="' + !demo + '"', demo ? 'secondary' : 'primary')}</div>
    ${capsule(data.period.start + ' – ' + data.period.end + ' · UTC', 'neutral')}</div>
    ${!data.enabled && !demo ? '<p class="banner warning">Сбор событий на этом стенде выключен.</p>' : ''}
    ${section('Вовлечённость')}<div class="analytics-metrics">
      ${metric('DAU', engagement.dau, 'Сегодня')}
      ${metric('WAU', engagement.wau, '7 дней')}
      ${metric('MAU', engagement.mau, '30 дней')}
      ${metric('Retention D1', measure(engagement.d1.rate, percent), `${engagement.d1.returned} из ${engagement.d1.eligible}`)}
      ${metric('Retention D7', measure(engagement.d7.rate, percent), `${engagement.d7.returned} из ${engagement.d7.eligible}`)}
    </div>
    <section class="card detail-card analytics-chart"><h2>Активность за 14 дней</h2>
      <div class="daily-chart">${data.daily.map(item => `<div class="day-column" aria-label="${esc(item.day)}: ${item.users}"><small>${item.users}</small><meter min="0" max="${Math.max(1, ...data.daily.map(day => day.users))}" value="${item.users}" aria-label="Активные за ${esc(item.day)}"></meter><small>${item.day.slice(-2)}</small></div>`).join('')}</div>
    </section>
    ${section('Монетизация')}<div class="analytics-metrics">
      ${metric('Выручка', cost(business.revenue), 'Учебные операции')}
      ${metric('ARPU', cost(business.arpu))}
      ${metric('ARPPU', cost(business.arppu))}
      ${metric('LTV₃₀', cost(business.ltv30), 'Созревшие когорты')}
      ${metric('CAC', cost(business.cac), business.acquisitionSpend === null ? 'Расходы не заданы' : 'Синтетические расходы')}
    </div>
    ${section('Качество опыта')}<div class="analytics-metrics">
      ${metric('NPS', measure(quality.nps), `Ответов · ${quality.responses}`)}
      ${metric('CSAT', measure(quality.csat, percent), 'Оценки 4 и 5')}
      ${metric('CES', measure(quality.ces), 'Удобство, шкала 1–7')}
    </div>
    ${section('Воронки')}<div class="content-grid">${data.funnels.map(funnel => `<section class="card detail-card funnel">
      <h2>${esc(funnel.title)}</h2><p class="muted fine">Уникальные участники · окно 30 минут</p>
      ${funnel.steps.map(step => `<div class="funnel-step"><span>${esc(step.label)}</span><strong>${step.users}</strong><meter min="0" max="${Math.max(1, funnel.steps[0].users)}" value="${step.users}" aria-label="${esc(step.label)}"></meter></div>`).join('')}
      <p class="fine">Итоговая конверсия · <strong>${measure(funnel.conversion, percent)}</strong></p>
    </section>`).join('')}</div>
    ${section('A/B · Кнопка маршрута')}
    <section class="card detail-card">
      <p class="muted fine">Уникальные студенты. Конверсия считается по показам с завершённым окном 24 часа.</p>
      <div class="experiment-groups">${data.experiment.groups.map(group => `<div>
        <h3>Вариант ${group.variant}</h3>
        <p><strong>${measure(group.rate, percent)}</strong> · ${group.converted} из ${group.eligible}</p>
        <small>Показов · ${group.exposed}. Ошибочный корпус · ${group.wrongBuilding}.</small>
      </div>`).join('')}</div>
    </section>`;
}

export function feedbackForm() {
  const field = (name, label, min, max) => `<label class="field">${label}<select name="${name}" required><option value="" selected disabled>Выбрать</option>${Array.from({ length: max - min + 1 }, (_, index) => `<option value="${index + min}">${index + min}</option>`).join('')}</select></label>`;
  return `<form id="feedback-form" class="card detail-card"><h2>Оценка SmartCampus</h2><p class="muted">Ответы учитываются в агрегированном дашборде.</p>
    <div class="feedback-fields">${field('nps', 'Готовность рекомендовать · 0–10', 0, 10)}
    ${field('csat', 'Удовлетворённость · 1–5', 1, 5)}
    ${field('ces', 'Удобство выполнения задачи · 1–7', 1, 7)}</div>
    ${button('Отправить оценку', 'type="submit"', 'secondary')}
  </form>`;
}
