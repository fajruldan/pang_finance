// ─── CONFIG & STATE ────────────────────────────────────────────────────────
const FS_GK = 'mm_gs_url'; 
let mainChart, donutChart, trendChart;
let currentPeriod = 'week'; 
let currentFilter = 'all'; 
let currentRecapPeriod = 'week';
let txType = 'expense';

let state = {
  transactions: [],
  budgets: [
    { name:'Makanan',   icon:'🍔', limit:1500000, color:'#f97316' },
    { name:'Transport', icon:'🚗', limit:500000,  color:'#3b82f6' },
    { name:'Belanja',   icon:'🛒', limit:800000,  color:'#ec4899' },
    { name:'Hiburan',   icon:'🎮', limit:300000,  color:'#a855f7' },
    { name:'Kesehatan', icon:'💊', limit:400000,  color:'#10b981' },
  ],
  goals: []
};

// ─── FIREBASE & GS URL HELPERS ─────────────────────────────────────────────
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

const BULAN_PENDEK  = ['','Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const BULAN_PANJANG = ['','Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];

function fmtTanggal(ds) {
  if(!ds) return '-';
  const [y,m,d] = ds.split('-');
  return `${parseInt(d)} ${BULAN_PENDEK[parseInt(m)]} ${y}`;
}

// ─── UI HELPERS ────────────────────────────────────────────────────────────
function showToast(msg) {
  const el = document.getElementById('toast-el');
  if(!el) return;
  el.textContent = msg; 
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2600);
}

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

const fmt = n => 'Rp ' + Math.abs(Number(n)).toLocaleString('id-ID');

// ─── CORE LOGIC ────────────────────────────────────────────────────────────
const save = () => localStorage.setItem(userStorageKey(SK), JSON.stringify(state));
const userStorageKey = (key) => (window._fbUid || 'default') + '_' + key;
const SK = 'xdape_state';

const load = () => {
  const d = localStorage.getItem(userStorageKey(SK));
  if(d) {
    const parsed = JSON.parse(d);
    state = {...state, ...parsed};
  }
};

async function bootApp() {
  load();
  const url = await getUserGsUrl();
  const el = document.getElementById('gs-url');
  if(el) el.value = url;
  document.getElementById('gs-url-text').textContent = url || 'Belum diatur';
  
  renderAll();
  initCharts();
  
  const lastScreen = localStorage.getItem('xdape_last_screen') || 'home';
  goScreen(lastScreen);
  
  if(url) loadFromSheets();
}

function goScreen(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const target = document.getElementById('screen-' + name);
  if(target) target.classList.add('active');
  
  document.querySelectorAll('.nav-item').forEach(nav => {
    nav.classList.toggle('active', nav.id.includes(name));
  });
  
  if(name === 'recap') renderRecap();
  if(name === 'history') renderHistory();
  localStorage.setItem('xdape_last_screen', name);
  window.scrollTo(0,0);
}

// ─── RENDER FUNCTIONS ──────────────────────────────────────────────────────
function renderAll() {
  renderBalance();
  renderHomeTx();
  renderBudgets();
  renderGoals();
  updateSyncUI();
}

function renderBalance() {
  const txs = filterByPeriod(state.transactions, currentPeriod);
  const inc = txs.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0);
  const exp = txs.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0);
  
  const balEl = document.getElementById('bal-num');
  if(balEl) balEl.textContent = fmt(inc - exp);
  document.getElementById('total-inc').textContent = fmt(inc);
  document.getElementById('total-exp').textContent = fmt(exp);
}

function filterByPeriod(txs, period) {
  const r = getDateRange(period);
  if(!r) return txs;
  return txs.filter(t => t.date >= r.from && t.date <= r.to);
}

function getDateRange(period) {
  const now = new Date();
  if(period === 'week') {
    const d = new Date(now); d.setDate(d.getDate()-6);
    return { from: localDateStr(d), to: localDateStr(now) };
  }
  if(period === 'month') {
    return { from: now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-01', to: localDateStr(now) };
  }
  return null;
}

function txCard(t) {
  return `
    <div class="tx-item" id="tx-${t.id}">
      <div class="tx-ico">${t.icon || '💸'}</div>
      <div class="tx-meta">
        <div class="tx-name">${t.desc}</div>
        <div class="tx-sub">${fmtTanggal(t.date)} · ${t.cat}</div>
      </div>
      <div class="tx-right">
        <div class="tx-amt ${t.type==='income'?'plus':'minus'}">${t.type==='income'?'+':'-'} ${fmt(t.amount)}</div>
        <div class="tx-sync-icon ${t.synced ? 'ok' : ''}"></div>
      </div>
      <button class="tx-del-btn" onclick="deleteTx('${t.id}')">⋯</button>
    </div>`;
}

function renderHomeTx() {
  const txs = [...state.transactions].slice(0, 10);
  const container = document.getElementById('home-tx');
  if(container) {
    container.innerHTML = txs.length ? txs.map(txCard).join('') : '<div class="tx-empty">Belum ada data</div>';
  }
}

// ─── TRANSACTION ACTIONS ───────────────────────────────────────────────────
function openModal() {
  document.getElementById('tx-overlay').classList.add('open');
  document.getElementById('tx-date').value = localDateStr(new Date());
}

function setTxType(t) {
  txType = t;
  document.getElementById('tb-exp').classList.toggle('on', t === 'expense');
  document.getElementById('tb-inc').classList.toggle('on', t === 'income');
}

async function saveTx() {
  const amount = getRaw('tx-amount-input');
  const desc = document.getElementById('tx-desc').value.trim();
  const cat = document.getElementById('tx-cat').value;
  const date = document.getElementById('tx-date').value;

  if(!amount || !desc) { showToast('Isi data dengan lengkap'); return; }

  const tx = {
    id: Date.now().toString(),
    type: txType,
    desc, cat, amount, date,
    time: new Date().toTimeString().slice(0, 5),
    icon: '💸',
    synced: false
  };

  state.transactions.unshift(tx);
  save();
  renderAll();
  document.getElementById('tx-overlay').classList.remove('open');
  
  await syncSingleTx(tx);
}

async function deleteTx(id) {
  if(!confirm('Hapus transaksi ini?')) return;
  state.transactions = state.transactions.filter(t => String(t.id) !== String(id));
  save();
  renderAll();
  
  const url = await getUserGsUrl();
  if(url) {
    try {
      await fetch(url, {
        method:'POST',
        headers:{'Content-Type':'text/plain'},
        body: JSON.stringify({ action:'delete_transaction', id: String(id) }),
        redirect: 'follow'
      });
      showToast('Terhapus di Sheet ✓');
    } catch(e) { showToast('Hapus lokal sukses'); }
  }
}

// ─── SYNC LOGIC ────────────────────────────────────────────────────────────
async function syncSingleTx(tx) {
  const url = await getUserGsUrl();
  if(!url) return;
  try {
    const res = await fetch(url, {
      method:'POST',
      headers:{'Content-Type':'text/plain'},
      body: JSON.stringify({ action: 'add_transaction', ...tx }),
      redirect: 'follow'
    });
    const d = await res.json();
    if(d.status === 'ok' || d.status === 'duplikat') {
      const target = state.transactions.find(t => t.id === tx.id);
      if(target) target.synced = true;
      save();
      updateSyncUI();
    }
  } catch(e) { console.error(e); }
}

async function loadFromSheets() {
  const url = await getUserGsUrl();
  if(!url) return;
  showToast('Memuat data...');
  try {
    const res = await fetch(url + '?action=get_all');
    const data = await res.json();
    if(data.transactions) {
      // PERBAIKAN: Urutkan berdasarkan Tanggal + Waktu agar Beranda benar
      state.transactions = data.transactions.sort((a,b) => {
        return (b.date + ' ' + b.time).localeCompare(a.date + ' ' + a.time);
      });
      save();
      renderAll();
      showToast('Data diperbarui ✓');
    }
  } catch(e) { showToast('Gagal muat data'); }
}

function updateSyncUI() {
  const pending = state.transactions.filter(t => !t.synced).length;
  const el = document.getElementById('pending-count');
  if(el) el.textContent = pending;
}

async function confirmGsUrl() {
  const url = document.getElementById('gs-url').value.trim();
  if(!url) return;
  await saveUserGsUrl(url);
  document.getElementById('gs-url-text').textContent = url;
  showToast('URL Disimpan ✓');
}

// ─── CHARTS (DUMMY/PLACEHOLDER) ───────────────────────────────────────────
function initCharts() {
  // Chart.js must be loaded in HTML
  console.log("Charts Initialized");
}

function renderHistory() {
  const container = document.getElementById('history-tx');
  if(container) {
    container.innerHTML = state.transactions.map(txCard).join('');
  }
}

function renderRecap() {
  const txs = state.transactions;
  const inc = txs.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0);
  const exp = txs.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0);
  const container = document.getElementById('recap-summary');
  if(container) {
    container.innerHTML = `
      <div class="recap-box"><div>Masuk</div><div class="plus">${fmt(inc)}</div></div>
      <div class="recap-box"><div>Keluar</div><div class="minus">${fmt(exp)}</div></div>
    `;
  }
}

function renderBudgets() { /* implement logic */ }
function renderGoals() { /* implement logic */ }

// ─── AUTH INTERFACE ────────────────────────────────────────────────────────
function unlockApp() {
  document.getElementById('pin-screen').classList.remove('visible');
  document.getElementById('app').classList.add('visible');
  bootApp();
}

function initPin() {
  document.getElementById('pin-screen').classList.add('visible');
}

// Jalankan init
initPin();
