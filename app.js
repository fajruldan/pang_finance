// ─── IKON (sprite SVG di index.html) ──────────────────────────────────────────
const ico = (name, cls) => '<svg class="ico' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>';


// ─── KEAMANAN: semua data yang ditempel ke HTML WAJIB lewat _esc (anti XSS) ──
const _esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
// nilai yang dipakai sebagai argumen di onclick="fungsi(...)"
const _jsArg = v => _esc(JSON.stringify(String(v)));


// ─── PERFORMA ──────────────────────────────────────────────────────────────
// Chart.js: pendekkan animasi di layar kecil (dipasang begitu library selesai dimuat, lihat ensureChart)
// Browser kadang mereset konteks gambar kanvas (memori grafis HP penuh, aplikasi sempat ke latar, driver GPU dimulai ulang).
// Ukuran kanvas tetap, tetapi skala layarnya (2-3x di HP) kembali ke 1 dan Chart.js tidak tahu, sehingga gambar berikutnya,
// misalnya setelah menambah transaksi, tampil kecil di pojok kiri atas. Skala dipastikan benar tiap kali grafik digambar.
const keepCanvasScale = {
  id: 'keepCanvasScale',
  beforeDraw(chart) {
    const r = chart.currentDevicePixelRatio || 1, m = chart.ctx.getTransform();
    if (Math.abs(m.a - r) > 0.001 || Math.abs(m.d - r) > 0.001) chart.ctx.setTransform(r, 0, 0, r, 0, 0);
  },
  // kanvas kosong setelah direset: gambar ulang langsung, tidak menunggu transaksi berikutnya
  install(chart) {
    chart._onCtxRestored = () => { if (chart.ctx) chart.draw(); };
    chart.canvas?.addEventListener('contextrestored', chart._onCtxRestored);
  },
  uninstall(chart) { chart.canvas?.removeEventListener('contextrestored', chart._onCtxRestored); }
};
function applyChartDefaults() {
  if (!window.Chart || !Chart.defaults || Chart._xdTuned) return;
  Chart._xdTuned = true;
  // (pembatas devicePixelRatio dihapus: selisih DPR asli vs DPR terbatas membuat Chart.js
  //  menghitung ulang kanvas saat layar berubah ukuran -> chart bisa tampil mengecil)
  if (Chart.defaults.animation && window.matchMedia && matchMedia('(max-width: 899.98px)').matches) Chart.defaults.animation.duration = 350;
  Chart.register(keepCanvasScale);
}

// Library besar dimuat HANYA saat dibutuhkan (dulu ~2 MB dimuat setiap membuka aplikasi)
const _libLoading = {};
const CDN_SRI = {
  'https://cdn.jsdelivr.net/npm/chart.js@4.6.1/dist/chart.umd.js': 'sha384-lm7tNiW/3uF4tLujoEeoR94zIODe3hCWqRtW0UgxpQE3QslzOhlD22UqQk1tSBhB',
  'https://cdn.jsdelivr.net/npm/exceljs@4.3.0/dist/exceljs.min.js': 'sha384-P7KKlGD3Ng66Ds7oTliLzTnol6DbK+k7PafNYXIBDQ4b5eFWtmqctplDVOxslglR',
  'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js': 'sha384-qovJwSBbRDPP5cEjCp8S0UP66wrvnjaa60XMOGzTNanrThcrGfXfnZkvgY8N1KT3'
};
function loadScriptOnce(url) {
  if(_libLoading[url]) return _libLoading[url];
  return _libLoading[url] = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = url; s.async = true;
    if (CDN_SRI[url]) { s.integrity = CDN_SRI[url]; s.crossOrigin = 'anonymous'; }   // file CDN diubah = ditolak browser
    s.onload = resolve;
    s.onerror = () => { delete _libLoading[url]; reject(new Error('gagal memuat ' + url)); };
    document.head.appendChild(s);
  });
}
// Chart.js dimuat TIDAK memblokir aplikasi: aplikasi langsung tampil, grafik muncul begitu library siap.
// Utama: chart.umd.js di domain sendiri (lebih cepat, tanpa DNS/TLS ke pihak lain); cadangan: CDN.
const CHART_CDN = 'https://cdn.jsdelivr.net/npm/chart.js@4.6.1/dist/chart.umd.js';
function onChartReady() {
  applyChartDefaults();
  try {
    if (window._chartsWanted && !mainChart) initCharts();   // hanya kalau aplikasi sudah tampil (bootApp sudah jalan)
    if (typeof applyChartTheme === 'function') applyChartTheme();
    if (typeof renderAll === 'function') renderAll();
    if (typeof isScreenActive === 'function' && isScreenActive('recap') && typeof initDonutChart === 'function') { initDonutChart(); if (typeof renderRecap === 'function') renderRecap(); }
  } catch (e) { console.warn('onChartReady:', e); }
}
function ensureChart() {
  if (window.Chart) { applyChartDefaults(); return Promise.resolve(); }
  const ok = () => { if (!window.Chart) throw new Error('Chart.js tidak valid'); };
  return loadScriptOnce('chart.umd.js').then(ok)
    .catch(() => loadScriptOnce(CHART_CDN).then(ok))
    .then(onChartReady)
    .catch(() => console.warn('Chart.js gagal dimuat'));
}
async function ensureExcelJS() {
  if(window.ExcelJS) return;
  // tanpa baris ini ExcelJS mencoba menjalankan teks sebagai kode (dilarang CSP)
  if(!('regeneratorRuntime' in window)) window.regeneratorRuntime = undefined;
  await loadScriptOnce('https://cdn.jsdelivr.net/npm/exceljs@4.3.0/dist/exceljs.min.js');
}
ensureChart();

// Daftar panjang dirender bertahap (40 baris dulu, sisanya saat digulir mendekati bawah).
// Ringkasan/total tetap dihitung dari SEMUA data; hanya pembuatan baris di layar yang dibatasi.
const _chunkState = new WeakMap();
function renderChunked(container, items, toHtml, opts) {
  const o = opts || {};
  if(container._io) { container._io.disconnect(); container._io = null; }
  _chunkState.set(container, { items, toHtml, chunk: o.chunk || 40, row: !!o.row, shown: 0 });
  container.innerHTML = '';
  chunkedMore(container);
}
function chunkedMore(container) {
  const st = _chunkState.get(container); if(!st) return;
  container.querySelector('[data-more]')?.remove();
  const next = st.items.slice(st.shown, st.shown + st.chunk);
  if(next.length) { container.insertAdjacentHTML('beforeend', next.map(st.toHtml).join('')); st.shown += next.length; }
  const left = st.items.length - st.shown;
  if(left <= 0) return;
  const label = 'Tampilkan ' + Math.min(left, st.chunk) + ' lagi · ' + left + ' tersisa';
  container.insertAdjacentHTML('beforeend', st.row
    ? '<tr data-more><td colspan="4"><button type="button" class="more-btn">' + label + '</button></td></tr>'
    : '<div data-more><button type="button" class="more-btn">' + label + '</button></div>');
  const el = container.querySelector('[data-more]');
  el.querySelector('button').onclick = () => chunkedMore(container);
  if('IntersectionObserver' in window) {                       // muat otomatis saat hampir sampai bawah
    if(container._io) container._io.disconnect();
    container._io = new IntersectionObserver(es => { if(es[0].isIntersecting) chunkedMore(container); }, { rootMargin: '600px 0px' });
    container._io.observe(el);
  }
}
function recapRowHtml(t) {
  return '<tr><td style="color:var(--muted);font-size:15px;padding:12px 8px;white-space:nowrap;">'+_esc(fmtTanggal(t.date))+'</td>'
    +'<td style="font-size:16px;font-weight:500;padding:12px 8px;">'+_esc(t.icon||'')+'&nbsp;'+_esc(t.desc||'-')+'</td>'
    +'<td style="font-size:15px;color:var(--muted);padding:12px 8px;">'+_esc(t.cat||'-')+'</td>'
    +'<td style="font-size:16px;font-weight:600;text-align:right;padding:12px 8px;white-space:nowrap;color:'+(t.type==='income'?'var(--green)':'var(--red)')+';">'+(t.type==='income'?'+':'-')+' '+fmt(t.amount)+'</td></tr>';
}

// ─── DATA AKUN DI NEON: OPENAI API KEY ─────────────────────────────────────

// Helper: auto-focus hanya di desktop. Di mobile skip biar keyboard gak muncul otomatis
function autoFocus(el) {
  if (!el) return;
  const isMobile = window.innerWidth < 900 ||
    ('ontouchstart' in window) ||
    (navigator.maxTouchPoints > 0);
  if (isMobile) return;
  try { el.focus(); } catch(e) {}
}

// Sumber utama = database (lewat /api/user-doc). Salinan di perangkat dipakai kalau sedang offline.
// Login di perangkat baru -> otomatis terisi dari database.
const SYNC_FIELDS = ['openaiKey'];
try { localStorage.removeItem('mm_gs_url'); } catch (e) {}   // sisa fitur Google Sheets (sudah dihapus)

const localField = {
  get(f) {
    return localStorage.getItem(userStorageKey('xdape_openai_key')) || '';
  },
  set(f, v) {
    const k = userStorageKey('xdape_openai_key');
    if (v) localStorage.setItem(k, v); else localStorage.removeItem(k);
    window._openaiKey = v || '';
  }
};

// perubahan di perangkat ini yang belum sempat terkirim ke database (mis. saat offline)
function getPending() {
  try { return JSON.parse(localStorage.getItem(userStorageKey('xdape_pending_doc')) || '[]'); } catch(e) { return []; }
}
function setPending(field, on) {
  const list = getPending().filter(x => x !== field);
  if (on) list.push(field);
  const k = userStorageKey('xdape_pending_doc');
  try { if (list.length) localStorage.setItem(k, JSON.stringify(list)); else localStorage.removeItem(k); } catch(e) {}
}

let _userDoc = null, _userDocFor = null;   // salinan data akun dari server (cache di memori)

async function getUserDoc(force) {
  if (!window._userId || !window._userGetDoc) return null;
  if (_userDocFor !== window._userId) { _userDoc = null; _userDocFor = window._userId; }
  if (_userDoc && !force) return _userDoc;
  try { _userDoc = await window._userGetDoc(); return _userDoc; }
  catch(e) { return force ? null : _userDoc; }
}

async function setUserField(field, value) {
  if (!window._userId || !window._userSetDoc) return false;
  try { _userDoc = await window._userSetDoc({ [field]: value }); _userDocFor = window._userId; return true; }
  catch(e) { return false; }
}

// Dipanggil sekali setiap app dibuka (setelah login):
//  - ada perubahan lokal yang belum terkirim  -> kirim ke database
//  - database sudah punya nilainya            -> ambil ke perangkat ini (perangkat baru langsung terisi)
//  - database kosong tapi perangkat punya     -> simpan ke database
async function syncUserSecrets() {
  const doc = await getUserDoc(true);
  if (!doc) return;                       // offline / server bermasalah: pakai data di perangkat
  const pending = getPending();
  for (const f of SYNC_FIELDS) {
    const local = localField.get(f), server = doc[f] || '';
    if (pending.includes(f) && local !== server) {
      if (await setUserField(f, local || null)) setPending(f, false);
    } else if (server) {
      if (local !== server) localField.set(f, server);
      setPending(f, false);
    } else if (local) {
      await setUserField(f, local);
    }
  }
}

// ─── DATE HELPERS ──────────────────────────────────────────────────────────
function localDateStr(d) {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, year:'numeric', month:'2-digit', day:'2-digit'
    }).formatToParts(d);
    const get = type => parts.find(p=>p.type===type).value;
    return get('year') + '-' + get('month') + '-' + get('day');
  } catch(e) {
    return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  }
}
function todayStr() { return localDateStr(new Date()); }
// Catatan dimulai tahun 2026: tanggal sebelum itu tidak bisa dipilih di mana pun.
// Hanya lebih awal kalau memang sudah ada transaksinya, supaya tetap bisa dibuka dan diperbaiki.
function dateMin() {
  let m = '2026-01-01';
  (state.transactions || []).forEach(t => { if(t && /^\d{4}-\d\d-\d\d/.test(t.date || '') && t.date < m) m = t.date.slice(0, 8) + '01'; });
  return m;
}
function dateTooOld(d) {
  if(!d || d >= dateMin()) return false;
  showToast('Tanggal paling awal ' + fmtTanggal(dateMin()));
  return true;
}
['pointerdown', 'focusin'].forEach(ev => document.addEventListener(ev, e => {
  if(e.target && e.target.type === 'date') e.target.min = dateMin();
}, true));

const BULAN_PENDEK  = ['','Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const BULAN_PANJANG = ['','Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];

// ─── FORMAT INPUT ──────────────────────────────────────────────────────────
function fmtInput(el) {
  const raw = el.value.replace(/\./g,'').replace(/[^0-9]/g,'');
  const num  = parseInt(raw) || 0;
  el.value   = num > 0 ? num.toLocaleString('id-ID') : '';
  el.dataset.raw = num;
  return num;
}
function getRaw(id) {
  const el = document.getElementById(id);
  if(!el) return 0;
  return parseInt((el.dataset.raw) || el.value.replace(/\./g,'').replace(/[^0-9]/g,'')) || 0;
}

// ─── STORAGE (per user) ────────────────────────────────────────────────────
function userStorageKey(key) {
  const uid = window._userId || 'default';
  return key + '_' + uid;
}

const SK = 'mm_pro_v2', PK = 'mm_pin', HK = 'mm_hide_bal';

// ─── KATEGORI (satu sumber untuk semua daftar, warna, export & scan) ──────────
// [ikon, nama, warna]. Nama lama dipertahankan (Transport, Hiburan, Rumah, Keuangan / Finansial, Lainnya)
// supaya transaksi & budget yang sudah ada tetap cocok.
const CATS = {
  expense: [
    ['🍔','Makanan','#f87171'], ['☕','Minuman','#fb923c'], ['🛵','Transport','#facc15'],
    ['🛒','Belanja','#2dd4bf'], ['💊','Kesehatan','#34d399'], ['🏋️','Olahraga','#3b82f6'], ['💈','Perawatan Diri','#c084fc'],
    ['🎮','Hiburan','#f472b6'], ['📱','Digital & Subscription','#38bdf8'], ['📚','Pendidikan','#fbbf24'],
    ['🏠','Rumah','#4ade80'], ['💡','Tagihan & Utilitas','#a3e635'],
    ['💰','Keuangan / Finansial','#6366f1'], ['✈️','Perjalanan & Liburan','#22d3ee'], ['👨‍👩‍👧','Keluarga','#fb7185'],
    ['💸','Lainnya','#e879f9']
  ],
  income: [
    ['💼','Gaji','#a78bfa'], ['⏱️','Lembur','#8b5cf6'], ['🎁','Bonus & Tunjangan','#f59e0b'],
    ['💻','Freelance & Proyek','#06b6d4'], ['🏪','Bisnis & Usaha','#10b981'],
    ['🎉','Hadiah & Pemberian','#ec4899'], ['💵','Pendapatan Lainnya','#84cc16']
  ],
  // Hanya tampil kalau "Fitur Investasi" dinyalakan di Pengaturan. Data lama tidak dihapus.
  invest: [
    ['🏦','Tabungan','#0ea5e9'], ['🛡️','Dana Darurat','#14b8a6'], ['📊','Investasi','#6366f1'],
    ['🥇','Emas','#eab308'], ['🎯','Tabungan Tujuan','#f43f5e'], ['🏛️','Deposito','#64748b'],
    ['📈','Hasil Investasi','#22c55e']
  ]
};
const catVal = c => c[0] + ' ' + c[1];
const CAT_HEX = {};
Object.values(CATS).forEach(g => g.forEach(c => { CAT_HEX[catVal(c)] = c[2]; }));
CAT_HEX['🔧 Perawatan Kendaraan'] = '#94a3b8';
CAT_HEX['🪙 Pendapatan Lainnya'] = '#84cc16';   // nama lama: transaksi lama tetap berwarna
const CAT_HEX_XL = {};
Object.keys(CAT_HEX).forEach(k => { CAT_HEX_XL[k] = CAT_HEX[k].slice(1).toUpperCase(); });
const VEHICLE_CAT = 'Transport';            // kolom servis (ganti oli + KM) muncul saat kategori ini dipilih
const VEHICLE_CAT_OLD = 'Perawatan Kendaraan'; // nama lama, supaya catatan lama tetap terbaca
const VEHICLE_SERVICES = ['Ganti Oli','Servis Rutin','Ganti Ban','Ganti Aki','Rem','Rantai / V-Belt','Cuci','Pajak / STNK','Lainnya'];
const DIGITAL_CAT = 'Digital & Subscription';   // kolom "jenis layanan" (tanpa KM) muncul saat kategori ini dipilih
const DIGITAL_GROUPS = [
  ['Pulsa & Internet', ['Isi Pulsa','Paket Data / Kuota','Paket Telepon & SMS','Kartu Perdana / SIM','Voucher Data']],
  ['Streaming Video', ['YouTube Premium','Netflix','Disney+ Hotstar','Vidio','WeTV','iQIYI','Prime Video','HBO Max','Viu','Streaming Video Lainnya']],
  ['Musik & Audio', ['Spotify','YouTube Music','Apple Music','Joox','Podcast / Audiobook']],
  ['Cloud & Penyimpanan', ['Google One','iCloud','Dropbox','OneDrive']],
  ['AI & Produktivitas', ['ChatGPT','Claude','Gemini','Copilot','Canva','Notion','Microsoft 365','Adobe','CapCut Pro','Aplikasi Produktivitas Lain']],
  ['Game', ['Top Up Game','Steam / Epic','PlayStation / Xbox / Nintendo','Game Pass / PS Plus','Voucher Google Play / App Store','In-App Purchase']],
  ['Sosial & Bacaan', ['Telegram Premium','X Premium','LinkedIn Premium','E-Book / Kindle','Berita / Majalah Digital']],
  ['Keamanan & Teknis', ['VPN','Antivirus','Password Manager','Domain','Hosting / VPS']],
  ['Lainnya', ['Langganan Lainnya','Aplikasi Berbayar','Donasi / Support Kreator']]
];
const INV_KEY = 'mm_invest_on';
let investOn = false;

function catOptionsHTML(current) {
  const group = (label, list) => '<optgroup label="' + label + '">' +
    list.map(c => '<option value="' + _esc(catVal(c)) + '">' + _esc(catVal(c)) + '</option>').join('') + '</optgroup>';
  let html = group('Pengeluaran', CATS.expense) + group('Pemasukan', CATS.income);
  if (investOn) html += group('Tabungan & Investasi', CATS.invest);
  // kategori lama / kategori investasi yang sedang disembunyikan tetap muncul saat edit transaksi lamanya
  if (current && !html.includes('value="' + _esc(current) + '"')) {
    html = '<option value="' + _esc(current) + '">' + _esc(current) + '</option>' + html;
  }
  return html;
}
function fillCatSelect(id, keep) {
  const el = document.getElementById(id);
  if (!el) return;
  const cur = keep === false ? '' : (keep || el.value);
  el.innerHTML = catOptionsHTML(cur);
  if (cur) el.value = cur;
  el._syncPicker?.();
}

// ── Pencarian kategori: ketik langsung, tanpa dropdown bawaan browser ──
const CAT_KEYWORDS = {
  'Makanan':'makan nasi lauk warung resto restoran bakso sarapan mie ayam jajan snack',
  'Minuman':'kopi teh es jus susu boba minum air galon',
  'Transport':'bensin bbm pertalite ojek grab gojek parkir tol angkot bus kereta transportasi oli ganti oli servis service ban aki rem bengkel motor mobil kendaraan cuci',
  'Belanja':'belanja baju sepatu tas online shopee tokopedia market indomaret alfamart',
  'Kesehatan':'obat dokter apotek rs rumah sakit klinik vitamin bpjs',
  'Olahraga':'olahraga gym fitness gim futsal badminton bulutangkis renang lari jogging gowes voli basket bola tenis padel lapangan raket yoga senam',
  'Perawatan Diri':'salon cukur barber skincare sabun shampo kosmetik spa',
  'Hiburan':'nonton bioskop game film konser rekreasi',
  'Digital & Subscription':'netflix spotify youtube pulsa kuota internet langganan paket data aplikasi digital subscription premium streaming disney hotstar vidio wetv iqiyi prime video hbo viu musik joox apple music icloud google one dropbox cloud chatgpt claude gemini ai canva notion adobe capcut microsoft office game topup top up diamond voucher steam playstation psn xbox nintendo google play app store vpn antivirus domain hosting vps ebook kindle gramedia telegram',
  'Pendidikan':'sekolah spp kursus buku kuliah les seminar',
  'Rumah':'sewa kontrakan kos kost perabot furniture renovasi tempat tinggal',
  'Tagihan & Utilitas':'listrik air pln pdam wifi indihome gas token tagihan',
  'Keuangan / Finansial':'cicilan pajak admin bunga bank asuransi denda finansial',
  'Perjalanan & Liburan':'tiket hotel wisata liburan travel pesawat penginapan',
  'Keluarga':'anak istri suami orang tua ortu adik kakak keluarga',
  'Lainnya':'lain lainnya misc',
  'Gaji':'gaji upah salary',
  'Lembur':'lembur overtime',
  'Bonus & Tunjangan':'bonus thr tunjangan insentif',
  'Freelance & Proyek':'freelance proyek project borongan',
  'Bisnis & Usaha':'jualan usaha dagang bisnis omzet',
  'Hadiah & Pemberian':'hadiah kado angpao pemberian',
  'Pendapatan Lainnya':'pendapatan lain',
  'Tabungan':'tabung nabung',
  'Dana Darurat':'darurat',
  'Investasi':'saham reksadana reksa obligasi crypto kripto',
  'Emas':'emas antam logam mulia gold',
  'Tabungan Tujuan':'target tujuan goals',
  'Deposito':'deposito berjangka',
  'Hasil Investasi':'dividen profit bunga hasil cuan'
};
const _plain = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}\s&/]/gu, ' ').replace(/\s+/g, ' ').trim();
function catSearchRank(opt, q) {
  const name = _plain(opt.value);
  const kw = _plain(CAT_KEYWORDS[opt.value.replace(/^\S+\s+/, '')] || '');
  if (!q) return 0;
  if (name.split(' ').some(w => w.startsWith(q)) && name.indexOf(q) <= 2) return 1;
  if (name.includes(q)) return 2;
  if (kw.split(' ').some(w => w.startsWith(q))) return 3;
  if (kw.includes(q)) return 4;
  return -1;
}
function enhanceCatPicker(id) {
  const sel = document.getElementById(id);
  if (!sel || sel.dataset.picker) return;
  sel.dataset.picker = '1';
  sel.style.display = 'none';
  const wrap = document.createElement('div');
  wrap.className = 'cat-picker';
  const inp = document.createElement('input');
  inp.type = 'text'; inp.className = 'form-input cat-picker-input';
  inp.autocomplete = 'off'; inp.autocapitalize = 'off'; inp.spellcheck = false;
  inp.setAttribute('enterkeyhint', 'done');
  inp.setAttribute('inputmode', 'none');   // ketuk pertama: hanya buka daftar (keyboard HP tidak muncul)
  inp.placeholder = 'Ketik untuk cari kategori…';
  const list = document.createElement('div');
  list.className = 'cat-list'; list.style.display = 'none';
  wrap.append(inp, list);
  sel.insertAdjacentElement('afterend', wrap);

  let items = [], active = 0, armed = false, switching = false;
  const show = () => { inp.value = sel.value || ''; };
  const close = () => { list.style.display = 'none'; inp.setAttribute('inputmode', 'none'); armed = false; show(); };
  const pick = v => {
    sel.value = v;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    inp.blur(); close();
  };
  const render = () => {
    const q = _plain(inp.dataset.q || '');
    const opts = [...sel.options];
    let html = '', n = 0; items = [];
    const addItem = o => { items.push(o.value); html += '<div class="cat-item' + (o.value === sel.value ? ' sel' : '') + '" data-i="' + (n++) + '">' + _esc(o.value) + '</div>'; };
    if (q) {
      opts.map(o => [catSearchRank(o, q), o]).filter(x => x[0] >= 0)
        .sort((x, y) => x[0] - y[0]).forEach(x => addItem(x[1]));
      if (!items.length) html = '<div class="cat-empty">Kategori tidak ditemukan</div>';
    } else {
      if (inp.getAttribute('inputmode') === 'none') html += '<div class="cat-hint">Ketuk kolom di atas sekali lagi untuk mengetik &amp; mencari</div>';
      [...sel.children].forEach(ch => {
        if (ch.tagName === 'OPTGROUP') { html += '<div class="cat-grp">' + _esc(ch.label) + '</div>'; [...ch.children].forEach(addItem); }
        else addItem(ch);
      });
    }
    list.innerHTML = html; active = 0;
    mark();
  };
  const mark = () => {
    [...list.querySelectorAll('.cat-item')].forEach((el, i) => el.classList.toggle('active', !!inp.dataset.q && i === active));
  };
  const open = () => {
    inp.dataset.q = ''; render(); list.style.display = '';
    list.scrollTop = 0;
    const cur = list.querySelector('.cat-item.sel'); if (cur) list.scrollTop = Math.max(0, cur.offsetTop - list.offsetTop - 70);
  };
  // Daftar dibuat selega mungkin: kolom dinaikkan ke dekat atas jendela, tinggi daftar mengisi sisa layar (di atas keyboard HP)
  const fit = () => {
    if (list.style.display === 'none') return;
    const vv = window.visualViewport, vh = vv ? vv.height : window.innerHeight, top0 = vv ? vv.offsetTop : 0;
    const scroller = wrap.closest('.modal');
    if (scroller) {
      const r = wrap.getBoundingClientRect(), sr = scroller.getBoundingClientRect();
      const want = Math.max(top0, sr.top) + 10;
      scroller.scrollTop += r.top - want;
    } else wrap.scrollIntoView({ block: 'start' });
    const room = top0 + vh - inp.getBoundingClientRect().bottom - 14;
    list.style.maxHeight = Math.max(220, Math.min(room, 560)) + 'px';
  };
  inp.addEventListener('focus', () => { inp.select(); open(); fit(); setTimeout(fit, 120); setTimeout(fit, 380); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', () => { if (document.activeElement === inp) fit(); });
  // ketuk kedua pada kolom yang sama = mau mengetik: baru tampilkan keyboard
  inp.addEventListener('mousedown', () => { armed = document.activeElement === inp && inp.getAttribute('inputmode') === 'none'; }, true);
  inp.addEventListener('click', () => {
    if (!armed) return;            // ketukan pertama (yang memfokuskan kolom) tidak memunculkan keyboard
    armed = false;
    switching = true;
    inp.setAttribute('inputmode', 'text');
    inp.blur(); inp.focus();
    setTimeout(() => { switching = false; fit(); }, 300);
  });
  inp.addEventListener('input', () => { inp.dataset.q = inp.value; render(); list.scrollTop = 0; });
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(active + 1, items.length - 1); mark(); list.querySelector('.cat-item.active')?.scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(active - 1, 0); mark(); list.querySelector('.cat-item.active')?.scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter') { e.preventDefault(); if (items.length) pick(items[inp.dataset.q ? active : Math.max(0, items.indexOf(sel.value))]); }
    else if (e.key === 'Escape') { inp.blur(); close(); }
  });
  inp.addEventListener('blur', () => { if (switching) return; setTimeout(close, 120); });
  list.addEventListener('mousedown', e => e.preventDefault());   // jaga fokus input saat memilih
  list.addEventListener('click', e => { const it = e.target.closest('.cat-item'); if (it) pick(items[+it.dataset.i]); });

  // sinkron kalau kode lain mengisi select.value / mengganti isi opsi
  const nativeVal = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  Object.defineProperty(sel, 'value', {
    configurable: true,
    get() { return nativeVal.get.call(this); },
    set(v) { nativeVal.set.call(this, v); if (document.activeElement !== inp) show(); }
  });
  sel.addEventListener('change', () => { if (document.activeElement !== inp) show(); });
  sel._syncPicker = show;
  show();
}
function populateCatSelects() {
  ['tx-cat','recur-cat','scan-result-cat'].forEach(id => { fillCatSelect(id); enhanceCatPicker(id); document.getElementById(id)?._syncPicker?.(); });
  const t = document.getElementById('toggle-invest');
  if (t) t.classList.toggle('on', investOn);
}
function toggleInvest(el) {
  investOn = !investOn;
  try { localStorage.setItem(userStorageKey(INV_KEY), investOn ? '1' : '0'); } catch(e) {}
  populateCatSelects();
  setTimeout(flushActivity, 3000);
  showToast(investOn ? 'Fitur investasi dinyalakan' : 'Fitur investasi dimatikan');
}

// ── Perawatan kendaraan: jenis servis + kilometer ──
const fmtKm = n => Number(n).toLocaleString('id-ID') + ' km';
function isVehicleCat(cat) { const c = String(cat || ''); return c.includes(VEHICLE_CAT) || c.includes(VEHICLE_CAT_OLD); }
function isDigitalCat(cat) { return String(cat || '').includes(DIGITAL_CAT); }
const svcKind = cat => isVehicleCat(cat) ? 'vehicle' : isDigitalCat(cat) ? 'digital' : '';
function fmtKmInput(el) {
  const n = parseInt(el.value.replace(/\D/g, '')) || 0;
  el.value = n > 0 ? n.toLocaleString('id-ID') : '';
  el.dataset.raw = n;
  updateKmHint();
}
function getVehicleFields(cat) {
  const kind = svcKind(cat);
  if (!kind) return {};
  const svc = document.getElementById('tx-svc')?.value || '';
  if (!svc) return {};                       // bensin, parkir, dll: tidak ada catatan jenis
  const o = { svc };
  if (kind === 'vehicle') {
    const km = parseInt(document.getElementById('tx-km')?.dataset.raw) || 0;
    if (km > 0) o.km = km;
  }
  return o;
}
// isi pilihan "jenis" sesuai kategori yang dipilih (servis kendaraan / layanan digital)
function fillSvcOptions(kind) {
  const sel = document.getElementById('tx-svc'), lab = document.getElementById('tx-svc-label');
  if (!sel) return;
  if (kind === 'digital') {
    sel.innerHTML = '<option value="">Pilih jenis layanan (opsional)</option>' +
      DIGITAL_GROUPS.map(g => '<optgroup label="' + _esc(g[0]) + '">' + g[1].map(x => '<option>' + _esc(x) + '</option>').join('') + '</optgroup>').join('');
    if (lab) lab.innerHTML = '📱 Jenis layanan <span style="font-weight:400;text-transform:none;letter-spacing:0;">(pulsa, paket data, langganan, dll)</span>';
  } else {
    sel.innerHTML = '<option value="">Bukan servis (bensin, parkir, dll)</option>' + VEHICLE_SERVICES.map(x => '<option>' + _esc(x) + '</option>').join('');
    if (lab) lab.innerHTML = '🔧 Servis kendaraan <span style="font-weight:400;text-transform:none;letter-spacing:0;">(isi kalau ganti oli, dll)</span>';
  }
}
function onTxCatChange(want) {
  const box = document.getElementById('tx-vehicle'), sel = document.getElementById('tx-svc');
  if (!box || !sel) return;
  const kind = svcKind(document.getElementById('tx-cat')?.value);
  box.style.display = kind ? '' : 'none';
  if (kind && box.dataset.kind !== kind) { fillSvcOptions(kind); box.dataset.kind = kind; }
  if (!kind) box.dataset.kind = '';
  if (typeof want === 'string') {
    if (want && !Array.from(sel.options).some(o => o.value === want)) sel.add(new Option(want, want));   // jenis lama yang sudah tidak ada di daftar
    sel.value = want;
  }
  updateKmHint();
}
function resetVehicleFields(tx) {
  const km = document.getElementById('tx-km');
  if (km) { km.value = tx && tx.km ? Number(tx.km).toLocaleString('id-ID') : ''; km.dataset.raw = tx && tx.km ? tx.km : 0; }
  const box = document.getElementById('tx-vehicle');
  if (box) box.dataset.kind = '';
  onTxCatChange((tx && tx.svc) || '');
}
// Servis jenis yang sama sebelumnya (lebih awal dari transaksi yang sedang diedit)
function lastServiceOf(svc, excludeId) {
  return state.transactions
    .filter(t => t && t.km > 0 && isVehicleCat(t.cat) && (t.svc || '') === svc && String(t.id) !== String(excludeId || ''))
    .sort((x, y) => y.km - x.km)[0] || null;
}
function updateKmHint() {
  const el = document.getElementById('tx-km-hint');
  if (!el) return;
  const kind = svcKind(document.getElementById('tx-cat')?.value);
  const svc = document.getElementById('tx-svc')?.value || '';
  const kmEl = document.getElementById('tx-km');
  if (kmEl) kmEl.style.display = kind === 'vehicle' && svc ? '' : 'none';
  if (!svc) { el.textContent = ''; return; }
  if (kind === 'digital') {          // pembayaran terakhir untuk layanan yang sama
    const last = state.transactions.filter(t => t && isDigitalCat(t.cat) && t.svc === svc && String(t.id) !== String(editingTxId || ''))
      .sort((x, y) => (y.date || '').localeCompare(x.date || ''))[0];
    el.textContent = last ? svc + ' terakhir dibayar ' + (last.date ? fmtTanggal(last.date) : '') + ' · ' + fmt(Number(last.amount) || 0) : 'Belum ada catatan ' + svc + ' sebelumnya.';
    return;
  }
  const km = parseInt(kmEl?.dataset.raw) || 0;
  const last = lastServiceOf(svc, editingTxId);
  if (!last) { el.textContent = 'Belum ada catatan ' + svc.toLowerCase() + ' sebelumnya.'; return; }
  let s = svc + ' terakhir di ' + fmtKm(last.km) + (last.date ? ' (' + fmtTanggal(last.date) + ')' : '');
  if (km > 0) s += km >= last.km ? ' · selisih +' + fmtKm(km - last.km) : ' · ⚠️ lebih kecil dari catatan sebelumnya';
  el.textContent = s;
}


const WAL_MAIN = 'utama';     // id dompet utama, sama di aplikasi dan server
let state = {
  transactions: [],
  budgets: [
    { name:'Makanan',   icon:'🍔', limit:1500000, color:'#f97316' },
    { name:'Minuman',   icon:'☕', limit:300000,  color:'#06b6d4' },
    { name:'Transport', icon:'🛵', limit:500000,  color:'#3b82f6' },
    { name:'Belanja',   icon:'🛒', limit:800000,  color:'#ec4899' },
    { name:'Hiburan',   icon:'🎮', limit:300000,  color:'#a855f7' },
    { name:'Digital & Subscription', icon:'📱', limit:200000,  color:'#0ea5e9' },
    { name:'Kesehatan', icon:'💊', limit:400000,  color:'#10b981' },
    { name:'Keuangan / Finansial', icon:'💰', limit:500000,  color:'#6366f1' },
  ],
  goals: [],
  recurring: [],
  wallets: [],     // daftar dompet; yang pertama = dompet utama dan membawa tanda nyala (on)
  moves: []        // pindah uang antar dompet: bukan pemasukan maupun pengeluaran
};
const _EMPTY_STATE_JSON = JSON.stringify(state);
let _sess = 0, _sessN = 0;                                                   // naik tiap kali data akun dimuat; 0 = belum ada data yang layak disimpan
const _DEFAULT_BUDGETS_JSON = JSON.stringify(state.budgets);   // anggaran bawaan (belum diubah pengguna)

// Setelah keluar atau sebelum datanya dimuat, isi layar masih kosong: jangan sampai tersimpan sebagai data akun.
const save = () => { if (window._userId && !_sess) return; localStorage.setItem(userStorageKey(SK), JSON.stringify(state)); if (typeof dbSchedule === 'function') dbSchedule(); };
const load = () => {
  state = JSON.parse(_EMPTY_STATE_JSON);                         // tanpa sisa data akun sebelumnya
  let d = localStorage.getItem(userStorageKey(SK));
  if (!d) d = localStorage.getItem(SK);
  let parsed = null;
  try { parsed = d ? JSON.parse(d) : null; } catch (e) { console.error('salinan di perangkat rusak, diambil ulang dari database'); }
  if(parsed && typeof parsed === 'object') {
    if(parsed.transactions) {
      const seen = new Set();
      parsed.transactions = parsed.transactions.filter(t => {
        if(!t) return false;
        const key = t.id || (t.desc + '_' + t.date + '_' + t.amount);
        if(seen.has(key)) return false;
        seen.add(key); return true;
      });
    }
    state = {...state, ...parsed};
  }
  for (const k of ['transactions', 'moves', 'goals', 'budgets', 'recurring', 'wallets']) if (!Array.isArray(state[k])) state[k] = [];
  _sess = ++_sessN;
};
window._endData = () => { _sess = 0; };                          // dipanggil auth.js saat sesi berakhir


// ─── LOG AKTIVITAS (siapa, transaksi apa, kapan) ───────────────────────────
// Dicatat ke database (Neon) lewat /api/activity. Kalau sedang offline, antre dulu di perangkat
// lalu dikirim otomatis begitu online lagi. Login/logout dicatat langsung oleh server.
// ─── DATABASE (Neon) = DATA UTAMA ────────────────────────────────────────────────
// Transaksi + tabungan/anggaran/transaksi rutin disimpan di Neon (lewat /api/data). Aplikasi tetap menyimpan
// salinan di perangkat (cepat & bisa offline) dan mengirim perubahan otomatis.
const DB_KEY = 'xdape_dbsync';
const DB_META = ['goals', 'budgets', 'recurring', 'wallets'];
let _dbState = null, _dbP = Promise.resolve(), _dbTimer = null, _dbIntervalSet = false;
const dbStatus = { state: 'idle', err: '', warn: '', stuck: 0 };

function dbSt() {
  if (!_dbState) {
    try { _dbState = JSON.parse(localStorage.getItem(userStorageKey(DB_KEY)) || 'null'); } catch (e) {}
    if (!_dbState || typeof _dbState !== 'object') _dbState = { cursor: 0, txh: null, mh: {}, last: null };
    if (!_dbState.mh) _dbState.mh = {};
  }
  return _dbState;
}
const dbReset = () => { _dbState = null; dbStatus.state = 'idle'; dbStatus.err = ''; dbStatus.warn = ''; dbStatus.stuck = 0; };
function dbSaveSt() { try { localStorage.setItem(userStorageKey(DB_KEY), JSON.stringify(_dbState)); } catch (e) {} }
// dua hash 32-bit digabung: cukup untuk mengenali perubahan data
function dbHash(str) {
  let a = 5381, b = 0;
  for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); a = ((a << 5) + a + c) | 0; b = (Math.imul(b, 31) + c) | 0; }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36) + str.length.toString(36);
}
const _dbClean = (v, n) => (v == null ? '' : String(v)).replace(/\u0000/g, '').slice(0, n);
function dbPayload(t) {      // bentuk tetap yang dikirim/diterima server (tanpa field khusus perangkat seperti "synced")
  const km = Math.round(Number(t.km));
  const move = t.type === 'transfer';
  const p = {
    id: _dbClean(t.id, 64), type: move ? 'transfer' : t.type === 'income' ? 'income' : 'expense',
    desc: _dbClean(t.desc, 1000), cat: _dbClean(t.cat, 60), icon: _dbClean(t.icon, 16),
    amount: Math.round(Number(t.amount) || 0), date: String(t.date || ''),
    time: /^\d{2}:\d{2}/.test(String(t.time || '')) ? String(t.time).slice(0, 5) : '',
    km: km > 0 && km <= 9999999 ? km : 0, svc: _dbClean(t.svc, 40)
  };
  // hanya ditulis kalau ada, supaya transaksi lama tetap dikenali sama
  if (t.wallet && (move || t.wallet !== WAL_MAIN)) p.wallet = _dbClean(t.wallet, 40);
  if (move) p.wallet2 = _dbClean(t.wallet2, 40);
  return p;
}
function dbValid(p) {
  if (!p.id || p.amount < 0 || p.amount > 1e13 || !/^\d{4}-\d{2}-\d{2}$/.test(p.date)) return false;
  try { return new Date(p.date + 'T00:00:00Z').toISOString().slice(0, 10) === p.date; } catch (e) { return false; }
}
const dbTxHash = t => dbHash(JSON.stringify(dbPayload(t)));
const dbSortTx = arr => arr.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.time || '').localeCompare(a.time || ''));
const dbPristine = k => k === 'budgets' ? JSON.stringify(state.budgets) === _DEFAULT_BUDGETS_JSON : !(state[k] && state[k].length);
const dbMetaHash = k => dbHash(JSON.stringify(state[k] || []));

// Rapikan data lama supaya layak disimpan: id wajib ada, tanggal wajib valid
// 🪙 (Unicode 13) tidak tampil di Windows/HP lama -> diganti 💵. Berlaku juga untuk data yang sudah tersimpan.
const LEGACY_CAT = { '🪙 Pendapatan Lainnya': '💵 Pendapatan Lainnya' };
function fixLegacyCats() {
  let ch = false;
  const fix = o => {
    if (!o) return;
    if (LEGACY_CAT[o.cat]) { o.cat = LEGACY_CAT[o.cat]; ch = true; }
    if (o.icon === '🪙') { o.icon = '💵'; ch = true; }
  };
  (state.transactions || []).forEach(fix);
  (state.recurring || []).forEach(fix);
  return ch;
}
function dbNormalize() {
  let ch = fixLegacyCats();
  for (const t of state.transactions) {
    if (!t) continue;
    if (t.id == null || t.id === '') { t.id = crypto.randomUUID ? crypto.randomUUID() : Date.now() + '_' + Math.random(); ch = true; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(t.date || ''))) { t.date = sanitizeDate(t.date); ch = true; }
  }
  return ch;
}
const dbAll = () => state.transactions.concat(state.moves || []);     // disimpan dan dikirim lewat jalur yang sama
// Bandingkan isi perangkat dengan yang terakhir diterima server: apa yang harus dikirim / dihapus
function dbDiff() {
  const st = dbSt(), txh = st.txh || {}, put = [], seen = new Set();
  const norm = dbNormalize();
  for (const t of dbAll()) {
    if (!t) continue;
    const p = dbPayload(t);
    if (!dbValid(p)) continue;
    seen.add(p.id);
    const h = dbHash(JSON.stringify(p));
    if (txh[p.id] !== h) { put.push([p, h, t]); if (t.synced !== false) t.synced = false; }
    else if (t.synced !== true) t.synced = true;
  }
  const del = [];
  for (const id in txh) if (!seen.has(id)) del.push(id);
  return { put, del, norm };
}

// Setelah refresh: hitung ulang tanda "sudah terkirim" dari catatan sinkron terakhir. Tanda yang tersimpan di
// perangkat bisa ketinggalan, sehingga data yang sudah ada di database tampak masih pending.
function dbMarkSynced() {
  const txh = dbSt().txh;
  if (!txh) return;
  for (const t of state.transactions) {
    if (t) t.synced = txh[dbPayload(t).id] === dbTxHash(t);
  }
}
// Angka "Pending" hanya ditampilkan kalau memang ada masalah (offline, sinkron gagal, atau data tidak bisa dikirim),
// bukan selama 1-2 detik pengiriman normal.
function visiblePending() {
  const n = state.transactions.filter(t => t && !t.synced).length;
  return (!navigator.onLine || dbStatus.state === 'error') ? n : Math.min(n, dbStatus.stuck);
}

// ── Tarik perubahan dari server (bertahap: hanya yang berubah sejak sinkron terakhir) ──
async function dbPull() {
  const sess = _sess;
  const st = dbSt(), first = st.txh === null, txh = first ? {} : st.txh;
  const local = new Map();
  dbAll().forEach(t => { if (t) local.set(String(t.id), t); });
  let after = first || !st.w ? 0 : (st.cursor || 0)      // perangkat dari versi sebelum ada dompet: ambil ulang sekali
    , more = true, meta = null, touched = false;
  while (more) {
    const d = await window._authApi('data?w=1&after=' + after + '&limit=500');
    if (!window._userId || sess !== _sess) throw new Error('logout');
    for (const it of d.items) {
      const id = String(it.id), lt = local.get(id);
      // perubahan di perangkat ini yang belum terkirim menang (kecuali perangkat ini baru pertama kali sinkron)
      const pend = lt && !first && txh[id] !== dbTxHash(lt);
      if (it.deleted) {
        if (lt && !pend) { local.delete(id); touched = true; }       // dihapus di perangkat lain
        if (!pend) delete txh[id];
        continue;
      }
      const p = dbPayload(it), h = dbHash(JSON.stringify(p));
      if (lt) {
        if (pend) continue;
        if (dbTxHash(lt) !== h) {
          Object.assign(lt, { type: p.type, desc: p.desc, cat: p.cat, icon: p.icon, amount: p.amount, date: p.date, time: p.time });
          if (p.km) lt.km = p.km; else delete lt.km;
          if (p.svc) lt.svc = p.svc; else delete lt.svc;
          if (p.wallet) lt.wallet = p.wallet; else delete lt.wallet;
          if (p.wallet2) lt.wallet2 = p.wallet2; else delete lt.wallet2;
          touched = true;
        }
        lt.synced = true; txh[id] = h;
      } else if (!first && txh[id] !== undefined) {
        /* pernah ada lalu dihapus di perangkat ini: penghapusan menunggu dikirim */
      } else {
        const nt = { id, type: p.type, desc: p.desc, cat: p.cat, icon: p.icon, amount: p.amount, date: p.date, time: p.time, synced: true };
        if (p.km) nt.km = p.km;
        if (p.svc) nt.svc = p.svc;
        if (p.wallet) nt.wallet = p.wallet;
        if (p.wallet2) nt.wallet2 = p.wallet2;
        local.set(id, nt); txh[id] = h; touched = true;
      }
    }
    after = d.rev; more = d.hasMore;
    if (!more) meta = d.meta;
  }
  if (touched) dbSplit([...local.values()]);
  let metaTouched = false;
  if (meta) for (const k of DB_META) {
    if (!Array.isArray(meta[k])) continue;                 // server belum punya: nanti dikirim dari sini
    const lh = dbMetaHash(k), sh = dbHash(JSON.stringify(meta[k]));
    if (st.mh[k] === undefined) {                          // perangkat ini belum pernah sinkron
      if (dbPristine(k)) { state[k] = meta[k]; st.mh[k] = sh; metaTouched = true; }   // perangkat baru: ikut server
    } else if ((st.mh[k] === lh || (k === 'wallets' && dbPristine(k))) && sh !== lh) { state[k] = meta[k]; st.mh[k] = sh; metaTouched = true; }
  }
  st.txh = txh; st.cursor = after; st.w = 1; dbSaveSt();
  if (touched || metaTouched) { save(); renderAll(); if (typeof renderBudgets === 'function' && isScreenActive('budget')) renderBudgets(); if (metaTouched && typeof renderGoals === 'function' && isScreenActive('goals')) renderGoals(); if (metaTouched) walSync(); }
}
function dbSplit(all) {
  state.transactions = dbSortTx(all.filter(t => t.type !== 'transfer'));
  state.moves = dbSortTx(all.filter(t => t.type === 'transfer'));
}

// ── Kirim perubahan perangkat ini ke server ──
async function dbFlush() {
  const sess = _sess;
  const st = dbSt();
  if (st.txh === null) return 0;
  const { put, del, norm } = dbDiff();
  if (norm) save();
  const total = Object.keys(st.txh).length;
  let dels = del;
  if (del.length > 20 && del.length > total * 0.5 && !window._dbAllowWipe) {   // jaga-jaga: jangan hapus massal gara-gara data lokal rusak
    dels = [];
    dbStatus.warn = del.length + ' penghapusan ditahan. Kalau ini keliru: Pengaturan → Pulihkan dari Database.';
  } else dbStatus.warn = '';
  if (put.length > 300) showToast('⏳ Memindahkan ' + put.length.toLocaleString('id-ID') + ' transaksi ke database...');
  const metaPut = {}, mh = {};
  DB_META.forEach(k => {
    if (k === 'wallets' && !(state.wallets || []).length) return;   // daftar dompet tidak pernah kosong lagi setelah dipakai: jangan menimpa daftar di server
    mh[k] = dbMetaHash(k); if (st.mh[k] !== mh[k]) metaPut[k] = state[k] || [];
  });
  const hasMeta = Object.keys(metaPut).length > 0;
  // perubahan kecil (kasus umum) = 1 permintaan saja; data besar dipecah per 150 / 500
  const nb = Math.max(Math.ceil(put.length / 150), Math.ceil(dels.length / 500), hasMeta ? 1 : 0);
  for (let i = 0; i < nb; i++) {
    const batch = put.slice(i * 150, i * 150 + 150);
    const b = dels.slice(i * 500, i * 500 + 500);
    const body = {};
    if (batch.length) body.put = batch.map(x => ({ wallet: '', ...x[0] }));     // kosong = dompet utama, harus disebut supaya dompet lama terganti
    if (b.length) body.del = b;
    if (i === nb - 1 && hasMeta) body.meta = metaPut;
    await window._authApi('data', 'POST', body);
    if (!window._userId || sess !== _sess) throw new Error('logout');
    batch.forEach(x => { st.txh[x[0].id] = x[1]; x[2].synced = true; });
    b.forEach(id => delete st.txh[id]);
    if (i === nb - 1 && hasMeta) Object.keys(metaPut).forEach(k => { st.mh[k] = mh[k]; });
    dbSaveSt();
  }
  return put.length;
}

let _dbTries = 0, _dbRetryT = null;
// Perangkat ini belum pernah menerima data dari database: angkanya belum diketahui, jadi jangan ditulis Rp 0
const dbWaiting = () => !!window._userId && !!_sess && dbSt().txh === null && !state.transactions.length;
// Salinan di perangkat hilang padahal dulu sudah pernah sinkron: catatan sinkronnya dibuang supaya semuanya diambil ulang,
// bukan dianggap sudah dihapus oleh pengguna.
function dbCheckCopy() {
  const st = dbSt();
  if (!state.transactions.length && !(state.moves || []).length && st.txh && Object.keys(st.txh).length) { _dbState = { cursor: 0, txh: null, mh: {}, last: null }; dbSaveSt(); }
}
async function dbRun(mode) {
  if (!window._userId || !_sess || !window._authApi || !navigator.onLine) return;
  clearTimeout(_dbRetryT);
  const sess = _sess;
  dbStatus.state = 'syncing'; updateSyncUI('syncing');
  let sent = 0;
  const first = dbWaiting();
  try {
    const st = dbSt();
    if (mode !== 'flush' || st.txh === null) { await dbPull(); walGather(); }
    sent = await dbFlush();
    st.last = new Date().toISOString(); dbSaveSt();
    dbStatus.state = 'ok'; dbStatus.err = ''; _dbTries = 0;
    dbStatus.stuck = state.transactions.filter(t => t && !dbValid(dbPayload(t))).length;
  } catch (e) {
    if (sess !== _sess || (e && e.message === 'logout')) { if (sess === _sess) dbStatus.state = 'idle'; return; }
    dbStatus.state = 'error';
    dbStatus.err = e && e.code === 'network-error' ? (navigator.onLine ? 'server belum menjawab' : 'tidak ada koneksi') : ((e && e.message) || 'gagal');
    // coba lagi sendiri: 2, 5, 10, 20, lalu tiap 40 detik
    if (!e || e.status !== 401) _dbRetryT = setTimeout(() => dbSync('full'), [2, 5, 10, 20, 40][Math.min(_dbTries++, 4)] * 1000);
  }
  if (first) { renderBalance(); renderHomeTx(); }                // tulisan "mengambil data" diganti isi atau sebabnya
  updateSyncUI(dbStatus.state === 'error' ? 'error' : 'online');
  if (sent) { renderHomeTx(); if (isScreenActive('history')) renderHistory(); }   // tanda "pending" ikut hilang
  renderDbStatus();
}
// dijalankan berurutan (tidak pernah dua sinkron bersamaan)
function dbSync(mode) { _dbP = _dbP.then(() => dbRun(mode)).catch(() => {}); return _dbP; }
// setelah ada perubahan: kirim ±1 detik kemudian (digabung kalau banyak perubahan beruntun)
function dbSchedule() {
  if (!window._userId) return;
  clearTimeout(_dbTimer);
  _dbTimer = setTimeout(() => dbSync('flush'), 1200);
}
function dbStart() {
  dbReset();
  try { if (fixLegacyCats()) save(); } catch (e) {}
  if (_dbIntervalSet) return;
  _dbIntervalSet = true;
  setInterval(() => { if (!document.hidden) dbSync('full'); }, 90000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) dbSync('full'); });
}

// Ganti isi perangkat ini dengan isi database (untuk jaga-jaga / perangkat bermasalah)
async function dbRestore() {
  if (!navigator.onLine) { showToast('Tidak ada koneksi internet'); return; }
  if (!await askConfirm({ title: 'Pulihkan dari database?', message: 'Isi di perangkat ini diganti dengan data di database. Perubahan yang belum terkirim dari perangkat ini akan hilang.', okText: 'Pulihkan', cancelText: 'Batal', danger: true })) return;
  showToast('⏳ Mengambil data dari database...');
  _dbP = _dbP.then(async () => {
    try {
      const all = []; let after = 0, more = true, meta = null;
      while (more) {
        const d = await window._authApi('data?w=1&after=' + after + '&limit=1000');
        d.items.forEach(it => { if (!it.deleted) all.push(it); });
        after = d.rev; more = d.hasMore; if (!more) meta = d.meta;
      }
      const st = dbSt(), txh = {};
      dbSplit(all.map(it => { const p = dbPayload(it); txh[p.id] = dbHash(JSON.stringify(p)); return { ...p, ...(p.km ? {} : { km: undefined }), synced: true }; }).map(t => { if (!t.km) delete t.km; if (!t.svc) delete t.svc; return t; }));
      st.mh = {};
      if (meta) DB_META.forEach(k => { if (Array.isArray(meta[k])) { state[k] = meta[k]; st.mh[k] = dbMetaHash(k); } });
      st.txh = txh; st.cursor = after; st.w = 1; st.last = new Date().toISOString(); dbSaveSt();
      save(); renderAll(); if (isScreenActive('budget')) renderBudgets(); if (isScreenActive('goals')) renderGoals(); walSync();
      dbStatus.state = 'ok'; dbStatus.warn = ''; renderDbStatus(); updateSyncUI('online');
      showToast('✓ ' + state.transactions.length.toLocaleString('id-ID') + ' transaksi dipulihkan dari database');
    } catch (e) { showToast('Gagal memulihkan: ' + ((e && e.message) || 'coba lagi')); }
  }).catch(() => {});
  return _dbP;
}

const _fmtWaktu = iso => { try { return new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace('.', ':'); } catch (e) { return ''; } };
function renderDbStatus() {
  const st = dbSt(), pending = visiblePending();
  const el = document.getElementById('db-status-text');
  if (el) {
    let s;
    if (dbStatus.state === 'error') s = 'Belum tersambung: ' + dbStatus.err;
    else if (st.last) s = state.transactions.length.toLocaleString('id-ID') + ' transaksi · sinkron ' + _fmtWaktu(st.last);
    else s = 'Belum pernah sinkron';
    if (pending) s += ' · ' + pending + ' menunggu terkirim';
    if (dbStatus.warn) s += ' · ⚠️ ' + dbStatus.warn;
    el.textContent = s;
  }
}


const ACT_Q_KEY = 'xdape_actq';
const actQueue = () => { try { return JSON.parse(localStorage.getItem(userStorageKey(ACT_Q_KEY)) || '[]'); } catch(e) { return []; } };
const actSaveQ = q => { try { localStorage.setItem(userStorageKey(ACT_Q_KEY), JSON.stringify(q.slice(-500))); } catch(e) {} };
let _actFlushing = false;
function logActivity(kind, tx, note) {
  try {
    if (!tx || !window._userId) return;
    if (!note && tx.wallet && tx.wallet2 === undefined && walOn()) note = 'Dompet: ' + walLabel(tx.wallet);
    const q = actQueue();
    q.push({ ckey: (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '_' + Math.random()), kind, at: new Date().toISOString(),
      txType: tx.type, amount: tx.amount, cat: tx.cat, desc: tx.desc, date: tx.date, txId: String(tx.id), note: note || undefined });
    actSaveQ(q);
    flushActivity();
  } catch(e) {}
}
async function flushActivity() {
  if (_actFlushing || !navigator.onLine || !window._authApi || !window._userId) return;
  _actFlushing = true;
  try {
    for (let guard = 0; guard < 20; guard++) {
      const q = actQueue();
      if (!q.length) break;
      const batch = q.slice(0, 50);
      await window._authApi('activity', 'POST', { events: batch });
      const sent = new Set(batch.map(e => e.ckey));
      actSaveQ(actQueue().filter(e => !sent.has(e.ckey)));
    }
  } catch(e) { /* coba lagi nanti */ }
  finally { _actFlushing = false; }
}
window.addEventListener('online', () => setTimeout(flushActivity, 500));
function txDiffNote(o, n) {
  const d = [];
  if (o.amount !== n.amount) d.push('Jumlah: ' + fmt(o.amount) + ' → ' + fmt(n.amount));
  if (o.type !== n.type) d.push('Jenis: ' + (o.type === 'income' ? 'Pemasukan' : 'Pengeluaran') + ' → ' + (n.type === 'income' ? 'Pemasukan' : 'Pengeluaran'));
  if (o.cat !== n.cat) d.push('Kategori: ' + o.cat + ' → ' + n.cat);
  if (o.desc !== n.desc) d.push('Keterangan: ' + (o.desc || '-') + ' → ' + (n.desc || '-'));
  if (o.date !== n.date) d.push('Tanggal: ' + o.date + ' → ' + n.date);
  if ((o.km || 0) !== (n.km || 0)) d.push('KM: ' + (o.km || '-') + ' → ' + (n.km || '-'));
  if (walOf(o) !== walOf(n)) d.push('Dompet: ' + walName(o.wallet) + ' → ' + walName(n.wallet));
  return d.join(' · ').slice(0, 190) || 'Tanpa perubahan data';
}

// ── tab Log Aktivitas ──
let actFilter = 'all', actBefore = null, actLoading = false, actQuery = '', _actSearchT = null;
function actWhen(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return '';
  const p = n => String(n).padStart(2, '0');
  return fmtTanggal(d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate())) + ' · ' + p(d.getHours()) + ':' + p(d.getMinutes());
}
function actRowHTML(l) {
  const who = l.by ? '<b>' + _esc(l.by) + '</b>' : 'Akun';
  const dev = [l.device, l.ip].filter(Boolean).map(_esc).join(' · ');
  const when = actWhen(l.at);
  if (l.kind.startsWith('tx_')) {
    const chip = { tx_add: 'Ditambah', tx_edit: 'Diubah', tx_delete: 'Dihapus' }[l.kind];
    const inc = l.txType === 'income';
    const amt = l.amount == null || l.amount === 0 && !l.txType ? '' :
      '<div class="act-amt ' + (inc ? 'in' : 'out') + (l.kind === 'tx_delete' ? ' del' : '') + '">' + (inc ? '+' : '−') + fmt(l.amount) + '</div>';
    return '<div class="act-row"><div class="act-main"><div class="act-top"><span class="act-title">' + _esc(l.desc || 'Transaksi') + '</span>' + amt + '</div>' +
      '<div class="act-sub">' + _esc(l.cat || '') + (l.date ? ' · tgl transaksi ' + _esc(fmtTanggal(l.date)) : '') + '</div>' +
      (l.note ? '<div class="act-note">' + _esc(l.note) + '</div>' : '') +
      '<div class="act-meta"><span class="act-chip ' + _esc(l.kind) + '">' + chip + '</span> oleh ' + who + ' · ' + when + (dev ? '<br>' + dev : '') + '</div></div></div>';
  }
  const meta = { login: ['🔐', 'Login berhasil', ''], login_gagal: ['⚠️', 'Login gagal (password salah)', 'bad'],
                 terkunci: ['🔒', 'Akun dikunci sementara', 'bad'], logout: ['🚪', 'Logout', ''] }[l.kind] || ['•', _esc(l.kind), ''];
  return '<div class="act-row"><div class="act-main"><div class="act-top"><span class="act-title ' + meta[2] + '">' + meta[0] + ' ' + meta[1] + '</span></div>' +
    (l.note ? '<div class="act-note">' + _esc(l.note) + '</div>' : '') +
    '<div class="act-meta">' + who + ' · ' + when + (dev ? '<br>' + dev : '') + '</div></div></div>';
}
function setActFilter(f) {
  actFilter = f;
  document.querySelectorAll('#act-tabs .filter-pill').forEach(b => b.classList.toggle('active', b.dataset.f === f));
  loadActivity(true);
}
function onLogSearch() {
  clearTimeout(_actSearchT);
  _actSearchT = setTimeout(() => { actQuery = (document.getElementById('log-search')?.value || '').trim(); loadActivity(true); }, 350);
}
async function openActivityLog() {
  await flushActivity();
  loadActivity(true);
}
async function loadActivity(reset) {
  if (actLoading) { if (reset) setTimeout(() => loadActivity(true), 150); return; }
  const box = document.getElementById('act-list'), more = document.getElementById('act-more'), pend = document.getElementById('act-pending');
  if (!box) return;
  actLoading = true;
  if (reset) { actBefore = null; box.innerHTML = '<div class="act-empty">Memuat…</div>'; more.style.display = 'none'; }
  const nq = actQueue().length;
  pend.style.display = nq ? '' : 'none';
  pend.textContent = nq ? nq + ' catatan menunggu koneksi, akan dikirim otomatis saat online' : '';
  try {
    const d = await window._authApi('activity?filter=' + actFilter + '&limit=30' + (actQuery ? '&q=' + encodeURIComponent(actQuery) : '') + (actBefore ? '&before=' + actBefore : ''));
    if (reset) box.innerHTML = '';
    if (!d.logs.length && reset) box.innerHTML = '<div class="act-empty">' + (actQuery ? 'Tidak ada hasil untuk “' + _esc(actQuery) + '”' : 'Belum ada aktivitas tercatat') + '</div>';
    box.insertAdjacentHTML('beforeend', d.logs.map(actRowHTML).join(''));
    if (d.logs.length) actBefore = d.logs[d.logs.length - 1].id;
    more.style.display = d.hasMore ? '' : 'none';
  } catch(e) {
    let msg = e.code === 'network-error' ? 'Tidak ada koneksi internet' : (e.message || 'Gagal memuat');
    // balasan tanpa JSON = bukan dari kode kita, melainkan dari Vercel (file belum ada / gagal dimuat)
    if (e.noBody && e.status === 404) msg = 'Server log belum ditemukan (404). Pastikan file api/activity.js sudah ada di GitHub, lalu tunggu deploy Vercel selesai.';
    else if (e.noBody && e.status >= 500) msg = 'Server log gagal dimuat (' + e.status + '). Biasanya ada file yang belum diunggah: api/_lib/activitylog.js, atau api/activity.js masih versi lama. Cek Vercel → Deployments → Logs.';
    if (reset) box.innerHTML = '<div class="act-empty">' + _esc(msg) + '</div>';
    else showToast('Gagal memuat');
  } finally { actLoading = false; }
}

// ─── AUTH ──────────────────────────────────────────────────────────────────
function openChangeAccount() {
  document.getElementById('acc-user').value    = window._userName || '';
  document.getElementById('acc-current').value = '';
  document.getElementById('acc-new').value     = '';
  document.getElementById('acc-confirm').value = '';
  document.getElementById('acc-error').textContent = '';
  document.getElementById('acc-overlay').classList.add('open');
  setTimeout(() => autoFocus(document.getElementById('acc-user')), 300);
}

async function saveChangeAccount() {
  const current  = window._userName || '';
  const username = (document.getElementById('acc-user').value || '').trim().toLowerCase();
  const curPass  = document.getElementById('acc-current').value;
  const newPass  = document.getElementById('acc-new').value;
  const confirm  = document.getElementById('acc-confirm').value;
  const errEl    = document.getElementById('acc-error');
  errEl.textContent = '';

  const nameChanged = username !== current;
  const passChanged = newPass !== '';
  if(nameChanged && !/^[a-z0-9][a-z0-9._-]{2,31}$/.test(username)) { errEl.textContent = 'Username 3–32 karakter: huruf kecil, angka, titik, strip, atau garis bawah'; return; }
  if(passChanged && newPass.length < 10) { errEl.textContent = 'Password baru minimal 10 karakter'; return; }
  if(passChanged && newPass !== confirm) { errEl.textContent = 'Konfirmasi password tidak cocok'; return; }
  if(!nameChanged && !passChanged)       { errEl.textContent = 'Tidak ada yang diubah'; return; }
  if(!curPass)                           { errEl.textContent = 'Isi password saat ini'; return; }

  try {
    const d = await window._authChangeAccount({
      currentPassword: curPass,
      username: nameChanged ? username : undefined,
      newPassword: passChanged ? newPass : undefined
    });
    document.getElementById('acc-overlay').classList.remove('open');
    updateUserInfo();
    showToast(nameChanged && passChanged ? '✓ Username dan password diubah'
            : nameChanged ? '✓ Username diubah menjadi ' + d.user.username
            : '✓ Password berhasil diubah');
  } catch(e) {
    errEl.textContent = e.code === 'network-error' ? 'Tidak ada koneksi internet' : (e.message || 'Gagal menyimpan perubahan');
  }
}

// ─── DAFTAR AKUN (akun utama saja) ─────────────────────────────────────────
// Tombolnya hanya disembunyikan di sini; yang menjaga datanya adalah server (api/admin.js).
let _accounts = null;
function setAdmin(on) { document.body.classList.toggle('admin', on); }
async function checkAdmin() {
  const uid = window._userId;
  try {
    const d = await window._authApi('admin?cek=1');
    if (window._userId !== uid) return;
    localStorage.setItem(userStorageKey('xdape_admin'), d.admin ? '1' : '0');
    setAdmin(d.admin);
  } catch(e) {}
}
async function loadAccounts() {
  const list = document.getElementById('akun-list');
  if (!_accounts) list.innerHTML = '<div class="act-empty">Memuat…</div>';
  try { _accounts = await window._authApi('admin'); paintAccounts(); }
  catch(e) { if (window._userId) list.innerHTML = '<div class="act-empty">' + _esc(e.message || 'Gagal memuat') + '</div>'; }
}
function paintAccounts() {
  if (!_accounts) return;
  const { signup: s, users } = _accounts;
  document.getElementById('akun-kode').innerHTML =
    '<div class="akun-lbl">' + (s.open ? 'Kode undangan' : 'Pendaftaran sedang ditutup') + '</div>' +
    '<div class="akun-besar' + (s.open ? '' : ' mati') + '">' + _esc(s.code) + '</div>' +
    '<div class="akun-lbl">' + s.used + ' dari ' + s.max + ' orang sudah daftar</div>' +
    '<div class="akun-bar"><i style="width:' + Math.min(100, s.used / s.max * 100) + '%"></i></div>' +
    '<div class="akun-btns">' +
      (s.open ? '<button type="button" class="akun-btn kuat" onclick="shareInvite()">Bagikan undangan</button><button type="button" class="akun-btn" onclick="copyText(_accounts.signup.code, \'Kode disalin\')">Salin kode</button>' : '') +
      '<button type="button" class="akun-btn" onclick="renewCode()">Ganti kode</button>' +
      '<button type="button" class="akun-btn' + (s.open ? ' merah' : ' kuat') + '" onclick="toggleSignup()">' + (s.open ? 'Tutup pendaftaran' : 'Buka pendaftaran') + '</button>' +
    '</div>';
  document.getElementById('akun-cari').style.display = users.length > 8 ? '' : 'none';
  const q = (document.getElementById('akun-search').value || '').trim().toLowerCase();
  const rows = users.filter(u => !q || u.username.includes(q));
  document.getElementById('akun-list').innerHTML = rows.map(u => {
    const chip = u.admin ? '<span class="act-chip tx_add">Akun utama</span>' : u.locked ? '<span class="act-chip tx_delete">Dinonaktifkan</span>' : '';
    const id = _esc(u.id);
    return '<div class="act-row"><div class="act-top"><span class="act-title">' + _esc(u.username) + '</span>' + chip + '</div>' +
      '<div class="act-sub">' + (u.created ? 'Daftar ' + actWhen(u.created) + '<br>' : '') + (u.lastLogin ? 'Terakhir login ' + actWhen(u.lastLogin) : 'Belum pernah login') + '</div>' +
      (u.admin ? '' : '<div class="akun-list-btns"><button type="button" class="akun-btn" data-id="' + id + '" onclick="resetAccount(this.dataset.id)">Reset password</button>' +
        '<button type="button" class="akun-btn' + (u.locked ? '' : ' merah') + '" data-id="' + id + '" onclick="lockAccount(this.dataset.id)">' + (u.locked ? 'Aktifkan lagi' : 'Nonaktifkan') + '</button></div>') +
      '</div>';
  }).join('') || '<div class="act-empty">Tidak ada akun yang cocok</div>';
}
async function copyText(text, done) {
  try { await navigator.clipboard.writeText(text); showToast('✓ ' + done); }
  catch(e) { askConfirm({ title: 'Salin manual', message: text, okText: 'OK', cancelText: 'Tutup' }); }
}
async function shareInvite() {
  const c = _accounts.signup.code;
  const text = 'Yuk pakai x-dape untuk mencatat keuangan.\nDaftar di sini: ' + location.origin + '/#kode=' + c + '\nKode undangan: ' + c;
  if (navigator.share && navigator.maxTouchPoints > 0) {
    try { await navigator.share({ text }); return; } catch(e) { if (e && e.name === 'AbortError') return; }
  }
  copyText(text, 'Undangan disalin, tinggal ditempel di WhatsApp');
}
async function adminDo(body, done) {
  try {
    const d = await window._authApi('admin', 'POST', body);
    if (d.signup && _accounts) { _accounts.signup = d.signup; paintAccounts(); } else await loadAccounts();
    showToast('✓ ' + done);
  } catch(e) { showToast(e.message || 'Gagal'); }
}
async function renewCode() {
  if (await askConfirm({ title: 'Ganti kode undangan?', message: 'Kode lama langsung tidak berlaku. Orang yang sudah daftar tidak terpengaruh.', okText: 'Ganti' })) adminDo({ action: 'code' }, 'Kode diganti');
}
async function toggleSignup() {
  const open = !_accounts.signup.open;
  if (open || await askConfirm({ title: 'Tutup pendaftaran?', message: 'Tidak ada yang bisa daftar sampai Anda membukanya lagi. Akun yang sudah ada tetap jalan.', okText: 'Tutup', danger: true })) adminDo({ action: 'open', open }, open ? 'Pendaftaran dibuka' : 'Pendaftaran ditutup');
}
async function lockAccount(id) {
  const u = _accounts.users.find(x => x.id === id);
  if (!u) return;
  if (!u.locked && !await askConfirm({ title: 'Nonaktifkan ' + u.username + '?', message: 'Ia langsung keluar dan tidak bisa login. Datanya tidak dihapus dan bisa diaktifkan lagi kapan saja.', okText: 'Nonaktifkan', danger: true })) return;
  adminDo({ action: 'lock', id, locked: !u.locked }, u.username + (u.locked ? ' aktif lagi' : ' dinonaktifkan'));
}
function resetAccount(id) {
  const u = _accounts.users.find(x => x.id === id);
  if (!u) return;
  askPassword({
    title: 'Reset password ' + u.username, okText: 'Buat password baru',
    message: 'Dipakai kalau ia lupa password. Password lamanya tidak berlaku lagi dan ia keluar dari semua perangkat.',
    run: async (pass) => {
      const d = await window._authApi('admin', 'POST', { action: 'reset', id, currentPassword: pass });
      setTimeout(async () => {
        if (await askConfirm({ title: 'Password baru ' + d.username, message: d.password + '\n\nHanya ditampilkan sekali. Minta ia menggantinya sendiri setelah login, di Pengaturan.', okText: 'Salin', cancelText: 'Tutup' })) copyText(d.password, 'Password disalin');
      }, 260);
    }
  });
}

// ─── MINTA PASSWORD ────────────────────────────────────────────────────────
let _pwRun = null, _pwBusy = false, _pwText = '';
function askPassword({ title, message, okText, danger, run }) {
  _pwRun = run; _pwText = okText;
  document.getElementById('pw-title').textContent = title;
  document.getElementById('pw-msg').textContent = message;
  document.getElementById('pw-error').textContent = '';
  document.getElementById('pw-input').value = '';
  const b = document.getElementById('pw-ok');
  b.textContent = okText;
  b.style.cssText = danger ? 'background:var(--red);color:#000;' : '';
  document.getElementById('pw-overlay').classList.add('open');
  setTimeout(() => autoFocus(document.getElementById('pw-input')), 300);
}
async function pwGo() {
  const inp = document.getElementById('pw-input'), err = document.getElementById('pw-error'), b = document.getElementById('pw-ok');
  if (_pwBusy || !_pwRun) return;
  if (!inp.value) { err.textContent = 'Isi password Anda'; return; }
  _pwBusy = true; b.disabled = true; b.textContent = 'Memproses…'; err.textContent = '';
  try {
    await _pwRun(inp.value);
    inp.value = '';
    document.getElementById('pw-overlay').classList.remove('open');
  } catch(e) { err.textContent = e.code === 'network-error' ? 'Tidak ada koneksi internet' : (e.message || 'Gagal'); }
  finally { _pwBusy = false; b.disabled = false; b.textContent = _pwText; }
}
function openDeleteAccount() {
  askPassword({
    title: 'Hapus akun ini?', okText: 'Hapus akun selamanya', danger: true,
    message: 'Semua transaksi, dompet, budget, tabungan, foto profil, dan log akun "' + (window._userName || '') + '" dihapus dari server. Tidak bisa dikembalikan.\n\nKalau masih butuh, unduh dulu datanya di menu Data.',
    run: async (pass) => {
      await window._authApi('delete-account', 'POST', { password: pass });
      const end = '_' + window._userId;
      doLogout();
      try { Object.keys(localStorage).filter(k => k.endsWith(end)).forEach(k => localStorage.removeItem(k)); } catch(e) {}
    }
  });
}

function initPin() {
  setTimeout(() => {
    const u = document.getElementById('login-user');
    autoFocus(u);
  }, 100);
}

async function doLogin() {
  const userInput = (document.getElementById('login-user').value || '').trim();
  const pass      = (document.getElementById('login-pass').value || '');
  const errEl      = document.getElementById('login-error');
  const btn       = document.querySelector('.login-btn');
  if(!userInput || !pass) { errEl.textContent = 'Isi username dan password'; return; }
  errEl.textContent = '';
  btn.classList.add('loading');
  btn.disabled      = true;
  btn.innerHTML     = '<span class="btn-spin" aria-hidden="true"></span><span>Memuat…</span>';
  let ok = false;
  try {
    await window._authLogin(userInput, pass);
    ok = true;
  } catch(e) {
    let msg = 'Username atau password salah';
    if(e.code === 'account-disabled')       msg = e.message;
    else if(e.code === 'too-many-requests') msg = 'Terlalu banyak percobaan, coba lagi nanti';
    else if(e.code === 'network-error')     msg = navigator.onLine ? 'Server belum menjawab, coba lagi' : 'Tidak ada koneksi internet';
    else if(e.code !== 'invalid-credentials' && e.code !== 'bad-request') msg = 'Server bermasalah, coba lagi';
    errEl.textContent = msg;
    document.getElementById('login-pass').value = '';
    autoFocus(document.getElementById('login-pass'));
    const form = document.querySelector('.login-form');
    if(form) {
      form.classList.remove('shake');
      void form.offsetWidth;
      form.classList.add('shake');
    }
  } finally {
    const reset = () => { btn.classList.remove('loading'); btn.disabled = false; btn.textContent = 'Masuk'; };
    if (ok) setTimeout(reset, 900); else reset();   // berhasil: tetap "Memuat…" sampai halaman login hilang
  }
}

function doLogout() {
  document.querySelectorAll('.overlay.open, .modal.open').forEach(el => el.classList.remove('open'));
  // API key tersimpan di server dan diambil lagi saat login; salinan di perangkat dibuang
  // (kecuali belum sempat terkirim karena offline)
  if (!getPending().includes('openaiKey')) localField.set('openaiKey', '');
  _userDoc = null; _userDocFor = null;
  localStorage.removeItem(userStorageKey('xdape_photo')); _photoAt = 0;
  _sess = 0;
  window._userId = null;            // hentikan sinkron database untuk akun ini sebelum isi layar dikosongkan

  state = {
    transactions: [],
    budgets: [
      { name:'Makanan',   icon:'🍔', limit:1500000, color:'#f97316' },
      { name:'Minuman',   icon:'☕', limit:300000,  color:'#06b6d4' },
      { name:'Transport', icon:'🛵', limit:500000,  color:'#3b82f6' },
      { name:'Belanja',   icon:'🛒', limit:800000,  color:'#ec4899' },
      { name:'Hiburan',   icon:'🎮', limit:300000,  color:'#a855f7' },
      { name:'Digital & Subscription', icon:'📱', limit:200000,  color:'#0ea5e9' },
      { name:'Kesehatan', icon:'💊', limit:400000,  color:'#10b981' },
      { name:'Keuangan / Finansial', icon:'💰', limit:500000,  color:'#6366f1' },
    ],
    goals: [],
    recurring: [],
    wallets: [],
    moves: []
  };
  setAdmin(false); _accounts = null;
  historyDateFrom = ''; historyDateTo = ''; historyDateAuto = true;
  editingTxId = null; _trail.length = 0;
  walFilter = '';
  currentPeriod = 'all'; currentFilter = 'all'; currentRecapPeriod = 'week';
  localStorage.removeItem('xdape_last_screen');
  try { sessionStorage.removeItem('xdape_tx_modal_draft'); } catch(e) {}
  document.getElementById('login-user').value = '';
  document.getElementById('login-pass').value = '';
  document.getElementById('login-error').textContent = '';
  window._appBooted = false;

  const app = document.getElementById('app');
  app.classList.remove('zooming-in');
  app.classList.add('zooming-out');
  // Urutan: (1) layar animasi pintu merah muncul LEBIH DULU dan menutup penuh,
  // (2) baru halaman login disiapkan di baliknya (tidak sempat terlihat), (3) animasi diputar sampai selesai,
  // (4) overlay dilepas -> form login sudah siap, tanpa layar kosong.
  if (window._showAuthTransition) window._showAuthTransition({ text: 'Sampai jumpa kembali', warning: true });
  setTimeout(() => { if (window._authLogout) window._authLogout(); }, 450);
  setTimeout(() => {
    if (window._hideAuthTransition) window._hideAuthTransition();
  }, 2600);
}

function unlockApp() {
  document.getElementById('pin-screen').classList.remove('visible');
  document.getElementById('app').classList.add('visible');
  bootApp();
}

// ─── BALANCE VISIBILITY ────────────────────────────────────────────────────
let balHidden = true;
function toggleBalance() {
  balHidden = !balHidden;
  localStorage.setItem(userStorageKey(HK), balHidden);
  applyBalVis();
}
function toggleHideDefault(el) {
  el.classList.toggle('on');
  balHidden = el.classList.contains('on');
  localStorage.setItem(userStorageKey(HK), balHidden);
  applyBalVis();
}
function applyBalVis() {
  const balDisplay = document.getElementById('bal-display');
  if(balDisplay) balDisplay.classList.toggle('hidden-val', balHidden);
  document.getElementById('bal-carry')?.classList.toggle('hidden-val', balHidden);
  const eyeBtn = document.getElementById('eye-btn');
  if(eyeBtn) eyeBtn.querySelector('use')?.setAttribute('href', balHidden ? '#i-eye-off' : '#i-eye');
  document.querySelectorAll('.bs-val').forEach(el => el.classList.toggle('hidden-val', balHidden));
  document.querySelectorAll('.wal-val').forEach(el => el.classList.toggle('hidden-val', balHidden));
  document.querySelectorAll('.tx-amt').forEach(el => el.classList.toggle('hidden-val', balHidden));
  const t = document.getElementById('toggle-hide');
  if(t) t.classList.toggle('on', balHidden);
}

// ─── BOOT ──────────────────────────────────────────────────────────────────
let mainChart, donutChart, trendChart;

// ─── TEMA (TERANG / GELAP / OTOMATIS) ──────────────────────────────────────
const THEME_KEY = 'xdape_theme';
const cssVar = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const getThemePref = () => { try { return localStorage.getItem(THEME_KEY) || 'auto'; } catch(e) { return 'auto'; } };
const resolveTheme = pref => {
  if (pref === 'light' || pref === 'dark') return pref;
  return (window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches) ? 'light' : 'dark';
};

function applyChartTheme() {
  const txt = cssVar('--chart-text'), grid = cssVar('--chart-grid');
  try {
    if (donutChart) {
      donutChart.options.plugins.legend.labels.color = txt;
      donutChart.update('none');
    }
    if (mainChart) {
      mainChart.options.plugins.legend.labels.color = txt;
      mainChart.options.scales.x.ticks.color = txt;
      mainChart.update('none');
    }
    if (trendChart) {
      trendChart.options.plugins.legend.labels.color = txt;
      trendChart.options.scales.y.grid.color = grid;
      trendChart.options.scales.y.ticks.color = txt;
      trendChart.options.scales.x.ticks.color = txt;
      trendChart.update('none');
    }
  } catch (e) { console.warn('applyChartTheme:', e); }
}

function syncThemeUI(theme) {
  // ikon/label menunjukkan mode TUJUAN saat ditekan
  const next = theme === 'dark' ? 'light' : 'dark';
  document.querySelectorAll('.theme-ico use, #mob-theme-btn use').forEach(u => u.setAttribute('href', next === 'light' ? '#i-sun' : '#i-moon'));
  document.querySelectorAll('.theme-label').forEach(el => el.textContent = next === 'light' ? 'Light' : 'Dark');
  const mb = document.getElementById('mob-theme-btn');
  if (mb) { const lbl = next === 'light' ? 'Ganti ke Light' : 'Ganti ke Dark'; mb.title = lbl; mb.setAttribute('aria-label', lbl); }
}

function applyTheme() {
  const theme = resolveTheme(getThemePref());
  document.documentElement.setAttribute('data-theme', theme);
  const m = document.getElementById('meta-theme-color');
  if (m) m.setAttribute('content', theme === 'light' ? '#f5f5f4' : '#0a0a0a');
  syncThemeUI(theme);
  applyChartTheme();
}

function setThemePref(pref) {
  try { localStorage.setItem(THEME_KEY, pref); } catch(e) {}
  applyTheme();
}

// Ikon matahari/bulan "memantul" sekali (dipakai kalau browser tidak mendukung View Transitions)
function popThemeIcon(el) {
  if (!el) return;
  el.classList.remove('theme-pop');
  void el.offsetWidth;
  el.classList.add('theme-pop');
  setTimeout(() => el.classList.remove('theme-pop'), 700);
}

// Ganti tema dengan animasi:
//  - browser modern: lingkaran tema baru melebar dari tombol yang ditekan, ikon berputar
//  - browser lama  : warna memudar halus + ikon memantul
//  - pengguna yang mematikan animasi di sistemnya: berganti langsung tanpa animasi
function toggleTheme(ev) {
  const root = document.documentElement;
  const next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
  const btn  = ev && (ev.currentTarget || ev.target);
  const icon = btn && btn.classList ? (btn.classList.contains('theme-quick') ? btn : btn.querySelector('.theme-ico')) : null;
  const apply = () => setThemePref(next);

  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { apply(); return; }

  if (document.startViewTransition) {
    const r = btn && btn.getBoundingClientRect ? btn.getBoundingClientRect() : null;
    const x = r ? r.left + r.width / 2 : innerWidth / 2;
    const y = r ? r.top + r.height / 2 : innerHeight / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add('theme-switching');                 // matikan transisi CSS agar gambar "sesudah" langsung final
    if (icon) icon.classList.add('theme-vt');              // ikon dianimasikan terpisah dari lingkaran
    const t = document.startViewTransition(apply);
    t.ready.then(() => {
      root.animate(
        { clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + radius + 'px at ' + x + 'px ' + y + 'px)'] },
        { duration: 600, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' }
      );
    }).catch(() => {});
    t.finished.finally(() => {
      root.classList.remove('theme-switching');
      document.querySelectorAll('.theme-vt').forEach(el => el.classList.remove('theme-vt'));
    });
    return;
  }

  root.classList.add('theme-fade');
  apply();
  popThemeIcon(icon);
  setTimeout(() => root.classList.remove('theme-fade'), 500);
}

// mode Otomatis: ikuti perubahan tema sistem secara langsung
if (window.matchMedia) {
  const mq = matchMedia('(prefers-color-scheme: light)');
  const onSys = () => { if (getThemePref() === 'auto') applyTheme(); };
  mq.addEventListener ? mq.addEventListener('change', onSys) : mq.addListener && mq.addListener(onSys);
}
syncThemeUI(resolveTheme(getThemePref())); // script ada di akhir <body>, elemen sudah tersedia

let currentPeriod='all', currentFilter='all', currentRecapPeriod='week';
let txType='expense';
let historyDateFrom = '', historyDateTo = '';
let historyDateAuto = true;   // true = filter tanggal Riwayat otomatis mengikuti bulan berjalan (belum diubah manual)
let currentChartPeriod = 'week';

async function bootApp() {
  load();
  dbStart();
  dbCheckCopy();
  // satu bagian yang gagal digambar tidak boleh menghentikan sisanya (terutama pengambilan data di bawah)
  const step = f => { try { f(); } catch (e) { console.error('mulai:', e); } };
  dbMarkSynced();
  applyHistoryMonthDefault();   // Riwayat langsung menampilkan bulan ini (tgl 1 s/d akhir bulan)
  applyScreenEarly();   // langsung tampilkan tab terakhir, tanpa kedip ke Beranda
  const savedHide = localStorage.getItem(userStorageKey(HK));
  balHidden = savedHide === 'true';
  investOn = localStorage.getItem(userStorageKey(INV_KEY)) === '1';
  step(populateCatSelects);

  // PERF: tampilkan dulu dari data di perangkat. Dulu di sini ada `await` ke server (Neon bisa "tidur" ±1 detik),
  // sehingga layar kosong sampai jaringan menjawab.
  window._chartsWanted = true;
  [updateUserInfo, walSync, initCharts, renderAll, renderRecurring, checkBudgetAlerts, checkOffline, updateSyncUI, updateNotifToggleUI, loadOpenAIKey, applyBalVis].forEach(step);

  step(() => setAdmin(localStorage.getItem(userStorageKey('xdape_admin')) === '1'));
  step(() => goScreen(localStorage.getItem('xdape_last_screen') || 'home'));
  step(restoreTxModal); // kalau sebelum refresh sedang input transaksi, buka lagi

  setTimeout(() => checkGoalDeadlineNotif(), 3000);

  initTopbarScrollBehavior();
  if(!window._netInit) {
    window._netInit = true;
    window.addEventListener('online',  ()=>{ checkOffline(); dbSync('full'); flushActivity(); });
    window.addEventListener('offline', ()=>  checkOffline());
  }

  // Di latar: ambil data dari database, jalankan transaksi rutin, samakan API key
  setTimeout(async () => {
    const keys = syncUserSecrets().then(loadOpenAIKey).catch(() => {});
    photoSync(true);
    checkAdmin();
    await dbSync('full');            // data utama dari database (Neon)
    await processRecurring();
    await keys;
  }, 300);
}

function updateUserInfo() {
  const username = window._userName || '';
  document.querySelectorAll('.me-name').forEach(el => el.textContent = username);
  photoPaint();
}

// ─── FOTO PROFIL ───────────────────────────────────────────────────────────
// Sumbernya tabel user_photo di database, dipakai bersama aplikasi Android. Salinan di browser hanya supaya langsung tampil.
const PHOTO_PX = 384, PHOTO_MAX = 200000;             // ukuran sisi dan batas panjang data, sama dengan aplikasi dan api/user-doc.js
const PHOTO_OK = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
let _photoAt = 0, _crop = null;

function photoGet() {
  try {
    const p = JSON.parse(localStorage.getItem(userStorageKey('xdape_photo')) || 'null');
    return p && Number(p.rev) ? { rev: Number(p.rev), photo: PHOTO_OK.test(p.photo || '') ? p.photo : null } : { rev: 0, photo: null };
  } catch (e) { return { rev: 0, photo: null }; }
}
function photoSet(rev, photo) {
  try { localStorage.setItem(userStorageKey('xdape_photo'), JSON.stringify({ rev, photo })); } catch (e) {}
  photoPaint(photo);
}
function photoPaint(photo) {
  const src = photo === undefined ? photoGet().photo : photo, name = window._userName || '';
  document.querySelectorAll('.avatar').forEach(av => {
    av.textContent = '';
    if (src) { const i = new Image(); i.alt = ''; i.src = src; av.appendChild(i); }
    else av.textContent = name ? name[0].toUpperCase() : '?';
  });
}
// ambil dari database kalau ada yang lebih baru (mis. diganti dari aplikasi)
async function photoSync(force) {
  const uid = window._userId;
  if (!uid || !window._authApi || (!force && Date.now() - _photoAt < 60000)) return;
  _photoAt = Date.now();
  try {
    const known = photoGet().rev, d = await window._authApi('user-doc?part=photo&rev=' + known);
    if (window._userId !== uid || photoGet().rev !== known) return;       // sudah ganti akun, atau foto baru saja diganti di sini
    if ('photo' in d) photoSet(Number(d.rev) || 0, PHOTO_OK.test(d.photo || '') ? d.photo : null);
  } catch (e) { _photoAt = 0; }                                             // offline: dicoba lagi pada sinkron berikutnya
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) photoSync(); });

function openPhoto() {
  document.getElementById('photo-overlay').classList.add('open');
  photoView();
}
// tampilan awal: foto sekarang, belum ada yang diatur
function photoView() {
  _crop = null;
  const cv = document.getElementById('photo-canvas'), c = cv.getContext('2d'), src = photoGet().photo;
  cv.classList.remove('edit');
  c.clearRect(0, 0, PHOTO_PX, PHOTO_PX);
  if (src) { const i = new Image(); i.onload = () => { if (!_crop) c.drawImage(i, 0, 0, PHOTO_PX, PHOTO_PX); }; i.src = src; }
  else {
    c.fillStyle = getComputedStyle(document.body).color; c.font = '600 150px ' + getComputedStyle(document.body).fontFamily;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText((window._userName || '?')[0].toUpperCase(), PHOTO_PX / 2, PHOTO_PX / 2 + 8);
  }
  photoButtons();
}
function photoButtons() {
  document.getElementById('photo-zoom-row').hidden = !_crop;
  document.getElementById('photo-save').hidden = !_crop;
  document.getElementById('photo-del').hidden = !!_crop || !photoGet().photo;
  const pick = document.getElementById('photo-pick');
  pick.textContent = _crop ? 'Pilih Lain' : photoGet().photo ? 'Ganti Foto' : 'Pilih Foto';
  pick.classList.toggle('alt', !!_crop);
}
async function photoPicked(file) {
  if (!file) return;
  let img;
  try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch (e) { showToast('Foto tidak bisa dibuka. Pakai file JPG atau PNG.'); return; }
  const min = PHOTO_PX / Math.min(img.width, img.height);
  _crop = { img, min, k: min, x: (PHOTO_PX - img.width * min) / 2, y: (PHOTO_PX - img.height * min) / 2 };
  document.getElementById('photo-zoom').value = 100;
  document.getElementById('photo-canvas').classList.add('edit');
  photoDraw();
  photoButtons();
}
function photoDraw() {
  if (!_crop) return;
  const c = document.getElementById('photo-canvas').getContext('2d'), w = _crop.img.width * _crop.k, h = _crop.img.height * _crop.k;
  _crop.x = Math.min(0, Math.max(PHOTO_PX - w, _crop.x));                  // foto selalu menutup lingkaran
  _crop.y = Math.min(0, Math.max(PHOTO_PX - h, _crop.y));
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, PHOTO_PX, PHOTO_PX);
  c.imageSmoothingQuality = 'high';
  c.drawImage(_crop.img, _crop.x, _crop.y, w, h);
}
// perbesar ke `times` kali ukuran paling kecil; titik (px, py) tetap di tempatnya
function photoZoom(times, px = PHOTO_PX / 2, py = PHOTO_PX / 2) {
  if (!_crop) return;
  const k = _crop.min * Math.min(4, Math.max(1, times)), r = k / _crop.k;
  _crop.x = px - (px - _crop.x) * r;
  _crop.y = py - (py - _crop.y) * r;
  _crop.k = k;
  document.getElementById('photo-zoom').value = Math.round(k / _crop.min * 100);
  photoDraw();
}
async function photoSend(photo) {
  const uid = window._userId, d = await window._authApi('user-doc', 'PUT', { photo });
  if (window._userId === uid) photoSet(Number(d.rev) || 0, photo);
}
async function photoSave() {
  if (!_crop) return;
  const b = document.getElementById('photo-save'), cv = document.getElementById('photo-canvas');
  let q = .86, data = cv.toDataURL('image/jpeg', q);
  while (data.length > PHOTO_MAX && q > .4) data = cv.toDataURL('image/jpeg', q -= .12);
  b.disabled = true; b.textContent = 'Menyimpan...';
  try {
    await photoSend(data);
    document.getElementById('photo-overlay').classList.remove('open');
    _crop = null;
    showToast('✓ Foto profil disimpan');
  } catch (e) { showToast(e.message || 'Foto gagal disimpan, coba lagi'); }
  b.disabled = false; b.textContent = 'Simpan';
}
async function photoDelete() {
  if (!await askConfirm({ title: 'Hapus foto profil?', message: 'Foto juga hilang di aplikasi Android.', okText: 'Hapus', danger: true })) return;
  try { await photoSend(null); photoView(); showToast('✓ Foto profil dihapus'); }
  catch (e) { showToast(e.message || 'Foto gagal dihapus, coba lagi'); }
}
(function () {
  const cv = document.getElementById('photo-canvas'), on = new Map();
  const at = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * PHOTO_PX / r.width, y: (e.clientY - r.top) * PHOTO_PX / r.height }; };
  document.getElementById('photo-file').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; photoPicked(f); });
  document.getElementById('photo-zoom').addEventListener('input', e => photoZoom(e.target.value / 100));
  cv.addEventListener('pointerdown', e => { if (!_crop) return; cv.setPointerCapture(e.pointerId); on.set(e.pointerId, at(e)); });
  cv.addEventListener('pointermove', e => {
    if (!_crop || !on.has(e.pointerId)) return;
    const was = on.get(e.pointerId), now = at(e);
    if (on.size === 2) {                                                      // cubit dua jari
      const o = [...on.entries()].find(p => p[0] !== e.pointerId)[1], d = (p) => Math.hypot(p.x - o.x, p.y - o.y);
      if (d(was) > 4) photoZoom(_crop.k / _crop.min * d(now) / d(was), (now.x + o.x) / 2, (now.y + o.y) / 2);
    } else { _crop.x += now.x - was.x; _crop.y += now.y - was.y; photoDraw(); }
    on.set(e.pointerId, now);
  });
  ['pointerup', 'pointercancel'].forEach(n => cv.addEventListener(n, e => on.delete(e.pointerId)));
  cv.addEventListener('wheel', e => { if (!_crop) return; e.preventDefault(); const p = at(e); photoZoom(_crop.k / _crop.min * Math.exp(-e.deltaY / 500), p.x, p.y); }, { passive: false });
})();

// ─── TOPBAR & FAB AUTO-HIDE (scroll) ───────────────────────────────────────
function initTopbarScrollBehavior() {
  if(window._topbarInit) return;            // jangan pasang ulang listener tiap login
  window._topbarInit = true;
  let lastY = 0, ticking = false;
  const topbar = document.querySelector('.topbar');
  const fab    = document.querySelector('.fab');

  function isFabAlwaysHiddenOnActiveScreen() {
    const active = document.querySelector('.screen.active');
    if(!active) return false;
    const screenName = active.id.replace('screen-', '');
    return FAB_HIDDEN_SCREENS.has(screenName);
  }

  function onScroll(y) {
    const diff = y - lastY;

    if(diff > 8 && y > 80) {
      if(window.innerWidth < 900 && topbar) topbar.classList.add('topbar-hidden');
      if(fab) {
        fab.classList.add('fab-scroll-hidden');
      }
    } else if(diff < -8) {
      if(topbar) topbar.classList.remove('topbar-hidden');
      if(fab && !isFabAlwaysHiddenOnActiveScreen()) {
        fab.classList.remove('fab-scroll-hidden');
      }
    }
    lastY = y;
  }

  const mc = document.querySelector('.main-content');
  const frame = getY => { if(ticking) return; ticking = true; requestAnimationFrame(() => { ticking = false; onScroll(getY()); }); };
  window.addEventListener('scroll', () => frame(() => window.scrollY), { passive: true });
  if(mc) mc.addEventListener('scroll', () => frame(() => mc.scrollTop), { passive: true });
}

window.addEventListener('resize', () => {
  if(window.innerWidth >= 900) {
    document.body.style.overflow = '';
    document.querySelector('.topbar')?.classList.remove('topbar-hidden');
  }
});

// ─── NAV ───────────────────────────────────────────────────────────────────
const FAB_HIDDEN_SCREENS = new Set(['budget','goals','recurring','data','log','settings','wallet','akun']);

// Menu bawah di HP hanya 5. Halaman lain (Budget, Tabungan, Terjadwal, Log) dibuka dari Pengaturan > Menu Lainnya
// atau dari Beranda, dan punya tombol kembali di bilah atas.
const MAIN_TABS = ['home','recap','history','data','settings'];
let _lastTab = 'settings';
function markNav(name) {
  const isMain = MAIN_TABS.includes(name);
  if (isMain) _lastTab = name;
  VALID_SCREENS.forEach(n => document.getElementById('snav-' + n)?.classList.toggle('active', n === name));
  const tab = isMain ? name : 'settings';
  MAIN_TABS.forEach(n => {
    const el = document.getElementById('mnav-' + n);
    if (!el) return;
    el.classList.toggle('active', n === tab);
    if (n === name) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
  });
  document.getElementById('bottom-nav')?.style.setProperty('--i', MAIN_TABS.indexOf(tab));
  document.body.classList.toggle('sub-screen', !isMain);
}
function goBack() { goScreen(_trail.length ? _trail.pop() : _lastTab, true); }

// Keyboard HP terbuka: menu bawah & tombol + disembunyikan supaya tidak naik menutupi kolom isian
(function() {
  const vv = window.visualViewport; if (!vv) return;
  let w = 0, full = 0;
  const check = () => {
    if (vv.width !== w) { w = vv.width; full = 0; }          // layar diputar: ukur ulang
    full = Math.max(full, vv.height);
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
    document.body.classList.toggle('kb-open', typing && full - vv.height > 150);
  };
  check();
  vv.addEventListener('resize', check);
})();

let _navToken = 0;
function goScreen(name, back) {
  const from = getActiveScreenName();
  if (!back && from !== name) {                          // ingat halaman sebelumnya; Beranda memulai dari awal lagi
    const i = _trail.indexOf(name);
    if (name === 'home') _trail.length = 0; else if (i >= 0) _trail.length = i; else _trail.push(from);
    if (window._armBack) _armBack();
  }
  if (name === 'settings' && typeof renderDbStatus === 'function') renderDbStatus();
  document.querySelector('.topbar')?.classList.remove('topbar-hidden');

  const fab = document.querySelector('.fab');
  if(fab) {
    fab.style.display = '';
    fab.classList.remove('fab-scroll-hidden');
    if(FAB_HIDDEN_SCREENS.has(name)) {
      fab.classList.add('fab-hidden');
    } else {
      fab.classList.remove('fab-hidden');
    }
  }

  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const target = document.getElementById('screen-'+name);
  if(target) target.classList.add('active');

  markNav(name);
  // 'instant' menimpa scroll-behavior:smooth, kalau tidak, pindah menu jadi animasi gulir yang berat
  try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch(e) { window.scrollTo(0, 0); }

  // Render berat (grafik, ratusan baris) ditunda sampai frame berikutnya: animasi menu tidak tersendat
  const token = ++_navToken;
  requestAnimationFrame(() => setTimeout(() => {
    if(token !== _navToken) return;                       // pengguna sudah pindah lagi
    if(name==='home')      updateMainChart();
    if(name==='budget')    renderBudgets();
    if(name==='goals')     renderGoals();
    if(name==='recap')     { initDonutChart(); renderRecap(); }   // renderRecap sudah memanggil buildRecapSelectors
    if(name==='history')   { if(historyDateAuto) applyHistoryMonthDefault(); renderHistory(); }
    if(name==='recurring') renderRecurring();
    if(name==='log')       openActivityLog();
    if(name==='wallet')    renderWallets();
    if(name==='akun')      loadAccounts();
    try { localStorage.setItem('xdape_last_screen', name); } catch(e) {}
  }, 0));
}

// ─── FORMAT ────────────────────────────────────────────────────────────────
const fmt = n => {
  const num = Number(n) || 0;
  const abs = Math.abs(num);
  return 'Rp ' + abs.toLocaleString('id-ID');
};
const fmtShort = n => {
  const num = Number(n) || 0;
  return num>=1000000?'Rp '+(num/1000000).toFixed(1)+'jt':num>=1000?'Rp '+(num/1000).toFixed(0)+'rb':'Rp '+num;
};

// ─── PERIOD ────────────────────────────────────────────────────────────────
function getDateRange(period) {
  const now = new Date();
  if(period==='week')  { const d=new Date(now); d.setDate(d.getDate()-6); return {from:localDateStr(d), to:localDateStr(now)}; }
  if(period==='2week') { const d=new Date(now); d.setDate(d.getDate()-13); return {from:localDateStr(d), to:localDateStr(now)}; }
  if(period==='month') { return {from:now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-01', to:localDateStr(now)}; }
  if(period==='prev')  { const y=now.getMonth()===0?now.getFullYear()-1:now.getFullYear(), m=now.getMonth()===0?12:now.getMonth(); return {from:y+'-'+String(m).padStart(2,'0')+'-01', to:y+'-'+String(m).padStart(2,'0')+'-'+new Date(y,m,0).getDate()}; }
  const nm = {'1month':1,'3month':3,'1year':12}[period];   // N bulan terakhir (panjang rentang tepat N bulan)
  if(nm) {
    const d = new Date(now.getFullYear(), now.getMonth()-nm, 1);
    const last = new Date(d.getFullYear(), d.getMonth()+1, 0).getDate();
    d.setDate(Math.min(now.getDate(), last) + 1);
    const from = localDateStr(d), min = dateMin();
    return {from: from < min ? min : from, to:localDateStr(now)};
  }
  if(period.startsWith('ym:')) { const [y,m]=period.slice(3).split('-'); return {from:y+'-'+m+'-01', to:y+'-'+m+'-'+new Date(parseInt(y),parseInt(m),0).getDate()}; }
  if(period.startsWith('yr:')) { const y=period.slice(3); return {from:y+'-01-01', to:y+'-12-31'}; }
  return null;
}
// Pilihan periode untuk semua export (PDF, XLSX, JSON): [nilai, label, label untuk nama file]
const EXPORT_PERIODS = [
  ['month',  'Bulan Ini',         'Bulan-Ini'],      // paling atas = pilihan bawaan
  ['2week',  '2 Minggu Terakhir', '2-Minggu'],
  ['3month', '3 Bulan Terakhir',  '3-Bulan'],
  ['1year',  '1 Tahun Terakhir',  '1-Tahun'],
  ['all',    'Semua Data',        'Semua']
];
const exportPeriodLabel = (p, kind) => {
  const e = EXPORT_PERIODS.find(x => x[0] === p) || EXPORT_PERIODS[0];
  return kind === 'file' ? e[2] : e[1];
};
document.querySelectorAll('select[data-export-period]').forEach(sel => {
  sel.innerHTML = EXPORT_PERIODS.map(e => '<option value="' + e[0] + '">' + e[1] + '</option>').join('');
});

function filterByPeriod(txs, period) {
  if(!txs) return [];
  if(period==='all') return txs;
  const r = getDateRange(period); if(!r) return txs;
  return txs.filter(t => t && t.date>=r.from && t.date<=r.to);
}
function setPeriod(el, period) {
  currentPeriod = period;
  document.querySelectorAll('.period-pill').forEach(p => p.classList.remove('active'));
  if(el) el.classList.add('active');
  renderBalance(); renderHomeTx(); updateMainChart();
}

function syncPeriodPill() {
  document.querySelectorAll('.period-pill').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.period-pill').forEach(p => {
    const onclick = p.getAttribute('onclick') || '';
    if(onclick.includes(`'${currentPeriod}'`)) p.classList.add('active');
  });
}

// ─── RENDER ────────────────────────────────────────────────────────────────
const isScreenActive = n => !!document.getElementById('screen-' + n)?.classList.contains('active');

// PERF: dulu semua layar (budget, tabungan, grafik) dirender ulang setiap ada perubahan walau tidak terlihat.
// Sekarang hanya layar yang aktif; layar lain dirender saat dibuka (lihat goScreen).
function renderAll() {
  renderBalance();
  if(isScreenActive('wallet')) renderWallets();
  renderHomeTx();
  checkBudgetAlerts();                       // bilah peringatan di Beranda (murah: satu putaran)
  if(isScreenActive('budget'))  renderBudgets();
  if(isScreenActive('goals'))   renderGoals();
  if(isScreenActive('history')) renderHistory();
  if(isScreenActive('home'))    updateMainChart();
  updateSyncUI();
}

function updateMainChart() {
  if(!mainChart) return;
  const d = getChartData(currentChartPeriod);
  mainChart.data.labels = d.labels;
  mainChart.data.datasets[0].data = d.inc.map(v=>v||null);
  mainChart.data.datasets[1].data = d.exp.map(v=>v||null);
  mainChart.update('none');                  // segarkan data tanpa animasi (lebih ringan, terutama di HP)
  fixMainChartSize();
}

// Pastikan kanvas Arus Kas selalu pas dengan kotaknya (mis. setelah modal/keyboard menutup)
function fixMainChartSize() {
  if(!mainChart) return;
  requestAnimationFrame(() => {
    if(!mainChart || !mainChart.canvas) return;
    const box = mainChart.canvas.parentNode;
    // Ukuran diberikan langsung dari clientWidth/Height: tidak terpengaruh animasi zoom (transform: scale) pada #app.
    // resize() tanpa angka membaca ukuran yang sudah ter-zoom, sehingga grafik melebar keluar kartu atau mengecil.
    if(box && box.clientWidth > 0) { mainChart.resize(box.clientWidth, box.clientHeight); mainChart.update('none'); }
  });
}

function renderBalance() {
  // Dompet menyala: kartu saldo hanya menjumlahkan dompet yang diaktifkan.
  const act = walOn() ? walActives() : null;
  const mine = walTxs();
  const txs = filterByPeriod(mine, currentPeriod);
  const inc = txs.filter(t=>t && t.type==='income').reduce((s,t)=>s+(Number(t.amount)||0),0);
  const exp = txs.filter(t=>t && t.type==='expense').reduce((s,t)=>s+(Number(t.amount)||0),0);
  const net = inc - exp;
  // Saldo = uang yang benar-benar tersisa, termasuk sisa dari sebelum periode ini. Periode hanya memilih pemasukan dan pengeluarannya.
  // 'Bln Lalu' menampilkan sisa uang pada akhir bulan lalu.
  const pindah = ok => act ? (state.moves || []).reduce((s,m) => m && ok(m) ? s + walFlow(m, act) : s, 0) : 0;
  const sisa = ok => pindah(ok) + mine.reduce((s,t) => t && ok(t) ? s + (t.type==='income' ? 1 : -1) * (Number(t.amount)||0) : s, 0);
  const range = currentPeriod === 'all' ? null : getDateRange(currentPeriod);
  const bal = sisa(t => currentPeriod !== 'prev' || t.date <= range.to);
  const carry = range ? sisa(t => t.date < range.from) : 0;
  const rp = n => (n < 0 ? '-' : '') + fmt(n);

  const moved = pindah(t => !range || (t.date >= range.from && (currentPeriod !== 'prev' || t.date <= range.to)));

  const title = document.getElementById('bal-title');
  if(title) title.textContent = 'Total Saldo';
  const balNum = document.getElementById('bal-num');
  const wait = dbWaiting();
  if(balNum) { balNum.textContent = wait ? 'Memuat…' : rp(bal); balNum.classList.toggle('waiting', wait); }
  const moveEl = document.getElementById('bal-move');
  if(moveEl) { moveEl.textContent = rp(moved); moveEl.parentElement.hidden = !moved; document.getElementById('bal-move-label').textContent = moved > 0 ? 'Pindahan dari dompet lain' : 'Dipindah ke dompet lain'; }
  const carryEl = document.getElementById('bal-carry');
  if(carryEl) { carryEl.textContent = rp(carry); carryEl.parentElement.hidden = !carry; }

  const totalInc = document.getElementById('total-inc');
  if(totalInc) totalInc.textContent = wait ? '…' : fmt(inc);

  const totalExp = document.getElementById('total-exp');
  if(totalExp) totalExp.textContent = wait ? '…' : fmt(exp);

  const rateEl = document.getElementById('savings-rate');
  if(rateEl) {
    if(inc > 0) {
      const rate = Math.round((net / inc) * 100);
      const color = rate >= 20 ? 'var(--green)' : rate >= 0 ? 'var(--amber)' : 'var(--red)';
      rateEl.textContent = (rate >= 0 ? '+' : '') + rate + '% tabungan';
      rateEl.style.color = color;
      rateEl.style.display = 'inline';
    } else {
      rateEl.style.display = 'none';
    }
  }

  const pendingCount = document.getElementById('pending-count');
  if(pendingCount) pendingCount.textContent = visiblePending();

  applyBalVis();
}

function txCard(t, home) {
  if(!t) return '';
  const amount = Number(t.amount) || 0;
  const icon = t.icon || '💸';
  const desc = t.desc || 'Tanpa keterangan';
  const date = t.date ? fmtTanggal(t.date) : '-';
  const cat = t.cat || 'Lainnya';

  return `<div class="tx-item" id="tx-${_esc(t.id)}" onclick="openEditTx(${_jsArg(t.id)})">
    <div class="tx-ico">${_esc(icon)}</div>
    <div class="tx-meta">
      <div class="tx-name">${_esc(desc)}</div>
      <div class="tx-sub">${_esc(date)}${!home && walOn() && walActives().length > 1 && walOf(t) !== WAL_MAIN ? ' · ' + _esc(walLabel(t.wallet)) : ''} · ${_esc(cat)}</div>${(t.km > 0 || t.svc) ? `<div class="tx-sub tx-km">${isDigitalCat(t.cat) ? '📱' : '🔧'} ${_esc([t.svc, t.km > 0 ? fmtKm(t.km) : ''].filter(Boolean).join(' · '))}</div>` : ''}
    </div>
    <div class="tx-right">
      <div class="tx-amt ${t.type==='income'?'plus':'minus'}">${t.type==='income'?'+':'-'} ${fmt(amount)}</div>
      <div class="tx-sync${t.synced?' ok':''}"></div>
    </div>
    <button class="icon-btn sm danger tx-del" onclick="event.stopPropagation();deleteTx(${_jsArg(t.id)})" title="Hapus" aria-label="Hapus transaksi">${ico('trash-2')}</button>
  </div>`;
}

function deleteTx(id) {
  const tx = state.transactions.find(t => t && String(t.id) === String(id));
  if(!tx) return;
  const old = document.getElementById('del-dialog');
  if(old) old.remove();
  const div = document.createElement('div');
  div.id = 'del-dialog';
  div.style.cssText = 'position:fixed;inset:0;background:var(--overlay);z-index:999;display:flex;align-items:center;justify-content:center;padding:20px;';
  div.innerHTML = `
    <div style="background:var(--surface);border-radius:20px;padding:28px 24px;width:100%;max-width:360px;border:1px solid var(--border);box-shadow:0 20px 60px rgba(0,0,0,.6);">
      <div style="text-align:center;font-size:17px;font-weight:700;color:var(--text);margin-bottom:6px;">Hapus Transaksi?</div>
      <div style="text-align:center;font-size:13px;color:var(--muted);margin-bottom:20px;">${_esc(tx.desc || '')} · ${fmt(tx.amount)}</div>
      <div style="display:flex;gap:10px;">
        <button onclick="document.getElementById('del-dialog').remove()"
          style="flex:1;padding:14px;border-radius:12px;border:1px solid var(--border);background:transparent;color:var(--muted);font-size:15px;cursor:pointer;">Batal</button>
        <button onclick="confirmDeleteTx(${_jsArg(id)})"
          style="flex:1;padding:14px;border-radius:12px;border:none;background:var(--red);color:#fff;font-size:15px;font-weight:700;cursor:pointer;">Hapus</button>
      </div>
    </div>`;
  document.body.appendChild(div);
}

// ─── Hapus transaksi (terkirim ke database otomatis lewat save) ─────────────────
async function confirmDeleteTx(id) {
  const delTx = state.transactions.find(t => t && String(t.id) === String(id));
  state.transactions = state.transactions.filter(t => t && String(t.id) !== String(id));
  save();
  if (delTx) logActivity('tx_delete', delTx);
  document.getElementById('del-dialog')?.remove();
  renderAll();
  showToast(navigator.onLine ? 'Transaksi dihapus' : 'Dihapus — akan terkirim ke database saat online');
}

function renderHomeTx() {
  const txs = filterByPeriod(walTxs(), currentPeriod).slice(0,6);
  const container = document.getElementById('home-tx');
  if(container) container.innerHTML = txs.length ? txs.map(t => txCard(t, true)).join('') : dbWaiting() ? dbWaitHtml() : '<div class="tx-empty">Belum ada transaksi</div>';
}
function dbWaitHtml() {
  if (navigator.onLine && dbStatus.state !== 'error') return '<div class="tx-empty">Mengambil data dari database…</div>';
  return '<div class="tx-empty">Data belum bisa diambil: ' + _esc(navigator.onLine ? dbStatus.err : 'tidak ada koneksi internet') + '.<br>Data Anda tetap aman di database.<br><button type="button" class="add-item-btn" style="margin:16px auto 0;" onclick="dbStatus.state=\'syncing\';renderHomeTx();dbSync(\'full\')">Coba lagi</button></div>';
}

function renderHistory() {
  const q = (document.getElementById('search-input')?.value||'').toLowerCase();
  let txs = [...walTxs()];
  txs = txs.filter(t => t !== null);
  if(currentFilter==='income')  txs = txs.filter(t=>t.type==='income');
  if(currentFilter==='expense') txs = txs.filter(t=>t.type==='expense');
  if(currentFilter==='pending') txs = txs.filter(t=>!t.synced);
  renderWalletFilter();
  if(walFilter) txs = txs.filter(t => walOf(t) === walFilter);
  // Default "bulan ini" tidak boleh menyembunyikan transaksi pending dari bulan lain
  const skipAutoRange = historyDateAuto && currentFilter === 'pending';
  if(historyDateFrom && !skipAutoRange) txs = txs.filter(t => t.date >= historyDateFrom);
  if(historyDateTo   && !skipAutoRange) txs = txs.filter(t => t.date <= historyDateTo);
  if(q) txs = txs.filter(t=> (t.desc||'').toLowerCase().includes(q) || (t.cat||'').toLowerCase().includes(q) || (t.svc||'').toLowerCase().includes(q) || (walOn() && t.wallet && walName(t.wallet).toLowerCase().includes(q)));

  const sumEl = document.getElementById('history-summary');
  if(sumEl) {
    const inc = txs.filter(t=>t.type==='income').reduce((s,t)=>s+(Number(t.amount)||0),0);
    const exp = txs.filter(t=>t.type==='expense').reduce((s,t)=>s+(Number(t.amount)||0),0);
    sumEl.innerHTML = txs.length
      ? `<span style="color:var(--sub);font-size:14px;">${txs.length} transaksi</span> &nbsp; <span style="color:var(--green);font-size:14px;">+${fmt(inc)}</span> &nbsp; <span style="color:var(--red);font-size:14px;">-${fmt(exp)}</span>`
      : '';
  }

  const container = document.getElementById('history-tx');
  if(container) {
    if(txs.length) renderChunked(container, txs, t => txCard(t), { chunk: 40 });
    else { if(container._io) container._io.disconnect(); container.innerHTML = '<div class="tx-empty">Tidak ada transaksi</div>'; }
  }
}

function setFilter(el, f) {
  currentFilter = f;
  document.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
  if(el) el.classList.add('active');
  renderHistory();
}

// ─── CHARTS ────────────────────────────────────────────────────────────────
function initDonutChart() {
  if(donutChart) return;
  if(typeof Chart === 'undefined') return;
  const donutEl = document.getElementById('donut-chart');
  if(!donutEl) return;
  donutChart = new Chart(donutEl.getContext('2d'), {
    type:'doughnut',
    data:{ labels:[], datasets:[{ data:[], backgroundColor:[], borderWidth:0, hoverOffset:6 }] },
    options:{
      responsive: true,
      maintainAspectRatio: false,
      cutout:'68%',
      plugins:{ legend:{ position:'bottom', labels:{color:cssVar('--chart-text'),font:{size:12},padding:14,boxWidth:10} } }
    }
  });
}

const chartBase = () => ({ responsive:true, plugins:{ legend:{ labels:{ color:cssVar('--chart-text'), font:{size:12} } } } });

function initCharts() {
  const chartEl = document.getElementById('main-chart');
  if(!chartEl || typeof Chart === 'undefined') return;
  window._chartsWanted = true;   // bootApp sudah meminta grafik: kalau Chart.js baru siap nanti, onChartReady yang membuatnya
  if(mainChart) return;          // jangan dobel di kanvas yang sama
  const ctx = chartEl.getContext('2d');
  const d = getChartData('week');
  mainChart = new Chart(ctx, {
    type:'bar',
    data:{ labels:d.labels, datasets:[
      { label:'Pemasukan',   data:d.inc.map(v=>v||null), backgroundColor:'rgba(74,222,128,.7)',  borderRadius:4, borderSkipped:false, barPercentage:0.5, categoryPercentage:0.9 },
      { label:'Pengeluaran', data:d.exp.map(v=>v||null), backgroundColor:'rgba(248,113,113,.7)', borderRadius:4, borderSkipped:false, barPercentage:0.5, categoryPercentage:0.9 }
    ]},
    options:{ ...chartBase(),
      maintainAspectRatio:false,   // tinggi mengikuti kotak .chart-canvas-box, bukan rasio lebar/tinggi
      skipNull: true,
      scales:{
        y:{ display:false },
        x:{ grid:{display:false}, ticks:{ color:cssVar('--chart-text'), font:{size:12} } }
      }
    }
  });

  fixMainChartSize();   // grafik bisa dibuat saat animasi masuk masih berjalan: ukur ulang

  trendChart = new Chart(document.getElementById('trend-chart').getContext('2d'), {
    type:'line',
    data:{ labels:[], datasets:[
      { label:'Pengeluaran', data:[], borderColor:'#f87171', tension:.4, fill:true, backgroundColor:'rgba(248,113,113,.06)', pointRadius:2, pointBackgroundColor:'#f87171' },
      { label:'Pemasukan',  data:[], borderColor:'#4ade80', tension:.4, fill:true, backgroundColor:'rgba(74,222,128,.04)',  pointRadius:2, pointBackgroundColor:'#4ade80' }
    ]},
    options:{ ...chartBase(), maintainAspectRatio:false, scales:{
      y:{ grid:{color:cssVar('--chart-grid')}, ticks:{color:cssVar('--chart-text'),font:{size:11},callback:v=>fmtShort(v)} },
      x:{ grid:{display:false}, ticks:{color:cssVar('--chart-text'),font:{size:11}} }
    }}
  });
}

function getChartData(period) {
  const now = new Date();
  const txs = walTxs().filter(t => t !== null);

  if(period==='week') {
    const labels=[],inc=[],exp=[];
    const HARI = ['Min','Sen','Sel','Rab','Kam','Jum','Sab'];
    for(let i=6;i>=0;i--) {
      const d=new Date(now); d.setDate(d.getDate()-i);
      const ds=localDateStr(d);
      labels.push([HARI[d.getDay()], '('+d.getDate()+')']);
      const dx=txs.filter(t=>t.date===ds);
      inc.push(dx.filter(t=>t.type==='income').reduce((s,t)=>s+(Number(t.amount)||0),0));
      exp.push(dx.filter(t=>t.type==='expense').reduce((s,t)=>s+(Number(t.amount)||0),0));
    }
    return {labels,inc,exp};
  }

  if(period==='month') {
    const labels=[], inc=[], exp=[];
    for(let w=3;w>=0;w--) {
      const wDates=[];
      for(let d=6;d>=0;d--) {
        const dt=new Date(now); dt.setDate(dt.getDate()-(w*7+d));
        wDates.push(localDateStr(dt));
      }
      const tglAwal = parseInt(wDates[0].slice(8,10));
      const tglAkhir= parseInt(wDates[6].slice(8,10));
      labels.push(['Minggu ke-'+(4-w), '('+tglAwal+'-'+tglAkhir+')']);
      const wInc=wDates.reduce((s,ds)=>s+txs.filter(t=>t.date===ds&&t.type==='income').reduce((x,t)=>x+(Number(t.amount)||0),0),0);
      const wExp=wDates.reduce((s,ds)=>s+txs.filter(t=>t.date===ds&&t.type==='expense').reduce((x,t)=>x+(Number(t.amount)||0),0),0);
      inc.push(wInc);
      exp.push(wExp);
    }
    return {labels,inc,exp};
  }

  const months=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  const inc=new Array(12).fill(0), exp=new Array(12).fill(0);
  const thisYear = now.getFullYear().toString();
  txs.filter(t=>t && t.date && t.date.startsWith(thisYear))
     .forEach(t=>{ const m=parseInt(t.date.slice(5,7))-1; if(t.type==='income')inc[m]+=(Number(t.amount)||0);else exp[m]+=(Number(t.amount)||0); });
  return {labels:months,inc,exp};
}

function switchChartPeriod(el, p) {
  currentChartPeriod = p;
  document.querySelectorAll('.chart-tab').forEach(t=>t.classList.remove('active'));
  if(el) el.classList.add('active');
  const d=getChartData(p);
  mainChart.data.labels=d.labels;
  mainChart.data.datasets[0].data=d.inc.map(v=>v||null);
  mainChart.data.datasets[1].data=d.exp.map(v=>v||null);
  mainChart.update();
}

// ─── RECAP ─────────────────────────────────────────────────────────────────
function setRecapPeriod(el, p) {
  currentRecapPeriod = p;
  document.querySelectorAll('.recap-tab').forEach(t=>t.classList.remove('active'));
  if(el) el.classList.add('active');
  const ms = document.getElementById('recap-month-select');
  const ys = document.getElementById('recap-year-select');
  if(ms) ms.style.display = p==='pilih-bulan' ? 'block' : 'none';
  if(ys) ys.style.display = p==='pilih-tahun' ? 'block' : 'none';
  if(p === 'pilih-bulan') {
    buildRecapSelectors();
    const months = [...new Set(walTxs().filter(t=>t).map(t=>t.date.slice(0,7)))].sort().reverse();
    if(months.length) { currentRecapPeriod = 'ym:' + months[0]; renderRecap(); }
  } else if(p === 'pilih-tahun') {
    buildRecapSelectors();
    const years = [...new Set(walTxs().filter(t=>t).map(t=>t.date.slice(0,4)))].sort().reverse();
    if(years.length) { currentRecapPeriod = 'yr:' + years[0]; renderRecap(); }
  } else {
    renderRecap();
  }
}

function buildRecapSelectors() {
  const months = [...new Set(walTxs().filter(t=>t).map(t=>t.date.slice(0,7)))].sort().reverse();
  const years  = [...new Set(walTxs().filter(t=>t).map(t=>t.date.slice(0,4)))].sort().reverse();
  const activeYm = currentRecapPeriod.startsWith('ym:') ? currentRecapPeriod.slice(3) : (months[0]||'');
  const activeYr = currentRecapPeriod.startsWith('yr:') ? currentRecapPeriod.slice(3) : (years[0]||'');

  const ms = document.getElementById('recap-month-select');
  if(ms && months.length) {
    ms.innerHTML = '<div class="rc-picker-wrap"><div class="rc-picker-label">Pilih Bulan</div><div class="rc-chips" id="rc-month-chips"></div></div>';
    const container = document.getElementById('rc-month-chips');
    months.forEach(m => {
      const [y,mo] = m.split('-');
      const chip = document.createElement('div');
      chip.className = 'rc-chip' + (m===activeYm ? ' active' : '');
      chip.innerHTML = '<span class="rc-chip-month">' + (BULAN_PANJANG[parseInt(mo)] || '') + '</span>';
      chip.addEventListener('click', function() { currentRecapPeriod = 'ym:' + m; buildRecapSelectors(); renderRecap(); });
      container.appendChild(chip);
    });
  }

  const ys = document.getElementById('recap-year-select');
  if(ys && years.length) {
    ys.innerHTML = '<div class="rc-picker-wrap"><div class="rc-picker-label">Pilih Tahun</div><div class="rc-chips" id="rc-year-chips"></div></div>';
    const container = document.getElementById('rc-year-chips');
    years.forEach(y => {
      const chip = document.createElement('div');
      chip.className = 'rc-chip rc-chip-year-only' + (y===activeYr ? ' active' : '');
      chip.textContent = y;
      chip.addEventListener('click', function() { currentRecapPeriod = 'yr:' + y; buildRecapSelectors(); renderRecap(); });
      container.appendChild(chip);
    });
  }
}

function fmtTanggal(ds) {
  if(!ds || typeof ds !== 'string') return '-';
  const parts = ds.split('-');
  if(parts.length < 3) return ds;
  const [y,m,d] = parts;
  return `${parseInt(d)} ${BULAN_PENDEK[parseInt(m)] || ''} ${y}`;
}

function renderRecap() {
  buildRecapSelectors();
  if(currentRecapPeriod==='pilih-bulan' || currentRecapPeriod==='pilih-tahun') return;
  const txs = filterByPeriod(walTxs(), currentRecapPeriod);
  const inc = txs.filter(t=>t && t.type==='income').reduce((s,t)=>s+(Number(t.amount)||0),0);
  const exp = txs.filter(t=>t && t.type==='expense').reduce((s,t)=>s+(Number(t.amount)||0),0);
  const sel = inc - exp;
  const summaryEl = document.getElementById('recap-summary');
  if(summaryEl) {
    summaryEl.innerHTML=`
      <div class="recap-box"><div class="recap-box-label">Pemasukan</div><div class="recap-box-val" style="color:var(--green)">${fmt(inc)}</div></div>
      <div class="recap-box"><div class="recap-box-label">Pengeluaran</div><div class="recap-box-val" style="color:var(--red)">${fmt(exp)}</div></div>
      <div class="recap-box"><div class="recap-box-label">Selisih</div><div class="recap-box-val" style="color:${sel>=0?'var(--green)':'var(--red)'}">${fmt(sel)}</div></div>
      <div class="recap-box"><div class="recap-box-label">Transaksi</div><div class="recap-box-val" style="color:var(--sub)">${txs.length}</div></div>
    `;
  }

  const catMap={};
  txs.filter(t=>t && t.type==='expense').forEach(t=>{ catMap[t.cat]=(catMap[t.cat]||0)+(Number(t.amount)||0); });
  const cats=Object.keys(catMap).sort((a,b)=>catMap[b]-catMap[a]);
  const CAT_COLORS = CAT_HEX;
  const COLS=['#f87171','#fb923c','#facc15','#a78bfa','#34d399','#f472b6','#38bdf8','#fbbf24','#4ade80','#6366f1','#818cf8','#e879f9'];

  if(donutChart) {
    donutChart.data.labels=cats;
    donutChart.data.datasets[0].data=cats.map(c=>catMap[c]);
    donutChart.data.datasets[0].backgroundColor=cats.map((c,i)=>CAT_COLORS[c]||COLS[i%COLS.length]);
    donutChart.update();
  }

  const r = getDateRange(currentRecapPeriod)||{from:'2020-01-01',to:localDateStr(new Date())};
  let tL=[],tI=[],tE=[];
  const from=new Date(r.from), to=new Date(r.to);
  const diffDays = (to-from)/86400000;

  let trendTitle = 'Tren Harian';
  if(currentRecapPeriod.startsWith('ym:')) { const [y,mo]=currentRecapPeriod.slice(3).split('-'); trendTitle='Tren Harian — '+(BULAN_PANJANG[parseInt(mo)] || ''); }
  else if(currentRecapPeriod.startsWith('yr:')) trendTitle='Tren Per Bulan — '+currentRecapPeriod.slice(3);
  const trendTitleEl = document.getElementById('trend-chart-title');
  if(trendTitleEl) trendTitleEl.textContent = trendTitle;

  if(currentRecapPeriod.startsWith('yr:') || diffDays > 60) {
    const mI=new Array(12).fill(0), mE=new Array(12).fill(0);
    txs.forEach(t=>{ const m=parseInt(t.date.slice(5,7))-1; if(t.type==='income') mI[m]+= (Number(t.amount)||0); else mE[m]+= (Number(t.amount)||0); });
    tL=BULAN_PENDEK.slice(1); tI=mI; tE=mE;
  } else {
    for(let d=new Date(from);d<=to;d.setDate(d.getDate()+1)) {
      const ds=localDateStr(d);
      tL.push(['Min','Sen','Sel','Rab','Kam','Jum','Sab'][d.getDay()]+'/'+d.getDate());
      const dx=txs.filter(t=>t.date===ds);
      tI.push(dx.filter(t=>t.type==='income').reduce((s,t)=>s+(Number(t.amount)||0),0));
      tE.push(dx.filter(t=>t.type==='expense').reduce((s,t)=>s+(Number(t.amount)||0),0));
    }
  }
  if(trendChart) {
    trendChart.data.labels=tL;
    trendChart.data.datasets[0].data=tE;
    trendChart.data.datasets[1].data=tI;
    trendChart.update();
  }

  const tbody = document.getElementById('recap-tbody');
  if(tbody) {
    const recapRows = txs.slice().sort((a,b)=>b.date.localeCompare(a.date));
    if(tbody._io) tbody._io.disconnect();
    if(recapRows.length) renderChunked(tbody, recapRows, recapRowHtml, { chunk: 40, row: true });
    else tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--muted);padding:24px;font-size:17px;">Tidak ada transaksi</td></tr>';
  }
}

// ─── BUDGET ────────────────────────────────────────────────────────────────
// Pengeluaran bulan ini per budget, dihitung sekali jalan. Pencocokan sama seperti sebelumnya: nama budget ada di kategori.
function budgetSpentList() {
  const ym = localDateStr(new Date()).slice(0,7);
  const spent = state.budgets.map(() => 0);
  for(const t of walTxs()) {
    if(!t || t.type !== 'expense' || !t.cat || !t.date || !t.date.startsWith(ym)) continue;
    const amt = Number(t.amount) || 0;
    for(let i = 0; i < state.budgets.length; i++) {
      if(t.cat.includes(state.budgets[i].name)) spent[i] += amt;
    }
  }
  return spent;
}

function renderBudgets() {
  const spentList = budgetSpentList();
  const container = document.getElementById('budget-list');
  if(!container) return;

  const sumEl = document.getElementById('budget-summary');
  if(sumEl) {
    const totalLimit = state.budgets.reduce((s,b) => s + (Number(b.limit)||0), 0);
    const totalSpent = spentList.reduce((a,b) => a + b, 0);
    const pctTotal = totalLimit > 0 ? Math.min(100, Math.round(totalSpent/totalLimit*100)) : 0;
    const warn = pctTotal >= 80;
    sumEl.innerHTML = `
      <div class="recap-box">
        <div class="recap-box-label">Total Budget</div>
        <div class="recap-box-val">${fmt(totalLimit)}</div>
      </div>
      <div class="recap-box">
        <div class="recap-box-label">Terpakai ${pctTotal}%</div>
        <div class="recap-box-val" style="color:${warn?'var(--red)':'var(--green)'}">${fmt(totalSpent)}</div>
      </div>`;
  }

  container.innerHTML = state.budgets.map((b, i) => {
    const spent = spentList[i];
    const pct = Math.min(100, Math.round(spent/(b.limit||1)*100));
    const warn = pct >= 80;
    return `<div class="budget-item">
      <div class="budget-row">
        <div class="budget-name"><span class="budget-ico">${_esc(b.icon)}</span><span>${_esc(b.name)}</span></div>
        <div class="budget-actions">
          <button class="icon-btn sm" onclick="editBudgetLimit(${i})" title="Edit limit" aria-label="Edit limit">${ico('pencil')}</button>
          <button class="icon-btn sm danger" onclick="deleteBudget(${i})" title="Hapus" aria-label="Hapus budget">${ico('trash-2')}</button>
        </div>
      </div>
      <div class="budget-meta">
        <div class="budget-pct" style="color:${warn?'var(--red)':'var(--text)'}">${pct}%</div>
        <div class="budget-nums">${fmt(spent)} dari ${fmt(b.limit)}</div>
      </div>
      <div class="budget-track"><div class="budget-fill" style="width:${pct}%;background:${warn?'var(--red)':_esc(b.color)}"></div></div>
    </div>`;
  }).join('');

  checkBudgetAlerts();
}

function editBudgetLimit(i) {
  const b = state.budgets[i];
  const old = document.getElementById('budget-dialog'); if(old) old.remove();
  const div = document.createElement('div'); div.id = 'budget-dialog';
  div.style.cssText = 'position:fixed;inset:0;background:var(--overlay);z-index:999;display:flex;align-items:center;justify-content:center;padding:20px;';
  div.innerHTML = `<div style="background:var(--surface);border-radius:20px;padding:28px 24px;width:100%;max-width:360px;border:1px solid var(--border);">
    <div style="text-align:center;font-size:17px;font-weight:700;margin-bottom:4px;">${_esc(b.icon)} ${_esc(b.name)}</div>
    <div style="text-align:center;font-size:13px;color:var(--muted);margin-bottom:16px;">Ubah batas budget bulanan</div>
    <input id="budget-limit-inp" type="text" inputmode="numeric" placeholder="0"
      style="width:100%;box-sizing:border-box;background:var(--raised);border:1.5px solid var(--border);border-radius:12px;padding:14px 16px;font-size:24px;font-weight:700;color:var(--text);text-align:right;outline:none;"
      oninput="fmtInput(this)"/>
    <div style="display:flex;gap:10px;margin-top:16px;">
      <button onclick="document.getElementById('budget-dialog').remove()" style="flex:1;padding:14px;border-radius:12px;border:1px solid var(--border);background:transparent;color:var(--muted);font-size:15px;cursor:pointer;">Batal</button>
      <button onclick="confirmEditBudget(${i})" style="flex:2;padding:14px;border-radius:12px;border:none;background:var(--text);color:var(--bg);font-size:15px;font-weight:700;cursor:pointer;">Simpan</button>
    </div>
  </div>`;
  document.body.appendChild(div);
  const inp = document.getElementById('budget-limit-inp');
  inp.value = (Number(b.limit)||0).toLocaleString('id-ID');
  inp.dataset.raw = Number(b.limit)||0;
  setTimeout(() => autoFocus(inp), 100);
}

async function confirmEditBudget(i) {
  const n = getRaw('budget-limit-inp');
  if(!n || n <= 0) { showToast('Masukkan nominal yang valid'); return; }
  state.budgets[i].limit = n;
  document.getElementById('budget-dialog').remove();
  save();
  renderBudgets();
  showToast('✓ Budget tersimpan');
}

// ─── GOALS ─────────────────────────────────────────────────────────────────
function renderGoals() {
  const el = document.getElementById('goals-list');
  if(!el) return;
  if(!state.goals.length) {
    el.innerHTML = `<div class="empty-state"><div class="empty-ico">${ico('coins')}</div>Belum ada tabungan.<br>Mulai tambah goal pertamamu!</div>`;
    return;
  }
  el.innerHTML = state.goals.map((g, i) => {
    const current = Number(g.current) || 0;
    const target  = Number(g.target)  || 1;
    const pct     = Math.min(100, Math.round(current / target * 100));
    const fillClass = pct >= 100 ? 'goal-fill-done' : pct >= 60 ? 'goal-fill-high' : pct >= 30 ? 'goal-fill-mid' : 'goal-fill-low';
    const remaining = Math.max(0, target - current);
    return `<div class="card goal-card">
      <div class="goal-row">
        <div class="goal-info">
          <span class="goal-emoji">${_esc(g.icon || '💰')}</span>
          <div style="min-width:0;">
            <div class="goal-name">${_esc(g.name || 'Goal')}</div>
            <div class="goal-dead">${pct < 100 ? ico('calendar') + _esc(g.deadline || '-') : ico('trophy') + 'Tercapai!'}</div>
          </div>
        </div>
        <div class="goal-side">
          <div class="goal-pct" style="color:${pct>=100?'var(--green)':pct>=80?'var(--amber)':'var(--text)'}">${pct}%</div>
          <button class="icon-btn sm danger" onclick="event.stopPropagation();deleteGoal(${i})" title="Hapus" aria-label="Hapus tabungan">${ico('trash-2')}</button>
        </div>
      </div>
      <div class="goal-track">
        <div class="goal-fill ${fillClass}" style="width:${pct}%;transition:width 1s var(--ease-out);"></div>
      </div>
      <div class="goal-vals">
        <div class="goal-amount"><b>${fmt(current)}</b><small>dari ${fmt(target)}</small></div>
        <div class="goal-left">${pct<100 ? 'Sisa<br>'+fmt(remaining) : 'Target<br>tercapai'}</div>
      </div>
      <div class="goal-actions">
        <button class="goal-deposit" onclick="depositGoal(${i})">${ico('plus')}Setor</button>
        <button class="goal-deposit" onclick="withdrawGoal(${i})" style="color:var(--red);border-color:rgba(248,113,113,.3);">${ico('minus')}Tarik</button>
      </div>
    </div>`;
  }).join('');
}

function deleteGoal(i) {
  const g = state.goals[i];
  if(!g) return;
  const old = document.getElementById('del-dialog'); if(old) old.remove();
  const div = document.createElement('div');
  div.id = 'del-dialog';
  div.style.cssText = 'position:fixed;inset:0;background:var(--overlay);z-index:999;display:flex;align-items:center;justify-content:center;padding:20px;';
  div.innerHTML = `<div style="background:var(--surface);border-radius:20px;padding:28px 24px;width:100%;max-width:360px;border:1px solid var(--border);">
    <div style="text-align:center;font-size:17px;font-weight:700;margin-bottom:6px;">Hapus Tabungan?</div>
    <div style="text-align:center;font-size:13px;color:var(--muted);margin-bottom:20px;">${_esc(g.icon || '')} ${_esc(g.name || '')}</div>
    <div style="display:flex;gap:10px;">
      <button onclick="document.getElementById('del-dialog').remove()" style="flex:1;padding:14px;border-radius:12px;border:1px solid var(--border);background:transparent;color:var(--muted);font-size:15px;cursor:pointer;">Batal</button>
      <button onclick="confirmDeleteGoal(${i})" style="flex:1;padding:14px;border-radius:12px;border:none;background:var(--red);color:#fff;font-size:15px;font-weight:700;cursor:pointer;">Hapus</button>
    </div>
  </div>`;
  document.body.appendChild(div);
}
function confirmDeleteGoal(i) { state.goals.splice(i,1); save(); document.getElementById('del-dialog')?.remove(); renderGoals(); showToast('Tabungan dihapus'); }
function depositGoal(i)  { openGoalMoneyDialog(i, true); }
function withdrawGoal(i) { openGoalMoneyDialog(i, false); }

function openGoalMoneyDialog(i, isDeposit) {
  const g=state.goals[i];
  if(!g) return;
  const label=isDeposit?'Setor Dana ke':'Tarik Dana dari', color=isDeposit?'var(--green)':'var(--red)';
  const old=document.getElementById('money-dialog'); if(old) old.remove();
  const div=document.createElement('div'); div.id='money-dialog';
  div.style.cssText='position:fixed;inset:0;background:var(--overlay);z-index:999;display:flex;align-items:center;justify-content:center;padding:20px;';
  div.innerHTML=`<div style="background:var(--surface);border-radius:20px;padding:28px 24px;width:100%;max-width:360px;border:1px solid var(--border);">
    <div style="text-align:center;font-size:13px;color:var(--muted);margin-bottom:4px;">${label}</div>
    <div style="text-align:center;font-size:17px;font-weight:700;margin-bottom:16px;">${_esc(g.name || '')}</div>
    <input id="money-inp" type="text" inputmode="numeric" placeholder="0" oninput="fmtInput(this)"
      style="width:100%;box-sizing:border-box;background:var(--bg);border:1.5px solid var(--border);border-radius:12px;padding:14px 16px;font-size:24px;font-weight:700;color:${color};text-align:right;outline:none;"/>
    <div style="display:flex;gap:10px;margin-top:16px;">
      <button onclick="document.getElementById('money-dialog').remove()" style="flex:1;padding:14px;border-radius:12px;border:1px solid var(--border);background:transparent;color:var(--muted);font-size:15px;cursor:pointer;">Batal</button>
      <button onclick="confirmGoalMoney(${i},${isDeposit})" style="flex:2;padding:14px;border-radius:12px;border:none;background:${color};color:#fff;font-size:15px;font-weight:700;cursor:pointer;">${isDeposit?'Setor':'Tarik'}</button>
    </div>
  </div>`;
  document.body.appendChild(div);
  setTimeout(()=>autoFocus(document.getElementById('money-inp')),100);
}
function confirmGoalMoney(i, isDeposit) {
  const n=getRaw('money-inp'); if(!n||n<=0){showToast('Masukkan jumlah yang valid');return;}
  const g=state.goals[i];
  if(!isDeposit && n>(Number(g.current)||0)){showToast('Dana tidak cukup');return;}
  if(isDeposit) state.goals[i].current = (Number(state.goals[i].current)||0) + n;
  else state.goals[i].current = (Number(state.goals[i].current)||0) - n;
  document.getElementById('money-dialog').remove();
  save(); renderGoals();
  showToast((isDeposit?'Setor ':'Tarik ')+fmt(n)+(isDeposit?' ke ':' dari ')+(g.name||''));
}

// ─── BUDGET NOTIFICATIONS ──────────────────────────────────────────────────
function checkBudgetAlerts() {
  const alerts = [];
  const spentList = budgetSpentList();
  state.budgets.forEach((b, i) => {
    const spent = spentList[i];
    const pct = b.limit > 0 ? Math.round(spent / b.limit * 100) : 0;
    if(pct >= 100) alerts.push({ name: b.name, icon: b.icon, pct, level: 'over' });
    else if(pct >= 80) alerts.push({ name: b.name, icon: b.icon, pct, level: 'warn' });
  });

  const container = document.getElementById('budget-alert-bar');
  if(!container) return;
  if(!alerts.length) { container.innerHTML = ''; container.style.display = 'none'; return; }

  container.style.display = 'block';
  container.innerHTML = alerts.map(a => {
    const isOver = a.level === 'over';
    const bg = isOver ? 'rgba(248,113,113,0.08)' : 'rgba(251,191,36,0.07)';
    const border = isOver ? 'rgba(248,113,113,0.25)' : 'rgba(251,191,36,0.2)';
    const color = isOver ? 'var(--red)' : 'var(--amber)';
    const msg = isOver
      ? `${_esc(a.icon)} <b>${_esc(a.name)}</b> — budget <b>melebihi batas</b> (${a.pct}%)`
      : `${_esc(a.icon)} <b>${_esc(a.name)}</b> — budget hampir habis (${a.pct}%)`;
    return `<div class="budget-alert-item" style="background:${bg};border:1px solid ${border};color:${color};" onclick="goScreen('budget')">${msg}</div>`;
  }).join('');
}

// ─── BUDGET ADD/DELETE ─────────────────────────────────────────────────────
const BUDGET_EMOJIS = ['🍔','🛵','🛒','💊','🎮','📚','🏠','💼','✈️','☕','🎨','🎁','💇','⚽','🎵','💸'];
let budgetEmoji = '💸';

function openAddBudgetModal() {
  budgetEmoji = '💸';
  buildBudgetEmojiRow();
  document.getElementById('new-budget-name').value = '';
  document.getElementById('new-budget-limit').value = '';
  document.getElementById('new-budget-limit').dataset.raw = '0';
  document.getElementById('add-budget-overlay').classList.add('open');
  setTimeout(() => autoFocus(document.getElementById('new-budget-name')), 300);
}

function buildBudgetEmojiRow() {
  const c = document.getElementById('budget-emoji-row');
  if(c) c.innerHTML = BUDGET_EMOJIS.map(e =>
    `<div class="emoji-btn${e===budgetEmoji?' on':''}" onclick="selectBudgetEmoji(this,'${e}')">${e}</div>`
  ).join('');
}

function selectBudgetEmoji(el, e) {
  budgetEmoji = e;
  document.querySelectorAll('#budget-emoji-row .emoji-btn').forEach(b => b.classList.remove('on'));
  if(el) el.classList.add('on');
}

async function saveNewBudget() {
  const name = document.getElementById('new-budget-name').value.trim();
  const limit = getRaw('new-budget-limit');
  if(!name) { showToast('Masukkan nama kategori'); return; }
  if(!limit || limit <= 0) { showToast('Masukkan batas budget yang valid'); return; }
  const colors = ['#f97316','#3b82f6','#ec4899','#a855f7','#10b981','#f59e0b','#06b6d4','#84cc16'];
  state.budgets.push({ name, icon: budgetEmoji, limit, color: colors[state.budgets.length % colors.length] });
  save();
  document.getElementById('add-budget-overlay').classList.remove('open');
  renderBudgets();
  showToast(`Budget "${name}" ditambahkan`);
}

function deleteBudget(i) {
  const b = state.budgets[i];
  if(!b) return;
  const old = document.getElementById('del-dialog'); if(old) old.remove();
  const div = document.createElement('div'); div.id = 'del-dialog';
  div.style.cssText = 'position:fixed;inset:0;background:var(--overlay);z-index:999;display:flex;align-items:center;justify-content:center;padding:20px;';
  div.innerHTML = `<div style="background:var(--surface);border-radius:20px;padding:28px 24px;width:100%;max-width:360px;border:1px solid var(--border);">
    <div style="text-align:center;font-size:17px;font-weight:700;margin-bottom:6px;">Hapus Kategori Budget?</div>
    <div style="text-align:center;font-size:13px;color:var(--muted);margin-bottom:20px;">${_esc(b.icon)} ${_esc(b.name)}</div>
    <div style="display:flex;gap:10px;">
      <button onclick="document.getElementById('del-dialog').remove()" style="flex:1;padding:14px;border-radius:12px;border:1px solid var(--border);background:transparent;color:var(--muted);font-size:15px;cursor:pointer;">Batal</button>
      <button onclick="confirmDeleteBudget(${i})" style="flex:1;padding:14px;border-radius:12px;border:none;background:var(--red);color:#fff;font-size:15px;font-weight:700;cursor:pointer;">Hapus</button>
    </div>
  </div>`;
  document.body.appendChild(div);
}

async function confirmDeleteBudget(i) {
  state.budgets.splice(i, 1);
  save();
  document.getElementById('del-dialog')?.remove();
  renderBudgets();
  showToast('Kategori budget dihapus');
}

// ─── HISTORY DATE FILTER ───────────────────────────────────────────────────

// Rentang bulan berjalan: tanggal 1 sampai tanggal terakhir bulan itu (28/29/30/31 dihitung otomatis)
function monthRangeOf(ymd) {
  const [y, m] = String(ymd).slice(0, 7).split('-').map(Number);
  const last = new Date(y, m, 0).getDate();            // hari ke-0 bulan berikutnya = hari terakhir bulan ini
  const ym = y + '-' + String(m).padStart(2, '0');
  return { from: ym + '-01', to: ym + '-' + String(last).padStart(2, '0') };
}

function applyHistoryMonthDefault() {
  const r = monthRangeOf(todayStr());
  historyDateFrom = r.from;
  historyDateTo   = r.to;
  historyDateAuto = true;
  const f = document.getElementById('hist-date-from');
  const t = document.getElementById('hist-date-to');
  if(f) f.value = r.from;
  if(t) t.value = r.to;
}

function applyHistoryDateFilter() {
  historyDateFrom = document.getElementById('hist-date-from')?.value || '';
  historyDateTo   = document.getElementById('hist-date-to')?.value   || '';
  historyDateAuto = false;                              // sudah diatur manual: jangan ditimpa lagi
  renderHistory();
}

// Tombol ✕: hapus batas tanggal -> tampilkan SEMUA riwayat
function clearHistoryDateFilter() {
  historyDateFrom = ''; historyDateTo = ''; historyDateAuto = false;
  const f = document.getElementById('hist-date-from');
  const t = document.getElementById('hist-date-to');
  if(f) f.value = ''; if(t) t.value = '';
  renderHistory();
}

// ─── GOAL MODAL ────────────────────────────────────────────────────────────
let goalEmoji='💰';
const GOAL_EMOJIS=['💰','💻','🏖️','🛵','🏠','📱','✈️','🛡️','🎓','💍','🏋️','🎮','📷','🎸','🎁','👶'];
function openGoalModal() {
  goalEmoji='💰'; buildGoalEmojiRow();
  document.getElementById('goal-name').value='';
  document.getElementById('goal-target').value='';
  document.getElementById('goal-current').value='';
  document.getElementById('goal-deadline').value='';
  document.getElementById('goal-overlay').classList.add('open');
  setTimeout(()=>autoFocus(document.getElementById('goal-name')),300);
}
function buildGoalEmojiRow() {
  const container = document.getElementById('goal-emoji-row');
  if(container) {
    container.innerHTML = GOAL_EMOJIS.map(e =>
      `<div class="emoji-btn${e===goalEmoji?' on':''}" onclick="selectGoalEmoji(this,'${e}')">${e}</div>`
    ).join('');
  }
}
function selectGoalEmoji(el, e) {
  goalEmoji=e;
  document.querySelectorAll('#goal-emoji-row .emoji-btn').forEach(b=>b.classList.remove('on'));
  if(el) el.classList.add('on');
}
function saveGoal() {
  const name=document.getElementById('goal-name').value.trim();
  const target=getRaw('goal-target'), current=getRaw('goal-current');
  const deadlineRaw=document.getElementById('goal-deadline').value.trim();
  if(!name){showToast('Masukkan nama tabungan');return;}
  if(!target||target<=0){showToast('Masukkan target yang valid');return;}
  if(!deadlineRaw){showToast('Pilih deadline');return;}
  if(dateTooOld(deadlineRaw)) return;
  const parts = deadlineRaw.split('-');
  const deadlineDisplay = parts.length === 3
    ? (BULAN_PENDEK[parseInt(parts[1])] + ' ' + parts[0])
    : deadlineRaw;
  state.goals.push({name,icon:goalEmoji,target,current,deadline:deadlineDisplay,deadlineDate:deadlineRaw,color:'#888'});
  save(); document.getElementById('goal-overlay').classList.remove('open');
  renderGoals();
  showToast('Tabungan "'+name+'" ditambahkan');
}

// ─── EDIT TRANSAKSI ────────────────────────────────────────────────────────
let editingTxId = null;

function openEditTx(id) {
  const tx = state.transactions.find(t => t && String(t.id) === String(id));
  if(!tx) return;
  editingTxId = id;
  renderDrafts();
  const inp = document.getElementById('tx-amount-input');
  const num = Number(tx.amount) || 0;
  if(inp) { inp.value = num > 0 ? num.toLocaleString('id-ID') : ''; inp.dataset.raw = num; }
  document.getElementById('tx-amount').value = num;
  document.getElementById('tx-desc').value = tx.desc || '';
  const catEl = document.getElementById('tx-cat');
  if(catEl) {
    const options = Array.from(catEl.options);
    let matched = options.find(o => o.value === tx.cat);
    if(!matched) matched = options.find(o => o.value.split(' ').slice(1).join(' ') === tx.cat);
    if(!matched) matched = options.find(o => o.value.includes(tx.cat) || tx.cat.includes(o.value));
    if(!matched && tx.cat) { fillCatSelect('tx-cat', tx.cat); matched = { value: tx.cat }; }
    catEl.value = matched ? matched.value : (options[0]?.value || '');
  }
  resetVehicleFields(tx);
  walFill('tx-wallet', tx.wallet);
  const dateEl = document.getElementById('tx-date');
  if(dateEl) dateEl.value = tx.date || todayStr();
  setTxType(tx.type || 'expense');
  document.getElementById('modal-title-tx').textContent = 'Edit Transaksi';
  txStart = txSign();
  document.getElementById('tx-overlay').classList.add('open');
  setTimeout(() => { autoFocus(inp); }, 300);
}

function closeEditMode() {
  editingTxId = null;
  document.getElementById('modal-title-tx').textContent = 'Transaksi Baru';
}

// ─── DOMPET ────────────────────────────────────────────────────────────────
// Uang dipisah menurut tempatnya (tunai, ATM, dan lainnya). Daftarnya sama dengan di aplikasi: [{id, name, emoji}],
// yang pertama selalu dompet utama, dan kosong selama belum pernah menambah dompet. Transaksi tanpa dompet, atau yang dompetnya sudah
// dihapus, dihitung di dompet utama, jadi tidak ada uang yang hilang.
// Dompet utama selalu aktif: semua pemasukan dan pengeluaran masuk ke sana kecuali dipilih lain di form, dan isinya
// tidak bisa diketik. Dompet lain bisa diaktifkan atau dimatikan (active, di dompet pertama): dompet yang mati
// disembunyikan di mana-mana (saldo, transaksi, grafik, laporan, pilihan di form) kecuali di halaman Dompet.
const walOn = () => (state.wallets || []).length > 0;
// on dan utama hanya untuk versi lama: fiturnya sekarang selalu ada
const walMain = () => ({ id: WAL_MAIN, name: 'Dompet utama', emoji: '👛', on: true, utama: 1 });
const walAll = () => walOn() ? state.wallets : [walMain()];
const walFind = id => walAll().find(w => w && w.id === id);
const walReal = id => id && walFind(id) ? id : WAL_MAIN;
const walOf = t => walReal(t.wallet);
const walName = id => (walFind(walReal(id)) || {}).name || 'Dompet utama';
const walEmoji = id => (walFind(walReal(id)) || {}).emoji || '👛';
const walActives = () => { const v = (state.wallets && state.wallets[0] || {}).active, l = Array.isArray(v) ? v.filter(walFind) : []; return [...new Set([WAL_MAIN, ...l])]; };
// Transaksi yang boleh ditampilkan: milik dompet yang aktif saja. Data lengkapnya tetap di state.transactions.
function walTxs() {
  if (!walOn()) return state.transactions;
  const act = walActives();
  return act.length === state.wallets.length ? state.transactions : state.transactions.filter(t => t && act.includes(walOf(t)));
}
// Dompet yang ditawarkan di form: yang aktif, ditambah yang sedang dipakai data lama itu
const walChoices = cur => { const act = walActives(); return walAll().filter(w => w && (act.includes(w.id) || w.id === cur)); };
const walOther = id => walActives().find(x => x !== id) || (state.wallets.find(w => w && w.id !== id) || {}).id || id;
const walFlow = (m, ids) => (ids.includes(walReal(m.wallet2)) ? Number(m.amount) || 0 : 0) - (ids.includes(walReal(m.wallet)) ? Number(m.amount) || 0 : 0);   // pengaruh pindah uang ke jumlah isi dompet
const walLabel = id => walEmoji(id) + ' ' + walName(id);
const rpSigned = n => (n < 0 ? '-' : '') + fmt(n);
let walFilter = '', walEditing = null, moveEditing = null;

function walBalances(until) {
  const m = { [WAL_MAIN]: 0 };
  state.wallets.forEach(w => { if (w) m[w.id] = 0; });
  state.transactions.forEach(t => { if (t && (!until || t.date <= until)) m[walOf(t)] += (t.type === 'income' ? 1 : -1) * (Number(t.amount) || 0); });
  (state.moves || []).forEach(t => { if (t && (!until || t.date <= until)) { m[walReal(t.wallet)] -= Number(t.amount) || 0; m[walReal(t.wallet2)] += Number(t.amount) || 0; } });
  return m;
}
// Pilihan dompet di form: hanya tampil kalau fiturnya menyala dan memang ada yang bisa dipilih
function walFill(id, cur) {
  const opts = walChoices(walReal(cur));
  const el = document.getElementById(id);
  if (!el) return;
  el.closest('.wal-field').hidden = !walOn() || (opts.length < 2 && /^(tx|recur|scan)-/.test(id));
  el.innerHTML = opts.map(w => '<option value="' + _esc(w.id) + '">' + _esc(w.emoji + ' ' + w.name) + '</option>').join('');
  el.value = walReal(cur);
}
function walGet(id) {
  const v = walOn() ? document.getElementById(id)?.value : '';
  return v && v !== WAL_MAIN ? { wallet: v } : {};
}
// Tampilan yang bergantung pada nyala / matinya fitur
function walSync() {
  const cnt = document.getElementById('wallet-count');
  const note = document.getElementById('export-wallets');
  if (note) { note.hidden = !walOn() || walActives().length === state.wallets.length; note.textContent = 'Hanya dompet yang aktif: ' + walChoices().map(w => w.name).join(', ') + '. Nyalakan dompet lain kalau ingin ikut masuk laporan PDF dan Excel.'; }
  if (cnt) cnt.textContent = walAll().length > 1 ? walAll().length + ' dompet, pindah uang' : 'Pisahkan uang di ATM, tunai, dan lainnya';
}
// Sekali saja per akun (tanda "utama" di dompet pertama, ikut tersimpan di database): transaksi lama yang terlanjur ada
// di dompet lain dikembalikan ke dompet utama. Catatan isi awal dompet lain tetap di tempatnya.
function walGather() {
  const o = state.wallets && state.wallets[0];
  if (!o || o.utama) return;
  let n = 0;
  state.transactions.forEach(t => {
    if (!t || walOf(t) === WAL_MAIN || (t.type === 'income' && /^(Saldo awal|Tambah saldo) /.test(t.desc || ''))) return;
    delete t.wallet; t.synced = false; n++;
  });
  o.utama = 1;
  save();
  if (!n) return;
  logActivity('tx_edit', { id: 'dompet', desc: n + ' transaksi pindah dompet', date: todayStr() }, 'Semua → ' + walLabel(WAL_MAIN));
  renderAll();
  showToast(n.toLocaleString('id-ID') + ' transaksi dipindah ke ' + walName(WAL_MAIN));
}
// Nyalakan atau matikan satu dompet; dompet utama tidak bisa dimatikan
function flipWallet(id) {
  if (!walOn() || !walFind(id) || id === WAL_MAIN) return;
  let l = walActives();
  l = l.includes(id) ? l.filter(x => x !== id) : [...l, id];
  state.wallets[0].active = l;
  save(); walSync(); renderAll();
}
function renderWalletFilter() {
  const el = document.getElementById('hist-wallets');
  if (!el) return;
  if (walFilter && (!walOn() || !walActives().includes(walFilter))) walFilter = '';
  el.hidden = !walOn() || walActives().length < 2;
  el.innerHTML = el.hidden ? '' : [{ id: '', emoji: '', name: 'Semua dompet' }, ...walChoices()].map(w =>
    '<div class="wal-pill' + (w.id === walFilter ? ' active' : '') + '" onclick="setWalletFilter(' + _jsArg(w.id) + ')">' + _esc((w.emoji + ' ' + w.name).trim()) + '</div>').join('');
}
function setWalletFilter(id) { walFilter = id; renderHistory(); }
function openWalletHistory(id) {
  walFilter = id;
  historyDateAuto = false; historyDateFrom = ''; historyDateTo = '';          // dari halaman Dompet: semua waktu
  ['hist-date-from', 'hist-date-to'].forEach(x => { const e = document.getElementById(x); if (e) e.value = ''; });
  goScreen('history');
}
function renderWallets() {
  const el = document.getElementById('wallet-list');
  if (!el) return;
  const b = walBalances(null);
  const act = walActives();
  const sw = (w, on) => '<div class="toggle' + (on ? ' on' : '') + '" role="switch" aria-checked="' + on + '" aria-label="Aktifkan ' + _esc(w.name) + '" onclick="event.stopPropagation();flipWallet(' + _jsArg(w.id) + ')"></div>';
  el.innerHTML = walChoices().map(w => '<div class="wal-row" onclick="openWalletHistory(' + _jsArg(w.id) + ')"><span class="wal-ico">' + _esc(w.emoji) + '</span><span class="wal-txt"><span class="wal-name">' + _esc(w.name) +
    '</span><span class="wal-val' + (b[w.id] < 0 ? ' neg' : '') + '">' + rpSigned(b[w.id]) + '</span></span>' + (w.id === WAL_MAIN ? '<span class="wal-always">Selalu aktif</span>' : sw(w, true)) + '<button type="button" class="icon-btn" onclick="event.stopPropagation();openWalletEdit(' + _jsArg(w.id) + ')" title="Ubah" aria-label="Ubah ' + _esc(w.name) + '">' + ico('pencil') + '</button></div>').join('');
  const many = walAll().length > 1;
  const off = walAll().filter(w => w && !act.includes(w.id));
  document.getElementById('wallet-off-sec').hidden = !off.length;
  document.getElementById('wallet-off').innerHTML = off.map(w => '<div class="wal-row small off"><span class="wal-txt"><span class="wal-name">' + _esc(w.emoji + '  ' + w.name) + '</span></span>' + sw(w, false) + '</div>').join('');
  document.getElementById('wallet-off-note').hidden = act.length > 1;
  document.getElementById('wallet-move-btn').hidden = document.getElementById('wallet-movetx-btn').hidden = act.length < 2;
  document.getElementById('wallet-hint').hidden = many;
  const mv = (state.moves || []).filter(m => m && walReal(m.wallet) !== walReal(m.wallet2) && act.includes(walReal(m.wallet)) && act.includes(walReal(m.wallet2))).slice(0, 50);   // dompet yang dihapus melebur ke utama
  document.getElementById('wallet-moves-sec').hidden = !mv.length;
  document.getElementById('wallet-moves').innerHTML = mv.map(m => '<div class="wal-row small" onclick="openMove(' + _jsArg(m.id) + ')"><span class="wal-txt"><span class="wal-move">' + _esc(walLabel(m.wallet)) + ' → ' + _esc(walLabel(m.wallet2)) +
    '</span><span class="wal-name">' + _esc(fmtTanggal(m.date) + (m.time ? ' · ' + m.time : '')) + '</span></span><span class="wal-val">' + fmt(m.amount) + '</span></div>').join('');
  applyBalVis();
}

// Satu emoji utuh, yang terakhir diketik. Emoji diketik lewat keyboard, tanpa daftar pilihan.
function walOneEmoji(el) {
  const cut = s => { s = s.trim(); if (!s) return ''; try { return [...new Intl.Segmenter('id', { granularity: 'grapheme' }).segment(s)].pop().segment; } catch (e) { return [...s].pop(); } };
  const v = cut(el.value.slice(0, el.selectionEnd == null ? undefined : el.selectionEnd)) || cut(el.value);
  if (v !== el.value) el.value = v.length > 32 ? '' : v;
}
function openWalletEdit(id) {
  if (!id && state.wallets.length >= 30) { showToast('Paling banyak 30 dompet'); return; }
  const w = id ? walFind(id) : null;
  walEditing = w ? id : null;
  document.getElementById('wallet-title').textContent = w ? 'Ubah Dompet' : 'Dompet Baru';
  document.getElementById('wallet-emoji').value = w ? w.emoji : '';
  document.getElementById('wallet-name').value = w ? w.name : '';
  const amt = document.getElementById('wallet-amount'); amt.value = ''; amt.dataset.raw = 0;
  document.getElementById('wallet-amount-label').textContent = w ? 'Tambah uang ke dompet ini (boleh kosong)' : 'Uang di dompet ini sekarang (boleh kosong)';
  document.getElementById('wallet-amount-wrap').hidden = id === WAL_MAIN;          // isi dompet utama hanya dari transaksi
  document.getElementById('wallet-auto').hidden = id !== WAL_MAIN;
  document.getElementById('wallet-src-main').textContent = 'Dari ' + walName(WAL_MAIN);
  walSource('new');
  document.getElementById('wallet-del').hidden = !w || id === WAL_MAIN;
  document.getElementById('wallet-overlay').classList.add('open');
}
// Asal uang yang diisikan ke dompet: uang baru (dicatat sebagai pemasukan) atau dipindah dari dompet utama
let _walSrc = 'new';
function walSource(src) {
  if (src) _walSrc = src;
  const main = _walSrc === 'main';
  document.getElementById('wallet-src-new').classList.toggle('active', !main);
  document.getElementById('wallet-src-main').classList.toggle('active', main);
  document.getElementById('wallet-amount-note').textContent = main
    ? 'Dipindah dari ' + walLabel(WAL_MAIN) + (balHidden ? '' : ' yang berisi ' + rpSigned(walBalances(null)[WAL_MAIN])) + '. Isi ' + walName(WAL_MAIN) + ' ikut berkurang.'
    : 'Uang yang belum pernah dicatat. Masuk sebagai pemasukan ke dompet ini.';
}
const walNewId = () => crypto.randomUUID ? crypto.randomUUID() : Date.now() + '_' + Math.random().toString(36).slice(2);
function saveWallet() {
  walOneEmoji(document.getElementById('wallet-emoji'));
  if (!walOn()) state.wallets = [walMain()];
  state.wallets[0].on = true;
  const name = document.getElementById('wallet-name').value.trim(), emoji = document.getElementById('wallet-emoji').value.trim();
  if (!name) { showToast('Isi nama dompet'); return; }
  const same = state.wallets.find(w => w.name.toLowerCase() === name.toLowerCase() && w.id !== walEditing);
  if (same) { showToast('Sudah ada dompet bernama ' + same.name); return; }
  const w = walEditing ? walFind(walEditing) : null;
  if (walEditing && !w) { document.getElementById('wallet-overlay').classList.remove('open'); return; }     // sudah dihapus dari perangkat lain
  const n = walEditing === WAL_MAIN ? 0 : getRaw('wallet-amount') || 0, free = Math.max(0, walBalances(null)[WAL_MAIN]), id = w ? w.id : walNewId();
  if (_walSrc === 'main' && n > free) { showToast(walName(WAL_MAIN) + ' hanya berisi ' + fmt(free) + '. Pilih "Uang baru" kalau uangnya belum pernah dicatat'); return; }
  if (w) Object.assign(w, { name, emoji: emoji || '👛' });
  else {                                                  // dompet baru langsung aktif, jadi bisa dipilih di transaksi
    const act = walActives();
    state.wallets.push({ id, name, emoji: emoji || '💳' });
    state.wallets[0].active = [...act, id];
  }
  if (n > 0 && _walSrc === 'main') walPutMove(null, WAL_MAIN, id, n, todayStr());
  else if (n > 0) {
    const tx = { id: walNewId(), type: 'income', desc: (w ? 'Tambah saldo ' : 'Saldo awal ') + name, cat: '💵 Pendapatan Lainnya', icon: '💵', amount: n, date: todayStr(), time: new Date().toTimeString().slice(0, 5), synced: false, wallet: id };
    state.transactions = dbSortTx([tx, ...state.transactions]);
    logActivity('tx_add', tx);
  }
  save(); walSync(); renderAll();
  document.getElementById('wallet-overlay').classList.remove('open');
  showToast(w ? 'Dompet disimpan' : 'Dompet ditambahkan. Bisa dipilih saat mencatat transaksi');
}
async function deleteWallet() {
  const w = walFind(walEditing);
  if (!w || w.id === WAL_MAIN) return;
  if (!await askConfirm({ title: 'Hapus dompet?', message: w.name + ' dihapus. Uang dan transaksinya pindah ke ' + walName(WAL_MAIN) + ', tidak ada catatan yang hilang.', okText: 'Hapus', danger: true })) return;
  state.wallets = state.wallets.filter(x => x.id !== w.id);
  save(); walSync(); renderAll();
  document.getElementById('wallet-overlay').classList.remove('open');
  showToast('Dompet dihapus');
}

function walPutMove(old, from, to, amount, date) {
  const m = { id: old ? old.id : walNewId(), type: 'transfer', desc: 'Pindah uang', cat: '', icon: '', amount, date, time: old ? old.time : new Date().toTimeString().slice(0, 5), wallet: from, wallet2: to, synced: false };
  state.moves = dbSortTx([m, ...(state.moves || []).filter(x => x && x.id !== m.id)]);
  walLogMove(old ? 'tx_edit' : 'tx_add', m);
}
const walLogMove = (kind, m) => logActivity(kind, { id: m.id, desc: 'Pindah uang ' + fmt(m.amount), date: m.date }, walLabel(m.wallet) + ' → ' + walLabel(m.wallet2));
function walFree(id) {          // isi dompet tanpa menghitung pindah uang yang sedang diubah
  let n = walBalances(null)[id];
  if (moveEditing) { if (walReal(moveEditing.wallet) === id) n += moveEditing.amount; if (walReal(moveEditing.wallet2) === id) n -= moveEditing.amount; }
  return n;
}
function openMove(id) {
  moveEditing = id ? state.moves.find(m => m && m.id === id) || null : null;
  const m = moveEditing, amt = document.getElementById('move-amount');
  walFill('move-from', m ? m.wallet : WAL_MAIN);
  walFill('move-to', m ? m.wallet2 : walOther(WAL_MAIN));
  moveEnds('');
  amt.value = m ? m.amount.toLocaleString('id-ID') : ''; amt.dataset.raw = m ? m.amount : 0;
  document.getElementById('move-date').value = m ? m.date : todayStr();
  document.getElementById('move-title').textContent = m ? 'Ubah Pindah Uang' : 'Pindah Uang';
  document.getElementById('move-del').hidden = !m;
  document.getElementById('move-overlay').classList.add('open');
}

// Pindah banyak transaksi sekaligus ke dompet lain. Uangnya ikut, karena isi dompet dihitung dari transaksinya.
let _mtSel = new Set(), _mtMax = 60, _mtWas = ['', ''];
function openMoveTx() {
  _mtWas = [WAL_MAIN, walOther(WAL_MAIN)];
  walFill('mt-from', _mtWas[0]);
  walFill('mt-to', _mtWas[1]);
  _mtSel = new Set(); _mtMax = 60;
  document.getElementById('mt-search').value = '';
  mtDraw();
  document.getElementById('movetx-overlay').classList.add('open');
}
function mtEnds(side) {
  const a = document.getElementById('mt-from'), b = document.getElementById('mt-to');
  if (a.value === b.value) { if (side === 'from') b.value = _mtWas[0]; else a.value = _mtWas[1]; }
  if (a.value !== _mtWas[0]) { _mtSel.clear(); _mtMax = 60; }
  _mtWas = [a.value, b.value];
  mtDraw();
}
function mtFound() {
  const from = document.getElementById('mt-from').value, q = document.getElementById('mt-search').value.trim().toLowerCase();
  return state.transactions.filter(t => t && walOf(t) === from && (!q || [t.desc, t.cat, t.svc].some(x => (x || '').toLowerCase().includes(q))));
}
function mtDraw() {
  const l = mtFound(), el = document.getElementById('mt-list');
  el.innerHTML = !l.length ? '<div class="tx-empty">Tidak ada transaksi</div>' : l.slice(0, _mtMax).map(t => '<label class="mt-row"><input type="checkbox"' + (_mtSel.has(String(t.id)) ? ' checked' : '') + ' onchange="mtPick(' + _jsArg(t.id) + ',this.checked)"/><span class="wal-txt"><span class="mt-name">' +
    _esc(t.desc || 'Tanpa keterangan') + '</span><span class="wal-name">' + _esc(fmtTanggal(t.date) + ' · ' + (t.cat || '')) + '</span></span><span class="tx-amt ' + (t.type === 'income' ? 'plus' : 'minus') + '">' + (t.type === 'income' ? '+' : '-') + ' ' + fmt(t.amount) + '</span></label>').join('') +
    (l.length > _mtMax ? '<button type="button" class="add-item-btn" style="margin-top:10px;" onclick="_mtMax+=200;mtDraw()">Tampilkan lagi</button>' : '');
  applyBalVis();
  mtSum(l);
}
function mtPick(id, on) { if (on) _mtSel.add(id); else _mtSel.delete(id); mtSum(mtFound()); }
const mtEvery = l => l.length > 0 && l.every(t => _mtSel.has(String(t.id)));
function mtAll() {
  const l = mtFound(), off = mtEvery(l);
  l.forEach(t => off ? _mtSel.delete(String(t.id)) : _mtSel.add(String(t.id)));
  mtDraw();
}
function mtSum(l) {
  const from = document.getElementById('mt-from').value, to = document.getElementById('mt-to').value;
  document.getElementById('mt-count').textContent = l.length.toLocaleString('id-ID') + ' transaksi';
  const all = document.getElementById('mt-all'); all.hidden = !l.length; all.textContent = mtEvery(l) ? 'Batal pilih semua' : 'Pilih semua';
  let net = 0, n = 0;
  state.transactions.forEach(t => { if (t && _mtSel.has(String(t.id))) { n++; net += (t.type === 'income' ? 1 : -1) * (Number(t.amount) || 0); } });
  const go = document.getElementById('mt-go'); go.disabled = !n; go.style.opacity = n ? '' : '.5'; go.textContent = n ? 'Pindahkan ' + n.toLocaleString('id-ID') + ' Transaksi' : 'Pilih transaksinya dulu';
  const b = walBalances(null);
  document.getElementById('mt-after').textContent = n && !balHidden ? 'Isi setelah dipindah: ' + walName(from) + ' ' + rpSigned(b[from] - net) + ', ' + walName(to) + ' ' + rpSigned(b[to] + net) : '';
}
function saveMoveTx() {
  const from = document.getElementById('mt-from').value, to = document.getElementById('mt-to').value;
  let n = 0;
  if (!walFind(to)) { showToast('Dompet tujuan sudah dihapus'); return; }
  state.transactions.forEach(t => {
    if (!t || !_mtSel.has(String(t.id))) return;
    if (to === WAL_MAIN) delete t.wallet; else t.wallet = to;
    t.synced = false; n++;
  });
  if (!n) return;
  save();
  logActivity('tx_edit', { id: 'dompet', desc: n + ' transaksi pindah dompet', date: todayStr() }, walLabel(from) + ' → ' + walLabel(to));
  renderAll();
  document.getElementById('movetx-overlay').classList.remove('open');
  showToast(n.toLocaleString('id-ID') + ' transaksi dipindah ke ' + walName(to));
}

let _moveWas = ['', ''];
function moveEnds(side) {
  const a = document.getElementById('move-from'), b = document.getElementById('move-to');
  if (side && a.value === b.value) { if (side === 'from') b.value = _moveWas[0]; else a.value = _moveWas[1]; }   // memilih yang sama: keduanya bertukar
  _moveWas = [a.value, b.value];
  document.getElementById('move-free').textContent = balHidden ? '' : 'Berisi ' + rpSigned(walFree(a.value));
}
function saveMove() {
  const from = document.getElementById('move-from').value, to = document.getElementById('move-to').value, n = getRaw('move-amount'), date = document.getElementById('move-date').value;
  if (!n) { showToast('Isi jumlah uangnya'); return; }
  if (from === to) { showToast('Pilih dua dompet yang berbeda'); return; }
  if (!date) { showToast('Pilih tanggal'); return; }
  if (dateTooOld(date)) return;
  if (n > walFree(from)) { showToast(walName(from) + ' hanya berisi ' + rpSigned(walFree(from))); return; }
  walPutMove(moveEditing, from, to, n, date);
  save(); renderAll();
  document.getElementById('move-overlay').classList.remove('open');
  showToast(fmt(n) + ' dipindah ke ' + walName(to));
}
async function deleteMove() {
  const m = moveEditing;
  if (!m || !await askConfirm({ title: 'Hapus pindah uang?', message: fmt(m.amount) + ' kembali ke ' + walName(m.wallet) + '.', okText: 'Hapus', danger: true })) return;
  state.moves = state.moves.filter(x => x && x.id !== m.id);
  walLogMove('tx_delete', m);
  save(); renderAll();
  document.getElementById('move-overlay').classList.remove('open');
  showToast('Pindah uang dihapus');
}

// ─── MODAL TRANSAKSI ───────────────────────────────────────────────────────
function formatAmountInput(el) { fmtInput(el); document.getElementById('tx-amount').value = el.dataset.raw; }
function openModal() {
  editingTxId = null;
  renderDrafts();
  const titleEl = document.getElementById('modal-title-tx');
  if(titleEl) titleEl.textContent = 'Transaksi Baru';
  const inp=document.getElementById('tx-amount-input');
  if(inp){inp.value='';} document.getElementById('tx-amount').value='';
  document.getElementById('tx-desc').value='';
  const dateEl = document.getElementById('tx-date');
  if(dateEl) dateEl.value = todayStr();
  resetVehicleFields(null);
  walFill('tx-wallet', '');
  setTxType('expense');
  document.getElementById('tx-overlay').classList.add('open');
  setTimeout(()=>{autoFocus(inp);},300);
}
function closeOverlay(e,id){if(e.target===document.getElementById(id))document.getElementById(id).classList.remove('open');}
function setTxType(t){
  txType=t;
  document.getElementById('tb-exp')?.classList.toggle('on',t==='expense');
  document.getElementById('tb-inc')?.classList.toggle('on',t==='income');
  const wl=document.getElementById('tx-wallet-label'); if(wl) wl.textContent = t==='income' ? 'Masuk ke dompet' : 'Pakai dompet';
}

// ─── TAMBAH BERUNTUN (daftar sementara, baru disimpan saat tekan Simpan) ───
let txDrafts = [];

function addDraftTx() {
  const amount=getRaw('tx-amount-input');
  const desc=document.getElementById('tx-desc').value.trim();
  const cat=document.getElementById('tx-cat').value;
  const icon=cat.split(' ')[0]||'💸';
  const date=document.getElementById('tx-date').value;
  if(!amount||amount<=0){showToast('Masukkan jumlah yang valid');return;}
  if(!desc){showToast('Masukkan keterangan');return;}
  if(!date){showToast('Pilih tanggal transaksi');return;}
  if(dateTooOld(date)) return;
  txDrafts.push({type:txType,desc,cat,icon,amount,date,...getVehicleFields(cat),...walGet('tx-wallet')});
  const inp=document.getElementById('tx-amount-input');
  if(inp){inp.value='';inp.dataset.raw=0;}
  document.getElementById('tx-amount').value='';
  document.getElementById('tx-desc').value='';
  renderDrafts();
  saveTxModalDraft();
  autoFocus(inp);
}

function removeDraftTx(i) {
  txDrafts.splice(i,1);
  renderDrafts();
  saveTxModalDraft();
}

function renderDrafts() {
  const box=document.getElementById('tx-drafts');
  const addBtn=document.getElementById('tx-add-btn');
  const saveBtn=document.getElementById('tx-save-btn');
  const editing=!!editingTxId;
  if(addBtn) addBtn.style.display = editing ? 'none' : '';
  if(saveBtn) saveBtn.textContent = (!editing && txDrafts.length) ? 'Simpan Semua' : 'Simpan';
  if(!box) return;
  box.textContent='';
  if(editing || !txDrafts.length){ box.style.display='none'; return; }
  box.style.display='block';
  let net=0;
  txDrafts.forEach((d,i)=>{
    const sign = d.type==='income' ? 1 : -1;
    net += sign*d.amount;
    const row=document.createElement('div');
    row.style.cssText='display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--border);font-size:14px;';
    const ic=document.createElement('span'); ic.textContent=d.icon;
    const nm=document.createElement('span'); nm.textContent=d.desc+(d.km?' · '+fmtKm(d.km):'')+(d.wallet&&walOn()?' · '+walLabel(d.wallet):'');
    nm.style.cssText='flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
    const am=document.createElement('span'); am.textContent=(sign>0?'+':'−')+fmt(d.amount);
    am.style.cssText='font-weight:600;color:'+(sign>0?'var(--green)':'var(--red)')+';';
    const del=document.createElement('button'); del.textContent='✕';
    del.style.cssText='background:none;border:none;color:var(--muted);font-size:16px;cursor:pointer;padding:2px 6px;';
    del.onclick=()=>removeDraftTx(i);
    row.append(ic,nm,am,del);
    box.appendChild(row);
  });
  const tot=document.createElement('div');
  tot.style.cssText='display:flex;justify-content:space-between;padding:10px 0 2px;font-size:14px;color:var(--sub);';
  const l=document.createElement('span'); l.textContent=txDrafts.length+' transaksi';
  const r=document.createElement('b'); r.textContent='Total '+(net<0?'−':'+')+fmt(net);
  r.style.color = net<0 ? 'var(--red)' : 'var(--green)';
  tot.append(l,r);
  box.appendChild(tot);
}

// Simpan semua isi daftar sekaligus (final)
async function commitTxDrafts() {
  const keepScreen = getActiveScreenName();
  const time=new Date().toTimeString().slice(0,5);
  const created=txDrafts.map((d,i)=>({
    id: crypto.randomUUID ? crypto.randomUUID() : (Date.now()+'_'+i),
    type:d.type, desc:d.desc, cat:d.cat, icon:d.icon,
    amount:d.amount, date:d.date, time, synced:false,
    ...(d.km ? {km:d.km} : {}), ...(d.svc ? {svc:d.svc} : {}), ...(d.wallet ? {wallet:d.wallet} : {})
  }));
  created.forEach(tx=>state.transactions.unshift(tx));
  save();
  created.forEach(tx=>logActivity('tx_add', tx));
  txDrafts=[];
  document.getElementById('tx-overlay').classList.remove('open');
  const amountInp=document.getElementById('tx-amount-input');
  if(amountInp){amountInp.value='';amountInp.dataset.raw=0;}
  document.getElementById('tx-amount').value='';
  document.getElementById('tx-desc').value='';
  document.getElementById('tx-date').value=todayStr();
  resetVehicleFields(null);
  renderDrafts();
  renderAll();   // total & saldo dihitung ulang otomatis
  stayOnScreen(keepScreen);
  const n=created.length;
  showToast((n>1 ? n+' transaksi disimpan' : 'Disimpan')+(navigator.onLine?'':' — terkirim saat online'));
}

async function saveTx() {
  const keepScreen = getActiveScreenName();
  const amount=getRaw('tx-amount-input');
  const desc=document.getElementById('tx-desc').value.trim();
  const cat=document.getElementById('tx-cat').value;
  const icon=cat.split(' ')[0]||'💸';
  const txDateVal=document.getElementById('tx-date').value;
  // Form kosong tapi ada daftar tambahan → simpan daftar saja
  if(!editingTxId && txDrafts.length && !amount && !desc){ return commitTxDrafts(); }
  if(!amount||amount<=0){showToast('Masukkan jumlah yang valid');return;}
  if(!desc){showToast('Masukkan keterangan');return;}
  if(!txDateVal){showToast('Pilih tanggal transaksi');return;}
  if(dateTooOld(txDateVal)) return;
  const now=new Date();

  if(editingTxId) {
    const idx = state.transactions.findIndex(t => t && String(t.id) === String(editingTxId));
    if(idx !== -1) {
      const finalType = txType || state.transactions[idx].type || 'expense';
      const rawTime = state.transactions[idx].time || '';
      const cleanTime = String(rawTime).match(/\d{2}:\d{2}/)
        ? String(rawTime).match(/\d{2}:\d{2}/)[0]
        : new Date().toTimeString().slice(0,5);
      const updated = { ...state.transactions[idx], type:finalType, desc, cat, icon, amount, date:txDateVal, time:cleanTime, synced:false, edited:true };
      delete updated.km; delete updated.svc;
      Object.assign(updated, getVehicleFields(cat));
      if (walOn()) { delete updated.wallet; Object.assign(updated, walGet('tx-wallet')); }
      const diffNote = txDiffNote(state.transactions[idx], updated);
      state.transactions[idx] = updated;
      save();
      logActivity('tx_edit', updated, diffNote);
      document.getElementById('tx-overlay').classList.remove('open');
      closeEditMode();
      renderAll();
      stayOnScreen(keepScreen);
      showToast('Transaksi diperbarui');
    }
    return;
  }

  // Isi form yang sedang terbuka ikut masuk daftar, lalu semuanya disimpan
  txDrafts.push({type:txType,desc,cat,icon,amount,date:txDateVal,...getVehicleFields(cat),...walGet('tx-wallet')});
  return commitTxDrafts();
}

// ─── SINKRON DATABASE ──────────────────────────────────────────────────────
// Tombol sinkron di atas / Pengaturan: sinkron dengan database
async function manualSync() {
  photoSync(true);
  if (!navigator.onLine) { showToast('Tidak ada koneksi'); return; }
  showToast('⏳ Sinkron dengan database...');
  await dbSync('full');
  showToast(dbStatus.state === 'error' ? '⚠️ Sinkron gagal: ' + dbStatus.err : '✓ Tersinkron dengan database');
}

function sanitizeDate(raw) {
  if(!raw) return todayStr();
  const s = String(raw).trim();
  if(/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const bulanMap = {
    'januari':1,'februari':2,'maret':3,'april':4,'mei':5,'juni':6,
    'juli':7,'agustus':8,'september':9,'oktober':10,'november':11,'desember':12,
    'jan':1,'feb':2,'mar':3,'apr':4,'jun':6,'jul':7,'agu':8,'sep':9,'okt':10,'nov':11,'des':12
  };
  const m = s.toLowerCase().match(/(\d{1,2})\s+([a-z]+)\s+(\d{2,4})/);
  if(m) {
    const day   = parseInt(m[1]);
    const month = bulanMap[m[2]];
    let   year  = parseInt(m[3]);
    if(year < 100) year += 2000;
    if(month) return `${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
  }
  const d = new Date(s);
  if(!isNaN(d.getTime())) return localDateStr(d);
  return todayStr();
}

function updateSyncUI(status) {
  document.getElementById('mob-sync-icon')?.classList.toggle('spinning', status === 'syncing');
  const pending=state.transactions.filter(t=>t && !t.synced).length;
  const shown=visiblePending();
  const dot=document.getElementById('sidebar-sync-dot');
  const label=document.getElementById('sidebar-sync-label');
  if(!navigator.onLine){dot?.setAttribute('class','sync-dot offline');if(label)label.textContent='Offline';}
  else if(status==='syncing'){dot?.setAttribute('class','sync-dot syncing');if(label)label.textContent='Sinkronisasi...';}
  else if(status==='error'){dot?.setAttribute('class','sync-dot offline');if(label)label.textContent='Gagal sinkron';}
  else{dot?.setAttribute('class','sync-dot');if(label)label.textContent=shown>0?`${shown} pending`:pending>0?'Menyimpan...':'Tersinkron';}
  const pendingCountEl = document.getElementById('pending-count');
  if(pendingCountEl) pendingCountEl.textContent=shown;
  if(typeof renderDbStatus==='function') renderDbStatus();
}

function checkOffline() {
  const bar = document.getElementById('offline-bar');
  if(bar) bar.classList.toggle('show',!navigator.onLine);
  if (dbWaiting()) renderHomeTx();
  updateSyncUI();
}

// ─── EXPORT PDF ────────────────────────────────────────────────────────────
// File PDF dibuat langsung (bukan lewat dialog cetak). Tata letak mengikuti perangkat yang mengunduh:
//   HP      = A5 tegak, huruf terbaca di layar kecil tanpa zoom
//   Desktop = A4 mendatar, grafik lebar & tabel satu baris per transaksi (tablet ikut desktop)
// Grafik digambar langsung di PDF (tajam walau dizoom).
const JSPDF_CDN = 'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js';
let _pdfBusy = false;

async function ensureJsPDF() {
  if(window.jspdf?.jsPDF) return;
  await loadScriptOnce(JSPDF_CDN);
}

// Yang dicek perangkatnya, bukan lebar jendela: jendela browser laptop yang dikecilkan tetap dapat versi desktop,
// dan HP dalam mode "Situs desktop" tetap dapat versi HP.
function isPhoneDevice() {
  if(navigator.userAgentData?.mobile || /iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent)) return true;
  return !!window.matchMedia?.('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
}

function openExportPDF() {
  const overlay = document.getElementById('pdf-overlay');
  if(overlay) overlay.classList.add('open');
  ensureJsPDF().catch(() => {});   // siapkan library selagi dialog dibuka
}

// Font bawaan PDF tidak mengenal emoji: dibuang supaya tidak jadi karakter acak
const pdfText = s => String(s == null ? '' : s)
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—−]/g, '-').replace(/…/g, '...').replace(/→/g, '->')
  .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ').replace(/\s+/g, ' ').trim();

function buildReportPDF({ txs, periodLabel, rangeLabel, range, username, inclRecap, inclTx, desktop = false }) {
  const { jsPDF } = window.jspdf;
  const [W, H, M] = desktop ? [842, 595, 36] : [420, 595, 24];       // A4 mendatar : A5 tegak
  const CW = W - M * 2, BOTTOM = H - 30;
  const doc = new jsPDF({ unit: 'pt', format: [W, H], orientation: desktop ? 'landscape' : 'portrait', compress: true });
  const C = { ink:'#111827', sub:'#4b5563', rule:'#a3abb8', soft:'#f8f9fb', navy:'#1a1a2e', green:'#15803d', red:'#b91c1c', blue:'#1d4ed8', barIn:'#22c55e', barOut:'#ef4444' };
  const FALLBACK = ['#f87171','#fb923c','#facc15','#34d399','#f472b6','#38bdf8','#6366f1','#a78bfa','#e879f9'];
  let y = M;

  const font = (size, color = C.ink, bold = false) => { doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(color); };
  const text = (t, x, yy, align) => doc.text(t, x, yy, align ? { align } : undefined);
  const box = (x, yy, w, h, color, r = 0) => { doc.setFillColor(color); if(r) doc.roundedRect(x, yy, w, h, r, r, 'F'); else doc.rect(x, yy, w, h, 'F'); };
  const need = h => { if(y + h > BOTTOM) { doc.addPage(); y = M; return true; } return false; };
  const sum = (list, type) => list.reduce((s, t) => s + (t.type === type ? Number(t.amount) || 0 : 0), 0);
  const money = n => (n < 0 ? '-' : '') + fmt(n);
  const catName = c => pdfText(c) || 'Lainnya';
  const heading = (title, keep) => {
    need(24 + keep);
    font(11.5, C.navy, true); text(title, M, y + 10);
    box(M, y + 15, CW, 1, C.navy);
    y += 24;
  };

  const inc = sum(txs, 'income'), exp = sum(txs, 'expense'), bal = inc - exp;

  // ── Kepala laporan ──
  font(18, C.navy, true); text('x-dape', M, y + 14);
  font(9, C.sub); text('Laporan Keuangan' + (pdfText(username) ? '  ·  ' + pdfText(username).slice(0, 30) : ''), M, y + 28);
  font(11, C.ink, true); text(periodLabel, W - M, y + 14, 'right');
  font(9, C.sub); text(rangeLabel, W - M, y + 28, 'right');
  box(M, y + 36, CW, 2, C.navy);
  y += 48;

  // Grafik batang pemasukan vs pengeluaran: per hari (rentang pendek) atau per bulan
  const barChart = () => {
    const from = new Date(range.from + 'T00:00:00'), to = new Date(range.to + 'T00:00:00');
    const daily = (to - from) / 86400000 <= 31;
    let keys = [], labels = [], cut = false;
    if(daily) {
      for(const d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) { keys.push(localDateStr(d)); labels.push(String(d.getDate())); }
    } else {
      for(const d = new Date(from.getFullYear(), from.getMonth(), 1); d <= to; d.setMonth(d.getMonth() + 1)) {
        keys.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'));
        labels.push(BULAN_PENDEK[d.getMonth() + 1] + ' ' + String(d.getFullYear()).slice(2));
      }
      cut = keys.length > 13;                                  // maksimal 13 bulan ("1 Tahun" menyentuh 13 bulan kalender)
      keys = keys.slice(-13); labels = labels.slice(-13);
    }
    const val = type => keys.map(k => sum(txs.filter(t => String(t.date).startsWith(k)), type));
    const vi = val('income'), ve = val('expense'), max = Math.max(1, ...vi, ...ve);

    const ch = desktop ? 145 : 100;
    heading(daily ? 'Arus Kas Harian' : 'Arus Kas Bulanan' + (cut ? ' (13 bulan terakhir)' : ''), ch + 36);
    const lx = desktop ? W - M - 130 : M, ly = desktop ? y - 20 : y;   // desktop: legenda sejajar judul, di kanan
    box(lx, ly, 7, 7, C.barIn, 1.5);       font(8.5, C.sub); text('Pemasukan', lx + 11, ly + 6.5);
    box(lx + 70, ly, 7, 7, C.barOut, 1.5); text('Pengeluaran', lx + 81, ly + 6.5);
    y += desktop ? 6 : 16;
    const left = M + 42, cw = CW - 42, base = y + ch;
    for(let i = 0; i <= 4; i++) {
      const yy = base - ch * i / 4;
      box(left, yy, cw, 0.5, i ? C.rule : C.sub);          // garis nol sedikit lebih gelap
      font(7.5, C.sub); text(i ? pdfText(fmtShort(Math.round(max * i / 4))) : '0', left - 5, yy + 2.5, 'right');
    }
    const slot = cw / keys.length, bw = Math.min(20, slot * 0.34);
    const every = Math.ceil(keys.length / (desktop ? 32 : 16));
    keys.forEach((k, i) => {
      const cx = left + slot * (i + 0.5);
      const hi = ch * vi[i] / max, he = ch * ve[i] / max;
      if(hi > 0) box(cx - bw - 0.5, base - hi, bw, hi, C.barIn);
      if(he > 0) box(cx + 0.5, base - he, bw, he, C.barOut);
      if(i % every === 0) { font(7.5, C.sub); text(labels[i], cx, base + 10, 'center'); }
    });
    y = base + 22;
  };

  // Donat kategori pengeluaran
  const donut = (cx, cy, R, r, parts, total) => {
    let a = -Math.PI / 2;
    parts.forEach(([amt, color]) => {
      const sweep = amt / total * Math.PI * 2, n = Math.max(2, Math.ceil(sweep * 24));
      const pts = [];
      for(let i = 0; i <= n; i++) pts.push([cx + R * Math.cos(a + sweep * i / n), cy + R * Math.sin(a + sweep * i / n)]);
      for(let i = n; i >= 0; i--) pts.push([cx + r * Math.cos(a + sweep * i / n), cy + r * Math.sin(a + sweep * i / n)]);
      doc.setFillColor(color);
      doc.lines(pts.slice(1).map((p, i) => [p[0] - pts[i][0], p[1] - pts[i][1]]), pts[0][0], pts[0][1], [1, 1], 'F', true);
      a += sweep;
    });
  };

  if(inclRecap) {
    // ── Kartu ringkasan ──
    const cw = (CW - 12) / 3;
    [['Pemasukan', inc, C.green, '#d3f5df', '#4fb87a'], ['Pengeluaran', exp, C.red, '#fddcdc', '#e58080'], ['Selisih', bal, bal >= 0 ? C.blue : C.red, '#d9e6fd', '#7d9fe6']]
      .forEach(([label, v, color, bg, edge], i) => {
        const x = M + i * (cw + 6), value = money(v);
        doc.setFillColor(bg); doc.setDrawColor(edge); doc.setLineWidth(0.8);
        doc.roundedRect(x + 0.4, y, cw - 0.8, 40, 5, 5, 'FD');
        font(8.5, C.ink); text(label, x + 8, y + 14);
        font(13, color, true);
        const w = doc.getTextWidth(value);
        if(w > cw - 14) doc.setFontSize(13 * (cw - 14) / w);
        text(value, x + 8, y + 31);
      });
    y += 52;
    font(8.5, C.sub);
    text(txs.length + ' transaksi' + (inc > 0 ? '  ·  Rate tabungan ' + Math.round(bal / inc * 100) + '%' : ''), M, y);
    y += 14;

    barChart();

    const catMap = {};
    txs.filter(t => t.type === 'expense').forEach(t => { const k = t.cat || 'Lainnya'; catMap[k] = (catMap[k] || 0) + (Number(t.amount) || 0); });
    const cats = Object.entries(catMap).sort((a, b) => b[1] - a[1])
      .map(([cat, amt], i) => ({ cat, amt, color: CAT_HEX[cat] || FALLBACK[i % FALLBACK.length] }));
    if(cats.length && exp > 0 && desktop) {
      // Desktop: donat di kiri, daftar kategori dua kolom di kanannya, muat satu halaman dengan grafik
      const R = 74, blockH = R * 2;
      heading('Pengeluaran per Kategori', blockH + 6);
      const top = y + 4;
      donut(M + R, top + R, R, R * 0.62, cats.map(c => [c.amt, c.color]), exp);
      font(8.5, C.sub); text('Total', M + R, top + R - 3, 'center');
      font(12, C.ink, true); text(pdfText(fmtShort(exp)), M + R, top + R + 11, 'center');
      const cols = cats.length > 5 ? 2 : 1, rows = Math.ceil(cats.length / cols);
      const rowH = Math.min(24, blockH / rows), gap = 36, x0 = M + R * 2 + 36;
      const colW = (W - M - x0 - gap) / 2, y0 = top + (blockH - rows * rowH) / 2;
      cats.forEach((c, i) => {
        const x = x0 + Math.floor(i / rows) * (colW + gap), end = x + colW, mid = y0 + (i % rows) * rowH + rowH / 2;
        box(x, mid - 4, 8, 8, c.color, 1.5);
        font(10); text(doc.splitTextToSize(catName(c.cat), 128)[0], x + 14, mid + 3.5);
        font(10, C.ink, true); text(money(c.amt), end - 32, mid + 3.5, 'right');
        font(9, C.sub); text(c.amt / exp < 0.01 ? '<1%' : Math.round(c.amt / exp * 100) + '%', end, mid + 3.5, 'right');
        if((i + 1) % rows && i < cats.length - 1) box(x, mid + rowH / 2 - 0.25, colW, 0.5, C.rule);
      });
      y = top + blockH + 14;
    } else if(cats.length && exp > 0) {
      const R = 56, rowH = 15;
      heading('Pengeluaran per Kategori', Math.min(Math.max(cats.length * rowH, R * 2), 200) + 4);
      const top = y, page = doc.getNumberOfPages();
      donut(M + R, top + R + 2, R, R * 0.62, cats.map(c => [c.amt, c.color]), exp);
      font(7.5, C.sub); text('Total', M + R, top + R - 2, 'center');
      font(9.5, C.ink, true); text(pdfText(fmtShort(exp)), M + R, top + R + 10, 'center');
      const x = M + R * 2 + 16;
      cats.forEach(c => {
        need(rowH);
        box(x, y + 3, 7, 7, c.color, 1.5);
        font(9);
        text(doc.splitTextToSize(catName(c.cat), 108)[0], x + 12, y + 9.5);
        font(9, C.ink, true); text(money(c.amt), W - M - 28, y + 9.5, 'right');
        font(8.5, C.sub); text(c.amt / exp < 0.01 ? '<1%' : Math.round(c.amt / exp * 100) + '%', W - M, y + 9.5, 'right');
        y += rowH;
      });
      if(doc.getNumberOfPages() === page) y = Math.max(y, top + R * 2 + 4);
      y += 14;
    }
  }

  // Lebih baru dulu
  const newestFirst = () => txs.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.time || '').localeCompare(String(a.time || '')));
  const extraOf = t => [pdfText(t.svc), t.km > 0 ? fmtKm(t.km) : ''].filter(Boolean).join('  ·  ');

  // ── Daftar transaksi: desktop (kolom lengkap, pemasukan & pengeluaran terpisah) ──
  if(inclTx && desktop) {
    const col = { date: M + 8, desc: M + 76, cat: M + 340, extra: M + 463, inc: W - M - 126, end: W - M - 8 };
    const tableHead = () => {
      box(M, y, CW, 20, C.navy);
      font(9, '#ffffff', true);
      text('Tanggal', col.date, y + 13.5); text('Keterangan', col.desc, y + 13.5); text('Kategori', col.cat, y + 13.5); text('Rincian', col.extra, y + 13.5);
      text('Pemasukan', col.inc, y + 13.5, 'right'); text('Pengeluaran', col.end, y + 13.5, 'right');
      y += 20;
    };
    heading('Daftar Transaksi (' + txs.length + ')', 120);
    tableHead();
    newestFirst().forEach((t, i) => {
      const isInc = t.type === 'income';
      font(9.5); const desc = doc.splitTextToSize(pdfText(t.desc) || 'Tanpa keterangan', 256);
      font(9);
      const cat = doc.splitTextToSize(catName(t.cat), 118), extra = doc.splitTextToSize(extraOf(t), 104);
      const h = Math.max(desc.length, cat.length, extra.length) * 11.5 + 6;
      if(i && y + h > BOTTOM) box(M, y - 0.5, CW, 0.5, C.rule);   // penutup tabel sebelum pindah halaman
      const top = need(h) || i === 0;                      // baris pertama di halaman: di atasnya sudah ada kepala tabel
      if(top && i) tableHead();
      if(i % 2) box(M, y, CW, h, C.soft);
      if(!top) box(M, y - 0.5, CW, 0.5, C.rule);           // garis pemisah, digambar setelah latar supaya tidak tertutup
      // keterangan berbaris banyak: kolom lain ditaruh di tengah tinggi baris (n = jumlah barisnya sendiri)
      const mid = n => y + 12 + Math.max(0, h - 17.5 - (n - 1) * 10.35) / 2;
      font(9, C.sub); text(pdfText(fmtTanggal(t.date)), col.date, y + 12); text(cat, col.cat, mid(cat.length)); text(extra, col.extra, mid(extra.length));
      font(9.5); text(desc, col.desc, y + 12);
      font(9.5, isInc ? C.green : C.red, true); text((isInc ? '+' : '-') + fmt(t.amount), isInc ? col.inc : col.end, mid(1), 'right');
      y += h;
      if(i === txs.length - 1) box(M, y - 0.5, CW, 0.5, C.rule);
    });
    // Kotak total: satu baris besar di bawah tabel (boleh sedikit melewati batas bawah supaya tidak sendirian di halaman baru)
    const th = 32;
    y += 6;
    if(y + th > BOTTOM + 6) { doc.addPage(); y = M; tableHead(); y += 6; }
    doc.setFillColor('#f1f4f9'); doc.setDrawColor(C.navy); doc.setLineWidth(1);
    doc.roundedRect(M + 0.5, y, CW - 1, th, 5, 5, 'FD');
    const base = y + 21.5;                                   // tepat di tengah kotak
    font(15, C.navy, true); text('Total', col.date, base);
    // angka lurus dengan kolomnya; ukurannya sama untuk keduanya, dikecilkan hanya kalau nilainya miliaran
    const room = col.end - col.inc - 12, widest = Math.max(doc.getTextWidth(money(inc)), doc.getTextWidth(money(exp)));
    const size = Math.min(15, 15 * room / widest);
    font(size, C.green, true); text(money(inc), col.inc, base, 'right');
    font(size, C.red, true); text(money(exp), col.end, base, 'right');
    y += th;
  }

  // ── Daftar transaksi: HP ──
  if(inclTx && !desktop) {
    const col = { date: M + 5, desc: M + 62, cat: M + 207, end: W - M - 5 };
    const tableHead = () => {
      box(M, y, CW, 18, C.navy);
      font(8.5, '#ffffff', true);
      text('Tanggal', col.date, y + 12); text('Keterangan', col.desc, y + 12); text('Kategori', col.cat, y + 12);
      text('Jumlah', col.end, y + 12, 'right');
      y += 18;
    };
    heading('Daftar Transaksi (' + txs.length + ')', 120);
    tableHead();
    newestFirst().forEach((t, i) => {
      const isInc = t.type === 'income';
      font(9.5);
      const desc = doc.splitTextToSize(pdfText(t.desc) || 'Tanpa keterangan', 138);
      const extra = extraOf(t);
      font(8.5);
      const cat = doc.splitTextToSize(catName(t.cat), 70);
      const h = Math.max(desc.length * 11.5 + (extra ? 10 : 0), cat.length * 10.5) + 8;
      if(i && y + h > BOTTOM) box(M, y - 0.5, CW, 0.5, C.rule);   // penutup tabel sebelum pindah halaman
      const top = need(h) || i === 0;                      // baris pertama di halaman: di atasnya sudah ada kepala tabel
      if(top && i) tableHead();
      if(i % 2) box(M, y, CW, h, C.soft);
      if(!top) box(M, y - 0.5, CW, 0.5, C.rule);           // garis pemisah, digambar setelah latar supaya tidak tertutup
      const mid = n => y + 12 + Math.max(0, h - 19.5 - (n - 1) * 9.775) / 2;   // kategori dan jumlah di tengah tinggi baris
      font(8.5, C.sub); text(pdfText(fmtTanggal(t.date)), col.date, y + 12); text(cat, col.cat, mid(cat.length));
      font(9.5); text(desc, col.desc, y + 12);
      if(extra) { font(8, C.sub); text(extra, col.desc, y + 12 + desc.length * 11.5 - 1); }
      font(9.5, isInc ? C.green : C.red, true); text((isInc ? '+' : '-') + fmt(t.amount), col.end, mid(1), 'right');
      y += h;
      if(i === txs.length - 1) box(M, y - 0.5, CW, 0.5, C.rule);
    });
  }

  const pages = doc.getNumberOfPages();
  for(let p = 1; p <= pages; p++) {
    doc.setPage(p);
    font(8, '#6b7280');
    text('x-dape  ·  dibuat ' + pdfText(fmtTanggal(todayStr())), M, H - 14);
    text(p + ' / ' + pages, W - M, H - 14, 'right');
  }
  return doc;
}

async function exportPDF() {
  if(_pdfBusy) return;
  const inclTx    = document.getElementById('pdf-opt-tx')?.checked;
  const inclRecap = document.getElementById('pdf-opt-recap')?.checked;
  const period    = document.getElementById('pdf-period')?.value || 'month';

  if(!inclTx && !inclRecap) { showToast('Pilih minimal satu konten'); return; }

  const txs = filterByPeriod(walTxs(), period).filter(t => t);
  if(!txs.length) { showToast('Tidak ada transaksi pada periode ini'); return; }

  _pdfBusy = true;
  showToast('⏳ Membuat PDF...');
  try {
    try { await ensureJsPDF(); } catch(e) { showToast('Gagal memuat library PDF — cek koneksi internet'); return; }
    const dates = txs.map(t => String(t.date)).sort();
    const range = getDateRange(period) || { from: dates[0], to: dates[dates.length - 1] };
    const doc = buildReportPDF({
      txs, range, inclRecap, inclTx,
      desktop: !isPhoneDevice(),
      periodLabel: exportPeriodLabel(period),
      rangeLabel: pdfText(fmtTanggal(range.from) + ' - ' + fmtTanggal(range.to)),
      username: window._userName || ''
    });
    doc.save('xdape-laporan-' + exportPeriodLabel(period, 'file') + '-' + todayStr() + '.pdf');
    document.getElementById('pdf-overlay')?.classList.remove('open');
    showToast('✓ PDF diunduh — buka dari notifikasi atau folder Download');
  } catch(err) {
    showToast('Gagal membuat PDF: ' + err.message);
    console.error('exportPDF error:', err);
  } finally {
    _pdfBusy = false;
  }
}

function exportCSV() {
  document.getElementById('csv-overlay').classList.add('open');
  ensureExcelJS().catch(() => {});   // siapkan library Excel selagi dialog dibuka
}

function exportCSVPlain() {
  const rows = [['ID','Tanggal','Waktu','Tipe','Keterangan','Kategori','Jumlah','Synced']];
  walTxs().filter(t=>t).forEach(t=>
    rows.push([t.id,t.date,t.time||'',t.type,t.desc,t.cat,t.amount,t.synced?'ya':'tidak'])
  );
  const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = 'data:text/csv;charset=utf-8,\uFEFF' + encodeURIComponent(csv);
  a.download = 'xdape-' + todayStr() + '.csv';
  a.click();
  showToast('✓ CSV berhasil diunduh');
}

// ─── EXPORT JSON (format backup Ollo v3) ───────────────────────────────────
// Struktur mengikuti file ollo_backup_v3_*.json. Hash manifest dihitung sama seperti Ollo:
// sha256 dari JSON kompak, key terurut, array tetap urut, angka desimal (double) ditulis "123.0".
const OLLO_CATEGORIES = [{"id":1,"externalId":"food","name":"Food & Drink","iconPath":"fastfood","type":"expense","colorValue":-26624,"sortOrder":0,"subCategories":[{"id":"breakfast","name":"Breakfast","iconPath":"bakery_dining"},{"id":"lunch","name":"Lunch","iconPath":"lunch_dining"},{"id":"dinner","name":"Dinner","iconPath":"dinner_dining"},{"id":"eateries","name":"Eateries","iconPath":"restaurant"},{"id":"snacks","name":"Snacks","iconPath":"icecream"},{"id":"drinks","name":"Drinks","iconPath":"coffee"},{"id":"groceries","name":"Groceries","iconPath":"local_grocery_store"},{"id":"delivery","name":"Delivery","iconPath":"delivery_dining"},{"id":"alcohol","name":"Alcohol","iconPath":"liquor"},{"id":"fruits","name":"Fruits","iconPath":"apple"},{"id":"coffee","name":"Coffee","iconPath":"coffee"},{"id":"street_food","name":"Street Food","iconPath":"storefront"}]},{"id":2,"externalId":"transport","name":"Transport","iconPath":"directions_bus","type":"expense","colorValue":-10011977,"sortOrder":1,"subCategories":[{"id":"bus","name":"Bus","iconPath":"directions_bus"},{"id":"train","name":"Train","iconPath":"train"},{"id":"taxi","name":"Taxi","iconPath":"local_taxi"},{"id":"fuel","name":"Fuel","iconPath":"local_gas_station"},{"id":"parking","name":"Parking","iconPath":"local_parking"},{"id":"maintenance","name":"Maintenance","iconPath":"car_repair"},{"id":"insurance","name":"Insurance","iconPath":"security"},{"id":"toll","name":"Toll","iconPath":"toll"},{"id":"online_transport","name":"Online Transport","iconPath":"two_wheeler"},{"id":"flight","name":"Flight","iconPath":"flight_takeoff"}]},{"id":3,"externalId":"shopping","name":"Shopping","iconPath":"shopping_bag","type":"expense","colorValue":-16537100,"sortOrder":2,"subCategories":[{"id":"clothes","name":"Clothes","iconPath":"checkroom"},{"id":"electronics","name":"Electronics","iconPath":"devices"},{"id":"home","name":"Home","iconPath":"home"},{"id":"beauty","name":"Beauty","iconPath":"face"},{"id":"gifts","name":"Gifts","iconPath":"card_giftcard"},{"id":"software","name":"Software","iconPath":"developer_board"},{"id":"tools","name":"Tools","iconPath":"build"},{"id":"shoes","name":"Shoes","iconPath":"snowshoeing"},{"id":"online_shopping","name":"Online Shopping","iconPath":"shopping_cart"},{"id":"skincare","name":"Skincare","iconPath":"face_retouching_natural"}]},{"id":4,"externalId":"housing","name":"Housing","iconPath":"house","type":"expense","colorValue":-12627531,"sortOrder":3,"subCategories":[{"id":"rent","name":"Rent","iconPath":"real_estate_agent"},{"id":"mortgage","name":"Mortgage","iconPath":"account_balance"},{"id":"utilities","name":"Utilities","iconPath":"lightbulb"},{"id":"internet","name":"Internet","iconPath":"wifi"},{"id":"maintenance","name":"Maintenance","iconPath":"plumbing"},{"id":"furniture","name":"Furniture","iconPath":"chair"},{"id":"services","name":"Services","iconPath":"cleaning_services"},{"id":"laundry","name":"Laundry","iconPath":"local_laundry_service"},{"id":"pulsa_and_data","name":"Pulsa & Data","iconPath":"signal_cellular_alt"},{"id":"electricity","name":"Electricity","iconPath":"electric_bolt"},{"id":"cleaning_supplies","name":"Cleaning Supplies","iconPath":"cleaning_services"}]},{"id":5,"externalId":"entertainment","name":"Entertainment","iconPath":"movie","type":"expense","colorValue":-3285959,"sortOrder":4,"subCategories":[{"id":"movies","name":"Movies","iconPath":"movie"},{"id":"games","name":"Games","iconPath":"sports_esports"},{"id":"streaming","name":"Streaming","iconPath":"live_tv"},{"id":"events","name":"Events","iconPath":"event_seat"},{"id":"hobbies","name":"Hobbies","iconPath":"palette"},{"id":"travel","name":"Travel","iconPath":"flight"},{"id":"music","name":"Music","iconPath":"music_note"}]},{"id":6,"externalId":"health","name":"Health","iconPath":"medical_services","type":"expense","colorValue":-11751600,"sortOrder":5,"subCategories":[{"id":"doctor","name":"Doctor","iconPath":"medical_services"},{"id":"pharmacy","name":"Pharmacy","iconPath":"local_pharmacy"},{"id":"gym","name":"Gym","iconPath":"fitness_center"},{"id":"insurance","name":"Insurance","iconPath":"health_and_safety"},{"id":"mental_health","name":"Mental Health","iconPath":"self_improvement"},{"id":"sports","name":"Sports","iconPath":"sports_soccer"}]},{"id":7,"externalId":"education","name":"Education","iconPath":"school","type":"expense","colorValue":-8825528,"sortOrder":6,"subCategories":[{"id":"tuition","name":"Tuition","iconPath":"school"},{"id":"books","name":"Books","iconPath":"menu_book"},{"id":"courses","name":"Courses","iconPath":"cast_for_education"},{"id":"supplies","name":"Supplies","iconPath":"backpack"},{"id":"stationery","name":"Stationery","iconPath":"edit"}]},{"id":8,"externalId":"personal","name":"Personal","iconPath":"person","type":"expense","colorValue":-10011977,"sortOrder":7,"subCategories":[{"id":"haircut","name":"Haircut","iconPath":"content_cut"},{"id":"spa","name":"Spa","iconPath":"spa"},{"id":"cosmetics","name":"Cosmetics","iconPath":"brush"}]},{"id":9,"externalId":"financial","name":"Financial","iconPath":"attach_money","type":"expense","colorValue":-16738680,"sortOrder":8,"subCategories":[{"id":"taxes","name":"Taxes","iconPath":"receipt_long"},{"id":"fees","name":"Fees","iconPath":"payments"},{"id":"fines","name":"Fines","iconPath":"gavel"},{"id":"insurance","name":"Insurance","iconPath":"shield"},{"id":"donation","name":"Donation","iconPath":"volunteer_activism"},{"id":"zakat","name":"Zakat","iconPath":"handshake"}]},{"id":10,"externalId":"family","name":"Family","iconPath":"family_restroom","type":"expense","colorValue":-769226,"sortOrder":9,"subCategories":[{"id":"childcare","name":"Childcare","iconPath":"child_care"},{"id":"toys","name":"Toys","iconPath":"toys"},{"id":"school","name":"School","iconPath":"school"},{"id":"pets","name":"Pets","iconPath":"pets"},{"id":"baby_gear","name":"Baby Gear","iconPath":"child_care"}]},{"id":11,"externalId":"system","name":"System","iconPath":"settings","type":"expense","colorValue":-6381922,"sortOrder":10,"subCategories":[{"id":"adjustment","name":"Adjustment","iconPath":"tune"},{"id":"fees","name":"Fees","iconPath":"payments"}]},{"id":12,"externalId":"friend","name":"Friend","iconPath":"group","type":"expense","colorValue":-5317,"sortOrder":11,"subCategories":[{"id":"transfer","name":"Transfer","iconPath":"send"},{"id":"treat","name":"Treat","iconPath":"restaurant"},{"id":"refund","name":"Refund","iconPath":"undo"},{"id":"loan","name":"Loan","iconPath":"attach_money"},{"id":"gift","name":"Gift","iconPath":"card_giftcard"}]},{"id":13,"externalId":"pets","name":"Pets","iconPath":"pets","type":"expense","colorValue":-21696,"sortOrder":12,"subCategories":[{"id":"pets","name":"Pets","iconPath":"pets"},{"id":"pet_food","name":"Pet Food","iconPath":"restaurant"},{"id":"vet","name":"Vet","iconPath":"medical_services"},{"id":"toys","name":"Toys","iconPath":"toys"},{"id":"accessories","name":"Accessories","iconPath":"checkroom"},{"id":"grooming","name":"Grooming","iconPath":"content_cut"}]},{"id":14,"externalId":"salary","name":"Salary","iconPath":"attach_money","type":"income","colorValue":-11751600,"sortOrder":0,"subCategories":[{"id":"monthly","name":"Monthly","iconPath":"calendar_today"},{"id":"weekly","name":"Weekly","iconPath":"date_range"},{"id":"bonus","name":"Bonus","iconPath":"star"},{"id":"overtime","name":"Overtime","iconPath":"access_time"}]},{"id":15,"externalId":"business","name":"Business","iconPath":"store","type":"income","colorValue":-16738680,"sortOrder":1,"subCategories":[{"id":"sales","name":"Sales","iconPath":"sell"},{"id":"services","name":"Services","iconPath":"design_services"},{"id":"profit","name":"Profit","iconPath":"trending_up"}]},{"id":16,"externalId":"investments","name":"Investments","iconPath":"trending_up","type":"income","colorValue":-7617718,"sortOrder":2,"subCategories":[{"id":"dividends","name":"Dividends","iconPath":"pie_chart"},{"id":"interest","name":"Interest","iconPath":"savings"},{"id":"crypto","name":"Crypto","iconPath":"currency_bitcoin"},{"id":"stocks","name":"Stocks","iconPath":"show_chart"},{"id":"real_estate","name":"Real Estate","iconPath":"domain"}]},{"id":17,"externalId":"gifts_income","name":"Gifts","iconPath":"card_giftcard","type":"income","colorValue":-6543440,"sortOrder":3,"subCategories":[{"id":"birthday","name":"Birthday","iconPath":"cake"},{"id":"holiday","name":"Holiday","iconPath":"celebration"},{"id":"allowance","name":"Allowance","iconPath":"attach_money"}]},{"id":18,"externalId":"other_income","name":"Other","iconPath":"more_horiz","type":"income","colorValue":-6381922,"sortOrder":4,"subCategories":[{"id":"refunds","name":"Refunds","iconPath":"undo"},{"id":"grants","name":"Grants","iconPath":"school"},{"id":"lottery","name":"Lottery","iconPath":"casino"},{"id":"selling","name":"Selling","iconPath":"storefront"}]}];
const OLLO_SETTING_KEYS = ["transaction_color_theme","main_card_theme","dark_card_theme","ollo_theme_mode","icon_pack","menu_color_theme","language_code","voice_language_code","currency_code","default_input_currency_code","dashboard_menu_order","gamification_settings","gamification_unlocked_badge_ids","gamification_best_streak","gamification_peak_total_xp","gamification_badge_first_unlock_at","gamification_financial_freedom_target","bar_style_pref","default_home_view_pref","adv_mask_char","adv_show_format","adv_number_locale","adv_show_decimals","balance_visibility","show_total_balance","transaction_list_style_pref","wallet_ordering_type","wallet_manual_order","wallet_default_wallet_id","anim_tap_enabled","anim_page_enabled","anim_list_enabled","widget_theme","widget_opacity","widget_use_poppins","widget_font_size","custom_card_background_image","free_voice_uses_remaining","free_scan_uses_remaining","free_chat_uses_remaining","free_export_uses_remaining","notification_daily_enabled","notification_daily_hour","notification_daily_minute","notification_weekly_enabled","notification_monthly_enabled","notification_bill_enabled","notification_debt_enabled","notification_recurring_enabled"];
const OLLO_SYNC_TABLES = ["wallets","transactions","categories","budgets","sub_budgets","recurring_transactions","saving_goals","saving_logs","bills","wishlists","debts","bank_cards","smart_notes","exchange_rates","user_assets","investment_positions","asset_price_history","transaction_tags","transaction_tag_assignments","installment_plans","metal_lots","metal_prices","household_members","asset_activities","transaction_locations"];
const OLLO_DOUBLE_KEYS = new Set(['amount','convertedAmount','transferAmount','assetAmount','conversionRateToWallet','rate']);
const OLLO_INCOME_CATS = new Set(['salary','business','investments','gifts_income','other_income']);
// kategori x-dape -> [kategori Ollo, sub-kategori Ollo]
const OLLO_CAT_MAP = {
  'makanan': ['food', null],
  'minuman': ['food', 'drinks'],
  'transport': ['transport', null],
  'belanja': ['shopping', null],
  'kesehatan': ['health', null],
  'olahraga': ['health', 'sports'],
  'hiburan': ['entertainment', null],
  'digital & subscription': ['shopping', 'software'],
  'pendidikan': ['education', null],
  'rumah': ['housing', null],
  'keuangan / finansial': ['financial', null],
  'gaji': ['salary', null],
  'perawatan diri': ['personal', null],
  'tagihan & utilitas': ['housing', 'utilities'],
  'perawatan kendaraan': ['transport', 'maintenance'],
  'perjalanan & liburan': ['entertainment', 'travel'],
  'keluarga': ['family', null],
  'lembur': ['salary', 'overtime'],
  'bonus & tunjangan': ['salary', 'bonus'],
  'freelance & proyek': ['business', 'services'],
  'bisnis & usaha': ['business', null],
  'hadiah & pemberian': ['gifts_income', null],
  'hasil investasi': ['investments', null]
};

// SHA-256 murni JS (sinkron, tidak butuh HTTPS seperti crypto.subtle)
const _OLLO_K = new Uint32Array([
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
]);
function ollSha256(str) {
  const msg = new TextEncoder().encode(str);
  const l = msg.length;
  const total = ((l + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(total);
  buf.set(msg); buf[l] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(total - 8, Math.floor(l / 0x20000000));
  dv.setUint32(total - 4, (l << 3) >>> 0);
  const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
  const w = new Uint32Array(64);
  const rr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < total; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rr(w[i-15],7) ^ rr(w[i-15],18) ^ (w[i-15] >>> 3);
      const s1 = rr(w[i-2],17) ^ rr(w[i-2],19)  ^ (w[i-2]  >>> 10);
      w[i] = (w[i-16] + s0 + w[i-7] + s1) >>> 0;
    }
    let [a,b,c,d,e,f,g,h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rr(e,6) ^ rr(e,11) ^ rr(e,25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + _OLLO_K[i] + w[i]) >>> 0;
      const S0 = rr(a,2) ^ rr(a,13) ^ rr(a,22);
      const mj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + mj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0]+=a; H[1]+=b; H[2]+=c; H[3]+=d; H[4]+=e; H[5]+=f; H[6]+=g; H[7]+=h;
  }
  const out = new Uint8Array(32);
  const odv = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) odv.setUint32(i * 4, H[i]);
  return out;
}
const ollHex = bytes => Array.from(bytes, x => x.toString(16).padStart(2, '0')).join('');

// UUID tetap (deterministik) dari id transaksi x-dape -> export ulang tidak bikin duplikat
function ollUuidFrom(seed) {
  const b = ollSha256(seed).slice(0, 16);
  b[6] = (b[6] & 0x0f) | 0x50; b[8] = (b[8] & 0x3f) | 0x80;
  const h = ollHex(b);
  return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);
}
const ollUuid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : ollUuidFrom('r' + Math.random() + Date.now());

// JSON kompak. sorted=true -> key terurut (untuk hash). Key di OLLO_DOUBLE_KEYS ditulis "123.0".
function ollSerialize(v, key, sorted) {
  if (v === null || v === undefined) return 'null';
  if (Array.isArray(v)) return '[' + v.map(x => ollSerialize(x, key, sorted)).join(',') + ']';
  if (typeof v === 'number') {
    if (!isFinite(v)) return 'null';
    return (OLLO_DOUBLE_KEYS.has(key) && Number.isInteger(v)) ? v.toFixed(1) : String(v);
  }
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'string') return JSON.stringify(v);
  const ks = sorted ? Object.keys(v).sort() : Object.keys(v);
  return '{' + ks.map(k => JSON.stringify(k) + ':' + ollSerialize(v[k], k, sorted)).join(',') + '}';
}

function ollMapCategory(cat, type) {
  const key = String(cat || '').replace(/^[^\p{L}\p{N}]+/u, '').trim().toLowerCase();
  const isInc = type === 'income';
  let [cid, sid] = OLLO_CAT_MAP[key] || [null, null];
  if (!cid)                                          { cid = isInc ? 'other_income' : 'personal'; sid = null; } // "Lainnya" / tak dikenal
  else if (isInc && !OLLO_INCOME_CATS.has(cid))      { cid = 'other_income'; sid = null; }
  else if (!isInc && OLLO_INCOME_CATS.has(cid))      { cid = 'personal'; sid = null; }
  const c = OLLO_CATEGORIES.find(x => x.externalId === cid);
  const s = (sid && c) ? c.subCategories.find(x => x.id === sid) : null;
  return {
    categoryId: cid,
    subCategoryId: s ? s.id : null,
    subCategoryName: s ? s.name : null,
    subCategoryIcon: s ? s.iconPath : null
  };
}

// tanggal+jam lokal x-dape -> ISO UTC (Ollo menyimpan UTC)
function ollToUtcIso(date, time) {
  const dm = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(date || ''));
  if (!dm) return null;
  const tm = /(\d{1,2}):(\d{2})/.exec(String(time || ''));
  const d = new Date(+dm[1], +dm[2] - 1, +dm[3], tm ? +tm[1] : 12, tm ? +tm[2] : 0, 0, 0);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

function ollBuildBackup(txs) {
  const now = new Date();
  const p2 = n => String(n).padStart(2, '0');
  const iso6 = dt => dt.toISOString().replace('Z', '000Z');

  let skipped = 0;
  const items = [];
  txs.forEach((t, idx) => {
    const iso = ollToUtcIso(t.date, t.time);
    if (!iso) { skipped++; return; }
    items.push({ t, iso, idx });
  });
  // id naik dari yang paling lama; daftar akhir terbaru di atas (seperti file Ollo)
  items.sort((a, b) => a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : b.idx - a.idx);

  const transactions = items.map((it, i) => {
    const t = it.t;
    const type = t.type === 'income' ? 'income' : 'expense';
    const cat = ollMapCategory(t.cat, type);
    return {
      id: i + 1,
      title: String(t.desc || '') || String(t.cat || '').replace(/^[^\p{L}\p{N}]+/u, '').trim(),
      amount: Math.abs(Number(t.amount)) || 0,
      date: it.iso,
      type,
      status: 'completed',
      note: t.note ? String(t.note) : '',
      walletId: 'cash_default',
      destinationWalletId: null,
      categoryId: cat.categoryId,
      categoryName: null,
      currencyCode: 'IDR',
      convertedAmount: null,
      walletCurrencyCode: 'IDR',
      conversionRateToWallet: null,
      conversionSource: null,
      conversionObservedAt: null,
      subCategoryId: cat.subCategoryId,
      subCategoryName: cat.subCategoryName,
      subCategoryIcon: cat.subCategoryIcon,
      imagePaths: [],
      transferAmount: null,
      isExcluded: false,
      isBalanceExcluded: false,
      assetCode: null,
      assetAmount: null,
      externalId: ollUuidFrom('xdape-tx:' + t.id),
      savingsGoalExternalId: null,
      recordedBy: null
    };
  }).reverse();

  const settings = {};
  OLLO_SETTING_KEYS.forEach(k => { settings[k] = null; });

  const data = {
    wallets: [],
    categories: OLLO_CATEGORIES,
    transactions,
    debts: [], budgets: [], subBudgets: [], bills: [], recurring: [], wishlists: [],
    smartNotes: [], savingGoals: [], savingLogs: [], cards: [],
    profile: { name: 'User', profileImagePath: null, email: null, budgetCycleStartDay: 1, firstDayOfWeek: 1, currencyCode: 'IDR' },
    assets: [], userAssets: [], investmentPositions: [], transactionTags: [], transactionTagAssignments: [],
    installmentPlans: [], metalLots: [], metalPrices: [], assetActivities: [], transactionLocations: [],
    householdMembers: [],
    settings
  };

  const sections = {};
  Object.keys(data).forEach(k => {
    const v = data[k];
    sections[k] = {
      kind: k === 'profile' ? 'singleton' : (k === 'settings' ? 'preferences' : 'records'),
      count: Array.isArray(v) ? v.length : (k === 'profile' ? 1 : Object.keys(v).length),
      sha256: ollHex(ollSha256(ollSerialize(v, k, true)))
    };
  });

  const tables = {};
  OLLO_SYNC_TABLES.forEach(n => { tables[n] = { total: 0, dirty: 0, without_server_id: 0 }; });
  tables.transactions.total = transactions.length;
  tables.categories.total = OLLO_CATEGORIES.length;

  const off = -now.getTimezoneOffset();
  const tzName = ({ 480: 'WITA', 420: 'WIB', 540: 'WIT' })[off] ||
    ((new Intl.DateTimeFormat('en', { timeZoneName: 'short' }).formatToParts(now).find(p => p.type === 'timeZoneName') || {}).value) || 'UTC';
  const exportId = ollUuid();

  const backup = {
    version: 3,
    sync_instance_id: ollUuid(),
    timestamp: iso6(now),
    data,
    metadata: {
      metadata_version: 1,
      export_id: exportId,
      // identitas app disamakan dengan file backup Ollo contoh supaya lolos pengecekan saat import
      app: { platform: 'android', build_mode: 'release', version: '2.0.0', build_number: '325', package_name: 'com.ollo.ollo', status: 'available' },
      database: { schema_version: 65 },
      snapshot: {
        started_at_utc: iso6(now),
        captured_at_utc: iso6(now),
        local_utc_offset_minutes: off,
        local_timezone_name: tzName,
        database_consistency: 'coordinated_database_transaction',
        settings_consistency: 'best_effort_preferences'
      },
      manifest: {
        algorithm: 'sha256',
        encoding: 'utf8_json_sorted_object_keys_v1_array_order_preserved',
        data_sha256: ollHex(ollSha256(ollSerialize(data, 'data', true))),
        sections
      },
      sync_diagnostics: {
        scope: 'local_only_not_server_verified',
        preferences_consistency: 'best_effort_not_database_transaction',
        has_bound_owner: false,
        restore_review_required: false,
        initialization_pending: false,
        last_completed_pull_utc: null,
        legacy_full_recovery_required: false,
        pending_delete_count: 0,
        tables
      }
    }
  };

  const stamp = now.getFullYear() + p2(now.getMonth() + 1) + p2(now.getDate()) + '_' +
                p2(now.getHours()) + p2(now.getMinutes()) + p2(now.getSeconds());
  return {
    backup, skipped,
    count: transactions.length,
    fileName: 'ollo_backup_v3_' + stamp + '_' + exportId.replace(/-/g, '_') + '.json'
  };
}

let jsonPeriod = 'month';   // pilihan terakhir diingat selama app terbuka

function setJsonPeriod(p) {
  jsonPeriod = p;
  const sel = document.getElementById('json-period');
  if (sel && sel.value !== p) sel.value = p;
  updateJsonExportInfo();
}

function openExportJSON() {
  const o = document.getElementById('json-overlay');
  if (o) o.classList.add('open');
  setJsonPeriod(jsonPeriod);
}

function updateJsonExportInfo() {
  const info = document.getElementById('json-export-info');
  if (!info) return;
  const n = filterByPeriod(state.transactions, jsonPeriod).filter(t => t).length;
  const r = getDateRange(jsonPeriod);
  const d = (s, yr) => new Date(s + 'T00:00:00').toLocaleDateString('id-ID', yr ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' });
  info.textContent = n + ' transaksi' + (r ? ' · ' + d(r.from, r.from.slice(0,4) !== r.to.slice(0,4)) + ' – ' + d(r.to, true) : '');
}

function doExportJSON() {
  const txs = filterByPeriod(state.transactions, jsonPeriod).filter(t => t);
  if (!txs.length) { showToast('Tidak ada transaksi pada periode ini'); return; }
  const r = ollBuildBackup(txs);
  const blob = new Blob([ollSerialize(r.backup, '', false)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = r.fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  const ov = document.getElementById('json-overlay');
  if (ov) ov.classList.remove('open');
  showToast('✓ ' + r.count + ' transaksi diexport (format Ollo)' + (r.skipped ? ' · ' + r.skipped + ' dilewati (tanggal tidak valid)' : ''));
}

// ─── EXPORT EXCEL: gambar grafik ───────────────────────────────────────────
// Digambar 3x lebih besar dari ukuran tampilnya supaya tetap tajam saat di-zoom atau dicetak.
const XL_FONT = 'Arial, sans-serif';
const xlCatName = c => String(c || '').replace(/^[^\p{L}\p{N}]+/u, '') || 'Lainnya';
const xlRp = n => (n < 0 ? '-' : '') + 'Rp ' + Math.abs(Math.round(n)).toLocaleString('id-ID');
const xlPct = (v, tot) => { const p = tot > 0 ? v / tot * 100 : 0; return p > 0 && p < 1 ? '<1%' : Math.round(p) + '%'; };

function xlCard(w, h, title, draw) {
  const S = 3, cv = document.createElement('canvas');
  cv.width = w * S; cv.height = h * S;
  const c = cv.getContext('2d');
  c.scale(S, S);
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#e5e7eb'; c.lineWidth = 1; c.strokeRect(.5, .5, w - 1, h - 1);
  c.textBaseline = 'middle';
  const text = (s, x, y, o = {}) => {
    c.font = (o.bold ? 'bold ' : '') + (o.size || 13) + 'px ' + XL_FONT;
    c.fillStyle = o.color || '#1f2937'; c.textAlign = o.align || 'left';
    s = String(s);
    if (o.max && c.measureText(s).width > o.max) {
      while (s.length > 1 && c.measureText(s + '…').width > o.max) s = s.slice(0, -1);
      s += '…';
    }
    c.fillText(s, x, y);
  };
  text(title, 20, 26, { bold: true, size: 15, color: '#1a1a2e' });
  draw(c, text);
  return { base64: cv.toDataURL('image/png').split(',')[1], w, h };
}

// Donat pengeluaran + daftar kategori (nama, persen, nominal). Lebih dari 9 kategori: sisanya digabung.
function xlDonut(cats, total, colorOf) {
  let rows = cats.map(([cat, v], i) => ({ name: xlCatName(cat), v, color: colorOf(cat, i) }));
  if (rows.length > 9) {
    const rest = rows.slice(8);
    rows = rows.slice(0, 8).concat({ name: rest.length + ' kategori lain', v: rest.reduce((s, r) => s + r.v, 0), color: '#9ca3af' });
  }
  const RH = 28, h = Math.max(270, 66 + rows.length * RH + 12), w = 620;
  return xlCard(w, h, 'Pengeluaran per Kategori', (c, text) => {
    const cx = 136, cy = 44 + (h - 44 - 12) / 2, R = 100, r = 64;
    let a = -Math.PI / 2;
    rows.forEach(o => {
      const b = a + o.v / total * Math.PI * 2;
      c.beginPath(); c.arc(cx, cy, R, a, b); c.arc(cx, cy, r, b, a, true); c.closePath();
      c.fillStyle = o.color; c.fill();
      if (rows.length > 1) { c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.stroke(); }
      a = b;
    });
    text('Total', cx, cy - 12, { align: 'center', size: 12, color: '#6b7280' });
    text(xlRp(total), cx, cy + 8, { align: 'center', bold: true, size: total >= 1e9 ? 12 : 15, color: '#1a1a2e' });
    const y0 = cy - (rows.length - 1) * RH / 2;
    rows.forEach((o, i) => {
      const y = y0 + i * RH;
      if (i) { c.strokeStyle = '#f1f3f5'; c.lineWidth = 1; c.beginPath(); c.moveTo(270, y - RH / 2); c.lineTo(w - 20, y - RH / 2); c.stroke(); }
      c.fillStyle = o.color; c.beginPath(); c.arc(278, y, 6, 0, Math.PI * 2); c.fill();
      text(o.name, 294, y, { max: 150 });
      text(xlPct(o.v, total), 488, y, { align: 'right', color: '#6b7280' });
      text(xlRp(o.v), w - 20, y, { align: 'right', bold: true });
    });
  });
}

// Dua batang mendatar dengan skala yang sama, nominal ditulis di ujung batang
function xlInOut(inc, exp) {
  const w = 620, h = 172, max = Math.max(inc, exp, 1), X = 124, W = w - X - 150, sel = inc - exp;
  return xlCard(w, h, 'Pemasukan dan Pengeluaran', (c, text) => {
    [['Pemasukan', inc, '#16a34a'], ['Pengeluaran', exp, '#dc2626']].forEach(([lbl, v, color], i) => {
      const y = 66 + i * 36, len = v > 0 ? Math.max(3, v / max * W) : 0, q = Math.min(4, len);
      text(lbl, 20, y);
      c.fillStyle = color; c.beginPath();
      c.moveTo(X, y - 11); c.lineTo(X + len - q, y - 11); c.quadraticCurveTo(X + len, y - 11, X + len, y - 11 + q);
      c.lineTo(X + len, y + 11 - q); c.quadraticCurveTo(X + len, y + 11, X + len - q, y + 11); c.lineTo(X, y + 11); c.closePath(); c.fill();
      text(xlRp(v), X + len + 8, y, { bold: true });
    });
    c.strokeStyle = '#9ca3af'; c.lineWidth = 1; c.beginPath(); c.moveTo(X - .5, 50); c.lineTo(X - .5, 118); c.stroke();
    text('Selisih', 20, 144, { color: '#6b7280' });
    text(xlRp(sel), X, 144, { bold: true, color: sel >= 0 ? '#15803d' : '#dc2626' });
  });
}

// Lebar teks & jumlah baris setelah dibungkus, untuk menghitung tinggi baris Excel
// (tinggi ditulis langsung di file karena aplikasi Excel di HP tidak selalu menyesuaikannya sendiri).
let _xlCtx = null;
function xlTextW(s) {
  if (!_xlCtx) { _xlCtx = document.createElement('canvas').getContext('2d'); }
  _xlCtx.font = '13.333px ' + XL_FONT;            // = 10pt
  return _xlCtx.measureText(s).width;
}
function xlLines(s, colChars) {
  const max = (colChars * 7 - 16) * 0.95;         // dikurangi jarak tepi; sisakan sedikit: tiap versi Excel membungkus agak berbeda
  let n = 0;
  String(s || '').split('\n').forEach(par => {
    let x = 0; n++;
    par.split(/(?<=[\s-])/).forEach(word => {
      const full = xlTextW(word), bare = xlTextW(word.trimEnd());
      if (x && x + bare > max) { n++; x = 0; }
      if (bare > max) { const extra = Math.ceil(bare / max) - 1; n += extra; x = bare - extra * max; }
      else x += full;
    });
  });
  return n;
}

async function doExportCSV() {
  const period      = document.getElementById('csv-period').value;
  const txs         = filterByPeriod(walTxs(), period).filter(t=>t);
  const periodLabel = exportPeriodLabel(period, 'file');
  const PERIOD_LBL  = exportPeriodLabel(period);
  const sorted      = txs.slice().sort((a,b)=>b.date.localeCompare(a.date));

  const inc  = sorted.filter(t=>t.type==='income').reduce((s,t)=>s+(Number(t.amount)||0),0);
  const exp  = sorted.filter(t=>t.type==='expense').reduce((s,t)=>s+(Number(t.amount)||0),0);
  const catMap = {};
  sorted.filter(t=>t.type==='expense').forEach(t=>{ catMap[t.cat]=(catMap[t.cat]||0)+(Number(t.amount)||0); });
  const cats = Object.entries(catMap).sort((a,b)=>b[1]-a[1]);

  const FCOLS_XL = ['F87171','FB923C','FACC15','34D399','F472B6','38BDF8','6366F1','A78BFA','E879F9'];
  const colorOf  = (cat, i) => '#' + (CAT_HEX_XL[cat] || FCOLS_XL[i % FCOLS_XL.length]);

  document.getElementById('csv-overlay').classList.remove('open');

  showToast('⏳ Membuat Excel...');

  try { await ensureExcelJS(); } catch(e) { showToast('Gagal memuat library Excel — cek koneksi internet'); return; }
  const wb   = new ExcelJS.Workbook();
  wb.creator = 'x-dape';
  wb.created = new Date();

  const wsRekap = wb.addWorksheet('Rekap');
  wsRekap.views = [{ showGridLines: false }];
  wsRekap.pageSetup = { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  wsRekap.columns = [
    {key:'a',width:3},{key:'b',width:26},{key:'c',width:18},
    {key:'d',width:14},{key:'e',width:3}
  ];

  const line   = {style:'thin', color:{argb:'FFB8BEC8'}};
  const border = {top:line, left:line, bottom:line, right:line};   // garis di keempat sisi sel

  const hdrStyle = (cell, txt, bgArgb='FF1A1A2E', fgArgb='FFFFFFFF', sz=11, al='left') => {
    cell.value = txt;
    cell.font  = {bold:true, color:{argb:fgArgb}, size:sz, name:'Arial'};
    cell.fill  = {type:'pattern', pattern:'solid', fgColor:{argb:bgArgb}};
    cell.alignment = {horizontal:al, vertical:'middle', indent: al==='center' ? 0 : 1};
  };

  wsRekap.mergeCells('B1:D1');
  hdrStyle(wsRekap.getCell('B1'), `x-dape — Laporan Keuangan (${PERIOD_LBL})`, 'FF1A1A2E', 'FFFFFFFF', 13);
  wsRekap.getRow(1).height = 36;

  wsRekap.mergeCells('B2:D2');
  wsRekap.getCell('B2').value = `Digenerate: ${new Date().toLocaleString('id-ID')}`;
  wsRekap.getCell('B2').font  = {size:9, color:{argb:'FF6B7280'}, name:'Arial'};
  wsRekap.getCell('B2').alignment = {horizontal:'left', vertical:'middle', indent:1};
  wsRekap.getRow(2).height = 18;
  wsRekap.getRow(3).height = 10;

  const summaries = [
    ['Pemasukan', inc, 'FF15803D', 'FFD1FAE5'],
    ['Pengeluaran', exp, 'FFDC2626', 'FFFEE2E2'],
    ['Selisih', inc-exp, (inc-exp)>=0?'FF15803D':'FFDC2626', (inc-exp)>=0?'FFD1FAE5':'FFFEE2E2'],
    ['Jml Transaksi', sorted.length, 'FF1D4ED8', 'FFDBEAFE'],
  ];
  summaries.forEach(([lbl, val, clr, bg], i) => {
    const row = 4 + i;
    wsRekap.mergeCells(`B${row}:C${row}`);
    wsRekap.getCell(`B${row}`).value = lbl;
    wsRekap.getCell(`B${row}`).font  = {size:10, bold:true, color:{argb:clr}, name:'Arial'};
    wsRekap.getCell(`B${row}`).fill  = {type:'pattern', pattern:'solid', fgColor:{argb:bg}};
    wsRekap.getCell(`B${row}`).alignment = {horizontal:'left', vertical:'middle', indent:1};
    wsRekap.getCell(`D${row}`).value = val;
    wsRekap.getCell(`D${row}`).font  = {size:11, bold:true, color:{argb:clr}, name:'Arial'};
    wsRekap.getCell(`D${row}`).fill  = {type:'pattern', pattern:'solid', fgColor:{argb:bg}};
    wsRekap.getCell(`D${row}`).numFmt = i<3 ? '#,##0' : '0';
    wsRekap.getCell(`D${row}`).alignment = {horizontal:'right', vertical:'middle', indent:1};
    wsRekap.getRow(row).height = 26;
  });
  wsRekap.getRow(8).height = 12;

  const colHdrs = ['B','C','D'];
  const colTxts = ['Kategori','Jumlah','%'];
  colHdrs.forEach((col,i)=>{
    hdrStyle(wsRekap.getCell(`${col}9`), colTxts[i], 'FF374151', 'FFFFFFFF', 10, i===2?'center':i===1?'right':'left');
  });
  wsRekap.getRow(9).height = 22;

  cats.forEach(([cat,amt],i)=>{
    const row = 10+i;
    const bg  = i%2===0?'FFF9FAFB':'FFFFFFFF';
    wsRekap.getCell(`B${row}`).value = cat;
    wsRekap.getCell(`B${row}`).font  = {size:10, name:'Arial'};
    wsRekap.getCell(`B${row}`).fill  = {type:'pattern',pattern:'solid',fgColor:{argb:bg}};
    wsRekap.getCell(`B${row}`).alignment = {horizontal:'left',vertical:'middle',indent:1};
    wsRekap.getCell(`C${row}`).value = amt;
    wsRekap.getCell(`C${row}`).font  = {size:10,bold:true,color:{argb:'FFDC2626'},name:'Arial'};
    wsRekap.getCell(`C${row}`).fill  = {type:'pattern',pattern:'solid',fgColor:{argb:bg}};
    wsRekap.getCell(`C${row}`).numFmt = '#,##0';
    wsRekap.getCell(`C${row}`).alignment = {horizontal:'right',vertical:'middle',indent:1};
    wsRekap.getCell(`D${row}`).value = exp>0 ? amt/exp : 0;      // angka asli, bukan teks (tanpa segitiga hijau)
    wsRekap.getCell(`D${row}`).numFmt = '0%';
    wsRekap.getCell(`D${row}`).font  = {size:10,name:'Arial'};
    wsRekap.getCell(`D${row}`).fill  = {type:'pattern',pattern:'solid',fgColor:{argb:bg}};
    wsRekap.getCell(`D${row}`).alignment = {horizontal:'center',vertical:'middle'};
    wsRekap.getRow(row).height = 20;
  });

  // garis untuk kotak ringkasan (baris 4-7) dan tabel kategori (baris 9 dst.)
  for(let r=4; r<=9+cats.length; r++) if(r!==8) ['B','C','D'].forEach(c => { wsRekap.getCell(c+r).border = border; });

  // Ukuran grafik ditentukan dalam piksel, bukan mengikuti sel, supaya bentuknya tidak pernah tertarik/lonjong
  const charts = [];
  if(cats.length)  charts.push(xlDonut(cats, exp, colorOf));
  if(inc || exp)   charts.push(xlInOut(inc, exp));
  let topPx = 0;
  charts.forEach(ch => {
    let row = 0, off = topPx;                          // cari baris tempat posisi (px) ini jatuh
    for(;;) { const rh = (wsRekap.getRow(row+1).height || 15) * 4/3; if(off < rh) break; off -= rh; row++; }
    const id = wb.addImage({ base64: ch.base64, extension:'png' });
    wsRekap.addImage(id, {
      tl: { nativeCol:5, nativeColOff:0, nativeRow:row, nativeRowOff:Math.round(off*9525) },
      ext: { width:ch.w, height:ch.h }, editAs:'oneCell'
    });
    topPx += ch.h + 12;
  });

  const wsTx = wb.addWorksheet('Transaksi');
  wsTx.views = [{ showGridLines: false, state:'frozen', ySplit:1 }];   // judul kolom tetap terlihat saat digulir
  wsTx.pageSetup = { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '1:1' };
  // Kolom Keterangan melebar mengikuti isi (38-60), selebihnya teks turun ke baris berikutnya
  const descW = Math.min(60, Math.max(38, Math.ceil(Math.max(0, ...sorted.map(t => xlTextW(t.desc||''))) / 7) + 5));
  const catW  = 30;
  wsTx.columns = [
    {header:'Tanggal',    key:'date', width:14},
    {header:'Waktu',      key:'time', width:9},
    {header:'Tipe',       key:'tipe', width:15},
    {header:'Keterangan', key:'desc', width:descW},
    {header:'Kategori',   key:'cat',  width:catW},
    {header:'Jumlah',     key:'amt',  width:18},
  ];
  wsTx.getRow(1).eachCell(cell => {
    cell.fill      = {type:'pattern',pattern:'solid',fgColor:{argb:'FF1A1A2E'}};
    cell.font      = {bold:true,color:{argb:'FFFFFFFF'},size:11,name:'Arial'};
    cell.alignment = {horizontal:'center',vertical:'middle'};
    cell.border    = border;
  });
  wsTx.getRow(1).height = 28;

  sorted.forEach((t,i) => {
    const isInc = t.type==='income';
    const bg    = i%2===0?'FFF8F9FA':'FFFFFFFF';
    const tClr  = isInc?'FF15803D':'FFDC2626';
    const row   = wsTx.addRow({
      date:t.date, time:t.time||'',
      tipe:isInc?'Pemasukan':'Pengeluaran',
      desc:t.desc||'', cat:t.cat||'',
      amt:Number(t.amount)||0
    });
    const lines = Math.max(xlLines(t.desc, descW), xlLines(t.cat, catW));
    row.height = Math.min(409, Math.max(20, lines*13.5 + 8));
    row.eachCell({includeEmpty:true}, (cell,colNum) => {
      cell.border    = border;
      cell.fill      = {type:'pattern',pattern:'solid',fgColor:{argb:bg}};
      cell.font      = {size:10,name:'Arial',color:{argb:colNum===3||colNum===6?tClr:'FF1A1A1A'},bold:colNum===3||colNum===6};
      cell.alignment = {horizontal:colNum===6?'right':colNum<=3?'center':'left', vertical:'middle', wrapText:colNum===4||colNum===5, indent:colNum>3?1:0};
      if(colNum===6) cell.numFmt = '#,##0';
    });
  });

  const buf  = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `xdape-${periodLabel}-${new Date().toISOString().slice(0,10)}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('✓ Excel berhasil diunduh 🔽');
}

// Hapus semua transaksi di perangkat ini. Tiga kali konfirmasi supaya tidak terhapus karena salah klik.
async function clearData() {
  const total   = state.transactions.filter(t => t).length;
  const pending = state.transactions.filter(t => t && !t.synced).length;
  if(!total) { showToast('Tidak ada transaksi untuk dihapus'); return; }
  const pause = () => new Promise(r => setTimeout(r, 350));   // jeda singkat antar langkah

  // Langkah 1: apa yang akan dihapus
  if(!await askConfirm({
    title: 'Hapus semua transaksi?',
    message: total + ' transaksi di perangkat ini akan dihapus.\nBudget, tabungan, dan transaksi rutin tidak ikut terhapus.',
    okText: 'Lanjutkan', cancelText: 'Batal', danger: true
  })) return;
  await pause();

  // Langkah 2: akibatnya (tombol dipindah posisinya)
  const risk = pending
    ? '⚠️ ' + pending + ' transaksi BELUM terkirim ke database dan akan hilang selamanya.'
    : 'Transaksi ini juga akan terhapus dari database, jadi hilang di semua perangkat.' + '\nSimpan salinan dulu lewat Export kalau masih diperlukan.';
  if(!await askConfirm({
    title: 'Yakin?',
    message: risk,
    okText: 'Ya, lanjut', cancelText: 'Batal', danger: true, swap: true
  })) return;
  await pause();

  // Langkah 3: konfirmasi terakhir, tombol hapus terkunci 3 detik
  if(!await askConfirm({
    title: 'Terakhir: hapus sekarang?',
    message: 'Tindakan ini tidak bisa dibatalkan.',
    okText: 'Hapus', cancelText: 'Batal', danger: true, countdown: 3
  })) return;

  logActivity('tx_delete', { id: 'all', desc: 'Semua transaksi', cat: '', date: todayStr() }, total + ' transaksi dihapus sekaligus');
  window._dbAllowWipe = true;     // disengaja: izinkan penghapusan massal ke database
  state.transactions = []; state.moves = []; save(); renderAll();
  showToast('✓ ' + total + ' transaksi dihapus');
  dbSync('flush').finally(() => { window._dbAllowWipe = false; });
}

// ══════════════════════════════════════════════════════════════
// ─── RECURRING TRANSACTION ────────────────────────────────────
// ══════════════════════════════════════════════════════════════

const FREQ_LABELS = { daily:'Setiap Hari', weekly:'Setiap Minggu', monthly:'Setiap Bulan', yearly:'Setiap Tahun', custom:'Setiap X Bulan' };
const FREQ_ICONS  = { daily:'📅', weekly:'🗓️', monthly:'📆', yearly:'🎯', custom:'🔁' };

let recurEmoji = '💸';
const RECUR_EMOJIS = ['💰','💼','🍔','☕','🛵','🛒','💊','🎮','📱','📚','🏠','💸','✈️','🎓','💍','📺'];

let editingRecurId = null;

function openRecurModal() {
  editingRecurId = null;
  buildRecurEmojiRow();
  const titleEl = document.getElementById('recur-modal-title');
  if(titleEl) titleEl.textContent = 'Terjadwal Baru';
  const submitEl = document.getElementById('recur-submit-btn');
  if(submitEl) submitEl.textContent = '✓ Simpan Terjadwal';
  document.getElementById('recur-desc').value = '';
  document.getElementById('recur-amount').value = '';
  document.getElementById('recur-amount').dataset.raw = '0';
  document.getElementById('recur-day').value = '1';
  document.getElementById('recur-freq').value = 'monthly';
  const intEl = document.getElementById('recur-interval');
  if(intEl) intEl.value = '1';
  toggleRecurInterval('monthly');
  document.getElementById('recur-type-exp').classList.add('on');
  document.getElementById('recur-type-inc').classList.remove('on');
  recurType = 'expense';
  walFill('recur-wallet', '');
  document.getElementById('recur-overlay').classList.add('open');
  setTimeout(() => autoFocus(document.getElementById('recur-desc')), 300);
}

function openEditRecur(i) {
  const r = state.recurring[i];
  if(!r) return;
  editingRecurId = r.id;
  buildRecurEmojiRow();
  const titleEl = document.getElementById('recur-modal-title');
  if(titleEl) titleEl.textContent = 'Edit Terjadwal';
  const submitEl = document.getElementById('recur-submit-btn');
  if(submitEl) submitEl.textContent = '✓ Simpan Perubahan';

  document.getElementById('recur-desc').value = r.desc || '';
  const num = Number(r.amount) || 0;
  const amtEl = document.getElementById('recur-amount');
  if(amtEl) { amtEl.value = num > 0 ? num.toLocaleString('id-ID') : ''; amtEl.dataset.raw = num; }

  const catEl = document.getElementById('recur-cat');
  if(catEl) {
    if(r.cat) fillCatSelect('recur-cat', r.cat);
    for(let o of catEl.options) {
      if(o.value === r.cat) { catEl.value = r.cat; break; }
    }
  }

  document.getElementById('recur-freq').value = r.freq || 'monthly';
  const intEl = document.getElementById('recur-interval');
  if(intEl) intEl.value = r.interval || 1;
  document.getElementById('recur-day').value = r.day || 1;
  toggleRecurInterval(r.freq || 'monthly');
  walFill('recur-wallet', r.wallet);

  recurType = r.type || 'expense';
  document.getElementById('recur-type-exp').classList.toggle('on', recurType === 'expense');
  document.getElementById('recur-type-inc').classList.toggle('on', recurType === 'income');

  document.getElementById('recur-overlay').classList.add('open');
  setTimeout(() => autoFocus(document.getElementById('recur-desc')), 300);
}

function buildRecurEmojiRow() {
  const c = document.getElementById('recur-emoji-row');
  if(c) c.innerHTML = RECUR_EMOJIS.map(e =>
    `<div class="emoji-btn${e===recurEmoji?' on':''}" onclick="selectRecurEmoji(this,'${e}')">${e}</div>`
  ).join('');
}

function selectRecurEmoji(el, e) {
  recurEmoji = e;
  document.querySelectorAll('#recur-emoji-row .emoji-btn').forEach(b => b.classList.remove('on'));
  if(el) el.classList.add('on');
}

function toggleRecurInterval(freq) {
  const wrap = document.getElementById('recur-interval-wrap');
  if(!wrap) return;
  wrap.style.display = freq === 'custom' ? 'block' : 'none';
  const dayLabel = document.getElementById('recur-day-label');
  if(dayLabel) {
    if(freq === 'weekly') {
      dayLabel.textContent = 'Hari (0=Min, 1=Sen, ..., 6=Sab)';
    } else {
      dayLabel.textContent = 'Tanggal Eksekusi (1–28)';
    }
  }
}

let recurType = 'expense';
function setRecurType(t) {
  recurType = t;
  document.getElementById('recur-type-exp')?.classList.toggle('on', t==='expense');
  document.getElementById('recur-type-inc')?.classList.toggle('on', t==='income');
}

function saveRecurring() {
  const desc     = document.getElementById('recur-desc').value.trim();
  const amount   = getRaw('recur-amount');
  const cat      = document.getElementById('recur-cat').value;
  const freq     = document.getElementById('recur-freq').value;
  const day      = parseInt(document.getElementById('recur-day').value) || 1;
  const interval = freq === 'custom' ? (parseInt(document.getElementById('recur-interval').value) || 1) : 1;

  if(!desc)                { showToast('Masukkan nama transaksi'); return; }
  if(!amount || amount<=0) { showToast('Masukkan jumlah yang valid'); return; }
  if(freq === 'custom' && (interval < 1 || interval > 24)) {
    showToast('Interval harus antara 1–24 bulan'); return;
  }

  if(!state.recurring) state.recurring = [];

  if(editingRecurId) {
    const idx = state.recurring.findIndex(r => r.id === editingRecurId);
    if(idx !== -1) {
      state.recurring[idx] = {
        ...state.recurring[idx],
        desc, amount, cat,
        icon: cat.split(' ')[0] || '💸',
        type: recurType,
        freq, interval, day
      };
      if (walOn()) { delete state.recurring[idx].wallet; Object.assign(state.recurring[idx], walGet('recur-wallet')); }
      save();
      document.getElementById('recur-overlay').classList.remove('open');
      editingRecurId = null;
      renderRecurring();
      showToast(`✓ "${desc}" diperbarui`);
    }
    return;
  }

  const item = {
    id:       crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(),
    desc, amount, cat,
    icon:     cat.split(' ')[0] || '💸',
    type:     recurType,
    freq, interval, day,
    active:   true,
    lastRun:  null,
    ...walGet('recur-wallet')
  };

  state.recurring.push(item);
  save();
  document.getElementById('recur-overlay').classList.remove('open');
  renderRecurring();

  const freqText = freq === 'custom'
    ? `setiap ${interval} bulan`
    : FREQ_LABELS[freq]?.toLowerCase() || freq;
  showToast(`✓ "${desc}" — ${freqText}`);
}

function deleteRecurring(i) {
  const item = state.recurring[i];
  if(!item) return;
  const old = document.getElementById('del-dialog'); if(old) old.remove();
  const div = document.createElement('div'); div.id = 'del-dialog';
  div.style.cssText = 'position:fixed;inset:0;background:var(--overlay);z-index:999;display:flex;align-items:center;justify-content:center;padding:20px;';
  div.innerHTML = `<div style="background:var(--surface);border-radius:20px;padding:28px 24px;width:100%;max-width:360px;border:1px solid var(--border);">
    <div style="text-align:center;font-size:17px;font-weight:700;margin-bottom:6px;">Hapus Terjadwal?</div>
    <div style="text-align:center;font-size:13px;color:var(--muted);margin-bottom:20px;">${_esc(item.icon)} ${_esc(item.desc)}</div>
    <div style="display:flex;gap:10px;">
      <button onclick="document.getElementById('del-dialog').remove()" style="flex:1;padding:14px;border-radius:12px;border:1px solid var(--border);background:transparent;color:var(--muted);font-size:15px;cursor:pointer;">Batal</button>
      <button onclick="confirmDeleteRecurring(${i})" style="flex:1;padding:14px;border-radius:12px;border:none;background:var(--red);color:#fff;font-size:15px;font-weight:700;cursor:pointer;">Hapus</button>
    </div>
  </div>`;
  document.body.appendChild(div);
}

function confirmDeleteRecurring(i) {
  state.recurring.splice(i, 1);
  save();
  document.getElementById('del-dialog')?.remove();
  renderRecurring();
  showToast('Transaksi rutin dihapus');
}

function toggleRecurring(i) {
  if(!state.recurring[i]) return;
  state.recurring[i].active = !state.recurring[i].active;
  save();
  renderRecurring();
}

function renderRecurring() {
  const el = document.getElementById('recurring-list');
  if(!el) return;
  if(!state.recurring || !state.recurring.length) {
    el.innerHTML = `<div class="empty-state"><div class="empty-ico">${ico('repeat')}</div>Belum ada terjadwal.<br>Tambah untuk otomatisasi pencatatan!</div>`;
    return;
  }
  el.innerHTML = state.recurring.map((r, i) => {
    const freqLabel = r.freq === 'custom'
      ? `Setiap ${r.interval || 1} Bulan`
      : (FREQ_LABELS[r.freq] || r.freq);
    const dayLabel  = r.freq === 'monthly' ? `Tgl ${r.day}` :
                      r.freq === 'custom'  ? `Tgl ${r.day}` :
                      r.freq === 'weekly'  ? `Hari ke-${r.day+1}` : '';
    const isInc = r.type === 'income';
    return `<div class="recur-card" style="opacity:${r.active?1:0.55};" onclick="openEditRecur(${i})">
      <div class="recur-top">
        <div class="recur-ico">${_esc(r.icon)}</div>
        <div class="recur-main">
          <div class="recur-name">${_esc(r.desc)}</div>
          <div class="recur-meta">${_esc(freqLabel)}${dayLabel?' · '+_esc(dayLabel):''} · ${_esc(r.cat||'-')}</div>
        </div>
        <div class="recur-amt" style="color:${isInc?'var(--green)':'var(--red)'};">${isInc?'+':'-'} ${fmt(r.amount)}</div>
      </div>
      <div class="recur-bar" onclick="event.stopPropagation()">
        <span class="recur-last">${r.lastRun ? ico('check') + 'Terakhir: ' + _esc(fmtTanggal(r.lastRun)) : ico('hourglass') + 'Belum berjalan'}</span>
        <button class="icon-btn sm" onclick="runRecurringNow(${i})" title="Jalankan sekarang" aria-label="Jalankan sekarang">${ico('play')}</button>
        <button class="icon-btn sm danger" onclick="deleteRecurring(${i})" title="Hapus" aria-label="Hapus">${ico('trash-2')}</button>
        <button class="switch" role="switch" aria-checked="${r.active?'true':'false'}" aria-label="Aktif" onclick="toggleRecurring(${i})"></button>
      </div>
    </div>`;
  }).join('');
}

async function runRecurringNow(i) {
  const r = state.recurring[i];
  if(!r) return;
  const today = todayStr();

  const tx = {
    id:     crypto.randomUUID ? crypto.randomUUID() : Date.now().toString() + i,
    type:   r.type,
    desc:   r.desc,
    cat:    r.cat,
    icon:   r.icon,
    amount: r.amount,
    date:   today,
    time:   new Date().toTimeString().slice(0,5),
    synced: false,
    fromRecurring: true,
    ...(r.wallet ? { wallet: r.wallet } : {})
  };

  state.transactions.unshift(tx);
  state.recurring[i].lastRun = today;
  save();
  logActivity('tx_add', tx, 'Dari transaksi terjadwal');
  renderAll();
  renderRecurring();
  showToast(`✓ "${r.desc}" ditambahkan`);
}

async function processRecurring() {
  if(!state.recurring || !state.recurring.length) return;
  const today    = todayStr();
  const todayDate = new Date(today);
  const todayDay  = todayDate.getDate();
  const todayDow  = todayDate.getDay();
  let added = 0;

  state.recurring.forEach((r, i) => {
    if(!r.active) return;
    if(r.lastRun === today) return;

    let shouldRun = false;

    if(r.freq === 'daily') {
      shouldRun = true;
    } else if(r.freq === 'weekly') {
      shouldRun = todayDow === (r.day || 1);
    } else if(r.freq === 'monthly') {
      shouldRun = todayDay === (r.day || 1);
    } else if(r.freq === 'custom') {
      const interval = r.interval || 1;
      if(!r.lastRun) {
        shouldRun = todayDay === (r.day || 1);
      } else {
        const last = new Date(r.lastRun);
        const diffMonths = (todayDate.getFullYear() - last.getFullYear()) * 12
          + (todayDate.getMonth() - last.getMonth());
        shouldRun = diffMonths >= interval && todayDay === (r.day || 1);
      }
    } else if(r.freq === 'yearly') {
      if(!r.lastRun) {
        shouldRun = true;
      } else {
        const last = new Date(r.lastRun);
        const diffMonths = (todayDate.getFullYear() - last.getFullYear()) * 12
          + (todayDate.getMonth() - last.getMonth());
        shouldRun = diffMonths >= 11;
      }
    }

    if(shouldRun) {
      const tx = {
        id:     crypto.randomUUID ? crypto.randomUUID() : Date.now().toString() + i,
        type:   r.type,
        desc:   r.desc,
        cat:    r.cat,
        icon:   r.icon,
        amount: r.amount,
        date:   today,
        time:   new Date().toTimeString().slice(0,5),
        synced: false,
        fromRecurring: true,
        ...(r.wallet ? { wallet: r.wallet } : {})
      };
      state.transactions.unshift(tx);
      state.recurring[i].lastRun = today;
      logActivity('tx_add', tx, 'Dari transaksi terjadwal');
      added++;
    }
  });

  if(added > 0) {
    save();
    renderAll();
    showToast(`🔁 ${added} terjadwal ditambahkan`);
  }
}

// ─── NOTIFIKASI REMINDER DEADLINE TABUNGAN ──────────────────────────────
async function requestNotifPermission() {
  if(!('Notification' in window)) {
    showToast('Browser tidak support notifikasi'); return false;
  }
  if(Notification.permission === 'granted') return true;
  if(Notification.permission === 'denied') {
    showToast('Notifikasi diblokir. Aktifkan di pengaturan browser.'); return false;
  }
  const result = await Notification.requestPermission();
  return result === 'granted';
}

function checkGoalDeadlineNotif() {
  if(!('Notification' in window) || Notification.permission !== 'granted') return;
  if(!state.goals || !state.goals.length) return;

  const today    = new Date(todayStr());
  const notifKey = userStorageKey('xdape_notif_sent');
  const sent     = JSON.parse(localStorage.getItem(notifKey) || '{}');

  state.goals.forEach(g => {
    if(!g.deadlineDate) return;
    const deadline  = new Date(g.deadlineDate);
    const diffDays  = Math.round((deadline - today) / 86400000);
    const pct       = g.target > 0 ? Math.round((g.current / g.target) * 100) : 0;

    const triggers = [30, 7, 3, 1, 0, -1];
    triggers.forEach(d => {
      if(diffDays !== d) return;
      const key = `${g.name}_${d}_${todayStr()}`;
      if(sent[key]) return;

      let title, body, icon = g.icon || '💰';
      if(d > 0) {
        title = `${icon} ${g.name} — ${d} hari lagi!`;
        body  = `Progress: ${pct}% (${fmt(g.current)} dari ${fmt(g.target)}). Ayo setor dana!`;
      } else if(d === 0) {
        title = `${icon} ${g.name} — Hari ini deadline!`;
        body  = `Progress akhir: ${pct}%. ${pct >= 100 ? '🎉 Target tercapai!' : 'Yuk kejar targetnya!'}`;
      } else {
        title = `${icon} ${g.name} — Deadline terlewat`;
        body  = `Deadline sudah lewat ${Math.abs(d)} hari. Progress: ${pct}%.`;
      }

      new Notification(title, {
        body,
        icon: '/img/logo.png',
        badge: '/img/logo.png',
        tag: key
      });

      sent[key] = true;
    });
  });

  localStorage.setItem(notifKey, JSON.stringify(sent));
}

function updateNotifToggleUI() {
  const btn = document.getElementById('notif-toggle-btn');
  const status = document.getElementById('notif-status');
  if(!btn || !status) return;
  const supported = 'Notification' in window;
  const perm = supported ? Notification.permission : 'unsupported';
  if(!supported) {
    btn.textContent = 'Tidak Didukung';
    btn.disabled = true;
    status.textContent = 'Browser tidak mendukung notifikasi';
  } else if(perm === 'granted') {
    btn.innerHTML = ico('bell') + ' Aktif';
    btn.style.background = 'var(--green)';
    btn.style.color = '#000';
    status.textContent = 'Notifikasi reminder aktif';
    status.style.color = 'var(--green)';
  } else if(perm === 'denied') {
    btn.innerHTML = ico('bell-off') + ' Diblokir';
    status.textContent = 'Aktifkan di pengaturan browser';
    status.style.color = 'var(--red)';
  } else {
    btn.innerHTML = ico('bell') + ' Aktifkan';
    status.textContent = 'Belum diaktifkan';
  }
}

async function toggleNotifPermission() {
  const ok = await requestNotifPermission();
  if(ok) {
    showToast('🔔 Notifikasi diaktifkan!');
    checkGoalDeadlineNotif();
  }
  updateNotifToggleUI();
}

// ══════════════════════════════════════════════════════════════
// ─── SCAN STRUK / NOTA ────────────────────────────────────────
// ══════════════════════════════════════════════════════════════

async function saveOpenAIKey() {
  const input = document.getElementById('gemini-key-input');
  if (!input) return;
  const key = input.value.trim();
  if (!key) { showToast('Masukkan API key dulu'); return; }
  localField.set('openaiKey', key);
  input.value = '';
  input.placeholder = '✓ API key tersimpan';
  const ok = await setUserField('openaiKey', key);
  setPending('openaiKey', !ok);
  showToast(ok ? '✓ OpenAI API key disimpan' : '✓ Tersimpan di perangkat ini (belum terkirim ke server)');
}

function loadOpenAIKey() {
  const key = localStorage.getItem(userStorageKey('xdape_openai_key')) || '';
  window._openaiKey = key;
  const input = document.getElementById('gemini-key-input');
  if (input) input.placeholder = key ? '✓ API key sudah diatur' : 'Masukkan OpenAI API key';
}

// ─── BUKA MODAL SCAN ──────────────────────────────────────────────────────
function openScanModal() {
  const overlay = document.getElementById('scan-overlay');
  if (!overlay) return;

  document.getElementById('scan-preview').src = '';
  document.getElementById('scan-preview').style.display = 'none';
  document.getElementById('scan-result-area').style.display = 'none';
  document.getElementById('scan-analyze-btn').style.display = 'none';
  document.getElementById('scan-upload-area').style.display = 'block';
  document.getElementById('scan-file-camera').value = '';
  document.getElementById('scan-file-gallery').value = '';

  walFill('scan-wallet', '');
  overlay.classList.add('open');
}

function handleScanFile(input, source) {
  const file = input.files[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    showToast('Pilih file gambar');
    input.value = '';
    return;
  }

  const reader = new FileReader();
  reader.onload = e => {
    const preview = document.getElementById('scan-preview');
    preview.src = e.target.result;
    preview.style.display = 'block';
    document.getElementById('scan-upload-area').style.display = 'none';
    document.getElementById('scan-analyze-btn').style.display = 'block';
    document.getElementById('scan-result-area').style.display = 'none';
    input.value = '';
    showToast(source === 'camera' ? '📷 Foto berhasil diambil' : '🖼️ Gambar dipilih');
  };
  reader.readAsDataURL(file);
}

async function analyzeScanImage() {
  const preview = document.getElementById('scan-preview');
  if (!preview.src || preview.src === window.location.href || preview.src === '') {
    showToast('Ambil foto atau pilih gambar dulu');
    return;
  }

  const btn = document.getElementById('scan-analyze-btn');
  btn.textContent = '🔍 Menganalisis...';
  btn.disabled = true;

  try {
    const OPENAI_KEY = window._openaiKey || localStorage.getItem(userStorageKey('xdape_openai_key')) || '';
    if (!OPENAI_KEY) {
      showToast('Atur OpenAI API key di Pengaturan dulu');
      btn.textContent = '🔍 Analisis Ulang';
      btn.disabled = false;
      return;
    }

    const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';
    const base64Data = preview.src;

    const prompt = `Analisa struk/nota belanja ini dan ekstrak informasi transaksi.
Balas HANYA dengan JSON seperti ini (tanpa penjelasan lain, tanpa markdown):
{
  "desc": "nama toko atau deskripsi singkat transaksi",
  "amount": 12500,
  "cat": "pilih PERSIS salah satu: ${[...CATS.expense, ...CATS.income].map(catVal).join(', ')}",
  "date": "YYYY-MM-DD (tanggal di struk, kalau tidak ada pakai ${todayStr()})",
  "type": "expense atau income",
  "notes": "catatan singkat opsional maks 50 karakter"
}
Kalau bukan struk/nota: {"error": "bukan struk"}`;

    const response = await fetch(OPENAI_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENAI_KEY}`
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        messages: [{
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: base64Data } }
          ]
        }],
        max_tokens: 500,
        temperature: 0.1
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`OpenAI API error (${response.status}): ${errText}`);
    }

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content || '';

    let result;
    try {
      result = JSON.parse(text.replace(/```json|```/g, '').trim());
    } catch (e) {
      throw new Error('Format respons tidak valid: ' + text);
    }

    if (result.error) {
      showToast('⚠ Gambar bukan struk/nota yang valid');
      btn.textContent = '🔍 Analisis Ulang';
      btn.disabled = false;
      return;
    }

    document.getElementById('scan-result-desc').value = result.desc || '';
    document.getElementById('scan-result-amount').value = result.amount ? Number(result.amount).toLocaleString('id-ID') : '';
    document.getElementById('scan-result-amount').dataset.raw = result.amount || 0;
    document.getElementById('scan-result-date').value = result.date >= dateMin() ? result.date : todayStr();
    document.getElementById('scan-result-notes').value = result.notes || '';

    const catSel = document.getElementById('scan-result-cat');
    if (catSel) {
      for (let o of catSel.options) {
        if (o.value === result.cat || o.value.includes(result.cat?.split(' ').slice(1).join(' '))) {
          catSel.value = o.value;
          break;
        }
      }
    }

    const isInc = result.type === 'income';
    document.getElementById('scan-type-exp').classList.toggle('on', !isInc);
    document.getElementById('scan-type-inc').classList.toggle('on', isInc);
    document.getElementById('scan-result-type').value = result.type || 'expense';

    document.getElementById('scan-result-area').style.display = 'block';
    btn.style.display = 'none';

  } catch (e) {
    showToast('Gagal menganalisis: ' + e.message);
    btn.textContent = '🔍 Analisis Ulang';
    btn.disabled = false;
  }
}

let scanTxType = 'expense';
function setScanTxType(t) {
  scanTxType = t;
  document.getElementById('scan-result-type').value = t;
  document.getElementById('scan-type-exp')?.classList.toggle('on', t === 'expense');
  document.getElementById('scan-type-inc')?.classList.toggle('on', t === 'income');
}

async function saveScanTx() {
  const desc = document.getElementById('scan-result-desc').value.trim();
  const amount = getRaw('scan-result-amount');
  const cat = document.getElementById('scan-result-cat').value;
  const date = document.getElementById('scan-result-date').value;
  const type = document.getElementById('scan-result-type').value || scanTxType;

  if (!desc) { showToast('Isi keterangan transaksi'); return; }
  if (!amount || amount <= 0) { showToast('Isi jumlah yang valid'); return; }
  if (!date) { showToast('Pilih tanggal'); return; }
  if (dateTooOld(date)) return;

  const tx = {
    id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(),
    type, desc, cat,
    icon: cat.split(' ')[0] || '💸',
    amount, date,
    time: new Date().toTimeString().slice(0, 5),
    synced: false,
    ...walGet('scan-wallet')
  };

  state.transactions.unshift(tx);
  save();
  logActivity('tx_add', tx, 'Dari scan struk');
  document.getElementById('scan-overlay').classList.remove('open');
  renderAll();
  showToast('✓ Transaksi dari scan disimpan');
}

function closeScanModal() {
  document.getElementById('scan-overlay').classList.remove('open');
  document.getElementById('scan-preview').src = '';
  document.getElementById('scan-preview').style.display = 'none';
  document.getElementById('scan-result-area').style.display = 'none';
  document.getElementById('scan-analyze-btn').style.display = 'none';
  document.getElementById('scan-upload-area').style.display = 'block';
  document.getElementById('scan-file-camera').value = '';
  document.getElementById('scan-file-gallery').value = '';
}

// ─── TOAST ─────────────────────────────────────────────────────────────────
let _t;
function showToast(msg) {
  const el=document.getElementById('toast-el');
  if(!el) return;
  el.textContent=msg; el.classList.add('show');
  clearTimeout(_t); _t=setTimeout(()=>el.classList.remove('show'), 2600);
}

// ─── INIT ──────────────────────────────────────────────────────────────────
initPin();

// ─── FAB SAFETY NET ────────────────────────────────────────────────────────
function syncFabToActiveScreen() {
  const app = document.getElementById('app');
  if(app && app.classList.contains('visible')) {
    document.body.classList.add('app-ready');
  } else {
    document.body.classList.remove('app-ready');
  }

  const anyOverlayOpen = !!document.querySelector('.overlay.open');
  if(anyOverlayOpen) {
    document.body.classList.add('modal-open');
  } else {
    document.body.classList.remove('modal-open');
  }

  const fab = document.querySelector('.fab');
  if(!fab) return;
  const active = document.querySelector('.screen.active');
  const screenName = active ? active.id.replace('screen-', '') : 'home';
  const shouldHide = FAB_HIDDEN_SCREENS.has(screenName);
  if(shouldHide) {
    fab.classList.add('fab-hidden');
  } else {
    fab.classList.remove('fab-hidden');
  }
  fab.style.display = '';
}
window.addEventListener('load', syncFabToActiveScreen);
document.addEventListener('DOMContentLoaded', syncFabToActiveScreen);

(function setupFabObserver() {
  const observer = new MutationObserver(syncFabToActiveScreen);
  function startObserving() {
    document.querySelectorAll('.overlay').forEach(el => {
      observer.observe(el, { attributes: true, attributeFilter: ['class'] });
    });
    document.querySelectorAll('.screen').forEach(el => {
      observer.observe(el, { attributes: true, attributeFilter: ['class'] });
    });
    const app = document.getElementById('app');
    if(app) observer.observe(app, { attributes: true, attributeFilter: ['class'] });
  }
  if(document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startObserving);
  } else {
    startObserving();
  }
})();


// ─── TAB & MODAL INPUT: TETAP DI TEMPAT (setelah simpan & setelah refresh) ──
const LAST_SCREEN_KEY = 'xdape_last_screen';
const TX_DRAFT_KEY    = 'xdape_tx_modal_draft';
const VALID_SCREENS   = ['home','recap','history','budget','goals','recurring','data','log','settings','wallet','akun'];

function getActiveScreenName() {
  const a = document.querySelector('.screen.active');
  return a ? a.id.replace('screen-', '') : (localStorage.getItem(LAST_SCREEN_KEY) || 'home');
}

// Kalau karena sebab apa pun tab berubah, kembalikan ke tab semula
function stayOnScreen(name) {
  if (name && getActiveScreenName() !== name) {
    const y = window.scrollY;
    goScreen(name);
    window.scrollTo(0, y);
  }
}

// Hanya ganti class (cepat, sinkron) supaya setelah refresh tidak sempat kedip ke Beranda
function applyScreenEarly() {
  let name = localStorage.getItem(LAST_SCREEN_KEY) || 'home';
  if (!VALID_SCREENS.includes(name)) name = 'home';
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById('screen-' + name)?.classList.add('active');
  markNav(name);
}

// Simpan isi form transaksi baru selagi modal terbuka
function saveTxModalDraft() {
  const ov = document.getElementById('tx-overlay');
  if (!ov || !ov.classList.contains('open') || editingTxId) return;
  try {
    sessionStorage.setItem(TX_DRAFT_KEY, JSON.stringify({
      type:   txType,
      amount: document.getElementById('tx-amount-input')?.value || '',
      raw:    document.getElementById('tx-amount')?.value || '',
      desc:   document.getElementById('tx-desc')?.value || '',
      cat:    document.getElementById('tx-cat')?.value || '',
      date:   document.getElementById('tx-date')?.value || '',
      wallet: document.getElementById('tx-wallet')?.value || '',
      drafts: txDrafts
    }));
  } catch (e) {}
}

function clearTxModalDraft() {
  try { sessionStorage.removeItem(TX_DRAFT_KEY); } catch (e) {}
}

// Dipanggil sekali setelah app siap: buka lagi modal Pengeluaran/Pemasukan kalau tadi sedang terbuka
function restoreTxModal() {
  let d = null;
  try { d = JSON.parse(sessionStorage.getItem(TX_DRAFT_KEY) || 'null'); } catch (e) {}
  if (!d) return;
  txDrafts = Array.isArray(d.drafts) ? d.drafts : [];
  openModal();                                   // reset + buka modal
  setTxType(d.type === 'income' ? 'income' : 'expense');
  const amt = document.getElementById('tx-amount-input');
  if (amt && d.amount) { amt.value = d.amount; if (typeof fmtInput === 'function') fmtInput(amt); }
  const raw = document.getElementById('tx-amount');
  if (raw && d.raw) raw.value = d.raw;
  if (d.desc) document.getElementById('tx-desc').value = d.desc;
  if (d.cat)  { document.getElementById('tx-cat').value  = d.cat; onTxCatChange(); }
  if (d.date) document.getElementById('tx-date').value = d.date;
  if (d.wallet) walFill('tx-wallet', d.wallet);
}

(function watchTxModal() {
  const ov = document.getElementById('tx-overlay');
  if (!ov) return;
  // Modal dibuka → simpan; modal ditutup (simpan/batal) → hapus draft
  new MutationObserver(() => {
    if (ov.classList.contains('open')) saveTxModalDraft();
    else clearTxModalDraft();
  }).observe(ov, { attributes: true, attributeFilter: ['class'] });
  // Setiap ketikan / pilihan ikut tersimpan
  ['input', 'change'].forEach(ev => ov.addEventListener(ev, saveTxModalDraft));
  ov.addEventListener('click', e => { if (e.target.closest('.type-btn')) saveTxModalDraft(); });
})();


// Dialog konfirmasi bertema aplikasi (pengganti confirm() bawaan browser)
function askConfirm({ title = 'Konfirmasi', message = '', okText = 'OK', cancelText = 'Batal', danger = false, countdown = 0, swap = false } = {}) {
  return new Promise(resolve => {
    const ov = document.createElement('div');
    ov.className = 'overlay';
    ov.style.zIndex = '2000';
    ov.setAttribute('role', 'alertdialog');
    ov.setAttribute('aria-modal', 'true');

    const box = document.createElement('div');
    box.className = 'modal';
    box.style.maxWidth = '360px';
    box.style.paddingBottom = '20px';

    const t = document.createElement('div');
    t.className = 'modal-title';
    t.style.marginBottom = '8px';
    t.style.textAlign = 'center';
    t.textContent = title;

    const m = document.createElement('div');
    m.style.cssText = 'font-size:16px;color:var(--sub);line-height:1.5;margin-bottom:18px;white-space:pre-line;';
    m.textContent = message;

    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:10px;';

    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'submit-btn';
    cancel.textContent = cancelText;
    cancel.style.cssText = 'margin-top:0;background:var(--raised);color:var(--text);border:1.5px solid var(--border-2);';

    const ok = document.createElement('button');
    ok.type = 'button';
    ok.className = 'submit-btn';
    ok.textContent = okText;
    ok.style.marginTop = '0';
    if (danger) ok.style.cssText += 'background:var(--red);color:#000;';

    if (swap) row.append(ok, cancel); else row.append(cancel, ok);   // swap: posisi tombol ditukar supaya klik berulang di tempat yang sama tidak lolos
    box.append(t, m, row);
    ov.appendChild(box);
    document.body.appendChild(ov);

    let done = false, timer = null;
    const finish = val => {
      if (done) return;
      done = true;
      clearInterval(timer);
      document.removeEventListener('keydown', onKey, true);
      ov.classList.remove('open');
      setTimeout(() => ov.remove(), 250);
      resolve(val);
    };
    const onKey = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
    };
    document.addEventListener('keydown', onKey, true);
    cancel.onclick = () => finish(false);
    ok.onclick     = () => { if (!ok.disabled) finish(true); };
    if (countdown > 0) {                 // tombol OK terkunci beberapa detik
      let left = countdown;
      ok.disabled = true;
      ok.style.opacity = '.5';
      ok.textContent = okText + ' (' + left + ')';
      timer = setInterval(() => {
        left--;
        if (left > 0) { ok.textContent = okText + ' (' + left + ')'; return; }
        clearInterval(timer);
        ok.disabled = false;
        ok.style.opacity = '';
        ok.textContent = okText;
      }, 1000);
    }
    ov.addEventListener('click', e => { if (e.target === ov) finish(false); });

    requestAnimationFrame(() => { ov.classList.add('open'); (danger ? cancel : ok).focus(); });
  });
}

// Tutup modal transaksi secara sengaja (tombol ✕). Klik di luar modal tidak menutup lagi.
async function closeTxModal() {
  const hasInput = !editingTxId && (
    (document.getElementById('tx-amount-input')?.value || '').trim() ||
    (document.getElementById('tx-desc')?.value || '').trim() ||
    (typeof txDrafts !== 'undefined' && txDrafts.length)
  );
  if (hasInput) {
    const yes = await askConfirm({
      title: 'Tutup transaksi?',
      message: 'Data yang belum disimpan akan hilang.',
      okText: 'Tutup',
      cancelText: 'Lanjut isi',
      danger: true
    });
    if (!yes) return;
  }
  document.getElementById('tx-overlay').classList.remove('open');
  if (typeof txDrafts !== 'undefined') { txDrafts = []; renderDrafts(); }
  closeEditMode();
}


// ─── TOMBOL KEMBALI (HP: tombol atau geser kembali; komputer: tombol kembali browser dan Esc) ───
// Form transaksi yang masih kosong, atau belum diubah, langsung tertutup. Kalau sudah ada isinya hanya lewat tombol X.
let txStart = '';
const _val = id => document.getElementById(id)?.value || '';
function txSign() { return [txType, getRaw('tx-amount-input'), _val('tx-desc'), _val('tx-cat'), _val('tx-date'), _val('tx-wallet'), _val('tx-svc'), _val('tx-km')].join('|'); }
function txFilled() {
  return editingTxId ? txSign() !== txStart : !!(_val('tx-amount-input').trim() || _val('tx-desc').trim() || _val('tx-km').trim() || txDrafts.length);
}
const _trail = [];                                      // halaman yang dibuka sebelum halaman ini
function topWindow() {
  const d = [...document.querySelectorAll('body > [id$="-dialog"]')].pop();
  return d || [...document.querySelectorAll('.overlay.open')].sort((a, b) => (+getComputedStyle(a).zIndex || 0) - (+getComputedStyle(b).zIndex || 0)).pop() || null;
}
function closeTop(w) {
  if (w.id.endsWith('-dialog')) w.remove();
  else if (w.id === 'tx-overlay') { if (txFilled()) showToast('Tekan tombol X untuk menutup'); else closeTxModal(); }
  else if (w.id === 'scan-overlay') closeScanModal();
  else if (!w.id) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));      // kotak konfirmasi: sama dengan Batal
  else w.classList.remove('open');
}
(function () {
  let armed = !!(history.state && history.state.xd);
  const inApp = () => document.body.classList.contains('app-ready');
  const arm = () => { if (!armed && inApp() && (topWindow() || _trail.length || getActiveScreenName() !== 'home')) { armed = true; history.pushState({ xd: 1 }, ''); } };
  window._armBack = arm;
  window.addEventListener('popstate', e => {
    if (e.state && e.state.xd) { armed = true; return; }
    armed = false;
    if (!inApp()) return;
    const w = topWindow();
    if (w) closeTop(w);
    else if (_trail.length) goScreen(_trail.pop(), true);
    else if (getActiveScreenName() !== 'home') goScreen('home', true);
    else { history.back(); return; }                     // tidak ada yang bisa ditutup: keluar seperti biasa
    arm();
  });
  const mo = new MutationObserver(arm);
  document.querySelectorAll('.overlay').forEach(o => mo.observe(o, { attributes: true, attributeFilter: ['class'] }));
  mo.observe(document.body, { childList: true });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.target.closest?.('.cat-picker')) return;
    const w = topWindow();
    if (w && w.id) closeTop(w);
  });
  document.getElementById('tx-overlay').addEventListener('mousedown', e => { if (e.target.id === 'tx-overlay' && !txFilled()) closeTxModal(); });
})();
