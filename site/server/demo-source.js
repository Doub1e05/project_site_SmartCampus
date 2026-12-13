const dateFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Moscow' });

export const campusDate = () => dateFormat.format(new Date());
export function addDays(date, amount) {
  const value = new Date(date + 'T12:00:00Z');
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0, 10);
}

export const people = [
  { id: 'anna', name: 'Анна Волкова', first: 'Анна', role: 'student', group: 'ПИ-101', note: '1 курс' },
  { id: 'max', name: 'Максим Орлов', first: 'Максим', role: 'student', group: 'ПИ-101', note: 'Староста', listed: 1 },
  { id: 'daria', name: 'Дарья Миронова', first: 'Дарья', role: 'student', group: 'ПИ-102', note: '1 курс', blocked: 1 },
  { id: 'irina', name: 'Ирина Белова', first: 'Ирина', role: 'teacher', group: 'Кафедра ИТ', note: 'Преподаватель' },
  { id: 'admin', name: 'Алексей Соколов', first: 'Алексей', role: 'admin', group: 'Кампус', note: 'Администратор' },
];

export const buildings = [
  { id: 'a', code: 'А', name: 'Главный корпус', address: 'Университетская улица, 4', hours: '08:00–21:00', rooms: ['204', '210', '315'], x: 22, y: 27, minutes: 3, route: 'От главного входа пройдите прямо вдоль сквера. Вход под колоннадой.' },
  { id: 'b', code: 'Б', name: 'Учебный корпус', address: 'Университетская улица, 6', hours: '08:00–21:00', rooms: ['204', '306', '412'], x: 75, y: 54, minutes: 5, route: 'От главного входа поверните направо у сквера. Через площадь пройдите к стеклянному входу.' },
  { id: 'c', code: 'В', name: 'Библиотека', address: 'Университетская улица, 8', hours: '09:00–20:00', rooms: ['110', '201'], x: 65, y: 83, minutes: 7, route: 'От главного входа идите по аллее к коворкингу. Вход со стороны внутреннего двора.' },
  { id: 'd', code: 'Г', name: 'Спортивный корпус', address: 'Университетская улица, 10', hours: '08:00–22:00', rooms: ['112'], x: 71, y: 15, minutes: 4, route: 'От главного входа идите налево вдоль сквера до указателя «Спорткомплекс».' },
];

export function campusEvents(today) {
  return [
    { id: 'design-talk', title: 'Дизайн изнутри', type: 'Лекция', date: addDays(today, 2), time: '18:00', buildingId: 'c', room: '110', description: 'Встреча с продуктовым дизайнером. Разберём, как из университетского проекта собрать первое портфолио.', theme: 'lilac' },
    { id: 'open-camp', title: 'Открытый кампус', type: 'Экскурсия', date: addDays(today, 5), time: '16:30', buildingId: 'a', room: '204', description: 'Прогуляемся по кампусу, заглянем в лаборатории и познакомимся со студенческими командами.', theme: 'peach' },
    { id: 'robotics', title: 'Вечер робототехники', type: 'Воркшоп', date: addDays(today, 8), time: '17:00', buildingId: 'b', room: '412', description: 'Практикум студенческой лаборатории. Набор на эту встречу завершён.', closed: true, theme: 'teal' },
  ];
}

export const spaces = [
  { id: 'studio', title: 'Студия 201', kind: 'Переговорная', buildingId: 'c', seats: 8, description: 'Экран, доска и розетки у каждого места.', theme: 'lilac' },
  { id: 'focus', title: 'Зона «Фокус»', kind: 'Коворкинг', buildingId: 'c', seats: 16, description: 'Тихая зона для самостоятельной работы.', theme: 'teal' },
  { id: 'project', title: 'Проектная 412', kind: 'Аудитория', buildingId: 'b', seats: 12, description: 'Большой стол для командных встреч и проектор.', theme: 'peach' },
];
export const slots = ['10:00', '11:00', '12:00', '14:00', '15:00', '16:00'];
export const products = [
  { id: 'lunch', title: 'Комплексный обед', price: 320, description: 'Горячее блюдо, салат и напиток', icon: 'food' },
  { id: 'coffee', title: 'Кофе с собой', price: 140, description: 'Американо 250 мл в кафе кампуса', icon: 'coffee' },
  { id: 'printing', title: 'Печать в библиотеке', price: 80, description: 'Пакет на 20 страниц А4', icon: 'book' },
];
export const preferences = { schedule: true, grades: true, news: true, events: true, frequency: 'instant', browser: false };
