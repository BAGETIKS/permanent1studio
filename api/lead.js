/* Приём заявки с формы лендинга → запись в базу. Открытый эндпоинт. */
import { db, ensureTable, readBody, clean } from './_lib.js';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method' });

  const b = await readBody(req);
  const name = clean(b.name, 120);
  const phone = clean(b.phone, 40);
  const digits = phone.replace(/\D/g, '');

  if (!name || digits.length < 9) {
    return res.status(400).json({ ok: false, error: 'Проверьте имя и номер телефона' });
  }
  // простая защита от ботов: скрытое поле должно остаться пустым
  if (clean(b.website, 50)) return res.status(200).json({ ok: true });

  try {
    await ensureTable();
    const sql = db();
    const [row] = await sql`
      INSERT INTO leads (name, phone, service, comment, page, source)
      VALUES (${name}, ${phone}, ${clean(b.course || b.service, 160)},
              ${clean(b.comment, 1000)}, ${clean(b.page, 300)}, ${clean(b.source, 60) || 'landing'})
      RETURNING id`;
    return res.status(200).json({ ok: true, id: row.id });
  } catch (e) {
    console.error('lead insert failed:', e);
    return res.status(500).json({ ok: false, error: 'db' });
  }
}
