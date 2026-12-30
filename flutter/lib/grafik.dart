import 'dart:math';

import 'package:flutter/material.dart';

import 'fmt.dart';
import 'l.dart';
import 'store.dart';
import 'ui.dart';

/// Grafik yang digambar sendiri: ringan dan ikut warna tema.
TextPainter tulis(String s, double size, Color c, int tebal) => TextPainter(text: TextSpan(text: s, style: gaya(size, c, tebal)), textDirection: TextDirection.ltr, maxLines: 1)..layout();
/// y = garis dasar huruf.
void _taruh(Canvas c, TextPainter p, double x, double y) => p.paint(c, Offset(x, y - p.computeDistanceToActualBaseline(TextBaseline.alphabetic)));

/// Animasi sekali jalan dari 0 ke 1.
Widget _tumbuh(int ms, Widget Function(double t) b, [Object? kunci]) => TweenAnimationBuilder<double>(key: kunci == null ? null : ValueKey(kunci), tween: Tween(begin: 0, end: 1), duration: Duration(milliseconds: ms), curve: OUT, builder: (_, t, __) => b(t));

/// Batang pemasukan dan pengeluaran. Sentuh satu kolom untuk melihat angkanya.
class Batang extends StatefulWidget {
  final List<String> label; final List<int> masuk, keluar;
  const Batang(this.label, this.masuk, this.keluar, {super.key});
  @override State<Batang> createState() => _BatangState();
}
class _BatangState extends State<Batang> {
  int sel = -1;
  @override Widget build(BuildContext c) => LayoutBuilder(builder: (_, k) => GestureDetector(
      onTapUp: (e) => setState(() { final i = (e.localPosition.dx / k.maxWidth * widget.label.length).floor().clamp(0, widget.label.length - 1); sel = sel == i ? -1 : i; }),
      child: _tumbuh(550, (t) => CustomPaint(size: Size(k.maxWidth, 116), painter: _BatangLukis(widget, sel, t)))));
}
class _BatangLukis extends CustomPainter {
  final Batang b; final int sel; final double t;
  _BatangLukis(this.b, this.sel, this.t);
  @override void paint(Canvas c, Size s) {
    final n = b.label.length, dasar = s.height - 24, h = dasar - 30, slot = s.width / n;
    final maks = [1, ...b.masuk, ...b.keluar].reduce(max), bw = min(11.0, slot * .3), p = Paint();
    void batang(double x, int v, Color w1) => c.drawRRect(RRect.fromLTRBR(x, dasar - max(h * v / maks * t, 3), x + bw, dasar, Radius.circular(bw * .38)), p..color = v > 0 ? w1 : w.line);
    for (var i = 0; i < n; i++) {
      final cx = slot * i + slot / 2;
      if (i == sel) c.drawRRect(RRect.fromLTRBR(slot * i + 1.5, 24, slot * (i + 1) - 1.5, s.height, const Radius.circular(10)), p..color = w.raised);
      batang(cx - bw - 1.5, b.masuk[i], w.green);
      batang(cx + 1.5, b.keluar[i], w.red);
      final l = tulis(b.label[i], n > 9 ? 10 : 11.5, i == sel ? w.text : w.sub, i == sel ? 7 : 5);
      _taruh(c, l, cx - l.width / 2, s.height - 6);
    }
    final a = sel >= 0 ? b.masuk[sel] : b.masuk.fold<int>(0, (x, y) => x + y), z = sel >= 0 ? b.keluar[sel] : b.keluar.fold<int>(0, (x, y) => x + y);
    var x = 0.0;
    for (final (nama, v, warna) in [(L.t('Masuk '), a, w.green), (L.t('Keluar '), z, w.red)]) {
      c.drawCircle(Offset(x + 4, 8), 4, p..color = warna);
      final u = tulis(nama, 12.5, w.text, 7), k = tulis(Fmt.shortRp(v), 12.5, warna, 7);
      _taruh(c, u, x + 12, 12); _taruh(c, k, x + 12 + u.width, 12);
      x += 28 + u.width + k.width;
    }
  }
  @override bool shouldRepaint(_BatangLukis o) => true;
}

/// Batang pengeluaran per hari atau per bulan. Sentuh satu batang untuk melihat angkanya.
class Harian extends StatefulWidget {
  final List<int> v; final List<String> label; final int kini; final String tanda;
  const Harian(this.v, this.label, this.kini, this.tanda, {super.key});
  @override State<Harian> createState() => _HarianState();
}
class _HarianState extends State<Harian> {
  int sel = -1;
  @override Widget build(BuildContext c) => Semantics(label: L.t('Grafik pengeluaran'), child: LayoutBuilder(builder: (_, k) => GestureDetector(
      onTapUp: (e) => setState(() { final i = (e.localPosition.dx / k.maxWidth * widget.v.length).floor().clamp(0, widget.v.length - 1); sel = sel == i ? -1 : i; }),
      child: _tumbuh(600, (t) => CustomPaint(size: Size(k.maxWidth, 158), painter: _HarianLukis(widget, sel, t))))));
}
class _HarianLukis extends CustomPainter {
  final Harian d; final int sel; final double t;
  _HarianLukis(this.d, this.sel, this.t);
  @override void paint(Canvas c, Size s) {
    final v = d.v, n = v.length, dasar = s.height - 22, slot = s.width / n, lebar = min(26.0, slot * .74), ruang = dasar - (sel >= 0 ? 22 : 0), maks = [1, ...v].reduce(max), p = Paint();
    for (var i = 0; i < n; i++) {
      final cx = slot * (i + .5), h = v[i] > 0 ? max(4.0, ruang * v[i] / maks * t) : 2.0, a = Radius.circular(min(min(lebar / 2, 5), h)), b = Radius.circular(min(2, h / 2));
      p.color = v[i] == 0 ? w.line : sel >= 0 ? (i == sel ? w.note : w.a2) : i == d.kini ? w.text : w.note;
      c.drawRRect(RRect.fromLTRBAndCorners(cx - lebar / 2, dasar - h, cx + lebar / 2, dasar, topLeft: a, topRight: a, bottomLeft: b, bottomRight: b), p);
    }
    double geser(TextPainter q, int i) => (slot * (i + .5) - q.width / 2).clamp(0, max(0, s.width - q.width)).toDouble();
    final m = d.tanda.isNotEmpty && n > 7 && d.kini >= 0 ? tulis(d.tanda, 13, w.text, 7) : null;
    var bebas = -1.0;
    for (var i = 0; i < n; i++) {
      final aku = i == d.kini, q = aku && m != null ? m : tulis(d.label[i], 13, aku ? w.text : w.sub, aku ? 7 : 5), x = geser(q, i);
      if (q.width == 0 || x < bebas || !aku && m != null && i < d.kini && x + q.width > geser(m, d.kini) - 6) continue;
      _taruh(c, q, x, s.height - 4);
      bebas = x + q.width + 4;
    }
    if (sel < 0) return;
    final q = tulis('${d.label[sel].isNotEmpty && n <= 12 ? d.label[sel] : '${L.t('Tgl ')}${sel + 1}'}: ${Store.flag('hide') ? 'Rp ••••' : Fmt.rp(v[sel])}', 14, w.text, 7);
    _taruh(c, q, geser(q, sel), 13);
  }
  @override bool shouldRepaint(_HarianLukis o) => true;
}

/// Tren pengeluaran dan pemasukan: skala nominal, label hari, titik tiap hari. Sentuh atau geser untuk melihat rinciannya.
class Tren extends StatefulWidget {
  final List<int> masuk, keluar; final List<String> label, penuh;
  const Tren(this.masuk, this.keluar, this.label, this.penuh, {super.key});
  @override State<Tren> createState() => _TrenState();

  /// Jarak garis skala yang enak dibaca, paling banyak lima garis.
  static int jarak(int maks) {
    var p = 1;
    while (p * 50 < maks) p *= 10;
    for (final k in const [10, 20, 25, 50]) if ((k != 25 || p >= 10000) && p * k * 5 >= maks * 10) return max(1, p * k ~/ 10);
    return p * 10;
  }
}
class _TrenState extends State<Tren> {
  int sel = -1; double kiri = 0, lebar = 1;
  int _di(double x) => ((x - kiri) / (lebar - 6 - kiri) * (widget.masuk.length - 1)).round().clamp(0, widget.masuk.length - 1);
  @override Widget build(BuildContext c) => Semantics(label: L.t('Grafik tren pengeluaran dan pemasukan'), child: LayoutBuilder(builder: (_, k) {
    lebar = k.maxWidth;
    final m = [1, ...widget.masuk, ...widget.keluar].reduce(max), st = Tren.jarak(m), garis = (m + st - 1) ~/ st;
    kiri = [for (var i = 0; i <= garis; i++) tulis(Fmt.shortRp(st * i), 11, w.sub, 5).width].reduce(max) + 12;
    return GestureDetector(onTapUp: (e) => setState(() { final i = _di(e.localPosition.dx); sel = sel == i ? -1 : i; }), onHorizontalDragUpdate: (e) => setState(() => sel = _di(e.localPosition.dx)),
        child: _tumbuh(700, (t) => CustomPaint(size: Size(k.maxWidth, 250), painter: _TrenLukis(widget, sel, t, kiri, st, garis))));
  }));
}
class _TrenLukis extends CustomPainter {
  final Tren g; final int sel, st, garis; final double t, kiri;
  _TrenLukis(this.g, this.sel, this.t, this.kiri, this.st, this.garis);
  @override void paint(Canvas c, Size s) {
    final n = g.masuk.length, p = Paint(), kanan = s.width - 6, dasar = s.height - 24, h = dasar - 32, tiap = (kanan - kiri) / (n - 1), puncak = st * garis;
    // keterangan warna di tengah atas
    final a = tulis(L.t('Pengeluaran'), 12, w.sub, 5), b = tulis(L.t('Pemasukan'), 12, w.sub, 5);
    var x = (s.width - a.width - b.width - 32 - 18) / 2;
    for (final (q, warna) in [(a, w.red), (b, w.green)]) { c.drawRRect(RRect.fromLTRBR(x, 3, x + 10, 13, const Radius.circular(3)), p..color = warna); _taruh(c, q, x + 16, 12.5); x += 16 + q.width + 18; }
    for (var k = 0; k <= garis; k++) {
      final y = dasar - h * k / garis, q = tulis(Fmt.shortRp(st * k), 11, w.sub, 5);
      c.drawLine(Offset(kiri - 4, y), Offset(kanan, y), p..color = w.line..strokeWidth = 1);
      _taruh(c, q, kiri - 12 - q.width, y + 4);
    }
    final lab = [for (final l in g.label) tulis(l, 11, w.sub, 5)], lompat = max(1, ((lab.map((l) => l.width).reduce(max) + 8) / tiap).ceil());
    var ujung = -100.0;
    for (var i = 0; i < n; i += lompat) { final x = min(s.width - lab[i].width, kiri + tiap * i - lab[i].width / 2); if (x >= ujung) { _taruh(c, lab[i], x, s.height - 5); ujung = x + lab[i].width + 4; } }
    if (sel >= 0) c.drawLine(Offset(kiri + tiap * sel, 32), Offset(kiri + tiap * sel, dasar), p..color = w.sub);
    c.save();
    c.clipRect(Rect.fromLTRB(0, 0, t >= 1 ? s.width : kiri + (kanan - kiri) * t, s.height));
    for (final (v, warna, bayang) in [(g.masuk, w.green, 15), (g.keluar, w.red, 23)]) {
      double y(int i) => dasar - h * v[i] / puncak;
      final q = Path()..moveTo(kiri, y(0));
      for (var i = 1; i < n; i++) { final x = kiri + tiap * i, m = tiap / 2; q.cubicTo(x - m, y(i - 1), x - m, y(i), x, y(i)); }
      c.drawPath(q, Paint()..style = PaintingStyle.stroke..strokeWidth = 2..strokeCap = StrokeCap.round..color = warna);
      q..lineTo(kanan, dasar)..lineTo(kiri, dasar)..close();
      c.drawPath(q, Paint()..color = warna.withAlpha(bayang));
      for (var i = 0; i < n; i++) c.drawCircle(Offset(kiri + tiap * i, y(i)), i == sel ? 4.5 : n > 14 ? 2 : 3, Paint()..color = warna);
    }
    c.restore();
    if (sel < 0) return;
    // kotak rincian untuk hari yang disentuh
    final hide = Store.flag('hide'), f = tulis(g.penuh[sel], 12.5, w.text, 7), o = tulis(L.t('Keluar ') + (hide ? 'Rp ••••' : Fmt.rp(g.keluar[sel])), 12.5, w.red, 7), i = tulis(L.t('Masuk ') + (hide ? 'Rp ••••' : Fmt.rp(g.masuk[sel])), 12.5, w.green, 7);
    final lb = max(f.width, max(o.width, i.width)) + 24, at = kiri + tiap * sel;
    var kx = at + 10;
    if (kx + lb > s.width) kx = max(0, at - 10 - lb);
    c.drawRRect(RRect.fromLTRBR(kx, 32, kx + lb, 98, const Radius.circular(12)), Paint()..color = w.raised);
    _taruh(c, f, kx + 12, 52); _taruh(c, o, kx + 12, 70); _taruh(c, i, kx + 12, 87);
  }
  @override bool shouldRepaint(_TrenLukis o) => true;
}

/// Satu batang kemajuan.
class Isi extends StatelessWidget {
  final double f, tinggi; final Color c;
  const Isi(this.f, this.c, this.tinggi, {super.key});
  @override Widget build(BuildContext k) => _tumbuh(600, (t) => CustomPaint(size: Size(double.infinity, tinggi), painter: _IsiLukis(f.clamp(0, 1).toDouble() * t, f > 0, c)));
}
class _IsiLukis extends CustomPainter {
  final double f; final bool ada; final Color c;
  _IsiLukis(this.f, this.ada, this.c);
  @override void paint(Canvas k, Size s) {
    final r = Radius.circular(s.height / 2);
    k.drawRRect(RRect.fromRectAndRadius(Offset.zero & s, r), Paint()..color = w.line);
    if (ada) k.drawRRect(RRect.fromLTRBR(0, 0, max(s.height, s.width * f), s.height, r), Paint()..color = c);
  }
  @override bool shouldRepaint(_IsiLukis o) => o.f != f || o.c != c;
}

/// Bagian uang masuk yang sudah keluar (merah) dan yang masih tersisa (warna tema).
class Bagi extends StatelessWidget {
  final int masuk, keluar;
  const Bagi(this.masuk, this.keluar, {super.key});
  @override Widget build(BuildContext c) => Semantics(label: masuk > 0 ? '${L.c('Recap', 'Keluar ')}${(keluar * 100 / masuk).round()}${L.t(' persen dari uang masuk')}' : L.t('Belum ada uang masuk'),
      child: _tumbuh(600, (t) => CustomPaint(size: const Size(double.infinity, 34), painter: _BagiLukis(masuk <= 0 ? (keluar > 0 ? 1 : -1) : min(1, keluar / masuk), t))));
}
class _BagiLukis extends CustomPainter {
  final double bagian, t;
  _BagiLukis(this.bagian, this.t);
  @override void paint(Canvas c, Size s) {
    const merah = Color(0xfff0796a);
    final R = s.height / 2;
    void potong(double x, double y, double a, double b, Color k) { if (y - x >= 1) c.drawRRect(RRect.fromLTRBAndCorners(x, 0, y, s.height, topLeft: Radius.circular(a), bottomLeft: Radius.circular(a), topRight: Radius.circular(b), bottomRight: Radius.circular(b)), Paint()..color = k); }
    if (bagian < 0) return potong(0, s.width, R, R, w.raised);
    final x = s.width * bagian * t;
    if (bagian >= 1) return potong(0, max(2 * R, x), R, R, merah);
    if (bagian <= 0) return potong(0, s.width, R, R, w.note);
    final m = x.clamp(R, s.width - R);
    potong(0, m - 1.5, R, 5, merah);
    potong(m + 1.5, s.width, 5, R, w.note);
  }
  @override bool shouldRepaint(_BagiLukis o) => o.bagian != bagian || o.t != t;
}
