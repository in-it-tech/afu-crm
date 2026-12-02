// Сторож брифу api-gateway-clients, п. 1: адреса Xano не вшита в код CRM — усе йде через src/api/base.js.
// Відкат на Xano — лише змінною VITE_API_BASE (значення — у .env.example).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { API_BASE, ЗАГОЛОВКИ_КЛІЄНТА } from './base.js';

const SRC = fileURLToPath(new URL('..', import.meta.url));
const файли = (д) => readdirSync(д).flatMap((f) => (statSync(join(д, f)).isDirectory() ? файли(join(д, f)) : [join(д, f)]));

test('адреса Xano ніде не трапляється в коді src (тести можуть згадувати її як чужу адресу)', () => {
  const знайдено = файли(SRC)
    .filter((ф) => /\.(m?jsx?|tsx?|css|html|json)$/.test(ф) && !/\.test\.m?js$/.test(ф))
    .filter((ф) => /xdeg-kg7i-jjtu|\.xano\.io/.test(readFileSync(ф, 'utf8')));
  assert.deepEqual(знайдено, []);
});

test('база за замовчуванням — шлюз на нашому домені, не railway.app', () => {
  assert.equal(API_BASE, 'https://api.futsal.com.ua');
  assert.doesNotMatch(API_BASE, /railway\.app/);
});

test('заголовки клієнта: X-App-Client crm-web і X-App-Version', () => {
  assert.equal(ЗАГОЛОВКИ_КЛІЄНТА['X-App-Client'], 'crm-web');
  assert.ok(ЗАГОЛОВКИ_КЛІЄНТА['X-App-Version']);
});
