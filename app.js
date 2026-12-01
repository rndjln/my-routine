'use strict';
const KEY = 'jadwal-sehat-v1';
const PROGRAM_DAYS = 90;
const $ = (s) => document.querySelector(s);
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const diffDays = (a, b) => Math.round((parse(a) - parse(b)) / 864e5);
const fmt = (s) => parse(s).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const todayStr = () => iso(new Date());

// ---------- state ----------
let state = load();
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.start) return s;
  } catch (e) { /* storage unavailable */ }
  return { start: todayStr(), quit: '', done: {}, notif: false };
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } }

// ---------- schedule ----------
const WEEK = [ // index = getDay()
  { name: 'Minggu', kind: 'rest', title: 'Istirahat penuh', dur: '–' },
  { name: 'Senin', kind: 'walk', title: 'Jalan cepat' },
  { name: 'Selasa', kind: 'strength', title: 'Latihan beban tubuh ringan', dur: '15 menit' },
  { name: 'Rabu', kind: 'rest', title: 'Istirahat aktif: peregangan', dur: '10–15 menit' },
  { name: 'Kamis', kind: 'walk', title: 'Jalan cepat' },
  { name: 'Jumat', kind: 'strength', title: 'Latihan beban tubuh ringan', dur: '15 menit' },
  { name: 'Sabtu', kind: 'long', title: 'Jalan santai atau renang + berjemur pagi', dur: '30–45 menit' },
];
const month = (day) => Math.min(3, Math.max(1, Math.ceil(day / 30)));
const walkDur = (m) => (m >= 2 ? '35–40 menit' : '20–30 menit');
function workoutFor(date, day) {
  const w = WEEK[parse(date).getDay()];
  const dur = w.kind === 'walk' ? walkDur(month(day)) : w.dur;
  return { title: w.title, dur };
}

function itemsFor(date) {
  const day = diffDays(date, state.start) + 1;
  const wo = workoutFor(date, day);
  return [
    { id: 'nosmoke', time: 'Seharian', title: 'Tidak merokok / vape', note: 'Buang korek dan sisa rokok. Craving: permen karet, air dingin, napas dalam 3 menit.' },
    { id: 'water1', time: '06:00', title: 'Minum 1 gelas besar air putih', note: 'Setelah bangun tidur.' },
    { id: 'vitamin', time: '06:15', title: 'Minum vitamin dari dokter', note: 'Bersama sarapan, sesuai aturan pakai di kemasan. Setiap pagi selama 3 bulan.', key: true },
    { id: 'workout', time: '06:30', title: `Olahraga: ${wo.title}`, note: wo.dur === '–' ? 'Pemulihan otot dan relaksasi.' : `Durasi ${wo.dur}. Napas agak terengah tapi masih bisa mengobrol.` },
    { id: 'pants', time: '08:00', title: 'Celana longgar, bukan jins', note: 'Boxer katun longgar. Jangan memangku laptop di paha.' },
    { id: 'bottle', time: '08:30', title: 'Isi botol 1 liter di meja kerja', note: 'Habiskan sebelum makan siang; botol kedua sebelum pulang.' },
    { id: 'coffee', time: '10:30', title: 'Kopi maksimal 1 gelas, tanpa gula aren', note: 'Americano atau oat latte tanpa gula. Jam rawan merokok: makan buah potong, minum air dingin.' },
    { id: 'lunch', time: '12:00', title: 'Makan siang bergizi', note: 'Nasi secukupnya + ikan/ayam + sayur hijau + tempe/tahu. Kurangi gorengan.' },
    { id: 'move', time: '13:00', title: 'Jalan kaki 10 menit setelah makan', note: 'Selama jam kerja, berdiri dan jalan 2 menit tiap 60 menit.' },
    { id: 'snack', time: '15:30', title: 'Camilan kacang + isi ulang botol', note: 'Segenggam almond/kenari/kuaci, atau buah.' },
    { id: 'dinner', time: '19:00', title: 'Makan malam ringan', note: 'Selesai minimal 3 jam sebelum tidur, idealnya sebelum pukul 20.00.' },
    { id: 'screens', time: '21:30', title: 'Matikan layar ponsel/TV', note: 'Bersiap tidur.' },
    { id: 'sleep', time: '22:00', title: 'Tidur 7–8 jam', note: 'Tidur cukup menjaga energi dan keseimbangan hormon.' },
  ];
}

// ---------- today view ----------
let viewDate = todayStr();
function renderToday() {
  const day = diffDays(viewDate, state.start) + 1;
  const isToday = viewDate === todayStr();
  $('#dayTitle').textContent = (isToday ? 'Hari ini · ' : '') + fmt(viewDate);
  let phase;
  if (day < 1) phase = `Program mulai ${diffDays(state.start, viewDate)} hari lagi`;
  else if (day > PROGRAM_DAYS) phase = `Hari ke-${day}, program 90 hari sudah lewat`;
  else phase = `Hari ke-${day} dari ${PROGRAM_DAYS} · Bulan ${month(day)}`;
  $('#dayPhase').textContent = phase;

  const items = itemsFor(viewDate);
  const done = state.done[viewDate] || {};
  const root = $('#checklist');
  root.textContent = '';
  let ul = null;
  let lastGroup = '';
  items.forEach((it) => {
    const g = groupOf(it.time);
    if (g !== lastGroup) {
      lastGroup = g;
      const h = document.createElement('h3'); h.className = 'group'; h.textContent = g;
      ul = document.createElement('ul'); ul.className = 'checklist';
      root.append(h, ul);
    }
    const li = document.createElement('li');
    li.className = 'item' + (it.key ? ' key' : '') + (done[it.id] ? ' done' : '');
    const label = document.createElement('label');
    const cb = document.createElement('input');
    cb.type = 'checkbox'; cb.className = 'cb';
    cb.checked = !!done[it.id];
    cb.setAttribute('aria-label', it.title);
    cb.addEventListener('change', () => {
      state.done[viewDate] = state.done[viewDate] || {};
      if (cb.checked) state.done[viewDate][it.id] = true; else delete state.done[viewDate][it.id];
      save(); renderToday(); renderHero();
    });
    const ico = document.createElement('span'); ico.className = 'ico'; ico.append(svgIcon(ICONS[it.id] || 'check'));
    const box = document.createElement('span'); box.className = 'body';
    const t = document.createElement('span'); t.className = 'time'; t.textContent = it.time;
    const ti = document.createElement('span'); ti.className = 'title'; ti.textContent = it.title;
    const n = document.createElement('span'); n.className = 'note'; n.textContent = it.note;
    box.append(t, ti, n);
    const tick = document.createElement('span'); tick.className = 'tick'; tick.append(svgIcon('check'));
    label.append(cb, ico, box, tick);
    li.append(label);
    ul.append(li);
  });
  const count = items.filter((it) => done[it.id]).length;
  const pct = count / items.length;
  setRing('#dayArc', pct * 100);
  $('#dayCount').textContent = `${count}/${items.length}`;
  $('#dayMsg').textContent = pct === 1 ? 'Luar biasa, semua selesai!' : pct >= 0.6 ? 'Hampir selesai, lanjutkan.' : pct > 0 ? 'Awal yang bagus.' : 'Mulai dari vitamin pagi.';
  $('#todayHint').textContent = isToday ? 'Centang setiap kebiasaan yang sudah dilakukan.' : 'Anda sedang melihat hari lain. Gunakan panah untuk berpindah.';
}

const NS = 'http://www.w3.org/2000/svg';
const ICONS = { nosmoke: 'ban', water1: 'droplet', vitamin: 'pill', workout: 'activity', pants: 'shirt', bottle: 'droplet', coffee: 'cup', lunch: 'utensils', move: 'activity', snack: 'utensils', dinner: 'utensils', screens: 'moon', sleep: 'moon' };
function svgIcon(name) {
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true');
  const u = document.createElementNS(NS, 'use'); u.setAttribute('href', `#i-${name}`); s.append(u);
  return s;
}
function groupOf(t) { return !t.includes(':') ? 'Sepanjang hari' : t < '11:00' ? 'Pagi' : t < '17:00' ? 'Siang & sore' : 'Malam'; }
function setRing(sel, pct) { $(sel).setAttribute('stroke-dasharray', `${Math.max(0, Math.min(100, pct))} 100`); }

function renderHero() {
  const today = todayStr();
  const day = diffDays(today, state.start) + 1;
  const prog = Math.max(0, Math.min(1, day / PROGRAM_DAYS));
  $('#heroTitle').textContent = day < 1 ? 'Segera dimulai' : day > PROGRAM_DAYS ? 'Program selesai' : `Hari ke-${day}`;
  $('#subtitle').textContent = day < 1 ? `Mulai ${fmtShort(state.start)}`
    : day > PROGRAM_DAYS ? 'Saatnya cek ulang ke dokter'
    : `Bulan ${month(day)} · ${PROGRAM_DAYS - day} hari lagi menuju tes ulang`;
  $('#heroPct').textContent = `${Math.round(prog * 100)}%`;
  setRing('#heroArc', prog * 100);
}
function fmtShort(s) { return parse(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }); }
$('#prevDay').addEventListener('click', () => { viewDate = addDays(viewDate, -1); renderToday(); });
$('#nextDay').addEventListener('click', () => { viewDate = addDays(viewDate, 1); renderToday(); });

// ---------- exercise table ----------
function renderWeek() {
  const day = Math.max(1, diffDays(todayStr(), state.start) + 1);
  const list = $('#weekList');
  list.textContent = '';
  [1, 2, 3, 4, 5, 6, 0].forEach((i) => {
    const w = WEEK[i];
    const li = document.createElement('li');
    if (parse(todayStr()).getDay() === i) li.className = 'today';
    const dur = w.kind === 'walk' ? walkDur(month(day)) : w.dur;
    const a = document.createElement('span'); a.className = 'day'; a.textContent = w.name;
    const b = document.createElement('span'); b.className = 'what'; b.textContent = w.title;
    const c = document.createElement('span'); c.className = 'dur'; c.textContent = dur;
    li.append(a, b, c);
    list.append(li);
  });
}

// ---------- progress ----------
function dayPct(date) {
  const items = itemsFor(date);
  const done = state.done[date] || {};
  return items.filter((it) => done[it.id]).length / items.length;
}
function renderProgress() {
  const today = todayStr();
  const day = diffDays(today, state.start) + 1;
  $('#stDay').textContent = day < 1 ? '0' : day > PROGRAM_DAYS ? `${PROGRAM_DAYS}+` : String(day);

  let vitTotal = 0;
  for (let i = 0; i < PROGRAM_DAYS; i++) {
    const d = addDays(state.start, i);
    if (state.done[d] && state.done[d].vitamin) vitTotal++;
  }
  let streak = 0;
  let cur = today;
  if (!(state.done[cur] && state.done[cur].vitamin)) cur = addDays(cur, -1); // today not yet done doesn't break streak
  while (state.done[cur] && state.done[cur].vitamin) { streak++; cur = addDays(cur, -1); }
  $('#stStreak').textContent = streak;
  $('#stVit').textContent = `${vitTotal}/${PROGRAM_DAYS}`;
  $('#stSmoke').textContent = state.quit && diffDays(today, state.quit) >= 0 ? diffDays(today, state.quit) : '–';

  const retest = addDays(state.start, PROGRAM_DAYS);
  const left = diffDays(retest, today);
  $('#retestDate').textContent = fmt(retest);
  $('#retestLeft').textContent = left > 0 ? `${left} hari lagi` : left === 0 ? 'Hari ini' : `${-left} hari lalu`;

  const grid = $('#grid');
  grid.textContent = '';
  for (let i = 0; i < PROGRAM_DAYS; i++) {
    const d = addDays(state.start, i);
    const c = document.createElement('div');
    c.textContent = i + 1;
    if (d <= today) {
      const p = dayPct(d);
      c.className = p >= 0.8 ? 'c3' : p >= 0.4 ? 'c2' : p > 0 ? 'c1' : '';
    }
    if (d === today) c.classList.add('now');
    c.title = fmt(d);
    grid.append(c);
  }
}

// ---------- settings ----------
function renderSettings() {
  $('#startDate').value = state.start;
  $('#quitDate').value = state.quit || '';
  $('#notifOn').checked = !!state.notif;
  updateNotifHint();
}
function updateNotifHint() {
  const el = $('#notifHint');
  if (!('Notification' in window)) { el.textContent = 'Browser ini tidak mendukung notifikasi.'; return; }
  const perm = Notification.permission;
  el.textContent = perm === 'denied'
    ? 'Notifikasi diblokir di browser. Izinkan lewat pengaturan situs.'
    : 'Pengingat muncul pada jam jadwal yang belum dicentang, selama aplikasi terbuka (tab atau PWA yang sedang berjalan). Aplikasi web tidak bisa memicu notifikasi saat benar-benar tertutup. Untuk pengingat vitamin yang pasti, pasang juga alarm harian di ponsel.';
}
$('#startDate').addEventListener('change', (e) => { if (e.target.value) { state.start = e.target.value; save(); refresh(); } });
$('#quitDate').addEventListener('change', (e) => { state.quit = e.target.value; save(); refresh(); });
$('#notifOn').addEventListener('change', async (e) => {
  if (e.target.checked) {
    if (!('Notification' in window)) { e.target.checked = false; return updateNotifHint(); }
    const p = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (p !== 'granted') e.target.checked = false;
  }
  state.notif = e.target.checked;
  save(); updateNotifHint();
});
$('#exportBtn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `jadwal-sehat-${todayStr()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$('#resetBtn').addEventListener('click', () => {
  if (!confirm('Hapus semua data dan mulai dari awal? Tindakan ini tidak bisa dibatalkan.')) return;
  state = { start: todayStr(), quit: '', done: {}, notif: false };
  save(); viewDate = todayStr(); refresh();
});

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
  if (!state.notif || !('Notification' in window) || Notification.permission !== 'granted') return;
  const now = new Date();
  const hhmm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const date = todayStr();
  const day = diffDays(date, state.start) + 1;
  if (day < 1 || day > PROGRAM_DAYS) return;
  const done = state.done[date] || {};
  itemsFor(date).forEach((it) => {
    const k = `${date}-${it.id}`;
    if (it.time === hhmm && !done[it.id] && !fired.has(k)) { fired.add(k); notify(it.title, it.note); }
  });
}
setInterval(tick, 20000);

// ---------- tabs & boot ----------
document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('active', x === b));
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.id === `tab-${b.dataset.tab}`));
  refresh();
  window.scrollTo(0, 0);
}));

function refresh() {
  renderHero(); renderToday(); renderWeek(); renderProgress(); renderSettings();
}
refresh();
// Jump to the new day when the app is reopened after midnight
let lastOpen = todayStr();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (lastOpen !== todayStr()) { viewDate = todayStr(); lastOpen = todayStr(); }
  refresh();
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
