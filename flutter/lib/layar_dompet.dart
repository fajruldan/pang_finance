import 'package:flutter/material.dart';

import 'dompet.dart';
import 'fmt.dart';
import 'inti.dart';
import 'kabar.dart';
import 'kalender.dart';
import 'l.dart';
import 'lain.dart';
import 'riwayat.dart';
import 'store.dart';
import 'transaksi.dart';
import 'tx.dart';
import 'ui.dart';

class LayarDompet extends StatelessWidget {
  const LayarDompet();
  @override Widget build(BuildContext c) {
    Pantau.on(c);
    final hide = Store.flag('hide'), b = Dompet.balances(), act = Dompet.actives(), n = Dompet.count, dua = act.length > 1;
    final pindah = [for (final m in Store.moves) if (act.contains(Dompet.real(m.wallet)) && act.contains(Dompet.real(m.to)) && Dompet.real(m.wallet) != Dompet.real(m.to)) m].take(50).toList();
    return Halaman([
      judul(c, L.t('Dompet'), kanan: plus(L.t('Tambah dompet'), () { if (n >= Dompet.MAX) { pesan('${L.t('Paling banyak ')}${Dompet.MAX}${L.t(' dompet')}', true); } else { bukaLembar((c) => const _UbahDompet(null)); } })),
      Padding(padding: const EdgeInsets.fromLTRB(2, 4, 0, 4), child: baris('${L.t('Transaksi otomatis masuk ke ')}${Dompet.name(Dompet.MAIN)}${L.t(', kecuali dipilih dompet lain saat mencatat. Dompet yang dimatikan disembunyikan, datanya tetap tersimpan.')}', 15, w.sub)),
      for (final d in Dompet.choices()) Padding(padding: const EdgeInsets.only(top: 8), child: Tap(on: () { Riwayat.hanyaDompet(d.$1); Inti.tab(1); }, child: Container(padding: const EdgeInsets.fromLTRB(14, 13, 6, 13), decoration: kotak(w.surface, 20), child: Row(children: [
        emoji(d.$2, w.note, 46), gx(13), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [txt(d.$3, 14, w.sub, 7, max: 1), gy(6), fit(hide ? 'Rp ••••' : Fmt.signed(b[d.$1] ?? 0), 18, (b[d.$1] ?? 0) < 0 && !hide ? w.red : w.text, 9)])), gx(8),
        d.$1 == Dompet.MAIN ? txt(L.t('Selalu aktif'), 13.5, w.sub, 7) : Sakelar(true, () => Dompet.flip(d.$1), L.t('Nonaktifkan ') + d.$3), gx(2),
        ikonBtn('pencil', w.sub, L.t('Ubah ') + d.$3, () => bukaLembar((c) => _UbahDompet(Dompet.find(d.$1) ?? Dompet.main())), kotakan: 42)])))),
      if (n < 2) Padding(padding: const EdgeInsets.fromLTRB(4, 14, 4, 0), child: baris(L.t('Tambah dompet lain dengan tombol + di atas, misalnya ATM atau e-wallet.'), 15, w.sub))
      else if (dua) Padding(padding: const EdgeInsets.only(top: 14), child: duaTombol(btn(L.t('Pindah uang'), true, () => bukaLembar((c) => const _PindahUang(null))), btn(L.t('Pindah transaksi'), false, () => bukaLembar((c) => const _PindahTx(), penuh: true)))),
      if (act.length < n) ...[bagian(L.t('Dimatikan')), for (final d in Dompet.list()) if (!act.contains(d.$1)) Container(margin: const EdgeInsets.only(top: 8), padding: const EdgeInsets.fromLTRB(14, 9, 14, 9), decoration: kotak(w.surface, 18), child: Row(children: [Expanded(child: txt('${d.$2}  ${d.$3}', 14.5, w.sub, 7, max: 1)), gx(8), Sakelar(false, () => Dompet.flip(d.$1), L.t('Aktifkan ') + d.$3)])),
        if (!dua) Padding(padding: const EdgeInsets.fromLTRB(4, 10, 4, 0), child: baris(L.t('Untuk memindah uang atau transaksi, nyalakan dulu dompet tujuannya.'), 14, w.sub))],
      if (pindah.isNotEmpty) bagian(L.t('Riwayat pindah uang')),
      for (final m in pindah) Padding(padding: const EdgeInsets.only(top: 8), child: Tap(on: () => bukaLembar((c) => _PindahUang(m)), child: Container(padding: const EdgeInsets.fromLTRB(14, 12, 14, 12), decoration: kotak(w.surface, 18), child: Row(children: [Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [txt('${Dompet.label(m.wallet)} → ${Dompet.label(m.to)}', 14.5, w.text, 7, max: 1), gy(5), txt('${Fmt.tgl(m.date)}${m.time.isEmpty ? '' : ' · ${m.time}'}', 13.5, w.sub, 5)])), gx(10), txt(hide ? '••••' : Fmt.num(m.amount), 14.5, w.text, 8)])))),
    ]);
  }
}

/// Tambah (o = null) atau ubah dompet.
class _UbahDompet extends StatefulWidget { final Json? o; const _UbahDompet(this.o); @override State<_UbahDompet> createState() => _UbahDompetState(); }
class _UbahDompetState extends State<_UbahDompet> {
  late final o = widget.o;
  late final em = TextEditingController(text: o == null ? '' : js(o!, 'emoji')), nm = TextEditingController(text: o == null ? '' : L.wallet(js(o!, 'name'))), jml = TextEditingController();
  bool dariUtama = false;                         // asal uangnya: uang baru (dicatat sebagai pemasukan) atau dipindah dari dompet utama
  late final utama = o != null && js(o!, 'id') == Dompet.MAIN;
  @override void dispose() { em.dispose(); nm.dispose(); jml.dispose(); super.dispose(); }
  void _simpan() {
    final nama = nm.text.trim(), e = em.text.trim(), x = Fmt.digits(jml.text), isi = Dompet.balances()[Dompet.MAIN]!, bebas = isi < 0 ? 0 : isi, id = o == null ? uuid() : js(o!, 'id');
    if (nama.isEmpty) return pesan(L.t('Isi nama dompet'), true);
    if (nama.length > 30) return pesan(L.t('Nama dompet paling panjang 30 huruf'), true);
    for (final d in Dompet.list()) if (d.$3.toLowerCase() == nama.toLowerCase() && d.$1 != id) return pesan(L.t('Sudah ada dompet bernama ') + d.$3, true);
    if (dariUtama && x > bebas) return pesan('${Dompet.name(Dompet.MAIN)}${L.t(' hanya berisi ')}${Fmt.rp(bebas)}${L.t('. Pilih Uang baru kalau belum pernah dicatat')}', true);
    if (!Dompet.on) Store.wallets.add(utama ? o! : Dompet.main());
    Store.wallets[0]['on'] = true;
    final v = o ?? <String, dynamic>{'id': id};
    v['name'] = nama == L.t('Dompet utama') ? 'Dompet utama' : nama;
    v['emoji'] = e.isNotEmpty ? e : o == null ? '💳' : '👛';
    if (o == null) { final act = Dompet.actives()..add(id); Store.wallets.add(v); Store.wallets[0]['active'] = act; }          // dompet baru langsung aktif, jadi bisa dipilih di transaksi
    Navigator.of(context).pop();
    if (x <= 0 || utama) { Store.changed(); }
    else if (dariUtama) { Store.move(null, Dompet.moveTx(null, Dompet.MAIN, id, x, Fmt.today())); Kabar.pindah(Kabar.uang(x), Dompet.name(Dompet.MAIN), nama); }
    else { final t = Tx(uuid(), true, '${o == null ? 'Saldo awal ' : 'Tambah saldo '}$nama', '💵 Pendapatan Lainnya', '💵', x, Fmt.today(), Fmt.nowTime(), 0, '', id, ''); Store.add(t, null); Kabar.catat(t); }
    pesan(o == null ? L.t('Dompet ditambahkan. Bisa dipilih saat mencatat transaksi') : L.t('Dompet disimpan'));
  }
  @override Widget build(BuildContext c) {
    final u = Dompet.name(Dompet.MAIN);
    return Lembar(o == null ? L.t('Dompet baru') : L.t('Ubah dompet'), [
      Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        SizedBox(width: 76, child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [label('Emoji'), Isian(em, '💳', ukuran: 24, rata: TextAlign.center, tepi: const EdgeInsets.symmetric(horizontal: 4), on: (s) { final k = Dompet.last(s); if (k != s) em.value = TextEditingValue(text: k, selection: TextSelection.collapsed(offset: k.length)); })])), gx(10),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [label(L.t('Nama dompet')), Isian(nm, L.t('Contoh: ATM'), huruf: true, max: 60)]))]),
      Padding(padding: const EdgeInsets.fromLTRB(2, 8, 0, 0), child: baris(L.t('Emoji diketik lewat keyboard HP, bebas pilih yang mana saja.'), 14, w.sub)),
      if (utama) Padding(padding: const EdgeInsets.fromLTRB(2, 14, 0, 0), child: baris(L.t('Isinya dihitung otomatis dari seluruh transaksi, jadi tidak perlu ditambah.'), 15, w.sub))
      else ...[
        label(o == null ? L.t('Uang di dompet ini sekarang (boleh kosong)') : L.t('Tambah uang ke dompet ini (boleh kosong)')), uang(jml), gy(10),
        SingleChildScrollView(scrollDirection: Axis.horizontal, child: Row(children: [chip(L.t('Uang baru'), !dariUtama, () => setState(() => dariUtama = false)), gx(8), chip(L.t('Dari ') + u, dariUtama, () => setState(() => dariUtama = true))])),
        Padding(padding: const EdgeInsets.fromLTRB(2, 8, 0, 0), child: baris(dariUtama ? '${L.t('Dipindah dari ')}${Dompet.label(Dompet.MAIN)}${Store.flag('hide') ? '' : L.t(' yang berisi ') + Fmt.signed(Dompet.balances()[Dompet.MAIN]!)}${L.t('. Isi ')}$u${L.t(' ikut berkurang.')}' : L.t('Uang yang belum pernah dicatat. Masuk sebagai pemasukan ke dompet ini.'), 14, w.sub))],
    ], kaki: Row(children: [
      if (o != null && !utama) ...[ikonBtn('trash-2', w.red, L.t('Hapus dompet'), () async { if (await yakin(L.t('Hapus dompet?'), '${js(o!, 'name')}${L.t(' dihapus. Uang dan transaksinya pindah ke ')}$u${L.t(', tidak ada catatan yang hilang.')}', L.t('Hapus'), merah: true) && c.mounted) { Navigator.of(c).pop(); Store.wallets = tanpa(Store.wallets, o!); Store.changed(); pesan(L.t('Dompet dihapus')); } }, kotakan: 54, alas: w.redBg), gx(10)],
      Expanded(child: btn(L.t('Simpan'), true, _simpan))]));
  }
}

/// Pindah uang antar dompet: baru (m = null) atau mengubah yang lama.
class _PindahUang extends StatefulWidget { final Tx? m; const _PindahUang(this.m); @override State<_PindahUang> createState() => _PindahUangState(); }
class _PindahUangState extends State<_PindahUang> {
  late final m = widget.m;
  late String dari = m == null ? Dompet.MAIN : Dompet.real(m!.wallet), ke = m == null ? Dompet.other(Dompet.MAIN) : Dompet.real(m!.to), tgl = m?.date ?? Fmt.today();
  late final jml = TextEditingController(text: m == null ? '' : Fmt.num(m!.amount));
  @override void dispose() { jml.dispose(); super.dispose(); }
  void _simpan() {
    final n = Fmt.digits(jml.text), isi = Dompet.free(dari, m);
    if (n <= 0) return pesan(L.t('Isi jumlah uangnya'), true);
    if (dari == ke) return pesan(L.t('Pilih dua dompet yang berbeda'), true);
    if (n > isi) return pesan('${Dompet.name(dari)}${L.t(' hanya berisi ')}${Fmt.signed(isi)}', true);
    Navigator.of(context).pop();
    Store.move(m, Dompet.moveTx(m, dari, ke, n, tgl));
    pesan('${Fmt.rp(n)}${L.t(' dipindah ke ')}${Dompet.name(ke)}');
    Kabar.pindah(Kabar.uang(n), Dompet.name(dari), Dompet.name(ke));
  }
  @override Widget build(BuildContext c) => Lembar(m == null ? L.t('Pindah uang') : L.t('Ubah pindah uang'), [
    // memilih dompet yang sama: keduanya bertukar
    label(L.t('Dari') + (Store.flag('hide') ? '' : L.t(', berisi ') + Fmt.signed(Dompet.free(dari, m)))), pilihDompet(dari, (v) => setState(() { if (v == ke) ke = dari; dari = v; })),
    label(L.t('Ke')), pilihDompet(ke, (v) => setState(() { if (v == dari) dari = ke; ke = v; })),
    label(L.t('Jumlah (Rp)')), uang(jml), label(L.t('Tanggal')), pilih('calendar', Fmt.tgl(tgl), () async { final d = await pilihTanggal(tgl); if (d != null && mounted) setState(() => tgl = d); }),
  ], kaki: Row(children: [
    if (m != null) ...[ikonBtn('trash-2', w.red, L.t('Hapus pindah uang'), () async { if (await yakin(L.t('Hapus pindah uang?'), '${Fmt.rp(m!.amount)}${L.t(' kembali ke ')}${Dompet.name(m!.wallet)}.', L.t('Hapus'), merah: true) && c.mounted) { Navigator.of(c).pop(); Store.move(m, null); pesan(L.t('Pindah uang dihapus')); } }, kotakan: 54, alas: w.redBg), gx(10)],
    Expanded(child: btn(m == null ? L.t('Pindahkan') : L.t('Simpan'), true, _simpan))]));
}

/// Pindah banyak transaksi sekaligus ke dompet lain. Uangnya ikut, karena isi dompet dihitung dari transaksinya.
class _PindahTx extends StatefulWidget { const _PindahTx(); @override State<_PindahTx> createState() => _PindahTxState(); }
class _PindahTxState extends State<_PindahTx> {
  String dari = Dompet.MAIN, ke = Dompet.other(Dompet.MAIN);
  final sel = <String>{}, q = TextEditingController();
  int maks = 40;
  @override void dispose() { q.dispose(); super.dispose(); }
  void _ganti(VoidCallback f) => setState(() { final d = dari; f(); if (d != dari) { sel.clear(); maks = 40; } });
  @override Widget build(BuildContext c) {
    final k = q.text.trim().toLowerCase(), l = [for (final t in Store.txs) if (Dompet.of(t) == dari && (k.isEmpty || t.matches(k))) t], semua = l.isNotEmpty && l.every((t) => sel.contains(t.id));
    final net = Store.txs.where((t) => sel.contains(t.id)).fold<int>(0, (a, t) => a + t.signed), n = sel.length, b = Dompet.balances();
    return Lembar(L.t('Pindah transaksi'), penuh: true, [
      label(L.t('Dari')), pilihDompet(dari, (v) => _ganti(() { if (v == ke) ke = dari; dari = v; })), label(L.t('Ke')), pilihDompet(ke, (v) => _ganti(() { if (v == dari) dari = ke; ke = v; })), gy(14),
      KolomCari(q, L.t('Cari catatan atau kategori'), () => setState(() => maks = 40)),
      Row(children: [Expanded(child: txt(L.n(l.length, ' transaksi'), 15, w.sub, 7)), if (l.isNotEmpty) Tap(on: () => setState(() { if (semua) { sel.removeAll(l.map((t) => t.id)); } else { sel.addAll(l.map((t) => t.id)); } }), child: Padding(padding: const EdgeInsets.fromLTRB(10, 16, 2, 12), child: txt(semua ? L.t('Batal pilih semua') : L.t('Pilih semua'), 14, w.link, 7)))]),
      for (final t in l.take(maks)) Padding(padding: const EdgeInsets.only(top: 6), child: Tap(pilih: sel.contains(t.id), on: () => setState(() { if (!sel.remove(t.id)) sel.add(t.id); }), child: Container(padding: const EdgeInsets.symmetric(horizontal: 12), decoration: kotak(sel.contains(t.id) ? w.raised : w.surface, 20), child: Row(children: [
        Container(width: 24, height: 24, alignment: Alignment.center, decoration: sel.contains(t.id) ? kotak(w.note, 8) : kotak(w.raised, 8, w.sub), child: sel.contains(t.id) ? ikon('check', putih, 16, 3) : null), gx(10), Expanded(child: barisTx(t, tgl: true, garis: false))])))),
      if (l.isEmpty) txt(k.isEmpty ? L.t('Belum ada transaksi di dompet ini') : L.t('Tidak ditemukan'), 14, w.sub, 5, align: TextAlign.center)
      else if (l.length > maks) Padding(padding: const EdgeInsets.only(top: 12), child: btn(L.t('Tampilkan lagi'), false, () => setState(() => maks += 100))),
    ], kaki: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      if (n > 0 && !Store.flag('hide')) baris('${L.t('Isi setelah dipindah: ')}${Dompet.name(dari)} ${Fmt.signed(b[dari]! - net)}, ${Dompet.name(ke)} ${Fmt.signed(b[ke]! + net)}', 14, w.sub, 5, TextAlign.center), gy(8),
      btn(n == 0 ? L.t('Pilih transaksinya dulu') : L.t('Pindahkan ') + L.n(n, ' transaksi'), true, redup: n == 0, () {
        if (n == 0) return pesan(L.t('Pilih transaksinya dulu'), true);
        Navigator.of(c).pop();
        Store.rewallet(sel, dari, ke);
        pesan('${L.n(n, ' transaksi dipindah ke ')}${Dompet.name(ke)}');
        Kabar.pindah(L.n(n, ' transaksi'), Dompet.name(dari), Dompet.name(ke));
      })]));
  }
}
