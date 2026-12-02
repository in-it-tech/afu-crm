import { клубнаСесія } from '../auth/clubSession.js';
import { API_BASE, API_HOST, ЗАГОЛОВКИ_КЛІЄНТА } from './base.js';

// Один клієнт для трьох API-груп Xano. Токен лежить у localStorage і йде в
// кожен запит заголовком Authorization, як в ADMIN АФУ. Хост — з base.js
// (шлюз api.futsal.com.ua); шляхи груп ті самі, що в Xano.
export const API = {
  crm: `${API_BASE}/api:6HPZ3cxp`, // група crm — усе, що пише CRM
  base: `${API_BASE}/api:DSaYr0P-`, // група Default — публічні читання, спільні з ADMIN і фан-застосунком
  auth: `${API_BASE}/api:97fj3W2I`, // група authentication — auth/login, auth/me
};

const безBearer = (t) => String(t || '').replace(/^Bearer\s+/i, '');

/**
 * Новий токен у відповіді (бриф api-gateway-clients, п. 3). Після перемикання новий сервер обміняє старий
 * токен Xano і поверне свій у `X-AFU-Token` — його зберігаємо замість того, яким був підписаний запит.
 * Повертає новий токен або null: заголовка немає, він порожній, такий самий, запит без токена чи відповідь
 * прийшла не з нашої бази. Поки шлюз заголовка не дає — завжди null.
 * У браузері заголовок видно лише з Access-Control-Expose-Headers від сервера — це зробить новий сервер.
 */
export function новийТокен({ заголовок, надісланий, адреса, нашХост = API_HOST }) {
  const новий = безBearer(заголовок).trim();
  if (!новий || !надісланий) return null;
  if (новий === безBearer(надісланий)) return null;
  let хост;
  try {
    хост = new URL(адреса).host;
  } catch {
    return null;
  }
  return хост === нашХост ? новий : null;
}

const КЛЮЧ = 'afu-crm-token';

export const token = {
  get: () => {
    try {
      return localStorage.getItem(КЛЮЧ) || '';
    } catch {
      return '';
    }
  },
  set: (t) => {
    try {
      t ? localStorage.setItem(КЛЮЧ, t) : localStorage.removeItem(КЛЮЧ);
    } catch {
      /* приватний режим */
    }
  },
};

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

// Кабінет клубу (задача 1.3): свій токен (auth-таблиця club_account) і свій
// обробник 401 — прострочений токен клубу закриває лише кабінет клубу, а не
// вхід співробітника АФУ.
let onClubUnauthorized = () => {};
export const setClubUnauthorizedHandler = (fn) => {
  onClubUnauthorized = fn;
};

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.message || `HTTP ${status}`);
    this.status = status;
    this.code = body?.code;
    this.body = body;
  }
}

/**
 * request('crm', '/seasons')                          — GET
 * request('crm', '/seasons', { method: 'POST', body })  — JSON
 * request('crm', '/clubs/1/image', { method: 'POST', form: FormData })
 * request('crm', '/tournaments', { query: { season_id: 3 } })
 */
export async function request(group, path, { method = 'GET', body, form, query, auth = true, as = 'staff' } = {}) {
  const url = new URL(API[group] + path);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
    }
  }
  const headers = { ...ЗАГОЛОВКИ_КЛІЄНТА };
  const t = as === 'club' ? клубнаСесія.get()?.token || '' : token.get();
  const підписано = auth && t;
  if (підписано) headers.Authorization = t.startsWith('Bearer ') ? t : `Bearer ${t}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(url, {
    method,
    headers,
    body: form ? form : body !== undefined ? JSON.stringify(body) : undefined,
  });

  // Замінюємо саме той токен, яким підписано запит: клубу — у сесії клубу, працівника — свій.
  // Паралельні відповіді: лишається остання; запити, що вже летять зі старим, не чіпаємо.
  const замінити = підписано && новийТокен({ заголовок: res.headers?.get?.('X-AFU-Token'), надісланий: t, адреса: url.href });
  if (замінити) {
    if (as === 'club') {
      const сесія = клубнаСесія.get();
      if (сесія && сесія.token === t) клубнаСесія.set({ ...сесія, token: замінити });
    } else if (token.get() === t) {
      token.set(замінити);
    }
  }

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (res.status === 401 && auth) (as === 'club' ? onClubUnauthorized : onUnauthorized)();
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

// Кабінет клубу: ендпоінти crm/club/… з токеном клубу. Вхід — без токена.
export const club = {
  get: (path, query) => request('crm', '/club' + path, { query, as: 'club' }),
  post: (path, body) => request('crm', '/club' + path, { method: 'POST', body, as: 'club' }),
  put: (path, body) => request('crm', '/club' + path, { method: 'PUT', body, as: 'club' }),
  del: (path) => request('crm', '/club' + path, { method: 'DELETE', as: 'club' }),
  upload: (path, form) => request('crm', '/club' + path, { method: 'POST', form, as: 'club' }),
  login: (email, password) => request('crm', '/club/auth/login', { method: 'POST', body: { email, password }, auth: false }),
};

// Зручні короткі виклики для групи crm
export const crm = {
  get: (path, query) => request('crm', path, { query }),
  post: (path, body) => request('crm', path, { method: 'POST', body }),
  patch: (path, body) => request('crm', path, { method: 'PATCH', body }),
  put: (path, body) => request('crm', path, { method: 'PUT', body }),
  del: (path) => request('crm', path, { method: 'DELETE' }),
  upload: (path, form) => request('crm', path, { method: 'POST', form }),
};
