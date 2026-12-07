// ─── IKON (sprite SVG di index.html) ──────────────────────────────────────────
const ico = (name, cls) => '<svg class="ico' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>';


// ─── PERFORMA ──────────────────────────────────────────────────────────────
// Chart.js: pendekkan animasi di layar kecil (dipasang begitu library selesai dimuat, lihat ensureChart)
function applyChartDefaults() {
  if (!window.Chart || !Chart.defaults || Chart._xdTuned) return;
  Chart._xdTuned = true;
  // (pembatas devicePixelRatio dihapus: selisih DPR asli vs DPR terbatas membuat Chart.js
  //  menghitung ulang kanvas saat layar berubah ukuran -> chart bisa tampil mengecil)
  if (Chart.defaults.animation && window.matchMedia && matchMedia('(max-width: 899.98px)').matches) Chart.defaults.animation.duration = 350;
}

// Library besar dimuat HANYA saat dibutuhkan (dulu ~2 MB dimuat setiap membuka aplikasi)
const _libLoading = {};
function loadScriptOnce(url) {
  if(_libLoading[url]) return _libLoading[url];
  return _libLoading[url] = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = url; s.async = true;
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
  return '<tr><td style="color:var(--muted);font-size:15px;padding:12px 8px;white-space:nowrap;">'+fmtTanggal(t.date)+'</td>'
    +'<td style="font-size:16px;font-weight:500;padding:12px 8px;">'+(t.icon||'')+'&nbsp;'+(t.desc||'-')+'</td>'
    +'<td style="font-size:15px;color:var(--muted);padding:12px 8px;">'+(t.cat||'-')+'</td>'
    +'<td style="font-size:16px;font-weight:600;text-align:right;padding:12px 8px;white-space:nowrap;color:'+(t.type==='income'?'var(--green)':'var(--red)')+';">'+(t.type==='income'?'+':'-')+' '+fmt(t.amount)+'</td></tr>';
}

// ─── DATA AKUN DI NEON: URL GOOGLE APPS SCRIPT + OPENAI API KEY ─────────────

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
// Login di perangkat baru -> otomatis terisi dari database. Diinput ulang hanya kalau URL/key memang diganti.
const GS_URL_KEY = 'mm_gs_url';
const SYNC_FIELDS = ['gasUrl', 'openaiKey'];

const localField = {
  get(f) {
    return localStorage.getItem(f === 'gasUrl' ? GS_URL_KEY : userStorageKey('xdape_openai_key')) || '';
  },
  set(f, v) {
    const k = f === 'gasUrl' ? GS_URL_KEY : userStorageKey('xdape_openai_key');
    if (v) localStorage.setItem(k, v); else localStorage.removeItem(k);
    if (f === 'openaiKey') window._openaiKey = v || '';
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

async function getUserGsUrl() {
  const doc = await getUserDoc();
  if (doc && doc.gasUrl) return doc.gasUrl;
  return localField.get('gasUrl');
}

async function saveUserGsUrl(url) {
  localField.set('gasUrl', url);
  const ok = await setUserField('gasUrl', url);
  setPending('gasUrl', !ok);
  return ok;
}

// ─── GS URL DISPLAY / EDIT (✅ PERBAIKAN) ────────────────────────────────
function initGsUrlDisplay(url) {
  const textEl = document.getElementById('gs-url-text');
  if (textEl) {
    // Tampilkan status, bukan URL mentah
    textEl.textContent = url ? '✓ URL sudah diatur' : 'Belum diatur';
  }
}

function editGsUrl() {
  const displayEl = document.getElementById('gs-url-display');
  const editEl    = document.getElementById('gs-url-edit');
  const inputEl   = document.getElementById('gs-url');
  if (!displayEl || !editEl || !inputEl) return;

  displayEl.style.display = 'none';
  editEl.style.display    = 'block';

  // Input dikosongkan — tidak menampilkan URL lama
  inputEl.value = '';
  inputEl.placeholder = 'Masukkan URL baru (kosongkan jika tidak ingin mengubah)';

  setTimeout(() => autoFocus(inputEl), 100);
}

async function confirmGsUrl() {
  const inputEl = document.getElementById('gs-url');
  if (!inputEl) return;
  const url = inputEl.value.trim();

  // Ambil URL lama untuk referensi
  const oldUrl = await getUserGsUrl();

  // Jika input kosong → pertahankan URL lama, jangan hapus
  if (!url) {
    initGsUrlDisplay(oldUrl);

    document.getElementById('gs-url-display').style.display = 'flex';
    document.getElementById('gs-url-edit').style.display     = 'none';

    showToast('URL tidak diubah');
    return;
  }

  // Validasi URL
  if (!url.startsWith('https://script.google.com')) {
    showToast('URL harus dari script.google.com');
    return;
  }

  // Simpan URL baru
  await saveUserGsUrl(url);
  initGsUrlDisplay(url);

  document.getElementById('gs-url-display').style.display = 'flex';
  document.getElementById('gs-url-edit').style.display     = 'none';

  showToast('✓ URL Google Sheets disimpan');
}

function cancelGsUrl() {
  document.getElementById('gs-url-display').style.display = 'flex';
  document.getElementById('gs-url-edit').style.display     = 'none';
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
    ['🛒','Belanja','#2dd4bf'], ['💊','Kesehatan','#34d399'], ['💈','Perawatan Diri','#c084fc'],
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

const _esc = s => String(s).replace(/[&<>"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));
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
  recurring: []
};
const _DEFAULT_BUDGETS_JSON = JSON.stringify(state.budgets);   // anggaran bawaan (belum diubah pengguna)

const save = () => { localStorage.setItem(userStorageKey(SK), JSON.stringify(state)); if (typeof dbSchedule === 'function') dbSchedule(); };
const load = () => {
  let d = localStorage.getItem(userStorageKey(SK));
  if (!d) d = localStorage.getItem(SK);
  if(d) {
    const parsed = JSON.parse(d);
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
};


// ─── LOG AKTIVITAS (siapa, transaksi apa, kapan) ───────────────────────────
// Dicatat ke database (Neon) lewat /api/activity. Kalau sedang offline, antre dulu di perangkat
// lalu dikirim otomatis begitu online lagi. Login/logout dicatat langsung oleh server.
// ─── DATABASE (Neon) = DATA UTAMA ────────────────────────────────────────────────
// Transaksi + tabungan/anggaran/transaksi rutin disimpan di Neon (lewat /api/data). Aplikasi tetap menyimpan
// salinan di perangkat (cepat & bisa offline) dan mengirim perubahan otomatis. Google Sheets TIDAK ikut
// sinkron otomatis: Sheets hanya dipakai saat Anda menekan "Backup Sekarang" (lihat backupToSheets).
const DB_KEY = 'xdape_dbsync';
const DB_META = ['goals', 'budgets', 'recurring'];
let _dbState = null, _dbP = Promise.resolve(), _dbTimer = null, _dbIntervalSet = false;
const dbStatus = { state: 'idle', err: '', warn: '' };

function dbSt() {
  if (!_dbState) {
    try { _dbState = JSON.parse(localStorage.getItem(userStorageKey(DB_KEY)) || 'null'); } catch (e) {}
    if (!_dbState || typeof _dbState !== 'object') _dbState = { cursor: 0, txh: null, mh: {}, last: null };
    if (!_dbState.mh) _dbState.mh = {};
  }
  return _dbState;
}
const dbReset = () => { _dbState = null; dbStatus.state = 'idle'; dbStatus.err = ''; dbStatus.warn = ''; };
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
  return {
    id: _dbClean(t.id, 64), type: t.type === 'income' ? 'income' : 'expense',
    desc: _dbClean(t.desc, 200), cat: _dbClean(t.cat, 60), icon: _dbClean(t.icon, 16),
    amount: Math.round(Number(t.amount) || 0), date: String(t.date || ''),
    time: /^\d{2}:\d{2}/.test(String(t.time || '')) ? String(t.time).slice(0, 5) : '',
    km: km > 0 && km <= 9999999 ? km : 0, svc: _dbClean(t.svc, 40)
  };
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
// Bandingkan isi perangkat dengan yang terakhir diterima server: apa yang harus dikirim / dihapus
function dbDiff() {
  const st = dbSt(), txh = st.txh || {}, put = [], seen = new Set();
  const norm = dbNormalize();
  for (const t of state.transactions) {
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

// ── Tarik perubahan dari server (bertahap: hanya yang berubah sejak sinkron terakhir) ──
async function dbPull() {
  const st = dbSt(), first = st.txh === null, txh = first ? {} : st.txh;
  const local = new Map();
  state.transactions.forEach(t => { if (t) local.set(String(t.id), t); });
  let after = first ? 0 : (st.cursor || 0), more = true, meta = null, touched = false;
  while (more) {
    const d = await window._authApi('data?after=' + after + '&limit=500');
    if (!window._userId) throw new Error('logout');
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
          touched = true;
        }
        lt.synced = true; txh[id] = h;
      } else if (!first && txh[id] !== undefined) {
        /* pernah ada lalu dihapus di perangkat ini: penghapusan menunggu dikirim */
      } else {
        const nt = { id, type: p.type, desc: p.desc, cat: p.cat, icon: p.icon, amount: p.amount, date: p.date, time: p.time, synced: true };
        if (p.km) nt.km = p.km;
        if (p.svc) nt.svc = p.svc;
        local.set(id, nt); txh[id] = h; touched = true;
      }
    }
    after = d.rev; more = d.hasMore;
    if (!more) meta = d.meta;
  }
  if (touched) state.transactions = dbSortTx([...local.values()]);
  let metaTouched = false;
  if (meta) for (const k of DB_META) {
    if (!Array.isArray(meta[k])) continue;                 // server belum punya: nanti dikirim dari sini
    const lh = dbMetaHash(k), sh = dbHash(JSON.stringify(meta[k]));
    if (st.mh[k] === undefined) {                          // perangkat ini belum pernah sinkron
      if (dbPristine(k)) { state[k] = meta[k]; st.mh[k] = sh; metaTouched = true; }   // perangkat baru: ikut server
    } else if (st.mh[k] === lh && sh !== lh) { state[k] = meta[k]; st.mh[k] = sh; metaTouched = true; }
  }
  st.txh = txh; st.cursor = after; dbSaveSt();
  if (touched || metaTouched) { save(); renderAll(); if (typeof renderBudgets === 'function' && isScreenActive('budget')) renderBudgets(); if (metaTouched && typeof renderGoals === 'function' && isScreenActive('goals')) renderGoals(); }
}

// ── Kirim perubahan perangkat ini ke server ──
async function dbFlush() {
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
  DB_META.forEach(k => { mh[k] = dbMetaHash(k); if (st.mh[k] !== mh[k]) metaPut[k] = state[k] || []; });
  const hasMeta = Object.keys(metaPut).length > 0;
  // perubahan kecil (kasus umum) = 1 permintaan saja; data besar dipecah per 150 / 500
  const nb = Math.max(Math.ceil(put.length / 150), Math.ceil(dels.length / 500), hasMeta ? 1 : 0);
  for (let i = 0; i < nb; i++) {
    const batch = put.slice(i * 150, i * 150 + 150);
    const b = dels.slice(i * 500, i * 500 + 500);
    const body = {};
    if (batch.length) body.put = batch.map(x => x[0]);
    if (b.length) body.del = b;
    if (i === nb - 1 && hasMeta) body.meta = metaPut;
    await window._authApi('data', 'POST', body);
    if (!window._userId) throw new Error('logout');
    batch.forEach(x => { st.txh[x[0].id] = x[1]; x[2].synced = true; });
    b.forEach(id => delete st.txh[id]);
    if (i === nb - 1 && hasMeta) Object.keys(metaPut).forEach(k => { st.mh[k] = mh[k]; });
    dbSaveSt();
  }
  return put.length;
}

async function dbRun(mode) {
  if (!window._userId || !window._authApi || !navigator.onLine) return;
  dbStatus.state = 'syncing'; updateSyncUI('syncing');
  let sent = 0;
  try {
    const st = dbSt();
    if (mode !== 'flush' || st.txh === null) await dbPull();
    sent = await dbFlush();
    st.last = new Date().toISOString(); dbSaveSt();
    dbStatus.state = 'ok'; dbStatus.err = '';
  } catch (e) {
    if (e && e.message === 'logout') { dbStatus.state = 'idle'; return; }
    dbStatus.state = 'error';
    dbStatus.err = e && e.code === 'network-error' ? 'tidak ada koneksi' : ((e && e.message) || 'gagal');
  }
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
        const d = await window._authApi('data?after=' + after + '&limit=1000');
        d.items.forEach(it => { if (!it.deleted) all.push(it); });
        after = d.rev; more = d.hasMore; if (!more) meta = d.meta;
      }
      const st = dbSt(), txh = {};
      state.transactions = dbSortTx(all.map(it => { const p = dbPayload(it); txh[p.id] = dbHash(JSON.stringify(p)); return { ...p, ...(p.km ? {} : { km: undefined }), synced: true }; }).map(t => { if (!t.km) delete t.km; if (!t.svc) delete t.svc; return t; }));
      st.mh = {};
      if (meta) DB_META.forEach(k => { if (Array.isArray(meta[k])) { state[k] = meta[k]; st.mh[k] = dbMetaHash(k); } });
      st.txh = txh; st.cursor = after; st.last = new Date().toISOString(); dbSaveSt();
      save(); renderAll(); if (isScreenActive('budget')) renderBudgets(); if (isScreenActive('goals')) renderGoals();
      dbStatus.state = 'ok'; dbStatus.warn = ''; renderDbStatus(); updateSyncUI('online');
      showToast('✓ ' + all.length.toLocaleString('id-ID') + ' transaksi dipulihkan dari database');
    } catch (e) { showToast('Gagal memulihkan: ' + ((e && e.message) || 'coba lagi')); }
  }).catch(() => {});
  return _dbP;
}

const BK_KEY = 'xdape_lastbackup';
function lastBackup() { try { return JSON.parse(localStorage.getItem(userStorageKey(BK_KEY)) || 'null'); } catch (e) { return null; } }
const _fmtWaktu = iso => { try { return new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace('.', ':'); } catch (e) { return ''; } };
function renderDbStatus() {
  const st = dbSt(), pending = state.transactions.filter(t => t && t.synced === false).length;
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
  const b = document.getElementById('backup-sub'), lb = lastBackup();
  if (b) b.textContent = lb ? 'Backup terakhir: ' + _fmtWaktu(lb.at) + ' · ' + Number(lb.n).toLocaleString('id-ID') + ' transaksi' : 'Belum pernah backup';
}

// ── Backup ke Google Sheets: hanya saat tombol ditekan. Isi sheet diganti dengan salinan data dari database ──
let _backingUp = false;
async function backupToSheets() {
  if (_backingUp) return;
  const url = await getUserGsUrl();
  if (!url) { showToast('Isi dulu URL Google Apps Script di Pengaturan'); return; }
  if (!navigator.onLine) { showToast('Tidak ada koneksi internet'); return; }
  _backingUp = true;
  const post = async body => {
    const r = await fetch(url, { method: 'POST', mode: 'cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    const j = await r.json();
    if (j && j.status === 'error') throw new Error(/tidak dikenal/i.test(j.pesan || '') ? 'Script belum diperbarui. Pasang Code.gs terbaru lalu deploy ulang.' : (j.pesan || 'ditolak oleh script'));
    return j;
  };
  try {
    await dbSync('flush');                                           // pastikan database sudah yang terbaru dulu
    const txs = state.transactions.filter(Boolean).slice().sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.time || '').localeCompare(b.time || ''));
    const CH = 400;
    for (let i = 0; i === 0 || i < txs.length; i += CH) {
      showToast('⏳ Backup ' + Math.min(i + CH, txs.length).toLocaleString('id-ID') + ' / ' + txs.length.toLocaleString('id-ID') + ' transaksi...');
      const j = await post({ action: 'backup_transactions', reset: i === 0, transactions: txs.slice(i, i + CH).map(t => ({ id: String(t.id), type: t.type, desc: t.desc || '', cat: t.cat || '', amount: Number(t.amount) || 0, date: t.date, time: t.time || '', km: t.km || '', svc: t.svc || '' })) });
      if (j && j.status !== 'ok') throw new Error('Script belum diperbarui. Pasang Code.gs terbaru lalu deploy ulang.');
    }
    await post({ action: 'save_all_goals', goals: state.goals });
    await post({ action: 'save_all_budgets', budgets: state.budgets });
    await post({ action: 'save_all_recurring', recurring: state.recurring.map(r => ({ ...r })) });
    try { localStorage.setItem(userStorageKey(BK_KEY), JSON.stringify({ at: new Date().toISOString(), n: txs.length })); } catch (e) {}
    renderDbStatus();
    showToast('✓ Backup selesai: ' + txs.length.toLocaleString('id-ID') + ' transaksi ke Google Sheets');
  } catch (e) {
    showToast('Backup gagal: ' + ((e && e.message) || 'coba lagi'));
  } finally { _backingUp = false; }
}


const ACT_Q_KEY = 'xdape_actq';
const actQueue = () => { try { return JSON.parse(localStorage.getItem(userStorageKey(ACT_Q_KEY)) || '[]'); } catch(e) { return []; } };
const actSaveQ = q => { try { localStorage.setItem(userStorageKey(ACT_Q_KEY), JSON.stringify(q.slice(-500))); } catch(e) {} };
let _actFlushing = false;
function logActivity(kind, tx, note) {
  try {
    if (!tx || !window._userId) return;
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
      '<div class="act-sub">' + _esc(l.cat || '') + (l.date ? ' · tgl transaksi ' + fmtTanggal(l.date) : '') + '</div>' +
      (l.note ? '<div class="act-note">' + _esc(l.note) + '</div>' : '') +
      '<div class="act-meta"><span class="act-chip ' + l.kind + '">' + chip + '</span> oleh ' + who + ' · ' + when + (dev ? '<br>' + dev : '') + '</div></div></div>';
  }
  const meta = { login: ['🔐', 'Login berhasil', ''], login_gagal: ['⚠️', 'Login gagal (password salah)', 'bad'],
                 terkunci: ['🔒', 'Akun dikunci sementara', 'bad'], logout: ['🚪', 'Logout', ''] }[l.kind] || ['•', l.kind, ''];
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
    else if (e.noBody && e.status >= 500) msg = 'Server log gagal dimuat (' + e.status + '). Biasanya ada file yang belum diunggah: api/lib/activitylog.js, atau api/activity.js masih versi lama. Cek Vercel → Deployments → Logs.';
    if (reset) box.innerHTML = '<div class="act-empty">' + _esc(msg) + '</div>';
    else showToast('Gagal memuat');
  } finally { actLoading = false; }
}

// ─── AUTH ──────────────────────────────────────────────────────────────────
function openChangeAccount() {
  document.getElementById('acc-user').value    = window._userName || '';
  document.getElementById('acc-new').value     = '';
  document.getElementById('acc-confirm').value = '';
  document.getElementById('acc-error').textContent = '';
  document.getElementById('acc-overlay').classList.add('open');
  setTimeout(() => autoFocus(document.getElementById('acc-user')), 300);
}

async function saveChangeAccount() {
  const current  = window._userName || '';
  const username = (document.getElementById('acc-user').value || '').trim().toLowerCase();
  const newPass  = document.getElementById('acc-new').value;
  const confirm  = document.getElementById('acc-confirm').value;
  const errEl    = document.getElementById('acc-error');
  errEl.textContent = '';

  const nameChanged = username !== current;
  const passChanged = newPass !== '';
  if(nameChanged && !/^[a-z0-9][a-z0-9._-]{2,31}$/.test(username)) { errEl.textContent = 'Username 3–32 karakter: huruf kecil, angka, titik, strip, atau garis bawah'; return; }
  if(passChanged && newPass.length < 6)  { errEl.textContent = 'Password baru minimal 6 karakter'; return; }
  if(passChanged && newPass !== confirm) { errEl.textContent = 'Konfirmasi password tidak cocok'; return; }
  if(!nameChanged && !passChanged)       { errEl.textContent = 'Tidak ada yang diubah'; return; }

  try {
    const d = await window._authChangeAccount({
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
    if(e.code === 'too-many-requests')      msg = 'Terlalu banyak percobaan, coba lagi nanti';
    else if(e.code === 'network-error')     msg = 'Tidak ada koneksi internet';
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
  if (typeof closeDrawer === 'function') closeDrawer();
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
    recurring: []
  };
  historyDateFrom = ''; historyDateTo = ''; historyDateAuto = true;
  editingTxId = null;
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
  // Animasi pintu merah tetap tampil, tapi halaman login sudah siap di baliknya (tidak lagi menunggu server),
  // jadi begitu animasi selesai langsung terlihat form login, tanpa layar kosong.
  if (window._authLogout) window._authLogout();
  setTimeout(() => {
    if (window._showAuthTransition) window._showAuthTransition({ text: 'Sampai jumpa kembali', warning: true });
  }, 200);
  setTimeout(() => {      // animasi pintu selesai (±1,7 dtk setelah muncul) + jeda sebentar, baru tampil halaman login
    if (window._hideAuthTransition) window._hideAuthTransition();
  }, 2350);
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
  const eyeBtn = document.getElementById('eye-btn');
  if(eyeBtn) eyeBtn.querySelector('use')?.setAttribute('href', balHidden ? '#i-eye-off' : '#i-eye');
  document.querySelectorAll('.bs-val').forEach(el => el.classList.toggle('hidden-val', balHidden));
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
  dbStart();
  load();
  applyHistoryMonthDefault();   // Riwayat langsung menampilkan bulan ini (tgl 1 s/d akhir bulan)
  applyScreenEarly();   // langsung tampilkan tab terakhir, tanpa kedip ke Beranda
  const savedHide = localStorage.getItem(userStorageKey(HK));
  balHidden = savedHide === 'true';
  investOn = localStorage.getItem(userStorageKey(INV_KEY)) === '1';
  populateCatSelects();

  // PERF: tampilkan dulu dari data di perangkat. Dulu di sini ada `await` ke server (Neon bisa "tidur" ±1 detik),
  // sehingga layar kosong sampai jaringan menjawab.
  const localGs = localField.get('gasUrl');
  const el = document.getElementById('gs-url');
  if(el) el.value = localGs;
  initGsUrlDisplay(localGs);

  updateUserInfo();
  window._chartsWanted = true;
  initCharts();
  renderAll();
  renderRecurring();
  checkBudgetAlerts();
  setupScriptTemplate();
  checkOffline();
  updateSyncUI();
  updateNotifToggleUI();
  loadOpenAIKey();
  applyBalVis();

  const lastScreen = localStorage.getItem('xdape_last_screen') || 'home';
  goScreen(lastScreen);
  restoreTxModal();     // kalau sebelum refresh sedang input transaksi, buka lagi

  setTimeout(() => checkGoalDeadlineNotif(), 3000);

  initTopbarScrollBehavior();
  if(!window._netInit) {
    window._netInit = true;
    window.addEventListener('online',  ()=>{ checkOffline(); dbSync('full'); flushActivity(); });
    window.addEventListener('offline', ()=>  checkOffline());
  }

  // Di latar: samakan URL/key dengan database, lalu muat dari Sheets & jalankan transaksi rutin
  setTimeout(async () => {
    try { await syncUserSecrets(); } catch(e) {}
    const gsUrl = await getUserGsUrl();
    const el2 = document.getElementById('gs-url');
    if(el2) el2.value = gsUrl;
    initGsUrlDisplay(gsUrl);
    loadOpenAIKey();
    await dbSync('full');            // data utama dari database (Neon), bukan dari Sheets
    await processRecurring();
  }, 300);
}

function updateUserInfo() {
  const username = window._userName || '';
  const sub = document.getElementById('settings-username');
  if(sub) sub.textContent = username;
  const initial = username ? username[0].toUpperCase() : '?';
  document.querySelectorAll('.avatar').forEach(av => av.textContent = initial);
}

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
    document.getElementById('app-sidebar')?.classList.remove('open');
    document.querySelector('.topbar')?.classList.remove('topbar-hidden');
  }
});

// ─── MOBILE DRAWER ─────────────────────────────────────────────────────────
function clearDrawerDrag() {
  const sb = document.getElementById('app-sidebar'), bd = document.getElementById('drawer-backdrop');
  if(sb) { sb.style.transform = ''; sb.style.transition = ''; sb.style.visibility = ''; }
  if(bd) { bd.style.opacity = ''; bd.style.transition = ''; bd.style.visibility = ''; bd.style.pointerEvents = ''; }
}

function openDrawer() {
  const sidebar  = document.getElementById('app-sidebar');
  const backdrop = document.getElementById('drawer-backdrop');
  if(!sidebar || !backdrop) return;
  clearDrawerDrag();
  sidebar.classList.add('open');
  backdrop.classList.add('open');
  document.body.classList.add('drawer-open');   // latar tidak ikut tergulir: backdrop memakai touch-action:none
}

function closeDrawer() {
  const sidebar  = document.getElementById('app-sidebar');
  const backdrop = document.getElementById('drawer-backdrop');
  if(!sidebar || !backdrop) return;
  clearDrawerDrag();
  sidebar.classList.remove('open');
  backdrop.classList.remove('open');
  document.body.classList.remove('drawer-open');
}

// Geser: drawer mengikuti jari saat dibuka (dari tepi kiri) atau ditutup (geser ke kiri); lepas = lanjut/kembali sesuai posisi & kecepatan
(function() {
  const mq = window.matchMedia('(max-width: 899.98px)');
  let mode = null, locked = false, sx = 0, sy = 0, st = 0, W = 300, progress = 0, samples = [];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function setProgress(p) {
    const sb = document.getElementById('app-sidebar'), bd = document.getElementById('drawer-backdrop');
    if(!sb || !bd) return;
    progress = p;
    document.body.classList.toggle('drawer-open', p > 0.02);
    sb.style.visibility = 'visible';
    sb.style.transform = 'translate3d(' + ((p - 1) * 100) + '%,0,0)';
    bd.style.visibility = 'visible';
    bd.style.pointerEvents = 'auto';
    bd.style.opacity = String(p);
  }

  document.addEventListener('touchstart', e => {
    mode = null; locked = false; samples = [];
    if(!mq.matches || e.touches.length !== 1 || document.body.classList.contains('modal-open')) return;
    const sb = document.getElementById('app-sidebar'); if(!sb) return;
    const t = e.touches[0]; sx = t.clientX; sy = t.clientY; st = performance.now(); W = sb.offsetWidth || 300;
    if(sb.classList.contains('open')) mode = 'close';
    else if(sx <= 24) mode = 'open';
  }, { passive: true });

  document.addEventListener('touchmove', e => {
    if(!mode) return;
    const t = e.touches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if(!locked) {
      if(Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if(Math.abs(dy) > Math.abs(dx)) { mode = null; return; }      // gulir vertikal: abaikan
      locked = true;
      const sb = document.getElementById('app-sidebar'), bd = document.getElementById('drawer-backdrop');
      sb.style.transition = 'none'; bd.style.transition = 'none';
    }
    samples.push({ x: t.clientX, t: performance.now() }); if(samples.length > 8) samples.shift();
    setProgress(clamp(mode === 'open' ? dx / W : 1 + dx / W, 0, 1));
  }, { passive: true });

  function finish(e) {
    if(!mode || !locked) { mode = null; return; }
    const now = performance.now();                                     // kecepatan = gerakan 120 ms TERAKHIR (bukan rata-rata sejak mulai)
    const recent = samples.filter(s => now - s.t < 120);
    const v = recent.length > 1 ? (recent[recent.length - 1].x - recent[0].x) / Math.max(1, recent[recent.length - 1].t - recent[0].t) : 0;   // px/ms
    let open = progress > 0.5;
    if(Math.abs(v) > 0.45) open = v > 0;                               // lemparan cepat menentukan arah
    mode = null; locked = false;
    clearDrawerDrag();
    if(open) openDrawer(); else closeDrawer();
  }
  document.addEventListener('touchend', finish, { passive: true });
  document.addEventListener('touchcancel', finish, { passive: true });
  document.addEventListener('keydown', e => { if(e.key === 'Escape') closeDrawer(); });
})();

// ─── NAV ───────────────────────────────────────────────────────────────────
const FAB_HIDDEN_SCREENS = new Set(['budget','goals','recurring','data','log','settings']);

let _navToken = 0;
function goScreen(name) {
  closeDrawer();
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

  ['home','recap','history','budget','goals','recurring','data','log','settings'].forEach(n => {
    document.getElementById('snav-'+n)?.classList.toggle('active', n===name);
    document.getElementById('mnav-'+n)?.classList.toggle('active', n===name);
  });
  // 'instant' menimpa scroll-behavior:smooth, kalau tidak, pindah menu jadi animasi gulir yang berat
  try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch(e) { window.scrollTo(0, 0); }

  // Render berat (grafik, ratusan baris) ditunda sampai frame berikutnya: animasi drawer tidak tersendat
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
    return {from:localDateStr(d), to:localDateStr(now)};
  }
  if(period.startsWith('ym:')) { const [y,m]=period.slice(3).split('-'); return {from:y+'-'+m+'-01', to:y+'-'+m+'-'+new Date(parseInt(y),parseInt(m),0).getDate()}; }
  if(period.startsWith('yr:')) { const y=period.slice(3); return {from:y+'-01-01', to:y+'-12-31'}; }
  return null;
}
// Pilihan periode untuk semua export (PDF, XLSX, JSON): [nilai, label, label untuk nama file]
const EXPORT_PERIODS = [
  ['all',    'Semua Data',        'Semua'],
  ['month',  'Bulan Ini',         'Bulan-Ini'],
  ['2week',  '2 Minggu Terakhir', '2-Minggu'],
  ['3month', '3 Bulan Terakhir',  '3-Bulan'],
  ['1year',  '1 Tahun Terakhir',  '1-Tahun']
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
    if(box && box.clientWidth > 0) { mainChart.resize(); mainChart.update('none'); }
  });
}

function renderBalance() {
  const txs = filterByPeriod(state.transactions, currentPeriod);
  const inc = txs.filter(t=>t && t.type==='income').reduce((s,t)=>s+(Number(t.amount)||0),0);
  const exp = txs.filter(t=>t && t.type==='expense').reduce((s,t)=>s+(Number(t.amount)||0),0);
  const bal = inc - exp;

  const balNum = document.getElementById('bal-num');
  if(balNum) balNum.textContent = fmt(bal);

  const totalInc = document.getElementById('total-inc');
  if(totalInc) totalInc.textContent = fmt(inc);

  const totalExp = document.getElementById('total-exp');
  if(totalExp) totalExp.textContent = fmt(exp);

  const rateEl = document.getElementById('savings-rate');
  if(rateEl) {
    if(inc > 0) {
      const rate = Math.round((bal / inc) * 100);
      const color = rate >= 20 ? 'var(--green)' : rate >= 0 ? 'var(--amber)' : 'var(--red)';
      rateEl.textContent = (rate >= 0 ? '+' : '') + rate + '% tabungan';
      rateEl.style.color = color;
      rateEl.style.display = 'inline';
    } else {
      rateEl.style.display = 'none';
    }
  }

  const pendingCount = document.getElementById('pending-count');
  if(pendingCount) pendingCount.textContent = state.transactions.filter(t=>t && !t.synced).length;

  applyBalVis();
}

function txCard(t) {
  if(!t) return '';
  const amount = Number(t.amount) || 0;
  const icon = t.icon || '💸';
  const desc = t.desc || 'Tanpa keterangan';
  const date = t.date ? fmtTanggal(t.date) : '-';
  const cat = t.cat || 'Lainnya';

  return `<div class="tx-item" id="tx-${t.id}" onclick="openEditTx('${t.id}')">
    <div class="tx-ico">${icon}</div>
    <div class="tx-meta">
      <div class="tx-name">${desc}</div>
      <div class="tx-sub">${date} · ${cat}</div>${(t.km > 0 || t.svc) ? `<div class="tx-sub tx-km">${isDigitalCat(t.cat) ? '📱' : '🔧'} ${[t.svc, t.km > 0 ? fmtKm(t.km) : ''].filter(Boolean).join(' · ')}</div>` : ''}
    </div>
    <div class="tx-right">
      <div class="tx-amt ${t.type==='income'?'plus':'minus'}">${t.type==='income'?'+':'-'} ${fmt(amount)}</div>
      <div class="tx-sync${t.synced?' ok':''}"></div>
    </div>
    <button class="icon-btn sm danger tx-del" onclick="event.stopPropagation();deleteTx('${t.id}')" title="Hapus" aria-label="Hapus transaksi">${ico('trash-2')}</button>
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
      <div style="text-align:center;font-size:13px;color:var(--muted);margin-bottom:20px;">${tx.desc || ''} · ${fmt(tx.amount)}</div>
      <div style="display:flex;gap:10px;">
        <button onclick="document.getElementById('del-dialog').remove()"
          style="flex:1;padding:14px;border-radius:12px;border:1px solid var(--border);background:transparent;color:var(--muted);font-size:15px;cursor:pointer;">Batal</button>
        <button onclick="confirmDeleteTx('${id}')"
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
  const txs = filterByPeriod(state.transactions, currentPeriod).slice(0,6);
  const container = document.getElementById('home-tx');
  if(container) container.innerHTML = txs.length ? txs.map(txCard).join('') : '<div class="tx-empty">Belum ada transaksi</div>';
}

function renderHistory() {
  const q = (document.getElementById('search-input')?.value||'').toLowerCase();
  let txs = [...state.transactions];
  txs = txs.filter(t => t !== null);
  if(currentFilter==='income')  txs = txs.filter(t=>t.type==='income');
  if(currentFilter==='expense') txs = txs.filter(t=>t.type==='expense');
  if(currentFilter==='pending') txs = txs.filter(t=>!t.synced);
  // Default "bulan ini" tidak boleh menyembunyikan transaksi pending dari bulan lain
  const skipAutoRange = historyDateAuto && currentFilter === 'pending';
  if(historyDateFrom && !skipAutoRange) txs = txs.filter(t => t.date >= historyDateFrom);
  if(historyDateTo   && !skipAutoRange) txs = txs.filter(t => t.date <= historyDateTo);
  if(q) txs = txs.filter(t=> (t.desc||'').toLowerCase().includes(q) || (t.cat||'').toLowerCase().includes(q) || (t.svc||'').toLowerCase().includes(q));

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
    if(txs.length) renderChunked(container, txs, txCard, { chunk: 40 });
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
  const txs = state.transactions.filter(t => t !== null);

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
    const months = [...new Set(state.transactions.filter(t=>t).map(t=>t.date.slice(0,7)))].sort().reverse();
    if(months.length) { currentRecapPeriod = 'ym:' + months[0]; renderRecap(); }
  } else if(p === 'pilih-tahun') {
    buildRecapSelectors();
    const years = [...new Set(state.transactions.filter(t=>t).map(t=>t.date.slice(0,4)))].sort().reverse();
    if(years.length) { currentRecapPeriod = 'yr:' + years[0]; renderRecap(); }
  } else {
    renderRecap();
  }
}

function buildRecapSelectors() {
  const months = [...new Set(state.transactions.filter(t=>t).map(t=>t.date.slice(0,7)))].sort().reverse();
  const years  = [...new Set(state.transactions.filter(t=>t).map(t=>t.date.slice(0,4)))].sort().reverse();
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
  const txs = filterByPeriod(state.transactions, currentRecapPeriod);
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
  for(const t of state.transactions) {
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
        <div class="budget-name"><span class="budget-ico">${b.icon}</span><span>${b.name}</span></div>
        <div class="budget-actions">
          <button class="icon-btn sm" onclick="editBudgetLimit(${i})" title="Edit limit" aria-label="Edit limit">${ico('pencil')}</button>
          <button class="icon-btn sm danger" onclick="deleteBudget(${i})" title="Hapus" aria-label="Hapus budget">${ico('trash-2')}</button>
        </div>
      </div>
      <div class="budget-meta">
        <div class="budget-pct" style="color:${warn?'var(--red)':'var(--text)'}">${pct}%</div>
        <div class="budget-nums">${fmt(spent)} dari ${fmt(b.limit)}</div>
      </div>
      <div class="budget-track"><div class="budget-fill" style="width:${pct}%;background:${warn?'var(--red)':b.color}"></div></div>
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
    <div style="text-align:center;font-size:17px;font-weight:700;margin-bottom:4px;">${b.icon} ${b.name}</div>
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
  showToast('Budget diperbarui — menyinkron...');
  await syncBudgetsToSheets();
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
          <span class="goal-emoji">${g.icon || '💰'}</span>
          <div style="min-width:0;">
            <div class="goal-name">${g.name || 'Goal'}</div>
            <div class="goal-dead">${pct < 100 ? ico('calendar') + (g.deadline || '-') : ico('trophy') + 'Tercapai!'}</div>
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
    <div style="text-align:center;font-size:13px;color:var(--muted);margin-bottom:20px;">${g.icon || ''} ${g.name || ''}</div>
    <div style="display:flex;gap:10px;">
      <button onclick="document.getElementById('del-dialog').remove()" style="flex:1;padding:14px;border-radius:12px;border:1px solid var(--border);background:transparent;color:var(--muted);font-size:15px;cursor:pointer;">Batal</button>
      <button onclick="confirmDeleteGoal(${i})" style="flex:1;padding:14px;border-radius:12px;border:none;background:var(--red);color:#fff;font-size:15px;font-weight:700;cursor:pointer;">Hapus</button>
    </div>
  </div>`;
  document.body.appendChild(div);
}
function confirmDeleteGoal(i) { state.goals.splice(i,1); save(); document.getElementById('del-dialog')?.remove(); renderGoals(); syncGoalsToSheets(); showToast('Tabungan dihapus'); }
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
    <div style="text-align:center;font-size:17px;font-weight:700;margin-bottom:16px;">${g.name || ''}</div>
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
  save(); renderGoals(); syncGoalsToSheets();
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
      ? `${a.icon} <b>${a.name}</b> — budget <b>melebihi batas</b> (${a.pct}%)`
      : `${a.icon} <b>${a.name}</b> — budget hampir habis (${a.pct}%)`;
    return `<div class="budget-alert-item" style="background:${bg};border:1px solid ${border};color:${color};" onclick="goScreen('budget')">${msg}</div>`;
  }).join('');
}

// ─── BUDGET ADD/DELETE ─────────────────────────────────────────────────────
const BUDGET_EMOJIS = ['🍔','🛵','🛒','💊','🎮','📚','🏠','💼','✈️','☕','🎨','🐾','💇','⚽','🎵','💸'];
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
  await syncBudgetsToSheets();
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
    <div style="text-align:center;font-size:13px;color:var(--muted);margin-bottom:20px;">${b.icon} ${b.name}</div>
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
  await syncBudgetsToSheets();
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
const GOAL_EMOJIS=['💰','💻','🏖️','🛵','🏠','📱','✈️','🛡️','🎓','💍','🏋️','🎮','📷','🎸','🐶','👶'];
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
  const parts = deadlineRaw.split('-');
  const deadlineDisplay = parts.length === 3
    ? (BULAN_PENDEK[parseInt(parts[1])] + ' ' + parts[0])
    : deadlineRaw;
  state.goals.push({name,icon:goalEmoji,target,current,deadline:deadlineDisplay,deadlineDate:deadlineRaw,color:'#888'});
  save(); document.getElementById('goal-overlay').classList.remove('open');
  renderGoals(); syncGoalsToSheets();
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
  const dateEl = document.getElementById('tx-date');
  if(dateEl) dateEl.value = tx.date || todayStr();
  setTxType(tx.type || 'expense');
  document.getElementById('modal-title-tx').textContent = 'Edit Transaksi';
  document.getElementById('tx-overlay').classList.add('open');
  setTimeout(() => { autoFocus(inp); }, 300);
}

function closeEditMode() {
  editingTxId = null;
  document.getElementById('modal-title-tx').textContent = 'Transaksi Baru';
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
  setTxType('expense');
  document.getElementById('tx-overlay').classList.add('open');
  setTimeout(()=>{autoFocus(inp);},300);
}
function closeOverlay(e,id){if(e.target===document.getElementById(id))document.getElementById(id).classList.remove('open');}
function setTxType(t){
  txType=t;
  document.getElementById('tb-exp')?.classList.toggle('on',t==='expense');
  document.getElementById('tb-inc')?.classList.toggle('on',t==='income');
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
  txDrafts.push({type:txType,desc,cat,icon,amount,date,...getVehicleFields(cat)});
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
    const nm=document.createElement('span'); nm.textContent=d.desc+(d.km?' · '+fmtKm(d.km):'');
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
    ...(d.km ? {km:d.km} : {}), ...(d.svc ? {svc:d.svc} : {})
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
  showToast((n>1 ? n+' transaksi disimpan' : 'Disimpan')+(navigator.onLine?' — menyinkron...':' — sync saat online'));
  if(navigator.onLine) { for(const tx of created) await syncSingleTx(tx); }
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
      const diffNote = txDiffNote(state.transactions[idx], updated);
      state.transactions[idx] = updated;
      save();
      logActivity('tx_edit', updated, diffNote);
      document.getElementById('tx-overlay').classList.remove('open');
      closeEditMode();
      renderAll();
      stayOnScreen(keepScreen);
      showToast('Transaksi diperbarui');
      if(navigator.onLine) await syncSingleTx(updated, true);
    }
    return;
  }

  // Isi form yang sedang terbuka ikut masuk daftar, lalu semuanya disimpan
  txDrafts.push({type:txType,desc,cat,icon,amount,date:txDateVal,...getVehicleFields(cat)});
  return commitTxDrafts();
}

// ─── ✅ PERBAIKAN: SYNC FUNCTIONS (CORS + BATCH) ──────────────────────────


// Sheets tidak lagi sinkron otomatis (data utama di database). Backup manual: backupToSheets().
async function syncSingleTx() {}

// Tombol sinkron di atas / Pengaturan: sinkron dengan database
async function manualSync() {
  if (!navigator.onLine) { showToast('Tidak ada koneksi'); return; }
  showToast('⏳ Sinkron dengan database...');
  await dbSync('full');
  showToast(dbStatus.state === 'error' ? '⚠️ Sinkron gagal: ' + dbStatus.err : '✓ Tersinkron dengan database');
}

function markSynced(id, skipSave){const tx=state.transactions.find(t=>t && t.id===id);if(tx){tx.synced=true;if(!skipSave)save();}}
async function autoSync(){ await dbSync('full'); }

function dedupTransaksi(txs) {
  if(!txs) return [];
  const seen=new Set();
  return txs.filter(t=>{
    if(!t) return false;
    const key=t.id||(t.desc+'_'+t.date+'_'+t.amount);
    if(seen.has(key))return false;
    seen.add(key);return true;
  });
}

// Impor dari Google Sheets: hanya MENAMBAH transaksi yang belum ada di aplikasi (untuk memindahkan data lama).
// Tidak menimpa dan tidak menghapus apa pun. Data utama tetap di database.
async function loadFromSheets() {
  const url = await getUserGsUrl();
  if (!url) { showToast('Isi dulu URL Google Apps Script di Pengaturan'); return; }
  if (!navigator.onLine) { showToast('Tidak ada koneksi internet'); return; }
  showToast('☁️ Membaca Google Sheets...');
  try {
    const response = await fetch(url + '?action=get_all');
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const data = await response.json();
    let added = 0;
    if (Array.isArray(data.transactions)) {
      const have = new Set(state.transactions.filter(Boolean).map(t => String(t.id)));
      const add = [];
      data.transactions.forEach(t => {
        if (!t || !t.id || have.has(String(t.id))) return;
        const m = String(t.time || '').match(/\d{2}:\d{2}/);
        const km = Number(t.km) || 0;
        add.push({ ...t, date: sanitizeDate(t.date), time: m ? m[0] : '', amount: Number(t.amount) || 0, synced: false,
          ...(km ? { km } : {}), ...(t.svc ? { svc: t.svc } : {}) });
      });
      added = add.length;
      if (added) state.transactions = dbSortTx(dedupTransaksi([...state.transactions, ...add]));
    }
    if (Array.isArray(data.goals) && data.goals.length && !state.goals.length) state.goals = data.goals;
    if (Array.isArray(data.recurring) && data.recurring.length && !state.recurring.length) state.recurring = data.recurring;
    save(); renderAll(); syncPeriodPill();
    showToast(added ? '✓ ' + added.toLocaleString('id-ID') + ' transaksi ditambahkan dari Sheets' : 'Tidak ada transaksi baru di Sheets');
  } catch (e) {
    showToast('Gagal membaca Sheets: ' + e.message);
  }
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

// Sheets tidak lagi sinkron otomatis (data utama di database). Backup manual: backupToSheets().
async function syncGoalsToSheets() {}

// Sheets tidak lagi sinkron otomatis (data utama di database). Backup manual: backupToSheets().
async function syncBudgetsToSheets() {}

// ✅ testConnection (CORS)
async function testConnection() {
  const url=await getUserGsUrl();
  if(!url){showToast('Belum ada URL');return;}
  showToast('Mengecek koneksi...');
  try {
    const response=await fetch(url+'?action=get_transactions');
    if(response.ok) {
      const data = await response.json();
      showToast('✓ Koneksi berhasil! ' + (data.transactions?.length || 0) + ' transaksi di server');
    } else {
      showToast('Gagal: status '+response.status);
    }
  } catch(e){showToast('Gagal: '+e.message);}
}

// ✅ formatSheet (CORS)
async function formatSheet() {
  const url=await getUserGsUrl();
  if(!url){showToast('URL Sheets belum diatur');return;}
  showToast('Memformat sheet...');
  try {
    await fetch(url,{
      method:'POST',
      mode:'cors',
      headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({action:'format_sheet'})
    });
    showToast('✓ Sheet berhasil dirapikan!');
  } catch(e){showToast('Gagal: '+e.message);}
}

function updateSyncUI(status) {
  document.getElementById('mob-sync-icon')?.classList.toggle('spinning', status === 'syncing');
  const pending=state.transactions.filter(t=>t && !t.synced).length;
  const dot=document.getElementById('sidebar-sync-dot');
  const label=document.getElementById('sidebar-sync-label');
  if(!navigator.onLine){dot?.setAttribute('class','sync-dot offline');if(label)label.textContent='Offline';}
  else if(status==='syncing'){dot?.setAttribute('class','sync-dot syncing');if(label)label.textContent='Sinkronisasi...';}
  else if(status==='error'){dot?.setAttribute('class','sync-dot offline');if(label)label.textContent='Gagal sinkron';}
  else{dot?.setAttribute('class','sync-dot');if(label)label.textContent=pending>0?`${pending} pending`:'Tersinkron';}
  const banner=document.getElementById('sync-banner');
  if(banner){banner.classList.toggle('hidden',!(pending>0&&navigator.onLine));document.getElementById('sync-banner-txt').textContent=`${pending} data belum tersinkron ke Google Sheet.`;}
  const pl=document.getElementById('pending-sync-label');
  if(pl) pl.textContent=pending>0?`${pending} data belum tersinkron`:'Semua data sudah tersinkron';
  const pendingCountEl = document.getElementById('pending-count');
  if(pendingCountEl) pendingCountEl.textContent=pending;
  if(typeof renderDbStatus==='function') renderDbStatus();
}

function checkOffline() {
  const bar = document.getElementById('offline-bar');
  if(bar) bar.classList.toggle('show',!navigator.onLine);
  updateSyncUI();
}

// ─── EXPORT PDF ────────────────────────────────────────────────────────────
function openExportPDF() {
  const overlay = document.getElementById('pdf-overlay');
  if(overlay) overlay.classList.add('open');
}

function exportPDF() {
  const inclTx    = document.getElementById('pdf-opt-tx')?.checked;
  const inclRecap = document.getElementById('pdf-opt-recap')?.checked;
  const period    = document.getElementById('pdf-period')?.value || 'all';

  if(!inclTx && !inclRecap) { showToast('Pilih minimal satu konten'); return; }

  const txs = filterByPeriod(state.transactions, period).filter(t => t);
  const periodLabel = exportPeriodLabel(period);

  const inc = txs.filter(t=>t.type==='income').reduce((s,t)=>s+(Number(t.amount)||0),0);
  const exp = txs.filter(t=>t.type==='expense').reduce((s,t)=>s+(Number(t.amount)||0),0);
  const bal = inc - exp;
  const savRate = inc > 0 ? Math.round(bal/inc*100) : 0;

  const catMap = {};
  txs.filter(t=>t.type==='expense').forEach(t=>{ catMap[t.cat]=(catMap[t.cat]||0)+(Number(t.amount)||0); });
  const cats = Object.entries(catMap).sort((a,b)=>b[1]-a[1]);

  const CAT_COLORS_PDF = CAT_HEX;
  const FCOLS = ['#f87171','#fb923c','#facc15','#34d399','#f472b6','#38bdf8','#6366f1','#a78bfa','#e879f9'];

  function buildDonut(cats, total) {
    if(!cats.length || total <= 0) return '';
    const R=72, cx=90, cy=90, sw=32, circ=2*Math.PI*R;
    let slices='', offset=0;
    cats.forEach(([cat,amt],i) => {
      const pct=amt/total, dash=pct*circ;
      const color=CAT_COLORS_PDF[cat]||FCOLS[i%FCOLS.length];
      slices+=`<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${color}" stroke-width="${sw}"
        stroke-dasharray="${dash.toFixed(2)} ${(circ-dash).toFixed(2)}"
        stroke-dashoffset="${(-(offset/total)*circ).toFixed(2)}"
        transform="rotate(-90 ${cx} ${cy})"/>`;
      offset+=amt;
    });
    return `<svg width="180" height="180" viewBox="0 0 180 180">
      <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#f3f4f6" stroke-width="${sw}"/>
      ${slices}
      <text x="${cx}" y="${cy-8}" text-anchor="middle" font-size="9" fill="#9ca3af" font-family="Arial">Total</text>
      <text x="${cx}" y="${cy+9}" text-anchor="middle" font-size="11" font-weight="bold" fill="#111827" font-family="Arial">${fmtShort(total)}</text>
    </svg>`;
  }

  function buildBarChart(txs, period) {
    const W=520, H=160, pL=58, pB=30, pT=16, pR=10;
    const cW=W-pL-pR, cH=H-pB-pT;
    let labels=[], incD=[], expD=[];
    const now=new Date();

    if(period==='week') {
      for(let i=6;i>=0;i--) {
        const d=new Date(now); d.setDate(d.getDate()-i);
        const ds=localDateStr(d);
        labels.push(['Min','Sen','Sel','Rab','Kam','Jum','Sab'][d.getDay()]+'\n'+d.getDate());
        const dx=txs.filter(t=>t.date===ds);
        incD.push(dx.filter(t=>t.type==='income').reduce((s,t)=>s+(Number(t.amount)||0),0));
        expD.push(dx.filter(t=>t.type==='expense').reduce((s,t)=>s+(Number(t.amount)||0),0));
      }
    } else if(period==='3month'||period==='1year') {
      // per bulan, berurutan sesuai kalender (bukan Jan–Des)
      const r = getDateRange(period);
      const from=new Date(r.from+'T00:00:00'), to=new Date(r.to+'T00:00:00');
      const mn=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
      const idx={};
      for(let d=new Date(from.getFullYear(),from.getMonth(),1); d<=to; d.setMonth(d.getMonth()+1)) {
        idx[d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')] = labels.length;
        labels.push(mn[d.getMonth()] + ((d.getMonth()===0 || !labels.length) ? ' '+String(d.getFullYear()).slice(2) : ''));
        incD.push(0); expD.push(0);
      }
      txs.forEach(t=>{
        const i=idx[String(t.date).slice(0,7)]; if(i===undefined) return;
        if(t.type==='income') incD[i]+=(Number(t.amount)||0); else expD[i]+=(Number(t.amount)||0);
      });
    } else if(period==='month'||period==='prev'||period==='1month'||period==='2week') {
      const r = getDateRange(period);
      if(!r || !r.from || !r.to) return buildBarChart(txs, 'week');
      const from=new Date(r.from+'T00:00:00'), to=new Date(r.to+'T00:00:00');
      if(isNaN(from.getTime()) || isNaN(to.getTime())) return buildBarChart(txs, 'week');
      for(let d=new Date(from);d<=to;d.setDate(d.getDate()+1)) {
        const ds=localDateStr(d);
        labels.push(d.getDate()+'');
        const dx=txs.filter(t=>t.date===ds);
        incD.push(dx.filter(t=>t.type==='income').reduce((s,t)=>s+(Number(t.amount)||0),0));
        expD.push(dx.filter(t=>t.type==='expense').reduce((s,t)=>s+(Number(t.amount)||0),0));
      }
    } else {
      const months=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
      labels=months; incD=new Array(12).fill(0); expD=new Array(12).fill(0);
      txs.forEach(t=>{ const m=parseInt(t.date.slice(5,7))-1;
        if(t.type==='income') incD[m]+=(Number(t.amount)||0); else expD[m]+=(Number(t.amount)||0); });
    }

    const maxVal=Math.max(...incD,...expD,1);
    const n=labels.length;
    const slotW=cW/n;
    const bw=Math.max(3, Math.min(16, slotW*0.3));
    const gap=bw*0.4;
    let bars='',xLbl='',yGrid='';

    for(let s=0;s<=4;s++) {
      const y=pT+cH*(1-s/4), v=maxVal*(s/4);
      yGrid+=`<line x1="${pL}" y1="${y.toFixed(1)}" x2="${W-pR}" y2="${y.toFixed(1)}" stroke="#f0f0f0" stroke-width="0.8"/>`;
      yGrid+=`<text x="${pL-5}" y="${(y+3.5).toFixed(1)}" text-anchor="end" font-size="8" fill="#9ca3af" font-family="Arial">${fmtShort(v)}</text>`;
    }
    labels.forEach((lbl,i)=>{
      const x=pL+(i+0.5)*slotW;
      const iH=Math.max(0,(incD[i]/maxVal)*cH);
      const eH=Math.max(0,(expD[i]/maxVal)*cH);
      if(iH>0) bars+=`<rect x="${(x-bw-gap/2).toFixed(1)}" y="${(pT+cH-iH).toFixed(1)}" width="${bw}" height="${iH.toFixed(1)}" fill="#4ade80" rx="2"/>`;
      if(eH>0) bars+=`<rect x="${(x+gap/2).toFixed(1)}" y="${(pT+cH-eH).toFixed(1)}" width="${bw}" height="${eH.toFixed(1)}" fill="#f87171" rx="2"/>`;
      if(n<=31 || i%Math.ceil(n/20)===0)
        xLbl+=`<text x="${x.toFixed(1)}" y="${H-pB+12}" text-anchor="middle" font-size="7.5" fill="#9ca3af" font-family="Arial">${lbl}</text>`;
    });
    return `<svg width="100%" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
      ${yGrid}
      <line x1="${pL}" y1="${pT}" x2="${pL}" y2="${H-pB}" stroke="#d1d5db" stroke-width="1"/>
      <line x1="${pL}" y1="${H-pB}" x2="${W-pR}" y2="${H-pB}" stroke="#d1d5db" stroke-width="1"/>
      ${bars}${xLbl}
      <rect x="${pL}" y="3" width="9" height="7" fill="#4ade80" rx="1.5"/>
      <text x="${pL+12}" y="10" font-size="8.5" fill="#4b5563" font-family="Arial">Pemasukan</text>
      <rect x="${pL+72}" y="3" width="9" height="7" fill="#f87171" rx="1.5"/>
      <text x="${pL+84}" y="10" font-size="8.5" fill="#4b5563" font-family="Arial">Pengeluaran</text>
    </svg>`;
  }

  const tglPrint = new Date().toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const username = window._userName || 'x-dape';

  const sorted = txs.slice().sort((a,b)=>b.date.localeCompare(a.date));

  let html = `<!DOCTYPE html>
<html lang="id"><head>
<meta charset="UTF-8"/>
<title>x-dape — Laporan ${periodLabel}</title>
<style>
*{margin:0;padding:0;box-sizing:border-box;}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact;}
body{
  font-family:Arial,Helvetica,sans-serif;
  font-size:11px;color:#111827;
  background:#fff;
  padding:28px 32px;
  max-width:800px;
  margin:0 auto;
}
.print-bar{
  position:fixed;bottom:0;left:0;right:0;
  background:#1a1a2e;color:#fff;
  padding:12px 24px;
  display:flex;align-items:center;justify-content:space-between;
  gap:12px;font-family:Arial,sans-serif;font-size:13px;
  z-index:9999;box-shadow:0 -4px 24px rgba(0,0,0,.3);
}
.print-bar strong{font-size:14px;}
.print-bar .hint{color:#9ca3af;font-size:11px;margin-left:10px;}
.print-bar .btn-print{
  background:#fff;color:#1a1a2e;border:none;
  padding:9px 20px;border-radius:8px;
  font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap;
}
.print-bar .btn-print:hover{background:#e5e7eb;}
.print-bar .btn-close{
  background:transparent;color:#6b7280;border:none;
  padding:8px 10px;font-size:18px;cursor:pointer;line-height:1;
}
.print-bar .btn-close:hover{color:#fff;}
@media print{
  .print-bar{display:none !important;}
  body{padding:0 !important;max-width:100% !important;}
}
.doc-header{
  display:flex;justify-content:space-between;align-items:flex-start;
  border-bottom:2.5px solid #1a1a2e;
  padding-bottom:14px;margin-bottom:20px;
}
.doc-title{font-size:20px;font-weight:700;color:#1a1a2e;letter-spacing:-0.3px;}
.doc-sub{font-size:10px;color:#6b7280;margin-top:3px;}
.doc-meta{text-align:right;}
.doc-meta .period-badge{
  display:inline-block;background:#1a1a2e;color:#fff;
  font-size:9px;font-weight:600;letter-spacing:.6px;
  padding:3px 10px;border-radius:100px;text-transform:uppercase;
  margin-bottom:4px;
}
.doc-meta .print-date{font-size:9px;color:#9ca3af;}
.section{margin-bottom:22px;}
.section-title{
  font-size:10px;font-weight:700;text-transform:uppercase;
  letter-spacing:0.8px;color:#6b7280;
  margin-bottom:10px;padding-bottom:6px;
  border-bottom:1px solid #e5e7eb;
  display:flex;align-items:center;gap:6px;
}
.section-title span{font-size:13px;}
.summary-grid{
  display:grid;grid-template-columns:repeat(4,1fr);gap:8px;
  margin-bottom:6px;
}
.sum-box{
  border:1px solid #e5e7eb;border-radius:8px;
  padding:10px 12px;background:#fafafa;
}
.sum-box .lbl{font-size:9px;color:#9ca3af;text-transform:uppercase;letter-spacing:.5px;}
.sum-box .val{font-size:15px;font-weight:700;margin-top:3px;line-height:1.2;}
.sum-box .val.inc{color:#15803d;}
.sum-box .val.exp{color:#dc2626;}
.sum-box .val.bal-pos{color:#1d4ed8;}
.sum-box .val.bal-neg{color:#dc2626;}
.sum-box .val.neu{color:#374151;}
.sum-box .sub-note{font-size:8.5px;color:#9ca3af;margin-top:2px;}
.charts-row{display:flex;gap:20px;align-items:flex-start;margin-bottom:4px;}
.chart-donut-wrap{flex-shrink:0;}
.chart-bar-wrap{flex:1;min-width:0;}
.chart-bar-wrap svg{width:100%;height:auto;}
.chart-label{font-size:9px;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.6px;margin-bottom:6px;}
.cat-table{width:100%;border-collapse:collapse;margin-top:2px;}
.cat-table th{
  font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;
  color:#fff;background:#1a1a2e;
  padding:6px 8px;text-align:left;
}
.cat-table th.r{text-align:right;}
.cat-table td{padding:6px 8px;border-bottom:1px solid #f3f4f6;vertical-align:middle;}
.cat-table tr:nth-child(even) td{background:#f9fafb;}
.cat-table .cat-bar-bg{
  height:5px;background:#f3f4f6;border-radius:3px;width:100%;
  min-width:60px;overflow:hidden;
}
.cat-bar-fill{height:100%;border-radius:3px;}
.tx-table{width:100%;border-collapse:collapse;}
.tx-table th{
  font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;
  color:#fff;background:#1a1a2e;
  padding:7px 8px;text-align:left;
}
.tx-table th.r{text-align:right;}
.tx-table td{
  padding:6px 8px;border-bottom:1px solid #f3f4f6;
  vertical-align:middle;font-size:10.5px;
}
.tx-table tr:nth-child(even) td{background:#f9fafb;}
.tx-table tr:last-child td{border-bottom:none;}
.badge{
  display:inline-block;padding:2px 8px;border-radius:100px;
  font-size:9px;font-weight:600;white-space:nowrap;
}
.badge-in{background:#dcfce7;color:#15803d;}
.badge-out{background:#fee2e2;color:#dc2626;}
.amount-in{color:#15803d;font-weight:700;text-align:right;}
.amount-out{color:#dc2626;font-weight:700;text-align:right;}
.td-r{text-align:right;}
.td-c{text-align:center;}
.doc-footer{
  margin-top:20px;padding-top:10px;
  border-top:1px solid #e5e7eb;
  display:flex;justify-content:space-between;
  font-size:9px;color:#9ca3af;
  page-break-inside:avoid;
  page-break-before:avoid;
}
@page{
  size:A4;
  margin:14mm 16mm;
}
@media print{
  .section{page-break-inside:avoid;}
  .section.tx-section{page-break-inside:auto;}
  .tx-table tr{page-break-inside:avoid;}
  .doc-footer{
    page-break-before:avoid !important;
    page-break-inside:avoid !important;
  }
  @page{orphans:4;widows:4;}
}
</style>
</head><body>

<div class="print-bar">
  <div>
    <strong>x-dape — Laporan ${periodLabel}</strong>
    <span class="hint">Pilih "Simpan sebagai PDF" di dialog cetak</span>
  </div>
  <div style="display:flex;gap:8px;align-items:center;">
    <button class="btn-print" onclick="window.print()">🖨️ Cetak / Simpan PDF</button>
    <button class="btn-close" onclick="window.close()" title="Tutup">✕</button>
  </div>
</div>

<div style="padding-bottom:68px;">

<div class="doc-header">
  <div>
    <div class="doc-title">x-dape</div>
    <div class="doc-sub">Laporan Keuangan &nbsp;·&nbsp; ${username}</div>
  </div>
  <div class="doc-meta">
    <div class="period-badge">${periodLabel}</div>
    <div class="print-date">${tglPrint}</div>
  </div>
</div>`;

  if(inclRecap) {
    html += `<div class="section">
  <div class="section-title"><span>📊</span> Ringkasan Keuangan</div>
  <div class="summary-grid">
    <div class="sum-box">
      <div class="lbl">Pemasukan</div>
      <div class="val inc">${fmt(inc)}</div>
      <div class="sub-note">${txs.filter(t=>t.type==='income').length} transaksi</div>
    </div>
    <div class="sum-box">
      <div class="lbl">Pengeluaran</div>
      <div class="val exp">${fmt(exp)}</div>
      <div class="sub-note">${txs.filter(t=>t.type==='expense').length} transaksi</div>
    </div>
    <div class="sum-box">
      <div class="lbl">Selisih</div>
      <div class="val ${bal>=0?'bal-pos':'bal-neg'}">${fmt(bal)}</div>
      <div class="sub-note">Rate tabungan ${savRate}%</div>
    </div>
    <div class="sum-box">
      <div class="lbl">Total Transaksi</div>
      <div class="val neu">${txs.length}</div>
      <div class="sub-note">entri tercatat</div>
    </div>
  </div>
</div>`;

    if(cats.length) {
      html += `<div class="section">
  <div class="section-title"><span>🍩</span> Pengeluaran per Kategori</div>
  <div class="charts-row">
    <div class="chart-donut-wrap">
      <div class="chart-label">Proporsi</div>
      ${buildDonut(cats, exp)}
    </div>
    <div style="flex:1;min-width:0;">
      <div class="chart-label">Tren Arus Kas</div>
      <div class="chart-bar-wrap">${buildBarChart(txs, period)}</div>
    </div>
  </div>
  <table class="cat-table" style="margin-top:12px;">
    <thead><tr>
      <th style="width:24px;"></th>
      <th>Kategori</th>
      <th class="r">Jumlah</th>
      <th class="r" style="width:50px;">%</th>
      <th style="width:120px;">Proporsi</th>
    </tr></thead>
    <tbody>`;
      cats.forEach(([cat,amt],i)=>{
        const pct=exp>0?Math.round(amt/exp*100):0;
        const color=CAT_COLORS_PDF[cat]||FCOLS[i%FCOLS.length];
        const emoji=cat.match(/^\S+/)?.[0]||'';
        const name=cat.replace(/^\S+\s*/,'');
        html+=`<tr>
          <td style="text-align:center;"><div style="width:10px;height:10px;border-radius:3px;background:${color};margin:0 auto;"></div></td>
          <td>${emoji} ${name}</td>
          <td class="td-r" style="color:${color};font-weight:700;">${fmt(amt)}</td>
          <td class="td-r" style="color:${color};font-weight:600;">${pct}%</td>
          <td><div class="cat-bar-bg"><div class="cat-bar-fill" style="width:${pct}%;background:${color};"></div></div></td>
        </tr>`;
      });
      html+=`</tbody></table>
</div>`;
    }
  }

  if(inclTx) {
    html+=`<div class="section tx-section">
  <div class="section-title"><span>📋</span> Daftar Transaksi (${sorted.length})</div>
  <table class="tx-table">
    <thead><tr>
      <th style="width:80px;">Tanggal</th>
      <th>Keterangan</th>
      <th style="width:100px;">Kategori</th>
      <th class="td-c" style="width:76px;">Tipe</th>
      <th class="r" style="width:100px;">Jumlah</th>
    </tr></thead>
    <tbody>`;
    sorted.forEach(t=>{
      const isInc=t.type==='income';
      html+=`<tr>
        <td style="color:#6b7280;white-space:nowrap;">${fmtTanggal(t.date)}</td>
        <td>${t.icon||''} ${t.desc||'-'}</td>
        <td style="color:#6b7280;font-size:10px;">${t.cat||'-'}</td>
        <td class="td-c"><span class="badge ${isInc?'badge-in':'badge-out'}">${isInc?'Masuk':'Keluar'}</span></td>
        <td class="${isInc?'amount-in':'amount-out'}">${isInc?'+':'-'} ${fmt(t.amount)}</td>
      </tr>`;
    });
    html+=`</tbody></table>
  <div class="doc-footer">
    <span>x-dape — Aplikasi Keuangan Pribadi</span>
    <span>Digenerate: ${new Date().toLocaleString('id-ID')}</span>
  </div>
</div>`;
  } else {
    html+=`<div class="doc-footer">
  <span>x-dape — Aplikasi Keuangan Pribadi</span>
  <span>Digenerate: ${new Date().toLocaleString('id-ID')}</span>
</div>`;
  }

  html+=`\n</div>\n</body></html>`;

  try {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href   = url;
    a.target = '_blank';
    a.rel    = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    showToast('📄 Laporan dibuka — klik Cetak / Simpan PDF');
  } catch(err) {
    showToast('Gagal membuat laporan: ' + err.message);
    console.error('exportPDF error:', err);
  }

  const overlay = document.getElementById('pdf-overlay');
  if(overlay) overlay.classList.remove('open');
}

function exportCSV() {
  document.getElementById('csv-overlay').classList.add('open');
  ensureExcelJS().catch(() => {});   // siapkan library Excel selagi dialog dibuka
}

function exportCSVPlain() {
  const rows = [['ID','Tanggal','Waktu','Tipe','Keterangan','Kategori','Jumlah','Synced']];
  state.transactions.filter(t=>t).forEach(t=>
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

let jsonPeriod = '1month';   // pilihan terakhir diingat selama app terbuka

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

async function renderChartToPng(type, labels, data, colors, title, w=600, h=400) {
  return new Promise(resolve => {
    const canvas = document.createElement('canvas');
    canvas.width  = w;
    canvas.height = h;
    canvas.style.cssText = 'position:fixed;left:-9999px;top:-9999px;';
    document.body.appendChild(canvas);

    const bgColors  = colors.map(c => '#' + c);
    const cfg = {
      type,
      data: { labels, datasets:[{ data, backgroundColor: bgColors, borderWidth: 2, borderColor:'#ffffff', hoverOffset: 6 }] },
      options: {
        responsive: false,
        animation:  false,
        plugins: {
          title:  { display:true, text: title, font:{size:14,weight:'bold'}, color:'#1a1a2e', padding:{bottom:12} },
          legend: { position: type==='doughnut'?'right':'bottom', labels:{ font:{size:11}, padding:14, boxWidth:14 } }
        },
        ...(type==='doughnut' ? { cutout:'55%' } : {})
      }
    };
    const ch = new Chart(canvas, cfg);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const png = canvas.toDataURL('image/png');
        ch.destroy();
        document.body.removeChild(canvas);
        resolve(png.split(',')[1]);
      });
    });
  });
}

async function doExportCSV() {
  const period      = document.getElementById('csv-period').value;
  const txs         = filterByPeriod(state.transactions, period).filter(t=>t);
  const periodLabel = exportPeriodLabel(period, 'file');
  const PERIOD_LBL  = exportPeriodLabel(period);
  const sorted      = txs.slice().sort((a,b)=>b.date.localeCompare(a.date));

  const inc  = sorted.filter(t=>t.type==='income').reduce((s,t)=>s+(Number(t.amount)||0),0);
  const exp  = sorted.filter(t=>t.type==='expense').reduce((s,t)=>s+(Number(t.amount)||0),0);
  const catMap = {};
  sorted.filter(t=>t.type==='expense').forEach(t=>{ catMap[t.cat]=(catMap[t.cat]||0)+(Number(t.amount)||0); });
  const cats = Object.entries(catMap).sort((a,b)=>b[1]-a[1]);

  const CAT_COLORS_XL = CAT_HEX_XL;
  const FCOLS_XL = ['F87171','FB923C','FACC15','34D399','F472B6','38BDF8','6366F1','A78BFA','E879F9'];

  showToast('⏳ Membuat grafik...');
  document.getElementById('csv-overlay').classList.remove('open');

  let donutPng = null, barPng = null;

  if(cats.length) {
    const catLabels = cats.map(([c])=>c);
    const catVals   = cats.map(([,v])=>v);
    const catColors = cats.map(([c],i)=>CAT_COLORS_XL[c]||FCOLS_XL[i%FCOLS_XL.length]);

    donutPng = await renderChartToPng(
      'doughnut', catLabels, catVals, catColors,
      'Pengeluaran per Kategori', 620, 380
    );

    barPng = await renderChartToPng(
      'bar',
      ['Pemasukan','Pengeluaran'],
      [inc, exp],
      ['34D399','F87171'],
      'Ringkasan Keuangan', 460, 280
    );
  }

  showToast('⏳ Membuat Excel...');

  try { await ensureExcelJS(); } catch(e) { showToast('Gagal memuat library Excel — cek koneksi internet'); return; }
  const wb   = new ExcelJS.Workbook();
  wb.creator = 'x-dape';
  wb.created = new Date();

  const wsRekap = wb.addWorksheet('Rekap');
  wsRekap.views = [{ showGridLines: false }];
  wsRekap.columns = [
    {key:'a',width:3},{key:'b',width:26},{key:'c',width:18},
    {key:'d',width:14},{key:'e',width:3}
  ];

  const hdrStyle = (cell, txt, bgArgb='FF1A1A2E', fgArgb='FFFFFFFF', sz=11, al='left') => {
    cell.value = txt;
    cell.font  = {bold:true, color:{argb:fgArgb}, size:sz, name:'Arial'};
    cell.fill  = {type:'pattern', pattern:'solid', fgColor:{argb:bgArgb}};
    cell.alignment = {horizontal:al, vertical:'middle'};
  };

  wsRekap.mergeCells('B1:D1');
  hdrStyle(wsRekap.getCell('B1'), `x-dape — Laporan Keuangan (${PERIOD_LBL})`, 'FF1A1A2E', 'FFFFFFFF', 13);
  wsRekap.getRow(1).height = 36;

  wsRekap.mergeCells('B2:D2');
  wsRekap.getCell('B2').value = `Digenerate: ${new Date().toLocaleString('id-ID')}`;
  wsRekap.getCell('B2').font  = {size:9, color:{argb:'FF6B7280'}, name:'Arial'};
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
    wsRekap.getCell(`B${row}`).alignment = {horizontal:'left', vertical:'middle'};
    wsRekap.getCell(`D${row}`).value = val;
    wsRekap.getCell(`D${row}`).font  = {size:11, bold:true, color:{argb:clr}, name:'Arial'};
    wsRekap.getCell(`D${row}`).fill  = {type:'pattern', pattern:'solid', fgColor:{argb:bg}};
    wsRekap.getCell(`D${row}`).numFmt = i<3 ? '#,##0' : '0';
    wsRekap.getCell(`D${row}`).alignment = {horizontal:'right', vertical:'middle'};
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
    const pct = exp>0?Math.round(amt/exp*100):0;
    const bg  = i%2===0?'FFF9FAFB':'FFFFFFFF';
    wsRekap.getCell(`B${row}`).value = cat;
    wsRekap.getCell(`B${row}`).font  = {size:10, name:'Arial'};
    wsRekap.getCell(`B${row}`).fill  = {type:'pattern',pattern:'solid',fgColor:{argb:bg}};
    wsRekap.getCell(`B${row}`).alignment = {horizontal:'left',vertical:'middle'};
    wsRekap.getCell(`C${row}`).value = amt;
    wsRekap.getCell(`C${row}`).font  = {size:10,bold:true,color:{argb:'FFDC2626'},name:'Arial'};
    wsRekap.getCell(`C${row}`).fill  = {type:'pattern',pattern:'solid',fgColor:{argb:bg}};
    wsRekap.getCell(`C${row}`).numFmt = '#,##0';
    wsRekap.getCell(`C${row}`).alignment = {horizontal:'right',vertical:'middle'};
    wsRekap.getCell(`D${row}`).value = pct+'%';
    wsRekap.getCell(`D${row}`).font  = {size:10,name:'Arial'};
    wsRekap.getCell(`D${row}`).fill  = {type:'pattern',pattern:'solid',fgColor:{argb:bg}};
    wsRekap.getCell(`D${row}`).alignment = {horizontal:'center',vertical:'middle'};
    wsRekap.getRow(row).height = 20;
  });

  if(donutPng) {
    const donutId = wb.addImage({ base64: donutPng, extension:'png' });
    wsRekap.addImage(donutId, {
      tl: { col:5, row:0 },
      br: { col:14, row:22 },
      editAs: 'oneCell'
    });
  }
  if(barPng) {
    const barId = wb.addImage({ base64: barPng, extension:'png' });
    wsRekap.addImage(barId, {
      tl: { col:5, row:23 },
      br: { col:14, row:37 },
      editAs: 'oneCell'
    });
  }

  const wsTx = wb.addWorksheet('Transaksi');
  wsTx.views = [{ showGridLines: false }];
  wsTx.columns = [
    {header:'Tanggal',    key:'date', width:14},
    {header:'Waktu',      key:'time', width:9},
    {header:'Tipe',       key:'tipe', width:14},
    {header:'Keterangan', key:'desc', width:38},
    {header:'Kategori',   key:'cat',  width:26},
    {header:'Jumlah',     key:'amt',  width:18},
  ];
  wsTx.getRow(1).eachCell(cell => {
    cell.fill      = {type:'pattern',pattern:'solid',fgColor:{argb:'FF1A1A2E'}};
    cell.font      = {bold:true,color:{argb:'FFFFFFFF'},size:11,name:'Arial'};
    cell.alignment = {horizontal:'center',vertical:'middle'};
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
    row.height = 20;
    row.eachCell((cell,colNum) => {
      cell.fill      = {type:'pattern',pattern:'solid',fgColor:{argb:bg}};
      cell.font      = {size:10,name:'Arial',color:{argb:colNum===3||colNum===6?tClr:'FF1A1A1A'},bold:colNum===3||colNum===6};
      cell.alignment = {horizontal:colNum===6?'right':colNum<=3?'center':'left',vertical:'middle'};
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
  const hasSheets = !!(await getUserGsUrl());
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
    : 'Transaksi ini juga akan terhapus dari database, jadi hilang di semua perangkat.' + (hasSheets ? '\nBackup di Google Sheets tidak ikut terhapus.' : '\n⚠️ Belum ada backup Google Sheets.');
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
  state.transactions = []; save(); renderAll();
  showToast('✓ ' + total + ' transaksi dihapus');
  dbSync('flush').finally(() => { window._dbAllowWipe = false; });
}

// ─── SCRIPT TEMPLATE ───────────────────────────────────────────────────────
const SCRIPT = `// Paste di Google Apps Script
function doPost(e) { /* ... lihat dokumentasi */ }`;
function setupScriptTemplate(){const el=document.getElementById('script-template');if(el)el.textContent=SCRIPT;}
function copyScript(){navigator.clipboard.writeText(SCRIPT).then(()=>showToast('Script disalin')).catch(()=>showToast('Gagal menyalin'));}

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
      save();
      document.getElementById('recur-overlay').classList.remove('open');
      editingRecurId = null;
      renderRecurring();
      showToast(`✓ "${desc}" diperbarui`);
      syncRecurringToSheets();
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
    lastRun:  null
  };

  state.recurring.push(item);
  save();
  document.getElementById('recur-overlay').classList.remove('open');
  renderRecurring();
  syncRecurringToSheets();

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
    <div style="text-align:center;font-size:13px;color:var(--muted);margin-bottom:20px;">${item.icon} ${item.desc}</div>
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
  syncRecurringToSheets();
}

function toggleRecurring(i) {
  if(!state.recurring[i]) return;
  state.recurring[i].active = !state.recurring[i].active;
  save();
  renderRecurring();
  syncRecurringToSheets();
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
        <div class="recur-ico">${r.icon}</div>
        <div class="recur-main">
          <div class="recur-name">${r.desc}</div>
          <div class="recur-meta">${freqLabel}${dayLabel?' · '+dayLabel:''} · ${r.cat||'-'}</div>
        </div>
        <div class="recur-amt" style="color:${isInc?'var(--green)':'var(--red)'};">${isInc?'+':'-'} ${fmt(r.amount)}</div>
      </div>
      <div class="recur-bar" onclick="event.stopPropagation()">
        <span class="recur-last">${r.lastRun ? ico('check') + 'Terakhir: ' + fmtTanggal(r.lastRun) : ico('hourglass') + 'Belum berjalan'}</span>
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
    fromRecurring: true
  };

  state.transactions.unshift(tx);
  state.recurring[i].lastRun = today;
  save();
  logActivity('tx_add', tx, 'Dari transaksi terjadwal');
  renderAll();
  renderRecurring();
  showToast(`✓ "${r.desc}" ditambahkan`);

  if(navigator.onLine) {
    const url = await getUserGsUrl();
    if(url) {
      await syncSingleTx(tx);
    } else {
      showToast('Tersimpan lokal — atur URL GAS di Pengaturan');
    }
  }
}

async function processRecurring() {
  if(!state.recurring || !state.recurring.length) return;
  const today    = todayStr();
  const todayDate = new Date(today);
  const todayDay  = todayDate.getDate();
  const todayDow  = todayDate.getDay();
  let added = 0;
  const newTxs = [];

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
        fromRecurring: true
      };
      state.transactions.unshift(tx);
      state.recurring[i].lastRun = today;
      newTxs.push(tx);
      logActivity('tx_add', tx, 'Dari transaksi terjadwal');
      added++;
    }
  });

  if(added > 0) {
    save();
    renderAll();
    showToast(`🔁 ${added} terjadwal ditambahkan`);

    if(navigator.onLine) {
      const url = await getUserGsUrl();
      if(url) {
        for(const tx of newTxs) {
          await syncSingleTx(tx);
        }
      } else {
        showToast('🔁 Transaksi rutin disimpan lokal — sync saat online');
      }
    }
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
    document.getElementById('scan-result-date').value = result.date || todayStr();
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

  const tx = {
    id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(),
    type, desc, cat,
    icon: cat.split(' ')[0] || '💸',
    amount, date,
    time: new Date().toTimeString().slice(0, 5),
    synced: false
  };

  state.transactions.unshift(tx);
  save();
  logActivity('tx_add', tx, 'Dari scan struk');
  document.getElementById('scan-overlay').classList.remove('open');
  renderAll();
  showToast('✓ Transaksi dari scan disimpan');
  if (navigator.onLine) await syncSingleTx(tx);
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

// Sheets tidak lagi sinkron otomatis (data utama di database). Backup manual: backupToSheets().
async function syncRecurringToSheets() {}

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
const VALID_SCREENS   = ['home','recap','history','budget','goals','recurring','data','log','settings'];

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
  VALID_SCREENS.forEach(n => {
    document.getElementById('snav-' + n)?.classList.toggle('active', n === name);
    document.getElementById('mnav-' + n)?.classList.toggle('active', n === name);
  });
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
