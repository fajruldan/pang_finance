import 'package:flutter/material.dart';

import 'beranda.dart';
import 'fmt.dart';
import 'inti.dart';
import 'air.dart';
import 'l.dart';
import 'store.dart';
import 'tema.dart';
import 'transaksi.dart';
import 'ui.dart';

/// Pilih warna, gaya ikon, dan bentuk menu bawah. Contohnya langsung berubah; baru dipasang setelah tombol di bawah ditekan.
class LayarTampilan extends StatefulWidget {
  const LayarTampilan();
  static String ringkas() => '${L.t(Tema.nama[Tema.warna])}, ${Tema.mode == 0 ? L.t('ikut HP') : Tema.mode == 1 ? L.t('mode terang') : L.t('mode gelap')}';
  @override State<LayarTampilan> createState() => _LayarTampilanState();
}
class _LayarTampilanState extends State<LayarTampilan> {
  static int tab = 0;
  static const _kat = [('🍔 Makanan', 'Makanan'), ('🛵 Transport', 'Transport'), ('🛒 Belanja', 'Belanja'), ('💡 Tagihan & Utilitas', 'Tagihan'), ('🏠 Rumah', 'Rumah')];
  final _asal = (Tema.warna, Tema.ikon, Tema.bar, Tema.mode);
  bool _pakai = false;
  @override void initState() { super.initState(); WidgetsBinding.instance.addPostFrameCallback((_) => Inti.tanpaMenu.value = true); }
  @override void dispose() {
    if (!_pakai) { Tema.warna = _asal.$1; Tema.ikon = _asal.$2; Tema.bar = _asal.$3; Tema.mode = _asal.$4; }                   // keluar tanpa memasang: kembali seperti semula
    WidgetsBinding.instance.addPostFrameCallback((_) { Inti.tanpaMenu.value = false; Inti.gantiTema(); });
    super.dispose();
  }
  void _coba(VoidCallback f) { f(); pasangTema(); setState(() {}); }

  final _air = GlobalKey();
  Widget _contoh() {
    final hide = Store.flag('hide'), t = Fmt.today(); final (a, b) = Store.sum(Store.range('${t.substring(0, 7)}-01', t));
    Widget k(String s, int v, Color c) => Expanded(child: Container(padding: const EdgeInsets.fromLTRB(8, 6, 8, 7), decoration: kotak(w.card, 17), child: Column(children: [txt(s, 13, w.text, 5), fit(hide ? 'Rp ••••••' : Fmt.rp(v), 15, c, 9, at: Alignment.center)])));
    return Container(height: 308, clipBehavior: Clip.antiAlias, decoration: kotak(w.bg, 30, w.line), child: Column(children: [
      SizedBox(height: 176, child: Stack(children: [Positioned.fill(child: airTema(key: _air, muka: 84, bawah: 26, atas: 29, jarak: 10, amp: 5.5)), Padding(padding: const EdgeInsets.fromLTRB(14, 13, 14, 12), child: Column(children: [Tinta(_air, w.text, txt(L.t('Total saldo'), 14, w.text, 7)), gy(1), Tinta(_air, w.text, fit(hide ? 'Rp ••••••••' : Fmt.signed(Beranda.saldo(1)), 31, w.text, 9, at: Alignment.center)), const Spacer(), Row(children: [k(L.t('Masuk'), a, w.green), gx(8), k(L.t('Keluar'), b, w.red)])]))])),
      gy(10), Padding(padding: const EdgeInsets.symmetric(horizontal: 10), child: Row(children: [for (final x in _kat) Expanded(child: Column(children: [catBadge(x.$1, 42), gy(3), fit(L.t(x.$2), 12, w.text, 7, at: Alignment.center)]))])),
      const Spacer(), _mini(Tema.bar),
    ]));
  }
  /// Gambar kecil menu bawah.
  Widget _mini(int g) {
    Widget tambah() => g == Tema.PENUH ? Container(width: 80, height: 36, decoration: kotak(w.note, 18), child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [ikon('plus', putih, 16, 3.2), gx(3), txt(L.t('Catat'), 14, putih, 8)])) : Container(width: g == Tema.MELAYANG ? 44 : 38, height: g == Tema.MELAYANG ? 44 : 38, alignment: Alignment.center, decoration: kotak(w.note, 22), child: ikon('plus', putih, 20, 3));
    Widget i(String n, bool on) => Expanded(child: Center(child: ikon(n, on ? w.link : w.sub, 21, 2.2)));
    final isi = Row(children: [i('c-rumah', true), i('m-riwayat', false), if (g == Tema.PENUH) tambah() else if (g == Tema.KAPSUL) Expanded(child: Center(child: tambah())), i('m-rekap', false), i('m-menu', false)]);
    if (g == Tema.PENUH) return Container(height: 50, decoration: BoxDecoration(border: Border(top: BorderSide(color: w.line, width: 1.5))), child: isi);
    return Padding(padding: const EdgeInsets.fromLTRB(12, 0, 12, 8), child: SizedBox(height: 44, child: Row(children: [Expanded(child: Container(decoration: kotak(w.card, 22, w.line), child: isi)), if (g == Tema.MELAYANG) ...[gx(8), tambah()]])));
  }
  Widget _opsi(bool on, VoidCallback f, Widget isi) => Padding(padding: const EdgeInsets.only(top: 9), child: Tap(on: f, pilih: on, child: Container(decoration: kotak(w.raised, 22, on ? w.link : w.raised, 3), child: isi)));
  @override Widget build(BuildContext c) {
    Pantau.on(c);
    return Halaman(kaki: btn(L.t('Pakai tampilan ini'), true, () { _pakai = true; Tema.simpan(); Navigator.of(c).pop(); Inti.gantiTema(); }), [
      judul(c, L.t('Tampilan')), gy(12), _contoh(), gy(14),
      segmen([L.t('Warna'), L.t('Ikon'), L.t('Menu bawah')], tab, (i) => setState(() => tab = i)), gy(7),
      if (tab == 0) ...[
        for (var r = 0; r < 12; r += 4) Padding(padding: const EdgeInsets.only(top: 9), child: Row(children: [for (var i = r; i < r + 4; i++) Expanded(child: Tap(label: '${L.t('Warna ')}${L.t(Tema.nama[i])}', pilih: i == Tema.warna, on: () => _coba(() => Tema.warna = i), child: Column(children: [
          Container(width: 66, height: 66, alignment: Alignment.center, decoration: i == Tema.warna ? kotak(w.bg, 33, w.text, 3) : null, child: Container(width: 54, height: 54, alignment: Alignment.center, decoration: BoxDecoration(shape: BoxShape.circle, color: Tema.pilihan[i][0], gradient: Tema.pilihan[i].length > 1 ? LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: Tema.pilihan[i]) : null), child: i == Tema.warna ? ikon('check', putih, 27, 3.4) : null)),
          gy(1), fit(L.t(Tema.nama[i]), 13, w.text, 7, at: Alignment.center)])))])),
        gy(16), segmen([L.t('Ikut HP'), L.t('Terang'), L.t('Gelap')], Tema.mode, (i) => _coba(() => Tema.mode = i)),
      ] else if (tab == 1) for (var i = 0; i < Tema.gayaIkon.length; i++) _opsi(i == Tema.ikon, () => _coba(() => Tema.ikon = i), Container(constraints: const BoxConstraints(minHeight: 60), padding: const EdgeInsets.symmetric(horizontal: 14), child: Row(children: [Expanded(child: fit(L.t(Tema.gayaIkon[i]), 16, w.text, 7)), ..._deret(i)])))
      else for (final (i, b) in Tema.bentuk.indexed) _opsi(i == Tema.bar, () => _coba(() => Tema.bar = i), Padding(padding: const EdgeInsets.fromLTRB(12, 10, 12, 12), child: Column(children: [Padding(padding: const EdgeInsets.fromLTRB(4, 0, 4, 7), child: Row(children: [txt(L.t(b.$1), 16, w.text, 8), gx(8), Expanded(child: fit(L.t(b.$2), 14, w.sub, 5))])), Container(height: 56, alignment: Alignment.bottomCenter, clipBehavior: Clip.antiAlias, decoration: kotak(w.bg, 16), child: _mini(i))]))),
    ]);
  }
  List<Widget> _deret(int g) { final a = Tema.ikon; Tema.ikon = g; final l = [for (final x in _kat) Padding(padding: const EdgeInsets.only(left: 6), child: catBadge(x.$1, 32))]; Tema.ikon = a; return l; }
}
