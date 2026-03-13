/**
 * x-dape Frontend Logic v3.8 - ULTIMATE FULL VERSION
 * Menggabungkan seluruh fitur Auth, Firestore, Sheets Sync, Charts, dan PDF Export.
 * Menangani perbaikan parsing angka dan format tanggal ISO.
 */

// ─── CONFIG & GLOBAL STATE ──────────────────────────────────────────────────
const FS_GK = 'mm_gs_url'; 
const SK = 'mm_pro_v2', PK = 'mm_pin', HK = 'mm_hide_bal';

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

let mainChart, donutChart, trendChart;
let currentPeriod='week', currentFilter='all', currentRecapPeriod='week';
let txType='expense', balHidden = true;
let goalEmoji='💰';

// ─── FIRESTORE HELPER (Sync Settings) ───────────────────────────────────────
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

// ─── DATE HELPERS (ISO & DISPLAY) ───────────────────────────────────────────
function localDateStr(d) {
  return d.getFullYear() + '-' + 
         String(d.getMonth() + 1).padStart(2, '0') + '-' + 
         String(d.getDate()).padStart(2, '0');
}
function todayStr() { return localDateStr(new Date()); }

const BULAN_PENDEK  = ['','Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const BULAN_PANJANG = ['','Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];

function fmtTanggal(ds) {
  if (!ds || typeof ds !== 'string') return '-';
  const parts = ds.split('-'); 
  if (parts.length < 3) return ds;
  const [y, m, d] = parts;
  return `${parseInt(d)} ${BULAN_PENDEK[parseInt(m)] || ''} ${y}`;
}

// ─── FORMATTING & INPUT ─────────────────────────────────────────────────────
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

const fmt = n => 'Rp ' + (Math.abs(Number(n)) || 0).toLocaleString('id-ID');
const fmtShort = n => {
  const num = Number(n) || 0;
  return num>=1000000?'Rp '+(num/1000000).toFixed(1)+'jt':num>=1000?'Rp '+(num/1000).toFixed(0)+'rb':'Rp '+num;
};

// ─── STORAGE ────────────────────────────────────────────────────────────────
function userStorageKey(key) {
  const uid = window._fbUid || 'default';
  return key + '_' + uid;
}

const save = () => localStorage.setItem(userStorageKey(SK), JSON.stringify(state));
const load = () => {
  let d = localStorage.getItem(userStorageKey(SK)) || localStorage.getItem(SK); 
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

// ─── AUTH & LOGIN ───────────────────────────────────────────────────────────
function usernameToEmail(user) {
  return user.includes('@') ? user : user + '@track.com';
}

async function doLogin() {
  const userInput = (document.getElementById('login-user').value || '').trim();
  const pass = (document.getElementById('login-pass').value || '');
  const errEl = document.getElementById('login-error');
  const btn = document.querySelector('.login-btn');
  
  if(!userInput || !pass) { errEl.textContent = 'Isi username dan password'; return; }
  errEl.textContent = ''; btn.textContent = 'Masuk...'; btn.disabled = true;
  
  try {
    const email = usernameToEmail(userInput);
    await window._fbSignIn(email, pass);
  } catch(e) {
    errEl.textContent = 'Username atau password salah';
    document.getElementById('login-pass').value = '';
  } finally {
    btn.textContent = 'Masuk'; btn.disabled = false;
  }
}

function doLogout() {
  if(!confirm('Keluar dari akun?')) return;
  localStorage.removeItem('xdape_last_screen');
  if(window._fbSignOut) window._fbSignOut();
  location.reload();
}

function unlockApp() {
  document.getElementById('pin-screen').classList.remove('visible');
  document.getElementById('app').classList.add('visible');
  bootApp();
}

// ─── BOOT & NAVIGATION ──────────────────────────────────────────────────────
async function bootApp() {
  load(); 
  applyBalVis();

  const gsUrl = await getUserGsUrl();
  const el = document.getElementById('gs-url');
  if(el) el.value = gsUrl;
  initGsUrlDisplay(gsUrl);

  updateUserInfo();
  initCharts();   
  renderAll();
  
  const lastScreen = localStorage.getItem('xdape_last_screen') || 'home';
  goScreen(lastScreen);

  if(gsUrl) setTimeout(loadFromSheets, 500);

  window.addEventListener('online', () => { checkOffline(); autoSync(); });
  window.addEventListener('offline', () => checkOffline());
}

function goScreen(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const target = document.getElementById('screen-'+name);
  if(target) target.classList.add('active');
  
  ['home','recap','history','budget','goals','settings'].forEach(n => {
    document.getElementById('snav-'+n)?.classList.toggle('active', n===name);
    document.getElementById('mnav-'+n)?.classList.toggle('active', n===name);
  });
  
  if(name==='recap') renderRecap();
  if(name==='history') renderHistory();
  if(name==='budget') renderBudgets();
  if(name==='goals') renderGoals();
  
  localStorage.setItem('xdape_last_screen', name);
  window.scrollTo(0,0);
}

// ─── RENDERING (UI) ─────────────────────────────────────────────────────────
function renderAll() { 
  renderBalance(); 
  renderHomeTx(); 
  renderBudgets(); 
  renderGoals(); 
  renderHistory(); 
  updateMainChart(); 
  updateSyncUI();
}

function renderBalance() {
  const txs = filterByPeriod(state.transactions, currentPeriod);
  const inc = txs.filter(t=>t && t.type==='income').reduce((s,t)=>s+(Number(t.amount)||0),0);
  const exp = txs.filter(t=>t && t.type==='expense').reduce((s,t)=>s+(Number(t.amount)||0),0);
  
  const balNum = document.getElementById('bal-num');
  if(balNum) balNum.textContent = fmt(inc - exp);
  const tInc = document.getElementById('total-inc');
  if(tInc) tInc.textContent = fmt(inc);
  const tExp = document.getElementById('total-exp');
  if(tExp) tExp.textContent = fmt(exp);

  const pendingCount = document.getElementById('pending-count');
  if(pendingCount) pendingCount.textContent = state.transactions.filter(t=>t && !t.synced).length;
  
  applyBalVis();
}

function txCard(t) {
  if(!t) return '';
  return `<div class="tx-item" id="tx-${t.id}">
    <div class="tx-ico">${t.icon || '💸'}</div>
    <div class="tx-meta">
      <div class="tx-name">${t.desc}</div>
      <div class="tx-sub">${fmtTanggal(t.date)} · ${t.cat}</div>
    </div>
    <div class="tx-right">
      <div class="tx-amt ${t.type==='income'?'plus':'minus'}">${t.type==='income'?'+':'-'} ${fmt(t.amount)}</div>
      <div class="tx-sync${t.synced?' ok':''}"></div>
    </div>
    <button class="tx-del-btn" onclick="event.stopPropagation();deleteTx('${t.id}')">⋯</button>
  </div>`;
}

function renderHomeTx() {
  const txs = filterByPeriod(state.transactions, currentPeriod).slice(0,6);
  const container = document.getElementById('home-tx');
  if(container) container.innerHTML = txs.length ? txs.map(txCard).join('') : '<div class="tx-empty">Belum ada transaksi</div>';
}

function renderHistory() {
  const q = (document.getElementById('search-input')?.value||'').toLowerCase();
  let txs = [...state.transactions].filter(t => t !== null);
  if(currentFilter==='income')  txs = txs.filter(t=>t.type==='income');
  if(currentFilter==='expense') txs = txs.filter(t=>t.type==='expense');
  if(q) txs = txs.filter(t=> (t.desc||'').toLowerCase().includes(q) || (t.cat||'').toLowerCase().includes(q));
  
  const container = document.getElementById('history-tx');
  if(container) container.innerHTML = txs.length ? txs.map(txCard).join('') : '<div class="tx-empty">Tidak ada transaksi</div>';
}

function renderBudgets() {
  const ym = todayStr().slice(0,7);
  const container = document.getElementById('budget-list');
  if(!container) return;
  container.innerHTML = state.budgets.map((b, i) => {
    const spent = state.transactions.filter(t=>t && t.type==='expense' && t.cat.includes(b.name) && t.date.startsWith(ym)).reduce((s,t)=>s+(Number(t.amount)||0),0);
    const pct = Math.min(100, Math.round(spent/(b.limit||1)*100));
    const isWarn = pct >= 85;
    return `<div class="budget-item">
      <div class="budget-row">
        <div class="budget-name">${b.icon} ${b.name}</div>
        <div class="budget-nums">${fmt(spent)} / ${fmt(b.limit)}</div>
      </div>
      <div class="budget-track"><div class="budget-fill" style="width:${pct}%;background:${isWarn?'var(--red)':b.color}"></div></div>
    </div>`;
  }).join('');
}

function renderGoals() {
  const el = document.getElementById('goals-list');
  if(!el) return;
  if(!state.goals.length) {
    el.innerHTML = '<div style="text-align:center;color:var(--muted);padding:40px 0;">Belum ada tabungan.</div>';
    return;
  }
  el.innerHTML = state.goals.map((g, i) => {
    const pct = Math.min(100, Math.round((Number(g.current)||0)/(Number(g.target)||1)*100));
    return `<div class="card" style="margin-bottom:12px;">
      <div class="goal-row">
        <div class="goal-info">
          <span style="font-size:24px;">${g.icon || '💰'}</span>
          <div><div class="goal-name">${g.name}</div><div class="goal-dead">${g.deadline || '-'}</div></div>
        </div>
        <div class="goal-pct">${pct}%</div>
      </div>
      <div class="goal-track" style="margin:12px 0;"><div class="goal-fill" style="width:${pct}%;background:var(--sub)"></div></div>
      <div class="goal-vals">
        <span>${fmt(g.current)}</span> 
        <span style="color:var(--muted)">Target: ${fmt(g.target)}</span>
      </div>
      <div style="display:flex;gap:8px;margin-top:12px;">
        <button class="goal-deposit" onclick="openGoalMoneyDialog(${i}, true)">+ Setor</button>
        <button class="goal-deposit" style="color:var(--red)" onclick="openGoalMoneyDialog(${i}, false)">- Tarik</button>
      </div>
    </div>`;
  }).join('');
}

// ─── TRANSACTIONS LOGIC ─────────────────────────────────────────────────────
async function saveTx() {
  const amount = getRaw('tx-amount-input');
  const desc = document.getElementById('tx-desc').value.trim();
  const cat = document.getElementById('tx-cat').value;
  const txDateVal = document.getElementById('tx-date').value;

  if(!amount || !desc || !txDateVal) { showToast('Lengkapi data transaksi!'); return; }

  const tx = {
    id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(),
    type: txType, desc, cat, 
    icon: cat.split(' ')[0] || '💸',
    amount, date: txDateVal, 
    time: new Date().toTimeString().slice(0,5),
    synced: false
  };

  state.transactions.unshift(tx);
  save(); renderAll();
  document.getElementById('tx-overlay').classList.remove('open');
  showToast('Tersimpan secara lokal');
  
  if(navigator.onLine) await syncSingleTx(tx);
}

async function deleteTx(id) {
  if(!confirm('Hapus transaksi ini?')) return;
  state.transactions = state.transactions.filter(t => t.id !== id);
  save(); renderAll();
  
  const url = await getUserGsUrl();
  if(url && navigator.onLine) {
    try {
      await fetch(url, {
        method: 'POST', mode: 'no-cors',
        body: JSON.stringify({action: 'delete_transaction', id})
      });
      showToast('Terhapus & Sinkron ✓');
    } catch(e) {}
  }
}

// ─── SYNC CORE (THE FIX FOR Rp 0) ───────────────────────────────────────────
async function loadFromSheets() {
  const url = await getUserGsUrl();
  if(!url || !navigator.onLine) return;
  
  showToast('☁️ Memuat data terbaru...');
  updateSyncUI('syncing');
  
  try {
    const res = await fetch(url+'?action=get_all');
    const data = await res.json();
    
    if(data.transactions) {
      // FIX: Parsing Angka & Dedup
      const sanitized = data.transactions.map(t => ({
        ...t,
        amount: Number(String(t.amount).replace(/[^0-9.-]+/g, "")) || 0,
        synced: true
      }));
      
      const localOnly = state.transactions.filter(lt => !lt.synced);
      state.transactions = [...localOnly, ...sanitized].sort((a,b) => b.date.localeCompare(a.date));
    }
    
    if(data.goals) state.goals = data.goals;
    if(data.budgets) state.budgets = data.budgets;
    
    save(); renderAll(); updateSyncUI('online');
    showToast('✓ Data Berhasil Sinkron');
  } catch(e) { 
    showToast('Gagal Sinkronisasi'); 
    updateSyncUI('offline');
  }
}

async function syncSingleTx(tx) {
  const url = await getUserGsUrl();
  if(!url) return;
  try {
    await fetch(url, {
      method: 'POST', mode: 'no-cors',
      body: JSON.stringify({action:'add_transaction', ...tx})
    });
    const idx = state.transactions.findIndex(t => t.id === tx.id);
    if(idx !== -1) { state.transactions[idx].synced = true; save(); updateSyncUI(); renderAll(); }
  } catch(e) {}
}

async function autoSync() {
  const pending = state.transactions.filter(t => !t.synced);
  if(pending.length > 0 && navigator.onLine) {
    for(const tx of pending) await syncSingleTx(tx);
    showToast(`${pending.length} data telah disinkron`);
  }
}

// ─── EXPORT (PDF & CSV) ─────────────────────────────────────────────────────
async function exportPDF(period) {
  const { jsPDF } = window.jspdf;
  if(!jsPDF) return showToast('Modul PDF tidak aktif');

  showToast('Sedang membuat laporan PDF...');
  const doc = new jsPDF();
  const txs = filterByPeriod(state.transactions, period);
  
  if (txs.length === 0) return showToast('Data kosong untuk periode ini');

  doc.setFontSize(20);
  doc.text(period === 'week' ? 'LAPORAN MINGGUAN' : 'LAPORAN BULANAN', 14, 20);
  doc.setFontSize(10);
  doc.text(`User: ${window._fbEmail || 'Anonymous'} | Cetak: ${new Date().toLocaleString()}`, 14, 28);

  const rows = txs.map(t => [fmtTanggal(t.date), t.desc, t.cat, t.type==='income'?'Masuk':'Keluar', fmt(t.amount)]);
  
  doc.autoTable({
    head: [['Tanggal', 'Keterangan', 'Kategori', 'Tipe', 'Jumlah']],
    body: rows, startY: 35, theme: 'striped',
    headStyles: { fillColor: [26, 26, 46] },
    columnStyles: { 4: { halign: 'right' } }
  });

  doc.save(`xdape_laporan_${period}_${todayStr()}.pdf`);
  showToast('✓ Laporan PDF diunduh');
}

function exportCSV() {
  const rows = [['ID','Tanggal','Tipe','Keterangan','Kategori','Jumlah']];
  state.transactions.forEach(t => rows.push([t.id, t.date, t.type, t.desc, t.cat, t.amount]));
  const csv = "data:text/csv;charset=utf-8," + rows.map(e => e.join(",")).join("\n");
  const link = document.createElement("a");
  link.href = encodeURI(csv); link.download = `xdape_data_${todayStr()}.csv`; link.click();
}

// ─── CHART LOGIC (CHART.JS) ─────────────────────────────────────────────────
function initCharts() {
  const mainCtx = document.getElementById('main-chart')?.getContext('2d');
  if(mainCtx) {
    mainChart = new Chart(mainCtx, {
      type: 'bar',
      data: { labels: [], datasets: [
        { label:'Masuk', data:[], backgroundColor:'rgba(74,222,128,0.7)', borderRadius:5 },
        { label:'Keluar', data:[], backgroundColor:'rgba(248,113,113,0.7)', borderRadius:5 }
      ]},
      options: { responsive:true, plugins:{legend:{display:false}}, scales:{y:{display:false}, x:{grid:{display:false}}} }
    });
  }

  const donutCtx = document.getElementById('donut-chart')?.getContext('2d');
  if(donutCtx) {
    donutChart = new Chart(donutCtx, {
      type: 'doughnut',
      data: { labels: [], datasets: [{ data: [], backgroundColor: [] }] },
      options: { responsive:true, cutout:'70%', plugins:{legend:{position:'bottom'}} }
    });
  }
}

function updateMainChart() {
  if(!mainChart) return;
  const data = getChartData();
  mainChart.data.labels = data.labels;
  mainChart.data.datasets[0].data = data.inc;
  mainChart.data.datasets[1].data = data.exp;
  mainChart.update();
}

function getChartData() {
  const labels = [], inc = [], exp = [];
  const now = new Date();
  for(let i=6; i>=0; i--) {
    const d = new Date(now); d.setDate(d.getDate()-i);
    const ds = localDateStr(d);
    labels.push(['Min','Sen','Sel','Rab','Kam','Jum','Sab'][d.getDay()]);
    const dayTxs = state.transactions.filter(t => t.date === ds);
    inc.push(dayTxs.filter(t=>t.type==='income').reduce((s,t)=>s+Number(t.amount),0));
    exp.push(dayTxs.filter(t=>t.type==='expense').reduce((s,t)=>s+Number(t.amount),0));
  }
  return {labels, inc, exp};
}

// ─── MODALS & DIALOGS ───────────────────────────────────────────────────────
function openModal() {
  document.getElementById('tx-amount-input').value = '';
  document.getElementById('tx-desc').value = '';
  document.getElementById('tx-date').value = todayStr();
  setTxType('expense');
  document.getElementById('tx-overlay').classList.add('open');
}

function setTxType(t) {
  txType = t;
  document.getElementById('tb-exp')?.classList.toggle('on', t==='expense');
  document.getElementById('tb-inc')?.classList.toggle('on', t==='income');
}

function openGoalMoneyDialog(idx, isDeposit) {
  const g = state.goals[idx];
  const amt = prompt(`${isDeposit?'Setor Ke':'Tarik Dari'} ${g.name}\nMasukkan jumlah:`, "0");
  if(amt === null) return;
  const num = parseInt(amt.replace(/\./g,'')) || 0;
  if(num <= 0) return showToast('Nominal tidak valid');
  
  if(isDeposit) state.goals[idx].current += num;
  else {
    if(num > g.current) return showToast('Saldo tabungan tidak cukup');
    state.goals[idx].current -= num;
  }
  save(); renderGoals(); showToast('Data diperbarui');
  syncGoalsToSheets();
}

// ─── UI UTILS ───────────────────────────────────────────────────────────────
function applyBalVis() {
  const balDisplay = document.getElementById('bal-display');
  if(balDisplay) balDisplay.classList.toggle('hidden-val', balHidden);
  const eyeBtn = document.getElementById('eye-btn');
  if(eyeBtn) eyeBtn.textContent = balHidden ? '🙈' : '🐵';
  document.querySelectorAll('.tx-amt').forEach(el => el.classList.toggle('hidden-val', balHidden));
  document.querySelectorAll('.bs-val').forEach(el => el.classList.toggle('hidden-val', balHidden));
}

function showToast(msg) {
  const el = document.getElementById('toast-el');
  if(!el) return;
  el.textContent = msg; el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 3000);
}

function updateSyncUI(status) {
  const pending = state.transactions.filter(t => !t.synced).length;
  const label = document.getElementById('sidebar-sync-label');
  if(label) label.textContent = pending > 0 ? `${pending} pending` : 'Tersinkron';
}

function checkOffline() {
  const bar = document.getElementById('offline-bar');
  if(bar) bar.classList.toggle('show', !navigator.onLine);
}

function updateUserInfo() {
  const email = window._fbEmail || 'User';
  const el = document.getElementById('settings-username');
  if(el) el.textContent = email.split('@')[0];
}

function initGsUrlDisplay(url) {
  const txt = document.getElementById('gs-url-text');
  if(txt) txt.textContent = url ? (url.substring(0, 40) + '...') : 'Belum diatur';
}

async function confirmGsUrl() {
  const val = document.getElementById('gs-url').value.trim();
  if(!val.startsWith('https://')) return showToast('URL Script Tidak Valid');
  await saveUserGsUrl(val);
  initGsUrlDisplay(val);
  showToast('URL Google Sheets Berhasil Disimpan');
}

function toggleBalance() { balHidden = !balHidden; applyBalVis(); }

function filterByPeriod(txs, period) {
  if(!txs) return [];
  if(period==='all') return txs;
  const r = getDateRange(period);
  if(!r) return txs;
  return txs.filter(t => t && t.date >= r.from && t.date <= r.to);
}

// ─── INITIALIZATION ─────────────────────────────────────────────────────────
window.onload = () => {
  setTimeout(() => {
    if(!window._fbUid) {
      document.getElementById('pin-screen').classList.add('visible');
    } else {
      unlockApp();
    }
  }, 800);
};

// HELPER SYNC GOALS/BUDGETS
async function syncGoalsToSheets() {
  const url = await getUserGsUrl();
  if(url) fetch(url, { method: 'POST', mode:'no-cors', body: JSON.stringify({action:'save_all_goals', goals: state.goals}) });
}
