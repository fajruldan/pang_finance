// ─── FIRESTORE HELPER ───────────────────────────────────────────────────────
const FS_GK = 'mm_gs_url'; 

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
    { name:'Transport', icon:'🚗', limit:500000,  color:'#3b82f6' },
    { name:'Belanja',   icon:'🛒', limit:800000,  color:'#ec4899' },
    { name:'Hiburan',   icon:'🎮', limit:300000,  color:'#a855f7' },
    { name:'Digital & Subscription', icon:'📱', limit:200000,  color:'#0ea5e9' },
    { name:'Kesehatan', icon:'💊', limit:400000,  color:'#10b981' },
    { name:'Keuangan / Finansial', icon:'💰', limit:500000,  color:'#6366f1' },
  ],
  goals: []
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
  setTimeout(() => document.getElementById('pass-old').focus(), 300);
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
    if(u) u.focus();
  }, 100);
}

async function doLogin() {
  const userInput = (document.getElementById('login-user').value || '').trim();
  const pass      = (document.getElementById('login-pass').value || '');
  const errEl      = document.getElementById('login-error');
  const btn       = document.querySelector('.login-btn');
  if(!userInput || !pass) { errEl.textContent = 'Isi username dan password'; return; }
  errEl.textContent = '';
  btn.textContent   = 'Masuk...';
  btn.disabled      = true;
  try {
    const email = usernameToEmail(userInput);
    await window._fbSignIn(email, pass);
  } catch(e) {
    let msg = 'Username atau password salah';
    if(e.code === 'auth/too-many-requests')      msg = 'Terlalu banyak percobaan, coba lagi nanti';
    if(e.code === 'auth/network-request-failed') msg = 'Tidak ada koneksi internet';
    errEl.textContent = msg;
    document.getElementById('login-pass').value = '';
    document.getElementById('login-pass').focus();
  } finally {
    btn.textContent = 'Masuk';
    btn.disabled    = false;
  }
}

function doLogout() {
  state = {
    transactions: [],
    budgets: [
      { name:'Makanan',   icon:'🍔', limit:1500000, color:'#f97316' },
      { name:'Minuman',   icon:'☕', limit:300000,  color:'#06b6d4' },
      { name:'Transport', icon:'🚗', limit:500000,  color:'#3b82f6' },
      { name:'Belanja',   icon:'🛒', limit:800000,  color:'#ec4899' },
      { name:'Hiburan',   icon:'🎮', limit:300000,  color:'#a855f7' },
      { name:'Digital & Subscription', icon:'📱', limit:200000,  color:'#0ea5e9' },
      { name:'Kesehatan', icon:'💊', limit:400000,  color:'#10b981' },
      { name:'Keuangan / Finansial', icon:'💰', limit:500000,  color:'#6366f1' },
    ],
    goals: []
  };
  // Reset semua state variabel
  historyDateFrom = ''; historyDateTo = '';
  editingTxId = null;
  currentPeriod = 'all'; currentFilter = 'all'; currentRecapPeriod = 'week';
  if(window._fbSignOut) window._fbSignOut();
  document.getElementById('app').classList.remove('visible');
  document.getElementById('pin-screen').classList.add('visible');
  document.getElementById('login-user').value = '';
  document.getElementById('login-pass').value = '';
  document.getElementById('login-error').textContent = '';
  window._appBooted = false;
  setTimeout(() => document.getElementById('login-user').focus(), 100);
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
  checkBudgetAlerts();
  setupScriptTemplate();
  checkOffline();
  updateSyncUI();

  // Sync setelah DOM siap
  applyBalVis();

  const lastScreen = localStorage.getItem('xdape_last_screen') || 'home';
  goScreen(lastScreen);

  if(gsUrl) setTimeout(loadFromSheets, 500);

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

// ─── NAV ───────────────────────────────────────────────────────────────────
function goScreen(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const target = document.getElementById('screen-'+name);
  if(target) target.classList.add('active');
  
  ['home','recap','history','budget','goals','settings'].forEach(n => {
    document.getElementById('snav-'+n)?.classList.toggle('active', n===name);
    document.getElementById('mnav-'+n)?.classList.toggle('active', n===name);
  });
  if(name==='recap')   { buildRecapSelectors(); renderRecap(); }
  if(name==='history') renderHistory();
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
  const d = getChartData(currentPeriod === 'all' ? 'year' : currentPeriod === 'month' ? 'month' : 'week');
  mainChart.data.labels = d.labels;
  mainChart.data.datasets[0].data = d.inc;
  mainChart.data.datasets[1].data = d.exp;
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

  return `<div class="tx-item" id="tx-${t.id}" onclick="openEditTx('${t.id}')">
    <div class="tx-ico">${icon}</div>
    <div class="tx-meta">
      <div class="tx-name">${desc}</div>
      <div class="tx-sub">${date} · ${cat}</div>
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
const chartBase = () => ({ responsive:true, plugins:{ legend:{ labels:{ color:'#cccccc', font:{size:12} } } } });

function initCharts() {
  const chartEl = document.getElementById('main-chart');
  if(!chartEl) return;
  const ctx = chartEl.getContext('2d');
  const d = getChartData('week');
  mainChart = new Chart(ctx, {
    type:'bar',
    data:{ labels:d.labels, datasets:[
      { label:'Pemasukan',   data:d.inc, backgroundColor:'rgba(74,222,128,.7)',  borderRadius:4, borderSkipped:false, barPercentage:0.6, categoryPercentage:0.8 },
      { label:'Pengeluaran', data:d.exp, backgroundColor:'rgba(248,113,113,.7)', borderRadius:4, borderSkipped:false, barPercentage:0.6, categoryPercentage:0.8 }
    ]},
    options:{ ...chartBase(), scales:{
      y:{ display:false },
      x:{ grid:{display:false}, ticks:{ color:'#cccccc', font:{size:12} } }
    }}
  });

  donutChart = new Chart(document.getElementById('donut-chart').getContext('2d'), {
    type:'doughnut',
    data:{ labels:[], datasets:[{ data:[], backgroundColor:[], borderWidth:0, hoverOffset:6 }] },
    options:{ responsive:true, maintainAspectRatio:false, cutout:'68%',
      plugins:{ legend:{ position:'bottom', labels:{color:'#cccccc',font:{size:12},padding:14,boxWidth:10} } }
    }
  });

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
    const labels=[],inc=[],exp=[];
    for(let i=6;i>=0;i--) {
      const d=new Date(now); d.setDate(d.getDate()-i);
      const ds=localDateStr(d);
      labels.push(['Min','Sen','Sel','Rab','Kam','Jum','Sab'][d.getDay()]);
      const dx=txs.filter(t=>t.date===ds);
      inc.push(dx.filter(t=>t.type==='income').reduce((s,t)=>s+(Number(t.amount)||0),0));
      exp.push(dx.filter(t=>t.type==='expense').reduce((s,t)=>s+(Number(t.amount)||0),0));
    }
    return {labels,inc,exp};
  }
  if(period==='month') {
    const labels=[],inc=[],exp=[];
    for(let i=29;i>=0;i--) {
      const d=new Date(now); d.setDate(d.getDate()-i);
      const ds=localDateStr(d);
      labels.push(i%4===0 ? ['Min','Sen','Sel','Rab','Kam','Jum','Sab'][d.getDay()] : '');
      const dx=txs.filter(t=>t.date===ds);
      inc.push(dx.filter(t=>t.type==='income').reduce((s,t)=>s+(Number(t.amount)||0),0));
      exp.push(dx.filter(t=>t.type==='expense').reduce((s,t)=>s+(Number(t.amount)||0),0));
    }
    return {labels,inc,exp};
  }
  const months=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  const inc=new Array(12).fill(0), exp=new Array(12).fill(0);
  txs.forEach(t=>{ const m=parseInt(t.date.slice(5,7))-1; if(t.type==='income')inc[m]+= (Number(t.amount)||0);else exp[m]+=(Number(t.amount)||0); });
  return {labels:months,inc,exp};
}

function switchChartPeriod(el, p) {
  document.querySelectorAll('.chart-tab').forEach(t=>t.classList.remove('active'));
  if(el) el.classList.add('active');
  const d=getChartData(p);
  mainChart.data.labels=d.labels;
  mainChart.data.datasets[0].data=d.inc;
  mainChart.data.datasets[1].data=d.exp;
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
    '🚗 Transport':             '#facc15',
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
  setTimeout(() => inp.focus(), 100);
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
  setTimeout(()=>document.getElementById('money-inp').focus(),100);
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
const BUDGET_EMOJIS = ['🍔','🚗','🛒','💊','🎮','📚','🏠','💼','✈️','☕','🎨','🐾','💇','⚽','🎵','💸'];
let budgetEmoji = '💸';

function openAddBudgetModal() {
  budgetEmoji = '💸';
  buildBudgetEmojiRow();
  document.getElementById('new-budget-name').value = '';
  document.getElementById('new-budget-limit').value = '';
  document.getElementById('new-budget-limit').dataset.raw = '0';
  document.getElementById('add-budget-overlay').classList.add('open');
  setTimeout(() => document.getElementById('new-budget-name').focus(), 300);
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
const GOAL_EMOJIS=['💰','💻','🏖️','🚗','🏠','📱','✈️','🛡️','🎓','💍','🏋️','🎮','📷','🎸','🐶','👶'];
function openGoalModal() {
  goalEmoji='💰'; buildGoalEmojiRow();
  document.getElementById('goal-name').value='';
  document.getElementById('goal-target').value='';
  document.getElementById('goal-current').value='';
  document.getElementById('goal-deadline').value='';
  document.getElementById('goal-overlay').classList.add('open');
  setTimeout(()=>document.getElementById('goal-name').focus(),300);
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
  document.getElementById('modal-title-tx').textContent = 'Edit Transaksi';
  document.getElementById('tx-overlay').classList.add('open');
  setTimeout(() => { if(inp) inp.focus(); }, 300);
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
  document.getElementById('tx-overlay').classList.add('open');
  setTimeout(()=>{if(inp)inp.focus();},300);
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
      const updated = { ...state.transactions[idx], type:finalType, desc, cat, icon, amount, date:txDateVal, time:cleanTime, synced:false, edited:true };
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
    type:txType,desc,cat,icon,amount,date:txDateVal,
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
  document.getElementById('gs-url').focus();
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
        date:tx.date, time:tx.time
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
          date:tx.date, time:tx.time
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
          synced: true
        };
      });

      const merged = [...sanitized, ...localOnly];
      state.transactions = dedupTransaksi(merged).sort((a,b) => b.date.localeCompare(a.date));
    }

    if(Array.isArray(data.goals)   && data.goals.length   > 0) state.goals   = data.goals;
    if(Array.isArray(data.budgets) && data.budgets.length > 0) state.budgets = data.budgets;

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
  document.getElementById('pdf-overlay').classList.add('open');
}

function exportPDF() {
  const inclTx    = document.getElementById('pdf-opt-tx').checked;
  const inclRecap = document.getElementById('pdf-opt-recap').checked;
  const period    = document.getElementById('pdf-period').value;

  if(!inclTx && !inclRecap) { showToast('Pilih minimal satu konten'); return; }

  const txs = filterByPeriod(state.transactions, period).filter(t => t);
  const periodLabel = { all:'Semua Data', month:'Bulan Ini', prev:'Bulan Lalu', week:'7 Hari Terakhir' }[period] || '';

  const inc = txs.filter(t=>t.type==='income').reduce((s,t)=>s+(Number(t.amount)||0),0);
  const exp = txs.filter(t=>t.type==='expense').reduce((s,t)=>s+(Number(t.amount)||0),0);
  const bal = inc - exp;

  const catMap = {};
  txs.filter(t=>t.type==='expense').forEach(t=>{ catMap[t.cat]=(catMap[t.cat]||0)+(Number(t.amount)||0); });
  const cats = Object.entries(catMap).sort((a,b)=>b[1]-a[1]);

  const CAT_COLORS_PDF = {
    '🍔 Makanan':'#f87171','☕ Minuman':'#fb923c','🚗 Transport':'#facc15',
    '🛒 Belanja':'#2dd4bf','💊 Kesehatan':'#34d399','🎮 Hiburan':'#f472b6',
    '📱 Digital & Subscription':'#38bdf8','📚 Pendidikan':'#fbbf24',
    '🏠 Rumah':'#4ade80','💰 Keuangan / Finansial':'#6366f1',
    '💼 Gaji':'#a78bfa','💸 Lainnya':'#e879f9'
  };
  const FCOLS = ['#f87171','#fb923c','#facc15','#34d399','#f472b6','#38bdf8','#6366f1','#a78bfa','#e879f9'];

  // ── SVG DONUT ──
  function buildDonut(cats, total) {
    if(!cats.length) return '<p style="color:#888;padding:12px;">Tidak ada data</p>';
    const R=80, cx=100, cy=100, sw=36, circ=2*Math.PI*R;
    let slices='', offset=0, tableRows='';
    cats.forEach(([cat,amt],i) => {
      const pct=amt/total, dash=pct*circ;
      const color=CAT_COLORS_PDF[cat]||FCOLS[i%FCOLS.length];
      slices+=`<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${color}" stroke-width="${sw}"
        stroke-dasharray="${dash} ${circ-dash}" stroke-dashoffset="${-(offset/total)*circ}"
        transform="rotate(-90 ${cx} ${cy})"/>`;
      offset+=amt;
      const emoji=cat.match(/^\S+/)?.[0]||'';
      const name=cat.replace(/^\S+\s*/,'');
      tableRows+=`<tr>
        <td style="text-align:center;">
          <div style="width:12px;height:12px;border-radius:3px;background:${color};margin:0 auto;"></div>
        </td>
        <td style="color:${color};font-weight:600;">${emoji} ${name}</td>
        <td class="text-right" style="color:${color};font-weight:700;">${fmt(amt)}</td>
        <td class="text-right" style="color:${color};font-weight:600;">${Math.round(pct*100)}%</td>
      </tr>`;
    });
    return `<div class="cat-wrap">
      <div class="cat-donut">
        <svg width="200" height="200" viewBox="0 0 200 200">
          ${slices}
          <text x="${cx}" y="${cy-6}" text-anchor="middle" font-size="10" fill="#999">Total</text>
          <text x="${cx}" y="${cy+12}" text-anchor="middle" font-size="13" font-weight="bold" fill="#222">${fmt(total)}</text>
        </svg>
      </div>
      <div class="cat-right">
        <table>
          <thead><tr><th style="width:20px;">Warna</th><th>Kategori</th><th class="text-right">Jumlah</th><th class="text-right">Total (%)</th></tr></thead>
          <tbody>${tableRows}</tbody>
        </table>
      </div>
    </div>`;
  }

  function buildBarChart(txs, period) {
    const W=540,H=170,pL=62,pB=32,pT=14,pR=12;
    const cW=W-pL-pR, cH=H-pB-pT;
    let labels=[], incD=[], expD=[];
    const now=new Date();

    if(period==='week'||period==='all') {
      const days = period==='week' ? 7 : Math.min(txs.length>0?30:7, 30);
      for(let i=days-1;i>=0;i--) {
        const d=new Date(now); d.setDate(d.getDate()-i);
        const ds=localDateStr(d);
        labels.push(['Min','Sen','Sel','Rab','Kam','Jum','Sab'][d.getDay()]+'/'+d.getDate());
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
    const n=labels.length, bw=Math.max(4,(cW/n)*0.32), gap=(cW/n)*0.08;
    let bars='',xLbl='',yLbl='';

    for(let s=0;s<=4;s++) {
      const y=pT+cH-(s/4)*cH, v=maxVal*s/4;
      yLbl+=`<text x="${pL-6}" y="${y+4}" text-anchor="end" font-size="8.5" fill="#aaa">${fmtShort(v)}</text>`;
      yLbl+=`<line x1="${pL}" y1="${y}" x2="${W-pR}" y2="${y}" stroke="#eee" stroke-width="0.5"/>`;
    }
    labels.forEach((lbl,i)=>{
      const x=pL+(i+0.5)*(cW/n);
      const iH=Math.max(0,(incD[i]/maxVal)*cH), eH=Math.max(0,(expD[i]/maxVal)*cH);
      bars+=`<rect x="${x-bw-gap/2}" y="${pT+cH-iH}" width="${bw}" height="${iH}" fill="#4ade80" rx="2"/>`;
      bars+=`<rect x="${x+gap/2}" y="${pT+cH-eH}" width="${bw}" height="${eH}" fill="#f87171" rx="2"/>`;
      xLbl+=`<text x="${x}" y="${H-pB+13}" text-anchor="middle" font-size="8" fill="#aaa">${lbl}</text>`;
    });

    return `<div class="chart-wrap"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      ${yLbl}
      <line x1="${pL}" y1="${pT}" x2="${pL}" y2="${H-pB}" stroke="#ccc" stroke-width="1"/>
      <line x1="${pL}" y1="${H-pB}" x2="${W-pR}" y2="${H-pB}" stroke="#ccc" stroke-width="1"/>
      ${bars}${xLbl}
      <rect x="${pL}" y="2" width="10" height="8" fill="#4ade80" rx="1"/>
      <text x="${pL+14}" y="10" font-size="9" fill="#555">Pemasukan</text>
      <rect x="${pL+80}" y="2" width="10" height="8" fill="#f87171" rx="1"/>
      <text x="${pL+94}" y="10" font-size="9" fill="#555">Pengeluaran</text>
    </svg></div>`;
  }

  let html=`<html><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
  <style>
    *{margin:0;padding:0;box-sizing:border-box;}
    body{font-family:Arial,sans-serif;font-size:13px;color:#1a1a1a;padding:24px;}
    h1{font-size:20px;font-weight:700;margin-bottom:4px;}
    .sub{color:#666;font-size:11px;margin-bottom:20px;}
    .section{margin-bottom:24px;}
    .section-title{font-size:13px;font-weight:700;margin-bottom:12px;padding-bottom:6px;border-bottom:2px solid #e5e5e5;color:#1a1a2e;}
    /* Summary grid — 3 kolom di desktop, 1 kolom di mobile */
    .summary-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:18px;}
    .summary-box{background:#f8f8f8;border-radius:8px;padding:12px 14px;}
    .summary-box .label{font-size:10px;color:#888;text-transform:uppercase;letter-spacing:.5px;}
    .summary-box .val{font-size:16px;font-weight:700;margin-top:4px;}
    .green{color:#15803d;}.red{color:#dc2626;}
    /* Chart SVG responsif */
    .chart-wrap{width:100%;overflow-x:auto;}
    .chart-wrap svg{min-width:320px;}
    /* Donut + tabel kategori */
    .cat-wrap{display:flex;gap:20px;flex-wrap:wrap;align-items:flex-start;}
    .cat-donut{flex-shrink:0;}
    .cat-right{flex:1;min-width:200px;}
    /* Tabel */
    table{width:100%;border-collapse:collapse;font-size:11px;}
    th{background:#1a1a2e;color:#fff;padding:8px 7px;text-align:center;font-size:10px;text-transform:uppercase;letter-spacing:.4px;}
    td{padding:8px 7px;border-bottom:1px solid #f0f0f0;vertical-align:middle;text-align:center;word-break:break-word;}
    tr:nth-child(even) td{background:#fafafa;}
    .badge-in{background:#dcfce7;color:#15803d;padding:2px 7px;border-radius:20px;font-size:10px;font-weight:600;white-space:nowrap;}
    .badge-out{background:#fee2e2;color:#dc2626;padding:2px 7px;border-radius:20px;font-size:10px;font-weight:600;white-space:nowrap;}
    .text-right{text-align:center;}
    .footer{margin-top:24px;font-size:10px;color:#aaa;text-align:center;border-top:1px solid #e5e5e5;padding-top:10px;}
    @media(max-width:480px){
      body{padding:14px;}
      .summary-grid{grid-template-columns:1fr;}
      .cat-wrap{flex-direction:column;}
      .cat-donut svg{width:160px;height:160px;}
      table{font-size:10px;}
      th,td{padding:6px 4px;}
      .hide-mobile{display:none;}
    }
    @media print{
      body{padding:16px;}
      .section{page-break-inside:avoid;}
    }
  </style></head><body>
  <h1>x-dape — Laporan Keuangan</h1>
  <div class="sub">Periode: ${periodLabel} &nbsp;·&nbsp; ${txs.length} transaksi &nbsp;·&nbsp; Dicetak: ${new Date().toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'})}</div>`;

  if(inclRecap) {
    html+=`<div class="section">
      <div class="section-title">📊 Ringkasan Keuangan</div>
      <div class="summary-grid">
        <div class="summary-box"><div class="label">Pemasukan</div><div class="val green">${fmt(inc)}</div></div>
        <div class="summary-box"><div class="label">Pengeluaran</div><div class="val red">${fmt(exp)}</div></div>
        <div class="summary-box"><div class="label">Selisih</div><div class="val ${bal>=0?'green':'red'}">${fmt(bal)}</div></div>
      </div>
    </div>`;

    if(cats.length) {
      html+=`<div class="section">
        <div class="section-title">🍩 Pengeluaran per Kategori</div>
        ${buildDonut(cats, exp)}
      </div>`;
    }
  }

  if(inclTx) {
    html+=`<div class="section">
      <div class="section-title">📋 Daftar Transaksi (${txs.length})</div>
      <table><thead><tr><th>Tanggal</th><th>Keterangan</th><th>Kategori</th><th>Tipe</th><th class="text-right">Jumlah</th></tr></thead><tbody>`;
    txs.slice().sort((a,b)=>b.date.localeCompare(a.date)).forEach(t=>{
      const isInc=t.type==='income';
      html+=`<tr><td>${fmtTanggal(t.date)}</td><td>${t.desc||'-'}</td><td>${t.cat||'-'}</td>
        <td><span class="${isInc?'badge-in':'badge-out'}">${isInc?'Pemasukan':'Pengeluaran'}</span></td>
        <td class="text-right ${isInc?'green':'red'}">${isInc?'+':'-'} ${fmt(t.amount)}</td></tr>`;
    });
    html+=`</tbody></table></div>`;
  }

  html+=`<div class="footer">Digenerate oleh x-dape &nbsp;·&nbsp; ${new Date().toLocaleString('id-ID')}</div></body></html>`;

  const win=window.open('','_blank');
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(()=>{win.print();},600);
  document.getElementById('pdf-overlay').classList.remove('open');
  showToast('📄 PDF siap diunduh');
}


function exportCSV() {
  document.getElementById('csv-overlay').classList.add('open');
}

async function doExportCSV() {
  const period      = document.getElementById('csv-period').value;
  const txs         = filterByPeriod(state.transactions, period).filter(t=>t);
  const periodLabel = {all:'Semua',month:'Bulan-Ini',prev:'Bulan-Lalu',week:'7-Hari'}[period]||'Semua';
  const sorted      = txs.slice().sort((a,b)=>b.date.localeCompare(a.date));

  const inc  = sorted.filter(t=>t.type==='income').reduce((s,t)=>s+(Number(t.amount)||0),0);
  const exp  = sorted.filter(t=>t.type==='expense').reduce((s,t)=>s+(Number(t.amount)||0),0);
  const catMap = {};
  sorted.filter(t=>t.type==='expense').forEach(t=>{ catMap[t.cat]=(catMap[t.cat]||0)+(Number(t.amount)||0); });
  const cats = Object.entries(catMap).sort((a,b)=>b[1]-a[1]);

  const CAT_COLORS_XL = {
    '🍔 Makanan':'F87171','☕ Minuman':'FB923C','🚗 Transport':'FACC15',
    '🛒 Belanja':'2DD4BF','💊 Kesehatan':'34D399','🎮 Hiburan':'F472B6',
    '📱 Digital & Subscription':'38BDF8','📚 Pendidikan':'FBBF24',
    '🏠 Rumah':'4ADE80','💼 Gaji':'A78BFA','💸 Lainnya':'E879F9'
  };
  const FCOLS_XL = ['F87171','FB923C','FACC15','34D399','F472B6','38BDF8','A78BFA','E879F9'];

  showToast('⏳ Membuat Excel...');
  document.getElementById('csv-overlay').classList.remove('open');

  const wb    = new ExcelJS.Workbook();
  wb.creator  = 'x-dape';
  wb.created  = new Date();

  // ══ SHEET 1: TRANSAKSI ══
  const wsTx  = wb.addWorksheet('Transaksi');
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
    cell.font      = {bold:true,color:{argb:'FFFFFFFF'},size:11};
    cell.alignment = {horizontal:'center',vertical:'middle'};
  });
  wsTx.getRow(1).height = 28;

  sorted.forEach((t,i) => {
    const isInc   = t.type==='income';
    const bg      = i%2===0 ? 'FFF8F9FA' : 'FFFFFFFF';
    const tClr    = isInc ? 'FF15803D' : 'FFDC2626';
    const row     = wsTx.addRow({
      date:t.date, time:t.time||'',
      tipe:isInc?'Pemasukan':'Pengeluaran',
      desc:t.desc||'', cat:t.cat||'',
      amt:Number(t.amount)||0
    });
    row.height = 22;
    row.eachCell((cell,colNum) => {
      cell.fill      = {type:'pattern',pattern:'solid',fgColor:{argb:bg}};
      cell.font      = {size:10, color:{argb:colNum===3||colNum===6?tClr:'FF1A1A1A'}, bold:colNum===3||colNum===6};
      cell.alignment = {horizontal:colNum===6?'right':colNum<=3?'center':'left',vertical:'middle'};
      if(colNum===6) cell.numFmt = '#,##0';
    });
  });

  // ══ SHEET 2: REKAP ══
  const wsRekap = wb.addWorksheet('Rekap');
  wsRekap.columns = [{key:'a',width:28},{key:'b',width:20},{key:'c',width:14}];

  // Judul
  const r1 = wsRekap.addRow(['Ringkasan Keuangan']);
  wsRekap.mergeCells(`A${r1.number}:C${r1.number}`);
  r1.getCell(1).font      = {bold:true,size:14,color:{argb:'FF1A1A2E'}};
  r1.getCell(1).alignment = {horizontal:'left',vertical:'middle'};
  r1.height = 32;

  // Summary
  [[`Pemasukan`,inc,'FF15803D'],[`Pengeluaran`,exp,'FFDC2626'],
   [`Selisih`,inc-exp,(inc-exp)>=0?'FF15803D':'FFDC2626']].forEach(([lbl,val,clr])=>{
    const r = wsRekap.addRow([lbl,val]);
    r.height = 24;
    r.getCell(1).font = {bold:true,size:11,color:{argb:clr}};
    r.getCell(1).fill = {type:'pattern',pattern:'solid',fgColor:{argb:'FFF8F8F8'}};
    r.getCell(2).font = {bold:true,size:11,color:{argb:clr}};
    r.getCell(2).fill = {type:'pattern',pattern:'solid',fgColor:{argb:'FFF8F8F8'}};
    r.getCell(2).numFmt = '#,##0';
    r.getCell(2).alignment = {horizontal:'right'};
  });

  wsRekap.addRow([]); // kosong

  // Header kategori
  const rHead = wsRekap.addRow(['Kategori','Jumlah','Total (%)']);
  rHead.height = 26;
  rHead.eachCell(cell=>{
    cell.fill      = {type:'pattern',pattern:'solid',fgColor:{argb:'FF1A1A2E'}};
    cell.font      = {bold:true,color:{argb:'FFFFFFFF'},size:10};
    cell.alignment = {horizontal:'center',vertical:'middle'};
  });

  // Data kategori + catat baris start untuk chart
  const catStartRow = wsRekap.rowCount + 1;
  cats.forEach(([cat,amt],i)=>{
    const pct = exp>0?Math.round(amt/exp*100):0;
    const bg  = i%2===0?'FFF8F9FA':'FFFFFFFF';
    const r   = wsRekap.addRow([cat, amt, pct+'%']);
    r.height  = 22;
    r.getCell(1).fill = {type:'pattern',pattern:'solid',fgColor:{argb:bg}};
    r.getCell(1).font = {size:10};
    r.getCell(1).alignment = {horizontal:'left',vertical:'middle'};
    r.getCell(2).fill   = {type:'pattern',pattern:'solid',fgColor:{argb:bg}};
    r.getCell(2).font   = {size:10,color:{argb:'FFDC2626'}};
    r.getCell(2).numFmt = '#,##0';
    r.getCell(2).alignment = {horizontal:'right',vertical:'middle'};
    r.getCell(3).fill = {type:'pattern',pattern:'solid',fgColor:{argb:bg}};
    r.getCell(3).font = {size:10};
    r.getCell(3).alignment = {horizontal:'right',vertical:'middle'};
  });

  const catEndRow = wsRekap.rowCount;

  // ══ DONUT CHART ══
  if(cats.length) {
    const chartColors = cats.map(([cat],i)=>({
      type:'solid',
      color:{argb:'FF'+(CAT_COLORS_XL[cat]||FCOLS_XL[i%FCOLS_XL.length])}
    }));

    const chart = wb.addChart('doughnut', {
      title:   {name:'Pengeluaran per Kategori'},
      series:  [{
        name:       {formula:`Rekap!$B$${rHead.number}`},
        categories: {formula:`Rekap!$A$${catStartRow}:$A$${catEndRow}`},
        values:     {formula:`Rekap!$B$${catStartRow}:$B$${catEndRow}`},
        dataPoints: cats.map(([cat],i)=>({
          idx:i,
          fill:{type:'solid',color:{argb:'FF'+(CAT_COLORS_XL[cat]||FCOLS_XL[i%FCOLS_XL.length])}}
        }))
      }],
      legend:  {position:'r'},
      plotArea:{layout:{}},
      tl:      {col:4, row:0},
      br:      {col:12, row:20}
    });
    wsRekap.addChart(chart);
  }

  // Download
  const buf  = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `xdape-${periodLabel}-${new Date().toISOString().slice(0,10)}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('✓ Excel berhasil diunduh');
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
