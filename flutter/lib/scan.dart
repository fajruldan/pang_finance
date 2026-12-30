import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import 'api.dart';
import 'cats.dart';
import 'fmt.dart';
import 'kabar.dart';
import 'l.dart';
import 'store.dart';
import 'transaksi.dart';
import 'tx.dart';
import 'ui.dart';

/// Ambil gambar dari kamera atau galeri, sudah diperkecil dan ditegakkan. null = dibatalkan.
Future<File?> ambilGambar(bool kamera, double maks) async {
  try {
    final f = await ImagePicker().pickImage(source: kamera ? ImageSource.camera : ImageSource.gallery, maxWidth: maks, maxHeight: maks, imageQuality: 82, requestFullMetadata: false);
    return f == null ? null : File(f.path);
  } catch (e) { pesan(kamera ? L.t('Aplikasi kamera tidak ditemukan') : L.t('Aplikasi galeri tidak ditemukan'), true); return null; }
}

/// Scan struk: foto dikirim ke OpenAI memakai API key akun, hasilnya diperiksa dulu di form sebelum disimpan.
void bukaScan() => bukaLembar((c) {
  void ambil(bool k) async { Navigator.of(c).pop(); final f = await ambilGambar(k, 1600); if (f != null && Store.uid.isNotEmpty) await _baca(f); }
  return Lembar(L.t('Scan struk'), [baris(L.t('Foto nota dengan cahaya cukup dan pastikan total belanja terlihat. Hasilnya bisa Anda periksa sebelum disimpan.'), 14.5, w.sub)], kaki: duaTombol(btn(L.t('Pilih gambar'), false, () => ambil(false)), btn(L.t('Ambil foto'), true, () => ambil(true))));
});
class _Gagal implements Exception { final String m; _Gagal(this.m); }
Future<void> _baca(File f) async {
  final g = Store.gen;
  var buka = true;
  unawaited(bukaLembar((c) => Lembar(L.t('Membaca struk...'), [baris(L.t('Biasanya selesai dalam beberapa detik.'), 14.5, w.sub)])).then((_) => buka = false));
  Tx? t; var galat = '';
  try {
    final kunci = js(Map<String, dynamic>.from((await Api.call('user-doc', 'GET'))['doc'] as Map), 'openaiKey');
    if (kunci.isEmpty) throw _Gagal(L.t('Isi OpenAI API key di Pengaturan dulu'));
    t = await _tanya(kunci, 'data:image/jpeg;base64,${base64Encode(await f.readAsBytes())}');
  } on _Gagal catch (e) { galat = e.m; } on Err catch (e) { galat = e.message; } catch (e) { galat = L.t('Struk gagal dibaca, coba foto ulang'); }
  finally { try { await f.delete(); } catch (e) { /* biarkan */ } }
  if (!buka || g != Store.gen) return;                                  // dibatalkan
  tutup();
  if (t == null) return pesan(galat, true);
  Kabar.scan(t);
  await bukaForm(income: t.income, hasil: t);
}
Future<Tx> _tanya(String kunci, String gambar) async {
  final cats = [...Cats.keluar, ...Cats.masuk].map((c) => '${c.val}, ').join();
  final perintah = 'Analisa struk/nota belanja ini. Balas HANYA dengan JSON tanpa markdown: {"desc": "nama toko atau deskripsi singkat", "amount": 12500, "cat": "PERSIS salah satu dari: $cats", "date": "YYYY-MM-DD, kalau tidak ada pakai ${Fmt.today()}", "type": "expense atau income"}. Kalau bukan struk/nota: {"error": "bukan struk"}';
  final h = HttpClient()..connectionTimeout = const Duration(seconds: 15);
  try {
    final r = await h.postUrl(Uri.parse('https://api.openai.com/v1/chat/completions'));
    r.headers.set('Content-Type', 'application/json');
    r.headers.set('Authorization', 'Bearer $kunci');
    r.add(utf8.encode(jsonEncode({'model': 'gpt-4o', 'max_tokens': 500, 'temperature': .1, 'messages': [{'role': 'user', 'content': [{'type': 'text', 'text': perintah}, {'type': 'image_url', 'image_url': {'url': gambar}}]}]})));
    final s = await r.close().timeout(const Duration(seconds: 60)), isi = await s.transform(utf8.decoder).join();
    if (s.statusCode == 401) throw _Gagal(L.t('OpenAI API key ditolak, periksa di Pengaturan'));
    if (s.statusCode == 429) throw _Gagal(L.t('Kuota OpenAI habis atau terlalu sering, coba lagi nanti'));
    if (s.statusCode != 200) throw _Gagal('${L.t('OpenAI sedang bermasalah (')}${s.statusCode})');
    return uraiStruk(((jsonDecode(isi) as Map)['choices'] as List)[0]['message']['content'] as String);
  } finally { h.close(force: true); }
}
Tx uraiStruk(String teks) {
  final r = Map<String, dynamic>.from(jsonDecode(teks.replaceAll('```json', '').replaceAll('```', '').trim()) as Map);
  if (r.containsKey('error')) throw _Gagal(L.t('Gambar ini bukan struk atau nota'));
  final masuk = r['type'] == 'income', mau = js(r, 'cat'), d = js(r, 'date'), n = r['amount'];
  var cat = '';
  for (final k in masuk ? Cats.masuk : Cats.keluar) if (k.val == mau || mau.length > 3 && mau.contains(k.name)) cat = k.val;
  if (cat.isEmpty) cat = masuk ? '💵 Pendapatan Lainnya' : '💸 Lainnya';
  final v = (n is num ? n : num.tryParse('$n') ?? 0).round();
  return Tx('', masuk, js(r, 'desc'), cat, Cats.icon(cat), v < 0 ? 0 : v, Fmt.valid(d) && d.compareTo(Store.ymAwal()) >= 0 ? d : Fmt.today(), '', 0, '');
}
