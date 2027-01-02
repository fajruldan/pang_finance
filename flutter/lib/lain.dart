import 'dart:async';

import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import 'air.dart';
import 'api.dart';
import 'cats.dart';
import 'dompet.dart';
import 'fmt.dart';
import 'foto.dart';
import 'grafik.dart';
import 'inti.dart';
import 'kabar.dart';
import 'kalender.dart';
import 'l.dart';
import 'laporan.dart';
import 'layar_dompet.dart';
import 'scan.dart';
import 'store.dart';
import 'tampilan.dart';
import 'transaksi.dart';
import 'tx.dart';
import 'ui.dart';

Color warnaHex(String s, Color d) { final v = s.length == 7 && s.startsWith('#') ? int.tryParse(s.substring(1), radix: 16) : null; return v == null ? d : Color(0xff000000 | v); }
List<Json> tanpa(List<Json> l, Json o) => [for (final x in l) if (!identical(x, o)) x];

// ── Budget ──
class LayarBudget extends StatelessWidget {
  const LayarBudget();
  static const _warna = ['#f97316', '#3b82f6', '#ec4899', '#a855f7', '#10b981', '#f59e0b', '#06b6d4', '#84cc16'];
  @override Widget build(BuildContext c) {
    Pantau.on(c);
    final sp = Store.budgetSpent(), hide = Store.flag('hide'), t = Fmt.today();
    final batas = Store.budgets.fold<int>(0, (a, b) => a + ji(b, 'limit')), sisa = batas - sp.fold<int>(0, (a, b) => a + b);
    return Halaman([
      judul(c, L.t('Budget')),
      if (sp.isEmpty) hampa('m-budget', L.t('Belum ada budget'), L.t('Tentukan batas belanja per kategori supaya pengeluaran terkendali.'))
      else Padding(padding: const EdgeInsets.only(top: 6), child: Text.rich(TextSpan(style: gaya(16, w.sub, 5, height: 1.4), children: [TextSpan(text: sisa < 0 ? L.t('Lewat ') : L.t('Sisa ')), TextSpan(text: hide ? 'Rp ••••' : Fmt.rp(sisa.abs()), style: gaya(16, sisa < 0 ? w.red : w.text, 9)), TextSpan(text: '${L.t(' sampai ')}${Fmt.daysIn(Fmt.year(t), Fmt.month(t))} ${Fmt.bulan[Fmt.month(t)]}')]))),
      for (var i = 0; i < sp.length; i += 2) Padding(padding: EdgeInsets.only(top: i == 0 ? 14 : 12), child: Row(children: [Expanded(child: _tangki(i, sp[i], hide)), gx(12), Expanded(child: i + 1 < sp.length ? _tangki(i + 1, sp[i + 1], hide) : kosong)])),
      gy(18), btn(L.t('+  Tambah budget'), true, () => _ubah(null)),
    ]);
  }
  /// Tangki satu kategori: tinggi airnya adalah sisa budget.
  Widget _tangki(int i, int pakai, bool hide) {
    final b = Store.budgets[i], batas = ji(b, 'limit'), sisa = batas - pakai, bagian = batas > 0 ? (sisa / batas).clamp(0.0, 1.0) : 0.0, tipis = bagian <= .2, cat = '${js(b, 'icon', '💸')} ${js(b, 'name')}';
    return Tap(label: '${L.t('Budget ')}${Cats.say(js(b, 'name'))}${hide ? '' : ', ${Fmt.signed(sisa)} ${L.t('sisa dari ')}${Fmt.rp(batas)}'}', on: () => _ubah(b), child: SizedBox(height: 184, child: Stack(children: [
      Positioned.fill(child: Air(alas: w.raised, depan: tipis ? w.note : w.a2, depan2: tipis ? w.note2 : w.b2, muka: bagian <= 0 ? 400 : 184 * (1 - bagian), amp: 3.5, atas: 16, bawah: 34)),
      Padding(padding: const EdgeInsets.fromLTRB(14, 12, 10, 0), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Row(children: [Cats.art(cat) != null ? catBadge(cat, 34) : emoji(js(b, 'icon', '💸'), warnaHex(js(b, 'color'), w.note), 34), gx(9), Expanded(child: fit(Cats.brief(js(b, 'name')), 16, w.text, 7))]), gy(8),
        fit(hide ? 'Rp ••••' : Fmt.signed(sisa), 21, sisa < 0 ? w.red : w.text, 9), gy(1),
        fit(hide ? '${(bagian * 100).round()}${L.t('% tersisa')}' : '${sisa < 0 ? L.t('lewat dari ') : L.t('sisa dari ')}${Fmt.rp(batas)}', 14, w.text, 5)]))])));
  }
  static Future<void> _ubah(Json? b) => bukaLembar((c) => _UbahBudget(b));
}
class _UbahBudget extends StatefulWidget {
  final Json? b;
  const _UbahBudget(this.b);
  @override State<_UbahBudget> createState() => _UbahBudgetState();
}
class _UbahBudgetState extends State<_UbahBudget> {
  late final e = TextEditingController(text: widget.b == null ? '' : Fmt.num(ji(widget.b!, 'limit')));
  String cat = '';
  @override void dispose() { e.dispose(); super.dispose(); }
  void _simpan() {
    final n = Fmt.digits(e.text), b = widget.b;
    if (b == null && cat.isEmpty) return pesan(L.t('Pilih kategori dulu'), true);
    if (n <= 0) return pesan(L.t('Isi batas budget'), true);
    if (b != null) { b['limit'] = n; } else {
      final nama = Cats.name(cat);
      if (Store.budgets.any((x) => js(x, 'name') == nama)) return pesan('${L.t('Budget ')}${Cats.say(nama)}${L.t(' sudah ada')}', true);
      Store.budgets.add({'name': nama, 'icon': Cats.icon(cat), 'limit': n, 'color': LayarBudget._warna[Store.budgets.length % 8]});
    }
    Navigator.of(context).pop();
    Store.changed();
    pesan(L.t('Budget disimpan'));
  }
  @override Widget build(BuildContext c) {
    final b = widget.b, nama = b == null ? '' : Cats.say(js(b, 'name'));
    return Lembar(b == null ? L.t('Budget baru') : '${js(b, 'icon')}  $nama', [
      if (b == null) ...[label(L.t('Kategori')), pilih('tag', cat.isEmpty ? L.t('Pilih kategori') : Cats.full(cat), () async { final v = await pilihKategori(false, cat); if (v != null && mounted) setState(() => cat = v); })],
      label(L.t('Batas per bulan (Rp)')), uang(e),
    ], kaki: Row(children: [
      if (b != null) ...[Expanded(child: bahaya(L.t('Hapus'), () async { if (await yakin(L.t('Hapus budget?'), nama + L.t(' tidak dipantau lagi. Transaksinya tetap ada.'), L.t('Hapus'), merah: true) && c.mounted) { Navigator.of(c).pop(); Store.budgets = tanpa(Store.budgets, b); Store.changed(); pesan(L.t('Budget dihapus')); } })), gx(10)],
      Expanded(child: btn(L.t('Simpan'), true, _simpan))]));
  }
}

// ── Tabungan ──
class LayarTabungan extends StatelessWidget {
  const LayarTabungan();
  static String tenggat(Json g) {
    final d = js(g, 'deadlineDate');
    if (!Fmt.valid(d)) return js(g, 'deadline');
    final n = Fmt.epoch(d) - Fmt.epoch(Fmt.today());
    return Fmt.tgl(d) + (n > 60 ? ' (${L.n(n ~/ 30, ' bulan lagi)')}' : n > 0 ? ' (${L.n(n, ' hari lagi)')}' : n == 0 ? L.t(' (hari ini)') : L.t(' (lewat)'));
  }
  /// Saran setoran per bulan supaya target tercapai tepat waktu.
  static int perBulan(Json g) {
    final d = js(g, 'deadlineDate'), kurang = ji(g, 'target') - ji(g, 'current');
    if (kurang <= 0 || !Fmt.valid(d)) return 0;
    final n = Fmt.epoch(d) - Fmt.epoch(Fmt.today());
    return n < 31 ? 0 : (kurang / (n / 30.4) / 1000).ceil() * 1000;
  }
  Future<void> _uang(Json g, bool masuk) => bukaLembar((c) {
    final e = TextEditingController();
    return Lembar((masuk ? L.t('Setor ke ') : L.t('Tarik dari ')) + js(g, 'name'), [label(masuk ? L.t('Jumlah setor (Rp)') : L.t('Jumlah tarik (Rp), tersedia ') + Fmt.num(ji(g, 'current'))), uang(e)], kaki: btn(masuk ? L.t('Setor') : L.t('Tarik'), true, () {
      final n = Fmt.digits(e.text), k = ji(g, 'current');
      if (n <= 0) return pesan(L.t('Isi jumlahnya'), true);
      if (!masuk && n > k) return pesan(L.t('Dana tidak cukup'), true);
      g['current'] = masuk ? k + n : k - n;
      Navigator.of(c).pop();
      Store.changed();
      pesan((masuk ? L.t('Setor ') : L.t('Tarik ')) + Fmt.rp(n));
    }));
  });
  @override Widget build(BuildContext c) {
    Pantau.on(c);
    return Halaman([
      judul(c, L.t('Tabungan'), kanan: plus(L.t('Tambah tabungan'), () => bukaLembar((c) => const _TabunganBaru()))),
      if (Store.goals.isEmpty) Padding(padding: const EdgeInsets.only(top: 10), child: kartu([hampa('coins', L.t('Belum ada target'), L.t('Buat target pertama, misalnya dana darurat atau laptop baru.'))])),
      for (final g in Store.goals) Padding(padding: const EdgeInsets.only(top: 10), child: _satu(g)),
    ]);
  }
  Widget _satu(Json g) {
    final cur = ji(g, 'current'), tar = ji(g, 'target') < 1 ? 1 : ji(g, 'target'), p = (cur * 100 / tar).round().clamp(0, 100), ok = cur >= tar, m = perBulan(g), hide = Store.flag('hide');
    String rp(int n) => hide ? 'Rp ••••' : Fmt.rp(n);
    return kartu([
      Row(children: [emoji(js(g, 'icon', '💰'), w.note, 48), gx(13), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [txt(js(g, 'name'), 16.5, w.text, 8, max: 1), gy(6), fit(ok ? L.t('Target tercapai') : tenggat(g), 14, ok ? w.green : w.sub, 5)])),
        ikonBtn('trash-2', w.sub, L.t('Hapus tabungan'), () async { if (await yakin(L.t('Hapus tabungan?'), js(g, 'name') + L.t(' dan catatan progresnya akan dihapus.'), L.t('Hapus'), merah: true)) { Store.goals = tanpa(Store.goals, g); Store.changed(); pesan(L.t('Tabungan dihapus')); } }, kotakan: 44)]),
      gy(18), Row(children: [Expanded(child: fit(rp(cur), 21, w.text, 9)), txt('$p%', 16, ok ? w.green : w.sub, 8)]), gy(10), Isi(p / 100, w.note, 12), gy(10),
      baris(ok ? L.t('dari ') + rp(tar) : '${L.t('Kurang ')}${rp(tar - cur)}${L.t(' dari ')}${rp(tar)}${m > 0 && !hide ? '${L.t('. Setor sekitar ')}${rp(m)}${L.t(' per bulan.')}' : ''}', 14, w.sub),
      gy(16), duaTombol(btn(L.t('Tarik'), false, () => _uang(g, false)), btn(L.t('Setor'), true, () => _uang(g, true)))]);
  }
}
class _TabunganBaru extends StatefulWidget { const _TabunganBaru(); @override State<_TabunganBaru> createState() => _TabunganBaruState(); }
class _TabunganBaruState extends State<_TabunganBaru> {
  static const _emo = ['💰', '💻', '🏖️', '🛵', '🏠', '📱', '✈️', '🛡️', '🎓', '💍', '🏋️', '🎮', '📷', '🎸', '🎁', '👶'];
  final nama = TextEditingController(), target = TextEditingController(), ada = TextEditingController();
  String e = _emo[0], tgl = '';
  @override void dispose() { nama.dispose(); target.dispose(); ada.dispose(); super.dispose(); }
  void _simpan() {
    final n = nama.text.trim(), t = Fmt.digits(target.text);
    if (n.isEmpty) return pesan(L.t('Isi nama tabungan'), true);
    if (t <= 0) return pesan(L.t('Isi target tabungan'), true);
    if (tgl.isEmpty) return pesan(L.t('Pilih tanggal target'), true);
    Store.goals.add({'name': n, 'icon': e, 'target': t, 'current': Fmt.digits(ada.text), 'deadline': '${Fmt.blnId[Fmt.month(tgl)]} ${tgl.substring(0, 4)}', 'deadlineDate': tgl, 'color': '#888'});
    Navigator.of(context).pop();
    Store.changed();
    pesan(L.t('Tabungan ditambahkan'));
  }
  @override Widget build(BuildContext c) => Lembar(L.t('Target tabungan baru'), [
    for (var r = 0; r < 16; r += 8) Row(children: [for (var i = r; i < r + 8; i++) Expanded(child: Tap(pilih: e == _emo[i], on: () => setState(() => e = _emo[i]), child: Container(height: 42, alignment: Alignment.center, decoration: kotak(e == _emo[i] ? w.note : Colors.transparent, 13), child: Text(_emo[i], style: const TextStyle(fontSize: 20)))))]),
    label(L.t('Nama tabungan')), Isian(nama, L.t('Contoh: Dana darurat'), huruf: true), label(L.t('Target (Rp)')), uang(target), label(L.t('Sudah terkumpul (Rp, boleh kosong)')), uang(ada),
    label(L.t('Tanggal target')), pilih('calendar', tgl.isEmpty ? L.t('Pilih tanggal') : Fmt.tgl(tgl), () async { final d = await pilihTanggal(tgl.isEmpty ? Fmt.plus(Fmt.today(), 180) : tgl); if (d != null && mounted) setState(() => tgl = d); }),
  ], kaki: btn(L.t('Simpan'), true, _simpan));
}

// ── Terjadwal ──
class LayarTerjadwal extends StatelessWidget {
  const LayarTerjadwal();
  static const kode = ['daily', 'weekly', 'monthly', 'yearly', 'custom'], nama = ['Setiap hari', 'Setiap minggu', 'Setiap bulan', 'Setiap tahun', 'Setiap beberapa bulan'];
  static String kapan(Json r) {
    final f = js(r, 'freq'), d = ji(r, 'day', 1);
    if (f == 'daily') return L.t('Setiap hari');
    if (f == 'weekly') return L.t('Setiap ') + Fmt.hariNama[d == 0 ? 1 : d % 7];
    if (f == 'yearly') return L.t('Setiap tahun');
    return '${f == 'custom' ? '${L.t('Setiap ')}${ji(r, 'interval', 1) < 1 ? 1 : ji(r, 'interval', 1)}${L.c('Recurring', ' bulan')}' : L.t('Setiap bulan')}${L.t(', tanggal ')}${d < 1 ? 1 : d}';
  }
  @override Widget build(BuildContext c) {
    Pantau.on(c);
    return Halaman([
      judul(c, L.t('Terjadwal'), kanan: plus(L.t('Tambah terjadwal'), () => bukaLembar((c) => const _UbahJadwal(null), penuh: true))),
      if (Store.recurring.isEmpty) Padding(padding: const EdgeInsets.only(top: 10), child: kartu([hampa('repeat', L.t('Belum ada jadwal'), L.t('Gaji, kos, atau langganan bisa dicatat otomatis setiap bulan.'))])),
      for (final r in Store.recurring) Padding(padding: const EdgeInsets.only(top: 8), child: Tap(on: () => bukaLembar((c) => _UbahJadwal(r), penuh: true), child: Container(padding: const EdgeInsets.all(14), decoration: kotak(w.surface, 20), child: Row(children: [
        catBadge(js(r, 'cat'), 46), gx(13),
        Expanded(child: Opacity(opacity: r['active'] == true ? 1 : .5, child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [txt(js(r, 'desc'), 15.5, w.text, 7, max: 1), gy(5), fit('${r['type'] == 'income' ? '+' : '-'}${Fmt.rp(ji(r, 'amount'))}', 14.5, r['type'] == 'income' ? w.green : w.red, 8), gy(5),
          txt(kapan(r) + (Fmt.valid(js(r, 'lastRun')) ? '${L.t(' · terakhir ')}${Fmt.day(js(r, 'lastRun'))} ${Fmt.bln[Fmt.month(js(r, 'lastRun'))]}' : ''), 13.5, w.sub, 5, max: 1)]))),
        gx(10), Sakelar(r['active'] == true, () { r['active'] = r['active'] != true; Store.changed(); }, r['active'] == true ? L.t('Aktif') : L.t('Mati'))])))),
      if (Store.recurring.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 18), child: baris(L.t('Dicatat otomatis saat aplikasi dibuka pada harinya.'), 14, w.sub, 5, TextAlign.center)),
    ]);
  }
}
class _UbahJadwal extends StatefulWidget { final Json? r; const _UbahJadwal(this.r); @override State<_UbahJadwal> createState() => _UbahJadwalState(); }
class _UbahJadwalState extends State<_UbahJadwal> {
  late final r = widget.r;
  late bool masuk = r?['type'] == 'income';
  late String cat = r == null ? '' : js(r!, 'cat'), freq = r == null ? 'monthly' : js(r!, 'freq', 'monthly'), dompet = r == null ? '' : js(r!, 'wallet');
  late int hari = r == null ? 1 : ji(r!, 'day', 1), tiap = r == null ? 2 : ji(r!, 'interval', 2).clamp(1, 24);
  late final nama = TextEditingController(text: r == null ? '' : js(r!, 'desc')), jml = TextEditingController(text: r == null ? '' : Fmt.num(ji(r!, 'amount')));
  @override void dispose() { nama.dispose(); jml.dispose(); super.dispose(); }
  void _simpan() {
    final d = nama.text.trim(), x = Fmt.digits(jml.text);
    if (d.isEmpty) return pesan(L.t('Isi nama transaksi'), true);
    if (x <= 0) return pesan(L.t('Isi jumlahnya'), true);
    if (cat.isEmpty) return pesan(L.t('Pilih kategori dulu'), true);
    final o = r ?? <String, dynamic>{'id': uuid(), 'active': true, 'lastRun': null};
    o.addAll({'desc': d, 'amount': x, 'cat': cat, 'icon': Cats.icon(cat), 'type': masuk ? 'income' : 'expense', 'freq': freq, 'interval': freq == 'custom' ? tiap : 1, 'day': freq == 'monthly' || freq == 'custom' ? hari.clamp(1, 28) : hari});
    if (dompet.isNotEmpty) { o['wallet'] = dompet; } else { o.remove('wallet'); }
    if (r == null) Store.recurring.add(o);
    Navigator.of(context).pop();
    Store.changed();
    pesan(L.t('Jadwal disimpan'));
  }
  Widget _langkah(int v, int lo, int hi, String suf, void Function(int) f) => Container(decoration: kotak(w.surface, 16, w.line), child: Row(children: [ikonBtn('minus', w.text, L.t('Kurangi'), () => setState(() => f(v <= lo ? hi : v - 1)), kotakan: 54), Expanded(child: txt('$v$suf', 17, w.text, 7, align: TextAlign.center)), ikonBtn('plus', w.text, L.t('Tambah'), () => setState(() => f(v >= hi ? lo : v + 1)), kotakan: 54)]));
  @override Widget build(BuildContext c) => Lembar(r == null ? L.t('Jadwal baru') : L.t('Ubah jadwal'), penuh: true, [
    segmen([L.t('Pengeluaran'), L.t('Pemasukan')], masuk ? 1 : 0, (_) => setState(() => masuk = !masuk)),
    label(L.t('Nama')), Isian(nama, L.t('Contoh: Kos, gaji, Netflix'), huruf: true), label(L.t('Jumlah (Rp)')), uang(jml),
    label(L.t('Kategori')), pilih('tag', cat.isEmpty ? L.t('Pilih kategori') : Cats.full(cat), () async { final v = await pilihKategori(masuk, cat); if (v != null && mounted) setState(() => cat = v); }),
    label(L.t('Seberapa sering')), pilih('repeat', L.t(LayarTerjadwal.nama[LayarTerjadwal.kode.indexOf(freq).clamp(0, 4)]), () async { final i = await pilihSatu(L.t('Seberapa sering'), L.all(LayarTerjadwal.nama), LayarTerjadwal.kode.indexOf(freq)); if (i != null && mounted) setState(() { freq = LayarTerjadwal.kode[i]; hari = 1; }); }),
    if (freq == 'custom') ...[label(L.t('Setiap berapa bulan')), _langkah(tiap, 1, 24, L.c('Recurring', ' bulan'), (v) => tiap = v)],
    if (freq == 'custom' || freq == 'monthly') ...[label(L.t('Tanggal')), _langkah(hari.clamp(1, 28), 1, 28, '', (v) => hari = v)],
    if (freq == 'weekly') ...[label(L.t('Hari')), Row(children: [for (var i = 1; i <= 7; i++) ...[if (i > 1) gx(5), Expanded(child: Tap(pilih: hari == i, on: () => setState(() => hari = i), child: Container(height: 44, alignment: Alignment.center, decoration: kotak(hari == i ? w.note : w.raised, 13), child: txt(Fmt.hr[i % 7], 13, hari == i ? putih : w.sub, 7))))]])],
    if (Dompet.on && Dompet.choices(dompet).length > 1) ...[label(L.c('Recurring', 'Dompet')), pilihDompet(dompet, (v) => setState(() => dompet = v))],
  ], kaki: Row(children: [
    if (r != null) ...[ikonBtn('trash-2', w.red, L.t('Hapus jadwal'), () async { if (await yakin(L.t('Hapus jadwal?'), js(r!, 'desc') + L.t(' tidak dicatat otomatis lagi. Transaksi yang sudah ada tetap tersimpan.'), L.t('Hapus'), merah: true) && c.mounted) { Navigator.of(c).pop(); Store.recurring = tanpa(Store.recurring, r!); Store.changed(); pesan(L.t('Jadwal dihapus')); } }, kotakan: 54, alas: w.redBg), gx(10),
      Expanded(child: btn(L.t('Catat sekarang'), false, () { Navigator.of(c).pop(); Store.runOne(r!, Fmt.today(), false); Store.changed(); pesan(js(r!, 'desc') + L.t(' dicatat')); })), gx(10)],
    Expanded(child: btn(L.t('Simpan'), true, _simpan))]));
}

// ── Menu ──
class LayarMenu extends StatelessWidget {
  const LayarMenu();
  @override Widget build(BuildContext c) {
    Pantau.on(c);
    final hide = Store.flag('hide'), batas = Store.budgets.fold<int>(0, (a, b) => a + ji(b, 'limit')), pakai = Store.budgetSpent().fold<int>(0, (a, b) => a + b), aktif = Store.recurring.where((r) => r['active'] == true).length, act = Dompet.actives().length, semua = Dompet.count, f = Foto.keadaan();
    var g = L.t('Buat target tabungan');
    if (Store.goals.isNotEmpty) { final o = Store.goals[0], t = ji(o, 'target'); g = '${js(o, 'name')}${L.t(', terkumpul ')}${t > 0 ? (ji(o, 'current') * 100 / t).round().clamp(0, 100) : 0}%'; }
    return Halaman([
      judul(c, L.t('Menu'), sub: false),
      gy(10),
      Tap(on: menuFoto, child: Container(padding: const EdgeInsets.fromLTRB(18, 14, 18, 14), decoration: kotak(w.box, 30), child: Row(children: [const Avatar(56), gx(14), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [txt(Store.user, 19, w.text, 8, max: 1), gy(2), txt(Store.syncError.isNotEmpty ? Store.syncError : f.isNotEmpty ? f : L.t('Ganti foto profil'), 14, Store.syncError.isNotEmpty || f.isNotEmpty ? w.amber : w.sub, 5)])), gx(10), ikon('camera', w.sub, 22)]))),
      gy(8),
      butir('m-budget', L.t('Budget'), batas == 0 ? L.t('Belum diatur') : hide ? '${(pakai * 100 / batas).round()}${L.t('% terpakai')}' : '${pakai > batas ? L.t('Lewat ') : L.t('Sisa ')}${Fmt.rp((batas - pakai).abs())}${L.t(' bulan ini')}', () => Inti.buka(const LayarBudget())),
      butir('m-tabungan', L.t('Tabungan'), g, () => Inti.buka(const LayarTabungan())),
      butir('repeat', L.t('Terjadwal'), aktif == 0 ? L.t('Belum ada') : '$aktif${L.t(' aktif')}', () => Inti.buka(const LayarTerjadwal())),
      butir('c-dompet', L.t('Dompet'), semua < 2 ? L.t('Pisahkan uang di ATM, tunai, dan lainnya') : '$act${L.t(' aktif')}${semua > act ? ', ${semua - act}${L.t(' dimatikan')}' : ''}', () => Inti.buka(const LayarDompet())),
      butir('m-data', L.t('Laporan'), L.t('PDF, Excel, dan pulihkan data'), () => Inti.buka(const LayarLaporan())),
      butir('m-scan', L.t('Scan struk'), L.t('Isi transaksi dari foto nota'), bukaScan),
      butir('m-log', L.t('Log aktivitas'), L.t('Semua perubahan tercatat'), () => Inti.buka(const LayarLog())),
      butir('m-tampil', L.t('Tampilan'), LayarTampilan.ringkas(), () => Inti.buka(const LayarTampilan())),
      butir('m-atur', L.t('Pengaturan'), L.t('Pengingat, scan struk, dan akun'), () => Inti.buka(const LayarPengaturan())),
      butir('log-out', L.t('Logout'), L.t('Keluar dari akun ini'), Inti.logout, warna: w.red, panah: false),
      gy(16),
      baris('x-dape $versi\n${Store.syncing ? L.t('Menyinkronkan...') : Store.lastSync > 0 ? L.t('Sinkron ') + Fmt.waktu(Store.lastSync) : L.t('Belum pernah sinkron')}', 13, w.sub, 5, TextAlign.center),
    ]);
  }
}

// ── Pengaturan ──
class LayarPengaturan extends StatefulWidget { const LayarPengaturan(); @override State<LayarPengaturan> createState() => _LayarPengaturanState(); }
class _LayarPengaturanState extends State<LayarPengaturan> {
  static const _bln = [0, 1, 2, 3, 4, 6];
  static String _tiap(int n) => n == 0 ? L.t('Mati') : n == 1 ? L.t('Setiap bulan') : L.en ? 'Every $n months' : '$n bulan sekali';
  Widget _saklar(String n, String judul, String sub, bool on, VoidCallback f) => butir(n, judul, sub, f, kanan: Sakelar(on, f, judul));
  Widget _tanda(String n, String judul, String sub, String k) => _saklar(n, judul, sub, Store.flag(k), () { Store.setFlag(k, !Store.flag(k)); Store.lonceng.bunyi(); });
  @override Widget build(BuildContext c) {
    Pantau.on(c);
    final oli = Kabar.oliAkhir(), n = Kabar.bulanOli;
    final pilihanBahasa = Store.prefs.getInt('bahasa') ?? 0, bahasa = [L.t('Ikut bahasa HP'), 'Bahasa Indonesia', 'English'];
    return Halaman([
      judul(c, L.t('Pengaturan')),
      butir('globe', L.t('Bahasa'), bahasa[pilihanBahasa], () async {
        final i = await pilihSatu(L.t('Bahasa'), bahasa, pilihanBahasa);
        if (i == null || !mounted) return;
        await Store.prefs.setInt('bahasa', i);
        L.pakai(i, WidgetsBinding.instance.platformDispatcher.locales);
        Store.lonceng.bunyi();
        unawaited(Kabar.jadwalkan());                     // pengingat yang sudah dijadwalkan ikut berganti bahasa
      }),
      _tanda('eye-off', L.t('Sembunyikan nominal'), L.t('Saldo dan jumlah ditutup titik'), 'hide'),
      _tanda('coins', L.t('Kategori investasi'), L.t('Tabungan, emas, saham, deposito'), 'invest'),
      _saklar('m-tampil', L.t('Gelombang bergerak'), L.t('Air di Beranda dan Budget'), Air.bergerak, () => setState(() => Air.bergerak = !Air.bergerak)),
      _saklar('phone', L.t('Air ikut miring'), L.t('Miringkan HP, permukaan airnya ikut'), Air.ikutMiring, () => setState(() => Air.ikutMiring = !Air.ikutMiring)),
      bagian(L.t('Notifikasi')),
      _saklar('bell', L.t('Notifikasi'), L.t('Transaksi, laporan, scan nota, pindah uang, budget, tabungan, ganti oli, login'), Kabar.on, () async {
        if (!Kabar.on && !await Kabar.izin()) { pesan(L.t('Izin notifikasi ditolak. Nyalakan lewat Setelan HP.'), true); return; }
        Store.setFlag('notif', !Kabar.on); unawaited(Kabar.jadwalkan()); if (mounted) setState(() {});
      }),
      _saklar('m-log', L.t('Ingatkan mencatat'), L.t('Jam 20.00, kalau hari itu belum ada catatan'), !Store.flag('tanpa_malam'), () { Store.setFlag('tanpa_malam', !Store.flag('tanpa_malam')); unawaited(Kabar.jadwalkan()); setState(() {}); }),
      butir('wrench', L.t('Ingatkan ganti oli'), n == 0 ? _tiap(0) : '${_tiap(n)}. ${oli == null ? L.t('Belum ada catatan ganti oli') : L.t('Berikutnya ') + Fmt.tgl(Kabar.jatuhOli(oli.date, n))}', () async { final i = await pilihSatu(L.t('Ingatkan ganti oli'), [for (final b in _bln) _tiap(b)], _bln.indexOf(n)); if (i != null && mounted) { setState(() => Kabar.bulanOli = _bln[i]); unawaited(Kabar.jadwalkan()); } }),
      bagian(L.t('Akun')),
      butir('id-card', L.t('Ganti username atau password'), L.t('Masuk sebagai ') + Store.user, () => bukaLembar((c) => const _GantiAkun(), penuh: true)),
      butir('sparkles', 'OpenAI API key', L.t('Dipakai untuk scan struk'), () => bukaLembar((c) => const _Kunci())),
      butir('file-text', L.t('Kebijakan privasi'), L.t('Data apa yang disimpan dan siapa yang bisa melihat'), privasi),
      butir('trash-2', L.t('Hapus akun'), L.t('Akun dan semua datanya hilang selamanya'), () => bukaLembar((c) => const _HapusAkun()), warna: w.red),
    ]);
  }
}
Future<void> privasi() async { final u = '${Api.SITE}privasi.html${L.en ? '#english' : ''}'; try { if (!await launchUrl(Uri.parse(u), mode: LaunchMode.externalApplication)) pesan(u, true); } catch (e) { pesan(u, true); } }

/// Form yang mengirim ke server: tombolnya sibuk selama menunggu dan pesan galatnya tampil di atas tombol.
mixin Kirim<T extends StatefulWidget> on State<T> {
  String galat = ''; bool sibuk_ = false;
  Future<void> kirim(Future<void> Function() f) async {
    if (sibuk_) return;
    setState(() { sibuk_ = true; galat = ''; });
    try { await f(); } on Err catch (e) { if (mounted) setState(() => galat = e.message); } catch (e) { if (mounted) setState(() => galat = L.t('Terjadi kesalahan')); }
    if (mounted) setState(() => sibuk_ = false);
  }
  Widget get tulisanGalat => Padding(padding: const EdgeInsets.only(top: 12), child: Semantics(liveRegion: true, child: baris(galat, 15, w.red, 7)));
}
class _GantiAkun extends StatefulWidget { const _GantiAkun(); @override State<_GantiAkun> createState() => _GantiAkunState(); }
class _GantiAkunState extends State<_GantiAkun> with Kirim {
  final u = TextEditingController(text: Store.user), p1 = TextEditingController(), p2 = TextEditingController(), lama = TextEditingController();
  @override void dispose() { for (final x in [u, p1, p2, lama]) x.dispose(); super.dispose(); }
  void _simpan() {
    final nama = u.text.trim().toLowerCase(), cn = nama != Store.user, cp = p1.text.isNotEmpty;
    final e = cn && !polaUsername.hasMatch(nama) ? L.t('Username 3 sampai 32 karakter: huruf kecil, angka, titik, strip, atau garis bawah') : cp && p1.text.length < 10 ? L.t('Password baru minimal 10 karakter') : cp && p1.text != p2.text ? L.t('Password baru dan ulangannya tidak sama') : !cn && !cp ? L.t('Tidak ada yang diubah') : lama.text.isEmpty ? L.t('Isi password saat ini') : '';
    if (e.isNotEmpty) { setState(() => galat = e); return; }
    kirim(() async {
      final d = await Api.call('change-password', 'POST', {'currentPassword': lama.text, if (cn) 'username': nama, if (cp) 'newPassword': p1.text});
      Store.setUser(Map<String, dynamic>.from(d['user'] as Map));
      if (mounted) Navigator.of(context).pop();
      Store.lonceng.bunyi();
      pesan(L.t('Akun diperbarui'));
    });
  }
  @override Widget build(BuildContext c) => Lembar(L.t('Ganti akun'), penuh: true, [label('Username'), Isian(u, 'Username', max: 32), label(L.t('Password baru (kosongkan kalau tidak diganti)')), Isian(p1, L.t('Minimal 10 karakter'), sandi: true), gy(10), Isian(p2, L.t('Ulangi password baru'), sandi: true), label(L.t('Password saat ini')), Isian(lama, L.t('Wajib diisi'), sandi: true), tulisanGalat], kaki: btn(sibuk_ ? L.t('Menyimpan...') : L.t('Simpan'), true, _simpan));
}
final polaUsername = RegExp(r'^[a-z0-9][a-z0-9._-]{2,31}$');
class _Kunci extends StatefulWidget { const _Kunci(); @override State<_Kunci> createState() => _KunciState(); }
class _KunciState extends State<_Kunci> with Kirim {
  final e = TextEditingController();
  @override void dispose() { e.dispose(); super.dispose(); }
  @override Widget build(BuildContext c) => Lembar('OpenAI API key', [baris(L.t('Key dari platform.openai.com. Disimpan terenkripsi di database akun Anda, jadi berlaku juga di situs.'), 14, w.sub), gy(14), Isian(e, 'sk-...', sandi: true, max: 512), if (galat.isNotEmpty) tulisanGalat], kaki: btn(sibuk_ ? L.t('Menyimpan...') : L.t('Simpan'), true, () {
    final k = e.text.trim();
    if (k.length < 8) return pesan(L.t('Isi API key dulu'), true);
    kirim(() async { await Api.call('user-doc', 'PUT', {'data': {'openaiKey': k}}); if (c.mounted) Navigator.of(c).pop(); pesan(L.t('API key disimpan')); });
  }));
}
class _HapusAkun extends StatefulWidget { const _HapusAkun(); @override State<_HapusAkun> createState() => _HapusAkunState(); }
class _HapusAkunState extends State<_HapusAkun> with Kirim {
  final p = TextEditingController();
  @override void dispose() { p.dispose(); super.dispose(); }
  @override Widget build(BuildContext c) => Lembar(L.t('Hapus akun ini?'), [baris(L.t('Semua transaksi, dompet, budget, tabungan, foto profil, dan log dihapus dari server. Tidak bisa dikembalikan. Kalau masih butuh, unduh dulu di menu Laporan.'), 16, w.sub), gy(16), Isian(p, L.t('Password Anda'), sandi: true), tulisanGalat], kaki: bahaya(sibuk_ ? L.t('Menghapus...') : L.t('Hapus akun selamanya'), () {
    if (p.text.isEmpty) { setState(() => galat = L.t('Isi password Anda')); return; }
    kirim(() async { await Api.call('delete-account', 'POST', {'password': p.text}); if (c.mounted) Navigator.of(c).pop(); Inti.akunHilang(); });
  }));
}

// ── Log aktivitas ──
class LayarLog extends StatefulWidget { const LayarLog(); @override State<LayarLog> createState() => _LayarLogState(); }
class _LayarLogState extends State<LayarLog> {
  static const _f = ['all', 'tx', 'login'];
  final q = TextEditingController(); Timer? t;
  int f = 0, tiket = 0, sebelum = 0; bool lagi = false, muat = true; String galat = '', _cari = '';
  List<Json> l = [];
  @override void initState() { super.initState(); _muat(true); }
  @override void dispose() { t?.cancel(); q.dispose(); super.dispose(); }
  Future<void> _muat(bool ulang) async {
    final k = ++tiket;
    if (ulang) { sebelum = 0; l = []; }
    if (mounted) setState(() { muat = true; galat = ''; });
    try {
      final d = await Api.call('activity?limit=30&filter=${_f[f]}${_cari.isEmpty ? '' : '&q=${Uri.encodeQueryComponent(_cari)}'}${sebelum > 0 ? '&before=$sebelum' : ''}', 'GET');
      if (k != tiket || !mounted) return;
      final b = [for (final x in d['logs'] as List) Map<String, dynamic>.from(x as Map)];
      setState(() { l = [...l, ...b]; if (b.isNotEmpty) sebelum = ji(b.last, 'id'); lagi = d['hasMore'] == true; muat = false; });
    } on Err catch (e) {
      if (k != tiket || !mounted) return;
      if (e.status == 401) { Store.onKicked(L.t('Sesi sudah berakhir. Silakan masuk lagi.')); return; }
      setState(() { galat = e.message; muat = false; });
    }
  }
  Widget _satu(Json o) {
    final k = js(o, 'kind'), tx = k.startsWith('tx_'), buruk = k == 'login_gagal' || k == 'terkunci', masuk = o['txType'] == 'income', hapus = k == 'tx_delete', n = ji(o, 'amount'), at = DateTime.tryParse(js(o, 'at'))?.toLocal();
    final ik = tx ? (k == 'tx_add' ? 'plus' : k == 'tx_edit' ? 'pencil' : 'trash-2') : k == 'login' ? 'circle-check' : k == 'logout' ? 'log-out' : k == 'terkunci' ? 'lock' : 'triangle-alert';
    final j = tx ? (k == 'tx_add' ? L.t('Ditambah: ') : k == 'tx_edit' ? L.t('Diubah: ') : L.t('Dihapus: ')) + (js(o, 'desc').isEmpty ? L.t('Transaksi') : L.title(L.log(js(o, 'desc')))) : k == 'login' ? L.t('Login berhasil') : k == 'logout' ? L.t('Logout') : k == 'terkunci' ? L.t('Akun dikunci sementara') : L.t('Login gagal, password salah');
    return Container(margin: const EdgeInsets.only(top: 8), padding: const EdgeInsets.all(14), decoration: kotak(w.surface, 18), child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [Container(width: 36, height: 36, alignment: Alignment.center, decoration: kotak(buruk || hapus ? w.redBg : w.raised, 14), child: ikon(ik, buruk || hapus ? w.red : w.link, 18)), gx(12), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      txt(j, 14.5, buruk ? w.red : w.text, 7), if (tx && n > 0) ...[gy(6), txt('${masuk ? '+' : '-'}${Store.flag('hide') ? 'Rp ••••' : Fmt.rp(n)}${js(o, 'cat').isEmpty ? '' : ' · ${Cats.say(js(o, 'cat'))}'}', 15, masuk ? w.green : w.sub, 8)], if (js(o, 'note').isNotEmpty) ...[gy(6), baris(L.log(js(o, 'note')), 14, w.sub)],
      gy(6), baris('${at == null ? '' : Fmt.waktu(at.millisecondsSinceEpoch)} · ${js(o, 'by')}${js(o, 'device').isEmpty ? '' : '\n${js(o, 'device')}'}${js(o, 'ip').isEmpty ? '' : ' · ${js(o, 'ip')}'}', 13.5, w.sub)]))]));
  }
  @override Widget build(BuildContext c) {
    Pantau.on(c);
    return Halaman([
      judul(c, L.t('Log aktivitas')), gy(8),
      KolomCari(q, L.t('Cari transaksi, perangkat, IP'), () { t?.cancel(); t = Timer(const Duration(milliseconds: 400), () { if (q.text.trim() != _cari) { _cari = q.text.trim(); _muat(true); } }); }), gy(10),
      FittedBox(fit: BoxFit.scaleDown, alignment: Alignment.centerLeft, child: Row(children: [for (final (i, s) in const ['Semua', 'Transaksi', 'Login'].indexed) Padding(padding: EdgeInsets.only(left: i == 0 ? 0 : 8), child: chip(L.t(s), i == f, () { f = i; _muat(true); }))])),
      for (final o in l) _satu(o),
      if (muat) Padding(padding: const EdgeInsets.all(30), child: txt(L.t('Memuat...'), 14, w.sub, 5, align: TextAlign.center))
      else if (galat.isNotEmpty) hampa('wifi-off', L.t('Log belum bisa dimuat'), galat)
      else if (l.isEmpty) hampa('list-checks', _cari.isEmpty ? L.t('Belum ada aktivitas') : L.t('Tidak ditemukan'), _cari.isEmpty ? L.t('Login dan perubahan transaksi akan muncul di sini.') : L.t('Coba kata lain.')),
      if (!muat && (lagi || galat.isNotEmpty && l.isNotEmpty)) Padding(padding: const EdgeInsets.only(top: 14), child: btn(L.t('Muat lagi'), false, () => _muat(false))),
    ]);
  }
}
