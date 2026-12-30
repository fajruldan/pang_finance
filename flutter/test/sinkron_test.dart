// Sinkron dengan api/ yang asli dan database PostgreSQL. Hanya berjalan kalau SERVER diisi.
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:xdape/api.dart';
import 'package:xdape/dompet.dart';
import 'package:xdape/fmt.dart';
import 'package:xdape/l.dart';
import 'package:xdape/store.dart';
import 'package:xdape/tx.dart';

void main() {
  final server = Platform.environment['SERVER'] ?? '';
  final a = Directory.systemTemp.createTempSync('hpA'), b = Directory.systemTemp.createTempSync('hpB');
  final kabar = <String>[]; var ditendang = '';
  Future<void> hp(Directory d) async { Store.persistNow(); await Store.ioSelesai; Store.dir = d; await Store.load(); }
  Tx tx(String ket, int n, {bool masuk = false, String cat = '🍔 Makanan', String dompet = ''}) => Tx(uuid(), masuk, ket, cat, Cats_icon(cat), n, Fmt.today(), Fmt.nowTime(), 0, '', dompet);

  test('sinkron lengkap', () async {
    SharedPreferences.setMockInitialValues({});
    Store.prefs = await SharedPreferences.getInstance();
    Store.dir = a; Sesi.gudang = null; Api.base = 'http://tidak-ada.invalid/api/'; Api.cadangan = '$server/api/'; L.set(false);   // alamat utama mati: harus pindah ke cadangan
    Store.onNote = kabar.add; Store.onKicked = (s) => ditendang = s;

    await expectLater(Api.call('login', 'POST', {'username': 'budi', 'password': 'salah'}), throwsA(isA<Err>().having((e) => e.status, 'status', 401)));
    final u = await Api.call('login', 'POST', {'username': 'budi', 'password': 'rahasia-123'});
    expect(Sesi.isi, isNotEmpty);
    Store.setUser(Map<String, dynamic>.from(u['user'] as Map));
    expect(await Store.load(), isTrue);
    await Store.sync(true);
    expect(Store.syncError, '');

    // HP A mencatat, HP B menerima
    final gaji = tx('gaji', 5000000, masuk: true, cat: '💼 Gaji'), kopi = tx('kopi\nsusu\t\\ aren', 18000), hilang = tx('nanti dihapus', 1000);
    Store.add(gaji, null); Store.add(kopi, null); Store.add(hilang, null);
    expect(Store.pending(), 3);
    await Store.sync(false);
    expect(Store.pending(), 0); expect(Store.queued, 0); expect(Store.syncError, '');
    await hp(b);
    expect(Store.txs, isEmpty);
    await Store.sync(true);
    expect(Store.txs.length, 3); expect(Store.find(kopi.id)!.desc, 'kopi\nsusu\t\\ aren'); expect(Store.pending(), 0);

    // HP B mengubah dan menghapus, HP A mengambilnya; salinan di HP tetap utuh setelah dibuka ulang
    Store.replace(Store.find(kopi.id)!, Tx(kopi.id, false, 'kopi besar', kopi.cat, kopi.icon, 25000, kopi.date, kopi.time, 0, ''));
    Store.remove(Store.find(hilang.id)!);
    await Store.sync(false);
    await hp(a);
    expect(Store.txs.length, 3); expect(Store.pending(), 0);
    await Store.sync(true);
    expect(Store.txs.length, 2); expect(Store.find(kopi.id)!.amount, 25000);

    // perubahan yang belum terkirim menang atas data server
    Store.replace(Store.find(kopi.id)!, Tx(kopi.id, false, 'versi A', kopi.cat, kopi.icon, 30000, kopi.date, kopi.time, 0, ''));
    await hp(b); await Store.sync(true);
    Store.replace(Store.find(kopi.id)!, Tx(kopi.id, false, 'versi B', kopi.cat, kopi.icon, 40000, kopi.date, kopi.time, 0, ''));
    await Store.sync(false);
    await hp(a);
    expect(Store.pending(), 1, reason: 'perubahan offline tidak hilang setelah aplikasi ditutup');
    await Store.sync(true);
    expect(Store.find(kopi.id)!.desc, 'versi A');

    // dompet, pindah uang, tabungan
    Store.wallets = [Dompet.main()..['active'] = ['utama', 'atm'], {'id': 'atm', 'name': 'ATM', 'emoji': '💳'}];
    Store.goals.add({'name': 'Laptop', 'icon': '💻', 'target': 7000000, 'current': 0, 'deadlineDate': '2027-06-01'});
    Store.move(null, Dompet.moveTx(null, 'utama', 'atm', 1000000, Fmt.today()));
    Store.add(tx('tarik tunai', 50000, dompet: 'atm'), null);
    await Store.sync(false);
    expect(Dompet.balances(), {'utama': 5000000 - 30000 - 1000000, 'atm': 950000});
    await hp(b); await Store.sync(true);
    expect(Dompet.balances(), {'utama': 3970000, 'atm': 950000}); expect(Store.goals.length, 1); expect(Store.moves.length, 1);
    expect(Dompet.flip('atm'), isTrue);
    expect(Dompet.txs().any((t) => t.wallet == 'atm'), isFalse);
    expect(Dompet.flip('utama'), isFalse);
    await Store.sync(false);

    // rutin hanya sekali sehari, juga dari dua HP
    Store.recurring.add({'id': 'kos', 'desc': 'kos', 'amount': 700000, 'cat': '🏠 Rumah', 'icon': '🏠', 'type': 'expense', 'active': true, 'freq': 'daily', 'day': 1, 'interval': 1, 'lastRun': null});
    Store.changed(); await Store.sync(false);
    await hp(a);
    Store.prefs.getKeys();
    await Store.sync(true); Store.runRecurring(); await Store.sync(true); await Store.sync(false);
    expect(Store.txs.where((t) => t.desc == 'kos').length, lessThanOrEqualTo(1));

    // pulihkan: isi sama dengan server
    final n = Store.txs.length;
    await Store.restore();
    expect(Store.txs.length, n); expect(Store.pending(), 0);

    // offline: tetap tersimpan, lalu terkirim setelah online
    final asli = Api.cadangan; Api.base = Api.cadangan = 'http://127.0.0.1:9/api/';
    final off = tx('saat offline', 9000); Store.add(off, null);
    await Store.sync(true);
    expect(Store.syncError, 'Tidak ada koneksi'); expect(Store.pending(), 1);
    Api.base = asli;                                  // alamat utama hidup lagi
    await Store.sync(true);
    expect(Store.syncError, ''); expect(Store.pending(), 0);

    // sesi dicabut: pengguna dikeluarkan
    await Api.call('logout', 'POST', {});
    Sesi.isi = 'palsu.palsu';
    await Store.sync(true);
    expect(ditendang, isNotEmpty);
    Store.signOut(hapus: true);
    await Store.ioSelesai;
    expect(a.listSync().where((f) => f.path.contains('data_')), isEmpty);
  }, skip: server.isEmpty ? 'SERVER kosong' : false, timeout: const Timeout(Duration(minutes: 2)));
}
String Cats_icon(String c) => c.split(' ').first;
