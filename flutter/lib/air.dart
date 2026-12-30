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

  /// Letak permukaan lapisan depan; `bagian` = seberapa banyak airnya, 1 = penuh.
  double garis(Size s, double miring, double bagian) => permukaan(s.width, s.height, s.height - (s.height - (dua ? muka + jarak : muka)) * bagian, miring);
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
  static double get tumpah => _G.tumpah;
  @override State<Air> createState() => _AirState();
}

/// Penggerak bersama.
class _G {
  static final Set<_AirState> hidup = {};
  static final waktu = ValueNotifier<double>(0);        // milidetik
  static Ticker? _t;
  static double _lalu = 0, tuju = 0, kini = 0, _laju = 0;
  static double _arah = 0, _tadi = 0, _cepat = 0;       // arah gravitasi terakhir, dan seberapa cepat HP diputar
  // tumpah: air yang terbawa ke atas jatuh sebagai air terjun dan rintik
  static const lama = 2.0, jatuh = .42;                  // lamanya, dan waktu jatuh dari atas ke bawah (detik)
  static double tumpah = -1, dari = 0;                   // sudah berapa lama (-1 = tidak), dan kemiringan air sebelum tumpah
  static double halus(double v) { final s = v.clamp(0.0, 1.0); return s * s * (3 - 2 * s); }
  static double get lepas => halus(tumpah);                          // bagian yang sudah lepas dari atas
  static double get sampai => halus((tumpah - .36) / 1.05);          // bagian yang sudah sampai di bawah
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
  static void rata() { tuju = kini = _laju = _arah = _tadi = _cepat = 0; tumpah = -1; waktu.value += .001; }
  static void _detak(double mulai, double ms) {
    if (ms - _lalu < 15) return;                        // paling banyak 60 gambar per detik, juga di layar 120 Hz
    final dt = min(.05, (ms - _lalu) / 1000);
    _lalu = ms;
    var ayun = false;
    if (Air.ikutMiring) ayun = _ayunkan(dt);
    if (Air.bergerak || ayun) waktu.value = mulai + ms;
  }
  /// Pegas teredam: air berayun sedikit sebelum tenang. false = sudah diam.
  static bool _ayunkan(double dt) {
    _cepat += ((tuju - _tadi).abs() / max(.001, dt) - _cepat) * min(1, dt * 12);
    _tadi = tuju;
    if (tumpah >= 0 && (tumpah += dt) > lama) tumpah = -1;
    final beda = _putar(tuju - kini), jauh = beda.abs();
    if (jauh > 1.83 && (tumpah < 0 || tumpah > 1)) {     // HP dibalik: airnya terbawa ke atas, lalu tumpah
      dari = kini; tumpah = 0; _laju = 0;
      kini = tuju = _tadi = _arah;
      return true;
    }
    // selama HP diputar cepat, air tertinggal dulu di tempatnya
    _laju += (beda * (jauh > .5 && (_cepat > 2.5 || tumpah >= 0) ? 6 : 60) - _laju * 9) * dt;
    kini = _putar(kini + _laju * dt);
    final penuh = tuju - _putar(tuju);
    if (penuh != 0) { tuju -= penuh; _tadi -= penuh; }
    return tumpah >= 0 || jauh > .5 || _putar(tuju - kini).abs() > .002 || _laju.abs() > .004;
  }
  /// Permukaan air selalu tegak lurus gravitasi, sampai HP terbalik sekalipun. HP yang hampir datar tidak punya arah, jadi airnya rata.
  static void gravitasi(double x, double y) { _arah = x * x + y * y < 12 ? 0.0 : _ikut(atan2(x, y)); tuju += _putar(_arah - tuju) * .5; }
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
  double _garis(Size s, double miring, double bagian) => widget.garis(s, miring, bagian);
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
    if (_G.tumpah < 0) { _air(c, s, _G.kini, 1); return; }
    _air(c, s, _G.dari, 1 - _G.lepas);
    c.save(); _arahkan(c, s, _G.kini); _tumpahan(c, s); c.restore();
    _air(c, s, _G.kini, _G.sampai);
  }
  void _arahkan(Canvas c, Size s, double m) { c.translate(s.width / 2, s.height / 2); c.rotate(m); c.translate(-s.width / 2, -s.height / 2); }
  /// Kedua lapis air pada satu kemiringan.
  void _air(Canvas c, Size s, double m, double bagian) {
    if (bagian <= 0) return;
    final t = Air.bergerak ? _G.waktu.value : 0.0, f = _G.tumpah, h = s.height;
    final turun = bagian < .12 ? a.amp * 2 * (1 - bagian / .12) : 0.0, goyang = f < 0 ? 0.0 : sin(f * 17) * a.amp * .7 * min(1, f * 3) * (1 - _G.halus(f / _G.lama));
    c.save();
    _arahkan(c, s, m);
    // permukaannya ikut naik turun sedikit, dan dua lapisnya bergerak berlawanan arah
    if (a.dua) _lapis(c, s, permukaan(s.width, h, h - (h - a.muka) * bagian, m) + _ayun(t, 5200, .3) - goyang + turun, 1 - t % 9000 / 9000, 1, _cat(s, a.belakang, a.belakang2, m));
    _lapis(c, s, a.garis(s, m, bagian) + _ayun(t, 4100, .42) + goyang + turun, t % 6000 / 6000, 0, _cat(s, a.depan, a.depan2, m));
    c.restore();
  }
  static double _acak(int i, int k) { final v = sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - v.floorToDouble(); }
  /// Air terjun, rintik, dan cipratannya. Letaknya dihitung dari waktu saja, tidak ada yang disimpan.
  void _tumpahan(Canvas c, Size s) {
    final w = s.width, h = s.height, m = _G.kini, si = sin(m).abs(), co = cos(m).abs(), tinggi = w * si + h * co, lebar = w * co + h * si;
    final atas = (h - tinggi) / 2, kiri = (w - lebar) / 2, tarik = 2 * tinggi / (_G.jatuh * _G.jatuh), dasar = a.garis(s, m, _G.sampai) + a.amp;
    final beda = m - _G.dari, tegak = cos(beda), atap = a.garis(s, _G.dari, 1 - _G.lepas) - h / 2, n = lebar > 260 ? 48 : 20;
    for (var giliran = a.dua ? 0 : 1; giliran < 2; giliran++) {      // warna muda dulu, supaya yang tua tampak di depan
      final p = giliran == 0 ? _cat(s, a.belakang, a.belakang2, m) : _cat(s, a.depan, a.depan2, m);
      for (var i = 0; i < n; i++) {
        if (a.dua && (i % 3 == 0) != (giliran == 0)) continue;
        final besar = i % 4 == 1;                       // aliran air terjun; sisanya rintik
        final x = kiri + lebar * ((i * 19 % n) + _acak(i, 1)) / n, mulai = _acak(i, 2) * (besar ? .25 : .95), panjang = besar ? .4 + _acak(i, 3) * .3 : .02 + _acak(i, 3) * .05;
        final u = _G.tumpah - mulai, z = u - panjang;
        if (u <= 0) continue;
        final r = (besar ? (6 + _acak(i, 4) * 16) * (1 - .55 * min(1, u / (panjang + _G.jatuh))) : 2.6 + _acak(i, 4) * 3.4) / 2, kepala = min(atas + tarik * u * u / 2, dasar + r * 2);
        // selama masih tersambung, pangkal alirannya melebar di permukaan air yang menggantung
        final ekor = z > 0 ? atas + tarik * z * z / 2 : tegak.abs() < .5 ? atas : max(atas, h / 2 + (atap - (x - w / 2) * sin(beda)) / tegak - a.amp * 3);
        if (ekor < dasar && kepala > ekor) c.drawPath(besar ? _aliran(x, ekor, kepala, r, z <= 0, i) : _tetes(x, ekor, kepala, r), p);
        for (var k = 0; k < (besar ? 3 : 1); k++) {
          final v = u - _G.jatuh - k * .16;
          if (v <= 0 || v > .5) continue;
          final naik = (90 + _acak(i, 5 + k) * 110) * v - 330 * v * v, samping = (18 + _acak(i, 8 + k) * 50) * v, b = 1.2 + _acak(i, 11 + k) * 1.8;
          c.drawCircle(Offset(x - samping, dasar - a.amp - naik), b, p);
          c.drawCircle(Offset(x + samping * .8, dasar - a.amp - naik * .75), b * .8, p);
        }
      }
    }
  }
  /// Satu aliran: tepinya beriak, ujung bawahnya bulat, ekornya meruncing setelah lepas.
  Path _aliran(double x, double y0, double y1, double r, bool sambung, int i) {
    const n = 9; final q = Path(); var px = 0.0, py = 0.0;
    for (var sisi = 0; sisi < 2; sisi++) for (var k = 0; k <= n; k++) {
      final y = y0 + (y1 - r - y0) * (sisi == 0 ? k : n - k) / n, jauh = max(0.0, y - y0);
      final t = r * (sambung ? 1 + 1.6 * exp(-max(0, jauh - a.amp * 2.2) / 11) : min(1, .08 + jauh / 90)) + sin(y * .07 - _G.tumpah * 16 + i + sisi * 2) * r * .22, o = sisi == 0 ? x + t : x - t;
      if (sisi == 0 && k == 0) { q.moveTo(o, y); } else { q.quadraticBezierTo(px, py, (px + o) / 2, (py + y) / 2); }
      px = o; py = y;
      if (sisi == 0 && k == n) { q..lineTo(o, y)..cubicTo(o, y + r * 1.3, x - r, y + r * 1.3, x - r, y); px = x - r; }
    }
    return q..close();
  }
  Path _tetes(double x, double y0, double y1, double r) {
    final m = max(y0, y1 - r), e = min(y0, m - r * 2);
    return Path()..moveTo(x, e)..quadraticBezierTo(x + r * .4, m - r * 1.6, x + r, m)..cubicTo(x + r, m + r * 1.3, x - r, m + r * 1.3, x - r, m)..quadraticBezierTo(x - r * .4, m - r * 1.6, x, e)..close();
  }
  /// Campuran warnanya diam terhadap layar, hanya airnya yang bergerak.
  Paint _cat(Size s, Color x, Color z, double m) {
    final p = Paint();
    if (x == z) return p..color = x;
    final o = Offset(s.width / 2, s.height / 2), v = Offset(cos(m), -sin(m)) * (s.width / 2);
    return p..shader = ui.Gradient.linear(o - v, o + v, [x, z]);
  }
  double _ayun(double t, int ms, double bagian) => t == 0 ? 0 : sin(t % ms * 2 * pi / ms) * a.amp * bagian;
  void _lapis(Canvas c, Size s, double y, double geser, int i, Paint p) {
    final tepi = (s.width - _lebar) / 2, ujung = (s.height + _lebar) / 2 + a.amp;
    if (y >= ujung) return;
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
        if ((_G.kini.abs() < .01 && _G.tumpah < 0) || a is! _AirState || k is! RenderBox || !k.hasSize) return isi!;
        return ShaderMask(blendMode: BlendMode.srcIn, child: isi, shaderCallback: (r) {
          final sini = context.findRenderObject();
          if (sini is! RenderBox || !sini.attached || !k.attached) return ui.Gradient.linear(Offset.zero, const Offset(0, 1), [widget.kering, widget.kering]);
          final lama = _G.tumpah >= 0 && _G.tumpah < .6, bagian = _G.tumpah < 0 ? 1.0 : lama ? 1 - _G.lepas : _G.sampai;      // selama tumpah: ikut genangan yang lebih banyak airnya
          final s = k.size, m = lama ? _G.dari : _G.kini, asal = k.globalToLocal(sini.localToGlobal(Offset.zero)), bawah = Offset(-sin(m), cos(m));
          final titik = Offset(s.width / 2, s.height / 2) + bawah * (a._garis(s, m, bagian) - s.height / 2) - asal;
          return ui.Gradient.linear(titik - bawah * .5, titik + bawah * .5, [widget.kering, widget.basah]);
        });
      });
}
