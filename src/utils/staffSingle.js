// Штаб: одиночні посади й «завершити попереднього» (differences.md п. 25, рішення Андрія 18.12).
// Одиночна — лише «Головний тренер» (сервер віддає `single_staff` у /positions; «Президент» і «Тренер» можуть бути
// в кількох): CRM пропонує завершити попереднього датою «день перед початком нового». Решта посад — лише
// попередження «на посаді вже є N чинних».

/** День перед датою YYYY-MM-DD; порожньо — якщо дати немає. */
export function деньПеред(d) {
  if (!d) return '';
  const t = Date.parse(`${d}T00:00:00Z`);
  return Number.isNaN(t) ? '' : new Date(t - 86400000).toISOString().slice(0, 10);
}

/** Чинні записи штабу клубу на цій посаді, крім цього запису й цієї особи. */
export function хтоНаПосаді(штаб, { positions_id, people_id, крімId }) {
  const посада = Number(positions_id);
  if (!посада) return [];
  return (штаб || []).filter(
    (r) => r.Relevance_of_the_record === true && Number(r.positions_id) === посада && r.id !== крімId && (people_id == null || r.people_id !== people_id)
  );
}

/** Що пропонувати: одиночна посада, хто вже на ній, типова дата завершення. */
export function пропозиціяЗакриття(посади, штаб, ціль) {
  const посада = (посади || []).find((p) => p.id === Number(ціль.positions_id));
  return {
    одиночна: посада?.single_staff === true,
    посада: посада?.Position || '',
    інші: хтоНаПосаді(штаб, ціль),
    дата: деньПеред(ціль.date),
  };
}

/** Додатки до тіла запиту: close_ids і prev_end_date, якщо закриваємо; інакше — нічого. */
export function тілоЗакриття(п, закрити, дата) {
  if (!п.одиночна || !п.інші.length || !закрити) return {};
  return { close_ids: п.інші.map((r) => r.id), prev_end_date: дата };
}
