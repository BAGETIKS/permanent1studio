/* Приём заявки с формы лендинга → запись в базу + письмо на почту. Открытый эндпоинт. */
import { db, ensureTable, readBody, clean, notifyLead } from './_lib.js';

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

  const service = clean(b.course || b.service, 160);
  const comment = clean(b.comment, 1000);
  const page = clean(b.page, 300);
  const source = clean(b.source, 60) || 'landing';

  try {
    await ensureTable();
    const sql = db();
    const [row] = await sql`
      INSERT INTO leads (name, phone, service, comment, page, source)
      VALUES (${name}, ${phone}, ${service}, ${comment}, ${page}, ${source})
      RETURNING id`;
    // ждём отправку письма здесь: Vercel обрывает фоновые promise сразу после ответа,
    // поэтому fire-and-forget письмо просто не успело бы уйти. Сбой почты не роняет заявку.
    await notifyLead({ name, phone, service, comment, page, source });
    return res.status(200).json({ ok: true, id: row.id });
  } catch (e) {
    console.error('lead insert failed:', e);
    return res.status(500).json({ ok: false, error: 'db' });
  }
}
