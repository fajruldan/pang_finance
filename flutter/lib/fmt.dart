import 'l.dart';

/// Format uang dan tanggal. Tanggal selalu teks "yyyy-MM-dd", sama seperti di server.
class Fmt {
  /// Nama bulan di data yang juga dibaca situs: selalu Indonesia.
  static const blnId = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  static List<String> bln = blnId, bulan = const [], hariNama = const [], hr = const [];
  static String sep = '.';
  static void lang() {
    bln = L.en ? const ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] : blnId;
    bulan = L.en ? const ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
        : const ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    hariNama = L.en ? const ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] : const ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    hr = L.en ? const ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : const ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    sep = L.en ? ',' : '.';
  }

  static String num(int n) {
    final s = n.abs().toString(), b = StringBuffer();
    for (var i = 0; i < s.length; i++) { if (i > 0 && (s.length - i) % 3 == 0) b.write(sep); b.write(s[i]); }
    return b.toString();
  }
  /// Untuk data yang juga dibaca situs: selalu bertitik.
  static String rpId(int n) => 'Rp ${num(n).replaceAll(sep, '.')}';
  static String rp(int n) => 'Rp ${num(n)}';
  static String signed(int n) => (n < 0 ? '-' : '') + rp(n);
  static String shortRp(int n) {
    final a = n.abs().toDouble(), s = n < 0 ? '-' : '';
    if (a >= 1e9) return s + _dec(a / 1e9) + (L.en ? 'B' : ' M');
    if (a >= 1e6) return s + _dec(a / 1e6) + (L.en ? 'M' : ' jt');
    if (a >= 1e3) return '$s${(a / 1e3).round()}${L.en ? 'K' : ' rb'}';
    return '$s${a.round()}';
  }
  static String _dec(double v) {
    var s = ((v * 10).round() / 10).toStringAsFixed(1);
    if (s.endsWith('.0')) s = s.substring(0, s.length - 2);
    return L.en ? s : s.replaceAll('.', ',');
  }
  static int digits(String s) {
    var v = 0;
    for (final c in s.codeUnits) if (c >= 48 && c <= 57 && v < 1000000000000) v = v * 10 + c - 48;
    return v;
  }

  // ── tanggal ──
  static DateTime Function() now = DateTime.now;
  static String two(int n) => n < 10 ? '0$n' : '$n';
  static String ymd(int y, int m, int d) => '$y-${two(m)}-${two(d)}';
  static String today() { final c = now(); return ymd(c.year, c.month, c.day); }
  static String nowTime() { final c = now(); return '${two(c.hour)}:${two(c.minute)}'; }
  static int year(String d) => int.parse(d.substring(0, 4));
  static int month(String d) => int.parse(d.substring(5, 7));
  static int day(String d) => int.parse(d.substring(8, 10));
  static int daysIn(int y, int m) => m == 2 ? ((y % 4 == 0 && y % 100 != 0) || y % 400 == 0 ? 29 : 28) : m == 4 || m == 6 || m == 9 || m == 11 ? 30 : 31;
  static final _pola = RegExp(r'^\d{4}-\d{2}-\d{2}$');
  static bool valid(String? d) {
    if (d == null || !_pola.hasMatch(d)) return false;
    final m = month(d), dd = day(d);
    return m >= 1 && m <= 12 && dd >= 1 && dd <= daysIn(year(d), m);
  }
  /// Nomor urut hari sejak 1970-01-01.
  static int epoch(String s) => DateTime.utc(year(s), month(s), day(s)).millisecondsSinceEpoch ~/ 86400000;
  static String fromEpoch(int z) { final d = DateTime.fromMillisecondsSinceEpoch(z * 86400000, isUtc: true); return ymd(d.year, d.month, d.day); }
  static String plus(String d, int n) => fromEpoch(epoch(d) + n);
  /// 0 = Minggu ... 6 = Sabtu
  static int dow(String d) => (epoch(d) + 4) % 7;
  /// ym = "yyyy-MM"
  static String ymPlus(String ym, int n) { final t = year('$ym-01') * 12 + month('$ym-01') - 1 + n; return '${t ~/ 12}-${two(t % 12 + 1)}'; }
  static String ymLast(String ym) => '$ym-${two(daysIn(year('$ym-01'), month('$ym-01')))}';
  static String ymLabel(String ym) => '${bulan[month('$ym-01')]} ${ym.substring(0, 4)}';
  static String tgl(String d) => !valid(d) ? '-' : '${day(d)} ${bln[month(d)]} ${d.substring(0, 4)}';
  static String hari(String d) {
    final t = today();
    if (d == t) return L.t('Hari ini');
    if (d == plus(t, -1)) return L.t('Kemarin');
    return '${hariNama[dow(d)]}, ${_pendek(d, t)}';
  }
  static String _pendek(String d, String t) => '${day(d)} ${bln[month(d)]}${d.substring(0, 4) == t.substring(0, 4) ? '' : ' ${d.substring(0, 4)}'}';
  /// "Senin, 27 November 2026"
  static String lengkap(String d) => '${hariNama[dow(d)]}, ${day(d)} ${bulan[month(d)]} ${d.substring(0, 4)}';
  static String hariPendek(String d) { final t = today(); return d == t || d == plus(t, -1) ? hari(d) : _pendek(d, t); }
  static String waktu(int ms) {
    final c = DateTime.fromMillisecondsSinceEpoch(ms);
    return '${c.day} ${bln[c.month]} ${c.year}, ${two(c.hour)}:${two(c.minute)}';
  }
}
