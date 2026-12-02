// Data layer. The local cache is always the source the UI reads from; when
// Supabase is configured, changes are queued, pushed, and pulled in realtime.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { DEFAULTS } from './defaults.js';

export const cloudEnabled = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
const LS = 'jadwal-sehat-v2';
const KEYS = ['settings', 'habits', 'exercise', 'meals'];
const SUPABASE_ESM = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';

const fresh = () => ({ kv: {}, checks: {}, pending: [], members: {}, lastSync: null });
let cache = load();
let sb = null;
let session = null;
let channel = null;
let timer = null;
let status = cloudEnabled ? 'connecting' : 'local'; // local | connecting | online | offline | error
let signingOut = false;
const lostListeners = new Set();
let serverHasSettings = true;
let notMember = false;
let flushing = false;
const listeners = new Set();

function load() {
  try {
    const c = JSON.parse(localStorage.getItem(LS));
    if (c && typeof c === 'object') return { ...fresh(), ...c };
  } catch (e) { /* storage unavailable */ }
  return fresh();
}
function persist() { try { localStorage.setItem(LS, JSON.stringify(cache)); } catch (e) { /* ignore */ } }
function emit() { listeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } }); }
function setStatus(s) { status = s; emit(); }

export const onChange = (f) => listeners.add(f);
export const onSessionLost = (f) => lostListeners.add(f);
function sessionLost() { session = null; lostListeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } }); }
const isAuthError = (e) => Boolean(e) && (e.status === 401 || e.code === 'PGRST301' || /jwt|not authenticated/i.test(e.message || ''));
export const getStatus = () => ({ status, pending: cache.pending.length, lastSync: cache.lastSync });
export const isNotMember = () => notMember;

// ---------- reads ----------
export const get = (key) => cache.kv[key] ?? DEFAULTS[key]();
export const getCheck = (day, id) => cache.checks[day] && cache.checks[day][id];
export function me() {
  if (!session) return null;
  const { id, email } = session.user;
  return { id, email, name: cache.members[id] || (email || '').split('@')[0] };
}
export const memberName = (id) => (id && cache.members[id]) || null;
export const exportData = () => ({ exportedAt: new Date().toISOString(), kv: cache.kv, checks: cache.checks, members: cache.members });

// ---------- writes ----------
function applyLocal(op) {
  if (op.t === 'kv') { cache.kv[op.key] = op.value; return; }
  if (op.done) {
    (cache.checks[op.day] ||= {})[op.id] = { by: session ? session.user.id : null };
  } else if (cache.checks[op.day]) {
    delete cache.checks[op.day][op.id];
    if (!Object.keys(cache.checks[op.day]).length) delete cache.checks[op.day];
  }
}
function enqueue(op) {
  applyLocal(op);
  if (!cloudEnabled) { persist(); emit(); return; }
  const same = (p) => p.t === op.t && (op.t === 'kv' ? p.key === op.key : p.day === op.day && p.id === op.id);
  cache.pending = cache.pending.filter((p) => !same(p));
  cache.pending.push(op);
  persist(); emit();
  flush();
}
export function setCheck(day, id, done) { enqueue({ t: 'chk', day, id, done: !!done }); }
export function setKV(key, value) { enqueue({ t: 'kv', key, value }); }

async function flush() {
  if (!cloudEnabled || !session || flushing || notMember) return;
  flushing = true;
  try {
    while (cache.pending.length) {
      const op = cache.pending[0];
      let res;
      if (op.t === 'kv') {
        res = await sb.from('kv').upsert({ key: op.key, value: op.value, updated_at: new Date().toISOString() });
      } else if (op.done) {
        res = await sb.from('checks').upsert({ day: op.day, habit_id: op.id, by_user: session.user.id, at: new Date().toISOString() });
      } else {
        res = await sb.from('checks').delete().eq('day', op.day).eq('habit_id', op.id);
      }
      if (res.error) throw res.error;
      const i = cache.pending.indexOf(op);
      if (i >= 0) cache.pending.splice(i, 1);
      persist();
    }
    status = 'online';
  } catch (e) {
    status = navigator.onLine ? 'error' : 'offline';
    if (isAuthError(e)) {
      const r = sb.auth.refreshSession ? await sb.auth.refreshSession().catch(() => ({})) : {};
      if (!(r && r.data && r.data.session)) sessionLost();
    }
  } finally {
    flushing = false;
    emit();
  }
}

export async function setMyName(name) {
  const m = me();
  if (!m || !name.trim()) return;
  cache.members[m.id] = name.trim();
  persist(); emit();
  const { error } = await sb.from('members').update({ name: name.trim() }).eq('user_id', m.id);
  if (error) setStatus('error');
}

// ---------- auth ----------
export async function init(clientFactory) {
  if (!cloudEnabled) return { mode: 'local', signedIn: true };
  const createClient = clientFactory || (await import(SUPABASE_ESM)).createClient;
  sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
  const { data } = await sb.auth.getSession();
  session = data.session;
  sb.auth.onAuthStateChange((ev, s) => {
    session = s;
    if (ev === 'SIGNED_OUT' && !signingOut) sessionLost();
  });
  window.addEventListener('online', () => { if (session && !notMember) { pull().catch(() => {}); flush(); } });
  window.addEventListener('offline', () => setStatus('offline'));
  return { mode: 'cloud', signedIn: Boolean(session) };
}

export async function signIn(email, password) {
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw error;
  session = data.session;
}

export async function signOut() {
  signingOut = true;
  try { await flush(); } catch (e) { /* ignore */ }
  if (channel) { sb.removeChannel(channel); channel = null; }
  clearInterval(timer);
  await sb.auth.signOut();
  signingOut = false;
  session = null; notMember = false;
  cache = fresh();
  persist();
  setStatus('offline');
}

// ---------- pull / realtime ----------
async function pull() {
  const uid = session.user.id;
  const [m, k] = await Promise.all([
    sb.from('members').select('user_id,name'),
    sb.from('kv').select('key,value'),
  ]);
  if (m.error) throw m.error;
  if (k.error) throw k.error;
  cache.members = Object.fromEntries(m.data.map((r) => [r.user_id, r.name]));
  notMember = !(uid in cache.members);
  if (notMember) { emit(); return; }

  const kv = Object.fromEntries(k.data.map((r) => [r.key, r.value]));
  serverHasSettings = 'settings' in kv;

  const rows = [];
  for (let from = 0; ; from += 1000) {
    const r = await sb.from('checks').select('day,habit_id,by_user').order('day').order('habit_id').range(from, from + 999);
    if (r.error) throw r.error;
    rows.push(...r.data);
    if (r.data.length < 1000) break;
  }
  const checks = {};
  rows.forEach((r) => { (checks[r.day] ||= {})[r.habit_id] = { by: r.by_user }; });

  cache.kv = kv;
  cache.checks = checks;
  cache.pending.forEach(applyLocal); // keep unsent local edits on top
  cache.lastSync = Date.now();
  persist(); emit();
}

async function seedMissing(askImport) {
  const missing = KEYS.filter((k) => !(k in cache.kv));
  if (!missing.length) return;
  const uid = session.user.id;
  const legacy = !serverHasSettings && askImport ? askImport() : null;
  const seeds = missing.map((key) => ({
    key,
    value: key === 'settings' && legacy
      ? { ...DEFAULTS.settings(), start: legacy.start, quit: legacy.quit || '' }
      : DEFAULTS[key](),
  }));
  const { error } = await sb.from('kv').upsert(seeds, { onConflict: 'key', ignoreDuplicates: true });
  if (error) throw error;
  seeds.forEach((s) => { cache.kv[s.key] = s.value; });

  if (legacy && legacy.done) {
    const rows = [];
    Object.entries(legacy.done).forEach(([day, ids]) => Object.keys(ids).forEach((id) => rows.push({ day, habit_id: id, by_user: uid })));
    for (let i = 0; i < rows.length; i += 500) {
      const { error: e2 } = await sb.from('checks').upsert(rows.slice(i, i + 500), { onConflict: 'day,habit_id', ignoreDuplicates: true });
      if (e2) throw e2;
    }
    rows.forEach((r) => { (cache.checks[r.day] ||= {})[r.habit_id] = { by: uid }; });
  }
  persist(); emit();
}

function subscribe() {
  if (channel) sb.removeChannel(channel);
  const pendingFor = (pred) => cache.pending.some(pred);
  channel = sb.channel('household')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'checks' }, (p) => {
      const r = p.eventType === 'DELETE' ? p.old : p.new;
      if (!r || !r.day || !r.habit_id) return;
      if (pendingFor((o) => o.t === 'chk' && o.day === r.day && o.id === r.habit_id)) return;
      if (p.eventType === 'DELETE') {
        if (cache.checks[r.day]) {
          delete cache.checks[r.day][r.habit_id];
          if (!Object.keys(cache.checks[r.day]).length) delete cache.checks[r.day];
        }
      } else {
        (cache.checks[r.day] ||= {})[r.habit_id] = { by: r.by_user };
      }
      persist(); emit();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'kv' }, (p) => {
      if (p.eventType === 'DELETE' || !p.new) return;
      if (pendingFor((o) => o.t === 'kv' && o.key === p.new.key)) return;
      cache.kv[p.new.key] = p.new.value;
      persist(); emit();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'members' }, (p) => {
      if (!p.new) return;
      cache.members[p.new.user_id] = p.new.name;
      persist(); emit();
    })
    .subscribe((s) => {
      if (s === 'SUBSCRIBED') { pull().catch(() => {}); setStatus('online'); }
      else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' || s === 'CLOSED') setStatus(navigator.onLine ? 'error' : 'offline');
    });
}

// Returns 'ok' | 'not-member' | 'offline' | 'local'
export async function startSync(askImport) {
  if (!cloudEnabled || !session) return 'local';
  setStatus('connecting');
  try {
    await pull();
    if (notMember) return 'not-member';
    await seedMissing(askImport);
    subscribe();
    clearInterval(timer);
    timer = setInterval(() => { flush(); }, 30000);
    await flush();
    return 'ok';
  } catch (e) {
    console.error(e);
    setStatus(navigator.onLine ? 'error' : 'offline');
    return 'offline';
  }
}
