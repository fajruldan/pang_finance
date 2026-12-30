import 'dart:async';
import 'dart:math';

import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';
import 'package:sensors_plus/sensors_plus.dart';

import 'store.dart';

/// Air bergelombang: tinggi permukaannya menunjukkan sisa uang. Bentuk gelombangnya dibuat sekali saja, lalu tiap gambar hanya
/// digeser. Semua air digerakkan satu penggerak, yang berhenti saat aplikasi ditinggal, tertutup lembar, atau airnya tidak terlihat.
class Air extends StatefulWidget {
  final Color alas, depan, depan2, belakang, belakang2; final bool dua;
  final double muka, amp, jarak, miring, dalam, atas, bawah;
  const Air({required this.alas, required this.depan, Color? depan2, Color? belakang, Color? belakang2, required this.muka, this.amp = 7, this.jarak = 14, this.miring = 34, this.dalam = 34, this.atas = 0, this.bawah = 0})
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
      _laju += ((tuju - kini) * 60 - _laju * 7) * dt;
      kini += _laju * dt;
      ayun = (tuju - kini).abs() > .002 || _laju.abs() > .004;
    }
    if (Air.bergerak || ayun) waktu.value = mulai + ms;
  }
  /// Permukaan air selalu tegak lurus gravitasi. HP yang tergeletak datar tidak punya arah, jadi airnya rata.
  static void gravitasi(double x, double y) { final ke = x * x + y * y < 4 ? 0.0 : atan2(x, max(.1, y.abs())).clamp(-1.2, 1.2); tuju += (ke - tuju) * .5; }
}

class _AirState extends State<Air> {
  bool _tampak = true;
  @override void initState() { super.initState(); _G.hidup.add(this); WidgetsBinding.instance.addPostFrameCallback((_) => _G.periksa()); }
  @override void didChangeDependencies() { super.didChangeDependencies(); final t = TickerMode.of(context); if (t != _tampak) { _tampak = t; scheduleMicrotask(_G.periksa); } }
  @override void dispose() { _G.hidup.remove(this); scheduleMicrotask(_G.periksa); super.dispose(); }
  @override Widget build(BuildContext c) => RepaintBoundary(child: ExcludeSemantics(child: CustomPaint(size: Size.infinite, painter: _Lukis(widget))));
}

class _Lukis extends CustomPainter {
  final Air a;
  _Lukis(this.a) : super(repaint: _G.waktu);
  static const _len = 206.0;
  double _mw = 0;
  final _g = <Path>[Path(), Path()];
  void _buat(double w) {
    _mw = w;
    for (var i = 0; i < 2; i++) {
      final q = Path();
      var x = -_len, d = i == 0 ? 1 : -1;
      q.moveTo(x, 0);
      for (; x < w + _len; x += _len / 2, d = -d) q.quadraticBezierTo(x + _len / 4, a.amp * d, x + _len / 2, 0);
      q..lineTo(x, a.amp + 2)..lineTo(-_len, a.amp + 2)..close();
      _g[i] = q;
    }
  }
  @override void paint(Canvas c, Size s) {
    if (s.width <= 0) return;
    if (_mw != s.width) _buat(s.width);
    c.clipRRect(RRect.fromLTRBAndCorners(0, 0, s.width, s.height, topLeft: Radius.circular(a.atas), topRight: Radius.circular(a.atas), bottomLeft: Radius.circular(a.bawah), bottomRight: Radius.circular(a.bawah)));
    c.drawRect(Offset.zero & s, Paint()..color = a.alas);
    final t = Air.bergerak ? _G.waktu.value : 0.0;
    // permukaannya ikut naik turun sedikit, dan dua lapisnya bergerak berlawanan arah
    if (a.dua) _lapis(c, s, a.muka + _ayun(t, 5200, .3), 1 - t % 9000 / 9000, 1, a.belakang, a.belakang2, _lereng(s.width, a.dalam));
    _lapis(c, s, (a.dua ? a.muka + a.jarak : a.muka) + _ayun(t, 4100, .42), t % 6000 / 6000, 0, a.depan, a.depan2, _lereng(s.width, a.miring));
  }
  double _ayun(double t, int ms, double bagian) => t == 0 ? 0 : sin(t % ms * 2 * pi / ms) * a.amp * bagian;
  /// Kemiringan garis permukaan, dibatasi supaya tepinya tidak naik lebih dari `max`: makin miring makin tertahan.
  double _lereng(double w, double max) { if (_G.kini == 0) return 0; final m = max * 2 / w, v = tan(_G.kini) / m; return m * (1 - 2 / (exp(2 * v) + 1)); }
  void _lapis(Canvas c, Size s, double y, double geser, int i, Color x, Color z, double k) {
    final naik = k.abs() * s.width / 2;
    if (y - naik >= s.height + a.amp) return;
    final p = Paint();
    if (x == z) { p.color = x; } else { p.shader = LinearGradient(colors: [x, z]).createShader(Offset.zero & s); }
    c.save();
    if (k != 0) { c.translate(s.width / 2, 0); c.skew(0, k); c.translate(-s.width / 2, 0); }
    // campuran warnanya diam, hanya bentuknya yang bergeser
    c.drawPath(_g[i].shift(Offset(-geser * _len, y)), p);
    c.drawRect(Rect.fromLTRB(0, y + a.amp, s.width, s.height + naik + a.amp), p);
    c.restore();
  }
  @override bool shouldRepaint(_Lukis o) => true;
}
