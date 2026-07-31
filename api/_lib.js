/* ============================================================
   Общий код серверных функций: база (Neon) + авторизация админки
   ============================================================ */
import { neon } from '@neondatabase/serverless';
import crypto from 'node:crypto';

/* — подключение к базе —
   Vercel-интеграция Neon/Postgres кладёт строку подключения в одну из
   этих переменных окружения. Берём первую, которая есть. */
const DB_URL =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  process.env.DATABASE_URL_UNPOOLED ||
  '';

let _sql = null;
export function db() {
  if (!DB_URL) throw new Error('NO_DB_URL');
  if (!_sql) _sql = neon(DB_URL);
  return _sql;
}

/* Таблица создаётся сама при первом обращении — SQL руками писать не нужно. */
let _ready = null;
export async function ensureTable() {
  if (_ready) return _ready;
  const sql = db();
  _ready = sql`
    CREATE TABLE IF NOT EXISTS leads (
      id          BIGSERIAL PRIMARY KEY,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
      name        TEXT NOT NULL,
      phone       TEXT NOT NULL,
      service     TEXT,
      comment     TEXT,
      page        TEXT,
      source      TEXT,
      status      TEXT NOT NULL DEFAULT 'new',
      note        TEXT
    )`.then(() => sql`CREATE INDEX IF NOT EXISTS leads_created_idx ON leads (created_at DESC)`);
  return _ready;
}

/* — доступ в админку —
   Логин и пароль задаются переменными окружения ADMIN_LOGIN / ADMIN_PASSWORD.
   Значения по умолчанию — те, что согласованы со студией. */
const ADMIN_LOGIN = process.env.ADMIN_LOGIN || 'permanentadmin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '1199permminsk1199';
const SECRET = process.env.AUTH_SECRET || ADMIN_PASSWORD + '::permanent-studio';
const COOKIE = 'ps_admin';
const TTL = 60 * 60 * 24 * 14; // 14 дней

const sign = payload => crypto.createHmac('sha256', SECRET).update(payload).digest('hex');
const safeEq = (a, b) => {
  const A = Buffer.from(String(a));
  const B = Buffer.from(String(b));
  return A.length === B.length && crypto.timingSafeEqual(A, B);
};

export function checkCredentials(login, password) {
  return safeEq(login || '', ADMIN_LOGIN) && safeEq(password || '', ADMIN_PASSWORD);
}

export function makeToken() {
  const exp = Math.floor(Date.now() / 1000) + TTL;
  return `${exp}.${sign(String(exp))}`;
}

export function tokenValid(token) {
  if (!token || !token.includes('.')) return false;
  const [exp, sig] = token.split('.');
  if (!/^\d+$/.test(exp) || Number(exp) < Date.now() / 1000) return false;
  try { return safeEq(sig, sign(exp)); } catch { return false; }
}

export function setSession(res, token) {
  res.setHeader('Set-Cookie',
    `${COOKIE}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${TTL}`);
}
export function clearSession(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`);
}

export function isAuthed(req) {
  const raw = req.headers.cookie || '';
  const hit = raw.split(';').map(s => s.trim()).find(s => s.startsWith(COOKIE + '='));
  return hit ? tokenValid(decodeURIComponent(hit.slice(COOKIE.length + 1))) : false;
}

/* — разбор тела запроса: JSON и обычная форма — */
export async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let raw = '';
  if (typeof req.body === 'string') raw = req.body;
  else {
    raw = await new Promise(resolve => {
      let d = '';
      req.on('data', c => { d += c; });
      req.on('end', () => resolve(d));
      req.on('error', () => resolve(''));
    });
  }
  if (!raw) return {};
  const type = req.headers['content-type'] || '';
  try {
    if (type.includes('application/json')) return JSON.parse(raw);
    return Object.fromEntries(new URLSearchParams(raw));
  } catch { return {}; }
}

export const clean = (v, max = 500) =>
  String(v ?? '').replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, max);

/* — уведомление о заявке на почту —
   Через Resend (api.resend.com): просто HTTPS-запрос, без SMTP-порта, который
   на serverless-хостингах часто закрыт. Пока RESEND_API_KEY не задан в Vercel,
   письмо не шлётся — заявка при этом всё равно сохраняется в базу. */
const DEFAULT_NOTIFY_EMAIL = 'studiapegas389@gmail.com';
const escHtml = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export async function notifyLead(lead) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return;

  const to = (process.env.NOTIFY_EMAIL || DEFAULT_NOTIFY_EMAIL).split(',').map(s => s.trim()).filter(Boolean);
  const from = process.env.NOTIFY_FROM || 'Permanent Studio <onboarding@resend.dev>';
  const row = (label, val) => val ? `<tr><td style="padding:4px 14px 4px 0;color:#857A7E;white-space:nowrap">${label}</td><td>${escHtml(val)}</td></tr>` : '';
  const html = `
    <div style="font:15px/1.5 -apple-system,'Segoe UI',Arial,sans-serif;color:#171214">
      <h2 style="margin:0 0 16px;font-size:18px">Новая заявка с сайта Permanent Studio</h2>
      <table cellpadding="0" cellspacing="0">
        ${row('Имя', lead.name)}
        ${row('Телефон', lead.phone)}
        ${row('Услуга', lead.service)}
        ${row('Комментарий', lead.comment)}
        ${row('Форма', lead.source)}
        ${row('Страница', lead.page)}
      </table>
      <p style="margin-top:20px"><a href="https://permanent1.site/admin" style="color:#D63A55">Открыть все заявки в админке →</a></p>
    </div>`;

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to, subject: `Новая заявка: ${lead.name}`, html })
    });
    if (!res.ok) console.error('notifyLead: resend', res.status, await res.text());
  } catch (e) {
    console.error('notifyLead failed:', e);
  }
}
