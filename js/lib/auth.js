/*
  الحساب: بابين على نفس الحساب — جوجل للي عنده، واسم مستخدم وكلمة سر للي مش عنده.
  الباب التاني مابيحتاجش إيميل، فبيدّي كود استرجاع مرة واحدة وقت التسجيل،
  وهو الطريق الوحيد للرجوع لو كلمة السر ضاعت.

  الحساب مش بوابة: كل حاجة في التطبيق شغالة من غيره زي ما هي.
  البيانات محمية في الداتابيز نفسها: كل واحد بيقرا ويكتب صفه هو بس.
*/
const SB = 'https://eszjrjtitrmkbjjkdntg.supabase.co';
const KEY = 'sb_publishable_Fliw91X0sveYlmgnVEzwzg_vUNqh_t9';
const MAIL = 'id.siraj.test';          // دومين داخلي محجوز — مفيش إيميل بيتبعت عليه
const LS = 'siraj-auth';
const INV = 'siraj-invite';

const base = { apikey: KEY };

function load() {
  try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { return null; }
}
function save(s) {
  try {
    if (!s) localStorage.removeItem(LS);
    else localStorage.setItem(LS, JSON.stringify(s));
  } catch (e) {}
}

export function normUser(u) {
  return String(u || '').trim().toLowerCase().replace(/\s+/g, '');
}

/* الكود: ١٦ حرف من غير الحروف اللي بتتلخبط (O/0 و I/1) */
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function makeCode() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  let s = '';
  for (let i = 0; i < 16; i++) {
    if (i && i % 4 === 0) s += '-';
    s += ALPHA[b[i] % ALPHA.length];
  }
  return s;
}
export function cleanCode(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }

async function sha256(text) {
  const buf = new TextEncoder().encode(text);
  const h = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

function sessionFrom(tok) {
  if (!tok || !tok.access_token) return null;
  return {
    access_token: tok.access_token,
    refresh_token: tok.refresh_token || '',
    expires_at: Date.now() + (Number(tok.expires_in || 3600) - 30) * 1000,
    user_id: (tok.user && tok.user.id) || '',
    email: (tok.user && tok.user.email) || '',
    provider: (tok.user && tok.user.app_metadata && tok.user.app_metadata.provider) || '',
  };
}

async function refresh(s) {
  if (!s || !s.refresh_token) return null;
  try {
    const r = await fetch(`${SB}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: { ...base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: s.refresh_token }),
    });
    const j = await r.json();
    const ns = sessionFrom(j);
    if (!ns) return null;
    ns.user_id = ns.user_id || s.user_id;
    ns.email = ns.email || s.email;
    ns.provider = ns.provider || s.provider;
    save(ns);
    return ns;
  } catch (e) { return null; }
}

export function current() { return load(); }

async function token() {
  let s = load();
  if (!s) return null;
  if (s.expires_at && s.expires_at < Date.now()) s = await refresh(s);
  return s;
}

/* ---------- نداءات ---------- */
async function post(path, body, headers = {}) {
  const r = await fetch(SB + path, {
    method: 'POST',
    headers: { ...base, 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body || {}),
  });
  let j = null;
  try { j = await r.json(); } catch (e) { j = null; }
  return { status: r.status, ok: r.ok, body: j };
}

async function rpc(fn, args) {
  const s = await token();
  const r = await fetch(`${SB}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: {
      ...base,
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + ((s && s.access_token) || KEY),
    },
    body: JSON.stringify(args || {}),
  });
  let j = null;
  try { j = await r.json(); } catch (e) { j = null; }
  return { ok: r.ok, body: j, status: r.status };
}

export async function profile() {
  const s = await token();
  if (!s) return null;
  try {
    const r = await fetch(`${SB}/rest/v1/profiles?select=id,username,display_name,avatar_url,invite_code,invited_by&id=eq.${s.user_id}`, {
      headers: { ...base, Authorization: 'Bearer ' + s.access_token },
    });
    if (!r.ok) return null;
    const rows = await r.json();
    const p = Array.isArray(rows) ? rows[0] : null;
    if (p) p.email = s.email;
    return p || null;
  } catch (e) { return null; }
}

export async function patchProfile(patch) {
  const s = await token();
  if (!s) return { ok: false, error: 'no_session' };
  try {
    const r = await fetch(`${SB}/rest/v1/profiles?id=eq.${s.user_id}`, {
      method: 'PATCH',
      headers: { ...base, 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.access_token, Prefer: 'return=representation' },
      body: JSON.stringify(patch),
    });
    if (!r.ok) {
      let code = '';
      try { const j = await r.json(); code = j.code || ''; } catch (e) {}
      return { ok: false, error: code === '23505' ? 'taken' : 'failed' };
    }
    return { ok: true };
  } catch (e) { return { ok: false, error: 'net' }; }
}

/* ---------- اسم المستخدم ---------- */
export async function usernameFree(u) {
  const r = await rpc('siraj_username_free', { p_username: normUser(u) });
  return r.ok ? r.body === true : null;
}

export async function signUpUsername(username, password) {
  const u = normUser(username);
  const email = `${u}@${MAIL}`;
  const free = await usernameFree(u);
  if (free === false) return { ok: false, error: 'taken' };

  const r = await post('/auth/v1/signup', { email, password });
  if (!r.ok || !r.body || !r.body.access_token) {
    const c = (r.body && (r.body.error_code || r.body.msg)) || '';
    if (/already|exists/i.test(c)) return { ok: false, error: 'taken' };
    if (/weak|password/i.test(c)) return { ok: false, error: 'weak' };
    return { ok: false, error: 'failed' };
  }
  const s = sessionFrom(r.body);
  s.email = email;
  s.provider = 'email';
  save(s);

  const code = makeCode();
  const hash = await sha256('siraj:' + cleanCode(code));
  const p = await patchProfile({ username: u, recovery_hash: hash });
  if (!p.ok) {
    await signOut();
    return { ok: false, error: p.error === 'taken' ? 'taken' : 'failed' };
  }
  // الحساب الجديد اللي جاي من لينك دعوة لازم يتسجل على صاحب اللينك،
  // وإلا الرابط بيشتغل والدعوة بتضيع وعداد الداعي يفضل صفر
  await claimInvite();
  return { ok: true, code };
}

export async function signInUsername(username, password) {
  const u = normUser(username);
  const r = await post('/auth/v1/token?grant_type=password', { email: `${u}@${MAIL}`, password });
  if (!r.ok || !r.body || !r.body.access_token) {
    const c = (r.body && (r.body.error_code || r.body.error || r.body.msg)) || '';
    if (/invalid|credentials/i.test(c)) return { ok: false, error: 'bad' };
    return { ok: false, error: 'failed' };
  }
  const s = sessionFrom(r.body);
  s.email = `${u}@${MAIL}`;
  s.provider = 'email';
  save(s);
  return { ok: true };
}

export async function recoverWithCode(username, code) {
  const u = normUser(username);
  const hash = await sha256('siraj:' + cleanCode(code));
  const r = await rpc('siraj_recover', { p_username: u, p_hash: hash });
  const b = r.body || {};
  if (!b.ok) return { ok: false, error: b.error || 'failed' };
  const s = await post('/auth/v1/token?grant_type=password', { email: b.email, password: b.password });
  if (!s.ok || !s.body || !s.body.access_token) return { ok: false, error: 'failed' };
  const ses = sessionFrom(s.body);
  ses.email = b.email;
  ses.provider = 'email';
  save(ses);
  return { ok: true };
}

/* بعد الدخول بكود الاسترجاع: المستخدم يحدد كلمة سر بنفسه */
export async function setPassword(pw) {
  const s = await token();
  if (!s) return { ok: false, error: 'no_session' };
  try {
    const r = await fetch(`${SB}/auth/v1/user`, {
      method: 'PUT',
      headers: { ...base, 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.access_token },
      body: JSON.stringify({ password: pw }),
    });
    return { ok: r.ok };
  } catch (e) { return { ok: false, error: 'net' }; }
}

/* ---------- جوجل ---------- */
export function signInGoogle(invite) {
  if (invite) { try { localStorage.setItem(INV, String(invite)); } catch (e) {} }
  const back = location.origin + location.pathname;
  const url = `${SB}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(back)}`;
  location.href = url;
}

/* رجوع من جوجل: التوكنات في آخر اللينك، بناخدها وننضف اللينك */
export async function handleRedirect() {
  const h = String(location.hash || '');
  if (!/access_token=/.test(h)) return false;
  const p = new URLSearchParams(h.replace(/^#/, ''));
  const tok = {
    access_token: p.get('access_token'),
    refresh_token: p.get('refresh_token'),
    expires_in: p.get('expires_in') || 3600,
    user: null,
  };
  const s = sessionFrom(tok);
  if (!s) return false;
  save(s);
  try { history.replaceState(null, '', location.pathname + location.search + '#/progress'); } catch (e) {}
  const pr = await profile();
  if (pr) { s.email = pr.email || s.email; s.provider = 'google'; save({ ...s, ...load(), email: s.email }); }
  await claimInvite();
  return true;
}

/* ---------- الدعوة ---------- */
export async function claimInvite() {
  let code = '';
  try { code = localStorage.getItem(INV) || ''; } catch (e) {}
  if (!code) {
    const m = /[?&]inv=([A-Za-z0-9]+)/.exec(location.search + location.hash);
    if (m) code = m[1];
  }
  if (!code) return false;
  const r = await rpc('siraj_claim_invite', { p_code: code });
  if (r.ok) { try { localStorage.removeItem(INV); } catch (e) {} return true; }
  return false;
}

/* قايمة الحسابات: دالة في الداتابيز بترجّع صفوف بس لصاحب التطبيق.
   أي حساب تاني بيرجع فاضي — مفيش عمود صلاحيات ولا حاجة تتفتح لغيره. */
export async function accountsList() {
  const r = await rpc('siraj_all_accounts', {});
  return r.ok && Array.isArray(r.body) ? r.body : null;
}

export async function inviteCount() {
  const r = await rpc('siraj_invite_count', {});
  return r.ok && typeof r.body === 'number' ? r.body : null;
}

export async function signOut() {
  const s = load();
  save(null);
  if (!s) return;
  try {
    await fetch(`${SB}/auth/v1/logout`, { method: 'POST', headers: { ...base, Authorization: 'Bearer ' + s.access_token } });
  } catch (e) {}
}

/* ---------- حالة الحساب للواجهة ---------- */
export async function state() {
  const s = await token();
  if (!s) return { signedIn: false };
  const p = await profile();
  return {
    signedIn: true,
    email: s.email,
    provider: s.provider || (s.email && !s.email.endsWith('@' + MAIL) ? 'google' : 'email'),
    username: p ? p.username : '',
    inviteCode: p ? p.invite_code : '',
    invitees: await inviteCount(),
    displayName: p ? p.display_name : '',
  };
}
