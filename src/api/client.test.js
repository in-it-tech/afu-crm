// Токени — латиницею: значення заголовків HTTP лише ASCII.
// Прийом нового токена з X-AFU-Token (бриф api-gateway-clients, п. 3): для токена працівника і токена клубу.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// localStorage і fetch — підставні, до імпорту клієнта
const сховище = new Map();
globalThis.localStorage = {
  getItem: (к) => (сховище.has(к) ? сховище.get(к) : null),
  setItem: (к, v) => сховище.set(к, String(v)),
  removeItem: (к) => сховище.delete(к),
};
let відповіді = [];
const надіслано = [];
globalThis.fetch = async (url, init) => {
  надіслано.push({ url: String(url), headers: init.headers });
  const { заголовки = {}, тіло = '{}', статус = 200 } = відповіді.shift() ?? {};
  return new Response(тіло, { status: статус, headers: заголовки });
};

const { crm, club, token, новийТокен } = await import('./client.js');
const { клубнаСесія } = await import('../auth/clubSession.js');

beforeEach(() => {
  сховище.clear();
  відповіді = [];
  надіслано.length = 0;
});

test('працівник: X-AFU-Token є → токен замінено, наступний запит іде з новим', async () => {
  token.set('old');
  відповіді.push({ заголовки: { 'X-AFU-Token': 'new' } }, {});
  await crm.get('/seasons');
  assert.equal(token.get(), 'new');
  await crm.get('/seasons');
  assert.equal(надіслано[0].headers.Authorization, 'Bearer old');
  assert.equal(надіслано[1].headers.Authorization, 'Bearer new');
});

test('працівник: заголовка немає, порожній або такий самий → нічого не міняється', async () => {
  token.set('old');
  відповіді.push({}, { заголовки: { 'X-AFU-Token': '' } }, { заголовки: { 'X-AFU-Token': 'old' } }, { заголовки: { 'X-AFU-Token': 'Bearer old' } });
  for (let i = 0; i < 4; i++) await crm.get('/seasons');
  assert.equal(token.get(), 'old');
});

test('клуб: замінюється токен клубу, токен працівника не чіпається', async () => {
  token.set('staff');
  клубнаСесія.set({ token: 'club-old', expires_at: Date.now() + 3600e3, as_admin: false, account: { id: 1, name: 'Клуб' } });
  відповіді.push({ заголовки: { 'X-AFU-Token': 'club-new' } }, {});
  await club.get('/me');
  assert.equal(клубнаСесія.get().token, 'club-new');
  assert.equal(клубнаСесія.get().account.id, 1);
  assert.equal(token.get(), 'staff');
  await club.get('/me');
  assert.equal(надіслано[1].headers.Authorization, 'Bearer club-new');
});

test('працівник: токен клубу не чіпається', async () => {
  token.set('staff');
  клубнаСесія.set({ token: 'club', expires_at: Date.now() + 3600e3, as_admin: false, account: null });
  відповіді.push({ заголовки: { 'X-AFU-Token': 'staff-new' } });
  await crm.get('/seasons');
  assert.equal(token.get(), 'staff-new');
  assert.equal(клубнаСесія.get().token, 'club');
});

test('запит без токена заголовок ігнорує', async () => {
  відповіді.push({ заголовки: { 'X-AFU-Token': 'foreign' } });
  await crm.get('/seasons');
  assert.equal(token.get(), '');
});

test('відповідь не з нашої бази (відкат на Xano) — заголовок ігноруємо', () => {
  assert.equal(новийТокен({ заголовок: 'new', надісланий: 'old', адреса: 'https://xdeg-kg7i-jjtu.f2.xano.io/api:6HPZ3cxp/x' }), null);
  assert.equal(новийТокен({ заголовок: 'new', надісланий: 'old', адреса: 'https://api.futsal.com.ua/api:6HPZ3cxp/x' }), 'new');
});

test('кожен запит несе X-App-Client і X-App-Version і йде на шлюз', async () => {
  відповіді.push({});
  await crm.get('/seasons');
  assert.equal(надіслано[0].headers['X-App-Client'], 'crm-web');
  assert.ok(надіслано[0].headers['X-App-Version']);
  assert.match(надіслано[0].url, /^https:\/\/api\.futsal\.com\.ua\/api:6HPZ3cxp\/seasons/);
});

test('401 після заміни обробляється як звичайно (кидає ApiError)', async () => {
  token.set('new');
  відповіді.push({ статус: 401, тіло: '{"message":"Unauthorized"}' });
  await assert.rejects(crm.get('/seasons'), (e) => e.status === 401);
});
