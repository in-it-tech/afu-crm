import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { crm } from '../api/client.js';
import { Field, Toggle, personName } from './ui.jsx';
import { пропозиціяЗакриття, тілоЗакриття } from '../utils/staffSingle.js';

/**
 * «Завершити попереднього» для штабу (differences.md п. 25): «Додати в штаб», «Змінити» і погодження в «Модерації».
 * Одиночна посада й на ній уже хтось чинний — галочка (типово увімкнена) і дата «день перед початком нового».
 * Інші посади — лише попередження. Повертає { тіло, неготово, ui }: `тіло` додати до запиту.
 * `date` не задано, але є `крімId` — береться дата початку самого запису (зміна посади в наявному записі).
 */
export function useЗакриттяПопереднього({ clubId, positions, positions_id, people_id, крімId, date }) {
  // Той самий ключ і запит, що вкладка «Штаб» клубу (без «колишніх») — кеш спільний.
  const штаб = useQuery({ queryKey: ['staff', clubId, false], queryFn: () => crm.get(`/clubs/${clubId}/staff`, { all: false }), enabled: !!clubId });
  const [закрити, setЗакрити] = useState(true);
  const [дата, setДата] = useState(null);
  const початок = date || штаб.data?.find((r) => r.id === крімId)?.Date || '';
  const п = пропозиціяЗакриття(positions, штаб.data, { positions_id, people_id, крімId, date: початок });
  const датаЗакриття = дата ?? п.дата;
  const тіло = тілоЗакриття(п, закрити, датаЗакриття);
  const неготово = !!тіло.close_ids && !датаЗакриття;
  const імена = п.інші.map((r) => personName(r._people) || `запис ${r.id}`).join(', ');
  let ui = null;
  if (п.інші.length && п.одиночна) {
    ui = (
      <div className="warn-box">
        <Toggle checked={закрити} onChange={setЗакрити} label={`Завершити роботу попереднього на посаді «${п.посада}»: ${імена}`} />
        {закрити ? (
          <Field label="Дата завершення попереднього" hint="За замовчуванням — день перед датою початку нового">
            <input type="date" value={датаЗакриття} onChange={(e) => setДата(e.target.value)} required />
          </Field>
        ) : (
          <div>
            Без завершення на посаді «{п.посада}» буде {п.інші.length + 1} чинних. У матчах і застосунку може показуватись не та людина.
          </div>
        )}
      </div>
    );
  } else if (п.інші.length) {
    ui = (
      <div className="warn-box">
        На посаді «{п.посада}» вже є {п.інші.length} чинн{п.інші.length === 1 ? 'ий' : 'их'}: {імена}
      </div>
    );
  }
  return { тіло, неготово, ui };
}
