/* Terapkan tema sebelum halaman digambar (anti kedip). Pilihan: auto | light | dark */
(function(){
  var pref = 'auto';
  try { pref = localStorage.getItem('xdape_theme') || 'auto'; } catch(e){}
  var light = pref === 'light' ||
    (pref === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches);
  document.documentElement.setAttribute('data-theme', light ? 'light' : 'dark');
  var m = document.getElementById('meta-theme-color');
  if (m) m.setAttribute('content', light ? '#f5f5f4' : '#0a0a0a');
})();
