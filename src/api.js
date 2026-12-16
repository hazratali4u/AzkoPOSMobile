import settings from './settings.json';

export const API_BASE_URL = settings.apiBaseUrl.replace(/\/+$/, '');
