import 'package:flutter/material.dart';

import 'dompet.dart';
import 'fmt.dart';
import 'inti.dart';
import 'kalender.dart';
import 'l.dart';
import 'store.dart';
import 'transaksi.dart';
import 'tx.dart';
import 'ui.dart';

class Riwayat extends StatefulWidget {
  const Riwayat();
  static String ym = Fmt.today().substring(0, 7);      // "" = semua waktu
  static int jenis = 0;                                 // 0 semua, 1 masuk, 2 keluar, 3 belum terkirim
  static String kata = '', dompet = '', tgl = '';     // tgl = satu tanggal yang dipilih di kalender
  static void hanya(String q, String bulan) { kata = q; ym = bulan; tgl = ''; jenis = 0; dompet = ''; Store.setFlag('kalender', false); }
  static void hanyaDompet(String id) { hanya('', ''); dompet = id; }
  @override State<Riwayat> createState() => _RiwayatState();
}
class _Hari { final String tgl; int masuk = 0, keluar = 0; _Hari(this.tgl); }

class _RiwayatState extends State<Riwayat> {
  final q = TextEditingController(text: Riwayat.kata), gulir = ScrollController();
  @override void dispose() { q.dispose(); gulir.dispose(); super.dispose(); }
  bool get kal => Store.flag('kalender');
  void _ubah(VoidCallback f, [bool puncak = true]) { setState(f); if (puncak && gulir.hasClients) gulir.jumpTo(0); }
  /// Bulan (atau tanggal) di depan yang belum punya transaksi, dan sebelum catatan paling awal, tidak dibuka.
  bool _mentok(int n) {
    if (Riwayat.ym.isEmpty) return false;
    final m = Riwayat.tgl.isNotEmpty && !kal ? Fmt.plus(Riwayat.tgl, n).substring(0, 7) : Fmt.ymPlus(Riwayat.ym, n);
    return n > 0 ? m.compareTo(Store.ymAkhir()) > 0 : m.compareTo(Store.ymAwal()) < 0;
  }
  void _tampil(String d) => _ubah(() { Riwayat.tgl = d; Riwayat.ym = d.substring(0, 7); if (Riwayat.jenis == 3) Riwayat.jenis = 0; });
  void _geser(int n, [bool puncak = true]) {
    if (_mentok(n)) return;
    if (Riwayat.tgl.isNotEmpty && !kal) return _tampil(Fmt.plus(Riwayat.tgl, n));               // satu tanggal sedang dibuka: geser per hari
    _ubah(() { Riwayat.ym = Riwayat.ym.isEmpty ? Fmt.today().substring(0, 7) : Fmt.ymPlus(Riwayat.ym, n); Riwayat.tgl = ''; }, puncak);
  }
  Future<void> _pilih() async {
    if (kal) {                                          // tampilan Kalender: daftar bulan muncul dari bawah
      var hi = Store.ymAkhir(), lo = Store.ymAwal();
      if (Riwayat.ym.compareTo(hi) > 0) hi = Riwayat.ym;
      final l = <String>[];
      for (var m = hi; m.compareTo(lo) >= 0 && l.length < 600; m = Fmt.ymPlus(m, -1)) l.add(m);
      final i = await pilihSatu(L.t('Pilih bulan'), [for (final m in l) Fmt.ymLabel(m)], l.indexOf(Riwayat.ym));
      if (i != null && mounted) _ubah(() { Riwayat.ym = l[i]; Riwayat.tgl = ''; });
      return;
    }
    final d = await jelajahTanggal(Riwayat.ym.isEmpty ? Fmt.today().substring(0, 7) : Riwayat.ym, Riwayat.tgl);
    if (d == null || !mounted) return;
    if (d.startsWith('ym:')) { _ubah(() { Riwayat.tgl = ''; Riwayat.ym = d.substring(3); }); } else { _tampil(d); }
  }

  @override Widget build(BuildContext c) {
    Pantau.on(c);
    if (q.text.trim() != Riwayat.kata) q.text = Riwayat.kata;
    if (kal && Riwayat.ym.isEmpty) Riwayat.ym = Fmt.today().substring(0, 7);
    final macet = Store.pending() > 0 && Store.syncError.isNotEmpty;
    if ((!macet || kal) && Riwayat.jenis == 3) Riwayat.jenis = 0;
    if (!Dompet.has(Riwayat.dompet)) Riwayat.dompet = '';
    final ym = Riwayat.ym, tgl = Riwayat.tgl, jenis = Riwayat.jenis, dompet = Riwayat.dompet, hide = Store.flag('hide'), cari = kal ? '' : Riwayat.kata.toLowerCase(), m = MediaQuery.of(c);

    // ── isi daftar ──
    final baris_ = <Object>[], ka = List.filled(32, 0), kb = List.filled(32, 0);
    var a = 0, b = 0, n = 0;
    _Hari? h;
    for (final t in Dompet.txs()) {
      if (jenis == 1 && !t.income || jenis == 2 && t.income || jenis == 3 && t.synced) continue;
      if (jenis != 3 && ym.isNotEmpty && !t.date.startsWith(ym)) continue;                         // yang belum terkirim tampil dari bulan mana pun
      if (!kal && jenis != 3 && tgl.isNotEmpty && t.date != tgl) continue;
      if (dompet.isNotEmpty && Dompet.of(t) != dompet || cari.isNotEmpty && !t.matches(cari)) continue;
      if (kal) (t.income ? ka : kb)[Fmt.day(t.date)] += t.amount;
      n++;
      if (t.income) { a += t.amount; } else { b += t.amount; }
      if (kal && tgl.isNotEmpty && t.date != tgl) continue;
      if (h == null || h.tgl != t.date) baris_.add(h = _Hari(t.date));
      if (t.income) { h.masuk += t.amount; } else { h.keluar += t.amount; }
      baris_.add(t);
    }
    final tutup_ = Store.flag('kal_tutup');
    Widget dompetChip(bool sel) => !Dompet.on || Dompet.actives().length < 2 ? kosong : Row(children: [for (final d in Dompet.choices()) if ((d.$1 == dompet) == sel) Padding(padding: EdgeInsets.only(left: sel ? 0 : 8, right: sel ? 8 : 0), child: chip('${d.$2} ${d.$3}', sel, () => _ubah(() => Riwayat.dompet = sel ? '' : d.$1)))]);
    final kepala = Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      gy(4),
      SingleChildScrollView(scrollDirection: Axis.horizontal, child: Row(children: [dompetChip(true), for (final (i, s) in [L.t('Semua'), L.t('Masuk'), L.t('Keluar'), if (macet && !kal) L.t('Belum terkirim')].indexed) Padding(padding: EdgeInsets.only(left: i == 0 ? 0 : 8), child: chip(s, i == jenis, () => _ubah(() => Riwayat.jenis = i))),
        dompetChip(false), if (tgl.isNotEmpty) Padding(padding: const EdgeInsets.only(left: 8), child: chip(L.t('Sebulan'), false, () => _ubah(() => Riwayat.tgl = '')))])),
      Padding(padding: const EdgeInsets.fromLTRB(4, 12, 4, 4), child: SizedBox(height: 20, child: n == 0 ? null : FittedBox(fit: BoxFit.scaleDown, alignment: Alignment.centerLeft, child: Row(children: [txt(L.n(n, ' transaksi'), 15, w.sub, 7), if (!hide) ...[gx(12), txt('+${Fmt.num(a)}', 15, w.green, 7), gx(12), txt('-${Fmt.num(b)}', 15, w.red, 7)]])))),
      if (kal) ...[
        AnimatedSize(duration: const Duration(milliseconds: 220), curve: OUT, alignment: Alignment.topCenter, child: tutup_ ? const SizedBox(width: double.infinity) : Padding(padding: const EdgeInsets.fromLTRB(0, 8, 0, 4), child: Kalender(ym, tgl, (d) => _ubah(() => Riwayat.tgl = d == tgl ? '' : d, false), masuk: ka, keluar: kb, geser: (n) => _geser(n, false), min: Store.ymAwal(), max: Store.ymAkhir()))),
        Tap(on: () => setState(() => Store.setFlag('kal_tutup', !tutup_)), child: Container(height: 44, alignment: Alignment.center, child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [txt(tutup_ ? L.t('Buka kalender') : L.t('Tutup kalender'), 15, w.link, 7), gx(6), AnimatedRotation(turns: tutup_ ? 0 : .5, duration: const Duration(milliseconds: 220), child: ikon('chevron-down', w.link, 18, 2.3))]))),
        if (baris_.isEmpty) Padding(padding: const EdgeInsets.all(30), child: baris(tgl.isNotEmpty ? '${L.t('Tidak ada transaksi pada ')}${Fmt.tgl(tgl)}' : '${L.t('Belum ada transaksi di ')}${Fmt.ymLabel(ym)}', 16, w.sub, 5, TextAlign.center)),
      ] else if (n == 0) cari.isNotEmpty ? hampa('search', L.t('Tidak ditemukan'), L.t('Coba kata lain, atau tekan nama bulan lalu pilih Semua waktu.'))
          : hampa('m-riwayat', L.t('Belum ada transaksi'), ym.isEmpty ? L.t('Tekan tombol + untuk mencatat.') : '${L.t('Tidak ada catatan ')}${tgl.isNotEmpty ? L.t('pada ') + Fmt.tgl(tgl) : L.t('di ') + Fmt.ymLabel(ym)}.'),
    ]);
    return Material(color: w.bg, child: Column(children: [
      Padding(padding: EdgeInsets.fromLTRB(20, m.padding.top + 12, 20, 6), child: Column(children: [
        judul(c, L.t('Riwayat'), sub: false, kanan: Container(padding: const EdgeInsets.all(3), decoration: kotak(w.raised, 24), child: Row(children: [for (final (i, s) in [L.t('Daftar'), L.t('Kalender')].indexed)
          Tap(pilih: kal == (i == 1), on: () => _ubah(() { Store.setFlag('kalender', i == 1); Store.setFlag('kal_tutup', false); Riwayat.tgl = ''; }), child: Container(height: 42, padding: const EdgeInsets.symmetric(horizontal: 15), alignment: Alignment.center, decoration: kotak(kal == (i == 1) ? w.note : Colors.transparent, 21), child: txt(s, 15, kal == (i == 1) ? putih : w.text, 7)))]))),
        gy(10),
        Container(decoration: kotak(w.surface, 24), child: Row(children: [
          Opacity(opacity: _mentok(-1) ? .25 : 1, child: ikonBtn('back', w.text, L.t('Bulan sebelumnya'), () => _geser(-1), kotakan: 48)),
          Expanded(child: Tap(on: _pilih, child: Container(height: 48, alignment: Alignment.center, child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [ikon('m-riwayat', w.link, 19, 2.3), gx(7), Flexible(child: fit(ym.isEmpty ? L.t('Semua waktu') : tgl.isNotEmpty && !kal ? '${Fmt.hariNama[Fmt.dow(tgl)]}, ${Fmt.tgl(tgl)}' : Fmt.ymLabel(ym), 17, w.text, 7))])))),
          Opacity(opacity: _mentok(1) ? .25 : 1, child: ikonBtn('chevron-right', w.text, L.t('Bulan berikutnya'), () => _geser(1), kotakan: 48))])),
        if (!kal) ...[gy(10), KolomCari(q, L.t('Cari catatan atau kategori'), () => setState(() => Riwayat.kata = q.text.trim()), tinggi: 48, lengkung: 24)],
      ])),
      Expanded(child: RefreshIndicator(onRefresh: () => Inti.tarik(paksa: true), color: putih, backgroundColor: w.note, child: ListView.builder(controller: gulir, physics: const AlwaysScrollableScrollPhysics(), keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag, padding: EdgeInsets.fromLTRB(20, 0, 20, 104 + m.padding.bottom), itemCount: baris_.length + 1, itemBuilder: (_, i) {
        if (i == 0) return kepala;
        final o = baris_[i - 1];
        if (o is Tx) return barisTx(o, on: () => bukaForm(lama: o));
        final d = o as _Hari;
        return Container(constraints: const BoxConstraints(minHeight: 40), padding: const EdgeInsets.only(top: 8, bottom: 2), child: Row(children: [Expanded(child: fit(Fmt.hari(d.tgl), 16, w.text, 8)), if (!hide && d.masuk > 0) txt('+${Fmt.num(d.masuk)}', 14, w.green, 7), if (!hide && d.keluar > 0) Padding(padding: const EdgeInsets.only(left: 8), child: txt('-${Fmt.num(d.keluar)}', 14, w.red, 7))]));
      }))),
    ]));
  }
}
