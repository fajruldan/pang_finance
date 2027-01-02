import 'dart:ui';

import 'cats.dart';
import 'fmt.dart';
import 'kamus.dart';

/// Bahasa aplikasi, mengikuti bahasa HP atau pilihan di Pengaturan. Teks Indonesia di kode menjadi kuncinya; data tetap disimpan berbahasa Indonesia.
class L {
  static bool en = false;

  /// Bahasa pertama di daftar bahasa HP yang dikenal. Selain Indonesia dan serumpunnya, dipakai Inggris.
  static bool pilih(List<Locale> l) {
    for (final k in l) {
      if (k.languageCode == 'en') return true;
      if (const ['in', 'id', 'jv', 'su', 'ms'].contains(k.languageCode)) return false;
    }
    return true;
  }

  static void set(bool e) { en = e; Fmt.lang(); }

  /// Pilihan di menu Pengaturan: 0 ikut HP, 1 Indonesia, 2 English.
  static void pakai(int pilihan, List<Locale> hp) => set(pilihan == 0 ? pilih(hp) : pilihan == 2);

  static String t(String s) => en ? kamus[s] ?? s : s;
  static String c(String where, String s) => en ? kamus['$where:$s'] ?? t(s) : s;
  static List<String> all(List<String> s) => [for (final x in s) t(x)];

  /// Angka dengan satuannya: "1 transaction", "2 transactions".
  static String n(int n, String unit) {
    var e = t(unit);
    if (en && n == 1) for (final w in const ['transactions', 'changes', 'deletions', 'days', 'months', 'budgets'])
      if (e.startsWith(' $w')) { e = ' ${w.substring(0, w.length - 1)}${e.substring(w.length + 1)}'; break; }
    return Fmt.num(n) + e;
  }

  static String jam(String time) => time.isEmpty ? '' : en ? time : 'jam ${time.replaceAll(':', '.')}';

  /// Judul transaksi. Hanya catatan buatan aplikasi yang diterjemahkan, tulisan pengguna tidak pernah.
  static String title(String s) {
    if (!en) return s;
    if (s.startsWith('Saldo awal ')) return 'Opening balance ${wallet(s.substring(11))}';
    if (s.startsWith('Tambah saldo ')) return 'Added balance ${wallet(s.substring(13))}';
    return s;
  }
  static String wallet(String s) => en && s.endsWith('Dompet utama') ? '${s.substring(0, s.length - 12)}Main wallet' : s;

  static const _log = ['Jumlah: ', 'Amount: ', 'Jenis: ', 'Type: ', 'Kategori: ', 'Category: ', 'Keterangan: ', 'Description: ', 'Tanggal: ', 'Date: ', 'Dompet: ', 'Wallet: '];
  /// Isi log aktivitas, yang tersimpan dalam bahasa Indonesia.
  static String log(String s) {
    if (!en || s.isEmpty) return s;
    const tetap = {'Semua transaksi': 'All transactions', 'Tanpa perubahan data': 'No data changed', 'Dari transaksi terjadwal': 'From a scheduled transaction', 'Dari scan struk': 'From a receipt scan'};
    if (tetap.containsKey(s)) return tetap[s]!;
    if (s.startsWith('Pindah uang Rp ')) return 'Money move Rp ${s.substring(15).replaceAll('.', ',')}';
    if (s.endsWith(' transaksi pindah dompet')) return '${s.substring(0, s.length - 24)} transactions moved between wallets';
    if (s.endsWith(' transaksi dihapus sekaligus')) return '${s.substring(0, s.length - 28)} transactions deleted at once';
    final out = <String>[];
    for (var p in s.split(' · ')) {
      for (var i = 0; i < _log.length; i += 2) if (p.startsWith(_log[i])) {
        var v = p.substring(_log[i].length);
        if (i == 2 || i == 4 || i == 10) v = v.split(' → ').map((x) => i == 2 ? t(x) : i == 4 ? Cats.full(x) : wallet(x)).join(' → ');
        p = _log[i + 1] + (i == 0 ? v.replaceAll('.', ',') : v);
        break;
      }
      out.add(p);
    }
    return out.join(' · ').replaceAll('Semua → ', 'All → ').replaceAll('Dompet utama', 'Main wallet');
  }
}
