import settings from './settings.json';

export const API_BASE_URL = settings.apiBaseUrl.replace(/\/+$/, '');
export const USER_STORAGE_KEY = 'azkopos.user';

export async function apiFetch(input, options = {}) {
  const storedUser = sessionStorage.getItem(USER_STORAGE_KEY);
  const token = storedUser ? JSON.parse(storedUser).token : null;
  const headers = new Headers(options.headers);

  if (typeof token === 'string' && token.trim()) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  return fetch(input, { ...options, headers });
}
