import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

/// Penulis PDF kecil dengan huruf Helvetica bawaan PDF, sama seperti yang dipakai situs. Koordinat dari kiri atas, satuan pt.
class Pdf {
  // lebar huruf (per 1000) untuk kode 32 sampai 255
  static const _biasa = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,350,556,350,222,556,333,1000,556,556,333,1000,667,333,1000,350,611,350,350,222,222,333,333,350,556,1000,333,1000,500,333,944,350,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500];
  static const _tebal = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,350,556,350,278,556,500,1000,556,556,333,1000,667,333,1000,350,611,350,350,278,278,500,500,350,556,1000,333,1000,556,333,944,350,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556];

  final int w, h;
  final List<StringBuffer> _hal = [];
  late StringBuffer _c;
  double _size = 10; bool _bold = false; int _color = 0;
  Pdf(this.w, this.h) { tambah(); }
  void tambah() { _c = StringBuffer(); _hal.add(_c); }
  int get jumlah => _hal.length;
  void halaman(int i) => _c = _hal[i];
  /// Isi tiap halaman sebelum dimampatkan, untuk pengujian.
  List<String> get mentah => [for (final x in _hal) x.toString()];

  static String _n(double v) {
    var s = v.toStringAsFixed(3).replaceFirst(RegExp(r'0+$'), '');
    if (s.endsWith('.')) s = s.substring(0, s.length - 1);
    return s == '-0' ? '0' : s;
  }
  static String _rgb(int k) => '${_n(((k >> 16) & 255) / 255)} ${_n(((k >> 8) & 255) / 255)} ${_n((k & 255) / 255)}';
  void font(double size, int color, bool bold) { _size = size; _color = color; _bold = bold; }
  void ukuran(double s) => _size = s;
  /// Lebar teks Arial untuk ukuran huruf 1. Emoji dan huruf di luar tabel dikira-kira.
  static double arial(String s, bool bold) {
    final t = bold ? _tebal : _biasa;
    var u = 0;
    for (final c in s.codeUnits) { final k = c == 10 ? 0 : c - 32; u += k >= 0 && k < t.length ? t[k] : c >= 0xd800 && c <= 0xdfff ? 625 : c == 0xfe0f || c == 0x200d ? 0 : 556; }
    return u / 1000;
  }
  double lebar(String s) { final t = _bold ? _tebal : _biasa; var u = 0; for (final c in s.codeUnits) { final k = c - 32; if (k >= 0 && k < t.length) u += t[k]; } return u * _size / 1000; }
  /// rata: 0 kiri, 1 tengah, 2 kanan
  void teks(String s, double x, double y, int rata) {
    if (rata > 0) x -= lebar(s) / (rata == 1 ? 2 : 1);
    _c.write('BT /F${_bold ? 2 : 1} ${_n(_size)} Tf ${_rgb(_color)} rg ${_n(x)} ${_n(h - y)} Td (');
    for (final k in s.codeUnits) { if (k == 40 || k == 41 || k == 92) _c.write('\\'); _c.writeCharCode(k < 32 || k > 255 ? 32 : k); }
    _c.write(') Tj ET\n');
  }
  /// Pecah menjadi beberapa baris selebar maks.
  List<String> bungkus(String s, double maks) {
    final out = <String>[];
    var line = '';
    for (var word in s.split(' ')) {
      final t = line.isEmpty ? word : '$line $word';
      if (lebar(t) <= maks) { line = t; continue; }
      if (line.isNotEmpty) out.add(line);
      while (lebar(word) > maks && word.length > 1) { var k = word.length - 1; while (k > 1 && lebar(word.substring(0, k)) > maks) k--; out.add(word.substring(0, k)); word = word.substring(k); }
      line = word;
    }
    return out..add(line);
  }
  void kotak(double x, double y, double bw, double bh, int color, double r) {
    _c.write('${_rgb(color)} rg ');
    if (r <= 0) { _c.write('${_n(x)} ${_n(h - y - bh)} ${_n(bw)} ${_n(bh)} re f\n'); } else { _bulat(x, y, bw, bh, r); _c.write('f\n'); }
  }
  void kartu(double x, double y, double bw, double bh, double r, int isi, int garis, double lw) { _c.write('${_rgb(isi)} rg ${_rgb(garis)} RG ${_n(lw)} w '); _bulat(x, y, bw, bh, r); _c.write('B\n'); }
  String _pt(double x, double y) => '${_n(x)} ${_n(h - y)} ';
  void _bulat(double x, double y, double bw, double bh, double r) {
    final k = r * .4477, X = x + bw, Y = y + bh;
    _c.write('${_pt(x + r, y)}m ${_pt(X - r, y)}l ${_pt(X - k, y)}${_pt(X, y + k)}${_pt(X, y + r)}c ${_pt(X, Y - r)}l ${_pt(X, Y - k)}${_pt(X - k, Y)}${_pt(X - r, Y)}c '
        '${_pt(x + r, Y)}l ${_pt(x + k, Y)}${_pt(x, Y - k)}${_pt(x, Y - r)}c ${_pt(x, y + r)}l ${_pt(x, y + k)}${_pt(x + k, y)}${_pt(x + r, y)}c h ');
  }
  void poligon(List<double> xy, int color) {
    _c.write('${_rgb(color)} rg ');
    for (var i = 0; i < xy.length; i += 2) _c.write('${_pt(xy[i], xy[i + 1])}${i == 0 ? 'm' : 'l'} ');
    _c.write('h f\n');
  }

  Uint8List tulis() {
    final o = BytesBuilder(), at = <int>[], np = _hal.length;
    void put(String s) => o.add(latin1.encode(s));
    void obj(String s) { at.add(o.length); put('${at.length} 0 obj\n$s\nendobj\n'); }
    put('%PDF-1.4\n');
    obj('<</Type/Catalog/Pages 2 0 R>>');
    obj('<</Type/Pages/Count $np/Kids[${[for (var i = 0; i < np; i++) '${5 + i * 2} 0 R '].join()}]>>');
    obj('<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>');
    obj('<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>');
    for (var i = 0; i < np; i++) {
      obj('<</Type/Page/Parent 2 0 R/MediaBox[0 0 $w $h]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>/Contents ${6 + i * 2} 0 R>>');
      final z = ZLibEncoder(level: 9).convert(latin1.encode(_hal[i].toString()));
      at.add(o.length);
      put('${at.length} 0 obj\n<</Length ${z.length}/Filter/FlateDecode>>stream\n');
      o.add(z);
      put('\nendstream\nendobj\n');
    }
    final x = o.length;
    put('xref\n0 ${at.length + 1}\n0000000000 65535 f \n');
    for (final a in at) put('${'$a'.padLeft(10, '0')} 00000 n \n');
    put('trailer\n<</Size ${at.length + 1}/Root 1 0 R>>\nstartxref\n$x\n%%EOF\n');
    return o.takeBytes();
  }
}
