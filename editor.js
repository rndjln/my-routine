import * as sync from './sync.js';
import { ICON_CHOICES } from './defaults.js';
import { $, h, svgIcon, addDays, todayStr } from './ui.js';

const DAY_ABBR = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const ALL = [0, 1, 2, 3, 4, 5, 6];

function open(title, render) {
  const dlg = $('#sheet');
  $('#sheetTitle').textContent = title;
  const body = $('#sheetBody');
  body.replaceChildren();
  render(body, () => dlg.close());
  if (!dlg.open) dlg.showModal();
  body.scrollTop = 0;
}

const field = (label, control, hint) => h('label', { class: 'field' }, h('span', { class: 'field-label' }, label), control, hint ? h('span', { class: 'muted small' }, hint) : null);
const iconSelect = (value) => {
  const s = h('select', {}, ICON_CHOICES.map(([v, l]) => h('option', { value: v }, l)));
  s.value = value || 'check';
  return s;
};
const daysText = (days) => {
  const d = days && days.length ? days : ALL;
  if (d.length === 7) return 'Setiap hari';
  return DAY_ORDER.filter((x) => d.includes(x)).map((x) => DAY_ABBR[x]).join(' · ');
};

// ---------- habits ----------
export function openHabitsEditor() {
  open('Kebiasaan harian', (body, close) => {
    const list = () => {
      const today = todayStr();
      const habits = sync.get('habits')
        .filter((x) => !(x.until && x.until < today))
        .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
      body.replaceChildren(
        h('p', { class: 'muted small' }, 'Ketuk kebiasaan untuk mengubahnya. Urutan mengikuti jam. Perubahan tersimpan untuk semua yang memakai jadwal ini.'),
        h('div', { class: 'edit-list' }, habits.map((x) => h('button', { class: 'edit-row', type: 'button', onclick: () => form(x) },
          h('span', { class: 'ico' }, svgIcon(x.icon || 'check')),
          h('span', { class: 'body' },
            h('span', { class: 'time' }, x.time || 'Seharian'),
            h('span', { class: 'title' }, x.type === 'workout' ? 'Olahraga (mengikuti rencana mingguan)' : x.title),
            h('span', { class: 'note' }, daysText(x.days))),
          svgIcon('right')))),
        h('button', { class: 'btn primary wide', type: 'button', onclick: () => form(null) }, svgIcon('plus'), 'Tambah kebiasaan'),
        h('button', { class: 'btn wide', type: 'button', onclick: close }, 'Selesai'),
      );
    };

    const form = (x) => {
      const hb = x ? { ...x } : { id: 'h' + Date.now().toString(36), time: '', title: '', note: '', icon: 'check', key: false, days: ALL, since: todayStr() };
      const isWorkout = hb.type === 'workout';
      const days = new Set(hb.days && hb.days.length ? hb.days : ALL);
      const title = h('input', { type: 'text', value: hb.title, maxlength: '80', disabled: isWorkout, placeholder: 'Contoh: Stretching 10 menit' });
      const time = h('input', { type: 'time', value: hb.time || '' });
      const note = h('textarea', { rows: 3, maxlength: '240' }, hb.note || '');
      const icon = iconSelect(hb.icon);
      const key = h('input', { type: 'checkbox', checked: !!hb.key });
      const err = h('p', { class: 'form-err', role: 'alert' });
      const chips = DAY_ORDER.map((d) => {
        const b = h('button', {
          type: 'button', class: 'day-chip' + (days.has(d) ? ' on' : ''), 'aria-pressed': String(days.has(d)),
          onclick: () => { if (days.has(d)) days.delete(d); else days.add(d); b.classList.toggle('on', days.has(d)); b.setAttribute('aria-pressed', String(days.has(d))); },
        }, DAY_ABBR[d]);
        return b;
      });
      const save = () => {
        if (!isWorkout && !title.value.trim()) { err.textContent = 'Judul wajib diisi.'; return; }
        if (!days.size) { err.textContent = 'Pilih minimal satu hari.'; return; }
        const next = { ...hb, title: isWorkout ? hb.title : title.value.trim(), time: time.value, note: note.value.trim(), icon: icon.value, key: key.checked, days: [...days].sort() };
        const all = sync.get('habits');
        const i = all.findIndex((a) => a.id === next.id);
        sync.setKV('habits', i >= 0 ? all.map((a, j) => (j === i ? next : a)) : [...all, next]);
        list();
      };
      const remove = () => {
        if (!confirm('Hapus kebiasaan ini? Riwayat centang lama tetap tersimpan.')) return;
        const yesterday = addDays(todayStr(), -1);
        sync.setKV('habits', sync.get('habits').map((a) => (a.id === hb.id ? { ...a, until: yesterday } : a)));
        list();
      };
      body.replaceChildren(
        h('button', { class: 'back', type: 'button', onclick: list }, svgIcon('left'), 'Kembali'),
        field('Judul', title, isWorkout ? 'Judul mengikuti rencana olahraga hari itu (ubah di Olahraga).' : null),
        field('Jam (kosongkan untuk "Seharian")', time),
        field('Catatan', note),
        field('Ikon', icon),
        h('label', { class: 'check-row' }, key, h('span', {}, 'Tandai penting (disorot, dihitung untuk streak)')),
        h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Hari aktif'), h('div', { class: 'chips' }, chips)),
        err,
        h('button', { class: 'btn primary wide', type: 'button', onclick: save }, 'Simpan'),
        x ? h('button', { class: 'btn danger wide', type: 'button', onclick: remove }, svgIcon('trash'), 'Hapus kebiasaan') : null,
      );
      body.scrollTop = 0;
    };
    list();
  });
}

// ---------- exercise ----------
export function openExerciseEditor() {
  open('Olahraga mingguan', (body, close) => {
    const cur = structuredClone(sync.get('exercise'));
    const rows = DAY_ORDER.map((d) => {
      const p = cur.plan[d];
      return {
        d,
        title: h('input', { type: 'text', value: p.title, maxlength: '80', 'aria-label': `Latihan hari ${DAY_NAMES[d]}` }),
        dur: h('input', { type: 'text', value: p.dur || '', maxlength: '30', placeholder: 'mis. 30 menit' }),
        dur2: h('input', { type: 'text', value: p.dur2 || '', maxlength: '30', placeholder: 'sama seperti bulan 1' }),
      };
    });
    const nTitle = h('input', { type: 'text', value: cur.note.title, maxlength: '80' });
    const nText = h('textarea', { rows: 3, maxlength: '240' }, cur.note.text);
    const nSub = h('textarea', { rows: 2, maxlength: '240' }, cur.note.sub);
    const save = () => {
      const plan = [...cur.plan];
      rows.forEach((r) => { plan[r.d] = { title: r.title.value.trim() || 'Istirahat', dur: r.dur.value.trim(), dur2: r.dur2.value.trim() }; });
      sync.setKV('exercise', { plan, note: { title: nTitle.value.trim(), text: nText.value.trim(), sub: nSub.value.trim() } });
      close();
    };
    body.replaceChildren(
      h('p', { class: 'muted small' }, 'Isi "–" pada durasi untuk hari istirahat. Durasi bulan 2 dipakai mulai bulan ke-2 program (opsional).'),
      rows.map((r) => h('fieldset', { class: 'edit-card' },
        h('legend', {}, DAY_NAMES[r.d]),
        field('Latihan', r.title),
        h('div', { class: 'two' }, field('Durasi bulan 1', r.dur), field('Durasi bulan 2+', r.dur2)))),
      h('fieldset', { class: 'edit-card' },
        h('legend', {}, 'Kartu catatan'),
        field('Judul', nTitle), field('Isi', nText), field('Keterangan kecil', nSub)),
      h('button', { class: 'btn primary wide', type: 'button', onclick: save }, 'Simpan'),
      h('button', { class: 'btn wide', type: 'button', onclick: close }, 'Batal'),
    );
  });
}

// ---------- meals ----------
export function openMealsEditor() {
  open('Menu dan pantangan', (body, close) => {
    const st = structuredClone(sync.get('meals'));
    const draw = () => {
      const avoid = h('textarea', { rows: 5 }, st.avoid.join('\n'));
      avoid.addEventListener('input', () => { st.avoid = avoid.value.split('\n'); });
      const tTitle = h('input', { type: 'text', value: st.tip.title, maxlength: '80' });
      const tText = h('textarea', { rows: 3, maxlength: '300' }, st.tip.text);
      const tSub = h('input', { type: 'text', value: st.tip.sub || '', maxlength: '120' });
      tTitle.addEventListener('input', () => { st.tip.title = tTitle.value; });
      tText.addEventListener('input', () => { st.tip.text = tText.value; });
      tSub.addEventListener('input', () => { st.tip.sub = tSub.value; });
      const save = () => {
        st.meals = st.meals.filter((m) => m.title.trim());
        st.avoid = st.avoid.map((s) => s.trim()).filter(Boolean);
        sync.setKV('meals', st);
        close();
      };
      body.replaceChildren(
        st.meals.map((m, i) => {
          const t = h('input', { type: 'text', value: m.title, maxlength: '60' });
          const tx = h('textarea', { rows: 3, maxlength: '300' }, m.text);
          const ic = iconSelect(m.icon);
          t.addEventListener('input', () => { m.title = t.value; });
          tx.addEventListener('input', () => { m.text = tx.value; });
          ic.addEventListener('change', () => { m.icon = ic.value; });
          return h('fieldset', { class: 'edit-card' },
            h('legend', {}, `Menu ${i + 1}`),
            field('Nama (mis. Sarapan)', t), field('Isi', tx), field('Ikon', ic),
            h('button', { class: 'btn danger', type: 'button', onclick: () => { st.meals.splice(i, 1); draw(); } }, svgIcon('trash'), 'Hapus menu'));
        }),
        h('button', { class: 'btn wide', type: 'button', onclick: () => { st.meals.push({ icon: 'utensils', title: '', text: '' }); draw(); body.scrollTop = body.scrollHeight; } }, svgIcon('plus'), 'Tambah menu'),
        h('fieldset', { class: 'edit-card' }, h('legend', {}, 'Kurangi atau hindari'), field('Satu hal per baris', avoid)),
        h('fieldset', { class: 'edit-card' }, h('legend', {}, 'Kartu tips'), field('Judul', tTitle), field('Isi', tText), field('Keterangan kecil', tSub)),
        h('button', { class: 'btn primary wide', type: 'button', onclick: save }, 'Simpan'),
        h('button', { class: 'btn wide', type: 'button', onclick: close }, 'Batal'),
      );
    };
    draw();
  });
}
