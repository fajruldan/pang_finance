import 'dart:math';

import 'package:flutter/material.dart';

import 'fmt.dart';
import 'grafik.dart';
import 'l.dart';
import 'store.dart';
import 'ui.dart';

/// Kalender satu bulan seperti kalender dinding Indonesia: mulai hari Minggu, Minggu berwarna merah. Geser untuk ganti bulan.
class Kalender extends StatefulWidget {
  final String ym, sel, min, max; final List<int>? masuk, keluar; final void Function(String d) on; final void Function(int n)? geser;
  const Kalender(this.ym, this.sel, this.on, {this.masuk, this.keluar, this.geser, this.min = '', this.max = ''});
  @override State<Kalender> createState() => _KalenderState();
  bool get uang => masuk != null;
  double get sel_ => uang ? 57 : 46;
  int get awal => Fmt.dow('$ym-01');
  int get hari => Fmt.daysIn(Fmt.year('$ym-01'), Fmt.month('$ym-01'));
  double get tinggi => 30 + (awal + hari + 6) ~/ 7 * sel_;
}
class _KalenderState extends State<Kalender> with SingleTickerProviderStateMixin {
  late final a = AnimationController(vsync: this, duration: const Duration(milliseconds: 240));
  double tarik = 0, dari = 0;
  @override void dispose() { a.dispose(); super.dispose(); }
  bool _mentok(double d) => d < 0 ? widget.max.isNotEmpty && widget.ym.compareTo(widget.max) >= 0 : widget.min.isNotEmpty && widget.ym.compareTo(widget.min) <= 0;
  void _luncur(double d) { dari = d; tarik = 0; a.forward(from: 0); }
  @override Widget build(BuildContext c) => Semantics(label: L.t('Kalender ') + Fmt.ymLabel(widget.ym), child: LayoutBuilder(builder: (_, k) {
    final lebar = k.maxWidth;
    return GestureDetector(behavior: HitTestBehavior.opaque,
        onTapUp: (e) { final x = (e.localPosition.dx / lebar * 7).floor(), y = ((e.localPosition.dy - 30) / widget.sel_).floor(), d = y * 7 + x - widget.awal + 1; if (x >= 0 && x < 7 && y >= 0 && d >= 1 && d <= widget.hari) widget.on('${widget.ym}-${Fmt.two(d)}'); },
        onHorizontalDragUpdate: widget.geser == null ? null : (e) => setState(() { a.stop(); a.value = 1; tarik += e.delta.dx; }),
        onHorizontalDragEnd: widget.geser == null ? null : (e) => setState(() {
          final d = tarik;
          if (_mentok(d)) { _luncur(d / 5); } else if (d.abs() > min(56, lebar / 5)) { widget.geser!(d < 0 ? 1 : -1); _luncur(d < 0 ? lebar : -lebar); } else { _luncur(d); }
        }),
        child: AnimatedBuilder(animation: a, builder: (_, __) => CustomPaint(size: Size(lebar, widget.tinggi), painter: _KalLukis(widget, tarik != 0 ? (_mentok(tarik) ? tarik / 5 : tarik) : dari * (1 - OUT.transform(a.value))))));
  }));
}
class _KalLukis extends CustomPainter {
  final Kalender k; final double geser;
  _KalLukis(this.k, this.geser);
  static String _mini(int n) {
    if (n >= 1000000) { final d = (n / 1e5).round(), u = L.en ? 'M' : 'jt'; return d >= 100 || d % 10 == 0 ? '${d ~/ 10}$u' : '${d ~/ 10}${L.en ? '.' : ','}${d % 10}$u'; }
    return n >= 1000 ? '${(n / 1e3).round()}${L.en ? 'K' : 'rb'}' : '$n';
  }
  @override void paint(Canvas c, Size s) {
    final lebar = s.width / 7, h = k.sel_, hari = Fmt.today(), hide = Store.flag('hide');
    void tengah(String t, double cx, double dasar, double size, Color warna, int tebal) {
      var q = tulis(t, size, warna, tebal);
      if (q.width > lebar - 3) q = tulis(t, size * (lebar - 3) / q.width, warna, tebal);
      q.paint(c, Offset(cx - q.width / 2, dasar - q.computeDistanceToActualBaseline(TextBaseline.alphabetic)));
    }
    for (var i = 0; i < 7; i++) tengah(Fmt.hr[i], lebar * (i + .5), 16, 14, i == 0 ? w.red : w.sub, 7);
    c.save();
    c.clipRect(Offset.zero & s);
    c.translate(geser, 0);
    for (var d = 1; d <= k.hari; d++) {
      final i = k.awal + d - 1, x = lebar * (i % 7), y = 30 + h * (i ~/ 7), cx = x + lebar / 2, t = '${k.ym}-${Fmt.two(d)}', on = t == k.sel, kini = t == hari, r = Rect.fromLTRB(x + 2, y + 2, x + lebar - 2, y + h - 2);
      if (on) c.drawRRect(RRect.fromRectAndRadius(r, const Radius.circular(15)), Paint()..color = w.note);
      if (kini && !on) c.drawRRect(RRect.fromRectAndRadius(r.deflate(1), const Radius.circular(14)), Paint()..style = PaintingStyle.stroke..strokeWidth = 2..color = w.link);
      tengah('$d', cx, y + (k.uang ? 19 : h / 2 + 5), 17, on ? putih : i % 7 == 0 ? w.red : w.text, kini || on ? 8 : 7);
      if (!k.uang) continue;
      final a = k.masuk![d], b = k.keluar![d];
      if (hide) {
        if (a > 0) c.drawCircle(Offset(cx - (b > 0 ? 4 : 0), y + 33), 2.5, Paint()..color = on ? putih : w.green);
        if (b > 0) c.drawCircle(Offset(cx + (a > 0 ? 4 : 0), y + 33), 2.5, Paint()..color = on ? putih : w.red);
        continue;
      }
      if (a > 0) tengah('+${_mini(a)}', cx, y + 33, 12.5, on ? putih : w.green, 7);
      if (b > 0) tengah('-${_mini(b)}', cx, y + (a > 0 ? 47 : 33), 12.5, on ? putih : w.red, 7);
    }
    c.restore();
  }
  @override bool shouldRepaint(_KalLukis o) => true;
}

/// Uang masuk dan keluar tiap tanggal dalam satu bulan.
(List<int>, List<int>) perTanggal(String ym) {
  final a = List.filled(32, 0), b = List.filled(32, 0);
  for (final t in Store.range('$ym-01', Fmt.ymLast(ym))) (t.income ? a : b)[Fmt.day(t.date)] += t.amount;
  return (a, b);
}

/// Pemilih tanggal di form: tanggalnya bebas ke depan.
Future<String?> pilihTanggal(String kini) => bukaLembar<String>((c) => _PilihTanggal(kini.substring(0, 7), kini, false));
/// Untuk Riwayat: uang masuk dan keluar terlihat di tiap tanggal. Hasilnya tanggal, "ym:2026-01" untuk sebulan penuh, atau "ym:" untuk semua waktu.
Future<String?> jelajahTanggal(String ym, String sel) => bukaLembar<String>((c) => _PilihTanggal(ym, sel, true));
class _PilihTanggal extends StatefulWidget {
  final String ym, sel; final bool uang;
  const _PilihTanggal(this.ym, this.sel, this.uang);
  @override State<_PilihTanggal> createState() => _PilihTanggalState();
}
class _PilihTanggalState extends State<_PilihTanggal> {
  late final maks = widget.uang ? Store.ymAkhir() : '', awal = Store.ymAwal();
  late String ym = _batas(widget.ym);
  String _batas(String m) => maks.isNotEmpty && m.compareTo(maks) > 0 ? maks : m.compareTo(awal) < 0 ? awal : m;
  void _geser(int n) => setState(() => ym = _batas(Fmt.ymPlus(ym, n)));
  @override Widget build(BuildContext c) {
    final v = widget.uang ? perTanggal(ym) : null, y0 = Fmt.year('$awal-01'), y1 = widget.uang ? Fmt.year('$maks-01') : Fmt.year(Fmt.today()) + 10;
    return Lembar(L.t('Pilih tanggal'), [
      Container(decoration: kotak(w.surface, 24), child: Row(children: [
        Opacity(opacity: ym == awal ? .25 : 1, child: ikonBtn('back', w.text, L.t('Bulan sebelumnya'), () => _geser(-1), kotakan: 48)),
        Expanded(child: Tap(on: () async { final th = [for (var i = y0; i <= max(y0, y1); i++) '$i']; final i = await pilihSatu(L.t('Pilih tahun'), th, Fmt.year('$ym-01') - y0); if (i != null && mounted) setState(() => ym = _batas(th[i] + ym.substring(4))); },
            child: Container(height: 48, alignment: Alignment.center, child: txt(Fmt.ymLabel(ym), 17, w.text, 7)))),
        Opacity(opacity: ym == maks ? .25 : 1, child: ikonBtn('chevron-right', w.text, L.t('Bulan berikutnya'), () => _geser(1), kotakan: 48))])),
      gy(12),
      Kalender(ym, widget.sel, (d) => Navigator.of(c).pop(d), masuk: v?.$1, keluar: v?.$2, geser: _geser, min: awal, max: maks),
    ], kaki: widget.uang ? duaTombol(btn(L.t('Semua waktu'), false, () => Navigator.of(c).pop('ym:')), btn(L.t('Sebulan penuh'), true, () => Navigator.of(c).pop('ym:$ym')))
        : btn(L.t('Hari ini'), false, () => Navigator.of(c).pop(Fmt.today())));
  }
}
