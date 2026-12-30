import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'air.dart';
import 'cats.dart';
import 'fmt.dart';
import 'ikon_data.dart';
import 'l.dart';
import 'store.dart';
import 'tema.dart';

/// Susunan warna yang sedang dipakai.
Warna w = Warna(0, false);
const putih = Color(0xffffffff);
const OUT = Cubic(.2, .8, .2, 1);

/// Memasang warna, gaya ikon, dan menu menurut pilihan pengguna dan mode HP.
void pasangTema() { final d = Tema.mode == 2 || Tema.mode == 0 && WidgetsBinding.instance.platformDispatcher.platformBrightness == Brightness.dark; w = Warna(Tema.warna, d); }

/// Dipanggil di awal build tiap layar: ikut digambar ulang saat data atau tampilan berubah.
class Pantau extends InheritedNotifier<Lonceng> {
  Pantau({required super.child}) : super(notifier: Store.lonceng);
  static void on(BuildContext c) => c.dependOnInheritedWidgetOfExactType<Pantau>();
}

// ── teks. tebal: 5 biasa, 7 sedang, 8 judul, 9 angka uang yang utama ──
TextStyle gaya(double size, Color color, int tebal, {double? height}) => TextStyle(fontFamily: 'J$tebal', fontSize: size, color: color, height: height, fontFeatures: const [FontFeature.tabularFigures()], decoration: TextDecoration.none, fontWeight: FontWeight.normal, letterSpacing: 0);
Widget txt(String s, double size, Color color, int tebal, {TextAlign? align, int? max, double? height}) =>
    Text(s, style: gaya(size, color, tebal, height: height), textAlign: align, maxLines: max, overflow: max == null ? null : TextOverflow.ellipsis);
/// Beberapa baris dengan jarak baris yang lega.
Widget baris(String s, double size, Color color, [int tebal = 5, TextAlign? align]) => txt(s, size, color, tebal, height: 1.4, align: align);
/// Satu baris yang mengecil kalau sempit, supaya angka uang tidak pernah terpotong.
Widget fit(String s, double size, Color color, int tebal, {Alignment at = Alignment.centerLeft, double spasi = 0}) =>
    FittedBox(fit: BoxFit.scaleDown, alignment: at, child: Text(s, style: gaya(size, color, tebal).copyWith(letterSpacing: spasi), maxLines: 1, softWrap: false));
Widget get kosong => const SizedBox.shrink();
Widget gy(double h) => SizedBox(height: h);
Widget gx(double v) => SizedBox(width: v);

BoxDecoration kotak(Color c, double r, [Color? garis, double tebal = 1]) => BoxDecoration(color: c, borderRadius: BorderRadius.circular(r), border: garis == null ? null : Border.all(color: garis, width: tebal));

// ── ikon ──
final Map<String, Path> _bentuk = {};
Path ikonPath(String n) => _bentuk[n] ??= _urai(ikonData[n] ?? '');
Path _urai(String s) {
  final q = Path();
  for (final m in RegExp(r'([A-Z])([^A-Z]*)').allMatches(s)) {
    final v = [for (final x in m[2]!.trim().split(RegExp(r'[ ,]+'))) if (x.isNotEmpty) double.parse(x)];
    switch (m[1]) {
      case 'M': q.moveTo(v[0], v[1]);
      case 'L': q.lineTo(v[0], v[1]);
      case 'C': q.cubicTo(v[0], v[1], v[2], v[3], v[4], v[5]);
      case 'Q': q.quadraticBezierTo(v[0], v[1], v[2], v[3]);
      case 'Z': q.close();
    }
  }
  return q;
}
class _Garis extends CustomPainter {
  final String n; final Color c; final double tebal;
  _Garis(this.n, this.c, this.tebal);
  @override void paint(Canvas k, Size s) {
    k.scale(s.width / 24, s.height / 24);
    k.drawPath(ikonPath(n), Paint()..style = PaintingStyle.stroke..strokeWidth = n == 'x' ? tebal : tebal * .74..strokeCap = StrokeCap.round..strokeJoin = StrokeJoin.round..color = c..isAntiAlias = true);
  }
  @override bool shouldRepaint(_Garis o) => o.n != n || o.c != c || o.tebal != tebal;
}
/// Ikon garis yang tajam di semua ukuran layar tanpa berkas gambar.
Widget ikon(String n, Color c, double size, [double tebal = 2]) => CustomPaint(size: Size.square(size), painter: _Garis(n, c, tebal));
/// Ikon garis di atas kotak berwarna, menurut gaya ikon yang dipilih.
Widget badge(String n, Color c, int key, double size) { final (a, g) = Tema.badge(c, key, w.dark, w.note); return Container(width: size, height: size, alignment: Alignment.center, decoration: kotak(a, size * .33), child: ikon(n, g, size * .57, 2.2)); }
Widget emoji(String e, Color c, double size) => Container(width: size, height: size, alignment: Alignment.center, decoration: kotak(c.withAlpha(w.dark ? 56 : 51), size * .33), child: MediaQuery.withNoTextScaling(child: Text(e, style: TextStyle(fontSize: size * .44))));
Widget catBadge(String cat, double size) { final v = Cats.art(cat); return v == null ? emoji(Cats.icon(cat), Color(Cats.color(cat)), size) : badge(v.$1, Color(v.$2), v.$3, size); }
/// Warna batang kategori, sama dengan alas ikonnya.
Color catHue(String cat) { final v = Cats.art(cat); return v == null || Tema.ikon == 1 ? Color(Cats.vivid(cat)) : Tema.badge(Color(v.$2), v.$3, w.dark, w.note).$1; }

const _nada = [Color(0xff0797b8), Color(0xff0c9a68), Color(0xff7c3aed), Color(0xff1877f2), Color(0xfff0560b), Color(0xff4f46e5), Color(0xffe0218a)];
const _nadaIkon = {'m-budget': 0, 'm-scan': 0, 'sparkles': 0, 'phone': 0, 'm-tabungan': 1, 'coins': 1, 'repeat': 2, 'bell': 2, 'c-dompet': 3, 'wallet': 3, 'refresh-cw': 3, 'm-riwayat': 3, 'm-data': 4, 'cloud-download': 3, 'm-log': 5, 'eye-off': 5, 'm-tampil': 6, 'id-card': 6, 'wrench': 6};
/// Ikon menu berwarna. PDF selalu merah dan Excel selalu hijau, apa pun gaya ikonnya.
Widget tanda(String n, double size) {
  if (n == 'file-text' || n == 'file-spreadsheet') return Container(width: size, height: size, alignment: Alignment.center, decoration: kotak(n == 'file-text' ? const Color(0xffdc2626) : const Color(0xff15803d), size / 3), child: ikon(n, putih, size * .57, 2.2));
  final k = _nadaIkon[n] ?? 5;
  return badge(n, n == 'm-atur' ? const Color(0xff5b6b80) : n == 'log-out' || n == 'trash-2' ? const Color(0xffdc2626) : _nada[k], k, size);
}

// ── sentuhan: mengecil sedikit saat ditekan ──
class Tap extends StatefulWidget {
  final Widget child; final VoidCallback? on, lama; final String? label; final bool pilih;
  const Tap({super.key, required this.child, this.on, this.lama, this.label, this.pilih = false});
  @override State<Tap> createState() => _TapState();
}
class _TapState extends State<Tap> {
  bool d = false;
  void _set(bool v) { if (mounted && d != v) setState(() => d = v); }
  @override Widget build(BuildContext c) => Semantics(button: true, label: widget.label, selected: widget.pilih ? true : null, excludeSemantics: widget.label != null, onTap: widget.on,
      child: GestureDetector(behavior: HitTestBehavior.opaque, onTapDown: (_) => _set(true), onTapUp: (_) => _set(false), onTapCancel: () => _set(false), onTap: widget.on, onLongPress: widget.lama,
          child: AnimatedScale(scale: d ? .97 : 1, duration: Duration(milliseconds: d ? 90 : 180), curve: OUT, child: AnimatedOpacity(opacity: d ? .82 : 1, duration: const Duration(milliseconds: 90), child: widget.child))));
}
Widget ikonBtn(String n, Color c, String label, VoidCallback on, {double size = 22, double kotakan = 46, Color? alas, double tebal = 2}) =>
    Tap(on: on, label: label, child: Container(width: kotakan, height: kotakan, alignment: Alignment.center, decoration: kotak(alas ?? Colors.transparent, kotakan / 2), child: ikon(n, c, size, tebal)));
Widget btn(String s, bool utama, VoidCallback on, {Color? warna, Color? alas, bool redup = false}) =>
    Tap(on: on, child: Opacity(opacity: redup ? .5 : 1, child: Container(height: 56, padding: const EdgeInsets.symmetric(horizontal: 12), alignment: Alignment.center, decoration: kotak(alas ?? (utama ? w.note : w.raised), 28), child: fit(s, 17, warna ?? (utama ? putih : w.text), 8, at: Alignment.center))));
Widget bahaya(String s, VoidCallback on) => btn(s, false, on, warna: w.red, alas: w.redBg);
Widget chip(String s, bool on, VoidCallback f) =>
    Tap(on: f, pilih: on, child: Container(height: 42, padding: const EdgeInsets.symmetric(horizontal: 16), alignment: Alignment.center, decoration: kotak(on ? w.note : w.raised, 21), child: txt(s, 15, on ? putih : w.text, 7, max: 1)));
Widget kartu(List<Widget> c) => Container(padding: const EdgeInsets.all(18), decoration: kotak(w.surface, 28), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: c));
Widget hampa(String n, String judul, String isi) => Padding(padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 36), child: Column(children: [
  Container(width: 68, height: 68, alignment: Alignment.center, decoration: kotak(w.raised, 24), child: ikon(n, w.link, 30)), gy(16), txt(judul, 18, w.text, 8, align: TextAlign.center), gy(6), baris(isi, 15, w.sub, 5, TextAlign.center)]));
/// Pilihan berdampingan dalam satu bilah.
Widget segmen(List<String> n, int on, void Function(int) f, {double tinggi = 44, double tepi = 4, Color? alas}) => Container(padding: EdgeInsets.all(tepi), decoration: kotak(alas ?? w.raised, tinggi / 2 + tepi), child: Row(children: [
  for (var i = 0; i < n.length; i++) Expanded(child: Tap(on: () { if (i != on) f(i); }, pilih: i == on, child: Container(height: tinggi, padding: const EdgeInsets.symmetric(horizontal: 4), alignment: Alignment.center, decoration: kotak(i == on ? w.note : Colors.transparent, tinggi / 2), child: fit(n[i], 15, i == on ? putih : w.text, 7, at: Alignment.center))))]));

/// Sakelar.
class Sakelar extends StatelessWidget {
  final bool on; final VoidCallback? f; final String label;
  const Sakelar(this.on, this.f, this.label);
  @override Widget build(BuildContext c) => Semantics(toggled: on, label: label, child: GestureDetector(onTap: f, behavior: HitTestBehavior.opaque, child: AnimatedContainer(duration: const Duration(milliseconds: 220), curve: OUT, width: 50, height: 30, padding: const EdgeInsets.all(4), decoration: kotak(on ? w.note : w.off, 15),
      child: AnimatedAlign(duration: const Duration(milliseconds: 220), curve: OUT, alignment: on ? Alignment.centerRight : Alignment.centerLeft, child: Container(width: 22, height: 22, decoration: kotak(putih, 11))))));
}

// ── kolom isian ──
Widget label(String s) => Padding(padding: const EdgeInsets.fromLTRB(2, 18, 0, 8), child: txt(s, 14, w.sub, 7));
class Isian extends StatefulWidget {
  final TextEditingController c; final String hint; final bool sandi, angka, banyak, huruf; final int max; final void Function(String)? on; final VoidCallback? kirim; final List<TextInputFormatter> aturan;
  final double tinggi, ukuran; final int tebal; final Color? alas; final TextAlign rata; final EdgeInsets? tepi; final TextInputAction? aksi; final Iterable<String>? isi; final double lengkung; final TextCapitalization kapital; final FocusNode? fokus;
  const Isian(this.c, this.hint, {this.sandi = false, this.angka = false, this.banyak = false, this.huruf = false, this.max = 200, this.on, this.kirim, this.aturan = const [], this.tinggi = 54, this.ukuran = 16, this.tebal = 5, this.alas, this.rata = TextAlign.start, this.tepi, this.aksi, this.isi, this.lengkung = 18, this.kapital = TextCapitalization.none, this.fokus});
  @override State<Isian> createState() => _IsianState();
}
class _IsianState extends State<Isian> {
  bool tutup = true;
  @override Widget build(BuildContext c) {
    final i = widget;
    final f = TextField(controller: i.c, focusNode: i.fokus, obscureText: i.sandi && tutup, autocorrect: i.huruf, enableSuggestions: i.huruf, keyboardType: i.angka ? TextInputType.number : i.banyak ? TextInputType.multiline : TextInputType.text,
        textCapitalization: i.huruf ? TextCapitalization.sentences : i.kapital, maxLines: i.banyak ? null : 1, textAlign: i.rata, textInputAction: i.banyak ? TextInputAction.newline : i.aksi, autofillHints: i.isi,
        inputFormatters: [LengthLimitingTextInputFormatter(i.max), if (i.angka) Ribuan(), ...i.aturan], onChanged: i.on, onSubmitted: i.kirim == null ? null : (_) => i.kirim!(), cursorColor: w.link, keyboardAppearance: w.dark ? Brightness.dark : Brightness.light,
        style: gaya(i.ukuran, w.text, i.tebal, height: i.banyak ? 1.3 : null), decoration: InputDecoration(isDense: true, border: InputBorder.none, hintText: i.hint, hintStyle: gaya(i.ukuran, w.sub, i.tebal), hintMaxLines: 1, contentPadding: EdgeInsets.symmetric(vertical: i.banyak ? 13 : 8)));
    return Container(constraints: BoxConstraints(minHeight: i.tinggi), alignment: Alignment.center, padding: i.tepi ?? EdgeInsets.only(left: 16, right: i.sandi ? 4 : 16), decoration: kotak(i.alas ?? w.surface, i.lengkung), child: !i.sandi ? f : Row(children: [Expanded(child: f),
      ikonBtn(tutup ? 'eye' : 'eye-off', tutup ? w.sub : w.link, tutup ? L.t('Lihat password') : L.t('Sembunyikan password'), () => setState(() => tutup = !tutup), size: 21)]));
  }
}
/// Titik ribuan muncul sendiri saat mengetik.
class Ribuan extends TextInputFormatter {
  @override TextEditingValue formatEditUpdate(TextEditingValue old, TextEditingValue now) {
    final kanan = RegExp(r'\d').allMatches(now.text.substring(min(max(0, now.selection.end), now.text.length))).length, n = Fmt.digits(now.text), t = n > 0 ? Fmt.num(n) : '';
    var pos = t.length, k = kanan;
    while (k > 0 && pos > 0) { pos--; if (t[pos] != Fmt.sep) k--; }
    return TextEditingValue(text: t, selection: TextSelection.collapsed(offset: pos));
  }
}
Widget uang(TextEditingController c) => Isian(c, '0', angka: true, max: 20, ukuran: 20, tebal: 7);
/// Baris yang membuka pilihan saat disentuh.
Widget pilih(String n, String isi, VoidCallback on) => Tap(on: on, child: Container(height: 54, padding: const EdgeInsets.fromLTRB(16, 0, 12, 0), decoration: kotak(w.surface, 18), child: Row(children: [ikon(n, w.sub, 20), gx(12), Expanded(child: txt(isi, 16, w.text, 5, max: 1)), gx(6), ikon('chevron-right', w.sub, 18)])));
void tutupKeyboard() => FocusManager.instance.primaryFocus?.unfocus();

// ── lembar dari bawah ──
final akar = GlobalKey<NavigatorState>();
class _Lembar<T> extends PopupRoute<T> {
  final WidgetBuilder b; final bool penuh;
  _Lembar(this.b, this.penuh);
  @override Color? get barrierColor => w.dark ? const Color(0xb3000000) : const Color(0x80081016);
  @override bool get barrierDismissible => !penuh;
  @override String? get barrierLabel => L.t('Tutup');
  @override Duration get transitionDuration => const Duration(milliseconds: 320);
  @override Duration get reverseTransitionDuration => const Duration(milliseconds: 220);
  @override Widget buildPage(BuildContext c, Animation<double> a, Animation<double> s) => b(c);
  @override Widget buildTransitions(BuildContext c, Animation<double> a, Animation<double> s, Widget child) => SlideTransition(position: Tween(begin: const Offset(0, 1), end: Offset.zero).animate(CurvedAnimation(parent: a, curve: OUT, reverseCurve: Curves.easeIn)), child: child);
}
Future<T?> bukaLembar<T>(WidgetBuilder b, {bool penuh = false}) async {
  tutupKeyboard();
  Store.hold++; Air.tertutup++;
  try { return await akar.currentState!.push(_Lembar<T>(b, penuh)); } finally { Store.hold--; Air.tertutup--; tutupKeyboard(); }
}
void tutup([dynamic hasil]) => akar.currentState?.pop(hasil);

/// Lembar biasa: judul, tombol X, isi yang bisa digulir, dan tombol di bawah.
class Lembar extends StatelessWidget {
  final String judul; final List<Widget> isi; final Widget? kaki, atas; final bool penuh, tinggi;
  const Lembar(this.judul, this.isi, {this.kaki, this.atas, this.penuh = false, this.tinggi = false});
  @override Widget build(BuildContext c) {
    final m = MediaQuery.of(c), kb = m.viewInsets.bottom, bawah = kb > 0 ? kb : m.padding.bottom;
    final k = Column(mainAxisSize: penuh || tinggi ? MainAxisSize.max : MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Padding(padding: EdgeInsets.fromLTRB(20, penuh ? 10 : 18, 10, 6), child: Row(children: [Expanded(child: txt(judul, 23, w.text, 8, max: 2)), gx(8), ikonBtn('x', w.red, L.t('Tutup'), () => Navigator.of(c).pop(), size: 27, kotakan: 48, tebal: 4)])),
      if (atas != null) Padding(padding: const EdgeInsets.fromLTRB(20, 4, 20, 4), child: atas),
      Flexible(fit: penuh || tinggi ? FlexFit.tight : FlexFit.loose, child: SingleChildScrollView(keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag, padding: const EdgeInsets.fromLTRB(20, 6, 20, 20), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: isi))),
      if (kaki != null) Padding(padding: const EdgeInsets.fromLTRB(20, 8, 20, 16), child: kaki),
    ]);
    return Align(alignment: Alignment.bottomCenter, child: Material(type: MaterialType.transparency, child: Container(constraints: BoxConstraints(maxWidth: 640, maxHeight: penuh ? double.infinity : m.size.height - m.padding.top - 28), padding: EdgeInsets.only(top: penuh ? m.padding.top : 0, bottom: bawah),
        decoration: BoxDecoration(color: penuh ? w.bg : w.sheet, borderRadius: penuh ? null : const BorderRadius.vertical(top: Radius.circular(32)), border: w.dark && !penuh ? Border.all(color: w.line) : null), child: k)));
  }
}
Widget duaTombol(Widget a, Widget b, [int kanan = 1]) => Row(children: [Expanded(child: a), gx(10), Expanded(flex: kanan, child: b)]);

Future<bool> yakin(String judul, String isi, String ok, {bool merah = false, int tunggu = 0}) async => await bukaLembar<bool>((c) => _Yakin(judul, isi, ok, merah, tunggu)) ?? false;
class _Yakin extends StatefulWidget {
  final String judul, isi, ok; final bool merah; final int tunggu;
  const _Yakin(this.judul, this.isi, this.ok, this.merah, this.tunggu);
  @override State<_Yakin> createState() => _YakinState();
}
class _YakinState extends State<_Yakin> {
  late int n = widget.tunggu; Timer? t;
  @override void initState() { super.initState(); if (n > 0) t = Timer.periodic(const Duration(seconds: 1), (k) { setState(() => n--); if (n <= 0) k.cancel(); }); }
  @override void dispose() { t?.cancel(); super.dispose(); }
  @override Widget build(BuildContext c) {
    void ya() { if (n <= 0) Navigator.of(c).pop(true); }
    final s = n > 0 ? '${widget.ok} ($n)' : widget.ok;
    return Lembar(widget.judul, [baris(widget.isi, 16, w.sub)], kaki: duaTombol(btn(L.t('Batal'), false, () => Navigator.of(c).pop(false)), widget.merah ? Opacity(opacity: n > 0 ? .5 : 1, child: bahaya(s, ya)) : btn(s, true, ya)));
  }
}

/// Daftar pilihan dari bawah. cari = kata yang ikut dicari untuk tiap pilihan; kalau diisi, ada kolom pencarian di atasnya.
Future<int?> pilihSatu(String judul, List<String> opsi, int sel, {String? petunjuk, List<String>? cari}) => bukaLembar<int>((c) => _PilihSatu(judul, opsi, sel, petunjuk, cari));
class _PilihSatu extends StatefulWidget {
  final String judul; final List<String> opsi; final int sel; final String? petunjuk; final List<String>? cari;
  const _PilihSatu(this.judul, this.opsi, this.sel, this.petunjuk, this.cari);
  @override State<_PilihSatu> createState() => _PilihSatuState();
}
class _PilihSatuState extends State<_PilihSatu> {
  final q = TextEditingController();
  @override void dispose() { q.dispose(); super.dispose(); }
  @override Widget build(BuildContext c) {
    final k = q.text.trim().toLowerCase(), ada = [for (var i = 0; i < widget.opsi.length; i++) if (k.isEmpty || widget.cari![i].contains(k)) i];
    return Lembar(widget.judul, tinggi: widget.cari != null, atas: widget.cari == null ? null : KolomCari(q, widget.petunjuk!, () => setState(() {})), [
      for (final i in ada) Padding(padding: const EdgeInsets.only(top: 2), child: Tap(on: () => Navigator.of(c).pop(i), pilih: i == widget.sel, child: Container(constraints: const BoxConstraints(minHeight: 52), padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8), decoration: kotak(i == widget.sel ? w.raised : Colors.transparent, 18),
          child: Row(children: [Expanded(child: txt(widget.opsi[i], 16, i == widget.sel ? w.link : w.text, i == widget.sel ? 7 : 5)), if (i == widget.sel) ikon('check', w.link, 20)])))),
      if (ada.isEmpty) Padding(padding: const EdgeInsets.only(top: 28), child: txt(L.t('Tidak ada layanan yang cocok'), 15, w.sub, 5, align: TextAlign.center)),
    ]);
  }
}
class KolomCari extends StatelessWidget {
  final TextEditingController c; final String hint; final VoidCallback on; final double tinggi, lengkung; final Widget? kanan;
  const KolomCari(this.c, this.hint, this.on, {this.tinggi = 50, this.lengkung = 18, this.kanan});
  @override Widget build(BuildContext x_) => Container(height: tinggi, padding: EdgeInsets.fromLTRB(16, 0, kanan == null ? 8 : 5, 0), decoration: kotak(w.surface, lengkung), child: Row(children: [ikon('search', w.sub, 20), gx(10), Expanded(child: Isian(c, hint, max: 60, tinggi: tinggi, alas: Colors.transparent, tepi: EdgeInsets.zero, on: (_) => on())), if (kanan != null) kanan!]));
}

// ── pemberitahuan kecil di atas layar ──
OverlayEntry? _pesan;
void pesan(String s, [bool buruk = false]) => _tampil(s, buruk ? 'triangle-alert' : 'circle-check', buruk ? w.red : w.green, buruk ? w.redBg : w.greenBg, buruk ? 3800 : 2400);
void sibuk(String s) => _tampil(s, 'hourglass', w.link, w.raised, 2400);
void kabar(String s) => _tampil(s, 'log-out', w.sub, w.raised, 2400);
void _tampil(String s, String n, Color c, Color alas, int ms) {
  final o = akar.currentState?.overlay;
  if (o == null) return;
  _pesan?.remove();
  late OverlayEntry e;
  e = OverlayEntry(builder: (_) => _Pesan(s, n, c, alas, ms, () { if (_pesan == e) { _pesan = null; e.remove(); } }));
  _pesan = e;
  o.insert(e);
}
class _Pesan extends StatefulWidget {
  final String s, n; final Color c, alas; final int ms; final VoidCallback habis;
  const _Pesan(this.s, this.n, this.c, this.alas, this.ms, this.habis);
  @override State<_Pesan> createState() => _PesanState();
}
class _PesanState extends State<_Pesan> with SingleTickerProviderStateMixin {
  late final a = AnimationController(vsync: this, duration: const Duration(milliseconds: 300), reverseDuration: const Duration(milliseconds: 220))..forward();
  Timer? t;
  @override void initState() { super.initState(); t = Timer(Duration(milliseconds: widget.ms), () async { await a.reverse(); widget.habis(); }); }
  @override void dispose() { t?.cancel(); a.dispose(); super.dispose(); }
  @override Widget build(BuildContext c) {
    final k = CurvedAnimation(parent: a, curve: OUT);
    return Positioned(top: MediaQuery.of(c).padding.top + 12 + (Store.hold > 0 ? 50 : 0), left: 20, right: 20, child: IgnorePointer(child: AnimatedBuilder(animation: k, builder: (_, ch) => Opacity(opacity: k.value.clamp(0, 1), child: Transform.translate(offset: Offset(0, -70 * (1 - k.value)), child: ch)),
        child: Center(child: Material(type: MaterialType.transparency, child: Semantics(liveRegion: true, child: Container(padding: const EdgeInsets.fromLTRB(14, 12, 18, 12), decoration: kotak(widget.alas, 24, widget.c.withAlpha(115)).copyWith(boxShadow: const [BoxShadow(color: Color(0x33000000), blurRadius: 18, offset: Offset(0, 6))]),
            child: Row(mainAxisSize: MainAxisSize.min, children: [ikon(widget.n, widget.c, 20), gx(10), Flexible(child: txt(widget.s, 14.5, w.text, 7))]))))))));
  }
}

// ── halaman ──
/// Judul halaman; sub-halaman mendapat tombol kembali.
Widget judul(BuildContext c, String s, {bool sub = true, Widget? kanan}) => ConstrainedBox(constraints: const BoxConstraints(minHeight: 48), child: Row(children: [
  if (sub) ...[ikonBtn('back', w.text, L.t('Kembali'), () => Navigator.of(c).maybePop(), size: 23, alas: w.raised, tebal: 2.6), gx(12)], Expanded(child: fit(s, sub ? 24 : 28, w.text, 8)), if (kanan != null) ...[gx(8), kanan]]));
Widget plus(String label, VoidCallback on) => ikonBtn('plus', putih, label, on, alas: w.note, tebal: 3);
Widget bagian(String s) => Padding(padding: const EdgeInsets.only(top: 24, bottom: 2), child: txt(s, 19, w.text, 8));
/// Baris menu: ikon berwarna, judul, keterangan, dan isi di kanan.
Widget butir(String n, String judul, String sub, VoidCallback? on, {Widget? kanan, Color? warna, bool panah = true}) => Tap(on: on, child: Container(constraints: const BoxConstraints(minHeight: 69), padding: const EdgeInsets.symmetric(vertical: 9), decoration: BoxDecoration(border: Border(bottom: BorderSide(color: w.line, width: 1.5))), child: Row(children: [
  tanda(n, 42), gx(14), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [txt(judul, 17, warna ?? w.text, 7), if (sub.isNotEmpty) ...[gy(3), txt(sub, 14, w.sub, 5)]])), if (kanan != null) ...[gx(10), kanan] else if (panah) ...[gx(8), ikon('chevron-right', w.sub, 20)]])));

/// Halaman gulir biasa. Memberi tahu menu bawah arah gulirannya.
class Halaman extends StatelessWidget {
  final List<Widget> isi; final Future<void> Function()? tarik; final bool penuh; final Widget? kaki; final ScrollController? c;
  const Halaman(this.isi, {this.tarik, this.penuh = false, this.kaki, this.c});
  @override Widget build(BuildContext k) {
    final m = MediaQuery.of(k), p = EdgeInsets.fromLTRB(penuh ? 0 : 20, penuh ? 0 : m.padding.top + 12, penuh ? 0 : 20, 104 + m.padding.bottom);
    Widget g = SingleChildScrollView(controller: c, primary: c == null ? null : false, physics: const AlwaysScrollableScrollPhysics(), keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag, padding: p, child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: isi));
    if (tarik != null) g = RefreshIndicator(onRefresh: tarik!, color: putih, backgroundColor: w.note, edgeOffset: m.padding.top, child: g);
    return Material(color: w.bg, child: kaki == null ? g : Stack(children: [g, Positioned(left: 0, right: 0, bottom: 0, child: Container(color: w.bg, padding: EdgeInsets.fromLTRB(20, 10, 20, 16 + m.padding.bottom), child: kaki))]));
  }
}
