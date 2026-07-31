/* Вход в админку: логин + пароль → cookie-сессия. */
import { readBody, clean, checkCredentials, makeToken, setSession, clearSession, isAuthed } from './_lib.js';

export default async function handler(req, res) {
  // GET — проверка, есть ли активная сессия (admin.html спрашивает при загрузке)
  if (req.method === 'GET') return res.status(200).json({ ok: isAuthed(req) });

  // DELETE — выход
  if (req.method === 'DELETE') {
    clearSession(res);
    return res.status(200).json({ ok: true });
  }

  if (req.method !== 'POST') return res.status(405).json({ ok: false });

  const b = await readBody(req);
  if (!checkCredentials(clean(b.login, 100), clean(b.password, 200))) {
    await new Promise(r => setTimeout(r, 600)); // притормаживаем перебор
    return res.status(401).json({ ok: false, error: 'Неверный логин или пароль' });
  }
  setSession(res, makeToken());
  return res.status(200).json({ ok: true });
}
