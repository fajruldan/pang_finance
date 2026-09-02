let txList = [];
let budgetList = [];
let goalsList = [];
let recurList = [];
let gsUrl = localStorage.getItem('xdape_gs_url') || '';
let currentReceiptUrl = '';
let editTxId = null;
let txTypeState = 'expense';
let isBalanceHidden = localStorage.getItem('xdape_hide_balance') === 'true';

async function bootApp() {
  document.body.classList.add('app-ready');
  gsUrl = localStorage.getItem('xdape_gs_url') || '';
  
  if(gsUrl) {
    document.getElementById('gs-url-text').textContent = gsUrl;
  }
  
  // Update setting username
  if(window._fbEmail) {
    document.getElementById('settings-username').textContent = window._fbEmail;
  }

  // Load local data
  try {
    txList = JSON.parse(localStorage.getItem('xdape_tx')) || [];
    budgetList = JSON.parse(localStorage.getItem('xdape_budgets')) || [];
    goalsList = JSON.parse(localStorage.getItem('xdape_goals')) || [];
    recurList = JSON.parse(localStorage.getItem('xdape_recur')) || [];
  } catch(e) {
    console.error('Gagal parse local storage', e);
  }

  if (isBalanceHidden) {
    document.getElementById('toggle-hide').classList.add('on');
    toggleBalance(true);
  }

  goScreen('home');
  renderAll();
  
  // Coba sinkronisasi di background jika ada koneksi
  if (navigator.onLine && gsUrl) {
    syncBackground();
  }
}

async function doLogin() {
  const user = document.getElementById('login-user').value;
  const pass = document.getElementById('login-pass').value;
  const err = document.getElementById('login-error');
  const btn = document.querySelector('.login-btn');
  
  if (!user || !pass) {
    err.textContent = 'Harap isi username dan password';
    document.querySelector('.login-form').classList.add('shake');
    setTimeout(() => document.querySelector('.login-form').classList.remove('shake'), 500);
    return;
  }

  btn.classList.add('loading');
  err.textContent = '';
  
  try {
    const email = user.includes('@') ? user : `${user}@x-dape.app`;
    await window._fbSignIn(email, pass);
    // Note: onAuthStateChanged di index.html akan memanggil masukApp()
  } catch (error) {
    btn.classList.remove('loading');
    err.textContent = 'Kredensial salah. Coba lagi.';
    document.querySelector('.login-form').classList.add('shake');
    setTimeout(() => document.querySelector('.login-form').classList.remove('shake'), 500);
  }
}

async function doLogout() {
  if (confirm('Yakin ingin keluar dari aplikasi?')) {
    if(window._showAuthTransition) window._showAuthTransition({ text: 'Keluar sesi...', warning: true });
    
    document.getElementById('app').classList.add('zooming-out');
    
    setTimeout(async () => {
      await window._fbSignOut();
      // index.html onAuthStateChanged will handle hiding app and showing pin screen
    }, 600);
  }
}

async function fetchGAS(payload) {
  if (!gsUrl) throw new Error('URL Google Apps Script belum diatur');
  const res = await fetch(gsUrl, {
    method: 'POST',
    mode: 'no-cors', // Pakai no-cors karena GAS doPost redirect
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify(payload)
  });
  // Note: dengan no-cors, respons tidak bisa di-JSON-kan (opaque response). 
  // Untuk return payload JSON utuh dari GAS, idealnya App Script diset 'Access-Control-Allow-Origin'.
  // Namun pendekatan termudah untuk PWA ini adalah kita berasumsi sukses atau kita fetch via GET untuk konfirmasi.
  // Tapi untuk kebutuhan upload receipt, saya akan menggunakan pendekatan form fetch biasa yang valid
  
  const rawRes = await fetch(gsUrl, { method: 'POST', body: JSON.stringify(payload) });
  return rawRes.json();
}

function formatRp(angka) {
  return 'Rp ' + Number(angka || 0).toLocaleString('id-ID');
}

function showToast(msg) {
  const el = document.getElementById('toast-el');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 3000);
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 6);
}

function goScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById('screen-' + id).classList.add('active');
  
  document.querySelectorAll('.sidebar-item').forEach(i => i.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
  
  if (document.getElementById('snav-' + id)) document.getElementById('snav-' + id).classList.add('active');
  if (document.getElementById('mnav-' + id)) document.getElementById('mnav-' + id).classList.add('active');
  
  closeDrawer();
  
  if (id === 'home') renderHome();
  if (id === 'recap') renderRecap();
  if (id === 'history') renderHistory();
  if (id === 'budget') renderBudgets();
  if (id === 'goals') renderGoals();
  if (id === 'recurring') renderRecurring();
}

function openDrawer() {
  document.getElementById('app-sidebar').classList.add('open');
  document.getElementById('drawer-backdrop').classList.add('open');
}

function closeDrawer() {
  document.getElementById('app-sidebar').classList.remove('open');
  document.getElementById('drawer-backdrop').classList.remove('open');
}

function openModal() {
  editTxId = null;
  currentReceiptUrl = '';
  document.getElementById('tx-amount-input').value = '';
  document.getElementById('tx-amount').value = '';
  document.getElementById('tx-desc').value = '';
  document.getElementById('tx-date').value = new Date().toISOString().split('T')[0];
  document.getElementById('modal-title-tx').textContent = 'Transaksi Baru';
  setTxType('expense');
  removeTxReceipt();
  document.getElementById('tx-overlay').classList.add('open');
}

function closeEditMode() {
  editTxId = null;
  currentReceiptUrl = '';
}

function closeOverlay(e, id) {
  if(e.target.id === id) {
    document.getElementById(id).classList.remove('open');
  }
}

function handleTxReceiptFile(input) {
  if (!input.files || input.files.length === 0) return;
  const file = input.files[0];
  
  // Sembunyikan label, munculkan loading text
  document.getElementById('tx-receipt-label-wrap').style.display = 'none';
  document.getElementById('tx-receipt-uploading').style.display = 'flex';
  document.getElementById('tx-receipt-preview').style.display = 'none';

  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      // Kompresi agar aman dikirim via payload Apps Script
      const canvas = document.createElement('canvas');
      const MAX_WIDTH = 800;
      const MAX_HEIGHT = 800;
      let width = img.width;
      let height = img.height;

      if (width > height) {
        if (width > MAX_WIDTH) { height *= MAX_WIDTH / width; width = MAX_WIDTH; }
      } else {
        if (height > MAX_HEIGHT) { width *= MAX_HEIGHT / height; height = MAX_HEIGHT; }
      }
      
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);

      // Kualitas 70% JPEG
      const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
      const base64Data = dataUrl.split(',')[1];
      
      uploadReceiptToDrive(base64Data, file.name, 'image/jpeg');
    }
    img.src = e.target.result;
  }
  reader.readAsDataURL(file);
}

async function uploadReceiptToDrive(base64, filename, mimeType) {
  try {
    const payload = {
      action: 'upload_receipt',
      base64: base64,
      filename: filename,
      mimeType: mimeType
    };
    
    // Harus memanggil GAS dengan body JSON valid
    const res = await fetch(gsUrl, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    
    const result = await res.json();
    document.getElementById('tx-receipt-uploading').style.display = 'none';
    
    if (result.status === 'ok') {
      currentReceiptUrl = result.url;
      document.getElementById('tx-receipt-preview').style.display = 'block';
      document.getElementById('tx-receipt-img').src = result.url;
      showToast('📸 Foto struk berhasil diunggah!');
    } else {
      showToast('Gagal mengunggah foto: ' + result.pesan);
      removeTxReceipt();
    }
  } catch (err) {
    document.getElementById('tx-receipt-uploading').style.display = 'none';
    showToast('Error upload: ' + err.message);
    removeTxReceipt();
  }
}

function removeTxReceipt() {
  currentReceiptUrl = '';
  document.getElementById('tx-receipt-preview').style.display = 'none';
  document.getElementById('tx-receipt-label-wrap').style.display = 'inline-flex';
  document.getElementById('tx-receipt-file').value = '';
}

function setTxType(type) {
  txTypeState = type;
  document.getElementById('tb-exp').classList.toggle('on', type === 'expense');
  document.getElementById('tb-inc').classList.toggle('on', type === 'income');
}

function formatAmountInput(el) {
  let val = el.value.replace(/[^0-9]/g, '');
  document.getElementById('tx-amount').value = val;
  el.value = val ? Number(val).toLocaleString('id-ID') : '';
}

async function saveTx() {
  const amt = document.getElementById('tx-amount').value;
  const desc = document.getElementById('tx-desc').value;
  const cat = document.getElementById('tx-cat').value;
  const dt = document.getElementById('tx-date').value;
  
  if (!amt || !desc || !dt) return showToast('Mohon lengkapi data!');
  
  const tx = {
    id: editTxId || generateId(),
    date: dt,
    time: new Date().toTimeString().slice(0,5),
    type: txTypeState,
    desc: desc,
    cat: cat,
    amount: Number(amt),
    receipt: currentReceiptUrl,
    synced: false // Tandai butuh sinkronisasi
  };

  if (editTxId) {
    const idx = txList.findIndex(x => x.id === editTxId);
    if(idx > -1) txList[idx] = tx;
  } else {
    txList.push(tx);
  }

  // Simpan ke local
  localStorage.setItem('xdape_tx', JSON.stringify(txList));
  
  document.getElementById('tx-overlay').classList.remove('open');
  showToast(editTxId ? 'Transaksi diperbarui!' : 'Transaksi ditambahkan!');
  
  renderAll();
  
  // Lempar background sync
  syncBackground();
}

function openEditTx(id) {
  const tx = txList.find(x => x.id === id);
  if(!tx) return;
  
  editTxId = id;
  setTxType(tx.type);
  document.getElementById('tx-desc').value = tx.desc;
  document.getElementById('tx-cat').value = tx.cat;
  document.getElementById('tx-amount').value = tx.amount;
  document.getElementById('tx-amount-input').value = tx.amount.toLocaleString('id-ID');
  document.getElementById('tx-date').value = tx.date;
  
  // Set Receipt
  if(tx.receipt) {
    currentReceiptUrl = tx.receipt;
    document.getElementById('tx-receipt-label-wrap').style.display = 'none';
    document.getElementById('tx-receipt-preview').style.display = 'block';
    document.getElementById('tx-receipt-img').src = tx.receipt;
  } else {
    removeTxReceipt();
  }
  
  document.getElementById('modal-title-tx').textContent = 'Edit Transaksi';
  document.getElementById('tx-overlay').classList.add('open');
}

function deleteTx(id, ev) {
  ev.stopPropagation();
  if(!confirm('Hapus transaksi ini?')) return;
  
  txList = txList.filter(x => x.id !== id);
  localStorage.setItem('xdape_tx', JSON.stringify(txList));
  showToast('Transaksi dihapus');
  renderAll();
  syncBackground();
}

function renderAll() {
  renderHome();
  renderHistory();
}

function toggleBalance(forceHide) {
  isBalanceHidden = forceHide !== undefined ? forceHide : !isBalanceHidden;
  localStorage.setItem('xdape_hide_balance', isBalanceHidden);
  
  const b = document.getElementById('bal-display');
  const ie = document.getElementById('total-inc');
  const ex = document.getElementById('total-exp');
  const eb = document.getElementById('eye-btn');
  
  if(isBalanceHidden) {
    b.classList.add('hidden-val');
    ie.classList.add('hidden-val');
    ex.classList.add('hidden-val');
    eb.textContent = '○'; // mata tertutup
  } else {
    b.classList.remove('hidden-val');
    ie.classList.remove('hidden-val');
    ex.classList.remove('hidden-val');
    eb.textContent = '●'; // mata terbuka
  }
}

function setPeriod(el, period) {
  document.querySelectorAll('.period-pill').forEach(p => p.classList.remove('active'));
  el.classList.add('active');
  renderHome(period);
}

function renderHome(period = 'all') {
  let inc = 0, exp = 0;
  let filtered = txList.sort((a,b) => new Date(b.date) - new Date(a.date));
  
  // Filter by period
  const now = new Date();
  if (period === 'month') {
    filtered = filtered.filter(x => new Date(x.date).getMonth() === now.getMonth() && new Date(x.date).getFullYear() === now.getFullYear());
  } else if (period === 'week') {
    const lastWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    filtered = filtered.filter(x => new Date(x.date) >= lastWeek);
  } else if (period === 'prev') {
    const prevMonth = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
    const prevYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
    filtered = filtered.filter(x => new Date(x.date).getMonth() === prevMonth && new Date(x.date).getFullYear() === prevYear);
  }

  filtered.forEach(t => {
    if(t.type === 'income') inc += t.amount;
    else exp += t.amount;
  });

  document.getElementById('bal-num').textContent = formatRp(inc - exp);
  document.getElementById('total-inc').textContent = formatRp(inc);
  document.getElementById('total-exp').textContent = formatRp(exp);
  
  const unSyncCount = txList.filter(t => !t.synced).length;
  document.getElementById('pending-count').textContent = unSyncCount;
  
  // Indikator sync
  if(unSyncCount > 0) {
    document.getElementById('sidebar-sync-dot').className = 'sync-dot offline';
    document.getElementById('sidebar-sync-label').textContent = `${unSyncCount} Pending`;
    document.getElementById('sync-banner').classList.remove('hidden');
    document.getElementById('sync-banner-txt').textContent = `${unSyncCount} data menunggu sinkronisasi.`;
  } else {
    document.getElementById('sidebar-sync-dot').className = 'sync-dot';
    document.getElementById('sidebar-sync-label').textContent = `Tersinkron`;
    document.getElementById('sync-banner').classList.add('hidden');
  }

  // Render recent 5 transactions
  const listEl = document.getElementById('home-tx');
  listEl.innerHTML = '';
  
  const recent = txList.sort((a,b) => new Date(b.date) - new Date(a.date)).slice(0, 5);
  if (recent.length === 0) {
    listEl.innerHTML = '<div class="tx-empty">Belum ada transaksi</div>';
  } else {
    recent.forEach(tx => listEl.appendChild(createTxElement(tx)));
  }
}

function createTxElement(tx) {
  const el = document.createElement('div');
  el.className = 'tx-item';
  el.onclick = () => openEditTx(tx.id);
  
  const iconMap = {'🍔':'🍔','☕':'☕','🛵':'🛵','🛒':'🛒','💊':'💊','🎮':'🎮','📱':'📱','📚':'📚','🏠':'🏠','💰':'💰','💼':'💼','💸':'💸'};
  const defaultIcon = tx.type === 'income' ? '💵' : '💸';
  const icon = Object.keys(iconMap).find(k => tx.cat.includes(k)) || defaultIcon;

  // Cek apakah punya struk (tampilkan badge 📸)
  const receiptBadge = tx.receipt ? '<span class="tx-receipt-badge" title="Ada foto struk">📸</span>' : '';
  
  el.innerHTML = `
    <div class="tx-ico">${icon}</div>
    <div class="tx-meta">
      <div class="tx-name">${tx.desc} ${receiptBadge}</div>
      <div class="tx-sub">${tx.date} • ${tx.cat.replace(/^[^\w\s]+ /,'')}</div>
    </div>
    <div class="tx-right">
      <div class="tx-amt ${tx.type === 'income' ? 'plus' : 'minus'}">
        ${tx.type === 'income' ? '+' : '-'}${formatRp(tx.amount)}
      </div>
      <div class="tx-sync ${tx.synced ? 'ok' : ''}">${tx.synced ? '✓' : '⟳ pending'}</div>
    </div>
    <button class="tx-del-btn" onclick="deleteTx('${tx.id}', event)">✕</button>
  `;
  return el;
}

function renderHistory() {
  const listEl = document.getElementById('history-tx');
  listEl.innerHTML = '';
  
  let sorted = [...txList].sort((a,b) => new Date(b.date) - new Date(a.date));
  const query = document.getElementById('search-input')?.value.toLowerCase() || '';
  
  if (query) {
    sorted = sorted.filter(t => t.desc.toLowerCase().includes(query) || t.cat.toLowerCase().includes(query));
  }
  
  if (sorted.length === 0) {
    listEl.innerHTML = '<div class="tx-empty">Tidak ada transaksi ditemukan</div>';
    return;
  }
  
  sorted.forEach(tx => listEl.appendChild(createTxElement(tx)));
}

async function syncBackground() {
  if (!gsUrl || !navigator.onLine) return;
  
  const pendingTx = txList.filter(t => !t.synced);
  if (pendingTx.length === 0) return;

  try {
    // Sinkronisasi sederhana: looping satu per satu. 
    // Di skenario nyata disarankan batch insert untuk performa.
    for (let tx of pendingTx) {
      await fetch(gsUrl, {
        method: 'POST',
        body: JSON.stringify({ action: 'add_transaction', ...tx })
      });
      tx.synced = true;
    }
    localStorage.setItem('xdape_tx', JSON.stringify(txList));
    renderAll();
  } catch (err) {
    console.error("Gagal sinkron di background", err);
  }
}

async function manualSync() {
  const icon = document.getElementById('mob-sync-icon');
  if(icon) icon.style.animation = 'btn-spin 1s linear infinite';
  
  try {
    await syncBackground();
    showToast('Sinkronisasi selesai!');
  } catch (err) {
    showToast('Gagal terhubung ke server');
  } finally {
    if(icon) icon.style.animation = 'none';
  }
}

function editGsUrl() {
  document.getElementById('gs-url-display').style.display = 'none';
  document.getElementById('gs-url-edit').style.display = 'block';
  document.getElementById('gs-url').value = gsUrl;
}
function confirmGsUrl() {
  const val = document.getElementById('gs-url').value;
  gsUrl = val;
  localStorage.setItem('xdape_gs_url', val);
  document.getElementById('gs-url-text').textContent = val || 'Belum diatur';
  cancelGsUrl();
  showToast('URL Google Scripts tersimpan!');
}
function cancelGsUrl() {
  document.getElementById('gs-url-display').style.display = 'flex';
  document.getElementById('gs-url-edit').style.display = 'none';
}

function saveGeminiKey() {
  const key = document.getElementById('gemini-key-input').value;
  localStorage.setItem('xdape_gemini_key', key);
  showToast('API Key Gemini Disimpan!');
}

function openScanModal() {
  document.getElementById('scan-overlay').classList.add('open');
  document.getElementById('scan-result-area').style.display = 'none';
  document.getElementById('scan-preview').style.display = 'none';
  document.getElementById('scan-analyze-btn').style.display = 'none';
  document.getElementById('scan-upload-area').style.display = 'flex';
}

function handleScanFile(input) {
  if (!input.files || input.files.length === 0) return;
  const file = input.files[0];
  const reader = new FileReader();
  
  reader.onload = e => {
    document.getElementById('scan-upload-area').style.display = 'none';
    const preview = document.getElementById('scan-preview');
    preview.src = e.target.result;
    preview.style.display = 'block';
    document.getElementById('scan-analyze-btn').style.display = 'block';
  };
  reader.readAsDataURL(file);
}

// Simulasi AI Scan (Karena keterbatasan fetch API external di sandbox, 
// ini berfungsi sebagai stub yang bisa diaktifkan sesuai endpoint gemini)
async function analyzeScanImage() {
  const btn = document.getElementById('scan-analyze-btn');
  btn.textContent = '⏳ Menganalisis...';
  btn.disabled = true;
  
  // Simulasi delay AI Processing
  setTimeout(() => {
    btn.style.display = 'none';
    document.getElementById('scan-result-area').style.display = 'block';
    
    // Auto-fill dari AI
    document.getElementById('scan-result-desc').value = "Belanja Swalayan";
    document.getElementById('scan-result-amount').value = "150.000";
    document.getElementById('scan-result-notes').value = "Terditeksi total 150k";
    
    btn.textContent = '🔍 Analisis dengan AI';
    btn.disabled = false;
  }, 2000);
}

function saveScanTx() {
  const amt = document.getElementById('scan-result-amount').value.replace(/[^0-9]/g, '');
  const desc = document.getElementById('scan-result-desc').value;
  if(!amt || !desc) return showToast('Data AI tidak lengkap');
  
  const tx = {
    id: generateId(),
    date: document.getElementById('scan-result-date').value || new Date().toISOString().split('T')[0],
    time: new Date().toTimeString().slice(0,5),
    type: document.getElementById('scan-result-type').value,
    desc: desc,
    cat: document.getElementById('scan-result-cat').value,
    amount: Number(amt),
    receipt: document.getElementById('scan-preview').src, // Simpan sbg base64 lokal sementara (ideal: upload dlu)
    synced: false
  };
  txList.push(tx);
  localStorage.setItem('xdape_tx', JSON.stringify(txList));
  
  document.getElementById('scan-overlay').classList.remove('open');
  showToast('Transaksi hasil scan disimpan!');
  renderAll();
  syncBackground();
}

function setScanTxType(type) {
  document.getElementById('scan-result-type').value = type;
  document.getElementById('scan-type-exp').classList.toggle('on', type === 'expense');
  document.getElementById('scan-type-inc').classList.toggle('on', type === 'income');
}

window.addEventListener('load', () => {
  if (localStorage.getItem('xdape_session') === '1' && !window._appBooted) {
    // Dipanggil via auth state di index.html, tapi ini sbg safety
  }
});
