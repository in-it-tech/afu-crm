import test from 'node:test';
import assert from 'node:assert/strict';
import { деньПеред, хтоНаПосаді, пропозиціяЗакриття, тілоЗакриття } from './staffSingle.js';

const посади = [
  { id: 3, Position: 'Президент', single_staff: false },
  { id: 4, Position: 'Головний тренер', single_staff: true },
  { id: 5, Position: 'Тренер', single_staff: false },
];
const штаб = [
  { id: 50, people_id: 40, positions_id: 4, Relevance_of_the_record: true, Date: '2024-08-01' },
  { id: 51, people_id: 41, positions_id: 5, Relevance_of_the_record: true, Date: '2026-09-19' },
  { id: 52, people_id: 42, positions_id: 5, Relevance_of_the_record: true, Date: '2025-01-01' },
  { id: 53, people_id: 43, positions_id: 4, Relevance_of_the_record: false, Date: '2020-01-01' },
];

test('деньПеред: через межу місяця й року; порожня дата', () => {
  assert.equal(деньПеред('2026-09-19'), '2026-09-18');
  assert.equal(деньПеред('2026-03-01'), '2026-02-28');
  assert.equal(деньПеред('2027-01-01'), '2026-12-31');
  assert.equal(деньПеред(''), '');
});

test('хтоНаПосаді: лише чинні на цій посаді, крім цього запису й особи', () => {
  assert.deepEqual(хтоНаПосаді(штаб, { positions_id: '4', people_id: 41, крімId: 51 }).map((r) => r.id), [50]);
  assert.deepEqual(хтоНаПосаді(штаб, { positions_id: 5, people_id: 41, крімId: 51 }).map((r) => r.id), [52]);
  assert.deepEqual(хтоНаПосаді(штаб, { positions_id: 4, people_id: 40 }), []);
  assert.deepEqual(хтоНаПосаді(штаб, { positions_id: '' }), []);
});

test('Тренер → Головний тренер (клуби 46/38): закрити попереднього головного днем перед початком нового', () => {
  const п = пропозиціяЗакриття(посади, штаб, { positions_id: '4', people_id: 41, крімId: 51, date: '2026-09-19' });
  assert.equal(п.одиночна, true);
  assert.deepEqual(п.інші.map((r) => r.id), [50]);
  assert.equal(п.дата, '2026-09-18');
  assert.deepEqual(тілоЗакриття(п, true, п.дата), { close_ids: [50], prev_end_date: '2026-09-18' });
  assert.deepEqual(тілоЗакриття(п, false, п.дата), {});
});

test('«Президент» не одиночний (виправлення 18.12): кілька чинних — лише попередження', () => {
  const штабПрезиденти = [
    { id: 60, people_id: 60, positions_id: 3, Relevance_of_the_record: true },
    { id: 61, people_id: 61, positions_id: 3, Relevance_of_the_record: true },
  ];
  const п = пропозиціяЗакриття(посади, штабПрезиденти, { positions_id: 3, people_id: 62, date: '2026-12-21' });
  assert.equal(п.одиночна, false);
  assert.equal(п.інші.length, 2);
  assert.deepEqual(тілоЗакриття(п, true, п.дата), {});
});

test('неодиночна посада — лише попередження, без закриття', () => {
  const п = пропозиціяЗакриття(посади, штаб, { positions_id: 5, people_id: 99, date: '2026-12-01' });
  assert.equal(п.одиночна, false);
  assert.equal(п.інші.length, 2);
  assert.deepEqual(тілоЗакриття(п, true, п.дата), {});
});
