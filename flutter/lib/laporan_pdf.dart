import 'dart:math';
import 'dart:typed_data';

import 'cats.dart';
import 'fmt.dart';
import 'l.dart';
import 'pdf.dart';
import 'store.dart';
import 'tx.dart';

/// Laporan PDF. Tata letaknya sama dengan versi HP di situs (buildReportPDF di app.js): kalau di sana berubah, samakan di sini.
class LaporanPdf {
  static const _W = 420, _H = 595;
  static const M = 24.0, CW = _W - M * 2, BAWAH = _H - 30.0;
  static const INK = 0x111827, SUB = 0x4b5563, RULE = 0xa3abb8, SOFT = 0xf8f9fb, NAVY = 0x1a1a2e, GREEN = 0x15803d, RED = 0xb91c1c, BLUE = 0x1d4ed8, IN = 0x22c55e, OUT = 0xef4444;
  static const _cad = [0xf87171, 0xfb923c, 0xfacc15, 0x34d399, 0xf472b6, 0x38bdf8, 0x6366f1, 0xa78bfa, 0xe879f9];
  final doc = Pdf(_W, _H);
  double y = M;

  static Uint8List buat(List<Tx> l, String label, String dari, String sampai, String user, bool ringkas, bool daftar) => susun(l, label, dari, sampai, user, ringkas, daftar).tulis();
  static Pdf susun(List<Tx> l, String label, String dari, String sampai, String user, bool ringkas, bool daftar) { final r = LaporanPdf(); r._isi(l, label, dari, sampai, user, ringkas, daftar); return r.doc; }

  /// Huruf bawaan PDF tidak mengenal emoji: dibuang supaya tidak jadi karakter acak.
  static String polos(String s) {
    final b = StringBuffer();
    for (final k in s.codeUnits) {
      if (k == 0x2018 || k == 0x2019) { b.write("'"); } else if (k == 0x201c || k == 0x201d) { b.write('"'); } else if (k == 0x2013 || k == 0x2014 || k == 0x2212) { b.write('-'); }
      else if (k == 0x2026) { b.write('...'); } else if (k == 0x2192) { b.write('->'); } else { b.writeCharCode(k >= 0x20 && k <= 0x7e || k > 0xa0 && k <= 0xff ? k : 32); }
    }
    return b.toString().replaceAll(RegExp(r'\s+'), ' ').trim();
  }
  static String _pendek(int n) => n >= 1000000 ? 'Rp ${((n / 1e5).round() / 10).toStringAsFixed(1)}${L.en ? 'M' : 'jt'}' : n >= 1000 ? 'Rp ${(n / 1e3).round()}${L.en ? 'K' : 'rb'}' : 'Rp $n';
  static String _atau(String s, String d) => s.isEmpty ? L.t(d) : s;

  void _font(double s, int c, bool b) => doc.font(s, c, b);
  void _teks(String s, double x, double yy) => doc.teks(s, x, yy, 0);
  void _kanan(String s, double x, double yy) => doc.teks(s, x, yy, 2);
  void _kotak(double x, double yy, double w, double h, int c, double r) => doc.kotak(x, yy, w, h, c, r);
  bool _perlu(double h) { if (y + h > BAWAH) { doc.tambah(); y = M; return true; } return false; }
  void _judul(String s, double keep) { _perlu(24 + keep); _font(11.5, NAVY, true); _teks(s, M, y + 10); _kotak(M, y + 15, CW, 1, NAVY, 0); y += 24; }

  void _isi(List<Tx> l, String label, String dari, String sampai, String user, bool ringkas, bool daftar) {
    final (a, b) = Store.sum(l); final u = polos(user), sisa = a - b;
    _font(18, NAVY, true); _teks('x-dape', M, y + 14);
    _font(9, SUB, false); _teks(L.t('Laporan Keuangan') + (u.isEmpty ? '' : '  \u00b7  ${u.length > 30 ? u.substring(0, 30) : u}'), M, y + 28);
    _font(11, INK, true); _kanan(label, _W - M, y + 14);
    _font(9, SUB, false); _kanan('${Fmt.tgl(dari)} - ${Fmt.tgl(sampai)}', _W - M, y + 28);
    _kotak(M, y + 36, CW, 2, NAVY, 0);
    y += 48;
    if (ringkas) {
      _kartu(0, L.t('Pemasukan'), a, GREEN, 0xd3f5df, 0x4fb87a); _kartu(1, L.t('Pengeluaran'), b, RED, 0xfddcdc, 0xe58080); _kartu(2, L.t('Selisih'), sisa, sisa >= 0 ? BLUE : RED, 0xd9e6fd, 0x7d9fe6);
      y += 52;
      _font(8.5, SUB, false);
      _teks(L.n(l.length, ' transaksi') + (a > 0 ? '${L.t('  \u00b7  Rate tabungan ')}${(sisa * 100 / a).round()}%' : ''), M, y);
      y += 14;
      _batang(l, dari, sampai);
      _kategori(l, b);
    }
    if (daftar) _baris(l);
    final n = doc.jumlah;
    for (var i = 0; i < n; i++) { doc.halaman(i); _font(8, 0x6b7280, false); _teks(L.t('x-dape  \u00b7  dibuat ') + Fmt.tgl(Fmt.today()), M, _H - 14); _kanan('${i + 1} / $n', _W - M, _H - 14); }
  }
  void _kartu(int i, String label, int v, int color, int bg, int edge) {
    const w = (CW - 12) / 3;
    final x = M + i * (w + 6), s = Fmt.signed(v);
    doc.kartu(x + .4, y, w - .8, 40, 5, bg, edge, .8);
    _font(8.5, INK, false); _teks(label, x + 8, y + 14);
    _font(13, color, true);
    final t = doc.lebar(s);
    if (t > w - 14) doc.ukuran(13 * (w - 14) / t);
    _teks(s, x + 8, y + 31);
  }
  void _batang(List<Tx> l, String dari, String sampai) {
    final harian = Fmt.epoch(sampai) - Fmt.epoch(dari) <= 31;
    var k = <String>[], potong = false;
    if (harian) { for (var d = Fmt.epoch(dari); d <= Fmt.epoch(sampai); d++) k.add(Fmt.fromEpoch(d)); }
    else { for (var m = dari.substring(0, 7); m.compareTo(sampai.substring(0, 7)) <= 0; m = Fmt.ymPlus(m, 1)) k.add(m); if (k.length > 13) { potong = true; k = k.sublist(k.length - 13); } }
    final n = k.length, a = List.filled(n, 0), b = List.filled(n, 0), at = {for (var i = 0; i < n; i++) k[i]: i};
    var maks = 1;
    for (final t in l) { final i = at[harian ? t.date : t.date.substring(0, 7)]; if (i == null) continue; (t.income ? a : b)[i] += t.amount; maks = max(maks, max(a[i], b[i])); }
    const ch = 100.0;
    _judul(harian ? L.t('Arus Kas Harian') : L.t('Arus Kas Bulanan') + (potong ? L.t(' (13 bulan terakhir)') : ''), ch + 36);
    _kotak(M, y, 7, 7, IN, 1.5); _font(8.5, SUB, false); _teks(L.t('Pemasukan'), M + 11, y + 6.5);
    _kotak(M + 70, y, 7, 7, OUT, 1.5); _teks(L.t('Pengeluaran'), M + 81, y + 6.5);
    y += 16;
    const kiri = M + 42, cw = CW - 42;
    final dasar = y + ch, slot = cw / n, bw = min(20.0, slot * .34), tiap = (n / 16).ceil();
    for (var i = 0; i <= 4; i++) { final g = dasar - ch * i / 4; _kotak(kiri, g, cw, .5, i > 0 ? RULE : SUB, 0); _font(7.5, SUB, false); _kanan(i > 0 ? _pendek((maks * i / 4).round()) : '0', kiri - 5, g + 2.5); }
    for (var i = 0; i < n; i++) {
      final cx = kiri + slot * (i + .5), hi = ch * a[i] / maks, he = ch * b[i] / maks;
      if (hi > 0) _kotak(cx - bw - .5, dasar - hi, bw, hi, IN, 0);
      if (he > 0) _kotak(cx + .5, dasar - he, bw, he, OUT, 0);
      if (i % tiap == 0) { _font(7.5, SUB, false); doc.teks(harian ? '${Fmt.day(k[i])}' : '${Fmt.bln[Fmt.month('${k[i]}-01')]} ${k[i].substring(2, 4)}', cx, dasar + 10, 1); }
    }
    y = dasar + 22;
  }
  /// Terbesar dulu; yang sama besar tetap menurut urutan kemunculannya.
  static List<MapEntry<String, int>> perKategori(List<Tx> l) {
    final m = <String, int>{};
    for (final t in l) if (!t.income) { final c = _atau(t.cat, 'Lainnya'); m[c] = (m[c] ?? 0) + t.amount; }
    final e = m.entries.toList(), i = {for (var k = 0; k < e.length; k++) e[k].key: k};
    return e..sort((x, y) { final c = y.value.compareTo(x.value); return c != 0 ? c : i[x.key]! - i[y.key]!; });
  }
  void _kategori(List<Tx> l, int total) {
    final k = perKategori(l);
    if (k.isEmpty || total <= 0) return;
    final col = [for (final (i, e) in k.indexed) Cats.known(e.key) != 0 ? Cats.known(e.key) & 0xffffff : _cad[i % _cad.length]];
    const R = 56.0, tb = 15.0;
    _judul(L.t('Pengeluaran per Kategori'), min(max(k.length * tb, R * 2), 200) + 4);
    final top = y, cx = M + R, cy = top + R + 2, r = R * .62, hal = doc.jumlah;
    var a = -pi / 2;
    for (var i = 0; i < k.length; i++) {
      final sw = k[i].value / total * pi * 2, n = max(2, (sw * 24).ceil()), p = List.filled((n + 1) * 4, 0.0);
      for (var j = 0; j <= n; j++) { final t = a + sw * j / n, q = p.length - 2 - j * 2; p[j * 2] = cx + R * cos(t); p[j * 2 + 1] = cy + R * sin(t); p[q] = cx + r * cos(t); p[q + 1] = cy + r * sin(t); }
      doc.poligon(p, col[i]);
      a += sw;
    }
    _font(7.5, SUB, false); doc.teks('Total', M + R, top + R - 2, 1);
    _font(9.5, INK, true); doc.teks(_pendek(total), M + R, top + R + 10, 1);
    const x = M + R * 2 + 16;
    for (var i = 0; i < k.length; i++) {
      _perlu(tb);
      final n = k[i].value, p = n * 100 / total;
      _kotak(x, y + 3, 7, 7, col[i], 1.5);
      _font(9, INK, false); _teks(doc.bungkus(_atau(polos(Cats.full(k[i].key)), 'Lainnya'), 108)[0], x + 12, y + 9.5);
      _font(9, INK, true); _kanan(Fmt.rp(n), _W - M - 28, y + 9.5);
      _font(8.5, SUB, false); _kanan(p < 1 ? '<1%' : '${p.round()}%', _W - M, y + 9.5);
      y += tb;
    }
    if (doc.jumlah == hal) y = max(y, top + R * 2 + 4);
    y += 14;
  }
  static const _TGL = M + 5, _KET = M + 62, _KAT = M + 207, _UJUNG = _W - M - 5;
  void _kepala() {
    _kotak(M, y, CW, 18, NAVY, 0);
    _font(8.5, 0xffffff, true);
    _teks(L.t('Tanggal'), _TGL, y + 12); _teks(L.t('Keterangan'), _KET, y + 12); _teks(L.t('Kategori'), _KAT, y + 12); _kanan(L.t('Jumlah'), _UJUNG, y + 12);
    y += 18;
  }
  void _baris(List<Tx> l) {
    _judul('${L.t('Daftar Transaksi (')}${l.length})', 120);
    _kepala();
    for (var i = 0; i < l.length; i++) {
      final t = l[i], d = polos(L.title(t.desc));
      _font(9.5, INK, false);
      var e = polos(L.t(t.svc)), desc = [for (final p in L.title(t.desc).split('\n')) if (polos(p).isNotEmpty) ...doc.bungkus(polos(p), 138)];
      if (desc.isEmpty || desc.length > 40) desc = doc.bungkus(_atau(d, 'Tanpa keterangan'), 138);             // terlalu panjang untuk satu halaman: disambung
      if (t.km > 0) e += '${e.isEmpty ? '' : '  \u00b7  '}${Fmt.num(t.km)} km';
      _font(8.5, INK, false);
      final cat = doc.bungkus(_atau(polos(Cats.full(t.cat)), 'Lainnya'), 70), h = max(desc.length * 11.5 + (e.isEmpty ? 0 : 10), cat.length * 10.5) + 8;
      if (i > 0 && y + h > BAWAH) _kotak(M, y - .5, CW, .5, RULE, 0);
      final top = _perlu(h) || i == 0;
      if (top && i > 0) _kepala();
      if (i.isOdd) _kotak(M, y, CW, h, SOFT, 0);
      if (!top) _kotak(M, y - .5, CW, .5, RULE, 0);
      _font(8.5, SUB, false); _teks(Fmt.tgl(t.date), _TGL, y + 12);
      final mid = y + 12 + max(0, h - 19.5 - (cat.length - 1) * 9.775) / 2;                                     // kategori dan jumlah di tengah tinggi baris
      for (var j = 0; j < cat.length; j++) _teks(cat[j], _KAT, mid + j * 8.5 * 1.15);
      _font(9.5, INK, false);
      for (var j = 0; j < desc.length; j++) _teks(desc[j], _KET, y + 12 + j * 9.5 * 1.15);
      if (e.isNotEmpty) { _font(8, SUB, false); _teks(e, _KET, y + 12 + desc.length * 11.5 - 1); }
      _font(9.5, t.income ? GREEN : RED, true); _kanan('${t.income ? '+' : '-'}${Fmt.rp(t.amount)}', _UJUNG, y + 12 + max(0, h - 19.5) / 2);
      y += h;
      if (i == l.length - 1) _kotak(M, y - .5, CW, .5, RULE, 0);
    }
  }
}
