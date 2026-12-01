import { todayStr } from './ui.js';

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const walk = { title: 'Jalan cepat', dur: '20–30 menit', dur2: '35–40 menit' };
const strength = { title: 'Latihan beban tubuh ringan', dur: '15 menit', dur2: '' };

// Fresh copies every call so callers can mutate safely.
export const DEFAULTS = {
  settings: () => ({ start: todayStr(), quit: '', programDays: 90, retestLabel: 'Cek ulang ke dokter' }),

  habits: () => [
    { id: 'nosmoke', time: '', title: 'Tidak merokok / vape', note: 'Buang korek dan sisa rokok. Craving: permen karet, air dingin, napas dalam 3 menit.', icon: 'ban', key: false, days: ALL_DAYS },
    { id: 'water1', time: '06:00', title: 'Minum 1 gelas besar air putih', note: 'Setelah bangun tidur.', icon: 'droplet', key: false, days: ALL_DAYS },
    { id: 'vitamin', time: '06:15', title: 'Minum vitamin dari dokter', note: 'Bersama sarapan, sesuai aturan pakai di kemasan. Setiap pagi selama 3 bulan.', icon: 'pill', key: true, days: ALL_DAYS },
    { id: 'workout', type: 'workout', time: '06:30', title: 'Olahraga', note: 'Napas agak terengah tapi masih bisa mengobrol.', icon: 'activity', key: false, days: ALL_DAYS },
    { id: 'pants', time: '08:00', title: 'Celana longgar, bukan jins', note: 'Boxer katun longgar. Jangan memangku laptop di paha.', icon: 'shirt', key: false, days: ALL_DAYS },
    { id: 'bottle', time: '08:30', title: 'Isi botol 1 liter di meja kerja', note: 'Habiskan sebelum makan siang; botol kedua sebelum pulang.', icon: 'droplet', key: false, days: ALL_DAYS },
    { id: 'coffee', time: '10:30', title: 'Kopi maksimal 1 gelas, tanpa gula aren', note: 'Americano atau oat latte tanpa gula. Jam rawan merokok: makan buah potong, minum air dingin.', icon: 'cup', key: false, days: ALL_DAYS },
    { id: 'lunch', time: '12:00', title: 'Makan siang bergizi', note: 'Nasi secukupnya + ikan/ayam + sayur hijau + tempe/tahu. Kurangi gorengan.', icon: 'utensils', key: false, days: ALL_DAYS },
    { id: 'move', time: '13:00', title: 'Jalan kaki 10 menit setelah makan', note: 'Selama jam kerja, berdiri dan jalan 2 menit tiap 60 menit.', icon: 'activity', key: false, days: ALL_DAYS },
    { id: 'snack', time: '15:30', title: 'Camilan kacang + isi ulang botol', note: 'Segenggam almond/kenari/kuaci, atau buah.', icon: 'utensils', key: false, days: ALL_DAYS },
    { id: 'dinner', time: '19:00', title: 'Makan malam ringan', note: 'Selesai minimal 3 jam sebelum tidur, idealnya sebelum pukul 20.00.', icon: 'utensils', key: false, days: ALL_DAYS },
    { id: 'screens', time: '21:30', title: 'Matikan layar ponsel/TV', note: 'Bersiap tidur.', icon: 'moon', key: false, days: ALL_DAYS },
    { id: 'sleep', time: '22:00', title: 'Tidur 7–8 jam', note: 'Tidur cukup menjaga energi dan keseimbangan hormon.', icon: 'moon', key: false, days: ALL_DAYS },
  ],

  // plan is indexed by Date#getDay(): 0 = Minggu … 6 = Sabtu
  exercise: () => ({
    plan: [
      { title: 'Istirahat penuh', dur: '–', dur2: '' },
      { ...walk },
      { ...strength },
      { title: 'Istirahat aktif: peregangan', dur: '10–15 menit', dur2: '' },
      { ...walk },
      { ...strength },
      { title: 'Jalan santai atau renang + berjemur pagi', dur: '30–45 menit', dur2: '' },
    ],
    note: {
      title: 'Beban tubuh, 2–3 putaran',
      text: '10× squat, 10× push-up (boleh bertumpu di lutut), plank 20 detik.',
      sub: 'Bulan 1: jalan cepat 20–30 menit. Mulai bulan 2: 35–40 menit.',
    },
  }),

  meals: () => ({
    meals: [
      { icon: 'sun', title: 'Sarapan', text: '2 telur + roti gandum atau nasi merah + tomat/alpukat. Buru-buru? 2 telur rebus + pisang.' },
      { icon: 'utensils', title: 'Camilan pagi', text: 'Jeruk, jambu biji, atau buah beri.' },
      { icon: 'utensils', title: 'Makan siang', text: 'Nasi secukupnya + ikan (kembung/tongkol/lele) atau dada ayam + sayur hijau + tempe/tahu.' },
      { icon: 'utensils', title: 'Camilan sore', text: 'Segenggam almond, kenari, atau kuaci biji labu. Simpan di laci kantor.' },
      { icon: 'moon', title: 'Makan malam', text: 'Dada ayam atau daging tanpa lemak + sup sayur + pisang, selesai sebelum pukul 20.00.' },
      { icon: 'droplet', title: 'Air putih', text: '2–2,5 liter. Botol 1 liter habis sebelum makan siang, botol kedua sebelum pulang.' },
    ],
    avoid: [
      'Rokok dan vape: berhenti total',
      'Kopi susu gula aren: ganti Americano tanpa gula, maksimal 1 gelas sebelum pukul 11.00',
      'Gorengan, daging olahan, minuman manis kemasan, alkohol',
      'Celana jins ketat, memangku laptop, berendam air panas, sauna',
    ],
    tip: {
      title: 'Saat ingin merokok',
      text: 'Kunyah permen karet bebas gula, minum air dingin, atau tarik napas dalam selama 3 menit. Buang korek dan sisa rokok dari tas, saku, dan laci.',
      sub: 'Quitline Kemenkes: 0-800-177-6565',
    },
  }),
};

export const ICON_CHOICES = [
  ['check', 'Umum'], ['pill', 'Vitamin / obat'], ['droplet', 'Air'], ['activity', 'Olahraga'],
  ['utensils', 'Makan'], ['cup', 'Kopi / minum'], ['sun', 'Pagi'], ['moon', 'Malam / tidur'],
  ['shirt', 'Pakaian'], ['ban', 'Pantangan'], ['flame', 'Semangat'], ['bell', 'Pengingat'],
];
