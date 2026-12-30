// Menjalankan seluruh layar dengan data contoh dan memotretnya ke test/s/. Galat tata letak apa pun menggagalkan uji ini.
import 'dart:async';
import 'dart:io';
import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:xdape/air.dart';
import 'package:xdape/api.dart';
import 'package:xdape/cats.dart';
import 'package:xdape/fmt.dart';
import 'package:xdape/inti.dart';
import 'package:xdape/l.dart';
import 'package:xdape/lain.dart';
import 'package:xdape/laporan.dart';
import 'package:xdape/layar_dompet.dart';
import 'package:xdape/main.dart';
import 'package:xdape/riwayat.dart';
import 'package:xdape/store.dart';
import 'package:xdape/tampilan.dart';
import 'package:xdape/tema.dart';
import 'package:xdape/transaksi.dart';
import 'package:xdape/tx.dart';
import 'package:xdape/ui.dart';

void contoh() {
  final t = Fmt.today();
  Tx b(int i, int hari, bool m, String ket, String cat, int n, String jam, [int km = 0, String svc = '', String d = '']) => Tx('c$i', m, ket, cat, Cats.icon(cat), n, Fmt.plus(t, -hari), jam, km, svc, d)..synced = true;
  Store.txs = Store.urut([
    b(1, 0, false, 'Makan siang', '🍔 Makanan', 25000, '12:30'), b(2, 0, false, 'Isi bensin', '🛵 Transport', 30000, '07:10'), b(3, 1, false, 'Belanja bulanan\n1. beras\n2. minyak', '🛒 Belanja', 187500, '16:20', 0, '', 'atm'),
    b(4, 1, true, 'Gaji bulan ini', '💼 Gaji', 4500000, '09:00'), b(5, 3, false, 'Ganti oli', '🛵 Transport', 65000, '10:00', 23400, 'Ganti Oli'), b(6, 5, false, 'Netflix', '📱 Digital & Subscription', 54000, '20:00', 0, 'Netflix'),
    b(7, 6, false, 'Listrik', '💡 Tagihan & Utilitas', 215000, '08:00'), b(8, 9, false, 'Obat batuk', '💊 Kesehatan', 42000, '19:30'), b(9, 12, false, 'Kos', '🏠 Rumah', 700000, '08:00'), b(10, 16, true, 'Proyek web', '💻 Freelance & Proyek', 1250000, '15:00'), b(11, 40, true, 'Gaji bulan lalu', '💼 Gaji', 4500000, '09:00'), b(12, 45, false, 'Makan keluarga', '🍔 Makanan', 320000, '19:00'),
    for (var i = 0; i < 40; i++) b(100 + i, i, false, 'Jajan', '☕ Minuman', 5000 + i * 700, '15:0${i % 10}'),
  ]);
  Store.wallets = [{'id': 'utama', 'name': 'Dompet utama', 'emoji': '👛', 'on': true, 'utama': 1, 'active': ['utama', 'atm']}, {'id': 'atm', 'name': 'ATM', 'emoji': '💳'}, {'id': 'kas', 'name': 'Kas kecil', 'emoji': '🪙'}];
  Store.moves = [Tx('m1', false, 'Pindah uang', '', '', 500000, Fmt.plus(t, -2), '10:00', 0, '', '', 'atm')..synced = true];
  Store.goals = [{'name': 'Laptop baru', 'icon': '💻', 'target': 7000000, 'current': 4340000, 'deadlineDate': Fmt.plus(t, 160)}];
  Store.recurring = [{'id': 'r1', 'desc': 'Bayar kos', 'amount': 700000, 'cat': '🏠 Rumah', 'type': 'expense', 'active': true, 'freq': 'monthly', 'day': 5, 'interval': 1, 'lastRun': Fmt.plus(t, -12)}];
  Store.budgets = Store.defaultBudgets();
  Store.lastSync = DateTime(2026, 12, 30, 12).millisecondsSinceEpoch;
}

void main() {
  final asli = FlutterError.onError;
  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    for (final (f, a) in const [('J5', 'medium'), ('J7', 'bold'), ('J8', 'extrabold'), ('J9', 'angka')]) { final l = FontLoader(f)..addFont(rootBundle.load('assets/fonts/$a.ttf')); await l.load(); }
    Fmt.now = () => DateTime(2026, 12, 30, 13, 5);
    Riwayat.ym = '2026-12';
    for (final n in ['method', 'accelerometer']) TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(MethodChannel('dev.fluttercommunity.plus/sensors/$n'), (_) async => null);
    Api.palsu = (path, method, body) async {
      if (path == 'login' || path == 'register') return {'user': {'id': 'u1', 'username': 'budi'}};
      if (path.startsWith('data')) return {'items': [], 'meta': {}, 'rev': 1, 'hasMore': false};
      if (path.startsWith('activity?')) return {'logs': [{'id': 2, 'kind': 'tx_edit', 'by': 'budi', 'txType': 'expense', 'amount': 25000, 'cat': '🍔 Makanan', 'desc': 'Makan siang', 'note': 'Jumlah: Rp 20.000 → Rp 25.000', 'device': 'Browser · iOS', 'ip': '10.0.0.1', 'at': '2026-12-30T04:00:00.000Z'}, {'id': 1, 'kind': 'login', 'by': 'budi', 'device': 'Browser · iOS', 'at': '2026-12-30T03:00:00.000Z'}], 'hasMore': false};
      if (path.startsWith('user-doc')) return {'rev': 0, 'doc': {}};
      if (path == 'delete-account') throw Err('wrong-password', L.t('Password salah'), 403);
      return {'ok': true};
    };
  });
  tearDown(() => FlutterError.onError = asli);

  for (final (nama, en, mode, bar, warna, lebar, tinggi, besar) in const [('id', false, 1, 0, 0, 390.0, 844.0, 1.0), ('gelap', false, 2, 2, 8, 390.0, 844.0, 1.0), ('en', true, 1, 1, 1, 390.0, 844.0, 1.0), ('kecil', true, 2, 0, 3, 320.0, 568.0, 1.2)]) {
    testWidgets('semua layar: $nama', (t) async {
      SharedPreferences.setMockInitialValues({'theme': mode, 'bar': bar, 'warna': warna, 'notif_tanya_u1': true});
      Store.prefs = await SharedPreferences.getInstance();
      Store.dir = Directory.systemTemp.createTempSync('xl');
      Sesi.gudang = null; Store.lupaIo();
      t.view.physicalSize = Size(lebar * 2, tinggi * 2); t.view.devicePixelRatio = 2;
      t.view.padding = FakeViewPadding(top: lebar < 360 ? 40 : 94, bottom: lebar < 360 ? 0 : 68);
      t.platformDispatcher.textScaleFactorTestValue = besar;
      addTearDown(t.view.reset); addTearDown(t.platformDispatcher.clearAllTestValues);
      t.platformDispatcher.localesTestValue = [Locale(en ? 'en' : 'id')];
      L.set(en); Tema.muat(); pasangTema();
      var n = 0;
      Future<void> foto(String s, [int ms = 1200]) async {
        await t.pump(); for (var i = 0; i < 4; i++) await t.pump(Duration(milliseconds: ms ~/ 4));
        expect(t.takeException(), isNull, reason: '$nama: $s');
        await expectLater(find.byType(Aplikasi), matchesGoldenFile('s/$nama-${'${++n}'.padLeft(2, '0')}-$s.png'));
      }
      Future<void> tutupSemua() async { while (akar.currentState!.canPop()) { akar.currentState!.pop(); await t.pump(const Duration(milliseconds: 400)); } }
      String l(String s) => L.t(s);
      Future<void> tekan(Finder f) async { await t.ensureVisible(f); await t.pump(const Duration(milliseconds: 300)); await t.tap(f); }

      await t.pumpWidget(const Aplikasi());
      await foto('masuk');
      await tekan(find.text(l('Punya kode undangan? Daftar'))); await foto('daftar');
      await tekan(find.text(L.c('Login', 'Daftar'))); await t.pump(const Duration(milliseconds: 400)); expect(find.text(l('Isi kode undangan')), findsOneWidget);
      await tekan(find.text(l('Sudah punya akun? Masuk'))); await t.pump(const Duration(milliseconds: 300));
      await t.enterText(find.byType(TextField).at(0), 'budi'); await t.enterText(find.byType(TextField).at(1), 'rahasia-123');
      await tekan(find.text(L.c('Login', 'Masuk')));
      await t.pump(); await t.pump(const Duration(milliseconds: 300)); await expectLater(find.byType(Aplikasi), matchesGoldenFile('s/$nama-tirai.png'));
      await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 50)));
      for (var i = 0; i < 8; i++) { await t.pump(const Duration(milliseconds: 300)); await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 30))); }
      expect(Store.loaded, isTrue);
      contoh(); Store.lonceng.bunyi();
      await foto('beranda');
      await t.drag(find.byType(SingleChildScrollView).first, const Offset(0, -600)); await foto('beranda-bawah');

      await t.drag(find.byType(SingleChildScrollView).first, const Offset(0, 900)); await t.pump(const Duration(seconds: 1));
      Air.ikutMiring = true;
      for (final d in [30, 90, 135, 180, -90]) {
        for (var i = 0; i < 90; i++) { Air.gravitasi(9.8 * sin(d * pi / 180), 9.8 * cos(d * pi / 180)); await t.pump(const Duration(milliseconds: 40)); }
        if (d.abs() > 50) expect((cos(Air.kemiringan - d * pi / 180) - 1).abs() < .001, isTrue, reason: 'air mengikuti gravitasi di $d derajat: ${Air.kemiringan}');
        await foto('air$d');
      }
      // HP dibalik cepat: airnya tumpah, lalu tenang di sisi yang baru
      Future<void> tahan(double d, int n) async { for (var i = 0; i < n; i++) { Air.gravitasi(9.8 * sin(d * pi / 180), 9.8 * cos(d * pi / 180)); await t.pump(const Duration(milliseconds: 20)); } }
      await tahan(180, 150);
      expect(Air.tumpah, lessThan(0));
      for (var i = 1; i <= 12; i++) await tahan(180 + i * 15.0, 2);
      for (var i = 0; i < 20 && Air.tumpah < 0; i++) await tahan(0, 1);
      expect(Air.tumpah, greaterThanOrEqualTo(0), reason: 'dibalik cepat harus tumpah');
      for (final (i, d) in [.35, .6, .85, 1.15].indexed) { while (Air.tumpah >= 0 && Air.tumpah < d) await tahan(0, 1); expect(t.takeException(), isNull); await expectLater(find.byType(Aplikasi), matchesGoldenFile('s/$nama-tumpah$i.png')); }
      await tahan(0, 150);
      expect(Air.tumpah, lessThan(0)); expect(Air.kemiringan.abs(), lessThan(.01));
      Air.ikutMiring = false; await t.pump(const Duration(seconds: 1));
      unawaited(bukaForm()); await foto('form');
      for (final k in ['2', '5', '000']) await t.tap(find.text(k).last);
      await t.pump();
      expect(find.text('Rp ${Fmt.num(25000)}'), findsWidgets);
      await t.enterText(find.byType(TextField).last, 'ganti oli motor'); await t.pump(const Duration(milliseconds: 300));
      expect(find.text(l('Servis kendaraan (boleh kosong)')), findsOneWidget, reason: 'kategori ditebak');
      await foto('form-isi');
      final banyak = Store.txs.length;
      await t.tap(find.text(l('Simpan')).last); await t.pump(const Duration(milliseconds: 500));
      expect(Store.txs.length, banyak + 1); expect(Store.txs.any((x) => x.desc == 'ganti oli motor' && x.amount == 25000 && !x.income && x.cat == '🛵 Transport'), isTrue);
      await t.pump(const Duration(seconds: 5));
      unawaited(bukaForm(lama: Store.txs.firstWhere((x) => x.km > 0))); await foto('ubah'); await tutupSemua();
      unawaited(pilihKategori(false, '🍔 Makanan')); await foto('kategori'); await tutupSemua();

      Store.setFlag('kalender', false); Inti.tab(1); await foto('riwayat');
      Riwayat.kata = 'gaji'; Store.lonceng.bunyi(); await foto('cari'); Riwayat.kata = ''; Store.lonceng.bunyi(); await t.pump();
      await t.tap(find.text(l('Kalender')).first); await foto('kalender');
      Inti.tab(3); await foto('rekap'); await t.drag(find.byType(SingleChildScrollView).first, const Offset(0, -900)); await foto('rekap-bawah');
      Inti.tab(4); await foto('menu');
      for (final (s, h) in [('budget', const LayarBudget()), ('tabungan', const LayarTabungan()), ('jadwal', const LayarTerjadwal()), ('dompet', const LayarDompet()), ('laporan', const LayarLaporan()), ('log', const LayarLog()), ('tampilan', const LayarTampilan()), ('atur', const LayarPengaturan())]) { Inti.buka(h as Widget); await foto(s); Inti.tab(4); await t.pump(const Duration(milliseconds: 700)); }
      Inti.buka(const LayarTabungan()); await t.pump(); await t.pump(const Duration(milliseconds: 700)); await tekan(find.bySemanticsLabel(l('Tambah tabungan'))); await foto('tabungan-baru'); await tutupSemua();
      Inti.buka(const LayarTerjadwal()); await t.pump(); await t.pump(const Duration(milliseconds: 700)); await tekan(find.text('Bayar kos')); await foto('jadwal-ubah'); await tutupSemua();
      Inti.buka(const LayarDompet()); await t.pump(); await t.pump(const Duration(milliseconds: 700)); await tekan(find.text(l('Pindah transaksi'))); await foto('pindah-tx'); await tutupSemua();
      await tekan(find.text(l('Pindah uang')).first); await foto('pindah-uang'); await tutupSemua();
      Store.setFlag('hide', true); Inti.tab(0); await foto('tertutup'); Store.setFlag('hide', false);

      // logout: kembali ke halaman masuk, data di memori kosong
      Inti.tab(4); await t.pump(const Duration(milliseconds: 500)); Inti.logout(); await foto('logout');
      await tekan(find.text(l('Logout')).last); for (var i = 0; i < 8; i++) await t.pump(const Duration(milliseconds: 300));
      expect(find.text(l('Punya kode undangan? Daftar')), findsOneWidget); expect(Store.uid, ''); expect(Store.txs, isEmpty);
      await t.pumpWidget(const SizedBox()); await t.pump(const Duration(seconds: 6));
    });
  }
}
