// Єдина точка адреси сервера (бриф afu-futzal docs/briefs/api-gateway-clients.md, п. 1, крок 2 роадмапи 1.3).
// Типово — шлюз на нашому домені; він поки прозоро пересилає все в Xano, а в день перемикання поведе на
// новий сервер без нової збірки. Відкат — VITE_API_BASE у Vercel на стару адресу (див. .env.example) і
// повторний деплой, без змін коду. Адресу Xano в src не пишемо (сторож — src/api/base.test.js).
const ТИПОВА = 'https://api.futsal.com.ua';

const зСередовища = (() => {
  try {
    return import.meta.env?.VITE_API_BASE;
  } catch {
    return undefined;
  }
})();

export const API_BASE = String(зСередовища || ТИПОВА).replace(/\/+$/, '');
export const API_HOST = new URL(API_BASE).host;

// Заголовки клієнта (бриф, п. 2): журнал шлюзу показує, хто й з якої збірки ходить. Особистих даних немає.
// __APP_VERSION__ підставляє vite.config.js (короткий хеш коміту й дата збірки); у тестах node його немає.
/* global __APP_VERSION__ */
export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';
export const ЗАГОЛОВКИ_КЛІЄНТА = { 'X-App-Client': 'crm-web', 'X-App-Version': APP_VERSION };
