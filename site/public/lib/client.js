export async function api(path, method = 'GET', body = undefined) {
  const response = await fetch('/api' + path, {
    method,
    headers: method === 'GET' ? {} : { 'Content-Type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
    cache: 'no-store',
  }).catch(() => { throw new Error('Нет связи с сервером.'); });
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error ?? 'Не удалось выполнить запрос.');
    error.status = response.status;
    throw error;
  }
  return result;
}

const cacheKey = 'smartcampus:offline';
export function saveOffline(data) {
  const { profile, buildings, schedule } = data;
  try {
    sessionStorage.setItem(cacheKey, JSON.stringify({ profile, buildings, schedule }));
  } catch {
    // Private browsing may disable storage.
  }
}
export function readOffline() {
  try {
    const snapshot = JSON.parse(sessionStorage.getItem(cacheKey));
    return snapshot ? {
      ...snapshot, events: [], notifications: [], announcements: [], grades: [],
      preferences: {}, tickets: [], spaces: [], bookings: [], occupied: [], slots: [],
      products: [], payments: [], registrations: [], directory: [],
    } : null;
  } catch {
    return null;
  }
}
export function clearOffline() {
  sessionStorage.removeItem(cacheKey);
}
