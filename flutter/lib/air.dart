import 'dart:async';
import 'dart:math';
import 'dart:ui' as ui;

import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';
import 'package:sensors_plus/sensors_plus.dart';

import 'store.dart';

/// Air bergelombang: tinggi permukaannya menunjukkan sisa uang. Bentuk gelombangnya dibuat sekali saja, lalu tiap gambar hanya
/// digeser. Semua air digerakkan satu penggerak, yang berhenti saat aplikasi ditinggal, tertutup lembar, atau airnya tidak terlihat.
class Air extends StatefulWidget {
  final Color alas, depan, depan2, belakang, belakang2; final bool dua;
  final double muka, amp, jarak, atas, bawah;
  const Air({super.key, required this.alas, required this.depan, Color? depan2, Color? belakang, Color? belakang2, required this.muka, this.amp = 7, this.jarak = 14, this.atas = 0, this.bawah = 0})
      : depan2 = depan2 ?? depan, belakang = belakang ?? depan, belakang2 = belakang2 ?? belakang ?? depan, dua = belakang != null;

  static bool get bergerak => (Store.prefs.getInt('ombak') ?? 1) == 1;
  static set bergerak(bool v) { Store.prefs.setInt('ombak', v ? 1 : 0); _G.periksa(); }
  static bool get ikutMiring => (Store.prefs.getInt('miring') ?? 0) == 1;
  static set ikutMiring(bool v) { Store.prefs.setInt('miring', v ? 1 : 0); if (!v) _G.rata(); _G.periksa(); }
  static bool _bangun = true;
  static set bangun(bool v) { _bangun = v; _G.periksa(); }
  static int _tertutup = 0;
  static int get tertutup => _tertutup;
  static set tertutup(int v) { _tertutup = v; _G.periksa(); }
  static void gravitasi(double x, double y) => _G.gravitasi(x, y);
  static double get kemiringan => _G.kini;
  @override State<Air> createState() => _AirState();
}

/// Penggerak bersama.
class _G {
  static final Set<_AirState> hidup = {};
  static final waktu = ValueNotifier<double>(0);        // milidetik
  static Ticker? _t;
  static double _lalu = 0, tuju = 0, kini = 0, _laju = 0;
  static StreamSubscription<AccelerometerEvent>? _telinga;

  static void periksa() {
    final jalan = Air._bangun && Air._tertutup == 0 && hidup.any((a) => a._tampak) && (Air.bergerak || Air.ikutMiring);
    if (jalan && _t == null) { _lalu = 0; final mulai = waktu.value; _t = Ticker((d) => _detak(mulai, d.inMicroseconds / 1000))..start(); }
    if (!jalan && _t != null) { _t!.dispose(); _t = null; }
    final dengar = jalan && Air.ikutMiring;
    if (dengar && _telinga == null) {
      try { _telinga = accelerometerEventStream(samplingPeriod: SensorInterval.uiInterval).listen((e) => gravitasi(e.x, e.y), onError: (_) {}); } catch (e) { /* HP ini tidak punya sensornya */ }
    }
    if (!dengar && _telinga != null) { _telinga!.cancel(); _telinga = null; }
  }
  static void rata() { tuju = kini = _laju = 0; waktu.value += .001; }
  static void _detak(double mulai, double ms) {
    if (ms - _lalu < 15) return;                        // paling banyak 60 gambar per detik, juga di layar 120 Hz
    final dt = min(.05, (ms - _lalu) / 1000);
    _lalu = ms;
    var ayun = false;
    if (Air.ikutMiring) {                               // pegas teredam: air berayun sedikit sebelum tenang
      _laju += ((tuju - kini) * 60 - _laju * 9) * dt;
      kini += _laju * dt;
      final penuh = kini - _putar(kini);
      if (penuh != 0) { kini -= penuh; tuju -= penuh; }
      ayun = (tuju - kini).abs() > .002 || _laju.abs() > .004;
    }
    if (Air.bergerak || ayun) waktu.value = mulai + ms;
  }
  /// Permukaan air selalu tegak lurus gravitasi, sampai HP terbalik sekalipun. HP yang hampir datar tidak punya arah, jadi airnya rata.
  static void gravitasi(double x, double y) { final ke = x * x + y * y < 12 ? 0.0 : _ikut(atan2(x, y)); tuju += _putar(ke - tuju) * .5; }
  /// Miring sedikit ditahan supaya tenang selama HP dipegang biasa, dari sekitar 50 derajat mengikuti sepenuhnya.
  static double _ikut(double v) { final s = ((v.abs() - .17) / .7).clamp(0.0, 1.0); return v * (.3 + .7 * s * s * (3 - 2 * s)); }
  /// Selisih sudut lewat jalan terdekat, supaya air tidak berputar balik saat melewati 180 derajat.
  static double _putar(double v) => v - 2 * pi * (v / (2 * pi)).round();
}

/// Letak permukaan di kanvas yang sudah diputar, dengan banyaknya air tetap sama ke mana pun HP dimiringkan.
/// Lebar kotak menurut arah gravitasi berbentuk trapesium; yang dicari adalah titik yang bagian atasnya seluas ruang kosong.
double permukaan(double w, double h, double muka, double miring) {
  if (miring == 0 || h <= 0) return muka;
  final a = (w * sin(miring)).abs(), b = (h * cos(miring)).abs(), kecil = max(.01, min(a, b)), besar = max(a, b);
  final kosong = muka.clamp(0.0, h), e = kosong / h, tepi = kecil / besar / 2;
  final u = e < tepi ? sqrt(2 * e * kecil * besar) : e <= 1 - tepi ? e * besar + kecil / 2 : a + b - sqrt(2 * (1 - e) * kecil * besar);
  return h / 2 - (a + b) / 2 + u + muka - kosong;
}

class _AirState extends State<Air> {
  bool _tampak = true;
  @override void initState() { super.initState(); _G.hidup.add(this); WidgetsBinding.instance.addPostFrameCallback((_) => _G.periksa()); }
  @override void didChangeDependencies() { super.didChangeDependencies(); final t = TickerMode.of(context); if (t != _tampak) { _tampak = t; scheduleMicrotask(_G.periksa); } }
  @override void dispose() { _G.hidup.remove(this); scheduleMicrotask(_G.periksa); super.dispose(); }
  double _garis(Size s) => permukaan(s.width, s.height, widget.dua ? widget.muka + widget.jarak : widget.muka, _G.kini);
  @override Widget build(BuildContext c) => RepaintBoundary(child: ExcludeSemantics(child: CustomPaint(size: Size.infinite, painter: _Lukis(widget))));
}

class _Lukis extends CustomPainter {
  final Air a;
  _Lukis(this.a) : super(repaint: _G.waktu);
  static const _len = 206.0;
  Size _s = Size.zero;
  double _lebar = 0;                                    // garis tengah kotaknya: cukup lebar untuk segala arah
  final _g = <Path>[Path(), Path()];
  void _buat(Size s) {
    _s = s; _lebar = sqrt(s.width * s.width + s.height * s.height);
    for (var i = 0; i < 2; i++) {
      final q = Path();
      var x = -_len, d = i == 0 ? 1 : -1;
      q.moveTo(x, 0);
      for (; x < _lebar + _len; x += _len / 2, d = -d) q.quadraticBezierTo(x + _len / 4, a.amp * d, x + _len / 2, 0);
      q..lineTo(x, a.amp + 2)..lineTo(-_len, a.amp + 2)..close();
      _g[i] = q;
    }
  }
  @override void paint(Canvas c, Size s) {
    if (s.width <= 0) return;
    if (_s != s) _buat(s);
    c.clipRRect(RRect.fromLTRBAndCorners(0, 0, s.width, s.height, topLeft: Radius.circular(a.atas), topRight: Radius.circular(a.atas), bottomLeft: Radius.circular(a.bawah), bottomRight: Radius.circular(a.bawah)));
    c.drawRect(Offset.zero & s, Paint()..color = a.alas);
    final t = Air.bergerak ? _G.waktu.value : 0.0, m = _G.kini;
    c.translate(s.width / 2, s.height / 2); c.rotate(m); c.translate(-s.width / 2, -s.height / 2);
    // permukaannya ikut naik turun sedikit, dan dua lapisnya bergerak berlawanan arah
    if (a.dua) _lapis(c, s, permukaan(s.width, s.height, a.muka, m) + _ayun(t, 5200, .3), 1 - t % 9000 / 9000, 1, a.belakang, a.belakang2);
    _lapis(c, s, permukaan(s.width, s.height, a.dua ? a.muka + a.jarak : a.muka, m) + _ayun(t, 4100, .42), t % 6000 / 6000, 0, a.depan, a.depan2);
  }
  double _ayun(double t, int ms, double bagian) => t == 0 ? 0 : sin(t % ms * 2 * pi / ms) * a.amp * bagian;
  void _lapis(Canvas c, Size s, double y, double geser, int i, Color x, Color z) {
    final tepi = (s.width - _lebar) / 2, ujung = (s.height + _lebar) / 2 + a.amp;
    if (y >= ujung) return;
    final p = Paint();
    if (x == z) { p.color = x; } else {
      // campuran warnanya diam terhadap layar, hanya airnya yang bergerak
      final o = Offset(s.width / 2, s.height / 2), v = Offset(cos(_G.kini), -sin(_G.kini)) * (s.width / 2);
      p.shader = ui.Gradient.linear(o - v, o + v, [x, z]);
    }
    c.drawPath(_g[i].shift(Offset(tepi - geser * _len, y)), p);
    c.drawRect(Rect.fromLTRB(tepi, y + a.amp, tepi + _lebar, ujung), p);
  }
  @override bool shouldRepaint(_Lukis o) => true;
}

/// Tulisan di atas air: bagian yang terendam berganti warna supaya tetap terbaca saat airnya berpindah.
class Tinta extends StatefulWidget {
  final GlobalKey air; final Color kering, basah; final Widget child;
  const Tinta(this.air, this.kering, this.child, {this.basah = const Color(0xffffffff)});
  @override State<Tinta> createState() => _TintaState();
}
class _TintaState extends State<Tinta> {
  final _isi = GlobalKey();
  @override Widget build(BuildContext c) => AnimatedBuilder(animation: _G.waktu, child: KeyedSubtree(key: _isi, child: widget.child), builder: (_, isi) {
        final a = widget.air.currentState, k = widget.air.currentContext?.findRenderObject();
        if (_G.kini.abs() < .01 || a is! _AirState || k is! RenderBox || !k.hasSize) return isi!;
        return ShaderMask(blendMode: BlendMode.srcIn, child: isi, shaderCallback: (r) {
          final sini = context.findRenderObject();
          if (sini is! RenderBox || !sini.attached || !k.attached) return ui.Gradient.linear(Offset.zero, const Offset(0, 1), [widget.kering, widget.kering]);
          final s = k.size, m = _G.kini, asal = k.globalToLocal(sini.localToGlobal(Offset.zero)), bawah = Offset(-sin(m), cos(m));
          final titik = Offset(s.width / 2, s.height / 2) + bawah * (a._garis(s) - s.height / 2) - asal;
          return ui.Gradient.linear(titik - bawah * .5, titik + bawah * .5, [widget.kering, widget.basah]);
        });
      });
}
