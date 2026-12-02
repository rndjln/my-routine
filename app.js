import * as sync from './sync.js';
import { $, h, svgIcon, iso, parse, addDays, diffDays, fmt, fmtShort, todayStr } from './ui.js';
import { openHabitsEditor, openExerciseEditor, openMealsEditor } from './editor.js';

const LEGACY_KEY = 'jadwal-sehat-v1';
const PREFS_KEY = 'jadwal-prefs';
const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const DAY_ABBR = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

let prefs = (() => { try { return JSON.parse(localStorage.getItem(PREFS_KEY)) || {}; } catch (e) { return {}; } })();
const savePrefs = () => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (e) { /* ignore */ } };

const S = () => sync.get('settings');
const total = () => Math.max(7, Number(S().programDays) || 90);
const month = (day) => Math.max(1, Math.ceil(day / 30));
const saveSettings = (patch) => sync.setKV('settings', { ...S(), ...patch });

let viewDate = todayStr();
let statRange = 7;

// ---------- schedule ----------
function activeOn(hb, date) {
  if (hb.since && date < hb.since) return false;
  if (hb.until && date > hb.until) return false;
  return (hb.days && hb.days.length ? hb.days : [0, 1, 2, 3, 4, 5, 6]).includes(parse(date).getDay());
}

function itemsFor(date) {
  const day = diffDays(date, S().start) + 1;
  const plan = sync.get('exercise').plan[parse(date).getDay()] || { title: 'Istirahat', dur: '' };
  return sync.get('habits')
    .filter((hb) => activeOn(hb, date))
    .sort((a, b) => (a.time || '').localeCompare(b.time || ''))
    .map((hb) => {
      if (hb.type !== 'workout') return hb;
      const dur = month(day) >= 2 && plan.dur2 ? plan.dur2 : plan.dur;
      const resting = !dur || dur === '–';
      return { ...hb, title: `Olahraga: ${plan.title}`, note: resting ? 'Pemulihan otot dan relaksasi.' : `Durasi ${dur}.${hb.note ? ' ' + hb.note : ''}` };
    });
}

const isDone = (date, id) => Boolean(sync.getCheck(date, id));
const groupOf = (t) => (!t ? 'Sepanjang hari' : t < '11:00' ? 'Pagi' : t < '17:00' ? 'Siang & sore' : 'Malam');
const setRing = (sel, pct) => $(sel).setAttribute('stroke-dasharray', `${Math.max(0, Math.min(100, pct))} 100`);

// ---------- hero ----------
const CHIP = { local: 'Mode lokal', connecting: 'Menyambung…', online: 'Tersinkron', offline: 'Offline', error: 'Gagal sinkron' };
function renderHero() {
  const today = todayStr();
  const day = diffDays(today, S().start) + 1;
  const n = total();
  const prog = Math.max(0, Math.min(1, day / n));
  const label = (S().retestLabel || 'cek ulang').toLowerCase();
  $('#heroTitle').textContent = day < 1 ? 'Segera dimulai' : day > n ? 'Program selesai' : `Hari ke-${day}`;
  $('#subtitle').textContent = day < 1 ? `Mulai ${fmtShort(S().start)}`
    : day > n ? `Saatnya ${label}`
    : `Bulan ${month(day)} · ${n - day} hari lagi menuju ${label}`;
  $('#heroPct').textContent = `${Math.round(prog * 100)}%`;
  setRing('#heroArc', prog * 100);

  const st = sync.getStatus();
  const chip = $('#syncChip');
  chip.dataset.state = st.status;
  chip.textContent = st.status === 'local' ? 'Mode lokal · data hanya di perangkat ini'
    : st.pending ? `${CHIP[st.status]} · ${st.pending} perubahan menunggu` : CHIP[st.status];
}

// ---------- today ----------
function renderToday() {
  const day = diffDays(viewDate, S().start) + 1;
  const n = total();
  const isToday = viewDate === todayStr();
  $('#dayTitle').textContent = (isToday ? 'Hari ini · ' : '') + fmt(viewDate);
  $('#dayPhase').textContent = day < 1 ? `Program mulai ${diffDays(S().start, viewDate)} hari lagi`
    : day > n ? `Hari ke-${day}, program ${n} hari sudah lewat`
    : `Hari ke-${day} dari ${n} · Bulan ${month(day)}`;

  const items = itemsFor(viewDate);
  const root = $('#checklist');
  root.textContent = '';
  const cloud = sync.cloudEnabled;
  const mine = sync.me();
  let ul = null;
  let last = '';
  items.forEach((it) => {
    const g = groupOf(it.time);
    if (g !== last) {
      last = g;
      ul = h('ul', { class: 'checklist' });
      root.append(h('h3', { class: 'group' }, g), ul);
    }
    const c = sync.getCheck(viewDate, it.id);
    const who = cloud && c ? (c.by && mine && c.by === mine.id ? 'Anda' : sync.memberName(c.by)) : null;
    const cb = h('input', {
      type: 'checkbox', class: 'cb', checked: Boolean(c), 'aria-label': it.title,
      onchange: () => sync.setCheck(viewDate, it.id, cb.checked),
    });
    ul.append(h('li', { class: 'item' + (it.key ? ' key' : '') + (c ? ' done' : '') },
      h('label', {},
        cb,
        h('span', { class: 'ico' }, svgIcon(it.icon || 'check')),
        h('span', { class: 'body' },
          h('span', { class: 'time' }, (it.time || 'Seharian') + (who ? ` · ✓ ${who}` : '')),
          h('span', { class: 'title' }, it.title),
          it.note ? h('span', { class: 'note' }, it.note) : null),
        h('span', { class: 'tick' }, svgIcon('check')))));
  });
  if (!items.length) root.append(h('p', { class: 'empty' }, 'Belum ada kebiasaan untuk hari ini. Tambahkan lewat Atur → Kebiasaan harian.'));

  const count = items.filter((it) => isDone(viewDate, it.id)).length;
  const pct = items.length ? count / items.length : 0;
  setRing('#dayArc', pct * 100);
  $('#dayCount').textContent = `${count}/${items.length}`;
  $('#dayMsg').textContent = !items.length ? 'Hari kosong' : pct === 1 ? 'Luar biasa, semua selesai!' : pct >= 0.6 ? 'Hampir selesai, lanjutkan.' : pct > 0 ? 'Awal yang bagus.' : 'Mulai dari yang pertama.';
  $('#todayHint').textContent = isToday ? 'Centang setiap kebiasaan yang sudah dilakukan.' : 'Anda sedang melihat hari lain. Gunakan panah untuk berpindah.';
}
$('#prevDay').addEventListener('click', () => { viewDate = addDays(viewDate, -1); renderToday(); });
$('#nextDay').addEventListener('click', () => { viewDate = addDays(viewDate, 1); renderToday(); });

// ---------- exercise & food ----------
function renderWeek() {
  const ex = sync.get('exercise');
  const day = Math.max(1, diffDays(todayStr(), S().start) + 1);
  const todayDow = new Date().getDay();
  $('#weekList').replaceChildren(...DAY_ORDER.map((i) => {
    const p = ex.plan[i] || { title: 'Istirahat', dur: '' };
    const dur = month(day) >= 2 && p.dur2 ? p.dur2 : p.dur;
    return h('li', { class: todayDow === i ? 'today' : '' },
      h('span', { class: 'day' }, DAY_NAMES[i]),
      h('span', { class: 'what' }, p.title),
      dur ? h('span', { class: 'dur' }, dur) : null);
  }));
  $('#exNote').replaceChildren(
    h('span', { class: 'ico' }, svgIcon('dumbbell')),
    h('div', {}, h('strong', {}, ex.note.title), ex.note.text ? h('p', {}, ex.note.text) : null, ex.note.sub ? h('p', { class: 'muted small' }, ex.note.sub) : null));
}

function renderFood() {
  const m = sync.get('meals');
  $('#mealsList').replaceChildren(...m.meals.map((x) => h('article', { class: 'meal' },
    h('span', { class: 'ico' }, svgIcon(x.icon || 'utensils')),
    h('div', {}, h('h3', {}, x.title), h('p', {}, x.text)))));
  $('#avoidList').replaceChildren(...m.avoid.map((a) => h('li', {}, a)));
  $('#tipCard').replaceChildren(
    h('span', { class: 'ico' }, svgIcon('shield')),
    h('div', {}, h('strong', {}, m.tip.title), h('p', {}, m.tip.text), m.tip.sub ? h('p', { class: 'muted small' }, m.tip.sub) : null));
}

// ---------- progress / dashboard ----------
function dayPct(date) {
  const items = itemsFor(date);
  return items.length ? items.filter((it) => isDone(date, it.id)).length / items.length : 0;
}
function keyComplete(date) {
  const keys = itemsFor(date).filter((it) => it.key);
  return keys.length ? keys.every((it) => isDone(date, it.id)) : null; // null = nothing required
}

function computeStats(range) {
  const today = todayStr();
  const earliest = addDays(today, -(range - 1));
  const from = earliest > S().start ? earliest : S().start;
  const habits = sync.get('habits').filter((x) => !(x.until && x.until < from));
  const per = new Map(habits.map((x) => [x.id, { hb: x, sched: 0, done: 0 }]));
  const wd = Array.from({ length: 7 }, () => ({ sched: 0, done: 0 }));
  for (let d = from; d <= today; d = addDays(d, 1)) {
    const dow = parse(d).getDay();
    for (const x of habits) {
      if (!activeOn(x, d)) continue;
      const p = per.get(x.id);
      p.sched++; wd[dow].sched++;
      if (isDone(d, x.id)) { p.done++; wd[dow].done++; }
    }
  }
  const rows = [...per.values()].filter((p) => p.sched > 0).map((p) => ({ ...p, pct: p.done / p.sched }));
  const sched = rows.reduce((a, p) => a + p.sched, 0);
  const done = rows.reduce((a, p) => a + p.done, 0);
  return { rows, wd, sched, done, pct: sched ? done / sched : 0 };
}

function renderProgress() {
  const today = todayStr();
  const n = total();
  const day = diffDays(today, S().start) + 1;
  $('#stDay').textContent = day < 1 ? '0' : day > n ? `${n}+` : String(day);

  // streak / total for habits flagged "penting"
  const hasKey = sync.get('habits').some((x) => x.key && !(x.until && x.until < today));
  let streak = 0;
  let keyDays = 0;
  if (hasKey) {
    let cur = today;
    if (keyComplete(cur) === false) cur = addDays(cur, -1);
    for (let i = 0; i < 400 && cur >= S().start; i++, cur = addDays(cur, -1)) {
      const r = keyComplete(cur);
      if (r === false) break;
      if (r === true) streak++;
    }
    for (let i = 0; i < n; i++) {
      const d = addDays(S().start, i);
      if (d <= today && keyComplete(d) === true) keyDays++;
    }
  }
  $('#stStreak').textContent = hasKey ? streak : '–';
  $('#stVit').textContent = hasKey ? `${keyDays}/${n}` : '–';
  const quit = S().quit;
  $('#stSmoke').textContent = quit && diffDays(today, quit) >= 0 ? diffDays(today, quit) : '–';

  const retest = addDays(S().start, n);
  const left = diffDays(retest, today);
  $('#retestTitle').textContent = S().retestLabel || 'Cek ulang';
  $('#retestDate').textContent = fmt(retest);
  $('#retestLeft').textContent = left > 0 ? `${left} hari lagi` : left === 0 ? 'Hari ini' : `${-left} hari lalu`;

  // dashboard
  document.querySelectorAll('#seg button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.r) === statRange)));
  const st = computeStats(statRange);
  $('#adhPct').textContent = st.sched ? `${Math.round(st.pct * 100)}%` : '–';
  $('#adhSub').textContent = st.sched ? `${st.done} dari ${st.sched} tugas terjadwal selesai dalam ${statRange} hari terakhir` : 'Belum ada data pada rentang ini';

  const dow = DAY_ORDER.map((i) => {
    const w = st.wd[i];
    const p = w.sched ? w.done / w.sched : 0;
    return h('div', { class: 'wbar' },
      h('span', { class: 'wval' }, w.sched ? `${Math.round(p * 100)}` : '–'),
      h('div', { class: 'wtrack' }, h('i', { style: `height:${Math.round(p * 100)}%` })),
      h('span', { class: 'wlbl' }, DAY_ABBR[i]));
  });
  $('#weekBars').replaceChildren(...dow);

  const sorted = [...st.rows].sort((a, b) => a.pct - b.pct);
  $('#habitBars').replaceChildren(...(sorted.length ? sorted.map((r) => h('div', { class: 'hrow' },
    h('div', { class: 'hrow-top' }, h('span', { class: 'hname' }, r.hb.type === 'workout' ? 'Olahraga' : r.hb.title), h('span', { class: 'hpct' }, `${Math.round(r.pct * 100)}%`)),
    h('div', { class: 'hbar' }, h('i', { class: r.pct < 0.4 ? 'low' : '', style: `width:${Math.round(r.pct * 100)}%` })),
  )) : [h('p', { class: 'muted small' }, 'Belum ada data.')]));

  const grid = $('#grid');
  grid.textContent = '';
  for (let i = 0; i < n; i++) {
    const d = addDays(S().start, i);
    const c = h('div', { title: fmt(d) }, String(i + 1));
    if (d <= today) {
      const p = dayPct(d);
      c.className = p >= 0.8 ? 'c3' : p >= 0.4 ? 'c2' : p > 0 ? 'c1' : '';
    }
    if (d === today) c.classList.add('now');
    grid.append(c);
  }
}
document.querySelectorAll('#seg button').forEach((b) => b.addEventListener('click', () => { statRange = Number(b.dataset.r); renderProgress(); }));

// ---------- settings ----------
function setIfIdle(el, value) { if (document.activeElement !== el) el.value = value; }
function renderSettings() {
  const cloud = sync.cloudEnabled;
  $('#localNote').hidden = cloud;
  $('#accountCard').hidden = !cloud;
  $('#nameField').hidden = !cloud;
  setIfIdle($('#startDate'), S().start);
  setIfIdle($('#quitDate'), S().quit || '');
  setIfIdle($('#progDays'), total());
  setIfIdle($('#retestLabel'), S().retestLabel || '');
  $('#notifOn').checked = Boolean(prefs.notif);
  updateNotifHint();
  if (cloud) {
    const m = sync.me();
    if (m) { setIfIdle($('#myName'), m.name); $('#acctEmail').textContent = m.email; }
    const st = sync.getStatus();
    $('#syncInfo').textContent = st.lastSync ? `Terakhir sinkron ${new Date(st.lastSync).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}` : 'Belum sinkron';
  }
  $('#legacyBtn').hidden = !(hasLegacy() && !cloud);
}
function updateNotifHint() {
  const el = $('#notifHint');
  if (!('Notification' in window)) { el.textContent = 'Browser ini tidak mendukung notifikasi.'; return; }
  el.textContent = Notification.permission === 'denied'
    ? 'Notifikasi diblokir di browser. Izinkan lewat pengaturan situs.'
    : 'Pengingat muncul pada jam jadwal yang belum dicentang, selama aplikasi terbuka. Aplikasi web tidak bisa memicu notifikasi saat benar-benar tertutup. Untuk pengingat yang pasti, pasang juga alarm harian di ponsel. Pengaturan ini berlaku per perangkat.';
}
const hasLegacy = () => { try { const o = JSON.parse(localStorage.getItem(LEGACY_KEY)); return Boolean(o && o.start); } catch (e) { return false; } };

$('#startDate').addEventListener('change', (e) => { if (e.target.value) saveSettings({ start: e.target.value }); });
$('#quitDate').addEventListener('change', (e) => saveSettings({ quit: e.target.value }));
$('#progDays').addEventListener('change', (e) => saveSettings({ programDays: Math.min(365, Math.max(7, Math.round(Number(e.target.value)) || 90)) }));
$('#retestLabel').addEventListener('change', (e) => saveSettings({ retestLabel: e.target.value.trim() || 'Cek ulang ke dokter' }));
$('#myName').addEventListener('change', (e) => sync.setMyName(e.target.value));
$('#notifOn').addEventListener('change', async (e) => {
  if (e.target.checked) {
    if (!('Notification' in window)) { e.target.checked = false; return; }
    const p = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (p !== 'granted') e.target.checked = false;
  }
  prefs.notif = e.target.checked; savePrefs(); updateNotifHint();
});
$('#editHabits').addEventListener('click', openHabitsEditor);
$('#editExercise').addEventListener('click', openExerciseEditor);
$('#editMeals').addEventListener('click', openMealsEditor);
$('#editExercise2').addEventListener('click', openExerciseEditor);
$('#editMeals2').addEventListener('click', openMealsEditor);
$('#exportBtn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(sync.exportData(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `jadwal-sehat-${todayStr()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$('#logoutBtn').addEventListener('click', async () => {
  const pending = sync.getStatus().pending;
  if (!confirm(pending ? `Ada ${pending} perubahan yang belum terkirim dan akan hilang jika keluar. Tetap keluar?` : 'Keluar dari akun di perangkat ini?')) return;
  await sync.signOut();
  showLogin('');
});
$('#legacyBtn').addEventListener('click', () => {
  // local mode only: pull the pre-v2 data in
  try {
    const old = JSON.parse(localStorage.getItem(LEGACY_KEY));
    saveSettings({ start: old.start, quit: old.quit || '' });
    Object.entries(old.done || {}).forEach(([d, ids]) => Object.keys(ids).forEach((id) => sync.setCheck(d, id, true)));
  } catch (e) { /* ignore */ }
});

// ---------- bottom sheet ----------
const sheet = $('#sheet');
$('#sheetClose').addEventListener('click', () => sheet.close());
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });

// ---------- login ----------
const LOCKABLE = ['.hero', 'main', '.tabs'];
const WIPE = ['#checklist', '#weekList', '#exNote', '#mealsList', '#avoidList', '#tipCard', '#weekBars', '#habitBars', '#grid'];
function showLogin(msg) {
  // Nothing from the schedule may stay in the DOM behind the login screen.
  if ($('#sheet').open) $('#sheet').close();
  WIPE.forEach((s) => $(s).replaceChildren());
  ['#heroTitle', '#subtitle', '#syncChip', '#dayTitle', '#dayPhase', '#dayMsg', '#adhPct', '#adhSub', '#retestDate'].forEach((s) => { $(s).textContent = ''; });
  LOCKABLE.forEach((s) => { const el = $(s); el.inert = true; el.setAttribute('aria-hidden', 'true'); });
  $('#login').hidden = false;
  document.body.classList.add('locked');
  $('#loginErr').textContent = msg || '';
  $('#loginEmail').focus();
}
function hideLogin() {
  LOCKABLE.forEach((s) => { const el = $(s); el.inert = false; el.removeAttribute('aria-hidden'); });
  $('#login').hidden = true;
  document.body.classList.remove('locked');
}
$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = $('#loginBtn');
  btn.disabled = true;
  $('#loginErr').textContent = '';
  try {
    await sync.signIn($('#loginEmail').value.trim(), $('#loginPass').value);
    $('#loginPass').value = '';
    await enter();
  } catch (ex) {
    const msg = String(ex && ex.message || '');
    $('#loginErr').textContent = /invalid login/i.test(msg) ? 'Email atau password salah.' : `Tidak bisa masuk. ${navigator.onLine ? msg : 'Periksa koneksi internet.'}`;
  } finally {
    btn.disabled = false;
  }
});

function askImport() {
  try {
    const old = JSON.parse(localStorage.getItem(LEGACY_KEY));
    if (old && old.start && Object.keys(old.done || {}).length && confirm('Ditemukan data lama di perangkat ini. Impor ke jadwal bersama?')) return old;
  } catch (e) { /* ignore */ }
  return null;
}

async function enter() {
  hideLogin();
  refresh();
  const r = await sync.startSync(askImport);
  if (r === 'not-member') {
    await sync.signOut();
    showLogin('Akun ini belum terdaftar di jadwal bersama. Hubungi pemilik jadwal.');
  }
}

// ---------- reminders (only while the app is open) ----------
const fired = new Set();
async function notify(title, body) {
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (reg) return reg.showNotification(title, { body, icon: 'icon.svg', tag: title });
    new Notification(title, { body, icon: 'icon.svg' });
  } catch (e) { /* ignore */ }
}
function tick() {
  if (!prefs.notif || !('Notification' in window) || Notification.permission !== 'granted') return;
  const now = new Date();
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const date = todayStr();
  const day = diffDays(date, S().start) + 1;
  if (day < 1 || day > total()) return;
  itemsFor(date).forEach((it) => {
    const k = `${date}-${it.id}`;
    if (it.time === hhmm && !isDone(date, it.id) && !fired.has(k)) { fired.add(k); notify(it.title, it.note || ''); }
  });
}
setInterval(tick, 20000);

// ---------- tabs & boot ----------
document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('active', x === b));
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.id === `tab-${b.dataset.tab}`));
  window.scrollTo(0, 0);
}));

function refresh() {
  if (document.body.classList.contains('locked')) return;
  renderHero(); renderToday(); renderWeek(); renderFood(); renderProgress(); renderSettings();
}
sync.onChange(refresh);
sync.onSessionLost(() => showLogin('Sesi berakhir. Silakan masuk lagi, perubahan yang belum terkirim akan dikirim setelah itu.'));

let lastOpen = todayStr();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (lastOpen !== todayStr()) { viewDate = todayStr(); lastOpen = todayStr(); }
  refresh();
});

(async function boot() {
  try {
    const info = await sync.init();
    if (info.mode === 'cloud' && !info.signedIn) { showLogin(''); return; }
    await enter();
  } catch (e) {
    console.error(e);
    if (sync.cloudEnabled) showLogin('Tidak bisa terhubung ke server. Periksa koneksi internet lalu muat ulang.');
    else refresh();
  }
})();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
