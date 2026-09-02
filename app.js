// ─── FIRESTORE HELPER ───────────────────────────────────────────────────────
const FS_GK = 'mm_gs_url'; 

// Helper: auto-focus hanya di desktop. Di mobile skip biar keyboard gak muncul otomatis
function autoFocus(el) {
  if (!el) return;
  const isMobile = window.innerWidth < 900 ||
    ('ontouchstart' in window) ||
    (navigator.maxTouchPoints > 0);
  if (isMobile) return;
  try { el.focus(); } catch(e) {}
}

async function fsGetUserDoc() {
  const uid = window._fbUid;
  if (!uid || !window._fsGetDoc) return null;
  try { return await window._fsGetDoc(uid); } catch(e) { return null; }
}

async function fsSetUserField(field, value) {
  const uid = window._fbUid;
  if (!uid || !window._fsSetDoc) return;
  try { await window._fsSetDoc(uid, { [field]: value }); } catch(e) {}
}

async function getUserGsUrl() {
  const doc = await fsGetUserDoc();
  if (doc && doc.gasUrl) return doc.gasUrl;
  return localStorage.getItem(FS_GK) || ''; 
}

async function saveUserGsUrl(url) {
  await fsSetUserField('gasUrl', url);
  localStorage.setItem(FS_GK, url); 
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
  const uid = window._fbUid || 'default';
  return key + '_' + uid;
}

const SK = 'mm_pro_v2', PK = 'mm_pin', HK = 'mm_hide_bal';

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
  recurring: []  // terjadwal otomatis
};

const save = () => localStorage.setItem(userStorageKey(SK), JSON.stringify(state));
const load = () => {
  let d = localStorage.getItem(userStorageKey(SK));
  if (!d) d = localStorage.getItem(SK); 
  if(d) {
    const parsed = JSON.parse(d);
    // Anti-Undefined Shield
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

// ─── AUTH ──────────────────────────────────────────────────────────────────
function usernameToEmail(user) {
  if(user.includes('@')) return user;
  return user + '@track.com';
}

function openChangePass() {
  document.getElementById('pass-old').value = '';
  document.getElementById('pass-new').value = '';
  document.getElementById('pass-confirm').value = '';
  document.getElementById('pass-error').textContent = '';
  document.getElementById('pass-overlay').classList.add('open');
  setTimeout(() => autoFocus(document.getElementById('pass-old')), 300);
}

async function saveChangePass() {
  const oldPass = document.getElementById('pass-old').value;
  const newPass = document.getElementById('pass-new').value;
  const confirm = document.getElementById('pass-confirm').value;
  const errEl   = document.getElementById('pass-error');
  if(newPass.length < 6) { errEl.textContent = 'Password baru minimal 6 karakter'; return; }
  if(newPass !== confirm) { errEl.textContent = 'Konfirmasi password tidak cocok'; return; }
  try {
    if(window._fbChangePass) await window._fbChangePass(oldPass, newPass);
    document.getElementById('pass-overlay').classList.remove('open');
    showToast('✓ Password berhasil diubah');
  } catch(e) {
    errEl.textContent = e.message || 'Gagal mengubah password';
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
  const errEl     = document.getElementById('login-error');
  const btn       = document.querySelector('.login-btn');
  if(!userInput || !pass) { errEl.textContent = 'Isi username dan password'; return; }
  errEl.textContent = '';
  btn.classList.add('loading');
  btn.disabled      = true;
  try {
    const email = usernameToEmail(userInput);
    await window._fbSignIn(email, pass);
    // Welcome screen + transisi ke app dihandle oleh masukApp() di index.html
  } catch(e) {
    let msg = 'Username atau password salah';
    if(e.code === 'auth/too-many-requests')      msg = 'Terlalu banyak percobaan, coba lagi nanti';
    if(e.code === 'auth/network-request-failed') msg = 'Tidak ada koneksi internet';
    errEl.textContent = msg;
    document.getElementById('login-pass').value = '';
    autoFocus(document.getElementById('login-pass'));
    // Shake form sebagai feedback error
    const form = document.querySelector('.login-form');
    if(form) {
      form.classList.remove('shake');
      void form.offsetWidth;
      form.classList.add('shake');
    }
  } finally {
    btn.classList.remove('loading');
    btn.disabled    = false;
  }
}

function doLogout() {
  // Tutup drawer/overlay yang mungkin masih kebuka biar logout bersih
  document.querySelectorAll('.overlay.open, .modal.open').forEach(el => el.classList.remove('open'));
  if (typeof closeDrawer === 'function') closeDrawer();

  const app = document.getElementById('app');

  // STEP 1: Zoom-out + blur app (Twitter-style)
  app.classList.remove('zooming-in');
  app.classList.add('zooming-out');

  // STEP 2: Setelah app fade out (~400ms), tampilkan logo flash + checkmark kuning
  setTimeout(() => {
    if (window._showAuthTransition) {
      window._showAuthTransition({ text: 'Sampai jumpa kembali', warning: true });
    }
  }, 400);

  // STEP 3: Setelah logo tampil sebentar (~1s total), reset state + signOut
  setTimeout(() => {
    // Reset state aplikasi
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
    historyDateFrom = ''; historyDateTo = '';
    editingTxId = null;
    currentPeriod = 'all'; currentFilter = 'all'; currentRecapPeriod = 'week';

    // Trigger signOut — onAuthStateChanged akan tampilkan pin-screen
    if(window._fbSignOut) window._fbSignOut();

    // Reset last screen biar login berikutnya selalu ke beranda
    localStorage.removeItem('xdape_last_screen');

    // Reset form login (di belakang overlay)
    document.getElementById('login-user').value = '';
    document.getElementById('login-pass').value = '';
    document.getElementById('login-error').textContent = '';
    window._appBooted = false;
  }, 1100);

  // STEP 4: Hide overlay setelah pin-screen tampil
  setTimeout(() => {
    if (window._hideAuthTransition) window._hideAuthTransition();
  }, 1700);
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
  if(eyeBtn) eyeBtn.textContent = balHidden ? '🙈' : '🐵';
  document.querySelectorAll('.bs-val').forEach(el => el.classList.toggle('hidden-val', balHidden));
  document.querySelectorAll('.tx-amt').forEach(el => el.classList.toggle('hidden-val', balHidden));
  const t = document.getElementById('toggle-hide');
  if(t) t.classList.toggle('on', balHidden);
}

// ─── BOOT ──────────────────────────────────────────────────────────────────
let mainChart, donutChart, trendChart;
let currentPeriod='all', currentFilter='all', currentRecapPeriod='week';
let txType='expense';
let historyDateFrom = '', historyDateTo = '';
let currentChartPeriod = 'week'; // period chart beranda, terpisah dari filter saldo

async function bootApp() {
  load(); 
  // Baca state hidden dari localStorage, default false (tampil)
  const savedHide = localStorage.getItem(userStorageKey(HK));
  balHidden = savedHide === 'true';

  const gsUrl = await getUserGsUrl();
  const el = document.getElementById('gs-url');
  if(el) el.value = gsUrl;
  initGsUrlDisplay(gsUrl);

  updateUserInfo();
  initCharts();   
  renderAll();
  renderRecurring();
  checkBudgetAlerts();
  setupScriptTemplate();
  checkOffline();
  updateSyncUI();
  updateNotifToggleUI();
  loadGeminiKey();

  // Proses terjadwal — ditunda sampai setelah loadFromSheets selesai
  // supaya tidak dobel dengan data yang sudah ada di Sheets
  if(gsUrl) {
    setTimeout(async () => {
      await loadFromSheets();
      await processRecurring();
    }, 500);
  } else {
    // Tidak ada Sheets — langsung proses
    setTimeout(() => processRecurring(), 500);
  }

  // Sync setelah DOM siap
  applyBalVis();

  const lastScreen = localStorage.getItem('xdape_last_screen') || 'home';
  goScreen(lastScreen);

  // checkGoalDeadlineNotif setelah semua data siap
  setTimeout(() => checkGoalDeadlineNotif(), 3000);

  initTopbarScrollBehavior();
  window.addEventListener('online',  ()=>{ checkOffline(); autoSync(); });
  window.addEventListener('offline', ()=>  checkOffline());
}

function updateUserInfo() {
  const email = window._fbEmail || '';
  const username = email.replace('@track.com', '').replace('@', '');
  const sub = document.getElementById('settings-username');
  if(sub) sub.textContent = username || email;
  // Update semua avatar (sidebar + mobile topbar)
  const initial = username ? username[0].toUpperCase() : (email ? email[0].toUpperCase() : '?');
  document.querySelectorAll('.avatar').forEach(av => av.textContent = initial);
}

// ─── TOPBAR & FAB AUTO-HIDE (scroll) ───────────────────────────────────────
function initTopbarScrollBehavior() {
  let lastY = 0;

  // Helper: cek screen aktif termasuk yang FAB-nya HARUS selalu hidden
  function isFabAlwaysHiddenOnActiveScreen() {
    const active = document.querySelector('.screen.active');
    if(!active) return false;
    const screenName = active.id.replace('screen-', '');
    return FAB_HIDDEN_SCREENS.has(screenName);
  }

  function onScroll(y) {
    const diff = y - lastY;
    const topbar = document.querySelector('.topbar');
    const fab    = document.querySelector('.fab');

    if(diff > 8 && y > 80) {
      // Scroll down — sembunyikan topbar (mobile) & FAB
      if(window.innerWidth < 900 && topbar) topbar.classList.add('topbar-hidden');
      if(fab) {
        fab.classList.add('fab-scroll-hidden');
      }
    } else if(diff < -8) {
      // Scroll up — tampilkan topbar
      if(topbar) topbar.classList.remove('topbar-hidden');
      // FAB hanya muncul kalau screen aktif memang seharusnya menampilkan FAB
      if(fab && !isFabAlwaysHiddenOnActiveScreen()) {
        fab.classList.remove('fab-scroll-hidden');
      }
    }
    lastY = y;
  }

  // Mobile: scroll di window
  window.addEventListener('scroll', () => onScroll(window.scrollY), { passive: true });

  // Desktop: scroll di main-content
  const mc = document.querySelector('.main-content');
  if(mc) mc.addEventListener('scroll', () => onScroll(mc.scrollTop), { passive: true });
}

// Guard resize
window.addEventListener('resize', () => {
  if(window.innerWidth >= 900) {
    document.body.style.overflow = '';
    document.getElementById('app-sidebar')?.classList.remove('open');
    document.querySelector('.topbar')?.classList.remove('topbar-hidden');
  }
});

// ─── MOBILE DRAWER ─────────────────────────────────────────────────────────
function openDrawer() {
  const sidebar  = document.getElementById('app-sidebar');
  const backdrop = document.getElementById('drawer-backdrop');
  if(!sidebar || !backdrop) return;
  sidebar.classList.add('open');
  backdrop.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeDrawer() {
  const sidebar  = document.getElementById('app-sidebar');
  const backdrop = document.getElementById('drawer-backdrop');
  if(!sidebar || !backdrop) return;
  sidebar.classList.remove('open');
  backdrop.classList.remove('open');
  document.body.style.overflow = '';
}

// Swipe gesture: swipe kanan dari tepi kiri untuk buka, swipe kiri untuk tutup
(function() {
  let sx = 0, dragging = false;
  document.addEventListener('touchstart', e => { sx = e.touches[0].clientX; dragging = false; }, { passive: true });
  document.addEventListener('touchmove', e => {
    if(!dragging && Math.abs(e.touches[0].clientX - sx) > 8) dragging = true;
  }, { passive: true });
  document.addEventListener('touchend', e => {
    if(!dragging) return;
    const dx = e.changedTouches[0].clientX - sx;
    const sidebar = document.getElementById('app-sidebar');
    const isOpen = sidebar?.classList.contains('open');
    if(!isOpen && sx < 36 && dx > 60) openDrawer();
    if(isOpen && dx < -60) closeDrawer();
    dragging = false;
  }, { passive: true });
})();

// ─── NAV ───────────────────────────────────────────────────────────────────
const FAB_HIDDEN_SCREENS = new Set(['budget','goals','recurring','data','settings']);

function goScreen(name) {
  closeDrawer();
  // Reset topbar
  document.querySelector('.topbar')?.classList.remove('topbar-hidden');

  // FAB: kontrol via class. Reset scroll-hidden tiap pindah screen
  const fab = document.querySelector('.fab');
  if(fab) {
    fab.style.display = ''; // bersihkan inline style sisa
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
  
  ['home','recap','history','budget','goals','recurring','data','settings'].forEach(n => {
    document.getElementById('snav-'+n)?.classList.toggle('active', n===name);
    document.getElementById('mnav-'+n)?.classList.toggle('active', n===name);
  });
  if(name==='recap')      { initDonutChart(); buildRecapSelectors(); renderRecap(); }
  if(name==='history')    renderHistory();
  if(name==='recurring')  renderRecurring();
  localStorage.setItem('xdape_last_screen', name);
  window.scrollTo(0,0);
}

// ─── FORMAT ────────────────────────────────────────────────────────────────
const fmt = n => {
  const num = Number(n) || 0; // Fix NaN/Undefined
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
  if(period.startsWith('ym:')) { const [y,m]=period.slice(3).split('-'); return {from:y+'-'+m+'-01', to:y+'-'+m+'-'+new Date(parseInt(y),parseInt(m),0).getDate()}; }
  if(period.startsWith('yr:')) { const y=period.slice(3); return {from:y+'-01-01', to:y+'-12-31'}; }
  return null;
}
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

// Sinkronkan visual pill dengan currentPeriod (dipanggil setelah load data)
function syncPeriodPill() {
  document.querySelectorAll('.period-pill').forEach(p => p.classList.remove('active'));
  // Cari pill yang onclick-nya sesuai currentPeriod
  document.querySelectorAll('.period-pill').forEach(p => {
    const onclick = p.getAttribute('onclick') || '';
    if(onclick.includes(`'${currentPeriod}'`)) p.classList.add('active');
  });
}

// ─── RENDER ────────────────────────────────────────────────────────────────
function renderAll() { 
  renderBalance(); 
  renderHomeTx(); 
  renderBudgets(); 
  renderGoals(); 
  // Hanya render history jika screen history sedang aktif
  if(document.getElementById('screen-history')?.classList.contains('active')) renderHistory();
  updateSyncUI(); 
  updateMainChart(); 
}

function updateMainChart() {
  if(!mainChart) return; 
  const d = getChartData(currentChartPeriod);
  mainChart.data.labels = d.labels;
  mainChart.data.datasets[0].data = d.inc.map(v=>v||null);
  mainChart.data.datasets[1].data = d.exp.map(v=>v||null);
  mainChart.update();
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

  // Savings rate badge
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
  
  // Icon attachment struk
  const receiptBadge = t.receipt ? ` <a href="${t.receipt}" target="_blank" onclick="event.stopPropagation()" style="color:#3b82f6;text-decoration:none;font-weight:bold;margin-left:4px;" title="Lihat Struk">📎</a>` : '';

  return `<div class="tx-item" id="tx-${t.id}" onclick="openEditTx('${t.id}')">
    <div class="tx-ico">${icon}</div>
    <div class="tx-meta">
      <div class="tx-name">${desc}</div>
      <div class="tx-sub">${date} · ${cat}${receiptBadge}</div>
    </div>
    <div class="tx-right">
      <div class="tx-amt ${t.type==='income'?'plus':'minus'}">${t.type==='income'?'+':'-'} ${fmt(amount)}</div>
      <div class="tx-sync${t.synced?' ok':''}"></div>
    </div>
    <button class="tx-del-btn" onclick="event.stopPropagation();deleteTx('${t.id}')" title="Hapus">⋯</button>
  </div>`;
}

function deleteTx(id) {
  const tx = state.transactions.find(t => t && String(t.id) === String(id));
  if(!tx) return;
  const old = document.getElementById('del-dialog');
  if(old) old.remove();
  const div = document.createElement('div');
  div.id = 'del-dialog';
  div.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:999;display:flex;align-items:center;justify-content:center;padding:20px;';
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

async function confirmDeleteTx(id) {
  state.transactions = state.transactions.filter(t => t && String(t.id) !== String(id));
  save();
  document.getElementById('del-dialog')?.remove();
  renderAll();
  showToast('Menghapus...');
  const url = await getUserGsUrl();
  if(url && navigator.onLine) {
    try {
      await fetch(url, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ action: 'delete_transaction', id: String(id) })
      });
      showToast('Transaksi dihapus & tersinkron ✓');
    } catch(e) {
      showToast('Dihapus lokal — sync gagal: ' + e.message);
    }
  } else {
    showToast('Dihapus lokal — akan sync saat online');
  }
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
  if(historyDateFrom) txs = txs.filter(t => t.date >= historyDateFrom);
  if(historyDateTo)   txs = txs.filter(t => t.date <= historyDateTo);
  if(q) txs = txs.filter(t=> (t.desc||'').toLowerCase().includes(q) || (t.cat||'').toLowerCase().includes(q));
  
  // Update summary label
  const sumEl = document.getElementById('history-summary');
  if(sumEl) {
    const inc = txs.filter(t=>t.type==='income').reduce((s,t)=>s+(Number(t.amount)||0),0);
    const exp = txs.filter(t=>t.type==='expense').reduce((s,t)=>s+(Number(t.amount)||0),0);
    sumEl.innerHTML = txs.length
      ? `<span style="color:var(--muted);font-size:14px;">${txs.length} transaksi</span> &nbsp; <span style="color:var(--green);font-size:14px;">+${fmt(inc)}</span> &nbsp; <span style="color:var(--red);font-size:14px;">-${fmt(exp)}</span>`
      : '';
  }
  
  const container = document.getElementById('history-tx');
  if(container) container.innerHTML = txs.length ? txs.map(txCard).join('') : '<div class="tx-empty">Tidak ada transaksi</div>';
}

function setFilter(el, f) {
  currentFilter = f;
  document.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
  if(el) el.classList.add('active');
  renderHistory();
}

// ─── CHARTS ────────────────────────────────────────────────────────────────
// ─── DONUT CHART LAZY INIT ─────────────────────────────────────────────────
function initDonutChart() {
  if(donutChart) return;
  const donutEl = document.getElementById('donut-chart');
  if(!donutEl) return;
  donutChart = new Chart(donutEl.getContext('2d'), {
    type:'doughnut',
    data:{ labels:[], datasets:[{ data:[], backgroundColor:[], borderWidth:0, hoverOffset:6 }] },
    options:{
      responsive: true,
      maintainAspectRatio: false,
      cutout:'68%',
      plugins:{ legend:{ position:'bottom', labels:{color:'#cccccc',font:{size:12},padding:14,boxWidth:10} } }
    }
  });
}

const chartBase = () => ({ responsive:true, plugins:{ legend:{ labels:{ color:'#cccccc', font:{size:12} } } } });

function initCharts() {
  const chartEl = document.getElementById('main-chart');
  if(!chartEl) return;
  const ctx = chartEl.getContext('2d');
  const d = getChartData('week');
  mainChart = new Chart(ctx, {
    type:'bar',
    data:{ labels:d.labels, datasets:[
      { label:'Pemasukan',   data:d.inc.map(v=>v||null), backgroundColor:'rgba(74,222,128,.7)',  borderRadius:4, borderSkipped:false, barPercentage:0.5, categoryPercentage:0.9 },
      { label:'Pengeluaran', data:d.exp.map(v=>v||null), backgroundColor:'rgba(248,113,113,.7)', borderRadius:4, borderSkipped:false, barPercentage:0.5, categoryPercentage:0.9 }
    ]},
    options:{ ...chartBase(),
      skipNull: true,
      scales:{
        y:{ display:false },
        x:{ grid:{display:false}, ticks:{ color:'#cccccc', font:{size:12} } }
      }
    }
  });

  // donutChart: lazy init via initDonutChart() saat screen recap dibuka

  trendChart = new Chart(document.getElementById('trend-chart').getContext('2d'), {
    type:'line',
    data:{ labels:[], datasets:[
      { label:'Pengeluaran', data:[], borderColor:'#f87171', tension:.4, fill:true, backgroundColor:'rgba(248,113,113,.06)', pointRadius:2, pointBackgroundColor:'#f87171' },
      { label:'Pemasukan',  data:[], borderColor:'#4ade80', tension:.4, fill:true, backgroundColor:'rgba(74,222,128,.04)',  pointRadius:2, pointBackgroundColor:'#4ade80' }
    ]},
    options:{ ...chartBase(), scales:{
      y:{ grid:{color:'rgba(255,255,255,.05)'}, ticks:{color:'#cccccc',font:{size:11},callback:v=>fmtShort(v)} },
      x:{ grid:{display:false}, ticks:{color:'#cccccc',font:{size:11}} }
    }}
  });
}

function getChartData(period) {
  const now = new Date();
  const txs = state.transactions.filter(t => t !== null);

  if(period==='week') {
    // 1 Minggu = 7 hari terakhir, label: nama hari + tanggal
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
    // 1 Bulan = 4 minggu, per minggu dijumlahkan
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

  // 12 Bulan = per bulan di tahun ini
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
  const CAT_COLORS = {
    '🍔 Makanan':               '#f87171',
    '☕ Minuman':               '#fb923c',
    '🛵 Transport':             '#facc15',
    '🛒 Belanja':               '#2dd4bf',
    '💊 Kesehatan':             '#34d399',
    '🎮 Hiburan':               '#f472b6',
    '📱 Digital & Subscription':'#38bdf8',
    '📚 Pendidikan':            '#fbbf24',
    '🏠 Rumah':                 '#4ade80',
    '💰 Keuangan / Finansial':  '#6366f1',
    '💼 Gaji':                  '#a78bfa',
    '💸 Lainnya':               '#e879f9'
  };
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

  // Detail tabel: pakai txs yang sudah difilter periode, bukan hardcoded bulan ini
  const tbody = document.getElementById('recap-tbody');
  if(tbody) {
    tbody.innerHTML = txs.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(t=>
      '<tr><td style="color:var(--muted);font-size:15px;padding:12px 8px;white-space:nowrap;">'+fmtTanggal(t.date)+'</td>'
      +'<td style="font-size:16px;font-weight:500;padding:12px 8px;">'+(t.icon||'')+'&nbsp;'+(t.desc||'-')+'</td>'
      +'<td style="font-size:15px;color:var(--muted);padding:12px 8px;">'+(t.cat||'-')+'</td>'
      +'<td style="font-size:16px;font-weight:600;text-align:right;padding:12px 8px;white-space:nowrap;color:'+(t.type==='income'?'var(--green)':'var(--red)')+';">'+(t.type==='income'?'+':'-')+' '+fmt(t.amount)+'</td></tr>'
    ).join('') || '<tr><td colspan="4" style="text-align:center;color:var(--muted);padding:24px;font-size:17px;">Tidak ada transaksi</td></tr>';
  }
}

// ─── BUDGET ────────────────────────────────────────────────────────────────
function renderBudgets() {
  const ym = localDateStr(new Date()).slice(0,7);
  const container = document.getElementById('budget-list');
  if(!container) return;

  // Summary bar
  const sumEl = document.getElementById('budget-summary');
  if(sumEl) {
    const totalLimit = state.budgets.reduce((s,b) => s + (Number(b.limit)||0), 0);
    const totalSpent = state.budgets.reduce((s,b) => {
      return s + state.transactions.filter(t=>t && t.type==='expense'&&t.cat.includes(b.name)&&t.date.startsWith(ym)).reduce((x,t)=>x+(Number(t.amount)||0),0);
    }, 0);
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
    const spent = state.transactions.filter(t=>t && t.type==='expense'&&t.cat.includes(b.name)&&t.date.startsWith(ym)).reduce((s,t)=>s+(Number(t.amount)||0),0);
    const pct = Math.min(100, Math.round(spent/(b.limit||1)*100));
    const warn = pct >= 80;
    return `<div class="budget-item">
      <div class="budget-row">
        <div class="budget-name">${b.icon} ${b.name}</div>
        <div style="display:flex;align-items:center;gap:8px;">
          <div>
            <div class="budget-pct" style="color:${warn?'var(--red)':'var(--sub)'}">${pct}%</div>
            <div class="budget-nums">${fmt(spent)} / ${fmt(b.limit)}</div>
          </div>
          <button onclick="editBudgetLimit(${i})" style="background:none;border:1px solid var(--border);border-radius:8px;color:var(--muted);font-size:13px;padding:4px 8px;cursor:pointer;" title="Edit limit">✏️</button>
          <button onclick="deleteBudget(${i})" style="background:none;border:1px solid var(--border);border-radius:8px;color:var(--muted);font-size:13px;padding:4px 8px;cursor:pointer;" title="Hapus">🗑️</button>
        </div>
      </div>
      <div class="budget-track"><div class="budget-fill" style="width:${pct}%;background:${warn?'var(--red)':b.color}"></div></div>
    </div>`;
  }).join('');

  // Cek dan tampilkan alert budget
  checkBudgetAlerts();
}

function editBudgetLimit(i) {
  const b = state.budgets[i];
  const old = document.getElementById('budget-dialog'); if(old) old.remove();
  const div = document.createElement('div'); div.id = 'budget-dialog';
  div.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:999;display:flex;align-items:center;justify-content:center;padding:20px;';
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
  showToast('✓ Budget tersinkron ke Sheets');
}

// ─── GOALS ─────────────────────────────────────────────────────────────────
function renderGoals() {
  const el = document.getElementById('goals-list');
  if(!el) return;
  if(!state.goals.length) {
    el.innerHTML = `<div style="text-align:center;color:var(--muted);padding:48px 0 32px;font-size:15px;">
      <div style="font-size:36px;margin-bottom:12px;">🎯</div>
      Belum ada tabungan.<br>Mulai tambah goal pertamamu!
    </div>`;
    return;
  }
  el.innerHTML = state.goals.map((g, i) => {
    const current = Number(g.current) || 0;
    const target  = Number(g.target)  || 1;
    const pct     = Math.min(100, Math.round(current / target * 100));
    const fillClass = pct >= 100 ? 'goal-fill-done' : pct >= 60 ? 'goal-fill-high' : pct >= 30 ? 'goal-fill-mid' : 'goal-fill-low';
    const remaining = Math.max(0, target - current);
    return `<div class="card" style="margin-bottom:12px;">
      <div class="goal-row">
        <div class="goal-info">
          <span style="font-size:26px;line-height:1;">${g.icon || '💰'}</span>
          <div>
            <div class="goal-name">${g.name || 'Goal'}</div>
            <div class="goal-dead">${pct < 100 ? '📅 ' + (g.deadline || '-') : '🎉 Tercapai!'}</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <div class="goal-pct" style="color:${pct>=100?'var(--green)':pct>=80?'var(--amber)':'var(--sub)'}">${pct}%</div>
          <button class="goal-del-btn" onclick="event.stopPropagation();deleteGoal(${i})" title="Hapus">⋯</button>
        </div>
      </div>
      <div class="goal-track" style="margin:8px 0 6px;height:4px;">
        <div class="goal-fill ${fillClass}" style="width:${pct}%;transition:width 1s ease;"></div>
      </div>
      <div class="goal-vals" style="margin-bottom:14px;">
        <span style="color:var(--text)">${fmt(current)}</span>
        <span style="color:var(--muted);font-size:14px;">${pct<100?'sisa '+fmt(remaining):'dari '+fmt(target)}</span>
        <span style="color:var(--muted)">${fmt(target)}</span>
      </div>
      <div style="display:flex;gap:8px;">
        <button class="goal-deposit" onclick="depositGoal(${i})">+ Setor</button>
        <button class="goal-deposit" onclick="withdrawGoal(${i})" style="color:var(--red);border-color:rgba(248,113,113,.3);">− Tarik</button>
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
  div.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:999;display:flex;align-items:center;justify-content:center;padding:20px;';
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
  div.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:999;display:flex;align-items:center;justify-content:center;padding:20px;';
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
  const ym = localDateStr(new Date()).slice(0,7);
  const alerts = [];
  state.budgets.forEach(b => {
    const spent = state.transactions
      .filter(t => t && t.type==='expense' && t.cat.includes(b.name) && t.date.startsWith(ym))
      .reduce((s,t) => s + (Number(t.amount)||0), 0);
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
  div.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:999;display:flex;align-items:center;justify-content:center;padding:20px;';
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

function applyHistoryDateFilter() {
  historyDateFrom = document.getElementById('hist-date-from')?.value || '';
  historyDateTo   = document.getElementById('hist-date-to')?.value   || '';
  renderHistory();
}

function clearHistoryDateFilter() {
  historyDateFrom = ''; historyDateTo = '';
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
  // Format deadline untuk display: "Jan 2026"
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
let currentReceiptUrl = ''; // Variabel sementara penyimpan URL struk

async function handleTxReceiptFile(input) {
  const file = input.files[0];
  if(!file) return;
  
  // Tampilkan indikator loading, sembunyikan tombol
  document.getElementById('tx-receipt-label-wrap').style.display = 'none';
  document.getElementById('tx-receipt-preview').style.display = 'none';
  document.getElementById('tx-receipt-uploading').style.display = 'flex';
  
  const reader = new FileReader();
  reader.onload = async (e) => {
    const base64Data = e.target.result.split(',')[1];
    
    try {
      const url = await getUserGsUrl();
      if(!url) { showToast("Atur URL Pengaturan terlebih dahulu"); throw new Error("No URL"); }
      
      // Request ke GAS tanpa "mode: 'no-cors'" agar kita bisa membaca respons (URL Foto)
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: 'upload_receipt',
          filename: file.name,
          mimeType: file.type,
          base64: base64Data
        })
      });
      
      const data = await res.json();
      if(data.status === 'ok') {
        currentReceiptUrl = data.url;
        document.getElementById('tx-receipt-img').src = currentReceiptUrl;
        document.getElementById('tx-receipt-preview').style.display = 'block';
      } else {
        showToast("Gagal upload: " + data.pesan);
        removeTxReceipt();
      }
    } catch (err) {
      showToast("Upload foto gagal: " + err.message);
      removeTxReceipt();
    } finally {
      document.getElementById('tx-receipt-uploading').style.display = 'none';
      input.value = ''; // Reset input
    }
  };
  reader.readAsDataURL(file);
}

function removeTxReceipt() {
  currentReceiptUrl = '';
  document.getElementById('tx-receipt-preview').style.display = 'none';
  document.getElementById('tx-receipt-label-wrap').style.display = 'inline-flex';
  document.getElementById('tx-receipt-img').src = '';
}

function openEditTx(id) {
  const tx = state.transactions.find(t => t && String(t.id) === String(id));
  if(!tx) return;
  editingTxId = id;
  const inp = document.getElementById('tx-amount-input');
  const num = Number(tx.amount) || 0;
  if(inp) { inp.value = num > 0 ? num.toLocaleString('id-ID') : ''; inp.dataset.raw = num; }
  document.getElementById('tx-amount').value = num;
  document.getElementById('tx-desc').value = tx.desc || '';
  const catEl = document.getElementById('tx-cat');
  if(catEl) {
    const options = Array.from(catEl.options);
    // 1. Exact match
    let matched = options.find(o => o.value === tx.cat);
    // 2. Kategori tersimpan adalah nama saja (tanpa emoji), cari by nama
    if(!matched) matched = options.find(o => o.value.split(' ').slice(1).join(' ') === tx.cat);
    // 3. Sebaliknya: tx.cat punya emoji, opsi tidak — atau sebaliknya
    if(!matched) matched = options.find(o => o.value.includes(tx.cat) || tx.cat.includes(o.value));
    catEl.value = matched ? matched.value : (options[0]?.value || '');
  }
  const dateEl = document.getElementById('tx-date');
  if(dateEl) dateEl.value = tx.date || todayStr();
  setTxType(tx.type || 'expense');
  
  // Tampilkan form foto struk jika transaksi ini sudah punya URL-nya
  if(tx.receipt) {
    currentReceiptUrl = tx.receipt;
    document.getElementById('tx-receipt-img').src = tx.receipt;
    document.getElementById('tx-receipt-preview').style.display = 'block';
    document.getElementById('tx-receipt-label-wrap').style.display = 'none';
  } else {
    removeTxReceipt();
  }
  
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
  const titleEl = document.getElementById('modal-title-tx');
  if(titleEl) titleEl.textContent = 'Transaksi Baru';
  const inp=document.getElementById('tx-amount-input');
  if(inp){inp.value='';} document.getElementById('tx-amount').value='';
  document.getElementById('tx-desc').value='';
  const dateEl = document.getElementById('tx-date');
  if(dateEl) dateEl.value = todayStr();
  setTxType('expense');
  
  removeTxReceipt(); // Reset state struk agar form foto kosong kembali
  
  document.getElementById('tx-overlay').classList.add('open');
  setTimeout(()=>{autoFocus(inp);},300);
}
function closeOverlay(e,id){if(e.target===document.getElementById(id))document.getElementById(id).classList.remove('open');}
function setTxType(t){
  txType=t;
  document.getElementById('tb-exp')?.classList.toggle('on',t==='expense');
  document.getElementById('tb-inc')?.classList.toggle('on',t==='income');
}

async function saveTx() {
  const amount=getRaw('tx-amount-input');
  const desc=document.getElementById('tx-desc').value.trim();
  const cat=document.getElementById('tx-cat').value;
  const icon=cat.split(' ')[0]||'💸';
  const txDateVal=document.getElementById('tx-date').value;
  if(!amount||amount<=0){showToast('Masukkan jumlah yang valid');return;}
  if(!desc){showToast('Masukkan keterangan');return;}
  if(!txDateVal){showToast('Pilih tanggal transaksi');return;}
  const now=new Date();

  if(editingTxId) {
    const idx = state.transactions.findIndex(t => t && String(t.id) === String(editingTxId));
    if(idx !== -1) {
      // ✅ paksa txType dari data transaksi asli, bukan dari variable global
      const finalType = txType || state.transactions[idx].type || 'expense';
      const rawTime = state.transactions[idx].time || '';
      const cleanTime = String(rawTime).match(/\d{2}:\d{2}/) 
        ? String(rawTime).match(/\d{2}:\d{2}/)[0]
        : new Date().toTimeString().slice(0,5);
      const updated = { ...state.transactions[idx], type:finalType, desc, cat, icon, amount, date:txDateVal, time:cleanTime, receipt:currentReceiptUrl, synced:false, edited:true };
      state.transactions[idx] = updated;
      save();
      document.getElementById('tx-overlay').classList.remove('open');
      closeEditMode();
      renderAll();
      showToast('Transaksi diperbarui');
      if(navigator.onLine) await syncSingleTx(updated, true); // ✅ isEdit = true
    }
    return;
  }

  const tx={id:crypto.randomUUID?crypto.randomUUID():Date.now().toString(),
    type:txType,desc,cat,icon,amount,date:txDateVal,receipt:currentReceiptUrl,
    time:now.toTimeString().slice(0,5),synced:false};
  state.transactions.unshift(tx);
  save();
  document.getElementById('tx-overlay').classList.remove('open');
  const amountInp = document.getElementById('tx-amount-input');
  if(amountInp) amountInp.value='';
  document.getElementById('tx-amount').value='';
  document.getElementById('tx-desc').value='';
  document.getElementById('tx-date').value=todayStr();
  renderAll();
  showToast('Disimpan'+(navigator.onLine?' — menyinkron...':' — sync saat online'));
  if(navigator.onLine) await syncSingleTx(tx);
}

// ─── SYNC ──────────────────────────────────────────────────────────────────
function initGsUrlDisplay(url) {
  const txt=document.getElementById('gs-url-text');
  if(txt) txt.textContent=url||'Belum diatur';
}

function editGsUrl() {
  document.getElementById('gs-url-display').style.display='none';
  document.getElementById('gs-url-edit').style.display='block';
  autoFocus(document.getElementById('gs-url'));
}

async function confirmGsUrl() {
  const val=document.getElementById('gs-url').value.trim();
  if(!val){showToast('URL tidak boleh kosong');return;}
  if(!val.startsWith('https://')){showToast('URL tidak valid');return;}
  await saveUserGsUrl(val);
  const textEl = document.getElementById('gs-url-text');
  if(textEl) textEl.textContent=val;
  document.getElementById('gs-url-display').style.display='flex';
  document.getElementById('gs-url-edit').style.display='none';
  showToast('✓ URL disimpan');
}

function cancelGsUrl() {
  document.getElementById('gs-url-display').style.display='flex';
  document.getElementById('gs-url-edit').style.display='none';
}

async function syncSingleTx(tx, isEdit = false) {
  const url = await getUserGsUrl();
  if(!url) return;
  const action = isEdit ? 'update_transaction' : 'add_transaction';

  // Langsung mark synced & update UI — tidak perlu tunggu GAS selesai
  markSynced(tx.id);
  updateSyncUI();
  showToast(isEdit ? '✓ Tersinkron' : '↑ Tersinkron ke Google Sheet');

  // Kirim ke GAS di background dengan timeout 10 detik
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    await fetch(url, {
      method: 'POST',
      mode: 'no-cors',
      signal: controller.signal,
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({
        action, id:tx.id, type:tx.type, desc:tx.desc,
        cat:tx.cat, icon:tx.icon, amount:tx.amount,
        date:tx.date, time:tx.time, receipt:tx.receipt||''
      })
    });
  } catch(e) {
    // Timeout atau gagal — data sudah tersimpan lokal, bisa manual sync nanti
    if(e.name !== 'AbortError') console.warn('Sync background gagal:', e.message);
  } finally {
    clearTimeout(timer);
  }
}

async function manualSync() {
  const url = await getUserGsUrl();
  if(!url) { showToast('Belum ada URL Script di Pengaturan'); return; }
  if(!navigator.onLine) { showToast('Tidak ada koneksi'); return; }
  const pending = state.transactions.filter(t => t && !t.synced);
  if(!pending.length) { showToast('Semua data sudah tersinkron'); return; }
  showToast('Menyinkronkan ' + pending.length + ' data...');
  updateSyncUI('syncing');
  let ok = 0;
  for(const tx of pending) {
    try {
      // Kalau tx punya flag 'edited', kirim update; kalau baru, kirim add
      const action = tx.edited ? 'update_transaction' : 'add_transaction';
      await fetch(url, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action, id:tx.id, type:tx.type, desc:tx.desc,
          cat:tx.cat, icon:tx.icon, amount:tx.amount,
          date:tx.date, time:tx.time, receipt:tx.receipt||''
        })
      });
      markSynced(tx.id);
      ok++;
    } catch(e) {}
  }
  save(); renderAll(); updateSyncUI('online');
  showToast(ok > 0 ? `${ok} data berhasil disinkron` : 'Tidak ada data yang disinkron');
}

function markSynced(id){const tx=state.transactions.find(t=>t && t.id===id);if(tx){tx.synced=true;save();}}
async function autoSync(){if(state.transactions.filter(t=>t && !t.synced).length>0)await manualSync();}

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

async function loadFromSheets() {
  const url = await getUserGsUrl();
  if(!url || !navigator.onLine) return;
  showToast('☁️ Memuat data dari Sheets...');
  updateSyncUI('syncing');
  try {
    const res  = await fetch(url + '?action=get_all');
    const data = await res.json();

    if(Array.isArray(data.transactions)) {
      const sheetIds  = new Set(data.transactions.map(t => t.id).filter(Boolean));
      const localOnly = state.transactions.filter(t => t && !t.synced && !sheetIds.has(t.id));

      const sanitized = data.transactions.map(t => {
        const rawTime = String(t.time || '');
        const cleanTime = rawTime.match(/\d{2}:\d{2}/)
          ? rawTime.match(/\d{2}:\d{2}/)[0]
          : '';
        return {
          ...t,
          date:   sanitizeDate(t.date),
          time:   cleanTime,
          amount: Number(t.amount) || 0,
          receipt: t.receipt || '',
          synced: true
        };
      });

      const merged = [...sanitized, ...localOnly];
      state.transactions = dedupTransaksi(merged).sort((a,b) => b.date.localeCompare(a.date));
    }

    if(Array.isArray(data.goals)     && data.goals.length     > 0) state.goals     = data.goals;
    if(Array.isArray(data.budgets)   && data.budgets.length   > 0) state.budgets   = data.budgets;
    if(Array.isArray(data.recurring) && data.recurring.length > 0) state.recurring = data.recurring;

    save(); renderAll(); updateSyncUI('online');
    // ✅ Sync tampilan pill periode sesuai currentPeriod setelah data masuk
    syncPeriodPill();
    showToast('✓ Data dimuat dari Sheets');
  } catch(e) {
    showToast('Gagal memuat dari Sheets: ' + e.message);
    updateSyncUI('offline');
  }
}

/**
 * Pastikan date string selalu dalam format yyyy-mm-dd.
 * Handle kasus GAS lama yang kirim "13 Maret 26" atau "13 Mar 2026".
 */
function sanitizeDate(raw) {
  if(!raw) return todayStr();
  const s = String(raw).trim();

  // Sudah ISO
  if(/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  // Coba parse format Indo lama: "13 Maret 26" / "13 Mar 2026"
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

  // Fallback: coba native parse
  const d = new Date(s);
  if(!isNaN(d.getTime())) return localDateStr(d);

  return todayStr();
}

async function syncGoalsToSheets() {
  const url=await getUserGsUrl(); if(!url) return;
  try {
    await fetch(url, {
      method: 'POST', mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ action: 'save_all_goals', goals: state.goals })
    });
  } catch(e) {}
}

async function syncBudgetsToSheets() {
  const url=await getUserGsUrl(); if(!url) return;
  try {
    await fetch(url, {
      method: 'POST', mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ action: 'save_all_budgets', budgets: state.budgets })
    });
  } catch(e) {}
}

async function testConnection() {
  const url=await getUserGsUrl();
  if(!url){showToast('Belum ada URL');return;}
  showToast('Mengecek koneksi...');
  try {
    const res=await fetch(url+'?action=get_transactions');
    if(res.ok) showToast('✓ Koneksi berhasil!'); else showToast('Gagal: status '+res.status);
  } catch(e){showToast('Gagal: '+e.message);}
}

async function formatSheet() {
  const url=await getUserGsUrl();
  if(!url){showToast('URL Sheets belum diatur');return;}
  showToast('Memformat sheet...');
  try {
    await fetch(url,{method:'POST',mode:'no-cors',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'format_sheet'})});
    showToast('✓ Sheet berhasil dirapikan!');
  } catch(e){showToast('Gagal: '+e.message);}
}

function updateSyncUI(status) {
  const pending=state.transactions.filter(t=>t && !t.synced).length;
  const dot=document.getElementById('sidebar-sync-dot');
  const label=document.getElementById('sidebar-sync-label');
  if(!navigator.onLine){dot?.setAttribute('class','sync-dot offline');if(label)label.textContent='Offline';}
  else if(status==='syncing'){dot?.setAttribute('class','sync-dot syncing');if(label)label.textContent='Sinkronisasi...';}
  else{dot?.setAttribute('class','sync-dot');if(label)label.textContent=pending>0?`${pending} pending`:'Tersinkron';}
  const banner=document.getElementById('sync-banner');
  if(banner){banner.classList.toggle('hidden',!(pending>0&&navigator.onLine));document.getElementById('sync-banner-txt').textContent=`${pending} data belum tersinkron ke Google Sheet.`;}
  const pl=document.getElementById('pending-sync-label');
  if(pl) pl.textContent=pending>0?`${pending} data belum tersinkron`:'Semua data sudah tersinkron';
  const pendingCountEl = document.getElementById('pending-count');
  if(pendingCountEl) pendingCountEl.textContent=pending;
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
  const periodLabel = { all:'Semua Data', month:'Bulan Ini', prev:'Bulan Lalu', week:'7 Hari Terakhir', '2week':'2 Minggu Terakhir' }[period] || 'Semua Data';

  const inc = txs.filter(t=>t.type==='income').reduce((s,t)=>s+(Number(t.amount)||0),0);
  const exp = txs.filter(t=>t.type==='expense').reduce((s,t)=>s+(Number(t.amount)||0),0);
  const bal = inc - exp;
  const savRate = inc > 0 ? Math.round(bal/inc*100) : 0;

  const catMap = {};
  txs.filter(t=>t.type==='expense').forEach(t=>{ catMap[t.cat]=(catMap[t.cat]||0)+(Number(t.amount)||0); });
  const cats = Object.entries(catMap).sort((a,b)=>b[1]-a[1]);

  const CAT_COLORS_PDF = {
    '🍔 Makanan':'#f87171','☕ Minuman':'#fb923c','🛵 Transport':'#facc15',
    '🛒 Belanja':'#2dd4bf','💊 Kesehatan':'#34d399','🎮 Hiburan':'#f472b6',
    '📱 Digital & Subscription':'#38bdf8','📚 Pendidikan':'#fbbf24',
    '🏠 Rumah':'#4ade80','💰 Keuangan / Finansial':'#6366f1',
    '💼 Gaji':'#a78bfa','💸 Lainnya':'#e879f9'
  };
  const FCOLS = ['#f87171','#fb923c','#facc15','#34d399','#f472b6','#38bdf8','#6366f1','#a78bfa','#e879f9'];

  // ── SVG Donut Chart ──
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

  // ── SVG Bar Chart ──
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
    } else if(period==='month'||period==='prev') {
      const r = getDateRange(period);
      // FIX: guard null/invalid date — fallback ke week kalau range tidak valid
      if(!r || !r.from || !r.to) return buildBarChart(txs, 'week');
      const from=new Date(r.from), to=new Date(r.to);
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
      // label hanya tiap beberapa bar kalau banyak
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

  // ── Tanggal print ──
  const tglPrint = new Date().toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const username = (window._fbEmail||'').replace('@track.com','').replace('@','') || 'x-dape';

  const sorted = txs.slice().sort((a,b)=>b.date.localeCompare(a.date));

  // ═══════ HTML ═══════
  let html = `<!DOCTYPE html>
<html lang="id"><head>
<meta charset="UTF-8"/>
<title>x-dape — Laporan ${periodLabel}</title>
<style>
/* ── Reset & Base ── */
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

/* ── Print Bar (tidak ikut tercetak) ── */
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

/* ── Header ── */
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

/* ── Section ── */
.section{margin-bottom:22px;}
.section-title{
  font-size:10px;font-weight:700;text-transform:uppercase;
  letter-spacing:0.8px;color:#6b7280;
  margin-bottom:10px;padding-bottom:6px;
  border-bottom:1px solid #e5e7eb;
  display:flex;align-items:center;gap:6px;
}
.section-title span{font-size:13px;}

/* ── Summary Grid ── */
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

/* ── Charts ── */
.charts-row{display:flex;gap:20px;align-items:flex-start;margin-bottom:4px;}
.chart-donut-wrap{flex-shrink:0;}
.chart-bar-wrap{flex:1;min-width:0;}
.chart-bar-wrap svg{width:100%;height:auto;}
.chart-label{font-size:9px;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.6px;margin-bottom:6px;}

/* ── Kategori ── */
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

/* ── Transaksi Table ── */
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

/* ── Footer ── */
.doc-footer{
  margin-top:20px;padding-top:10px;
  border-top:1px solid #e5e7eb;
  display:flex;justify-content:space-between;
  font-size:9px;color:#9ca3af;
  page-break-inside:avoid;
  page-break-before:avoid;
}

/* ── Print rules ── */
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

<!-- PRINT BAR — tidak ikut tercetak -->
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

<!-- Spacer agar konten tidak tertutup print bar -->
<div style="padding-bottom:68px;">

<!-- HEADER -->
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

  // ── REKAP ──
  if(inclRecap) {
    // Summary cards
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

    // Charts + kategori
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

  // ── DAFTAR TRANSAKSI ──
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
    // Footer langsung di dalam section terakhir — tidak akan terdorong ke halaman baru
    html+=`</tbody></table>
  <div class="doc-footer">
    <span>x-dape — Aplikasi Keuangan Pribadi</span>
    <span>Digenerate: ${new Date().toLocaleString('id-ID')}</span>
  </div>
</div>`;
  } else {
    // Kalau tidak ada transaksi, footer tetap di halaman terakhir rekap
    html+=`<div class="doc-footer">
  <span>x-dape — Aplikasi Keuangan Pribadi</span>
  <span>Digenerate: ${new Date().toLocaleString('id-ID')}</span>
</div>`;
  }

  // Tutup div spacer & body
  html+=`\n</div>\n</body></html>`;

  // ══════════════════════════════════════════════════════════════
  // FIX: Ganti window.open (diblokir Chrome) → Blob URL + <a> click
  // Tidak butuh popup permission, tidak bisa diblokir browser
  // ══════════════════════════════════════════════════════════════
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
    // Bebaskan memori setelah tab terbuka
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

// ── Helper: render Chart.js ke PNG base64 (offline, pakai canvas tersembunyi) ──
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
    // Tunggu 1 frame supaya Chart.js selesai render
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const png = canvas.toDataURL('image/png');
        ch.destroy();
        document.body.removeChild(canvas);
        resolve(png.split(',')[1]); // kembalikan base64 tanpa prefix
      });
    });
  });
}

async function doExportCSV() {
  const period      = document.getElementById('csv-period').value;
  const txs         = filterByPeriod(state.transactions, period).filter(t=>t);
  const periodLabel = {all:'Semua',month:'Bulan-Ini',prev:'Bulan-Lalu',week:'7-Hari','2week':'2-Minggu'}[period]||'Semua';
  const PERIOD_LBL  = {all:'Semua Data',month:'Bulan Ini',prev:'Bulan Lalu',week:'7 Hari Terakhir','2week':'2 Minggu Terakhir'}[period]||'Semua';
  const sorted      = txs.slice().sort((a,b)=>b.date.localeCompare(a.date));

  const inc  = sorted.filter(t=>t.type==='income').reduce((s,t)=>s+(Number(t.amount)||0),0);
  const exp  = sorted.filter(t=>t.type==='expense').reduce((s,t)=>s+(Number(t.amount)||0),0);
  const catMap = {};
  sorted.filter(t=>t.type==='expense').forEach(t=>{ catMap[t.cat]=(catMap[t.cat]||0)+(Number(t.amount)||0); });
  const cats = Object.entries(catMap).sort((a,b)=>b[1]-a[1]);

  const CAT_COLORS_XL = {
    '🍔 Makanan':'F87171','☕ Minuman':'FB923C','🛵 Transport':'FACC15',
    '🛒 Belanja':'2DD4BF','💊 Kesehatan':'34D399','🎮 Hiburan':'F472B6',
    '📱 Digital & Subscription':'38BDF8','📚 Pendidikan':'FBBF24',
    '🏠 Rumah':'4ADE80','💰 Keuangan / Finansial':'6366F1',
    '💼 Gaji':'A78BFA','💸 Lainnya':'E879F9'
  };
  const FCOLS_XL = ['F87171','FB923C','FACC15','34D399','F472B6','38BDF8','6366F1','A78BFA','E879F9'];

  showToast('⏳ Membuat grafik...');
  document.getElementById('csv-overlay').classList.remove('open');

  // ══ RENDER CHART KE PNG (pakai Chart.js yang sudah ada) ══
  let donutPng = null, barPng = null;

  if(cats.length) {
    const catLabels = cats.map(([c])=>c);
    const catVals   = cats.map(([,v])=>v);
    const catColors = cats.map(([c],i)=>CAT_COLORS_XL[c]||FCOLS_XL[i%FCOLS_XL.length]);

    // Donut chart
    donutPng = await renderChartToPng(
      'doughnut', catLabels, catVals, catColors,
      'Pengeluaran per Kategori', 620, 380
    );

    // Bar chart: Pemasukan vs Pengeluaran
    barPng = await renderChartToPng(
      'bar',
      ['Pemasukan','Pengeluaran'],
      [inc, exp],
      ['34D399','F87171'],
      'Ringkasan Keuangan', 460, 280
    );
  }

  showToast('⏳ Membuat Excel...');

  const wb   = new ExcelJS.Workbook();
  wb.creator = 'x-dape';
  wb.created = new Date();

  // ══ SHEET 1: REKAP ══
  const wsRekap = wb.addWorksheet('Rekap');
  wsRekap.views = [{ showGridLines: false }];

  // Kolom widths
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

  // ── Judul ──
  wsRekap.mergeCells('B1:D1');
  hdrStyle(wsRekap.getCell('B1'), `x-dape — Laporan Keuangan (${PERIOD_LBL})`, 'FF1A1A2E', 'FFFFFFFF', 13);
  wsRekap.getRow(1).height = 36;

  wsRekap.mergeCells('B2:D2');
  wsRekap.getCell('B2').value = `Digenerate: ${new Date().toLocaleString('id-ID')}`;
  wsRekap.getCell('B2').font  = {size:9, color:{argb:'FF6B7280'}, name:'Arial'};
  wsRekap.getRow(2).height = 18;
  wsRekap.getRow(3).height = 10;

  // ── Summary Cards ──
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

  // ── Tabel Kategori ──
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

  // ── Sisipkan gambar chart PNG ke sheet Rekap ──
  if(donutPng) {
    const donutId = wb.addImage({ base64: donutPng, extension:'png' });
    wsRekap.addImage(donutId, {
      tl: { col:5, row:0 },    // kolom F baris 1
      br: { col:14, row:22 },  // lebar ~620px, tinggi ~380px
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

  // ══ SHEET 2: TRANSAKSI ══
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

  // ── Download ──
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

function clearData() {
  if(!confirm('Hapus semua data? Tidak bisa dikembalikan.')) return;
  state.transactions=[]; save(); renderAll(); showToast('Semua data dihapus');
}

// ─── SCRIPT TEMPLATE ───────────────────────────────────────────────────────
const SCRIPT = `// Paste di Google Apps Script
function doPost(e) { /* ... lihat dokumentasi */ }`;
function setupScriptTemplate(){const el=document.getElementById('script-template');if(el)el.textContent=SCRIPT;}
function copyScript(){navigator.clipboard.writeText(SCRIPT).then(()=>showToast('Script disalin')).catch(()=>showToast('Gagal menyalin'));}

// ══════════════════════════════════════════════════════════════
// ─── FITUR 1: RECURRING TRANSACTION ──────────────────────────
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

// Tampilkan/sembunyikan input interval berdasarkan frekuensi
function toggleRecurInterval(freq) {
  const wrap = document.getElementById('recur-interval-wrap');
  if(!wrap) return;
  // Tampilkan input interval hanya untuk custom
  wrap.style.display = freq === 'custom' ? 'block' : 'none';
  // Untuk weekly, label "hari" berbeda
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
    // Mode edit — update item yang ada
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

  // Mode tambah baru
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
  div.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:999;display:flex;align-items:center;justify-content:center;padding:20px;';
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
    el.innerHTML = `<div style="text-align:center;color:var(--muted);padding:40px 0;font-size:14px;">
      <div style="font-size:32px;margin-bottom:10px;">🔁</div>
      Belum ada terjadwal.<br>Tambah untuk otomatisasi pencatatan!
    </div>`;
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
    return `<div class="recur-card" style="margin-bottom:10px;opacity:${r.active?1:0.5};" onclick="openEditRecur(${i})">
      <div style="display:flex;align-items:center;gap:12px;">
        <div style="width:42px;height:42px;border-radius:12px;background:var(--raised);display:flex;align-items:center;justify-content:center;font-size:20px;flex-shrink:0;">${r.icon}</div>
        <div style="flex:1;min-width:0;">
          <div style="font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${r.desc}</div>
          <div style="font-size:12px;color:var(--muted);margin-top:2px;">${freqLabel}${dayLabel?' · '+dayLabel:''} · ${r.cat||'-'}</div>
          <div style="font-size:11px;color:var(--muted);margin-top:2px;">${r.lastRun ? '✓ Terakhir: '+fmtTanggal(r.lastRun) : '⏳ Belum berjalan'}</div>
        </div>
        <div style="text-align:right;flex-shrink:0;">
          <div style="font-size:15px;font-weight:700;color:${isInc?'var(--green)':'var(--red)'};">${isInc?'+':'-'} ${fmt(r.amount)}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;margin-left:8px;" onclick="event.stopPropagation()">
          <button onclick="toggleRecurring(${i})" style="background:${r.active?'var(--green)':'var(--raised)'};border:1px solid var(--border);border-radius:8px;padding:4px 8px;font-size:11px;color:${r.active?'#000':'var(--muted)'};cursor:pointer;white-space:nowrap;">${r.active?'ON':'OFF'}</button>
          <button onclick="runRecurringNow(${i})" title="Jalankan & sync ke Sheets sekarang" style="background:none;border:1px solid var(--border);border-radius:8px;padding:4px 8px;font-size:11px;color:var(--muted);cursor:pointer;">▶</button>
          <button onclick="deleteRecurring(${i})" style="background:none;border:1px solid var(--border);border-radius:8px;padding:4px 8px;font-size:11px;color:var(--muted);cursor:pointer;">🗑️</button>
        </div>
      </div>
    </div>`;
  }).join('');
}

// Jalankan satu terjadwal sekarang (force run + sync)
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

// Jalankan recurring saat boot — cek mana yang perlu dieksekusi hari ini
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
      added++;
    }
  });

  if(added > 0) {
    save();
    renderAll();
    showToast(`🔁 ${added} terjadwal ditambahkan`);

    // Sync ke Sheets — tunggu online dan GAS URL tersedia
    if(navigator.onLine) {
      const url = await getUserGsUrl();
      if(url) {
        for(const tx of newTxs) {
          await syncSingleTx(tx);
        }
      } else {
        // Tidak ada URL — akan tersync saat manualSync / autoSync
        showToast('🔁 Transaksi rutin disimpan lokal — sync saat online');
      }
    }
    // Kalau offline, autoSync akan jalan saat koneksi kembali
  }
}

// ══════════════════════════════════════════════════════════════
// ─── FITUR 2: NOTIFIKASI REMINDER DEADLINE TABUNGAN ──────────
// ══════════════════════════════════════════════════════════════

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

    // Kirim notifikasi untuk: 30 hari, 7 hari, 3 hari, 1 hari, hari H, lewat deadline
    const triggers = [30, 7, 3, 1, 0, -1];
    triggers.forEach(d => {
      if(diffDays !== d) return;
      const key = `${g.name}_${d}_${todayStr()}`;
      if(sent[key]) return; // sudah dikirim hari ini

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
    btn.textContent = '🔔 Aktif';
    btn.style.background = 'var(--green)';
    btn.style.color = '#000';
    status.textContent = 'Notifikasi reminder aktif';
    status.style.color = 'var(--green)';
  } else if(perm === 'denied') {
    btn.textContent = '🔕 Diblokir';
    status.textContent = 'Aktifkan di pengaturan browser';
    status.style.color = 'var(--red)';
  } else {
    btn.textContent = '🔔 Aktifkan';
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
// ─── FITUR 3: SCAN STRUK / FOTO NOTA PAKAI AI ────────────────
// ══════════════════════════════════════════════════════════════

function openScanModal() {
  document.getElementById('scan-preview').src = '';
  document.getElementById('scan-preview').style.display = 'none';
  document.getElementById('scan-result-area').style.display = 'none';
  document.getElementById('scan-upload-area').style.display = 'flex';
  document.getElementById('scan-file').value = '';
  document.getElementById('scan-overlay').classList.add('open');
}

function handleScanFile(input) {
  const file = input.files[0];
  if(!file) return;
  if(!file.type.startsWith('image/')) { showToast('Pilih file gambar'); return; }

  const reader = new FileReader();
  reader.onload = e => {
    const preview = document.getElementById('scan-preview');
    preview.src = e.target.result;
    preview.style.display = 'block';
    document.getElementById('scan-upload-area').style.display = 'none';
    document.getElementById('scan-analyze-btn').style.display = 'block';
    document.getElementById('scan-result-area').style.display = 'none';
  };
  reader.readAsDataURL(file);
}

async function analyzeScanImage() {
  const preview = document.getElementById('scan-preview');
  if(!preview.src || preview.src === window.location.href) {
    showToast('Upload foto struk dulu'); return;
  }

  const btn = document.getElementById('scan-analyze-btn');
  btn.textContent = '🔍 Menganalisis...';
  btn.disabled = true;

  try {
    // Ambil base64 dari preview
    const base64Data = preview.src.split(',')[1];
    const mimeType   = preview.src.split(';')[0].split(':')[1];

    // Gemini API — ganti YOUR_GEMINI_API_KEY dengan API key kamu
    const GEMINI_KEY = window._geminiKey || localStorage.getItem(userStorageKey('xdape_gemini_key')) || '';
    if(!GEMINI_KEY) { showToast('Atur Gemini API key di Pengaturan dulu'); btn.textContent = '🔍 Analisis Ulang'; btn.disabled = false; return; }
    const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${GEMINI_KEY}`;

    const prompt = `Analisa struk/nota belanja ini dan ekstrak informasi transaksi.
Balas HANYA dengan JSON seperti ini (tanpa penjelasan lain, tanpa markdown):
{
  "desc": "nama toko atau deskripsi singkat transaksi",
  "amount": 12500,
  "cat": "pilih PERSIS salah satu: 🍔 Makanan, ☕ Minuman, 🛵 Transport, 🛒 Belanja, 💊 Kesehatan, 🎮 Hiburan, 📱 Digital & Subscription, 📚 Pendidikan, 🏠 Rumah, 💰 Keuangan / Finansial, 💼 Gaji, 💸 Lainnya",
  "date": "YYYY-MM-DD (tanggal di struk, kalau tidak ada pakai ${todayStr()})",
  "type": "expense atau income",
  "notes": "catatan singkat opsional maks 50 karakter"
}
Kalau bukan struk/nota: {"error": "bukan struk"}`;

    const response = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [
            { inline_data: { mime_type: mimeType, data: base64Data } },
            { text: prompt }
          ]
        }],
        generationConfig: { temperature: 0.1, maxOutputTokens: 500 }
      })
    });

    const data = await response.json();
    if(data.error) throw new Error(data.error.message || 'Gemini API error');
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

    let result;
    try {
      result = JSON.parse(text.replace(/```json|```/g, '').trim());
    } catch(e) {
      throw new Error('Format respons tidak valid');
    }

    if(result.error) {
      showToast('⚠ Gambar bukan struk/nota yang valid');
      btn.textContent = '🔍 Analisis Ulang';
      btn.disabled = false;
      return;
    }

    // Tampilkan hasil di form
    document.getElementById('scan-result-desc').value   = result.desc   || '';
    document.getElementById('scan-result-amount').value = result.amount ? Number(result.amount).toLocaleString('id-ID') : '';
    document.getElementById('scan-result-amount').dataset.raw = result.amount || 0;
    document.getElementById('scan-result-date').value   = result.date   || todayStr();
    document.getElementById('scan-result-notes').value  = result.notes  || '';

    // Set kategori
    const catSel = document.getElementById('scan-result-cat');
    if(catSel) {
      for(let o of catSel.options) {
        if(o.value === result.cat || o.value.includes(result.cat?.split(' ').slice(1).join(' '))) {
          catSel.value = o.value; break;
        }
      }
    }
    // Set tipe
    const isInc = result.type === 'income';
    document.getElementById('scan-type-exp').classList.toggle('on', !isInc);
    document.getElementById('scan-type-inc').classList.toggle('on', isInc);
    document.getElementById('scan-result-type').value = result.type || 'expense';

    document.getElementById('scan-result-area').style.display = 'block';
    btn.style.display = 'none';

  } catch(e) {
    showToast('Gagal menganalisis: ' + e.message);
    btn.textContent = '🔍 Analisis Ulang';
    btn.disabled = false;
  }
}

let scanTxType = 'expense';
function setScanTxType(t) {
  scanTxType = t;
  document.getElementById('scan-result-type').value = t;
  document.getElementById('scan-type-exp')?.classList.toggle('on', t==='expense');
  document.getElementById('scan-type-inc')?.classList.toggle('on', t==='income');
}

async function saveScanTx() {
  const desc   = document.getElementById('scan-result-desc').value.trim();
  const amount = getRaw('scan-result-amount');
  const cat    = document.getElementById('scan-result-cat').value;
  const date   = document.getElementById('scan-result-date').value;
  const type   = document.getElementById('scan-result-type').value || scanTxType;

  if(!desc)            { showToast('Isi keterangan transaksi'); return; }
  if(!amount || amount <= 0) { showToast('Isi jumlah yang valid'); return; }
  if(!date)            { showToast('Pilih tanggal'); return; }

  const tx = {
    id:     crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(),
    type, desc, cat,
    icon:   cat.split(' ')[0] || '💸',
    amount, date,
    time:   new Date().toTimeString().slice(0,5),
    synced: false
  };

  state.transactions.unshift(tx);
  save();
  document.getElementById('scan-overlay').classList.remove('open');
  renderAll();
  showToast('✓ Transaksi dari struk disimpan');
  if(navigator.onLine) await syncSingleTx(tx);
}

// ─── GEMINI API KEY ─────────────────────────────────────────────────────────
function saveGeminiKey() {
  const input = document.getElementById('gemini-key-input');
  if(!input) return;
  const key = input.value.trim();
  if(!key) { showToast('Masukkan API key dulu'); return; }
  localStorage.setItem(userStorageKey('xdape_gemini_key'), key);
  window._geminiKey = key;
  input.value = '';
  input.placeholder = '✓ API key tersimpan';
  showToast('✓ Gemini API key disimpan');
}

function loadGeminiKey() {
  const GEMINI_DEFAULT = 'AIzaSyCMotTWRf_ITLGrSsZvobSiMfsMiiJih6s';
  const key = localStorage.getItem(userStorageKey('xdape_gemini_key')) || GEMINI_DEFAULT;
  window._geminiKey = key;
  const input = document.getElementById('gemini-key-input');
  if(input) input.placeholder = '✓ API key sudah diatur';
}

// ─── SYNC RECURRING TO SHEETS ──────────────────────────────────────────────
async function syncRecurringToSheets() {
  if(!navigator.onLine) return;
  const url = await getUserGsUrl();
  if(!url) return;

  try {
    await fetch(url, {
      method: 'POST',
      body: JSON.stringify({
        action: 'save_all_recurring',
        recurring: (state.recurring || []).map(r => ({
          id:       r.id,
          desc:     r.desc,
          amount:   r.amount,
          cat:      r.cat,
          type:     r.type,
          freq:     r.freq,
          interval: r.interval || 1,
          day:      r.day,
          active:   r.active,
          lastRun:  r.lastRun || ''
        }))
      })
    });
  } catch(e) {
    console.warn('syncRecurringToSheets error:', e.message);
  }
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
// Pastikan FAB selalu sesuai state screen aktif, gak peduli error di tempat lain
function syncFabToActiveScreen() {
  // 1. Toggle body.app-ready berdasarkan apakah #app sudah visible
  const app = document.getElementById('app');
  if(app && app.classList.contains('visible')) {
    document.body.classList.add('app-ready');
  } else {
    document.body.classList.remove('app-ready');
  }
  
  // 2. Toggle body.modal-open kalau ada overlay yang open
  const anyOverlayOpen = !!document.querySelector('.overlay.open');
  if(anyOverlayOpen) {
    document.body.classList.add('modal-open');
  } else {
    document.body.classList.remove('modal-open');
  }
  
  // 3. Sync class fab-hidden berdasarkan screen aktif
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
  // Bersihkan inline style supaya CSS yang ambil alih
  fab.style.display = '';
}
// Run setiap 500ms — kalau ada yg ngacauin state FAB, langsung di-correct
setInterval(syncFabToActiveScreen, 500);
// Run juga pas page load
window.addEventListener('load', syncFabToActiveScreen);
document.addEventListener('DOMContentLoaded', syncFabToActiveScreen);

// MutationObserver: respon instan saat overlay buka/tutup atau screen berubah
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
