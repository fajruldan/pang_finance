import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'l.dart';
import 'tx.dart';

const versi = '3.2';

class Err implements Exception {
  final String code, message; final int status;
  Err(this.code, this.message, this.status);
  bool get offline => code == 'network-error';
}

/// Tiket sesi login, disimpan di Keychain (iPhone) atau Keystore (Android).
class Sesi {
  static const _kunci = 'xdape_sess';
  static FlutterSecureStorage? gudang = const FlutterSecureStorage(iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock_this_device), aOptions: AndroidOptions(encryptedSharedPreferences: true));
  static String isi = '';
  static Future<void> muat() async { try { isi = await gudang?.read(key: _kunci) ?? ''; } catch (e) { isi = ''; } }        // kunci hilang: cukup login lagi
  static Future<void> set(String s) async {
    if (s == isi) return;
    isi = s;
    try { if (s.isEmpty) { await gudang?.delete(key: _kunci); } else { await gudang?.write(key: _kunci, value: s); } } catch (e) { /* tidak disimpan polos; sesi berlaku sampai aplikasi ditutup */ }
  }
}

/// Jembatan ke server x-dape di Vercel.
class Api {
  static const SITE = 'https://www.xdape.site/';
  /// Alamat utama, dan alamat lama Vercel sebagai cadangan kalau yang utama tidak bisa disambung. Jangan hapus alamat lama di Vercel.
  static String base = '${SITE}api/', cadangan = 'https://xdape-track.vercel.app/api/';
  static bool _lama = false;
  static final HttpClient _http = HttpClient()..connectionTimeout = const Duration(seconds: 15);
  /// Pindah alamat hanya kalau sambungannya sendiri gagal, jadi tidak ada permintaan yang terkirim dua kali.
  static Future<HttpClientRequest> _sambung(String method, String path) async {
    for (var coba = 0; ; coba++) {
      try { return await _http.openUrl(method, Uri.parse((_lama ? cadangan : base) + path)); }
      on Exception { _lama = !_lama; if (coba > 0) rethrow; }
    }
  }
  static String get _ua => 'XDapeApp/$versi (${Platform.isIOS ? 'iPhone; iOS' : 'Linux; Android'} ${Platform.operatingSystemVersion.replaceAll(RegExp(r'[^\x20-\x7e]|[()]'), '')})';

  /// Pengganti server saat pengujian.
  static Future<Json> Function(String path, String method, Json? body)? palsu;

  static Future<Json> call(String path, String method, [Json? body]) async {
    if (palsu != null) return palsu!(path, method, body);
    int status; String text;
    try {
      final r = await _sambung(method, path);
      r.followRedirects = false;
      r.headers.set('Accept', 'application/json');
      r.headers.set('User-Agent', _ua);
      if (Sesi.isi.isNotEmpty) r.headers.set('Cookie', 'xdape_sess=${Sesi.isi}');
      if (body != null) {
        final b = utf8.encode(jsonEncode(body));
        r.headers.set('Content-Type', 'application/json');
        r.contentLength = b.length;
        r.add(b);
      }
      final s = await r.close().timeout(const Duration(seconds: 25));
      status = s.statusCode;
      text = await s.transform(utf8.decoder).join().timeout(const Duration(seconds: 25));
      for (final v in s.headers['set-cookie'] ?? const <String>[]) {
        final m = RegExp(r'^xdape_sess=([^;]*)').firstMatch(v);
        if (m != null) await Sesi.set(m[1]!);
      }
    } on Exception { throw Err('network-error', L.t('Tidak ada koneksi internet'), 0); }
    Json? d;
    try { d = jsonDecode(text) as Json; } catch (e) { d = null; }
    if (status < 200 || status >= 300 || d == null)
      throw Err(d == null ? 'server-error' : js(d, 'code', 'server-error'), d == null ? '${L.t('Server bermasalah (')}$status)' : L.t(js(d, 'message', 'Terjadi kesalahan')), status);
    return d;
  }
  /// Sapa server tanpa membawa sesi, hanya supaya ia bangun selagi pengguna mengetik.
  static Future<void> ping(String path) async { if (palsu != null) return; try { final r = await _http.getUrl(Uri.parse((_lama ? cadangan : base) + path)); await (await r.close()).drain<void>(); } catch (e) { /* tidak apa-apa */ } }
}
