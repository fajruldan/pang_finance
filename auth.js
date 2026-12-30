(() => {
    const USER_CACHE = 'xdape_user';

    async function api(path, method, body, ms) {
      let res;
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), ms || 20000);
      try {
        res = await fetch('/api/' + path, {
          method: method || 'GET',
          credentials: 'same-origin',
          cache: 'no-store',
          signal: ctl.signal,
          headers: body ? { 'Content-Type': 'application/json' } : undefined,
          body: body ? JSON.stringify(body) : undefined
        });
      } catch (e) {
        const err = new Error(navigator.onLine ? 'Server belum menjawab' : 'Tidak ada koneksi internet');
        err.code = 'network-error';
        throw err;
      } finally {
        clearTimeout(timer);
      }
      let data = null;
      try { data = await res.json(); } catch (e) {}
      if (!res.ok) {
        const err = new Error((data && data.message) || 'Terjadi kesalahan (kode ' + res.status + ')');
        err.code = (data && data.code) || 'server-error';
        err.status = res.status;
        err.noBody = !data;
        // sesi berakhir (mis. password diganti di perangkat lain) -> kembali ke halaman login
        if (res.status === 401 && window._userId && path !== 'login' && path !== 'register' && path !== 'me') { cacheUser(null); handleAuthChange(null); }
        throw err;
      }
      return data;
    }

    function cacheUser(u) {
      try { u ? localStorage.setItem(USER_CACHE, JSON.stringify(u)) : localStorage.removeItem(USER_CACHE); } catch (e) {}
    }
    function cachedUser() {
      try { return JSON.parse(localStorage.getItem(USER_CACHE) || 'null'); } catch (e) { return null; }
    }

    // ── Logout otomatis kalau 7 hari tidak dipakai ──
    // "Dipakai" = halaman dibuka, disentuh, diklik, digulir, atau diketik. Sinkron otomatis di latar tidak dihitung,
    // jadi tab yang ditinggal terbuka tetap ikut keluar. Server menerapkan batas yang sama lewat cookie (api/_lib/session.js).
    const IDLE_MS = 7 * 24 * 60 * 60 * 1000;
    const RENEW_MS = 60 * 60 * 1000;                       // selama dipakai, sesi di server diperpanjang tiap ±1 jam
    const LAST_ACTIVE = 'xdape_last_active';
    let _lastTouch = 0, _renewAt = 0;

    function idleExpired() {
      try {
        const last = Number(localStorage.getItem(LAST_ACTIVE));
        return last > 0 && Date.now() - last > IDLE_MS;
      } catch (e) { return false; }
    }
    function touchActive() {
      _lastTouch = Date.now();
      try { localStorage.setItem(LAST_ACTIVE, String(_lastTouch)); } catch (e) {}
    }
    function idleNotice() {
      const el = document.getElementById('login-error');
      if (el) el.textContent = 'Anda keluar otomatis karena 7 hari tidak dipakai. Silakan masuk lagi.';
    }
    // true = sudah kedaluwarsa dan sedang dikeluarkan
    function checkIdle() {
      if (!window._userId || !idleExpired()) return false;
      if (typeof doLogout === 'function') doLogout(); else window._authLogout();
      idleNotice();
      return true;
    }
    async function renewSession() {
      _renewAt = Date.now() + 60000;                       // kalau gagal, coba lagi paling cepat 1 menit kemudian
      try {
        const d = await api('me');
        _renewAt = Date.now() + RENEW_MS;
        if (window._userId) cacheUser(d.user);
      } catch (e) {
        if (e.status === 401 && window._userId) { cacheUser(null); handleAuthChange(null); }
      }
    }
    function onActivity() {
      if (!window._userId) return;
      const now = Date.now();
      if (now - _lastTouch < 60000) return;                // cukup dicatat sekali per menit
      if (checkIdle()) return;                             // dicek DULU, baru dicatat sebagai pemakaian
      touchActive();
      if (now >= _renewAt && navigator.onLine) renewSession();
    }
    ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(ev => window.addEventListener(ev, onActivity, { passive: true, capture: true }));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) onActivity(); });
    setInterval(checkIdle, 60000);

    let _logoutP = Promise.resolve();
    window._authLogin = async (username, password) => {
      await _logoutP;                                      // jawaban logout yang terlambat akan menghapus cookie login yang baru
      const d = await api('login', 'POST', { username, password });
      try { localStorage.removeItem(LOGOUT_PENDING); } catch (e) {}   // kalau tertinggal, halaman berikutnya malah dikeluarkan lagi
      cacheUser(d.user);
      handleAuthChange(d.user);
      return d.user;
    };
    // Daftar dengan kode undangan: akun dibuat lalu langsung masuk.
    window._authRegister = async (code, username, password) => {
      await _logoutP;
      const d = await api('register', 'POST', { code, username, password });
      try { localStorage.removeItem(LOGOUT_PENDING); } catch (e) {}
      cacheUser(d.user);
      handleAuthChange(d.user);
      return d.user;
    };
    // Link undangan: https://.../#kode=ABCD-EFGH. Bagian setelah # tidak pernah dikirim ke server.
    const _inv = /^#kode=([0-9A-Za-z-]{8,12})$/.exec(location.hash);
    if (_inv) {
      window._inviteCode = _inv[1].toUpperCase();
      try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {}
    }
    // Halaman login tampil SEGERA; permintaan logout ke server berjalan di latar belakang.
    // Kalau gagal karena offline, ditandai dan diulang saat aplikasi dibuka lagi.
    const LOGOUT_PENDING = 'xdape_logout_pending';
    window._authLogout = () => {
      cacheUser(null);
      try { localStorage.setItem(LOGOUT_PENDING, '1'); } catch (e) {}
      handleAuthChange(null);
      sendLogout();
    };
    function sendLogout() {
      _logoutP = api('logout', 'POST', {}, 8000).then(() => { try { localStorage.removeItem(LOGOUT_PENDING); } catch (e) {} })
        .catch(e => { if (!(e && e.code === 'network-error')) { try { localStorage.removeItem(LOGOUT_PENDING); } catch (x) {} } });
    }
    // ── Form masuk dan form daftar memakai kotak yang sama ──
    const $ = (id) => document.getElementById(id);
    window.setLoginMode = (daftar) => {
      const f = $('login-form');
      f.classList.toggle('daftar', daftar);
      $('login-title').textContent = daftar ? 'Buat akun dengan kode undangan' : 'Silakan masuk untuk melanjutkan';
      $('login-go').textContent = daftar ? 'Daftar' : 'Masuk';
      $('login-swap').textContent = daftar ? 'Sudah punya akun? Masuk' : 'Punya kode undangan? Daftar';
      $('login-user').placeholder = daftar ? 'Contoh: budi.santoso' : 'Username';
      $('login-pass').placeholder = daftar ? 'Minimal 10 karakter' : 'Password';
      $('login-pass').autocomplete = daftar ? 'new-password' : 'current-password';
      $('login-error').textContent = '';
      $('login-pass').value = $('login-pass2').value = '';
      if (daftar && window._inviteCode) { $('login-code').value = window._inviteCode; window._inviteCode = null; }
    };
    window.swapLogin = () => window.setLoginMode(!$('login-form').classList.contains('daftar'));
    window.loginSubmit = () => ($('login-form').classList.contains('daftar') ? doRegister() : doLogin());
    let _regBusy = false;
    async function doRegister() {
      if (_regBusy) return;
      const code = $('login-code').value.trim(), user = $('login-user').value.trim().toLowerCase();
      const pass = $('login-pass').value, err = $('login-error'), btn = $('login-go');
      err.textContent = !code ? 'Isi kode undangan'
        : !/^[a-z0-9][a-z0-9._-]{2,31}$/.test(user) ? 'Username 3–32 karakter: huruf kecil, angka, titik, strip, atau garis bawah'
        : pass.length < 10 ? 'Password minimal 10 karakter'
        : pass !== $('login-pass2').value ? 'Ulangan password tidak sama' : '';
      if (err.textContent) return;
      _regBusy = true;
      btn.classList.add('loading'); btn.disabled = true;
      btn.innerHTML = '<span class="btn-spin" aria-hidden="true"></span><span>Membuat akun…</span>';
      let ok = false;
      try { await window._authRegister(code, user, pass); ok = true; }
      catch (e) { err.textContent = e.message || 'Server bermasalah, coba lagi'; }
      setTimeout(() => {
        _regBusy = false;
        btn.classList.remove('loading'); btn.disabled = false; btn.textContent = 'Daftar';
        if (ok) { $('login-code').value = ''; window.setLoginMode(false); }
      }, ok ? 900 : 0);
    }
    // ganti username dan/atau password dalam satu permintaan
    window._authChangeAccount = async ({ currentPassword, username, newPassword }) => {
      const d = await api('change-password', 'POST', { currentPassword, username, newPassword });
      if (d && d.user) { window._userName = d.user.username; cacheUser(d.user); }
      return d;
    };

    // data per-user di database (OpenAI API key)
    window._authApi = api;   // dipakai app.js untuk log aktivitas
    window._userGetDoc = async () => (await api('user-doc')).doc;
    window._userSetDoc = async (data) => (await api('user-doc', 'PUT', { data })).doc;

    // ── Helper: tampilkan auth transition overlay ──
    function showAuthTransition({ text = '', success = false, warning = false } = {}) {
      const el = document.getElementById('auth-transition');
      const txt = document.getElementById('auth-trans-text');
      txt.textContent = text;
      el.classList.toggle('success', success);
      el.classList.toggle('warning', warning);
      void el.offsetWidth;   // supaya animasi mulai dari awal tiap kali muncul
      el.classList.add('show');
    }
    function hideAuthTransition() {
      document.getElementById('auth-transition').classList.remove('show', 'success', 'warning');
    }
    // expose ke app.js (buat doLogout)
    window._showAuthTransition = showAuthTransition;
    window._hideAuthTransition = hideAuthTransition;

    function masukApp(user, opts = {}) {
      // WAJIB set _userId dulu sebelum bootApp
      window._userId   = user.id;
      window._userName = user.username;
      const pin = document.getElementById('pin-screen');
      const app = document.getElementById('app');
      const isFirstLoad = opts.firstLoad === true;

      // Fade out pin-screen
      pin.classList.remove('visible');

      // Reset inline style kalau ada sisa dari sebelumnya
      app.style.display = '';

      const showAppNow = () => {
        // Pastikan #app visible & jalankan zoom-in animation
        app.classList.remove('zooming-out');
        app.classList.add('visible');
        // restart zoom-in
        app.classList.remove('zooming-in');
        void app.offsetWidth;
        app.classList.add('zooming-in');

        // Sembunyikan pin-screen sepenuhnya setelah animasi
        setTimeout(() => {
          if (!pin.classList.contains('visible')) pin.style.display = 'none';
        }, 600);

        if (!window._appBooted) {
          window._appBooted = true;
          if (typeof bootApp === 'function') {
            bootApp();
          } else {
            window.addEventListener('load', () => { if(typeof bootApp === 'function') bootApp(); });
          }
        }
      };

      if (isFirstLoad) {
        // Auto-login (refresh halaman) — langsung tampilkan app tanpa welcome screen
        showAppNow();
      } else {
        // Login manual — tampilkan welcome + checkmark, baru fade ke app
        const username = user.username || '';
        showAuthTransition({ text: `Selamat datang, ${username}`, success: true });

        // Tunggu animasi centang selesai (±1 detik) + jeda sebentar, baru masuk ke app
        setTimeout(() => {
          showAppNow();
          // overlay fade out bareng app fade in (agak sedikit telat biar smooth)
          setTimeout(() => hideAuthTransition(), 100);
        }, 1700);
      }
    }

    function handleAuthChange(user) {
      const loading = document.getElementById('loading-screen');
      const isInitial = !window._authInitialized;
      window._authInitialized = true;

      setTimeout(() => {
        loading.classList.add('hide');
        setTimeout(() => loading.style.display = 'none', 400);

        if (user) {
          touchActive();
          _renewAt = Date.now() + RENEW_MS;                // baru saja login / dicek ke server
          localStorage.setItem('xdape_session', '1');
          // initial load = auto-login (tanpa welcome screen yg mengganggu refresh)
          masukApp(user, { firstLoad: isInitial });
        } else {
          localStorage.removeItem('xdape_session');
          if (window._endData) window._endData();          // data akun ini tidak boleh ikut ke akun berikutnya
          window._appBooted = false;
          window._userId    = null;
          window._userName  = null;
          const pin = document.getElementById('pin-screen');
          const app = document.getElementById('app');

          // PENTING: reset inline display:none yang mungkin dipasang masukApp()
          pin.style.display = '';
          pin.classList.toggle('quick', !isInitial);
          // Tampilkan pin-screen dengan staggered entrance
          requestAnimationFrame(() => {
            void pin.offsetWidth;
            pin.classList.add('visible');
          });
          // Setelah staggered selesai, hide app sepenuhnya
          setTimeout(() => {
            app.classList.remove('visible', 'zooming-in', 'zooming-out');
          }, 700);

          if (window._inviteCode) window.setLoginMode(true);
          setTimeout(() => {
            const el = document.getElementById('login-user');
            const isMobile = window.innerWidth < 900 || ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
            if(el && !isMobile) el.focus();
          }, 800);
        }
      }, isInitial ? 250 : 0);   // dulu selalu 2 detik
    }

    // Saat halaman dibuka: cek sesi di server. Kalau server/jaringan bermasalah, pakai sesi terakhir
    // supaya app tetap bisa dipakai (data tersimpan di perangkat); kalau sesi ditolak (401) -> halaman login.
    async function start() {
      if (localStorage.getItem(LOGOUT_PENDING)) {          // logout terakhir belum sampai ke server
        cacheUser(null);
        sendLogout();                                      // di latar: halaman login tidak perlu menunggu
        handleAuthChange(null);
        return;
      }
      const cached = cachedUser();
      if (cached && idleExpired()) {                       // 7 hari tidak dibuka: jangan tampilkan data sama sekali
        try {                                              // sama seperti logout biasa: salinan API key di perangkat dibuang
          window._userId = cached.id;
          if (!getPending().includes('openaiKey')) localField.set('openaiKey', '');
        } catch (e) {}
        window._userId = null;
        window._authLogout();
        idleNotice();
        return;
      }
      if (cached) {
        // Sudah pernah login di perangkat ini: buka app langsung, sesi dicek di latar belakang.
        handleAuthChange(cached);
        try {
          const d = await api('me');
          cacheUser(d.user);
        } catch (e) {
          if (e.status === 401) { cacheUser(null); handleAuthChange(null); }   // sesi ditolak -> halaman login
          // jaringan/server bermasalah: tetap pakai sesi terakhir (mode offline)
        }
        return;
      }
      let user = null, why = '';
      const note = document.getElementById('loading-note');
      const slow = setTimeout(() => { if (note) note.textContent = 'Server sedang disiapkan, tunggu sebentar…'; }, 3000);
      for (let i = 0; i < 2; i++) {                        // paling lama ±16 detik, lalu halaman login
        try {
          const d = await api('me', 'GET', null, 8000);
          user = d.user; why = '';
          cacheUser(user);
          break;
        } catch (e) {
          why = e.status === 401 ? '' : (e.message || 'Server bermasalah');
          if (e.status === 401) { cacheUser(null); break; }
          if (!navigator.onLine) break;
        }
      }
      clearTimeout(slow);
      if (note) note.textContent = '';
      if (why) { const el = document.getElementById('login-error'); if (el) el.textContent = why + '. Coba masuk lagi.'; }
      handleAuthChange(user);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  })();
