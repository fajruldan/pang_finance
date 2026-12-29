/* Bagian tampilan: ikon kategori, air, kalender Riwayat, batang per hari, halaman Menu dan Tampilan.
   Data dan hitungannya ada di app.js. */

// ─── IKON KATEGORI ─────────────────────────────────────────────────────────
// [ikon garis, warna]. Urutannya menentukan warna yang didapat di gaya Senja dan Laut (sama dengan Cats.java di aplikasi).
const CAT_ART = {
  'Makanan': ['c-makan', '#f0560b'], 'Minuman': ['c-minum', '#b45309'], 'Transport': ['c-bensin', '#1877f2'], 'Belanja': ['c-belanja', '#e0218a'], 'Kesehatan': ['c-obat', '#e11d48'],
  'Olahraga': ['c-gym', '#0369a1'], 'Perawatan Diri': ['c-cukur', '#a21caf'], 'Hiburan': ['c-main', '#9333ea'], 'Digital & Subscription': ['c-hp', '#4f46e5'], 'Pendidikan': ['c-sekolah', '#c2410c'],
  'Rumah': ['c-rumah', '#0c9a68'], 'Tagihan & Utilitas': ['c-tagihan', '#7c3aed'], 'Keuangan / Finansial': ['c-bank', '#475569'], 'Perjalanan & Liburan': ['c-pesawat', '#0284c7'], 'Keluarga': ['c-keluarga', '#be185d'], 'Lainnya': ['c-lain', '#0797b8'],
  'Gaji': ['c-gaji', '#0c9a68'], 'Lembur': ['c-lembur', '#4f46e5'], 'Bonus & Tunjangan': ['c-bonus', '#b45309'], 'Freelance & Proyek': ['c-laptop', '#0e7490'], 'Bisnis & Usaha': ['c-toko', '#0f766e'], 'Hadiah & Pemberian': ['c-hadiah', '#e0218a'], 'Pendapatan Lainnya': ['c-uang', '#4d7c0f'],
  'Tabungan': ['c-celengan', '#0284c7'], 'Dana Darurat': ['c-tameng', '#0f766e'], 'Investasi': ['c-grafik', '#4f46e5'], 'Emas': ['c-emas', '#a16207'], 'Tabungan Tujuan': ['c-target', '#e11d48'], 'Deposito': ['c-deposito', '#475569'], 'Hasil Investasi': ['c-naik', '#15803d'], 'Perawatan Kendaraan': ['c-kunci', '#64748b']
};
Object.keys(CAT_ART).forEach((k, i) => CAT_ART[k].push(i % 5));
const catName = c => { const s = String(c || 'Lainnya'), i = s.indexOf(' '); return i > 0 && !/^[\p{L}\p{N}]/u.test(s) ? s.slice(i + 1) : s; };
const catBrief = c => { const n = catName(c); return CAT_ART[n] ? n.split(/ & | \/ /)[0] : n; };
const badge = (icon, color, key, size) => '<span class="bdg" data-k="' + key + '" style="--c:' + color + (size ? ';--s:' + size + 'px' : '') + '">' + ico(icon) + '</span>';
/** Ikon kategori berwarna; kategori yang tidak ada di daftar tetap memakai emojinya. */
function catBadge(cat, size, emoji) {
  const v = CAT_ART[catName(cat)];
  if (v) return badge(v[0], v[1], v[2], size);
  const e = emoji || (/^[\p{L}\p{N}]/u.test(String(cat || 'x')) ? '💸' : String(cat).split(' ')[0]);
  return '<span class="bdg emo"' + (size ? ' style="--s:' + size + 'px"' : '') + '>' + _esc(e) + '</span>';
}
const jam = t => /^\d\d:\d\d/.test(t || '') ? t.slice(0, 5).replace(':', '.') : '';
const HARI_LENGKAP = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'], HARI_PENDEK = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const dateOf = s => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const dayPlus = (s, n) => { const d = dateOf(s); d.setDate(d.getDate() + n); return localDateStr(d); };
const ymPlus = (ym, n) => { const d = new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1); return localDateStr(d).slice(0, 7); };
const ymLabel = ym => BULAN_PANJANG[+ym.slice(5, 7)] + ' ' + ym.slice(0, 4);
const tglPanjang = s => HARI_LENGKAP[dateOf(s).getDay()] + ', ' + +s.slice(8, 10) + ' ' + BULAN_PANJANG[+s.slice(5, 7)];
/** "hari ini", "kemarin", "Senin", atau "12 Des" */
function hariDekat(s) {
  const t = todayStr();
  if (s === t) return 'hari ini';
  if (s === dayPlus(t, -1)) return 'kemarin';
  if (s < t && s > dayPlus(t, -7)) return HARI_LENGKAP[dateOf(s).getDay()];
  return +s.slice(8, 10) + ' ' + BULAN_PENDEK[+s.slice(5, 7)] + (s.slice(0, 4) === t.slice(0, 4) ? '' : ' ' + s.slice(0, 4));
}
const polos = n => Math.abs(Number(n) || 0).toLocaleString('id-ID');
const mini = n => { if (n >= 1e6) { const d = Math.round(n / 1e5); return (d >= 100 || d % 10 === 0 ? Math.floor(d / 10) : Math.floor(d / 10) + ',' + d % 10) + 'jt'; } return n >= 1000 ? Math.round(n / 1000) + 'rb' : String(n); };
const pendek = n => mini(n).replace(/(jt|rb)$/, ' $1');
const jumlah = (l, type) => l.reduce((s, t) => t && t.type === type ? s + (Number(t.amount) || 0) : s, 0);
const shut = id => document.getElementById(id).classList.remove('open');

// ─── AIR ───────────────────────────────────────────────────────────────────
/** Kalimat di permukaan air: berapa bagian uang masuk yang masih tersisa. */
function sisaKalimat(inc, exp, period, hide) {
  const k = { week: ' 7 hari terakhir', month: ' bulan ini', prev: ' bulan lalu', all: '' }[period] || '';
  if (inc <= 0) return (exp > 0 ? 'Belum ada uang masuk' : 'Belum ada catatan') + k;
  if (exp > inc) return 'Uang keluar' + k + ' melebihi uang masuk';
  return (period === 'all' ? 'Seluruh uang masuk' : 'Uang masuk' + k) + ' masih tersisa ' + (hide ? '••' : Math.round((inc - exp) / inc * 100)) + '%';
}
/** Budget dari yang paling menipis: {i, b, left, pct}. */
function budgetThin() {
  const sp = budgetSpentList();
  return state.budgets.map((b, i) => { const lim = Number(b.limit) || 0, left = lim - sp[i]; return { i, b, lim, left, pct: lim > 0 ? Math.round(left / lim * 100) : 0 }; })
    .filter(x => x.lim > 0).sort((x, y) => x.pct - y.pct);
}
const water = (x, cls) => '<span class="' + cls + (x.pct <= 20 ? ' low' : '') + '" style="--p:' + Math.max(0, Math.min(100, x.pct)) + '%" aria-hidden="true">' + (x.pct > 0 ? '<i class="wv"></i>' : '') + '</span>';
const budgetBadge = (b, size) => catBadge(CAT_ART[b.name] ? b.name : (b.icon || '💸') + ' ' + b.name, size, b.icon);
/** Tangki satu kategori: tinggi airnya adalah sisa budget. */
function tankHtml(x, go) {
  const over = x.left < 0;
  return '<button type="button" class="tank" onclick="' + go + '" aria-label="Budget ' + _esc(x.b.name) + '">' + water(x, 'fill') +
    '<span class="tank-hd">' + budgetBadge(x.b, 34) + '<span>' + _esc(catBrief(x.b.name)) + '</span></span>' +
    '<b' + (over ? ' class="over"' : '') + '>' + (balHidden ? 'Rp ••••' : (over ? '-' : '') + fmt(x.left)) + '</b>' +
    '<small>' + (balHidden ? Math.max(0, x.pct) + '% tersisa' : (over ? 'lewat dari ' : 'sisa dari ') + fmt(x.lim)) + '</small></button>';
}
function renderHomeBudget() {
  const el = document.getElementById('home-budget');
  if (!el) return;
  const l = budgetThin(), m = document.getElementById('home-budget-month');
  if (m) m.textContent = ' ' + BULAN_PANJANG[+todayStr().slice(5, 7)];
  document.getElementById('home-budget-sec').hidden = !l.length;
  el.innerHTML = '<div class="drops hp">' + l.slice(0, 4).map(x => '<button type="button" class="drop" onclick="goScreen(\'budget\')"><span class="ring">' + water(x, 'fill') + budgetBadge(x.b, 38) + '</span><b>' + _esc(catBrief(x.b.name)) + '</b><small' + (x.left < 0 ? ' class="over"' : '') + '>' +
    (balHidden ? x.pct + '%' : x.left < 0 ? 'lewat ' + pendek(-x.left) : pendek(x.left)) + '</small></button>').join('') + '</div>' +
    '<div class="tanks desk">' + l.slice(0, 6).map(x => tankHtml(x, "goScreen('budget')")).join('') + '</div>';
}

// ─── BATANG PER HARI ───────────────────────────────────────────────────────
/** items: [{v, few, full, now}]; tekan satu batang untuk melihat angkanya. */
function drawDays(id, items) {
  const el = document.getElementById(id), top = document.getElementById(id + '-top');
  if (!el) return;
  const max = Math.max(1, ...items.map(x => x.v)), at = items.findIndex(x => x.v === max);
  const say = i => { if (top) top.textContent = i < 0 || !items[i] ? '' : (i === at ? 'Tertinggi ' : '') + items[i].full + ', ' + (balHidden ? 'Rp ••••' : fmt(items[i].v)); };
  el.innerHTML = items.map((x, i) => '<button type="button" class="day' + (x.now ? ' now' : '') + '" data-i="' + i + '" title="' + _esc(x.full + ', ' + (balHidden ? 'Rp ••••' : fmt(x.v))) + '" aria-label="' + _esc(x.full) + '"><i style="height:' + (x.v > 0 ? Math.max(3, x.v / max * 100) : 0) + '%"></i><span>' + _esc(x.few) + '</span></button>').join('');
  el.onclick = e => { const b = e.target.closest('.day'); if (!b) return; const on = b.classList.contains('on'); el.querySelectorAll('.on').forEach(z => z.classList.remove('on')); if (!on) b.classList.add('on'); say(on ? at : +b.dataset.i); };
  say(at);
}
/** Batang tiap hari dari from sampai to (YYYY-MM-DD). */
function dayItems(txs, from, to, type) {
  const m = {}, l = [], t = todayStr();
  txs.forEach(x => { if (x && x.type === type) m[x.date] = (m[x.date] || 0) + (Number(x.amount) || 0); });
  for (let d = from, i = 0; d <= to && i < 62; d = dayPlus(d, 1), i++) l.push({ v: m[d] || 0, d, now: d === t, full: +d.slice(8, 10) + ' ' + BULAN_PENDEK[+d.slice(5, 7)] });
  l.forEach((x, i) => { x.few = x.now ? 'Hari ini' : l.length <= 7 ? HARI_PENDEK[dateOf(x.d).getDay()] : i === 0 ? x.full : +x.d.slice(8, 10) % 7 === 1 && !l.slice(i, i + 4).some(z => z.now) ? String(+x.d.slice(8, 10)) : ''; });
  return l;
}
function renderHomeDays() {
  const el = document.getElementById('home-days');
  if (!el || !el.offsetParent) return;                    // hanya tampil di layar lebar
  const t = todayStr();
  drawDays('home-days', dayItems(walTxs(), t.slice(0, 7) + '-01', t, 'expense'));
}

// ─── KALENDER RIWAYAT ──────────────────────────────────────────────────────
let histView = 'daftar', pickYm = '';
const isMonth = (f, t) => !!f && f.slice(8) === '01' && t === monthRangeOf(f).to;
const histMax = () => { let m = todayStr().slice(0, 7); for (const t of walTxs()) if (t && t.date && t.date.slice(0, 7) > m) m = t.date.slice(0, 7); return m; };
const histYm = () => (historyDateTo || historyDateFrom || todayStr()).slice(0, 7);
function calHtml(ym, sel) {
  const y = +ym.slice(0, 4), m = +ym.slice(5, 7), n = new Date(y, m, 0).getDate(), first = new Date(y, m - 1, 1).getDay(), sum = {}, now = todayStr();
  for (const t of walTxs()) if (t && t.date && t.date.startsWith(ym)) { const s = sum[t.date] || (sum[t.date] = [0, 0]); s[t.type === 'income' ? 0 : 1] += Number(t.amount) || 0; }
  let h = HARI_PENDEK.map((d, i) => '<span class="wd' + (i ? '' : ' sun') + '">' + d + '</span>').join('') + '<span></span>'.repeat(first);
  for (let d = 1; d <= n; d++) {
    const s = ym + '-' + String(d).padStart(2, '0'), v = sum[s] || [0, 0];
    h += '<button type="button" class="cd' + (s === sel ? ' on' : '') + (s === now ? ' now' : '') + ((first + d - 1) % 7 ? '' : ' sun') + '" data-d="' + s + '"><b>' + d + '</b>' +
      (v[0] ? '<i class="plus">' + (balHidden ? '•' : '+' + mini(v[0])) + '</i>' : '') + (v[1] ? '<i class="minus">' + (balHidden ? '•' : '-' + mini(v[1])) + '</i>' : '') + '</button>';
  }
  return h;
}
function histRange(from, to) {
  historyDateFrom = from; historyDateTo = to; historyDateAuto = false;
  document.getElementById('hist-date-from').value = from; document.getElementById('hist-date-to').value = to;
  renderHistory();
}
function histMonth(ym) { const r = monthRangeOf(ym + '-01'); histRange(r.from, r.to); }
function histStep(ym, n) { const x = ymPlus(ym, n); return x > histMax() || x < dateMin().slice(0, 7) ? '' : x; }
function histShift(n) { const x = histStep(histYm(), n); if (x) histMonth(x); }
function histMode(v) {
  histView = v;
  if (v === 'kalender' && !historyDateFrom) histMonth(histYm()); else renderHistory();
}
/** Nama bulan, tombol panah, dan kalender di halaman Riwayat. */
function histHead() {
  const f = historyDateFrom, t = historyDateTo, ym = histYm(), cal = histView === 'kalender', el = document.getElementById('hist-cal');
  const pd = s => +s.slice(8, 10) + ' ' + BULAN_PENDEK[+s.slice(5, 7)];
  document.getElementById('hist-label').textContent = !f && !t ? 'Semua waktu' : isMonth(f, t) || cal && f === t ? ymLabel(ym) : f === t ? tglPanjang(f) : !f ? 'Sampai ' + pd(t) : !t ? 'Sejak ' + pd(f) : pd(f) + ' - ' + pd(t);
  document.getElementById('hist-prev').disabled = !histStep(ym, -1);
  document.getElementById('hist-next').disabled = !histStep(ym, 1);
  document.getElementById('hist-list-btn').classList.toggle('active', !cal);
  document.getElementById('hist-cal-btn').classList.toggle('active', cal);
  document.getElementById('screen-history').classList.toggle('cal-on', cal);
  el.hidden = !cal;
  if (cal) el.innerHTML = calHtml(ym, f === t ? f : '');
}
function pickDraw() {
  document.getElementById('pick-label').textContent = ymLabel(pickYm);
  document.getElementById('pick-prev').disabled = !histStep(pickYm, -1);
  document.getElementById('pick-next').disabled = !histStep(pickYm, 1);
  document.getElementById('pick-cal').innerHTML = calHtml(pickYm, historyDateFrom === historyDateTo ? historyDateFrom : '');
}
function pickShift(n) { const x = histStep(pickYm, n); if (x) { pickYm = x; pickDraw(); } }
function pickMonth() { shut('hist-overlay'); histMonth(pickYm); }
function openHistDate() { pickYm = histYm(); pickDraw(); document.getElementById('hist-overlay').classList.add('open'); }
(function () {
  // geser kalender ke kiri atau kanan untuk pindah bulan
  const swipe = (id, step) => {
    const el = document.getElementById(id); let x = null, y = 0, moved = false;
    el.addEventListener('touchstart', e => { x = e.touches.length === 1 ? e.touches[0].clientX : null; y = e.touches[0].clientY; moved = false; }, { passive: true });
    el.addEventListener('touchend', e => {
      if (x === null) return;
      const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) { moved = true; step(dx < 0 ? 1 : -1); }
    }, { passive: true });
    el.addEventListener('click', e => { if (moved) { moved = false; e.stopImmediatePropagation(); } }, true);
  };
  swipe('hist-cal', histShift); swipe('pick-cal', pickShift);
  document.getElementById('hist-cal').addEventListener('click', e => {
    const d = e.target.closest('.cd')?.dataset.d; if (!d) return;
    if (historyDateFrom === d && historyDateTo === d) histMonth(d.slice(0, 7)); else histRange(d, d);     // tekan lagi: kembali sebulan penuh
  });
  document.getElementById('pick-cal').addEventListener('click', e => { const d = e.target.closest('.cd')?.dataset.d; if (d) { shut('hist-overlay'); histRange(d, d); } });
})();
/** Dari Rekap: buka Riwayat satu kategori pada periode itu. */
function openCatHistory(cat) {
  const r = getDateRange(currentRecapPeriod);
  document.getElementById('search-input').value = cat;
  setFilter(document.querySelector('.filter-pill[data-f="all"]'), 'all');
  if (r) histRange(r.from, currentRecapPeriod === 'month' ? monthRangeOf(r.from).to : r.to);
  goScreen('history');
}

// ─── MENU ──────────────────────────────────────────────────────────────────
const menuRow = (icon, color, key, title, sub, go, id) => '<button type="button" class="settings-item"' + (id ? ' id="' + id + '"' : '') + ' onclick="' + go + '"><span class="settings-left">' + badge(icon, color, key) + '<span><span class="s-item-text">' + title + '</span>' + (sub ? '<span class="s-item-sub">' + _esc(sub) + '</span>' : '') + '</span></span><span class="s-arrow">' + ico('chevron-right') + '</span></button>';
const lookNow = () => { const o = XT.saved(); return XT.NAMA[o.warna] + ', ' + ({ light: 'mode terang', dark: 'mode gelap' }[o.mode] || 'ikut perangkat'); };
function renderMenu() {
  const el = document.getElementById('menu-list'), more = document.getElementById('set-more');
  const log = menuRow('m-log', '#4f46e5', 1, 'Log aktivitas', 'Semua perubahan tercatat', "goScreen('log')"), look = menuRow('m-tampil', '#e0218a', 4, 'Tampilan', lookNow(), "goScreen('look')"),
    scan = menuRow('m-scan', '#0797b8', 0, 'Scan struk', 'Isi transaksi dari foto nota', 'openScanModal()');
  if (more) more.innerHTML = look + scan + log;
  if (!el) return;
  const l = budgetThin(), lim = l.reduce((s, x) => s + x.lim, 0), left = l.reduce((s, x) => s + x.left, 0), g = state.goals[0], r = state.recurring.filter(x => x && x.active).length, act = walActives().length, all = walAll().length;
  el.innerHTML = menuRow('m-budget', '#0797b8', 0, 'Budget', !lim ? 'Belum diatur' : balHidden ? Math.round((lim - left) / lim * 100) + '% terpakai' : (left < 0 ? 'Lewat ' : 'Sisa ') + fmt(left) + ' bulan ini', "goScreen('budget')") +
    menuRow('m-tabungan', '#0c9a68', 1, 'Tabungan', g ? (g.name || 'Tabungan') + ', terkumpul ' + Math.min(100, Math.round((Number(g.current) || 0) / (Number(g.target) || 1) * 100)) + '%' : 'Buat target tabungan', "goScreen('goals')") +
    menuRow('repeat', '#7c3aed', 2, 'Rutin', r ? r + ' aktif' : 'Belum ada', "goScreen('recurring')") +
    menuRow('c-dompet', '#1877f2', 3, 'Dompet', all < 2 ? 'Pisahkan uang di ATM, tunai, dan lainnya' : act + ' aktif' + (all > act ? ', ' + (all - act) + ' dimatikan' : ''), "goScreen('wallet')", 'wallet-manage') +
    menuRow('m-data', '#f0560b', 4, 'Data', 'PDF, Excel, dan cadangan JSON', "goScreen('data')") + scan + log + look +
    menuRow('m-atur', '#5b6b80', 2, 'Pengaturan', 'Pengingat, scan struk, dan akun', "goScreen('settings')") +
    '<button type="button" class="settings-item out" onclick="doLogout()"><span class="settings-left">' + badge('log-out', '#dc2626', 'x') + '<span class="s-item-text">Keluar</span></span></button>';
}

// ─── TAMPILAN ──────────────────────────────────────────────────────────────
// Pilihan langsung terlihat di seluruh halaman, tetapi baru disimpan setelah "Pakai tampilan ini" ditekan.
let look = null, lookTab = 0;
const SENJA = ['#d9480f', '#e0218a', '#c2410c', '#be185d', '#b45309'], LAUT = ['#0797b8', '#1877f2', '#0f766e', '#4f46e5', '#0369a1'];
function badgeTone(color, key, gaya, dark, accent) {
  if (gaya === 1) return dark ? [XT.mix(color, '#000000', .7), XT.mix(color, '#ffffff', .45)] : [XT.mix(color, '#ffffff', .8), XT.mix(color, '#000000', .2)];
  return [gaya === 2 ? SENJA[key] : gaya === 3 ? LAUT[key] : gaya === 4 ? accent : color, '#ffffff'];
}
const LOOK_CATS = ['Makanan', 'Transport', 'Belanja', 'Tagihan & Utilitas', 'Rumah'];
function lookOpen() { look = XT.saved(); lookDraw(); }
function lookLeave() { if (look) { look = null; applyTheme(); } }
function lookSet(k, v) { look[k] = v; XT.paint(look); syncThemeUI(XT.isDark(look.mode) ? 'dark' : 'light'); applyChartTheme(); lookDraw(); }
function lookSave() {
  const o = look || XT.saved();
  try { localStorage.setItem('xdape_warna', o.warna); localStorage.setItem('xdape_ikon', o.ikon); localStorage.setItem('xdape_bar', o.bar); localStorage.setItem('xdape_theme', o.mode); } catch (e) {}
  look = null; applyTheme(); goBack(); showToast('Tampilan dipasang');
}
const miniBar = b => { const i = (n, on) => '<span' + (on ? ' class="on"' : '') + '>' + ico(n) + '</span>', add = '<span class="mb-add">' + ico('plus') + (b === 0 ? 'Catat' : '') + '</span>', l = i('c-rumah', 1) + i('m-riwayat'), r = i('m-rekap') + i('m-menu'); return '<div class="mb mb' + b + '" aria-hidden="true">' + (b === 1 ? '<div>' + l + r + '</div>' + add : '<div>' + l + add + r + '</div>') + '</div>'; };
function lookDraw() {
  const el = document.getElementById('look'); if (!el || !look) return;
  const dark = XT.isDark(look.mode), seg = (names, on, fn) => '<div class="seg">' + names.map((n, i) => '<button type="button"' + (i === on ? ' class="active" aria-pressed="true"' : ' aria-pressed="false"') + ' onclick="' + fn(i) + '">' + n + '</button>').join('') + '</div>';
  const txt = id => _esc(document.getElementById(id)?.textContent || '');
  let h = '<div class="look-demo"><div class="ld-hero"><span>Total saldo</span><b>' + txt('bal-num') + '</b><div class="ld-low"><div class="air"><i class="wv rear"></i><i class="wv front"></i></div><div class="hero-two"><div class="fig"><span>Masuk</span><b class="inc">' + txt('total-inc') + '</b></div><div class="fig"><span>Keluar</span><b class="exp">' + txt('total-exp') + '</b></div></div></div></div>' +
    '<div class="ld-cats">' + LOOK_CATS.map(c => '<span>' + catBadge(c, 42) + catBrief(c) + '</span>').join('') + '</div>' + miniBar(look.bar) + '</div>';
  h += seg(['Warna', 'Ikon', 'Menu bawah'], lookTab, i => 'lookTab=' + i + ';lookDraw()');
  if (lookTab === 0) h += '<div class="swatches">' + XT.NAMA.map((n, i) => { const w = XT.WARNA[i]; return '<button type="button" class="sw' + (i === look.warna ? ' on' : '') + '" onclick="lookSet(\'warna\',' + i + ')" aria-pressed="' + (i === look.warna) + '"><i style="background:' + (w[1] ? 'linear-gradient(135deg,' + w[0] + ',' + w[1] + ')' : w[0]) + '">' + (i === look.warna ? ico('check') : '') + '</i>' + n + '</button>'; }).join('') + '</div>' +
    seg(['Terang', 'Gelap', 'Ikut perangkat'], ['light', 'dark', 'auto'].indexOf(look.mode), i => "lookSet('mode','" + ['light', 'dark', 'auto'][i] + "')");
  else if (lookTab === 1) h += '<div class="look-list">' + XT.IKON.map((n, i) => '<button type="button" class="opt' + (i === look.ikon ? ' on' : '') + '" onclick="lookSet(\'ikon\',' + i + ')" aria-pressed="' + (i === look.ikon) + '"><span>' + n + '</span><span class="opt-ic">' + LOOK_CATS.map(c => { const v = CAT_ART[c], t = badgeTone(v[1], v[2], i, dark, XT.WARNA[look.warna][0]); return '<span class="bdg" style="--s:32px;background:' + t[0] + ';color:' + t[1] + '">' + ico(v[0]) + '</span>'; }).join('') + '</span></button>').join('') + '</div>';
  else h += '<div class="look-list">' + XT.BAR.map((b, i) => '<button type="button" class="opt col' + (i === look.bar ? ' on' : '') + '" onclick="lookSet(\'bar\',' + i + ')" aria-pressed="' + (i === look.bar) + '"><span>' + b[0] + ' <small>' + b[1] + '</small></span>' + miniBar(i) + '</button>').join('') + '</div><p class="wal-hint desk">Bentuk menu bawah dipakai saat dibuka di HP.</p>';
  el.innerHTML = h;
}

// ─── FORM CATAT ────────────────────────────────────────────────────────────
/** Kotak angka selebar isinya, supaya "Rp 25.000" selalu di tengah. */
function amtFit() {
  const e = document.getElementById('tx-amount-input'), n = e.value.length;
  e.style.width = Math.max(1, e.value.replace(/\./g, '').length + (e.value.match(/\./g) || []).length * .45).toFixed(2) + 'ch';
  e.parentElement.style.fontSize = (n > 13 ? 28 : n > 11 ? 33 : n > 9 ? 38 : 44) + 'px';
}
const catsOf = type => type === 'income' ? CATS.income : CATS.expense;
const catType = v => CATS.income.some(c => catVal(c) === v) ? 'income' : CATS.expense.some(c => catVal(c) === v) ? 'expense' : '';
/** Kategori jenis itu, yang paling sering dipakai lebih dulu. */
function catsOften(type) {
  const n = {};
  for (const t of state.transactions) if (t && t.type === type) n[t.cat] = (n[t.cat] || 0) + 1;
  return catsOf(type).map(catVal).map((v, i) => [v, n[v] || 0, i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(x => x[0]);
}
function pickTxType(t) {
  setTxType(t);
  const el = document.getElementById('tx-cat'), k = catType(el.value);
  if (k && k !== t) { el.value = catsOften(t)[0]; onTxCatChange(); }
  txChips();
}
function txChips() {
  const el = document.getElementById('tx-chips'), cur = document.getElementById('tx-cat').value;
  if (!el) return;
  const l = [cur, ...catsOften(txType).filter(v => v !== cur).slice(0, 5)].filter(Boolean);
  el.innerHTML = l.map(v => '<button type="button" class="chip' + (v === cur ? ' on' : '') + '" data-v="' + _esc(v) + '">' + (CAT_ART[catName(v)] ? ico(CAT_ART[catName(v)][0]) : '') + '<span>' + _esc(CAT_ART[catName(v)] ? catBrief(v) : v) + '</span></button>').join('');
}
function scanFromTx() { closeTxModal().then(() => { if (!document.getElementById('tx-overlay').classList.contains('open')) openScanModal(); }); }
(function () {
  document.getElementById('tx-chips').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    const el = document.getElementById('tx-cat'); el.value = b.dataset.v; el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  // tombol angka besar di HP: keyboard HP tidak perlu muncul untuk mengisi jumlah
  const inp = document.getElementById('tx-amount-input'), touch = window.matchMedia && matchMedia('(pointer: coarse) and (max-width: 899.98px)');
  const mode = () => inp.setAttribute('inputmode', touch && touch.matches ? 'none' : 'numeric');
  mode(); touch && touch.addEventListener && touch.addEventListener('change', mode);
  const keys = document.getElementById('tx-keys');
  keys.addEventListener('mousedown', e => e.preventDefault());
  keys.addEventListener('click', e => {
    const k = e.target.closest('button')?.dataset.k; if (!k) return;
    let x = inp.value.replace(/\D/g, '');
    x = k === 'x' ? x.slice(0, -1) : (x + k).length > 12 ? x : x + k;
    inp.value = x; formatAmountInput(inp); saveTxModalDraft();
  });
  // keterangan memanjang sendiri mengikuti isinya
  const d = document.getElementById('tx-desc');
  d.addEventListener('input', () => { d.style.height = 'auto'; d.style.height = Math.min(140, d.scrollHeight) + 'px'; });
  // tombol silang merah tebal di semua jendela
  document.querySelectorAll('.overlay > .modal > .modal-title').forEach(t => {
    const id = t.closest('.overlay').id, b = document.createElement('button');
    b.type = 'button'; b.className = 'mx'; b.setAttribute('aria-label', 'Tutup');
    b.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#i-x"/></svg>';
    b.onclick = () => shut(id);
    t.parentElement.insertBefore(b, t);
  });
})();
