import { addDays } from './demo-source.js';

const subjects = {
  algorithms: ['Алгоритмы и структуры данных', 'Ирина Белова', 'Семинар'],
  math: ['Дискретная математика', 'Павел Крылов', 'Лекция'],
  design: ['Проектирование интерфейсов', 'Мария Тихонова', 'Практика'],
  programming: ['Основы программирования', 'Ирина Белова', 'Практика'],
  english: ['Английский язык', 'Ольга Синицына', 'Семинар'],
};

function getLessons(today, transfer) {
  const rows = [
    [0, 'algorithms', '10:30', '12:00', transfer ? 'b' : 'a', transfer ? '306' : '204', 'ПИ-101', transfer],
    [0, 'math', '12:20', '13:50', 'a', '210', 'ПИ-101'],
    [0, 'design', '14:10', '15:40', 'c', '201', 'ПИ-101'],
    [0, 'programming', '14:10', '15:40', 'b', '204', 'ПИ-102'],
    [1, 'programming', '10:30', '12:00', 'b', '412', 'ПИ-101'],
    [1, 'english', '12:20', '13:50', 'a', '315', 'ПИ-101'],
    [3, 'algorithms', '12:20', '13:50', 'b', '306', 'ПИ-101'],
    [4, 'design', '10:30', '12:00', 'c', '201', 'ПИ-101'],
    [7, 'algorithms', '10:30', '12:00', 'b', '306', 'ПИ-101'],
  ];
  return rows.map(([offset, key, start, end, buildingId, room, group, changed]) => {
    const date = addDays(today, offset);
    const [title, teacher, kind] = subjects[key];
    return {
      id: offset === 0 && key === 'algorithms' ? 'algorithms-transfer' : `${offset}-${key}`,
      date, title, teacher, kind, start, end, buildingId, room, group,
      change: changed ? {
        before: { buildingId: 'a', room: '204', start },
        at: `${date}T08:42:00+03:00`,
        source: 'Учебная часть · 1С:Университет (заглушка)',
      } : null,
    };
  });
}

const gradebooks = {
  anna: [['algorithms', 94, 5], ['math', 87, 4], ['design', 98, 5], ['programming', 92, 5], ['english', null, null]],
  max: [['algorithms', 88, 4], ['math', 96, 5], ['design', 91, 5], ['programming', 82, 4], ['english', null, null]],
};
function getGrades(results) {
  return results.map(([key, points, grade]) => {
    const [title, teacher] = subjects[key];
    return { title, teacher, points, grade };
  });
}

export class OneCUnavailable extends Error {
  constructor() {
    super('Заглушка 1С недоступна. Последние загруженные данные сохранены.');
  }
}

// Contract for the local stand. A university connector maps its response to this shape.
export function createOneCStub() {
  let available = true;
  let scenario = 'transfer';
  return {
    configure(settings) {
      ({ available, scenario } = settings);
    },
    read(today) {
      if (!available) throw new OneCUnavailable();
      return {
        version: `demo-${today}-${scenario === 'transfer' ? 2 : 1}`,
        lessons: getLessons(today, scenario === 'transfer'),
        grades: new Map(Object.entries(gradebooks).map(([id, results]) => [id, getGrades(results)])),
      };
    },
  };
}
