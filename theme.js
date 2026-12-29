/* Tampilan: 12 warna, terang/gelap, gaya ikon, dan bentuk menu bawah. Dijalankan sebelum halaman digambar (anti kedip).
   Rumus warnanya sama dengan Tema.java di aplikasi Android. Pilihan disimpan per perangkat. */
window.XT = (function () {
  var NAMA = ['Biru', 'Hijau', 'Toska', 'Ungu', 'Jingga', 'Merah muda', 'Kopi', 'Netral', 'Aurora', 'Senja', 'Samudra', 'Beri'];
  var WARNA = [['#1f66e0'], ['#14804a'], ['#0b7a78'], ['#6b4fcb'], ['#b4500b'], ['#c22f6e'], ['#7a5232'], ['#3c4654'],
    ['#14804a', '#1f66e0'], ['#b4500b', '#c22f6e'], ['#0b7a78', '#2c5fd6'], ['#6b4fcb', '#c22f6e']];
  var IKON = ['Vibrant', 'Pastel', 'Senja', 'Laut', 'Ikut warna tema'];
  var BAR = [['Penuh', 'menempel di bawah'], ['Melayang', 'tombol tambah terpisah'], ['Kapsul', 'tombol tambah di tengah']];
  var root = document.documentElement;

  function mix(x, y, r) {
    var s = '#';
    for (var i = 1; i < 7; i += 2) {
      var p = parseInt(x.substr(i, 2), 16), q = parseInt(y.substr(i, 2), 16);
      s += ('0' + Math.round(p + (q - p) * r).toString(16)).slice(-2);
    }
    return s;
  }
  // satu susunan warna lengkap; merah dan hijau transaksi tidak ikut warna tema
  function set(k, dark) {
    var w = WARNA[k], a = w[0], b = w[1] || a, h = k === 1, t = { a: a, b: b }, sub;
    if (dark) {
      t.bg = '#000000'; t.green = '#4fdc94'; t.red = '#ff8a7c'; t.amber = '#ffc857';
      if (k < 2) {
        t.text = h ? '#eefaf2' : '#eff6ff'; t.sub = h ? '#a7c4b3' : '#a9bdd3'; t.border = h ? '#16291e' : '#1a2838';
        t.hero = h ? '#0a2015' : '#0b1a2e'; t.raised = h ? '#10291c' : '#14243a'; t.field = h ? '#0e1f16' : '#101c2c';
        t.card = h ? '#122e20' : '#13233a'; t.surface = h ? '#0b1410' : '#0c1116'; t.off = h ? '#53695d' : '#556477';
        t.a2 = t.b2 = h ? '#1d5e3b' : '#1f4c8f'; t.link = h ? '#7fdca6' : '#84b8ff';
      } else {
        t.text = '#f3f7fb'; t.sub = '#b3bdc9'; t.border = '#26303b'; t.off = '#5d6876';
        t.hero = mix(a, '#000000', .8); t.raised = mix(a, '#0a0d12', .82); t.field = mix(a, '#0a0d12', .88);
        t.card = mix(a, '#0a0d12', .74); t.surface = mix(a, '#0a0d12', .94);
        t.a2 = mix(a, '#000000', .45); t.b2 = mix(b, '#000000', .45); t.link = mix(a, '#ffffff', .5);
      }
    } else {
      t.bg = t.card = t.surface = '#ffffff'; t.green = '#127a45'; t.red = '#cc3325'; t.amber = '#8a5a00';
      if (k < 2) {
        t.text = h ? '#0c2e1e' : '#0e2a47'; t.sub = h ? '#456354' : '#4a6480'; t.border = h ? '#e0ede5' : '#e6eef7';
        t.hero = h ? '#dbf2e3' : '#ddecff'; t.raised = h ? '#e4f4ea' : '#e8f2ff'; t.field = h ? '#f0f8f3' : '#f1f6fc'; t.off = h ? '#a3b5ab' : '#a6b4c4';
        t.a2 = t.b2 = h ? '#86d3a5' : '#8dbeff'; t.link = h ? '#0f7041' : '#1b5ccb';
      } else {
        sub = mix(a, '#4b5866', .75);
        t.text = mix(a, '#081420', .78); t.sub = sub; t.border = mix(a, '#ffffff', .86); t.off = mix(sub, '#ffffff', .5);
        t.hero = mix(a, '#ffffff', .84); t.raised = mix(a, '#ffffff', .9); t.field = mix(a, '#ffffff', .94);
        t.a2 = mix(a, '#ffffff', .5); t.b2 = mix(b, '#ffffff', .5); t.link = a;
      }
    }
    return t;
  }
  function num(key, n) {
    var v = 0;
    try { v = parseInt(localStorage.getItem(key), 10) || 0; } catch (e) {}
    return v >= 0 && v < n ? v : 0;
  }
  function pref() { try { return localStorage.getItem('xdape_theme') || 'auto'; } catch (e) { return 'auto'; } }
  function isDark(p) { return p === 'dark' || p !== 'light' && !(window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches); }
  function saved() { return { warna: num('xdape_warna', 12), ikon: num('xdape_ikon', 5), bar: num('xdape_bar', 3), mode: pref() }; }
  function paint(o) {
    var dark = isDark(o.mode), t = set(o.warna, dark), st = root.style;
    for (var k in t) st.setProperty('--' + k, t[k]);
    root.setAttribute('data-theme', dark ? 'dark' : 'light');
    root.setAttribute('data-ikon', o.ikon);
    root.setAttribute('data-bar', o.bar);
    root.toggleAttribute('data-campur', o.warna > 7);
    bar();
    return dark ? 'dark' : 'light';
  }
  // warna bilah status HP: menyatu dengan bagian atas halaman yang sedang dibuka
  function bar() {
    var m = document.getElementById('meta-theme-color');
    if (m) m.setAttribute('content', root.style.getPropertyValue(root.getAttribute('data-scr') === 'home' ? '--hero' : '--bg'));
  }
  paint(saved());
  return { NAMA: NAMA, WARNA: WARNA, IKON: IKON, BAR: BAR, mix: mix, set: set, isDark: isDark, saved: saved, paint: paint, bar: bar };
})();
