import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart' show Color;
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:open_filex/open_filex.dart';
import 'package:timezone/timezone.dart' as tz;

import 'cats.dart';
import 'dompet.dart';
import 'fmt.dart';
import 'l.dart';
import 'store.dart';
import 'tema.dart';
import 'tx.dart';

/// Notifikasi. iPhone tidak mengizinkan aplikasi bekerja diam-diam di latar, jadi semua pengingat dijadwalkan lebih dulu
/// menurut data terakhir, setiap kali aplikasi ditinggalkan atau datanya berubah.
class Kabar {
  static final _p = FlutterLocalNotificationsPlugin();
  static bool siap = false;
  static String terakhir = '';                       // yang terakhir dikirim
  static bool get on => Store.flag('notif');

  static Future<void> mulai() async {
    try {
      await _p.initialize(const InitializationSettings(android: AndroidInitializationSettings('ic_note'), iOS: DarwinInitializationSettings(requestAlertPermission: false, requestBadgePermission: false, requestSoundPermission: false)),
          onDidReceiveNotificationResponse: (r) { final f = r.payload ?? ''; if (f.isNotEmpty && File(f).existsSync()) OpenFilex.open(f); });
      siap = true;
    } catch (e) { debugPrint('notifikasi: $e'); }
  }
  static Future<bool> izin() async {
    if (!siap) return false;
    try {
      if (Platform.isIOS) return await _p.resolvePlatformSpecificImplementation<IOSFlutterLocalNotificationsPlugin>()?.requestPermissions(alert: true, badge: false, sound: true) ?? false;
      return await _p.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>()?.requestNotificationsPermission() ?? false;
    } catch (e) { return false; }
  }
  static NotificationDetails _gaya(String isi) => NotificationDetails(android: AndroidNotificationDetails('tabungan', L.t('Pengingat x-dape'), styleInformation: BigTextStyleInformation(isi), color: Color(Tema.pilihan[Tema.warna][0].toARGB32())), iOS: const DarwinNotificationDetails());
  static void _kirim(int id, String judul, String isi, [String? berkas]) {
    terakhir = '$judul|$isi';
    if (siap) _p.show(id, judul, isi, _gaya(isi), payload: berkas).catchError((Object e) { debugPrint('notifikasi: $e'); });
  }

  // ── langsung dikirim ──
  static String kapan() => '${Fmt.lengkap(Fmt.today())}${L.en ? ' at ${Fmt.nowTime()}' : ' ${L.jam(Fmt.nowTime())}'}';
  static String _login = '';                         // menunggu izin notifikasi pada login pertama
  static void login() => _login = '${Store.user}${L.t(' masuk pada ')}${kapan()}.';
  static bool masuk() { if (_login.isEmpty || !on) return false; _kirim(500, L.t('Login berhasil'), _login); _login = ''; return true; }
  /// Dipanggil sebelum akun dilepas dari HP ini. Pengingat lama ikut dibersihkan supaya tidak terbaca setelah logout.
  static Future<void> logout(String? why) async {
    _login = '';
    final kirim = on, isi = '${Store.user}${L.t(' keluar pada ')}${kapan()}.${why == null ? '' : ' $why${why.endsWith('.') ? '' : '.'}'}';
    await bersih();
    if (kirim) _kirim(501, why == null ? L.t('Logout berhasil') : L.t('Anda dikeluarkan otomatis'), isi);
  }
  static Future<void> bersih() async { if (siap) try { await _p.cancelAll(); } catch (e) { /* biarkan */ } }
  static int _nomor = 0;
  static void pindah(String apa, String dari, String ke) { if (on) _kirim(600 + _nomor++ % 20, L.t('Pindah dompet berhasil'), '$apa${L.en ? ' from ' : ' dari '}$dari${L.t(' ke ')}$ke${L.t(' pada ')}${kapan()}.'); }
  /// Hanya yang terakhir yang tampil, supaya mencatat banyak sekaligus tidak memenuhi layar.
  static void catat(Tx t) {
    if (!on) return;
    _kirim(900, t.income ? L.t('Pemasukan berhasil dicatat') : L.t('Pengeluaran berhasil dicatat'), '${L.title(t.title)}${t.svc.isEmpty || t.svc.toLowerCase() == t.title.toLowerCase() ? '' : ', ${L.t(t.svc)}'}${t.km > 0 ? ', ${Fmt.num(t.km)} km' : ''}${Store.flag('hide') ? '' : ', ${Fmt.rp(t.amount)}'}${L.t(', dicatat pada ')}${kapan()}.');
    budget();
  }
  static void scan(Tx t) { if (on) _kirim(700, L.t('Scan nota berhasil'), '${t.title.isEmpty ? L.t('Nota') : t.title}${Store.flag('hide') ? '' : ', ${Fmt.rp(t.amount)},'}${L.t(' terbaca pada ')}${kapan()}${L.t('. Periksa isinya, lalu tekan Simpan.')}'); }
  static void laporan(String berkas, String label, int n) { if (on) _kirim(800 + _nomor++ % 20, '${L.t('Laporan ')}${berkas.endsWith('.pdf') ? 'PDF' : 'Excel'}${L.t(' berhasil dibuat')}', '$label, ${L.n(n, ' transaksi, dibuat pada ')}${kapan()}.${L.t(' Ketuk untuk membuka.')}', berkas); }
  static void halo() => _kirim(1, L.t('Notifikasi x-dape sudah hidup'), L.t('Anda diberi tahu soal budget, tabungan, dan catatan harian walau aplikasi tidak dibuka.'));
  static String uang(int n) => Store.flag('hide') ? L.t('Uang') : Fmt.rp(n);

  static bool _sudah(String k, String v) { final p = Store.pref('sent_$k'); if (Store.prefs.getString(p) == v) return true; Store.prefs.setString(p, v); return false; }
  /// Budget yang baru saja menipis (sisa 20% ke bawah) atau lewat batas. Satu kali per bulan untuk tiap keadaan.
  static void budget() {
    if (!on) return;
    final ym = Fmt.today().substring(0, 7), hide = Store.flag('hide');
    for (final (i, sisa, persen) in Store.tipis()) {
      if (persen > 20) continue;
      final o = Store.budgets[i], n = js(o, 'name'), nama = Cats.brief(n), batas = Fmt.rp(ji(o, 'limit'));
      if (sisa >= 0 && Store.prefs.getString(Store.pref('sent_b_$n')) == '${ym}lewat' || _sudah('b_$n', '$ym${sisa < 0 ? 'lewat' : 'tipis'}')) continue;
      _kirim(200 + i, '${L.t('Budget ')}$nama${sisa < 0 ? L.t(' lewat batas') : L.t(' menipis')}', hide ? (sisa < 0 ? L.t('Pengeluaran bulan ini sudah melebihi batas.') : '${L.t('Tersisa ')}$persen${L.t('% untuk bulan ini.')}')
          : sisa < 0 ? '${L.t('Lewat ')}${Fmt.rp(-sisa)}${L.t(' dari batas ')}$batas.' : '${L.t('Tinggal ')}${Fmt.rp(sisa)}${L.c('Reminder', ' dari ')}$batas.');
    }
  }

  // ── ganti oli ──
  /// Jarak pengingat dalam bulan, 0 = mati.
  static int get bulanOli => Store.prefs.getInt(Store.pref('oli')) ?? 2;
  static set bulanOli(int n) => Store.prefs.setInt(Store.pref('oli'), n);
  static Tx? oliAkhir() {
    Tx? l;
    for (final x in Dompet.txs()) { if (x.income || !Cats.isVehicle(x.cat)) continue; final d = x.desc.toLowerCase(); if ((x.svc == 'Ganti Oli' || d.contains('ganti oli') || d.contains('oil change')) && (l == null || x.date.compareTo(l.date) > 0)) l = x; }
    return l;
  }
  static String jatuhOli(String d, int n) { final m = Fmt.ymPlus(d.substring(0, 7), n), a = Fmt.day(d), b = Fmt.day(Fmt.ymLast(m)); return '$m-${Fmt.two(a < b ? a : b)}'; }

  // ── dijadwalkan ──
  /// Semua pengingat dalam 30 hari ke depan: (nomor, tanggal, jam, judul, isi). iPhone membatasi 64 jadwal, jadi yang terdekat didahulukan.
  static List<(int, String, int, String, String)> rencana(String t, int jam) {
    final l = <(int, String, int, String, String)>[], hide = Store.flag('hide');
    if (!Store.flag('tanpa_malam')) {
      final adaHariIni = Store.txs.any((x) => x.date == t);
      for (var i = adaHariIni || jam >= 20 ? 1 : 0; i < 14; i++) l.add((400 + i, Fmt.plus(t, i), 20, L.t('Belum ada catatan hari ini'), L.t('Catat uang masuk dan keluar hari ini sebelum lupa.')));
    }
    for (final (i, g) in Store.goals.indexed) {
      final d = js(g, 'deadlineDate'), cur = ji(g, 'current'), tar = ji(g, 'target');
      if (!Fmt.valid(d)) continue;
      for (final n in const [30, 7, 3, 1, 0]) {
        final h = Fmt.plus(d, -n), jarak = Fmt.epoch(h) - Fmt.epoch(t);
        if (jarak < 0 || jarak > 30 || jarak == 0 && jam >= 9) continue;
        l.add((1000 + i * 10 + n % 10, h, 9, '${js(g, 'icon')} ${js(g, 'name')}${n > 0 ? ': ${L.n(n, ' hari lagi')}' : L.t(': tenggat hari ini')}', cur >= tar ? L.t('Target sudah tercapai.') : '${L.t('Terkumpul ')}${tar > 0 ? cur * 100 ~/ tar : 0}%${hide ? '.' : '${L.t(', kurang ')}${Fmt.rp(tar - cur)}.'}'));
      }
    }
    final n = bulanOli, x = n > 0 ? oliAkhir() : null;
    if (x != null) {                                  // pada harinya, lalu seminggu sekali (paling lama tiga bulan) sampai dicatat lagi
      final due = Fmt.epoch(jatuhOli(x.date, n)), kini = Fmt.epoch(t), km = x.km > 0 ? '${Fmt.num(x.km)} km' : '';
      for (var e = due; e <= due + 90; e += 7) {
        if (e < kini || e > kini + 30 || e == kini && jam >= 9) continue;
        final lama = e - Fmt.epoch(x.date);
        l.add((410 + (e - due) ~/ 7 + 20, Fmt.fromEpoch(e), 9, L.t('Waktunya ganti oli'), L.en ? 'Last oil change: ${Fmt.tgl(x.date)}${km.isEmpty ? '' : ' at $km'}, $lama days ago.' : 'Terakhir ganti oli ${Fmt.tgl(x.date)}${km.isEmpty ? '' : ' di $km'}, sudah $lama hari.'));
      }
    }
    l.sort((a, b) { final c = a.$2.compareTo(b.$2); return c != 0 ? c : a.$3 - b.$3; });
    return l.take(50).toList();
  }
  static bool _sedang = false;
  static Future<void> jadwalkan() async {
    if (!siap || _sedang) return;
    _sedang = true;
    try {
      for (final x in await _p.pendingNotificationRequests()) await _p.cancel(x.id);
      if (!on || Store.uid.isEmpty || !Store.loaded) return;
      final now = Fmt.now();
      for (final (id, d, jam, judul, isi) in rencana(Fmt.today(), now.hour)) {
        final w = DateTime(Fmt.year(d), Fmt.month(d), Fmt.day(d), jam);
        if (w.isAfter(now)) await _p.zonedSchedule(id, judul, isi, tz.TZDateTime.from(w.toUtc(), tz.UTC), _gaya(isi), androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle, uiLocalNotificationDateInterpretation: UILocalNotificationDateInterpretation.absoluteTime);
      }
    } catch (e) { debugPrint('jadwal: $e'); } finally { _sedang = false; }
  }
}
