// Membandingkan hitungan versi Flutter dengan hasil aplikasi Android (patokan.json dibuat dari kode Java-nya).
import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:archive/archive.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:xdape/air.dart';
import 'package:xdape/beranda.dart';
import 'package:xdape/cats.dart';
import 'package:xdape/dompet.dart';
import 'package:xdape/fmt.dart';
import 'package:xdape/grafik.dart';
import 'package:xdape/kabar.dart';
import 'package:xdape/l.dart';
import 'package:xdape/lain.dart';
import 'package:xdape/laporan.dart';
import 'package:xdape/laporan_pdf.dart';
import 'package:xdape/laporan_xlsx.dart';
import 'package:xdape/nomor.dart';
import 'package:xdape/store.dart';
import 'package:xdape/tx.dart';

final Json p = jsonDecode(File('test/patokan.json').readAsStringSync()) as Json;
List<Json> maps(dynamic v) => [for (final x in v as List) Map<String, dynamic>.from(x as Map)];
/// Isi halaman PDF, sudah dibuka kompresinya.
List<String> halaman(Uint8List b) {
  final s = latin1.decode(b), out = <String>[];
  for (final m in RegExp(r'<</Length (\d+)/Filter/FlateDecode>>stream\n').allMatches(s)) out.add(latin1.decode(zlib.decode(b.sublist(m.end, m.end + int.parse(m[1]!)))));
  return out;
}
/// Sama kecuali pembulatan angka di belakang koma (Java memakai float 32 bit).
void samaPdf(String a, String b, String di) {
  final x = a.split(RegExp(r'\s+')), y = b.split(RegExp(r'\s+'));
  expect(x.length, y.length, reason: di);
  for (var i = 0; i < x.length; i++) {
    if (x[i] == y[i]) continue;
    final n = double.tryParse(x[i]), m = double.tryParse(y[i]);
    if (n == null || m == null || (n - m).abs() > .02) fail('$di ke-$i: ${x.sublist(i < 6 ? 0 : i - 6, i + 1)} seharusnya ${y.sublist(i < 6 ? 0 : i - 6, i + 1)}');
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(() async {
    SharedPreferences.setMockInitialValues({});
    Store.prefs = await SharedPreferences.getInstance();
    Store.dir = Directory.systemTemp.createTempSync('xd');
    final h = p['hari'] as String, j = (p['jam'] as String).split(':');
    Fmt.now = () => DateTime(Fmt.year(h), Fmt.month(h), Fmt.day(h), int.parse(j[0]), int.parse(j[1]));
    Store.uid = 'u1'; Store.user = 'budi';
    Store.txs = [for (final x in maps(p['txs'])) Tx.fromJson(x)!]; Store.moves = [for (final x in maps(p['moves'])) Tx.fromJson(x)!];
    Store.goals = maps(p['goals']); Store.budgets = maps(p['budgets']); Store.recurring = maps(p['recurring']); Store.wallets = maps(p['wallets']);
  });

  test('sidik transaksi sama', () { for (final x in [...maps(p['txs']), ...maps(p['moves'])]) expect('${Tx.fromJson(x)!.hash}', x['hash']); });
  test('hitungan dompet dan budget sama', () {
    expect(Store.canon(Store.wallets), (p['canon'] as String).replaceAll(',}', '}'));
    expect(Dompet.balances(), p['saldo']);
    expect(Store.budgetSpent(), p['terpakai']);
    expect([for (final t in Store.tipis()) [t.$1, t.$2, t.$3]]..sort((a, b) => a[0] - b[0]), [...(p['tipis'] as List).cast<List>()]..sort((a, b) => (a[0] as int) - (b[0] as int)));
    expect(Store.defaultBudgets(), p['budgets']);
  });
  test('jadwal rutin sama', () {
    final h = p['hari'] as String, last = ['', h, Fmt.plus(h, -1), Fmt.plus(h, -40), Fmt.plus(h, -400)];
    for (final (i, r) in Store.recurring.indexed) expect([for (final l in last) Store.due({...r, if (l.isNotEmpty) 'lastRun': l}, h)], (p['due'] as List)[i], reason: '$r');
  });
  test('catatan perubahan, nomor otomatis, emoji, skala, oli', () {
    expect(Store.diffNote(Store.txs[0], Tx.fromJson(Map<String, dynamic>.from(p['bedaKe'] as Map))!), p['beda']);
    for (final n in p['nomor'] as List) { expect(Nomor.mark(n[0] as String), n[1], reason: '$n'); expect(Nomor.next(n[0] as String), n[2], reason: '$n'); }
    for (final n in p['emoji'] as List) expect(Dompet.last(n[0] as String), n[1]);
    for (final n in p['jarak'] as List) expect(Tren.jarak(n[0] as int), n[1]);
    expect([Kabar.oliAkhir()?.id ?? '', Kabar.jatuhOli('2026-08-31', 6), Kabar.jatuhOli('2026-12-30', 2)], p['oli']);
  });
  test('banyak air tetap sama di semua sudut', () {
    for (final (w, h) in [(390.0, 430.0), (184.0, 184.0), (100.0, 300.0)]) for (final isi in [0.0, .05, .3, .6, .95, 1.0]) for (var d = -180; d <= 180; d += 15) {
      final m = d * pi / 180, y = permukaan(w, h, h * (1 - isi), m); var n = 0; const k = 120;
      for (var i = 0; i < k; i++) for (var j = 0; j < k; j++) { final a = (i + .5) / k * w - w / 2, b = (j + .5) / k * h - h / 2; if (-a * sin(m) + b * cos(m) + h / 2 > y) n++; }
      expect(n / (k * k), closeTo(isi, .015), reason: '$w x $h, isi $isi, sudut $d');
    }
  });
  test('Enter di daftar bernomor', () {
    TextEditingValue v(String s, int at) => TextEditingValue(text: s, selection: TextSelection.collapsed(offset: at));
    final f = Nomor();
    expect(f.formatEditUpdate(v('1. beras', 8), v('1. beras\n', 9)).text, '1. beras\n2. ');
    expect(f.formatEditUpdate(v('A. a\nB. b', 4), v('A. a\n\nB. b', 5)).text, 'A. a\nB. \nC. b');
    expect(f.formatEditUpdate(v('1. a\n2. ', 8), v('1. a\n2. \n', 9)).text, '1. a\n');
    expect(f.formatEditUpdate(v('halo', 4), v('halo\n', 5)).text, 'halo\n');
  });

  for (final en in [false, true]) {
    final kode = en ? 'en' : 'id';
    group(kode, () {
      late Json r;
      setUp(() { L.set(en); r = Map<String, dynamic>.from(p[kode] as Map); });
      tearDown(() => L.set(false));
      test('uang dan tanggal', () {
        for (final x in r['uang'] as List) expect([x[0], Fmt.rp(x[0] as int), Fmt.signed(x[0] as int), Fmt.shortRp(x[0] as int), Fmt.rpId(x[0] as int)], x);
        for (final x in r['tgl'] as List) { final s = x[0] as String; expect([s, Fmt.epoch(s), Fmt.dow(s), Fmt.tgl(s), Fmt.hari(s), Fmt.lengkap(s), Fmt.hariPendek(s), Fmt.ymPlus(s.substring(0, 7), -5), Fmt.ymLast(s.substring(0, 7)), Fmt.ymLabel(s.substring(0, 7))], x); }
      });
      test('kategori, log, dan kalimat', () {
        for (final x in r['kat'] as List) { final s = x[0] as String; expect([s, Cats.name(s), Cats.icon(s), Cats.brief(s), Cats.say(s), Cats.full(s), Cats.color(s), Cats.known(s), Cats.vivid(s)], x); }
        for (final x in r['log'] as List) expect(L.log(x[0] as String), x[1]);
        expect([L.n(1, ' transaksi'), L.n(1500, ' transaksi'), L.n(1, ' hari lagi'), L.jam('19:03'), L.title('Saldo awal Dompet utama')], r['n']);
        expect([Dompet.note(), Dompet.label('atm'), Dompet.name('hilang')], r['dompet']);
        expect([for (final g in Store.goals) [LayarTabungan.tenggat(g), LayarTabungan.perBulan(g)]], r['tabungan']);
        expect([for (final x in Store.recurring) LayarTerjadwal.kapan(x)], r['jadwal']);
        for (var i = 0; i < 4; i++) { Beranda.per = i; final (a, b) = Store.sum(Beranda.isiPeriode()); expect([[a, b], Beranda.sisa(a, b, false), Beranda.sisa(a, b, true), Beranda.sisa(0, 5, false), Beranda.sisa(5, 9, false)], (r['hero'] as List)[i]); }
        Beranda.per = 1;
      });
      test('PDF sama', () {
        for (final x in maps(r['pdf'])) {
          final s = rentangLaporan(x['i'] as int);
          expect([s.$1, s.$2], [x['dari'], x['sampai']]);
          final b = LaporanPdf.buat(Store.range(s.$1, s.$2), L.t(const ['Bulan Ini', 'Bulan Lalu', '2 Minggu Terakhir', '3 Bulan Terakhir', '1 Tahun Terakhir', 'Semua Data'][x['i'] as int]), s.$1, s.$2, 'budi', x['recap'] as bool, x['list'] as bool);
          final sini = halaman(b), sana = halaman(base64Decode(x['b64'] as String));
          expect(sini.length, sana.length);
          for (var i = 0; i < sini.length; i++) samaPdf(sini[i], sana[i], 'laporan ${x['i']} halaman ${i + 1}');
        }
      });
      testWidgets('Excel sama', (t) async {
        final s = rentangLaporan(5);
        final b = (await t.runAsync(() => LaporanXlsx.buat(Store.range(s.$1, s.$2), L.t('Semua Data'))))!;
        final sini = ZipDecoder().decodeBytes(b), sana = ZipDecoder().decodeBytes(base64Decode(r['xlsx'] as String));
        expect([for (final f in sini.files) f.name], [for (final f in sana.files) f.name]);
        for (final f in sana.files) {
          if (f.name.endsWith('.png') || f.name.contains('core.xml')) continue;
          final waktu = RegExp(r'\d+/\d+/\d+, [\d.]+');
          String isi(Archive a) => utf8.decode(a.files.firstWhere((x) => x.name == f.name).content as List<int>).replaceAll(waktu, 'W');
          final x = isi(sini), y = isi(sana);
          if (x != y) { var i = 0; while (i < x.length && i < y.length && x[i] == y[i]) i++; fail('${f.name} beda di $i:\n${x.substring(i < 80 ? 0 : i - 80, (i + 120).clamp(0, x.length))}\nseharusnya\n${y.substring(i < 80 ? 0 : i - 80, (i + 120).clamp(0, y.length))}'); }
        }
      });
    });
  }
}
