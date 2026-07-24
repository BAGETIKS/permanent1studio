/* Заявки для админки: список, смена статуса и заметки, удаление.
   Доступ только с cookie-сессией (см. api/login.js). */
import { db, ensureTable, readBody, clean, isAuthed } from './_lib.js';

const STATUSES = ['new', 'work', 'booked', 'done', 'reject'];

export default async function handler(req, res) {
  if (!isAuthed(req)) return res.status(401).json({ ok: false, error: 'auth' });

  try {
    await ensureTable();
    const sql = db();

    if (req.method === 'GET') {
      const rows = await sql`
        SELECT id, created_at, name, phone, service, comment, page, source, status, note
        FROM leads ORDER BY created_at DESC LIMIT 1000`;
      const [stat] = await sql`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE status = 'new')::int AS new,
          COUNT(*) FILTER (WHERE created_at >= now() - interval '7 days')::int AS week,
          COUNT(*) FILTER (WHERE created_at >= date_trunc('day', now()))::int AS today
        FROM leads`;
      return res.status(200).json({ ok: true, leads: rows, stat });
    }

    if (req.method === 'PATCH' || req.method === 'PUT') {
      const b = await readBody(req);
      const id = parseInt(b.id, 10);
      if (!id) return res.status(400).json({ ok: false, error: 'id' });
      if (b.status !== undefined) {
        const st = clean(b.status, 20);
        if (!STATUSES.includes(st)) return res.status(400).json({ ok: false, error: 'status' });
        await sql`UPDATE leads SET status = ${st} WHERE id = ${id}`;
      }
      if (b.note !== undefined) {
        await sql`UPDATE leads SET note = ${clean(b.note, 1000)} WHERE id = ${id}`;
      }
      return res.status(200).json({ ok: true });
    }

    if (req.method === 'DELETE') {
      const b = await readBody(req);
      const id = parseInt(b.id || req.query?.id, 10);
      if (!id) return res.status(400).json({ ok: false, error: 'id' });
      await sql`DELETE FROM leads WHERE id = ${id}`;
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ ok: false });
  } catch (e) {
    console.error('leads api failed:', e);
    return res.status(500).json({ ok: false, error: String(e.message || e) });
  }
}
