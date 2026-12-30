import 'package:flutter/material.dart';

import 'air.dart';
import 'cats.dart';
import 'dompet.dart';
import 'fmt.dart';
import 'foto.dart';
import 'grafik.dart';
import 'inti.dart';
import 'l.dart';
import 'laporan.dart';
import 'lain.dart';
import 'layar_dompet.dart';
import 'riwayat.dart';
import 'scan.dart';
import 'store.dart';
import 'tema.dart';
import 'transaksi.dart';
import 'tx.dart';
import 'ui.dart';

class Beranda extends StatefulWidget {
  const Beranda();
  static const periode = ['7 Hari', 'Bulan Ini', 'Bln Lalu', 'Semua'];
  static const _kapan = [' 7 hari terakhir', ' bulan ini', ' bulan lalu', ''];
  static int per = 1;
  static List<Tx> isiPeriode() {
    final t = Fmt.today(), ym = t.substring(0, 7);
    if (per == 0) return Store.range(Fmt.plus(t, -6), t);
    if (per == 1) return Store.range('$ym-01', t);
    if (per == 2) { final m = Fmt.ymPlus(ym, -1); return Store.range('$m-01', Fmt.ymLast(m)); }
    return Dompet.txs();
  }
  /// Uang yang benar-benar tersisa di dompet yang aktif; "Bln Lalu" = sisa pada akhir bulan lalu. Sama dengan renderBalance() di situs.
  static int saldo(int p) {
    final awal = '${Fmt.today().substring(0, 7)}-01', act = Dompet.actives();
    var n = 0;
    for (final x in Dompet.txs()) if (p != 2 || x.date.compareTo(awal) < 0) n += x.signed;
    if (Dompet.on) for (final x in Store.moves) if (p != 2 || x.date.compareTo(awal) < 0) n += Dompet.flow(x, act);
    return n;
  }
  /// Kalimat di permukaan air: berapa bagian uang masuk yang masih tersisa.
  static String sisa(int a, int b, bool hide) {
    final k = L.t(_kapan[per]), s = hide || a <= 0 ? '••' : '${((a - b) * 100 / a).round()}';
    if (a <= 0) return (b > 0 ? L.t('Belum ada uang masuk') : L.t('Belum ada catatan')) + k;
    if (b > a) return '${L.c('Hero', 'Uang keluar')}$k${L.t(' melebihi uang masuk')}';
    if (L.en) return '$s% of ${per == 3 ? 'all ' : ''}income$k is left';
    return '${per == 3 ? 'Seluruh uang masuk' : 'Uang masuk$k'} masih tersisa $s%';
  }
  static (List<String>, List<int>, List<int>) arus(int mode) {
    final t = Fmt.today(), n = mode == 0 ? 7 : mode == 1 ? 4 : 12, now = Fmt.epoch(t), a = List.filled(n, 0), b = List.filled(n, 0), th = t.substring(0, 4), dari = Fmt.fromEpoch(now - (mode == 0 ? 6 : 27));
    final l = [for (var i = 0; i < n; i++) mode == 0 ? Fmt.hr[Fmt.dow(Fmt.fromEpoch(now - 6 + i))] : mode == 1 ? '${Fmt.day(Fmt.fromEpoch(now - 27 + i * 7))}–${Fmt.day(Fmt.fromEpoch(now - 21 + i * 7))}' : Fmt.bln[i + 1]];
    for (final x in mode == 2 ? Store.range('$th-01-01', '$th-12-31') : Store.range(dari, t)) { final k = mode == 2 ? Fmt.month(x.date) - 1 : (Fmt.epoch(x.date) - Fmt.epoch(dari)) ~/ (mode == 0 ? 1 : 7); (x.income ? a : b)[k] += x.amount; }
    return (l, a, b);
  }
  @override State<Beranda> createState() => _BerandaState();
}
class _BerandaState extends State<Beranda> {
  static int _grafik = 0;
  final _kepala = GlobalKey(), _kalimat = GlobalKey(), _air = GlobalKey();
  final _muka = ValueNotifier<double>(200);          // permukaan air tepat di bawah angka saldo, setinggi apa pun isi di atasnya
  void _ukur() {
    final a = _kepala.currentContext?.findRenderObject() as RenderBox?, b = _kalimat.currentContext?.findRenderObject() as RenderBox?;
    if (a != null && b != null && a.attached && b.attached) _muka.value = b.localToGlobal(Offset.zero, ancestor: a).dy - 29;
  }
  @override void dispose() { _muka.dispose(); super.dispose(); }

  Widget _peringatan() {
    final l = [for (final x in Store.tipis()) if (x.$3 <= 20) x];
    if (l.isEmpty) return kosong;
    final (i, sisa, _) = l.first; final n = Cats.brief(js(Store.budgets[i], 'name')), awal = L.c('Hero', 'Budget ') + n;
    final s = Store.flag('hide') ? awal + (sisa < 0 ? L.c('Hero', ' lewat batas') : L.c('Hero', ' menipis')) : sisa < 0 ? '$awal${L.t(' lewat ')}${Fmt.rp(-sisa)}' : '$awal${L.t(' tinggal ')}${Fmt.rp(sisa)}';
    return Padding(padding: const EdgeInsets.only(top: 12), child: Tap(on: () => Inti.buka(const LayarBudget()), child: Container(constraints: const BoxConstraints(minHeight: 46), padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6), decoration: kotak(w.card, 23), child: Row(children: [
      Container(width: 12, height: 12, decoration: kotak(sisa < 0 ? w.red : w.link, 6)), gx(10), Expanded(child: fit(s + (l.length > 1 ? ', ${l.length - 1}${L.t(' lainnya')}' : ''), 15, w.text, 7)), gx(8), ikon('chevron-right', w.text, 18)]))));
  }
  Widget _angka(String s, int v, Color c, bool hide) => Expanded(child: Container(padding: const EdgeInsets.fromLTRB(12, 10, 12, 11), decoration: kotak(w.card, 22), child: Column(children: [txt(s, 14, w.sub, 5), gy(2), fit(hide ? 'Rp ••••••' : Fmt.rp(v), 18, c, 9, at: Alignment.center)])));

  @override Widget build(BuildContext c) {
    Pantau.on(c);
    WidgetsBinding.instance.addPostFrameCallback((_) { if (mounted) _ukur(); });
    final hide = Store.flag('hide'); final (a, b) = Store.sum(Beranda.isiPeriode()); final saldo = Beranda.saldo(Beranda.per), n = Store.pending(), baru = Dompet.txs().take(5).toList(); final (l, ga, gb) = Beranda.arus(_grafik);
    final menu = [('file-text', L.t('Rekap PDF'), () => rekapCepat(true)), ('file-spreadsheet', L.t('Rekap Excel'), () => rekapCepat(false)), ('m-scan', L.t('Scan struk'), bukaScan),
      ('m-riwayat', L.t('Kalender'), () { Store.setFlag('kalender', true); Store.setFlag('kal_tutup', false); Inti.tab(1); }), ('m-budget', L.t('Budget'), () => Inti.buka(const LayarBudget())), ('m-tabungan', L.t('Tabungan'), () => Inti.buka(const LayarTabungan())),
      ('repeat', L.t('Terjadwal'), () => Inti.buka(const LayarTerjadwal())), ('c-dompet', L.t('Dompet'), () => Inti.buka(const LayarDompet()))];
    final kepala = Stack(key: _kepala, children: [
      Positioned.fill(child: ValueListenableBuilder(valueListenable: _muka, builder: (_, m, __) => airTema(key: _air, muka: m))),
      Padding(padding: EdgeInsets.fromLTRB(20, MediaQuery.of(c).padding.top + 12, 20, 22), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Row(children: [const Avatar(46), gx(12), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Tinta(_air, w.text, fit('${L.t('Halo, ')}${Store.user}', 16, w.text, 8)), gy(1), Tinta(_air, w.sub, fit(Fmt.lengkap(Fmt.today()), 13, w.sub, 5)), if (Store.syncError.isNotEmpty) Tinta(_air, w.amber, fit('${Store.syncError}${n > 0 ? ', $n${L.t(' belum terkirim')}' : ''}', 13, w.amber, 7))])), gx(8),
          ikonBtn(w.dark ? 'sun' : 'moon', w.text, w.dark ? L.t('Ganti ke mode terang') : L.t('Ganti ke mode gelap'), () { Tema.mode = w.dark ? 1 : 2; Tema.simpan(); Inti.gantiTema(); }, alas: w.card, tebal: 2.2), gx(8),
          ikonBtn(hide ? 'eye-off' : 'eye', w.text, hide ? L.t('Tampilkan saldo') : L.t('Sembunyikan saldo'), () { Store.setFlag('hide', !hide); Store.lonceng.bunyi(); }, alas: w.card, tebal: 2.2)]),
        _peringatan(),
        gy(14), Tinta(_air, w.sub, txt(Beranda.per == 2 ? L.t('Saldo akhir bulan lalu') : L.t('Total saldo'), 16, w.sub, 7, align: TextAlign.center)), gy(1),
        Semantics(label: hide ? L.t('Saldo disembunyikan') : null, child: Tinta(_air, !hide && saldo < 0 ? w.red : w.text, fit(hide ? 'Rp ••••••••' : Fmt.signed(saldo), 42, !hide && saldo < 0 ? w.red : w.text, 9, at: Alignment.center, spasi: -.8))),
        gy(43),
        Tap(key: _kalimat, label: '${Beranda.sisa(a, b, hide)}. ${L.t('Periode: ')}${L.t(Beranda.periode[Beranda.per])}', on: () async { final i = await pilihSatu(L.t('Periode masuk dan keluar'), L.all(Beranda.periode), Beranda.per); if (i != null && mounted) setState(() => Beranda.per = i); },
            child: Container(height: 40, alignment: Alignment.center, child: Tinta(_air, w.text, Row(mainAxisAlignment: MainAxisAlignment.center, children: [Flexible(child: fit(Beranda.sisa(a, b, hide), 15, putih, 7)), gx(4), ikon('chevron-down', putih, 17, 2.6)])))),
        gy(2),
        Row(children: [_angka(L.t('Masuk'), a, w.green, hide), gx(10), _angka(L.t('Keluar'), b, w.red, hide)]),
      ])),
    ]);
    Widget judulBagian(String s, Widget kanan) => Padding(padding: const EdgeInsets.only(top: 16), child: Row(children: [Expanded(child: fit(s, 19, w.text, 8)), kanan]));
    return Halaman(penuh: true, tarik: () async { await Inti.tarik(paksa: true); if (Store.syncError.isNotEmpty) pesan(Store.syncError, true); }, [
      kepala,
      Padding(padding: const EdgeInsets.symmetric(horizontal: 20), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        for (var i = 0; i < 8; i += 4) Padding(padding: EdgeInsets.only(top: i == 0 ? 20 : 16), child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [for (var j = i; j < i + 4; j++) ...[if (j > i) gx(6), Expanded(child: Tap(label: menu[j].$2, on: menu[j].$3, child: Column(children: [tanda(menu[j].$1, 54), gy(7), fit(menu[j].$2, 12.5, w.text, 7, at: Alignment.center)])))]])),
        judulBagian(L.t('Terbaru'), Tap(on: () => Inti.tab(1), child: Padding(padding: const EdgeInsets.fromLTRB(10, 8, 0, 8), child: txt(L.t('Riwayat'), 15, w.link, 7)))),
        if (baru.isEmpty) hampa('c-dompet', L.t('Belum ada catatan'), L.t('Tekan tombol tambah di bawah untuk mencatat transaksi pertama.')),
        for (final t in baru) barisTx(t, tgl: true, on: () => bukaForm(lama: t)),
        gy(8),
        judulBagian(L.t('Arus kas'), Row(children: [for (final (i, s) in [L.t('Minggu'), L.t('Bulan'), L.t('Tahun')].indexed) Padding(padding: const EdgeInsets.only(left: 2), child: Tap(pilih: i == _grafik, on: () => setState(() => _grafik = i), child: Container(height: 34, padding: const EdgeInsets.symmetric(horizontal: 12), alignment: Alignment.center, decoration: kotak(i == _grafik ? w.note : Colors.transparent, 17), child: txt(s, 14, i == _grafik ? putih : w.sub, 7))))])),
        gy(12),
        Batang(l, ga, gb, key: ValueKey(_grafik)),
      ])),
    ]);
  }
}
