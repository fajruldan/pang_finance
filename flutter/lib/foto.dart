import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:image/image.dart' as img;

import 'api.dart';
import 'l.dart';
import 'scan.dart';
import 'store.dart';
import 'ui.dart';

/// Foto profil: langsung tampil di HP, lalu disimpan di database supaya muncul lagi di HP lain atau setelah pasang ulang.
class Foto {
  static Uint8List? _kini;
  static String _milik = '';
  static Uint8List? get isi {
    if (_milik != Store.uid) { _milik = Store.uid; final f = Store.uid.isEmpty ? null : Store.fotoFile(); _kini = f != null && f.existsSync() ? f.readAsBytesSync() : null; }
    return _kini;
  }
  /// Dipanggil sebelum akun dilepas. Foto yang belum terkirim tetap disimpan, kecuali akunnya dihapus.
  static void lupa([bool hapus = false]) {
    if (hapus || !Store.flag('foto_kirim')) { final f = Store.fotoFile(); if (f.existsSync()) f.deleteSync(); Store.prefs.remove(Store.pref('foto_rev')); }
    _kini = null; _milik = '';
  }
  static void _simpan(Uint8List? b) { final f = Store.fotoFile(); if (b == null) { if (f.existsSync()) f.deleteSync(); } else { f.writeAsBytesSync(b); } }
  static void pasang(Uint8List? b) {
    isi;
    _kini = b;
    try { _simpan(b); } on FileSystemException { /* tetap dicoba kirim dari memori */ }
    Store.setFlag('foto_kirim', true);
    Store.lonceng.bunyi();
  }
  /// Kirim foto yang belum terkirim, atau ambil kalau di database ada yang lebih baru. Hasilnya pesan galat, "" kalau berhasil.
  static Future<String> sinkron() async {
    if (Store.uid.isEmpty) return '';
    final g = Store.gen, k = Store.pref('foto_rev'), b = isi, rev = Store.prefs.getInt(k) ?? 0;
    try {
      if (Store.flag('foto_kirim')) {
        final d = await Api.call('user-doc', 'PUT', {'photo': b == null ? null : 'data:image/jpeg;base64,${base64Encode(b)}'});
        if (g != Store.gen) return '';
        await Store.prefs.setInt(k, (d['rev'] as num).toInt());
        if (identical(isi, b)) Store.setFlag('foto_kirim', false);
        Store.lonceng.bunyi();
      } else {
        final d = await Api.call('user-doc?part=photo&rev=$rev', 'GET'), r = (d['rev'] as num).toInt();
        if (g != Store.gen || Store.flag('foto_kirim') || !d.containsKey('photo') || r == rev) return '';
        final p = d['photo'] as String?, raw = p == null || p.isEmpty ? null : base64Decode(p.substring(p.indexOf(',') + 1));
        _simpan(raw);
        _milik = Store.uid; _kini = raw;
        await Store.prefs.setInt(k, r);
        Store.lonceng.bunyi();
      }
      return '';
    } on Err catch (e) { return e.offline ? L.t('Foto tersimpan di HP, dikirim saat online') : e.message; } catch (e) { return L.t('Foto dari database tidak terbaca'); }
  }
  /// "" kalau tidak ada yang perlu dikatakan.
  static String keadaan() => Store.flag('foto_kirim') ? L.t('Foto belum tersimpan di database, dicoba lagi otomatis') : '';
  static Future<void> kirim(String ok) async { final e = await sinkron(); pesan(e.isEmpty ? ok : e, e.isNotEmpty); }
}
class Avatar extends StatelessWidget {
  final double size;
  const Avatar(this.size);
  @override Widget build(BuildContext c) {
    Pantau.on(c);
    final b = Foto.isi;
    return Semantics(label: L.t('Foto profil'), image: true, child: ClipOval(child: SizedBox(width: size, height: size, child: b != null ? Image.memory(b, fit: BoxFit.cover, gaplessPlayback: true, errorBuilder: (_, __, ___) => _huruf()) : _huruf())));
  }
  Widget _huruf() => Container(color: w.note, alignment: Alignment.center, child: MediaQuery.withNoTextScaling(child: txt(Store.user.isEmpty ? '?' : Store.user[0].toUpperCase(), size * .42, putih, 8)));
}

void menuFoto() => bukaLembar((c) {
  void ambil(bool k) async {
    Navigator.of(c).pop();
    final f = await ambilGambar(k, 1400);
    if (f == null || Store.uid.isEmpty) return;
    try {
      final g = await decodeImageFromList(await f.readAsBytes());
      await bukaLembar((c) => _Atur(g), penuh: true);
    } catch (e) { pesan(L.t('Gambar tidak bisa dibuka'), true); }
    try { await f.delete(); } catch (e) { /* biarkan */ }
  }
  return Lembar(L.t('Foto profil'), [
    gy(6), const Center(child: Avatar(120)), gy(10),
    if (Foto.isi != null) bahaya(L.t('Hapus foto'), () { Navigator.of(c).pop(); Foto.pasang(null); Foto.kirim(L.t('Foto dihapus')); }),
  ], kaki: duaTombol(btn(L.t('Pilih dari galeri'), false, () => ambil(false)), btn(L.t('Ambil foto'), true, () => ambil(true))));
});

/// Atur posisi foto: geser untuk memindah, cubit untuk memperbesar.
class _Atur extends StatefulWidget { final ui.Image g; const _Atur(this.g); @override State<_Atur> createState() => _AturState(); }
class _AturState extends State<_Atur> {
  double zoom = 1, awal = 1; Offset geser = Offset.zero; Size kotakan = const Size(320, 340); bool sibuk_ = false;
  ui.Image get g => widget.g;
  double get sisi => min(kotakan.width, kotakan.height) * .86;
  double get skala => sisi / min(g.width, g.height) * zoom;
  @override void dispose() { g.dispose(); super.dispose(); }
  void _batas() { zoom = zoom.clamp(1, 5); final mx = max(0.0, (g.width * skala - sisi) / 2), my = max(0.0, (g.height * skala - sisi) / 2); geser = Offset(geser.dx.clamp(-mx, mx), geser.dy.clamp(-my, my)); }
  Future<Uint8List> _hasil() async {
    const n = 384;
    final r = ui.PictureRecorder(), s = sisi / skala, x = (g.width / 2 - geser.dx / skala - s / 2), y = (g.height / 2 - geser.dy / skala - s / 2);
    Canvas(r).drawImageRect(g, Rect.fromLTWH(x, y, s, s), const Rect.fromLTWH(0, 0, 384, 384), Paint()..filterQuality = FilterQuality.high);
    final p = await r.endRecording().toImage(n, n), b = (await p.toByteData())!;
    p.dispose();
    return img.encodeJpg(img.Image.fromBytes(width: n, height: n, bytes: b.buffer, numChannels: 4), quality: 86);
  }
  @override Widget build(BuildContext c) => Lembar(L.t('Atur foto'), penuh: true, [
    gy(10),
    SizedBox(height: 340, child: LayoutBuilder(builder: (_, k) {
      kotakan = k.biggest; _batas();
      return GestureDetector(onScaleStart: (_) => awal = zoom, onScaleUpdate: (e) => setState(() { final z = zoom; zoom = (awal * e.scale).clamp(1, 5); geser = (geser + e.focalPointDelta) * (zoom / z); _batas(); }), child: ClipRect(child: CustomPaint(size: k.biggest, painter: _AturLukis(g, skala, geser, sisi))));
    })),
    gy(16), txt(L.t('Geser untuk mengatur posisi, cubit untuk memperbesar'), 15, w.sub, 5, align: TextAlign.center),
  ], kaki: btn(L.t('Pakai foto ini'), true, () async { if (sibuk_) return; sibuk_ = true; final b = await _hasil(); if (c.mounted) Navigator.of(c).pop(); Foto.pasang(b); await Foto.kirim(L.t('Foto profil disimpan')); }));
}
class _AturLukis extends CustomPainter {
  final ui.Image g; final double skala, sisi; final Offset geser;
  _AturLukis(this.g, this.skala, this.geser, this.sisi);
  @override void paint(Canvas c, Size s) {
    final o = s.center(Offset.zero), r = Rect.fromCircle(center: o, radius: sisi / 2);
    c.drawImageRect(g, Rect.fromLTWH(0, 0, g.width.toDouble(), g.height.toDouble()), Rect.fromCenter(center: o + geser, width: g.width * skala, height: g.height * skala), Paint()..filterQuality = FilterQuality.medium);
    c.drawPath(Path.combine(PathOperation.difference, Path()..addRect(Offset.zero & s), Path()..addOval(r)), Paint()..color = w.bg.withAlpha(199));
    c.drawOval(r, Paint()..style = PaintingStyle.stroke..strokeWidth = 2..color = w.note);
  }
  @override bool shouldRepaint(_AturLukis o) => true;
}
