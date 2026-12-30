import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';

import 'api.dart';
import 'inti.dart';
import 'l.dart';
import 'lain.dart';
import 'tema.dart';
import 'ui.dart';

/// Halaman masuk; form yang sama dipakai untuk membuat akun dengan kode undangan.
class Masuk extends StatefulWidget {
  final String? why;
  const Masuk(this.why, {super.key});
  /// Gerakan kembali di form daftar: kembali ke form masuk. false = sudah di form masuk.
  static bool Function()? mundur;
  @override State<Masuk> createState() => _MasukState();
}
class _MasukState extends State<Masuk> with SingleTickerProviderStateMixin {
  final kode = TextEditingController(), user = TextEditingController(), pass = TextEditingController(), pass2 = TextEditingController();
  late final goyang = AnimationController(vsync: this, duration: const Duration(milliseconds: 320));
  bool daftar = false, sibuk_ = false;
  late String galat = widget.why ?? '';
  // bangunkan server selagi pengguna mengetik, supaya tombol Masuk langsung cepat
  @override void initState() { super.initState(); Masuk.mundur = () { if (!daftar) return false; _mode(false); return true; }; unawaited(Api.ping('login')); unawaited(Api.ping('data')); }
  @override void dispose() { Masuk.mundur = null; for (final x in [kode, user, pass, pass2]) x.dispose(); goyang.dispose(); super.dispose(); }
  void _mode(bool d) { if (!sibuk_) setState(() { daftar = d; galat = ''; pass.clear(); pass2.clear(); }); }
  void _gagal(String s) { if (!mounted) return; setState(() { sibuk_ = false; galat = s; }); goyang.forward(from: 0); }
  Future<void> _go() async {
    if (sibuk_) return;
    final u = user.text.trim(), p = pass.text;
    if (daftar) {
      final e = kode.text.trim().isEmpty ? L.t('Isi kode undangan') : !polaUsername.hasMatch(u.toLowerCase()) ? L.t('Username 3 sampai 32 karakter: huruf kecil, angka, titik, strip, atau garis bawah') : p.length < 10 ? L.t('Password minimal 10 karakter') : p != pass2.text ? L.t('Ulangan password tidak sama') : '';
      if (e.isNotEmpty) return _gagal(e);
    } else if (u.isEmpty || p.isEmpty) { return _gagal(L.t('Isi username dan password')); }
    setState(() { sibuk_ = true; galat = ''; });
    try {
      final d = daftar ? await Api.call('register', 'POST', {'code': kode.text.trim(), 'username': u.toLowerCase(), 'password': p}) : await Api.call('login', 'POST', {'username': u, 'password': p});
      tutupKeyboard();
      await Inti.sudahMasuk(Map<String, dynamic>.from(d['user'] as Map));
    } on Err catch (e) {
      if (daftar) return _gagal(e.message);
      if (e.status == 401) pass.clear();
      _gagal(e.offline ? L.t('Tidak ada koneksi internet') : e.status == 429 ? L.t('Terlalu banyak percobaan, coba lagi 15 menit lagi') : e.status == 403 ? e.message : e.status == 401 || e.status == 400 ? L.t('Username atau password salah') : L.t('Server bermasalah, coba lagi'));
    } catch (e) { _gagal(L.t('Server bermasalah, coba lagi')); }
  }
  @override Widget build(BuildContext c) {
    Pantau.on(c);
    final m = MediaQuery.of(c), label_ = daftar ? L.c('Login', 'Daftar') : L.c('Login', 'Masuk');
    return Material(color: w.bg, child: LayoutBuilder(builder: (_, k) => SingleChildScrollView(keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag, padding: EdgeInsets.fromLTRB(26, m.padding.top + 32, 26, 40 + max(m.viewInsets.bottom, m.padding.bottom)),
        child: ConstrainedBox(constraints: BoxConstraints(minHeight: max(0, k.maxHeight - m.padding.top - 72 - max(m.viewInsets.bottom, m.padding.bottom))), child: Center(child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 460), child: AutofillGroup(child: AnimatedBuilder(animation: goyang, builder: (_, ch) => Transform.translate(offset: Offset(goyang.isAnimating ? sin(goyang.value * pi * 5) * 12 * (1 - goyang.value) : 0, 0), child: ch), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, mainAxisAlignment: MainAxisAlignment.center, children: [
          Center(child: Container(width: 104, height: 104, padding: const EdgeInsets.all(12), decoration: kotak(Warna(Tema.warna, false).hero, 34), child: Image.asset('assets/img/logo.png'))), gy(22),
          txt('x-dape', 34, w.text, 8, align: TextAlign.center), gy(8),
          txt(daftar ? L.t('Buat akun dengan kode undangan') : L.t('Catat uang masuk dan keluar'), 15, w.sub, 5, align: TextAlign.center), gy(30),
          if (daftar) ...[Isian(kode, L.t('Kode undangan'), max: 12, kapital: TextCapitalization.characters, aksi: TextInputAction.next), gy(12)],
          Isian(user, L.t('Masukkan username'), max: 64, aksi: TextInputAction.next, isi: const [AutofillHints.username]), gy(12),
          Isian(pass, daftar ? L.t('Password, minimal 10 karakter') : L.t('Masukkan password'), sandi: true, aksi: daftar ? TextInputAction.next : TextInputAction.go, kirim: daftar ? null : _go, isi: [daftar ? AutofillHints.newPassword : AutofillHints.password]),
          if (daftar) ...[gy(12), Isian(pass2, L.t('Ulangi password'), sandi: true, aksi: TextInputAction.go, kirim: _go, isi: const [AutofillHints.newPassword])],
          Container(constraints: const BoxConstraints(minHeight: 18), margin: const EdgeInsets.fromLTRB(0, 12, 0, 14), child: Semantics(liveRegion: true, child: baris(galat, 15, w.red, 7, TextAlign.center))),
          btn(sibuk_ ? L.t('Memuat') + '...' : label_, true, _go), gy(10),
          Tap(on: () => _mode(!daftar), child: Container(height: 48, alignment: Alignment.center, child: txt(daftar ? L.t('Sudah punya akun? Masuk') : L.t('Punya kode undangan? Daftar'), 15, w.link, 7))),
          if (daftar) Tap(on: privasi, child: baris(L.t('Dengan mendaftar, Anda menyetujui kebijakan privasi. Tekan untuk membaca.'), 13, w.sub, 5, TextAlign.center)),
        ])))))))));
  }
}

/// Animasi layar penuh: centang saat masuk, panah keluar pintu merah saat logout.
class Tirai extends StatefulWidget {
  final bool masuk; final String judul, kecil; final VoidCallback tertutup, habis;
  const Tirai(this.masuk, this.judul, this.kecil, this.tertutup, this.habis);
  @override State<Tirai> createState() => _TiraiState();
}
class _TiraiState extends State<Tirai> with TickerProviderStateMixin {
  late final a = AnimationController(vsync: this, duration: const Duration(milliseconds: 800))..forward(), h = AnimationController(vsync: this, duration: const Duration(milliseconds: 220));
  Timer? t1, t2;
  @override void initState() { super.initState(); t1 = Timer(const Duration(milliseconds: 380), widget.tertutup); t2 = Timer(const Duration(milliseconds: 1000), () async { await h.forward(); widget.habis(); }); }
  @override void dispose() { t1?.cancel(); t2?.cancel(); a.dispose(); h.dispose(); super.dispose(); }
  @override Widget build(BuildContext c) => FadeTransition(opacity: Tween(begin: 1.0, end: 0.0).animate(h), child: AnimatedBuilder(animation: a, builder: (_, __) => CustomPaint(size: Size.infinite, painter: _TiraiLukis(widget, OUT.transform(a.value)))));
}
class _TiraiLukis extends CustomPainter {
  final Tirai d; final double t;
  _TiraiLukis(this.d, this.t);
  static double _ruas(double t, double a, double b) => ((t - a) / (b - a)).clamp(0, 1).toDouble();
  @override bool? hitTest(Offset p) => true;
  @override void paint(Canvas c, Size s) {
    final cx = s.width / 2, cy = s.height * .44, k = _ruas(t, .45, .75);
    const R = 46.0;
    c.drawCircle(Offset(cx, s.height * .72), sqrt(s.width * s.width + s.height * s.height) * _ruas(t, 0, .55), Paint()..color = d.masuk ? w.note : const Color(0xffd63a30));
    if (k <= 0) return;
    c.drawCircle(Offset(cx, cy), R * (.6 + .4 * k), Paint()..color = d.masuk ? Tema.mix(w.note, putih, .22) : const Color(0xffe9685f));
    final q = Path(), p = Paint()..style = PaintingStyle.stroke..strokeCap = StrokeCap.round..strokeJoin = StrokeJoin.round..strokeWidth = 6..color = putih;
    if (d.masuk) { q..moveTo(cx - R * .42, cy + R * .02)..lineTo(cx - R * .1, cy + R * .34)..lineTo(cx + R * .45, cy - R * .3); }
    else { q..moveTo(cx - R * .02, cy - R * .42)..lineTo(cx - R * .42, cy - R * .42)..lineTo(cx - R * .42, cy + R * .42)..lineTo(cx - R * .02, cy + R * .42); }
    final m = q.computeMetrics().first, f = d.masuk ? _ruas(t, .55, .95) : _ruas(t, .45, .72);
    if (f > 0) c.drawPath(m.extractPath(0, m.length * f), p);
    final go = _ruas(t, .6, 1);
    if (!d.masuk && go > 0) {
      final x = cx - R * .3 + R * .8 * go;
      const a = R * .2;
      p.color = putih.withAlpha((min(1, go * 2.5) * 255).round());
      c..drawLine(Offset(x - R * .52, cy), Offset(x, cy), p)..drawLine(Offset(x - a, cy - a), Offset(x, cy), p)..drawLine(Offset(x - a, cy + a), Offset(x, cy), p);
    }
    final warna = putih.withAlpha((k * 255).round());
    for (final (s_, y, z, b) in [(d.judul, cy + R + 48, 23.0, 8), (d.kecil, cy + R + 73, 14.5, 5)]) {
      final g = TextPainter(text: TextSpan(text: s_, style: gaya(z, warna, b)), textAlign: TextAlign.center, textDirection: TextDirection.ltr)..layout(maxWidth: s.width - 40);
      g.paint(c, Offset(cx - g.width / 2, y - z));
    }
  }
  @override bool shouldRepaint(_TiraiLukis o) => o.t != t;
}
