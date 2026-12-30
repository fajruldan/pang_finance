import 'package:flutter/painting.dart';

import 'store.dart';

/// Tampilan yang bisa dipilih sendiri di Menu, Tampilan: warna, gaya ikon, dan bentuk menu bawah.
class Tema {
  static const nama = ['Biru', 'Hijau', 'Toska', 'Ungu', 'Jingga', 'Merah muda', 'Kopi', 'Netral', 'Aurora', 'Senja', 'Samudra', 'Beri'];
  /// Warna utama dan pasangannya; empat terakhir campuran dua warna.
  static const pilihan = [[Color(0xff1f66e0)], [Color(0xff14804a)], [Color(0xff0b7a78)], [Color(0xff6b4fcb)], [Color(0xffb4500b)], [Color(0xffc22f6e)], [Color(0xff7a5232)], [Color(0xff3c4654)],
    [Color(0xff14804a), Color(0xff1f66e0)], [Color(0xffb4500b), Color(0xffc22f6e)], [Color(0xff0b7a78), Color(0xff2c5fd6)], [Color(0xff6b4fcb), Color(0xffc22f6e)]];
  static const gayaIkon = ['Vibrant', 'Pastel', 'Senja', 'Laut', 'Ikut warna tema'];
  static const bentuk = [('Penuh', 'menempel di bawah'), ('Melayang', 'tombol tambah terpisah'), ('Kapsul', 'tombol tambah di tengah')];
  static const PENUH = 0, MELAYANG = 1, KAPSUL = 2;
  static const _senja = [Color(0xffd9480f), Color(0xffe0218a), Color(0xffc2410c), Color(0xffbe185d), Color(0xffb45309)], _laut = [Color(0xff0797b8), Color(0xff1877f2), Color(0xff0f766e), Color(0xff4f46e5), Color(0xff0369a1)];

  // yang dipasang sekarang. mode: 0 ikut HP, 1 terang, 2 gelap
  static int warna = 0, ikon = 0, bar = 0, mode = 0;
  static void muat() {
    final p = Store.prefs;
    warna = (p.getInt('warna') ?? 0) % pilihan.length; ikon = (p.getInt('ikon') ?? 0) % gayaIkon.length;
    bar = (p.getInt('bar') ?? 0) % bentuk.length; mode = (p.getInt('theme') ?? 0) % 3;
  }
  static void simpan() { final p = Store.prefs; p.setInt('warna', warna); p.setInt('ikon', ikon); p.setInt('bar', bar); p.setInt('theme', mode); }

  static Color mix(Color x, Color y, double r) => Color.lerp(x, y, r)!;

  /// Alas dan garis untuk ikon berwarna. key menentukan warna mana yang didapat di gaya Senja dan Laut.
  static (Color, Color) badge(Color c, int key, bool dark, Color accent) => switch (ikon) {
    1 => dark ? (mix(c, _hitam, .7), mix(c, _putih, .45)) : (mix(c, _putih, .8), mix(c, _hitam, .2)),
    2 => (_senja[key % 5], _putih),
    3 => (_laut[key % 5], _putih),
    4 => (accent, _putih),
    _ => (c, _putih),
  };
}
const _hitam = Color(0xff000000), _putih = Color(0xffffffff);

/// Satu susunan warna lengkap. Merah dan hijau transaksi tidak ikut warna tema.
class Warna {
  final bool dark;
  late final Color bg, text, sub, line, hero, raised, surface, card, sheet, box, off, note, note2, a2, b2, link, green, red, amber, greenBg, redBg, amberBg;
  Warna(int k, this.dark) {
    final w = Tema.pilihan[k];
    note = w[0];
    note2 = w.length > 1 ? w[1] : note;
    if (dark) {
      // mode gelap dibuat sehitam mungkin: latar hitam pekat, kotak hanya sedikit lebih terang supaya tetap terlihat
      bg = hero = _hitam; green = const Color(0xff4fdc94); red = const Color(0xffff8a7c); amber = const Color(0xffffc857);
      raised = box = const Color(0xff141414); surface = const Color(0xff0e0e0e); card = const Color(0xff101010); sheet = const Color(0xff060606); line = const Color(0xff1c1c1c);
      text = const Color(0xfff5f5f5); sub = const Color(0xffa8a8a8); off = const Color(0xff4a4a4a);
      a2 = Tema.mix(note, _hitam, .6); b2 = Tema.mix(note2, _hitam, .6);
      link = k == 0 ? const Color(0xff84b8ff) : k == 1 ? const Color(0xff7fdca6) : Tema.mix(note, _putih, .5);
      greenBg = const Color(0xff0c2b1b); redBg = const Color(0xff34140f); amberBg = const Color(0xff2e210a);
      return;
    }
    bg = card = sheet = _putih; green = const Color(0xff127a45); red = const Color(0xffcc3325); amber = const Color(0xff8a5a00);
    greenBg = const Color(0xffdff5e8); redBg = const Color(0xfffde5e2); amberBg = const Color(0xfffdefcf);
    if (k < 2) {
      final h = k == 1;
      text = Color(h ? 0xff0c2e1e : 0xff0e2a47); sub = Color(h ? 0xff456354 : 0xff4a6480); line = Color(h ? 0xffe0ede5 : 0xffe6eef7);
      hero = Color(h ? 0xffdbf2e3 : 0xffddecff); raised = Color(h ? 0xffe4f4ea : 0xffe8f2ff); surface = Color(h ? 0xfff0f8f3 : 0xfff1f6fc); off = Color(h ? 0xffa3b5ab : 0xffa6b4c4);
      a2 = b2 = Color(h ? 0xff86d3a5 : 0xff8dbeff); link = Color(h ? 0xff0f7041 : 0xff1b5ccb);
    } else {
      text = Tema.mix(note, const Color(0xff081420), .78); sub = Tema.mix(note, const Color(0xff4b5866), .75); line = Tema.mix(note, _putih, .86); off = Tema.mix(sub, _putih, .5);
      hero = Tema.mix(note, _putih, .84); raised = Tema.mix(note, _putih, .9); surface = Tema.mix(note, _putih, .94);
      a2 = Tema.mix(note, _putih, .5); b2 = Tema.mix(note2, _putih, .5); link = note;
    }
    box = hero;
  }
}
