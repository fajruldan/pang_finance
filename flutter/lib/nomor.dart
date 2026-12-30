import 'package:flutter/services.dart';

/// Daftar bernomor saat mengetik. Nomor hanya diteruskan kalau barisnya sendiri diawali "1." / "1)" atau "A." / "a)";
/// selain itu Enter cuma pindah baris. Enter di baris yang isinya nomor saja mengakhiri daftar.
class Nomor extends TextInputFormatter {
  static bool _huruf(String c) => RegExp(r'^[A-Za-z]').hasMatch(c);
  static final _pola = RegExp(r'^(\d{1,3}|[A-Za-z])([.)])( *)');
  /// Panjang penanda di awal baris ("12. " = 4), atau 0. Huruf wajib diikuti spasi, supaya "a.n. Budi" dan "1.500" tidak dianggap daftar.
  static int mark(String s) {
    final m = _pola.firstMatch(s);
    if (m == null) return 0;
    if (m[3]!.isNotEmpty || m.end == s.length) return m.end;
    return !_huruf(s) && !RegExp(r'\d').hasMatch(s[m.end]) ? m.end : 0;
  }
  /// Penanda sesudahnya: "1." → "2. ", "A)" → "B) ". Kosong setelah Z atau 999.
  static String next(String line) {
    if (mark(line) == 0) return '';
    final m = _pola.firstMatch(line)!, id = m[1]!, end = '${m[2]} ';
    if (_huruf(id)) return id.toLowerCase() == 'z' ? '' : String.fromCharCode(id.codeUnitAt(0) + 1) + end;
    final v = int.parse(id) + 1;
    return v > 999 ? '' : '$v$end';
  }

  @override TextEditingValue formatEditUpdate(TextEditingValue old, TextEditingValue now) {
    final t = now.text, at = now.selection.end - 1;
    // yang dilihat selisihnya: sebagian papan ketik mengirim ulang kata terakhir bersama Enter
    if (at < 1 || t.length != old.text.length + 1 || t[at] != '\n' || '\n'.allMatches(t).length != '\n'.allMatches(old.text).length + 1) return now;
    final from = t.lastIndexOf('\n', at - 1) + 1, line = t.substring(from, at), m = mark(line);
    if (m == 0) return now;
    if (m == line.length) return TextEditingValue(text: t.replaceRange(from, at + 1, ''), selection: TextSelection.collapsed(offset: from));      // nomor tanpa isi: daftar selesai
    final add = next(line);
    if (add.isEmpty) return now;
    return TextEditingValue(text: _shift(t.replaceRange(at + 1, at + 1, add), at + 1), selection: TextSelection.collapsed(offset: at + 1 + add.length));
  }
  /// Baris disisipkan di tengah daftar: nomor di bawahnya ikut bergeser.
  static String _shift(String t, int from) {
    while (true) {
      final nl = t.indexOf('\n', from);
      if (nl < 0) return t;
      final want = next(t.substring(from, nl)), end = t.indexOf('\n', nl + 1), line = t.substring(nl + 1, end < 0 ? t.length : end), m = mark(line);
      if (want.isEmpty || m == 0 || _huruf(line) != _huruf(want) || line.startsWith(want)) return t;
      t = t.replaceRange(nl + 1, nl + 1 + m, want);
      from = nl + 1;
    }
  }
}
