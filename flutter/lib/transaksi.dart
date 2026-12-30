import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'air.dart';
import 'cats.dart';
import 'dompet.dart';
import 'fmt.dart';
import 'kabar.dart';
import 'kalender.dart';
import 'l.dart';
import 'nomor.dart';
import 'scan.dart';
import 'store.dart';
import 'tx.dart';
import 'ui.dart';

/// Satu baris transaksi. tgl = tulis juga tanggalnya (di Riwayat harinya sudah tertulis di atas kelompoknya).
Widget barisTx(Tx t, {bool tgl = false, VoidCallback? on, bool garis = true}) {
  final hide = Store.flag('hide');
  var s = Cats.brief(t.cat);
  if (t.svc.isNotEmpty) s = L.t(t.svc) + (t.km > 0 && !tgl ? ', ${Fmt.num(t.km)} km' : '');
  if (t.wallet.isNotEmpty && Dompet.on && Dompet.actives().length > 1 && Dompet.of(t) != Dompet.MAIN && !tgl) s = '${Dompet.label(t.wallet)} · $s';
  if (tgl && !(t.time.isNotEmpty && t.date == Fmt.today())) { final h = Fmt.hariPendek(t.date); s += ', ${RegExp(r'^\d').hasMatch(h) ? h : h.toLowerCase()}'; }
  final isi = Container(constraints: const BoxConstraints(minHeight: 60), padding: const EdgeInsets.symmetric(vertical: 8), decoration: garis ? BoxDecoration(border: Border(bottom: BorderSide(color: w.line, width: 1.5))) : null, child: Row(children: [
    catBadge(t.cat, 42), gx(12),
    Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [txt(t.title.isEmpty ? L.t('Tanpa keterangan') : L.title(t.title), 16, w.text, 7, max: 1), if (t.items.isNotEmpty) ...[gy(2), txt(t.items, 14, w.text, 5, max: 1)], gy(2), txt(s, 14, w.sub, 5, max: 1)])),
    gx(10),
    Column(crossAxisAlignment: CrossAxisAlignment.end, children: [txt(hide ? '••••' : '${t.income ? '+' : '-'}Rp ${Fmt.num(t.amount)}', 16, t.income ? w.green : w.red, 8), if (t.time.isNotEmpty) ...[gy(3), txt(L.jam(t.time), 13.5, w.sub, 5)]]),
    if (!t.synced && Store.syncError.isNotEmpty) Padding(padding: const EdgeInsets.only(left: 5), child: Semantics(label: L.t('Belum terkirim'), child: ikon('hourglass', w.amber, 13))),
  ]));
  return on == null ? isi : Tap(on: on, child: isi);
}

// ── pemilih kategori ──
List<Cat> semuaKategori(bool income) => [...income ? Cats.masuk : Cats.keluar, if (Store.flag('invest')) ...Cats.investasi];
List<String> cariKategori(List<Cat> l, String q) {
  final a = [for (final c in l) if (q.isEmpty || c.name.toLowerCase().contains(q) || Cats.say(c.val).toLowerCase().contains(q)) c.val];
  return q.isEmpty ? a : [...a, for (final c in l) if (!a.contains(c.val) && ' ${Cats.words(c)}'.contains(' $q')) c.val];
}
Future<String?> pilihKategori(bool income, String kini) => bukaLembar<String>((c) => _PilihKategori(income, kini));
class _PilihKategori extends StatefulWidget {
  final bool income; final String kini;
  const _PilihKategori(this.income, this.kini);
  @override State<_PilihKategori> createState() => _PilihKategoriState();
}
class _PilihKategoriState extends State<_PilihKategori> {
  final q = TextEditingController();
  @override void dispose() { q.dispose(); super.dispose(); }
  @override Widget build(BuildContext c) {
    final l = cariKategori(semuaKategori(widget.income), q.text.trim().toLowerCase());
    return Lembar(L.t('Pilih kategori'), tinggi: true, atas: KolomCari(q, L.t('Cari, misalnya bensin'), () => setState(() {})), [
      if (l.isEmpty) Padding(padding: const EdgeInsets.only(top: 24), child: txt(L.t('Tidak ada kategori yang cocok'), 14, w.sub, 5, align: TextAlign.center)),
      for (var i = 0; i < l.length; i += 3) Padding(padding: const EdgeInsets.only(top: 8), child: Row(children: [for (var j = i; j < i + 3; j++) ...[if (j > i) gx(8), Expanded(child: j >= l.length ? kosong : _petak(c, l[j]))]])),
    ]);
  }
  Widget _petak(BuildContext c, String v) {
    final on = v == widget.kini;
    return Tap(on: () => Navigator.of(c).pop(v), pilih: on, child: Container(height: 102, padding: const EdgeInsets.symmetric(horizontal: 4), decoration: kotak(on ? w.raised : w.surface, 22, on ? w.link : null), child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [catBadge(v, 42), gy(7), txt(Cats.say(v), 13, on ? w.link : w.text, 7, align: TextAlign.center, max: 2)])));
  }
}
/// Pilihan dompet sebaris.
Widget pilihDompet(String kini, void Function(String id) on) => SingleChildScrollView(scrollDirection: Axis.horizontal, child: Row(children: [
  for (final (i, d) in Dompet.choices(kini).indexed) Padding(padding: EdgeInsets.only(left: i == 0 ? 0 : 8), child: chip('${d.$2} ${d.$3}', d.$1 == Dompet.real(kini), () => on(d.$1)))]));

// ── form catat / ubah transaksi ──
/// lama = null berarti baru; hasil = isi awal dari scan struk (belum tersimpan).
Future<void> bukaForm({Tx? lama, bool income = false, Tx? hasil}) => bukaLembar<void>((c) => FormTx(lama, income, hasil), penuh: true);
class FormTx extends StatefulWidget {
  final Tx? lama, hasil; final bool income;
  const FormTx(this.lama, this.income, this.hasil);
  @override State<FormTx> createState() => _FormTxState();
}
class _FormTxState extends State<FormTx> {
  late bool income, dipilih;                       // dipilih = kategori dipilih sendiri, jangan ditebak lagi
  late String cat, tgl, svc, dompet, _awal;
  int n = 0;
  final ket = TextEditingController(), cari = TextEditingController(), km = TextEditingController();
  final gulir = ScrollController();

  @override void initState() {
    super.initState();
    final v = widget.lama ?? widget.hasil;
    income = v?.income ?? widget.income; cat = v?.cat ?? ''; tgl = v?.date ?? Fmt.today(); svc = v?.svc ?? ''; dompet = v?.wallet ?? ''; dipilih = v != null; n = v?.amount ?? 0;
    ket.text = v?.desc ?? '';
    if (v != null && v.km > 0) km.text = Fmt.num(v.km);
    _awal = _sidik;
  }
  @override void dispose() { ket.dispose(); cari.dispose(); km.dispose(); gulir.dispose(); super.dispose(); }
  bool get _servis => Cats.isVehicle(cat) && svc.isNotEmpty;
  String get _sidik => '$income|$n|${ket.text}|$cat|$tgl|$svc|${Dompet.real(dompet)}|${Fmt.digits(km.text)}';
  /// Yang sudah berisi hanya bisa ditutup lewat tombol X; yang masih kosong langsung tertutup.
  bool get _berisi => widget.hasil != null || (widget.lama != null ? _sidik != _awal : n > 0 || ket.text.trim().isNotEmpty || km.text.isNotEmpty);

  /// Tebak kategori dari keterangan: catatan lama yang sama lebih dulu, lalu kata kunci.
  void _tebak() {
    if (dipilih) return;
    final q = ket.text.trim().toLowerCase();
    var f = '';
    if (q.length >= 3) {
      for (final t in Store.txs) if (t.income == income && t.desc.toLowerCase() == q) { f = t.cat; break; }
      if (f.isEmpty) for (final k in q.split(RegExp(r'[^a-z0-9]+'))) { if (k.length < 3) continue; for (final c in semuaKategori(income)) if (f.isEmpty && ' ${Cats.words(c)} ${c.name.toLowerCase()} '.contains(' $k ')) f = c.val; }
    }
    if (f != cat) { cat = f; svc = ''; }
  }
  void _kategori(String c) => setState(() { if (c != cat) svc = ''; cat = c; dipilih = true; cari.clear(); tutupKeyboard(); });

  List<String> _tawaran() {
    final q = cari.text.trim().toLowerCase(), hitung = <String, int>{};
    for (final t in Store.txs.where((t) => t.income == income).take(150)) hitung[t.cat] = (hitung[t.cat] ?? 0) + 1;
    final l = semuaKategori(income), i = {for (var k = 0; k < l.length; k++) l[k]: k};
    l.sort((x, y) { final c = (hitung[y.val] ?? 0) - (hitung[x.val] ?? 0); return c != 0 ? c : i[x]! - i[y]!; });
    return q.isNotEmpty ? cariKategori(l, q) : {if (cat.isNotEmpty) cat, for (final c in l) c.val}.take(7).toList();
  }
  String _petunjuk() {
    Tx? t;
    for (final x in Store.txs) {
      if (x.svc != svc || x.id == widget.lama?.id) continue;
      if (_servis ? Cats.isVehicle(x.cat) && x.km > 0 && (t == null || x.km > t.km) : Cats.isDigital(x.cat) && t == null) t = x;
    }
    if (t == null) return '${L.t('Belum ada catatan ')}${L.t(svc)}${L.t(' sebelumnya.')}';
    if (!_servis) return '${L.t(svc)}${L.t(' terakhir dibayar ')}${Fmt.tgl(t.date)}, ${Fmt.rp(t.amount)}.';
    final k = Fmt.digits(km.text);
    return '${L.t(svc)}${L.t(' terakhir di ')}${Fmt.num(t.km)} km (${Fmt.tgl(t.date)}).${k <= 0 ? '' : k >= t.km ? '${L.t(' Selisih ')}${Fmt.num(k - t.km)} km.' : L.t(' Angka ini lebih kecil dari catatan sebelumnya.')}';
  }
  Future<void> _layanan(bool mobil) async {
    // kelompoknya ikut dicari: "musik" menampilkan Spotify, Joox, ...
    final o = [(mobil ? 'Bukan servis' : 'Tidak diisi', ''), if (mobil) for (final x in Cats.servis) (x, '') else for (final g in Cats.digital) for (final x in g.skip(1)) (x, g[0])];
    if (svc.isNotEmpty && !o.any((x) => x.$1 == svc)) o.insert(1, (svc, ''));
    final opsi = [for (final x in o) L.t(x.$1)], i = await pilihSatu(mobil ? L.t('Servis kendaraan') : L.t('Jenis layanan'), opsi, svc.isEmpty ? 0 : o.indexWhere((x) => x.$1 == svc),
        petunjuk: mobil ? L.t('Cari servis, misalnya oli') : L.t('Cari layanan, misalnya Netflix'), cari: [for (final (k, x) in o.indexed) k == 0 ? '' : '${opsi[k]} ${x.$1} ${x.$2} ${L.t(x.$2)}'.toLowerCase()]);
    if (i != null && mounted) setState(() { svc = i == 0 ? '' : o[i].$1; dipilih = true; });
  }

  void _simpan(bool lagi) {
    final d = ket.text.trim();
    if (n <= 0) return pesan(L.t('Isi jumlah uangnya'), true);
    if (d.isEmpty) return pesan(L.t('Isi keterangannya'), true);
    if (cat.isEmpty) return pesan(L.t('Pilih kategori dulu'), true);
    final o = widget.lama, k = _servis ? Fmt.digits(km.text).clamp(0, 9999999) : 0;
    final t = Tx(o?.id ?? uuid(), income, d, cat, Cats.icon(cat), n, tgl, o != null && o.time.isNotEmpty ? o.time : Fmt.nowTime(), k, svc, dompet, '');
    if (o != null) {
      if (o.hash != t.hash) { Store.replace(o, t); pesan(L.t('Perubahan disimpan')); }
      Navigator.of(context).pop();
      return;
    }
    Store.add(t, widget.hasil != null ? 'Dari scan struk' : null);
    Kabar.catat(t);
    pesan('${income ? L.c('TxForm', 'Masuk ') : L.c('TxForm', 'Keluar ')}${Fmt.rp(n)}${L.t(' dicatat')}');
    if (!lagi) { Navigator.of(context).pop(); return; }
    setState(() { n = 0; ket.clear(); cari.clear(); km.clear(); cat = ''; svc = ''; dipilih = false; });
    if (gulir.hasClients) gulir.jumpTo(0);
    tutupKeyboard();
  }
  void _tekan(String k) {
    HapticFeedback.selectionClick();
    final s = n == 0 ? '' : '$n';
    setState(() => n = int.tryParse(k.isEmpty ? (s.isEmpty ? '' : s.substring(0, s.length - 1)) : s.length + k.length > 12 ? s : s + k) ?? 0);
  }

  Widget _kecil(String ik, String isi, VoidCallback on, {Color? warna, Widget? kanan}) => Tap(on: on, child: Container(height: 50, padding: const EdgeInsets.fromLTRB(14, 0, 12, 0), decoration: kotak(w.surface, 18), child: Row(children: [if (ik.isNotEmpty) ...[ikon(ik, w.link, 21), gx(9)], Expanded(child: fit(isi, 16, warna ?? w.text, 7)), if (kanan != null) kanan])));
  @override Widget build(BuildContext c) {
    Pantau.on(c);
    final m = MediaQuery.of(c), kb = m.viewInsets.bottom, warna = income ? w.green : w.red, o = widget.lama, digit = Fmt.num(n).length, besar = digit > 13 ? 28.0 : digit > 11 ? 32.0 : digit > 9 ? 36.0 : 40.0, t = Fmt.today();
    final mobil = Cats.isVehicle(cat), dig = Cats.isDigital(cat), tawar = _tawaran();
    final tinggiTombol = ((m.size.height - m.padding.vertical - 580) / 4).clamp(36.0, 42.0);
    final isi = Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Container(padding: EdgeInsets.fromLTRB(20, m.padding.top + 8, 20, 12), decoration: BoxDecoration(color: w.hero, borderRadius: const BorderRadius.vertical(bottom: Radius.circular(40))), child: Column(children: [
        Row(children: [ikonBtn('x', w.red, L.t('Tutup'), () => Navigator.of(c).pop(), size: 25, alas: w.card, tebal: 4), Expanded(child: fit(o != null ? L.t('Ubah transaksi') : widget.hasil != null ? L.t('Hasil scan') : L.t('Catat transaksi'), 20, w.text, 8, at: Alignment.center)),
          o == null && widget.hasil == null ? ikonBtn('m-scan', w.text, L.t('Scan struk'), () { Navigator.of(c).pop(); bukaScan(); }, size: 23, alas: w.card, tebal: 2.2) : gx(46)]),
        gy(10),
        segmen([L.t('Uang keluar'), L.t('Uang masuk')], income ? 1 : 0, (_) => setState(() { income = !income; cat = ''; svc = ''; dipilih = false; _tebak(); }), alas: w.card),
        gy(6),
        GestureDetector(onTap: tutupKeyboard, child: Container(height: 50, alignment: Alignment.center, child: Semantics(label: L.t('Jumlah'), child: fit('Rp ${n == 0 ? '0' : Fmt.num(n)}', besar, warna, 9, at: Alignment.center)))),
      ])),
      Expanded(child: SingleChildScrollView(controller: gulir, padding: const EdgeInsets.fromLTRB(20, 14, 20, 8), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        KolomCari(cari, L.t('Ketik kategori'), () => setState(() {}), kanan: Tap(label: L.t('Semua kategori'), on: () async { final v = await pilihKategori(income, cat); if (v != null && mounted) _kategori(v); },
            child: Container(height: 40, padding: const EdgeInsets.fromLTRB(12, 0, 13, 0), decoration: kotak(w.raised, 20), child: Row(children: [ikon('grid', w.link, 17), gx(6), txt(L.t('Semua'), 15, w.link, 7)])))),
        gy(10),
        SizedBox(height: 44, child: tawar.isEmpty ? Align(alignment: Alignment.centerLeft, child: txt(L.t('Tidak ada kategori yang cocok'), 15, w.sub, 5)) : SingleChildScrollView(scrollDirection: Axis.horizontal, child: Row(children: [
          for (final (i, v) in tawar.indexed) Padding(padding: EdgeInsets.only(left: i == 0 ? 0 : 8), child: Tap(on: () => _kategori(v), pilih: v == cat, child: Container(height: 44, padding: const EdgeInsets.fromLTRB(14, 0, 15, 0), decoration: kotak(v == cat ? w.note : w.raised, 22), child: Row(children: [
            Cats.art(v) != null ? ikon(Cats.art(v)!.$1, v == cat ? putih : w.text, 18, 2.2) : Text(Cats.icon(v), style: const TextStyle(fontSize: 15)), gx(6), txt(Cats.brief(v), 15, v == cat ? putih : w.text, 7)]))))]))),
        if (mobil || dig) ...[gy(10), Row(children: [
          Expanded(flex: 10, child: _kecil(mobil ? 'wrench' : 'phone', svc.isNotEmpty ? L.t(svc) : mobil ? L.t('Servis kendaraan (boleh kosong)') : L.t('Jenis layanan (boleh kosong)'), () => _layanan(mobil), warna: svc.isEmpty ? w.sub : null, kanan: Padding(padding: const EdgeInsets.only(left: 6, right: 2), child: ikon('search', w.link, 18)))),
          if (_servis) ...[gx(10), Expanded(flex: 8, child: Isian(km, L.t('KM saat ini'), angka: true, max: 10, tinggi: 50, on: (_) => setState(() {})))]]),
          if (svc.isNotEmpty) Padding(padding: const EdgeInsets.fromLTRB(2, 8, 0, 0), child: baris(_petunjuk(), 13, w.sub))],
        gy(10),
        Isian(ket, L.t('Untuk apa? Contoh: makan siang'), banyak: true, huruf: true, max: Tx.DESC, tinggi: 50, aturan: [Nomor()], on: (_) => setState(_tebak)),
        gy(10),
        Row(children: [Expanded(child: Semantics(label: L.t('Pilih tanggal'), child: _kecil('m-riwayat', tgl == t ? L.t('Hari ini') : tgl == Fmt.plus(t, -1) ? L.t('Kemarin') : '${Fmt.hr[Fmt.dow(tgl)]}, ${Fmt.day(tgl)} ${Fmt.bln[Fmt.month(tgl)]}${tgl.startsWith(t.substring(0, 4)) ? '' : ' ${tgl.substring(0, 4)}'}', () async { final d = await pilihTanggal(tgl); if (d != null && mounted) setState(() => tgl = d); }))),
          if (Dompet.on && Dompet.choices(dompet).length > 1) ...[gx(10), Expanded(child: Semantics(label: L.t('Pilih dompet'), child: _kecil('', Dompet.label(dompet), () async {
            final l = Dompet.choices(dompet), i = await pilihSatu(income ? L.t('Masuk ke dompet') : L.t('Pakai dompet'), [for (final d in l) '${d.$2} ${d.$3}'], l.indexWhere((d) => d.$1 == Dompet.real(dompet)));
            if (i != null && mounted) setState(() => dompet = l[i].$1);
          })))]]),
      ]))),
      Padding(padding: EdgeInsets.fromLTRB(20, 4, 20, 16 + (kb > 0 ? kb : m.padding.bottom)), child: Column(children: [
        // tombol angka disembunyikan selama keyboard HP terbuka
        if (kb == 0) for (final r in const [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['000', '0', '']]) Row(children: [for (final k in r) Expanded(child: Tap(label: k.isEmpty ? L.t('Hapus satu angka') : k, on: () => _tekan(k), lama: k.isEmpty ? () => setState(() => n = 0) : null, child: Container(height: tinggiTombol, alignment: Alignment.center, child: k.isEmpty ? ikon('backspace', w.text, 23, 2.1) : txt(k, 21, w.text, 7))))]),
        gy(8),
        Row(children: [
          if (o != null) ...[ikonBtn('trash-2', w.red, L.t('Hapus transaksi'), () async { if (await yakin(L.t('Hapus transaksi?'), '${o.title}, ${Fmt.rp(o.amount)}${L.t('. Tindakan ini juga menghapusnya dari database.')}', L.t('Hapus'), merah: true) && c.mounted) { Navigator.of(c).pop(); Store.remove(o); pesan(L.t('Transaksi dihapus')); } }, kotakan: 56, alas: w.redBg), gx(10)]
          else if (widget.hasil == null) ...[Expanded(flex: 100, child: btn(L.t('Simpan & lagi'), false, () => _simpan(true))), gx(10)],
          Expanded(flex: 135, child: btn(L.t('Simpan'), true, () => _simpan(false)))]),
      ])),
    ]);
    return PopScope(canPop: !_berisi, onPopInvokedWithResult: (sudah, _) { if (!sudah) pesan(L.t('Tekan tombol X untuk menutup'), true); }, child: Material(color: w.bg, child: isi));
  }
}

/// Kepala berwarna dengan air, dipakai Beranda.
Widget airTema({required double muka, double bawah = 40, double miring = 9, double dalam = 40, double atas = 0, double jarak = 14, double amp = 7}) =>
    Air(alas: w.hero, depan: w.note, depan2: w.note2, belakang: w.a2, belakang2: w.b2, muka: muka, bawah: bawah, miring: miring, dalam: dalam, atas: atas, jarak: jarak, amp: amp);
