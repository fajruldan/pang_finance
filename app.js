// Tanggal lokal sesuai timezone browser — hindari geser UTC
function localDateStr(d) {
  // Pakai Intl untuk format tanggal sesuai timezone lokal user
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

// Tanggal hari ini sesuai timezone lokal
function todayStr() {
  return localDateStr(new Date());
}

const BULAN_PENDEK  = ['','Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const BULAN_PANJANG = ['','Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];


// ─── FORMAT INPUT RIBUAN OTOMATIS ────────────────
function fmtInput(el) {
  const raw = el.value.replace(/\./g,'').replace(/[^0-9]/g,'');
  const num  = parseInt(raw) || 0;
  el.value   = num > 0 ? num.toLocaleString('id-ID') : '';
  el.dataset.raw = num;
  return num;
}
function getRaw(id) {
  const el = document.getElementById(id);
  return parseInt((el.dataset.raw) || el.value.replace(/\./g,'').replace(/[^0-9]/g,'')) || 0;
}

/* ─── STORAGE ─── */
const SK = 'mm_pro_v2', PK = 'mm_pin', GK = 'mm_gs_url', HK = 'mm_hide_bal';

let state = {
  transactions: [],
  budgets: [
    { name:'Makanan',   icon:'🍔', limit:1500000, color:'#f97316' },
    { name:'Transport', icon:'🚗', limit:500000,  color:'#3b82f6' },
    { name:'Belanja',   icon:'🛒', limit:800000,  color:'#ec4899' },
    { name:'Hiburan',   icon:'🎮', limit:300000,  color:'#a855f7' },
    { name:'Kesehatan', icon:'💊', limit:400000,  color:'#10b981' },
  ],
  goals: [
    { name:'Laptop Baru',   icon:'💻', target:15000000, current:9800000,  deadline:'Jun 2025', color:'#888' },
    { name:'Liburan',       icon:'🏖️', target:8000000,  current:3200000,  deadline:'Des 2025', color:'#aaa' },
    { name:'Dana Darurat',  icon:'🛡️', target:30000000, current:18500000, deadline:'Des 2025', color:'#ccc' },
  ]
};

const save = () => localStorage.setItem(SK, JSON.stringify(state));
const load = () => {
  const d = localStorage.getItem(SK);
  if(d) {
    const parsed = JSON.parse(d);
    if(parsed.transactions) {
      const seen = new Set();
      parsed.transactions = parsed.transactions.filter(t => {
        const key = t.id || (t.desc + '_' + t.date + '_' + t.amount);
        if(seen.has(key)) return false;
        seen.add(key); return true;
      });
    }
    state = {...state, ...parsed};
  }
};

/* ─── PIN ─── */
// ─── LOGIN ───────────────────────────────
const CRED_KEY = 'xdape_cred';
const CREDENTIALS = JSON.parse(localStorage.getItem(CRED_KEY) || '{"user":"xdape","pass":"P2x7eT2__"}');

// ─── EMAIL helper — map username ke email Firebase ───
function usernameToEmail(user) {
  // Kalau sudah format email pakai langsung, kalau tidak tambah domain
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

function saveChangePass() {
  const oldPass  = document.getElementById('pass-old').value;
  const newPass  = document.getElementById('pass-new').value;
  const confirm  = document.getElementById('pass-confirm').value;
  const errEl    = document.getElementById('pass-error');

  if(oldPass !== CREDENTIALS.pass) {
    errEl.textContent = 'Password lama salah'; return;
  }
  if(newPass.length < 4) {
    errEl.textContent = 'Password baru minimal 4 karakter'; return;
  }
  if(newPass !== confirm) {
    errEl.textContent = 'Konfirmasi password tidak cocok'; return;
  }

  CREDENTIALS.pass = newPass;
  localStorage.setItem(CRED_KEY, JSON.stringify(CREDENTIALS));
  document.getElementById('pass-overlay').classList.remove('open');
  showToast('✓ Password berhasil diubah');
}
const SESSION_KEY = 'xdape_session';

function initPin() {
  // Session dihandle Firebase onAuthStateChanged di index.html
  setTimeout(() => {
    const u = document.getElementById('login-user');
    if(u) u.focus();
  }, 100);
}

async function doLogin() {
  const userInput = (document.getElementById('login-user').value || '').trim();
  const pass      = (document.getElementById('login-pass').value || '');
  const errEl     = document.getElementById('login-error');
  const btn       = document.querySelector('.login-btn');

  if(!userInput || !pass) { errEl.textContent = 'Isi username dan password'; return; }
  errEl.textContent = '';
  btn.textContent   = 'Masuk...';
  btn.disabled      = true;

  try {
    const email = usernameToEmail(userInput);
    await window._fbSignIn(email, pass);
    // Sukses → onAuthStateChanged di index.html yang handle masuk app
  } catch(e) {
    console.error('Login error:', e.code, e.message);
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
  localStorage.removeItem(SESSION_KEY);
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

function _restoreApp() {
  document.getElementById('pin-screen').classList.remove('visible');
  document.getElementById('app').classList.add('visible');
}


/* ─── BALANCE VISIBILITY ─── */
// Selalu sembunyikan saldo saat pertama login
let balHidden = true;

function toggleBalance() {
  balHidden = !balHidden;
  applyBalVis();
}
function applyBalVis() {
  document.getElementById('bal-display').classList.toggle('hidden-val', balHidden);
  document.getElementById('eye-btn').textContent = balHidden ? '🙈' : '🐵';
  document.querySelectorAll('.bs-val').forEach(el => el.classList.toggle('hidden-val', balHidden));
  document.querySelectorAll('.tx-amt').forEach(el => el.classList.toggle('hidden-val', balHidden));
  const t = document.getElementById('toggle-hide');
  if(t) t.classList.toggle('on', balHidden);
}
function toggleHideDefault(el) {
  el.classList.toggle('on');
  balHidden = el.classList.contains('on');
  applyBalVis();
}

/* ─── BOOT ─── */
let mainChart, donutChart, trendChart;
let currentPeriod='week', currentFilter='all', currentRecapPeriod='week';
let txType='expense', txEmoji='🍔';

const EMOJIS = ['🍔','🚗','☕','🛒','🎮','📚','💊','✈️','🎁','💼','🏠','💰','🍕','🎵','💪','🌟','👗','⚽'];
const CAT_COLORS = {'🍔 Makanan':'#666','🚗 Transport':'#555','🛒 Belanja':'#777','💊 Kesehatan':'#444','🎮 Hiburan':'#888','📚 Pendidikan':'#666','🏠 Rumah':'#555','💼 Gaji':'#999','💸 Lainnya':'#444'};

function bootApp() {
  load();
  applyBalVis();
  const el = document.getElementById('gs-url');
  if(el) el.value = localStorage.getItem(GK)||'';
  initGsUrlDisplay();
  renderAll();
  initCharts();
  setupScriptTemplate();
  checkOffline();
  updateSyncUI();
  document.getElementById('toggle-hide').classList.add('on');
  window.addEventListener('online',  ()=>{ checkOffline(); autoSync(); });
  window.addEventListener('offline', ()=>  checkOffline());

  // Restore tab terakhir
  const lastScreen = localStorage.getItem('xdape_last_screen') || 'home';
  goScreen(lastScreen);

  // Detect timezone otomatis dari browser
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if(tz) localStorage.setItem('xdape_tz', tz);
  } catch(e) {}

  // Auto load dari Sheets saat buka app
  if(localStorage.getItem('mm_gs_url')) setTimeout(loadFromSheets, 500);
}

/* ─── NAV ─── */
function goScreen(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById('screen-'+name).classList.add('active');
  ['home','recap','history','budget','goals','settings'].forEach(n => {
    document.getElementById('snav-'+n)?.classList.toggle('active', n===name);
    document.getElementById('mnav-'+n)?.classList.toggle('active', n===name);
  });
  if(name==='recap')   { buildRecapSelectors(); renderRecap(); }
  if(name==='history') renderHistory();
  localStorage.setItem('xdape_last_screen', name);
  window.scrollTo(0,0);
}

/* ─── FORMAT ─── */
const fmt = n => {
  const abs = Math.abs(Number(n));
  const str = abs.toLocaleString('id-ID');
  return 'Rp ' + str;
};
const fmtShort = n => n>=1000000?'Rp '+(n/1000000).toFixed(1)+'jt':n>=1000?'Rp '+(n/1000).toFixed(0)+'rb':'Rp '+n;

/* ─── PERIOD ─── */
function getDateRange(period) {
  const now = new Date();
  if(period==='week')  { const d=new Date(now); d.setDate(d.getDate()-6); return {from:localDateStr(d), to:localDateStr(now)}; }
  if(period==='month') { return {from:now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-01', to:localDateStr(now)}; }
  if(period==='prev')  { const y=now.getMonth()===0?now.getFullYear()-1:now.getFullYear(), m=now.getMonth()===0?12:now.getMonth(); return {from:y+'-'+String(m).padStart(2,'0')+'-01', to:y+'-'+String(m).padStart(2,'0')+'-'+new Date(y,m,0).getDate()}; }
  // Format: 'ym:2026-03' = bulan spesifik
  if(period.startsWith('ym:')) { const [y,m]=period.slice(3).split('-'); return {from:y+'-'+m+'-01', to:y+'-'+m+'-'+new Date(parseInt(y),parseInt(m),0).getDate()}; }
  // Format: 'yr:2026' = tahun spesifik
  if(period.startsWith('yr:')) { const y=period.slice(3); return {from:y+'-01-01', to:y+'-12-31'}; }
  return null;
}
function filterByPeriod(txs, period) {
  if(period==='all') return txs;
  const r = getDateRange(period); if(!r) return txs;
  return txs.filter(t => t.date>=r.from && t.date<=r.to);
}
function setPeriod(el, period) {
  currentPeriod = period;
  document.querySelectorAll('.period-pill').forEach(p => p.classList.remove('active'));
  el.classList.add('active');
  renderBalance(); renderHomeTx();
}

/* ─── RENDER ─── */
function renderAll() { renderBalance(); renderHomeTx(); renderBudgets(); renderGoals(); renderHistory(); updateSyncUI(); }

function renderBalance() {
  const txs = filterByPeriod(state.transactions, currentPeriod);
  const inc = txs.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0);
  const exp = txs.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0);
  document.getElementById('bal-num').textContent = fmt(inc-exp);
  document.getElementById('total-inc').textContent = fmt(inc);
  document.getElementById('total-exp').textContent = fmt(exp);
  document.getElementById('pending-count').textContent = state.transactions.filter(t=>!t.synced).length;
  applyBalVis();
}

function txCard(t) {
  const id = t.id;
  return `<div class="tx-item" id="tx-${id}">
    <div class="tx-ico">${t.icon}</div>
    <div class="tx-meta">
      <div class="tx-name">${t.desc}</div>
      <div class="tx-sub">${fmtTanggal(t.date)} · ${t.cat}</div>
    </div>
    <div class="tx-right">
      <div class="tx-amt ${t.type==='income'?'plus':'minus'}">${t.type==='income'?'+':'-'} ${fmt(t.amount)}</div>
      <div class="tx-sync${t.synced?' ok':''}"></div>
    </div>
    <button class="tx-del-btn" onclick="event.stopPropagation();deleteTx('${id}')" title="Hapus">⋯</button>
  </div>`;
}

function deleteTx(id) {
  const tx = state.transactions.find(t => String(t.id) === String(id));
  if(!tx) return;
  // Dialog konfirmasi
  const old = document.getElementById('del-dialog');
  if(old) old.remove();
  const div = document.createElement('div');
  div.id = 'del-dialog';
  div.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:999;display:flex;align-items:center;justify-content:center;padding:20px;';
  div.innerHTML = `
    <div style="background:var(--surface);border-radius:20px;padding:28px 24px;width:100%;max-width:360px;border:1px solid var(--border);box-shadow:0 20px 60px rgba(0,0,0,.6);">
      <div style="text-align:center;font-size:17px;font-weight:700;color:var(--text);margin-bottom:6px;">Hapus Transaksi?</div>
      <div style="text-align:center;font-size:13px;color:var(--muted);margin-bottom:4px;">${tx.desc} · ${fmt(tx.amount)}</div>
      <div style="text-align:center;font-size:12px;color:var(--muted);margin-bottom:20px;opacity:.7;">Apakah Anda yakin ingin menghapus data ini?<br>Data yang dihapus tidak bisa dikembalikan.</div>
      <div style="display:flex;gap:10px;">
        <button onclick="document.getElementById('del-dialog').remove()"
          style="flex:1;padding:14px;border-radius:12px;border:1px solid var(--border);background:transparent;color:var(--muted);font-size:15px;cursor:pointer;">Batal</button>
        <button onclick="confirmDeleteTx('${id}')"
          style="flex:1;padding:14px;border-radius:12px;border:none;background:var(--red);color:#fff;font-size:15px;font-weight:700;cursor:pointer;">Hapus</button>
      </div>
    </div>`;
  document.body.appendChild(div);
}

async function formatSheet() {
  const url = localStorage.getItem(GK);
  if(!url) { showToast('URL Sheets belum diatur'); return; }
  showToast('Memformat sheet...');
  try {
    const res = await fetch(url, {
      method:'POST', mode:'no-cors',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ action:'format_sheet' })
    });
    showToast('✓ Sheet berhasil dirapikan!');
  } catch(e) {
    showToast('Gagal: ' + e.message);
  }
}

async function confirmDeleteTx(id) {
  state.transactions = state.transactions.filter(t => String(t.id) !== String(id));
  save();
  document.getElementById('del-dialog')?.remove();
  renderAll();
  showToast('Menghapus...');
  // Sync hapus ke Google Sheets
  const url = localStorage.getItem(GK);
  if(url && navigator.onLine) {
    try {
      await fetch(url, {
        method:'POST', mode:'no-cors',
        headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ action:'delete_transaction', id: String(id) })
      });
      showToast('Transaksi dihapus & tersinkron ✓');
    } catch(e) {
      showToast('Dihapus lokal — sync gagal');
    }
  } else {
    showToast('Dihapus — akan sync saat online');
  }
}

function renderHomeTx() {
  const txs = filterByPeriod(state.transactions, currentPeriod).slice(0,6);
  document.getElementById('home-tx').innerHTML = txs.length ? txs.map(txCard).join('') : '<div class="tx-empty">Belum ada transaksi</div>';
}

function renderHistory() {
  const q = (document.getElementById('search-input')?.value||'').toLowerCase();
  let txs = [...state.transactions];
  if(currentFilter==='income')  txs = txs.filter(t=>t.type==='income');
  if(currentFilter==='expense') txs = txs.filter(t=>t.type==='expense');
  if(currentFilter==='pending') txs = txs.filter(t=>!t.synced);
  if(q) txs = txs.filter(t=>t.desc.toLowerCase().includes(q)||t.cat.toLowerCase().includes(q));
  document.getElementById('history-tx').innerHTML = txs.length ? txs.map(txCard).join('') : '<div class="tx-empty">Tidak ada transaksi</div>';
}

function setFilter(el, f) {
  currentFilter = f;
  document.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
  el.classList.add('active');
  renderHistory();
}

/* ─── CHARTS ─── */
const chartBase = () => ({ responsive:true, plugins:{ legend:{ labels:{ color:'#cccccc', font:{size:12,family:'Arial'} } } } });

function initCharts() {
  const ctx = document.getElementById('main-chart').getContext('2d');
  const d = getChartData('week');
  mainChart = new Chart(ctx, {
    type:'bar',
    data:{ labels:d.labels, datasets:[
      { label:'Pemasukan',   data:d.inc, backgroundColor:'rgba(74,222,128,.7)',  borderRadius:4, borderSkipped:false, barPercentage:0.6, categoryPercentage:0.8 },
      { label:'Pengeluaran', data:d.exp, backgroundColor:'rgba(248,113,113,.7)', borderRadius:4, borderSkipped:false, barPercentage:0.6, categoryPercentage:0.8 }
    ]},
    options:{ ...chartBase(), scales:{
      y:{ display:false },
      x:{ grid:{display:false}, ticks:{ color:'#cccccc', font:{size:12} }, offset:false }
    }}
  });

  donutChart = new Chart(document.getElementById('donut-chart').getContext('2d'), {
    type:'doughnut',
    data:{ labels:[], datasets:[{ data:[], backgroundColor:[], borderWidth:0, hoverOffset:6 }] },
    options:{
      responsive: true,
      maintainAspectRatio: false,
      cutout:'68%',
      plugins:{ legend:{ position:'bottom', labels:{color:'#cccccc',font:{size:12,family:'Arial'},padding:14,boxWidth:10} } }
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
      x:{ grid:{display:false}, ticks:{color:'#cccccc',font:{size:11}}, offset:true }
    }}
  });
}

function getChartData(period) {
  const now = new Date();
  if(period==='week') {
    const labels=[],inc=[],exp=[];
    for(let i=6;i>=0;i--) {
      const d=new Date(now); d.setDate(d.getDate()-i);
      const ds=localDateStr(d);
      labels.push(['Min','Sen','Sel','Rab','Kam','Jum','Sab'][d.getDay()]);
      const dx=state.transactions.filter(t=>t.date===ds);
      inc.push(dx.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0));
      exp.push(dx.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0));
    }
    return {labels,inc,exp};
  }
  if(period==='month') {
    const labels=[],inc=[],exp=[];
    for(let i=29;i>=0;i--) {
      const d=new Date(now); d.setDate(d.getDate()-i);
      const ds=localDateStr(d);
      labels.push(i%4===0 ? ['Min','Sen','Sel','Rab','Kam','Jum','Sab'][d.getDay()] : '');
      const dx=state.transactions.filter(t=>t.date===ds);
      inc.push(dx.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0));
      exp.push(dx.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0));
    }
    return {labels,inc,exp};
  }
  const months=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  const inc=new Array(12).fill(0), exp=new Array(12).fill(0);
  state.transactions.forEach(t=>{ const m=parseInt(t.date.slice(5,7))-1; if(t.type==='income')inc[m]+=t.amount;else exp[m]+=t.amount; });
  return {labels:months,inc,exp};
}

function switchChartPeriod(el, p) {
  document.querySelectorAll('.chart-tab').forEach(t=>t.classList.remove('active'));
  el.classList.add('active');
  const d=getChartData(p);
  mainChart.data.labels=d.labels;
  mainChart.data.datasets[0].data=d.inc;
  mainChart.data.datasets[1].data=d.exp;
  mainChart.update();
}

/* ─── RECAP ─── */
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
    // Auto pilih bulan pertama (terbaru) dan langsung render
    const months = [...new Set(state.transactions.map(t=>t.date.slice(0,7)))].sort().reverse();
    if(months.length) { currentRecapPeriod = 'ym:' + months[0]; renderRecap(); }
  } else if(p === 'pilih-tahun') {
    buildRecapSelectors();
    // Auto pilih tahun terbaru dan langsung render
    const years = [...new Set(state.transactions.map(t=>t.date.slice(0,4)))].sort().reverse();
    if(years.length) { currentRecapPeriod = 'yr:' + years[0]; renderRecap(); }
  } else {
    renderRecap();
  }
}

function buildRecapSelectors() {
  const months = [...new Set(state.transactions.map(t=>t.date.slice(0,7)))].sort().reverse();
  const years  = [...new Set(state.transactions.map(t=>t.date.slice(0,4)))].sort().reverse();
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
      chip.innerHTML = '<span class="rc-chip-month">' + BULAN_PANJANG[parseInt(mo)] + '</span>';
      chip.addEventListener('click', function() {
        currentRecapPeriod = 'ym:' + m;
        buildRecapSelectors();
        renderRecap();
      });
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
      chip.addEventListener('click', function() {
        currentRecapPeriod = 'yr:' + y;
        buildRecapSelectors();
        renderRecap();
      });
      container.appendChild(chip);
    });
  }
}



function fmtTanggal(ds) {
  const [y,m,d] = ds.split('-');
  return `${parseInt(d)} ${BULAN_PENDEK[parseInt(m)]} ${y}`;
}

function renderRecap() {
  buildRecapSelectors();
  // Kalau mode pilih tapi belum ada value, auto pilih periode pertama
  if(currentRecapPeriod==='pilih-bulan' || currentRecapPeriod==='pilih-tahun') return;

  const txs = filterByPeriod(state.transactions, currentRecapPeriod);
  const inc = txs.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0);
  const exp = txs.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0);
  const sel = inc - exp;

  document.getElementById('recap-summary').innerHTML=`
    <div class="recap-box"><div class="recap-box-label">Pemasukan</div><div class="recap-box-val" style="color:var(--green)">${fmt(inc)}</div></div>
    <div class="recap-box"><div class="recap-box-label">Pengeluaran</div><div class="recap-box-val" style="color:var(--red)">${fmt(exp)}</div></div>
    <div class="recap-box"><div class="recap-box-label">Selisih</div><div class="recap-box-val" style="color:${sel>=0?'var(--green)':'var(--red)'}">${fmt(sel)}</div></div>
    <div class="recap-box"><div class="recap-box-label">Transaksi</div><div class="recap-box-val" style="color:var(--sub)">${txs.length}</div></div>
  `;

  // Donut chart kategori
  const catMap={};
  txs.filter(t=>t.type==='expense').forEach(t=>{ catMap[t.cat]=(catMap[t.cat]||0)+t.amount; });
  const cats=Object.keys(catMap).sort((a,b)=>catMap[b]-catMap[a]);
  const CAT_COLORS = {
    '🍔 Makanan':   '#f87171',
    '🚗 Transport': '#60a5fa',
    '🛒 Belanja':   '#a78bfa',
    '💊 Kesehatan': '#34d399',
    '🎮 Hiburan':   '#f97316',
    '📚 Pendidikan':'#facc15',
    '🏠 Rumah':     '#22d3ee',
    '💼 Gaji':      '#4ade80',
    '💸 Lainnya':   '#e879f9',
  };
  const COLS=['#f87171','#60a5fa','#a78bfa','#34d399','#f97316','#facc15','#22d3ee','#4ade80','#e879f9','#fb923c'];
  donutChart.data.labels=cats;
  donutChart.data.datasets[0].data=cats.map(c=>catMap[c]);
  donutChart.data.datasets[0].backgroundColor=cats.map((c,i)=>CAT_COLORS[c]||COLS[i%COLS.length]);
  donutChart.update();

  // Tren chart — label judul dinamis
  const r = getDateRange(currentRecapPeriod)||{from:'2020-01-01',to:localDateStr(new Date())};
  let tL=[],tI=[],tE=[];
  const from=new Date(r.from), to=new Date(r.to);
  const diffDays = (to-from)/86400000;

  let trendTitle = 'Tren Harian';
  if(currentRecapPeriod==='week') trendTitle = 'Tren Per Hari (7 Hari)';
  else if(currentRecapPeriod==='month') trendTitle = 'Tren Per Hari (Bulan Ini)';
  else if(currentRecapPeriod==='prev') trendTitle = 'Tren Per Hari (Bulan Lalu)';
  else if(currentRecapPeriod.startsWith('ym:')) {
    const [y,mo] = currentRecapPeriod.slice(3).split('-');
    trendTitle = 'Tren Harian — ' + BULAN_PANJANG[parseInt(mo)];
  }
  else if(currentRecapPeriod.startsWith('yr:')) trendTitle = 'Tren Per Bulan — ' + currentRecapPeriod.slice(3);
  const trendTitleEl = document.getElementById('trend-chart-title');
  if(trendTitleEl) trendTitleEl.textContent = trendTitle;

  if(currentRecapPeriod.startsWith('yr:') || diffDays > 60) {
    // Per bulan
    const mI=new Array(12).fill(0), mE=new Array(12).fill(0);
    txs.forEach(t=>{
      const m=parseInt(t.date.slice(5,7))-1;
      if(t.type==='income') mI[m]+=t.amount; else mE[m]+=t.amount;
    });
    tL=BULAN_PENDEK.slice(1); tI=mI; tE=mE;
  } else {
    // Per hari
    for(let d=new Date(from);d<=to;d.setDate(d.getDate()+1)) {
      const ds=localDateStr(d);
      const HARI=['Min','Sen','Sel','Rab','Kam','Jum','Sab'];
      tL.push(HARI[d.getDay()]+'/'+d.getDate());
      const dx=txs.filter(t=>t.date===ds);
      tI.push(dx.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0));
      tE.push(dx.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0));
    }
  }
  trendChart.data.labels=tL;
  trendChart.data.datasets[0].data=tE;
  trendChart.data.datasets[1].data=tI;
  trendChart.update();

  // Tabel detail — selalu tampilkan bulan ini saja
  const now2 = new Date();
  const ymNow = now2.getFullYear() + '-' + String(now2.getMonth()+1).padStart(2,'0');
  const txsMonth = state.transactions.filter(t => t.date.slice(0,7) === ymNow);
  const tbodyHtml = txsMonth.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(t =>
    '<tr>'
    + '<td style="color:var(--muted);font-size:11px;">' + fmtTanggal(t.date) + '</td>'
    + '<td style="font-size:13px;">' + t.desc + '</td>'
    + '<td style="font-size:10px;color:var(--muted);">' + t.cat + '</td>'
    + '<td style="font-family:monospace;font-size:12px;text-align:right;color:' + (t.type==='income'?'var(--green)':'var(--red)') + ';">'
    + (t.type==='income'?'+':'-') + ' ' + fmt(t.amount)
    + '</td></tr>'
  ).join('');

  document.getElementById('recap-tbody').innerHTML = tbodyHtml ||
    '<tr><td colspan="4" style="text-align:center;color:var(--muted);padding:24px;">Tidak ada transaksi bulan ini</td></tr>';
}

/* ─── BUDGET ─── */
function renderBudgets() {
  const ym = localDateStr(new Date()).slice(0,7);
  document.getElementById('budget-list').innerHTML = state.budgets.map(b => {
    const spent = state.transactions.filter(t=>t.type==='expense'&&t.cat.includes(b.name)&&t.date.startsWith(ym)).reduce((s,t)=>s+t.amount,0);
    const pct = Math.min(100, Math.round(spent/b.limit*100));
    const warn = pct >= 80;
    return `<div class="budget-item">
      <div class="budget-row">
        <div class="budget-name">${b.icon} ${b.name}</div>
        <div>
          <div class="budget-pct" style="color:${warn?'var(--red)':'var(--sub)'}">${pct}%</div>
          <div class="budget-nums">${fmt(spent)} / ${fmt(b.limit)}</div>
        </div>
      </div>
      <div class="budget-track"><div class="budget-fill" style="width:${pct}%;background:${warn?'var(--red)':b.color}"></div></div>
    </div>`;
  }).join('');
}

/* ─── GOALS ─── */
function renderGoals() {
  const el = document.getElementById('goals-list');
  if(!state.goals.length) {
    el.innerHTML = '<div style="text-align:center;color:var(--muted);padding:40px 0;font-size:13px;">Belum ada tabungan. Tambah dulu!</div>';
    return;
  }
  el.innerHTML = state.goals.map((g, i) => {
    const pct = Math.min(100, Math.round(g.current/g.target*100));
    return `<div class="card" style="margin-bottom:12px;">
      <div class="goal-row">
        <div class="goal-info">
          <span style="font-size:22px;">${g.icon}</span>
          <div>
            <div class="goal-name">${g.name}</div>
            <div class="goal-dead">${g.deadline}</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <div class="goal-pct">${pct}%</div>
          <button class="goal-del-btn" onclick="event.stopPropagation();deleteGoal(${i})" title="Hapus tabungan">⋯</button>
        </div>
      </div>
      <div class="goal-track" style="margin:10px 0 6px;">
        <div class="goal-fill" style="width:${pct}%;background:var(--sub)"></div>
      </div>
      <div class="goal-vals" style="margin-bottom:12px;">
        <span>${fmt(g.current)}</span>
        <span style="color:var(--muted)">${fmt(g.target)}</span>
      </div>
      <div style="display:flex;gap:8px;">
        <button class="goal-deposit" onclick="depositGoal(${i})">+ Setor Dana</button>
        <button class="goal-deposit" onclick="withdrawGoal(${i})" style="color:var(--red);">- Tarik Dana</button>
      </div>
    </div>`;
  }).join('');
}

function deleteGoal(i) {
  const g = state.goals[i];
  const old = document.getElementById('del-dialog');
  if(old) old.remove();
  const div = document.createElement('div');
  div.id = 'del-dialog';
  div.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:999;display:flex;align-items:center;justify-content:center;padding:20px;';
  div.innerHTML = `
    <div style="background:var(--surface);border-radius:20px;padding:28px 24px;width:100%;max-width:360px;border:1px solid var(--border);box-shadow:0 20px 60px rgba(0,0,0,.6);">
      <div style="text-align:center;font-size:17px;font-weight:700;color:var(--text);margin-bottom:6px;">Hapus Tabungan?</div>
      <div style="text-align:center;font-size:13px;color:var(--muted);margin-bottom:4px;">${g.icon} ${g.name}</div>
      <div style="text-align:center;font-size:12px;color:var(--muted);margin-bottom:20px;opacity:.7;">Apakah Anda yakin ingin menghapus data ini?<br>Data yang dihapus tidak bisa dikembalikan.</div>
      <div style="display:flex;gap:10px;">
        <button onclick="document.getElementById('del-dialog').remove()"
          style="flex:1;padding:14px;border-radius:12px;border:1px solid var(--border);background:transparent;color:var(--muted);font-size:15px;cursor:pointer;">Batal</button>
        <button onclick="confirmDeleteGoal(${i})"
          style="flex:1;padding:14px;border-radius:12px;border:none;background:var(--red);color:#fff;font-size:15px;font-weight:700;cursor:pointer;">Hapus</button>
      </div>
    </div>`;
  document.body.appendChild(div);
}

function confirmDeleteGoal(i) {
  state.goals.splice(i, 1);
  save();
  document.getElementById('del-dialog')?.remove();
  renderGoals();
  syncGoalsToSheets();
  showToast('Tabungan dihapus');
}

function depositGoal(i) { openGoalMoneyDialog(i, true); }
function withdrawGoal(i) { openGoalMoneyDialog(i, false); }

function openGoalMoneyDialog(i, isDeposit) {
  const g     = state.goals[i];
  const label = isDeposit ? 'Setor Dana ke' : 'Tarik Dana dari';
  const color = isDeposit ? 'var(--green)' : 'var(--red)';

  // Buat dialog overlay
  const old = document.getElementById('money-dialog');
  if(old) old.remove();

  const div = document.createElement('div');
  div.id = 'money-dialog';
  div.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:999;display:flex;align-items:center;justify-content:center;padding:20px;';
  div.innerHTML = `
    <div style="background:var(--surface);border-radius:20px;padding:28px 24px;width:100%;max-width:360px;border:1px solid var(--border);box-shadow:0 20px 60px rgba(0,0,0,.6);">
      <div style="text-align:center;font-size:13px;color:var(--muted);margin-bottom:4px;">${label}</div>
      <div style="text-align:center;font-size:17px;font-weight:700;color:var(--text);margin-bottom:16px;">${g.name}</div>
      <input id="money-inp" type="text" inputmode="numeric"
        placeholder="0"
        oninput="fmtInput(this)"
        style="width:100%;box-sizing:border-box;background:var(--bg);border:1.5px solid var(--border);border-radius:12px;padding:14px 16px;font-size:24px;font-weight:700;color:${color};text-align:right;outline:none;"/>
      <div style="margin-top:6px;font-size:12px;color:var(--muted);text-align:right;">Rp</div>
      <div style="display:flex;gap:10px;margin-top:16px;">
        <button onclick="document.getElementById('money-dialog').remove()"
          style="flex:1;padding:14px;border-radius:12px;border:1px solid var(--border);background:transparent;color:var(--muted);font-size:15px;cursor:pointer;">Batal</button>
        <button onclick="confirmGoalMoney(${i},${isDeposit})"
          style="flex:2;padding:14px;border-radius:12px;border:none;background:${color};color:#fff;font-size:15px;font-weight:700;cursor:pointer;">${isDeposit ? 'Setor' : 'Tarik'}</button>
      </div>
    </div>`;
  document.body.appendChild(div);
  setTimeout(()=>document.getElementById('money-inp').focus(), 100);
}

function confirmGoalMoney(i, isDeposit) {
  const n = getRaw('money-inp');
  if(!n || n <= 0) { showToast('Masukkan jumlah yang valid'); return; }
  const g = state.goals[i];
  if(!isDeposit && n > g.current) { showToast('Dana tidak cukup'); return; }
  if(isDeposit) state.goals[i].current += n;
  else          state.goals[i].current -= n;
  document.getElementById('money-dialog').remove();
  save(); renderGoals(); syncGoalsToSheets();
  showToast((isDeposit?'Setor ':'Tarik ') + fmt(n) + (isDeposit?' ke ':' dari ') + g.name);
}

/* ─── GOAL MODAL ─── */
let goalEmoji = '💰';
const GOAL_EMOJIS = ['💰','💻','🏖️','🚗','🏠','📱','✈️','🛡️','🎓','💍','🏋️','🎮','📷','🎸','🐶','👶'];

function openGoalModal() {
  goalEmoji = '💰';
  buildGoalEmojiRow();
  document.getElementById('goal-name').value    = '';
  document.getElementById('goal-target').value  = '';
  document.getElementById('goal-current').value = '';
  document.getElementById('goal-deadline').value= '';
  document.getElementById('goal-overlay').classList.add('open');
  setTimeout(()=>document.getElementById('goal-name').focus(), 300);
}

function buildGoalEmojiRow() {
  document.getElementById('goal-emoji-row').innerHTML = GOAL_EMOJIS.map(e =>
    `<div class="emoji-btn${e===goalEmoji?' on':''}" onclick="selectGoalEmoji(this,'${e}')">${e}</div>`
  ).join('');
}

function selectGoalEmoji(el, e) {
  goalEmoji = e;
  document.querySelectorAll('#goal-emoji-row .emoji-btn').forEach(b=>b.classList.remove('on'));
  el.classList.add('on');
}

function saveGoal() {
  const name     = document.getElementById('goal-name').value.trim();
  const target   = getRaw('goal-target');
  const current  = getRaw('goal-current');
  const deadline = document.getElementById('goal-deadline').value.trim();
  if(!name)            { showToast('Masukkan nama tabungan'); return; }
  if(!target||target<=0){ showToast('Masukkan target yang valid'); return; }
  if(!deadline)        { showToast('Masukkan deadline'); return; }
  state.goals.push({ name, icon:goalEmoji, target, current, deadline, color:'#888' });
  save();
  document.getElementById('goal-overlay').classList.remove('open');
  renderGoals(); syncGoalsToSheets();
  showToast('Tabungan "'+name+'" ditambahkan');
}

/* ─── MODAL ─── */
/* ─── KALKULATOR ─── */
function formatAmountInput(el) {
  const num = fmtInput(el);
  document.getElementById('tx-amount').value = num;
}

function openModal() {
  const inp = document.getElementById('tx-amount-input');
  if(inp) { inp.value = ''; inp.focus(); }
  document.getElementById('tx-amount').value = '';
  document.getElementById('tx-desc').value = '';
  setTxType('expense');
  document.getElementById('tx-overlay').classList.add('open');
  setTimeout(()=>{ if(inp) inp.focus(); }, 300);
}
function closeOverlay(e,id) { if(e.target===document.getElementById(id)) document.getElementById(id).classList.remove('open'); }

function setTxType(t) {
  txType=t;
  document.getElementById('tb-exp').classList.toggle('on', t==='expense');
  document.getElementById('tb-inc').classList.toggle('on', t==='income');
}



async function saveTx() {
  const amount = getRaw('tx-amount-input');
  const desc   = document.getElementById('tx-desc').value.trim();
  const cat    = document.getElementById('tx-cat').value;
  const icon   = cat.split(' ')[0] || '💸';
  const txDateVal = document.getElementById('tx-date').value;
  if(!amount||amount<=0) { showToast('Masukkan jumlah yang valid'); return; }
  if(!desc)              { showToast('Masukkan keterangan'); return; }
  if(!txDateVal)         { showToast('Pilih tanggal transaksi'); return; }
  const now = new Date();
  const txDate = txDateVal;
  const tx = { id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(),
    type:txType, desc, cat, icon, amount,
    date: txDate,
    time:now.toTimeString().slice(0,5), synced:false };
  state.transactions.unshift(tx);
  save();
  document.getElementById('tx-overlay').classList.remove('open');
  const inp = document.getElementById('tx-amount-input');
  if(inp) inp.value = '';
  document.getElementById('tx-amount').value = '';
  document.getElementById('tx-desc').value = '';
  document.getElementById('tx-date').value = '';
  renderAll();
  showToast('Disimpan' + (navigator.onLine ? ' — menyinkron...' : ' — sync saat online'));
  if(navigator.onLine) await syncSingleTx(tx);
}

/* ─── SYNC ─── */
function initGsUrlDisplay() {
  const saved = localStorage.getItem(GK) || '';
  const txt = document.getElementById('gs-url-text');
  if(txt) txt.textContent = saved ? saved : 'Belum diatur';
}

function editGsUrl() {
  const saved = localStorage.getItem(GK) || '';
  document.getElementById('gs-url').value = saved;
  document.getElementById('gs-url-display').style.display = 'none';
  document.getElementById('gs-url-edit').style.display = 'block';
  document.getElementById('gs-url').focus();
}

function confirmGsUrl() {
  const val = document.getElementById('gs-url').value.trim();
  if(!val) { showToast('URL tidak boleh kosong'); return; }
  if(!val.startsWith('https://')) { showToast('URL tidak valid'); return; }
  localStorage.setItem(GK, val);
  document.getElementById('gs-url-text').textContent = val;
  document.getElementById('gs-url-display').style.display = 'flex';
  document.getElementById('gs-url-edit').style.display = 'none';
  showToast('✓ URL disimpan');
}

function cancelGsUrl() {
  document.getElementById('gs-url-display').style.display = 'flex';
  document.getElementById('gs-url-edit').style.display = 'none';
}

function saveGsUrl() { localStorage.setItem(GK, document.getElementById('gs-url').value.trim()); }

async function syncSingleTx(tx) {
  const url = localStorage.getItem(GK); if(!url) return;
  try {
    const res = await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain'},
      body:JSON.stringify({action:'add_transaction',id:tx.id,type:tx.type,desc:tx.desc,cat:tx.cat,icon:tx.icon,amount:tx.amount,date:tx.date,time:tx.time})});
    const data = await res.json();
    if(data.status==='ok'||data.status==='duplicate') { markSynced(tx.id); showToast('↑ Tersinkron ke Google Sheet'); }
  } catch(e) {}
}

async function manualSync() {
  const url = localStorage.getItem(GK);
  if(!url) { showToast('Belum ada URL Script di Pengaturan'); return; }
  if(!navigator.onLine) { showToast('Tidak ada koneksi'); return; }
  const pending = state.transactions.filter(t=>!t.synced);
  if(!pending.length) { showToast('Semua data sudah tersinkron'); return; }
  showToast('Menyinkronkan '+pending.length+' data...');
  updateSyncUI('syncing');
  let ok=0;
  for(const tx of pending) {
    try {
      const res = await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain'},
        body:JSON.stringify({action:'add_transaction',id:tx.id,type:tx.type,desc:tx.desc,cat:tx.cat,icon:tx.icon,amount:tx.amount,date:tx.date,time:tx.time})});
      const d = await res.json();
      if(d.status==='ok'||d.status==='duplicate'){markSynced(tx.id);ok++;}
    } catch(e){}
  }
  save(); renderAll(); updateSyncUI(ok===pending.length?'online':'offline');
  showToast(ok>0?`${ok} data berhasil disinkron`:'Sync gagal, cek URL Script');
}

function markSynced(id) { const tx=state.transactions.find(t=>t.id===id); if(tx){tx.synced=true;save();} }
async function autoSync() { if(state.transactions.filter(t=>!t.synced).length>0) await manualSync(); }

// ─── LOAD DATA DARI SHEETS ───────────────────
function dedupTransaksi(txs) {
  const seen = new Set();
  return txs.filter(t => {
    // Pakai ID jika ada, fallback ke desc+date+amount
    const key = t.id || (t.desc + '_' + t.date + '_' + t.amount);
    if(seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function loadFromSheets() {
  const url = localStorage.getItem(GK);
  if(!url||!navigator.onLine) return;
  showToast('☁️ Memuat data dari Sheets...');
  updateSyncUI('syncing');
  try {
    const res  = await fetch(url+'?action=get_all');
    const data = await res.json();

    if(Array.isArray(data.transactions)) {
      // Sheets = sumber utama, hapus duplikat otomatis
      const sheetIds = new Set(data.transactions.map(t => t.id).filter(Boolean));
      const localOnly = state.transactions.filter(t => !t.synced && !sheetIds.has(t.id));
      const merged = [...data.transactions, ...localOnly];
      state.transactions = dedupTransaksi(merged).sort((a,b) => b.date.localeCompare(a.date));
    }
    if(Array.isArray(data.goals)   && data.goals.length > 0)   state.goals   = data.goals;
    if(Array.isArray(data.budgets) && data.budgets.length > 0) state.budgets = data.budgets;

    save(); renderAll(); updateSyncUI('online');
    showToast('✓ Data dimuat dari Sheets');
  } catch(e) {
    showToast('Gagal memuat dari Sheets');
    updateSyncUI('offline');
  }
}

async function syncGoalsToSheets() {
  const url = localStorage.getItem(GK); if(!url) return;
  try {
    await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain'},
      body:JSON.stringify({action:'save_all_goals', goals:state.goals})});
  } catch(e){}
}

async function syncBudgetsToSheets() {
  const url = localStorage.getItem(GK); if(!url) return;
  try {
    await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain'},
      body:JSON.stringify({action:'save_all_budgets', budgets:state.budgets})});
  } catch(e){}
}

async function testConnection() {
  const url = localStorage.getItem(GK);
  if(!url) { showToast('Belum ada URL'); return; }
  showToast('Mengecek koneksi...');
  try {
    const res  = await fetch(url+'?action=get_transactions');
    if(res.ok) showToast('✓ Koneksi berhasil!');
    else showToast('Gagal: status '+res.status);
  } catch(e) { showToast('Gagal: '+e.message); }
}

function updateSyncUI(status) {
  const pending = state.transactions.filter(t=>!t.synced).length;
  const dot   = document.getElementById('sidebar-sync-dot');
  const label = document.getElementById('sidebar-sync-label');
  if(!navigator.onLine)    { dot?.setAttribute('class','sync-dot offline'); if(label) label.textContent='Offline'; }
  else if(status==='syncing') { dot?.setAttribute('class','sync-dot syncing'); if(label) label.textContent='Sinkronisasi...'; }
  else                     { dot?.setAttribute('class','sync-dot'); if(label) label.textContent=pending>0?`${pending} pending`:'Tersinkron'; }
  const banner = document.getElementById('sync-banner');
  if(banner) {
    banner.classList.toggle('hidden', !(pending>0&&navigator.onLine));
    document.getElementById('sync-banner-txt').textContent=`${pending} data belum tersinkron ke Google Sheet.`;
  }
  const pl = document.getElementById('pending-sync-label');
  if(pl) pl.textContent = pending>0?`${pending} data belum tersinkron`:'Semua data sudah tersinkron';
  document.getElementById('pending-count').textContent = pending;
}

function checkOffline() {
  document.getElementById('offline-bar').classList.toggle('show', !navigator.onLine);
  updateSyncUI();
}

/* ─── SCRIPT TEMPLATE ─── */
const SCRIPT = `function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var months = ['Januari','Februari','Maret','April','Mei','Juni',
      'Juli','Agustus','September','Oktober','November','Desember'];

    // Parse tanggal dari string yyyy-mm-dd
    var parts = data.date.split('-');
    var tgl = parts[2];
    var bln = parts[1];
    var thn = parts[0].slice(-2);
    var tanggal = tgl + '-' + bln + '-' + thn;
    var monthIndex = parseInt(parts[1]) - 1;

    var name = months[monthIndex] + ' ' + thn;
    var sheet = ss.getSheetByName(name);

    if (!sheet) {
      sheet = ss.insertSheet(name);
      var headers = ['ID','Tanggal','Waktu','Tipe','Keterangan','Kategori','Jumlah'];
      sheet.appendRow(headers);
      var hRange = sheet.getRange(1, 1, 1, headers.length);
      hRange.setFontWeight('bold');
      hRange.setBackground('#FFC300');
      hRange.setFontColor('#000000');
      hRange.setHorizontalAlignment('center');
      sheet.setFrozenRows(1);
      sheet.setColumnWidth(1, 160);
      sheet.setColumnWidth(2, 100);
      sheet.setColumnWidth(3, 70);
      sheet.setColumnWidth(4, 90);
      sheet.setColumnWidth(5, 180);
      sheet.setColumnWidth(6, 130);
      sheet.setColumnWidth(7, 120);
    }

    // Cek duplikat berdasarkan ID
    var lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      var ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
      for (var i = 0; i < ids.length; i++) {
        if (String(ids[i][0]) === String(data.id)) {
          return ContentService
            .createTextOutput(JSON.stringify({status:'duplicate'}))
            .setMimeType(ContentService.MimeType.JSON);
        }
      }
    }

    // Tambah baris baru
    var newRow = lastRow + 1;
    sheet.appendRow([
      data.id, tanggal, data.time,
      data.type, data.desc, data.cat, data.amount
    ]);

    // Warna baris: hijau = income, merah muda = expense
    var rowColor = data.type === 'income' ? '#E8F5E9' : '#FFEBEE';
    sheet.getRange(newRow, 1, 1, 7).setBackground(rowColor);

    // Format jumlah Rupiah + bold
    sheet.getRange(newRow, 7).setNumberFormat('"Rp "#,##0');
    sheet.getRange(newRow, 7).setFontWeight('bold');

    return ContentService
      .createTextOutput(JSON.stringify({status:'ok'}))
      .setMimeType(ContentService.MimeType.JSON);
  } catch(err) {
    return ContentService
      .createTextOutput(JSON.stringify({error:err.message}))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;

function setupScriptTemplate() { const el=document.getElementById('script-template'); if(el) el.textContent=SCRIPT; }
function copyScript() { navigator.clipboard.writeText(SCRIPT).then(()=>showToast('Script disalin')).catch(()=>showToast('Gagal menyalin')); }

/* ─── CSV ─── */
function exportCSV() {
  const rows=[['ID','Tanggal','Waktu','Tipe','Keterangan','Kategori','Ikon','Jumlah','Synced']];
  state.transactions.forEach(t=>rows.push([t.id,t.date,t.time,t.type,t.desc,t.cat,t.icon,t.amount,t.synced?'ya':'tidak']));
  const a=document.createElement('a');
  a.href='data:text/csv;charset=utf-8,'+encodeURIComponent(rows.map(r=>r.join(',')).join('\n'));
  a.download='mymoney-'+new Date().toISOString().slice(0,10)+'.csv';
  a.click();
  showToast('CSV berhasil diunduh');
}

function clearData() {
  if(!confirm('Hapus semua data? Tidak bisa dikembalikan.')) return;
  state.transactions=[];
  save(); renderAll();
  showToast('Semua data dihapus');
}

/* ─── TOAST ─── */
let _t;
function showToast(msg) {
  const el=document.getElementById('toast-el');
  el.textContent=msg; el.classList.add('show');
  clearTimeout(_t); _t=setTimeout(()=>el.classList.remove('show'),2600);
}

/* ─── INIT ─── */
initPin();
