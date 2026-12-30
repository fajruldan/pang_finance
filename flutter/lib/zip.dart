import 'dart:io';
import 'dart:typed_data';

/// Penulis berkas zip kecil untuk laporan Excel.
class Zip {
  static final _t = [for (var i = 0; i < 256; i++) (() { var c = i; for (var k = 0; k < 8; k++) c = c.isOdd ? 0xedb88320 ^ (c >> 1) : c >> 1; return c; })()];
  static int crc(List<int> b) { var c = 0xffffffff; for (final x in b) c = _t[(c ^ x) & 255] ^ (c >> 8); return c ^ 0xffffffff; }
  final _o = BytesBuilder(), _d = BytesBuilder();
  int _n = 0;
  static List<int> _le(List<(int, int)> v) => [for (final (x, n) in v) for (var i = 0; i < n; i++) (x >> (8 * i)) & 255];
  void tambah(String nama, List<int> isi) {
    final z = ZLibEncoder(raw: true, level: 9).convert(isi), c = crc(isi), at = _o.length, k = nama.codeUnits;
    // tanggal tetap: 1 Januari 2026
    final h = [(20, 2), (0x800, 2), (8, 2), (0, 2), (((2026 - 1980) << 9) | 33, 2), (c, 4), (z.length, 4), (isi.length, 4), (k.length, 2), (0, 2)];
    _o..add(_le([(0x04034b50, 4), ...h]))..add(k)..add(z);
    _d..add(_le([(0x02014b50, 4), (20, 2), ...h, (0, 2), (0, 2), (0, 2), (0, 4), (at, 4)]))..add(k);
    _n++;
  }
  Uint8List selesai() { final at = _o.length, d = _d.takeBytes(); _o..add(d)..add(_le([(0x06054b50, 4), (0, 2), (0, 2), (_n, 2), (_n, 2), (d.length, 4), (at, 4), (0, 2)])); return _o.takeBytes(); }
}
