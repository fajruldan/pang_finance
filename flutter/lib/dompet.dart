import 'fmt.dart';
import 'l.dart';
import 'store.dart';
import 'tx.dart';

/// Dompet: uang dipisah menurut tempatnya. Daftarnya ada di Store.wallets dan sama dengan situs; yang pertama selalu dompet utama,
/// dan kosong selama belum pernah menambah dompet. Transaksi tanpa dompet, atau yang dompetnya sudah dihapus, dihitung di dompet
/// utama, jadi tidak ada uang yang hilang. Dompet yang mati disembunyikan di mana-mana kecuali di halaman Dompet.
class Dompet {
  static const MAIN = 'utama', MAX = 30;

  static bool get on => Store.wallets.isNotEmpty;
  static int get count => Store.wallets.isEmpty ? 1 : Store.wallets.length;
  /// Tanda on dan utama hanya untuk versi lama: fiturnya sekarang selalu ada.
  static Json main() => {'id': MAIN, 'name': 'Dompet utama', 'emoji': '👛', 'on': true, 'utama': 1};
  static Json? find(String id) { for (final o in Store.wallets) if (js(o, 'id') == id) return o; return null; }
  static bool has(String id) => on && find(id) != null && actives().contains(id);
  /// Dompet yang berlaku untuk sebuah id: yang kosong atau sudah dihapus berarti dompet utama.
  static String real(String id) => id.isNotEmpty && find(id) != null ? id : MAIN;
  /// Dompet yang aktif: dompet utama, lalu yang lain menurut urutan diaktifkan.
  static List<String> actives() {
    final l = [MAIN], v = on ? Store.wallets[0]['active'] : null;
    if (v is List) for (final x in v) { final id = '$x'; if (find(id) != null && !l.contains(id)) l.add(id); }
    return l;
  }
  /// Nyalakan atau matikan satu dompet; dompet utama tidak bisa dimatikan.
  static bool flip(String id) {
    if (id == MAIN || !on) return false;
    final l = actives();
    if (!l.remove(id)) l.add(id);
    Store.wallets[0]['active'] = l;
    Store.changed();
    return true;
  }
  /// Pengaruh satu pindah uang terhadap jumlah isi beberapa dompet.
  static int flow(Tx m, List<String> ids) => (ids.contains(real(m.to)) ? m.amount : 0) - (ids.contains(real(m.wallet)) ? m.amount : 0);
  /// Dompet pertama selain id.
  static String other(String id) { for (final s in actives()) if (s != id) return s; for (final w in list()) if (w.$1 != id) return w.$1; return id; }

  static List<Tx>? _from, _seen;
  static String _key = '';
  /// Transaksi yang boleh ditampilkan: milik dompet yang aktif saja. Data lengkapnya tetap di Store.txs.
  static List<Tx> txs() {
    if (!on) return Store.txs;
    final act = actives();
    if (act.length == count) return Store.txs;
    final k = '$count ${act.join(' ')}';
    if (!identical(Store.txs, _from) || k != _key) { _from = Store.txs; _key = k; _seen = [for (final t in Store.txs) if (act.contains(of(t))) t]; }
    return _seen!;
  }
  /// Dompet yang ditawarkan di form: yang aktif, ditambah yang sedang dipakai data lama itu.
  static List<(String, String, String)> choices([String? cur]) { final act = actives(); if (cur != null) act.add(real(cur)); return [for (final w in list()) if (act.contains(w.$1)) w]; }
  /// Keterangan untuk laporan kalau ada dompet yang tidak ikut; "" kalau semuanya ikut.
  static String note() => !on || actives().length == count ? '' : '${L.t('Hanya dompet yang aktif: ')}${choices().map((w) => w.$3).join(', ')}.';

  static String of(Tx t) => real(t.wallet);
  static String name(String id) { final o = find(real(id)); return o == null ? L.t('Dompet utama') : L.wallet(js(o, 'name')); }
  /// Nama seperti yang tersimpan, untuk log di database.
  static String nama(String id) { final o = find(real(id)); return o == null ? 'Dompet utama' : js(o, 'name'); }
  static String emoji(String id) { final o = find(real(id)); return o == null ? '👛' : js(o, 'emoji', '👛'); }
  static String asli(String id) => '${emoji(id)} ${nama(id)}';
  static String label(String id) => '${emoji(id)} ${name(id)}';
  /// (id, emoji, nama)
  static List<(String, String, String)> list() => on ? [for (final o in Store.wallets) (js(o, 'id'), js(o, 'emoji', '👛'), L.wallet(js(o, 'name')))] : [(MAIN, '👛', L.t('Dompet utama'))];

  /// Isi tiap dompet sampai sekarang.
  static Map<String, int> balances() {
    final m = {for (final w in list()) w.$1: 0, MAIN: 0};
    void put(String k, int n) => m[k] = (m[k] ?? 0) + n;
    for (final t in Store.txs) put(of(t), t.signed);
    for (final t in Store.moves) { put(real(t.wallet), -t.amount); put(real(t.to), t.amount); }
    return m;
  }
  /// Isi dompet, tanpa menghitung pindah uang yang sedang diubah.
  static int free(String id, Tx? m) {
    var n = balances()[id] ?? 0;
    if (m != null) { if (real(m.wallet) == id) n += m.amount; if (real(m.to) == id) n -= m.amount; }
    return n;
  }
  static Tx moveTx(Tx? old, String from, String to, int n, String date) => Tx(old?.id ?? uuid(), false, L.t('Pindah uang'), '', '', n, date, old?.time ?? Fmt.nowTime(), 0, '', from, to);

  /// Sekali saja per akun (tanda "utama" di dompet pertama): transaksi lama yang terlanjur ada di dompet lain dikembalikan ke
  /// dompet utama. Catatan isi awal dompet lain tetap di tempatnya.
  static void gather() {
    if (!on || ji(Store.wallets[0], 'utama') > 0) return;
    final ids = {for (final t in Store.txs) if (of(t) != MAIN && !(t.income && (t.desc.startsWith('Saldo awal ') || t.desc.startsWith('Tambah saldo ')))) t.id};
    Store.wallets[0]['utama'] = 1;
    if (ids.isEmpty) { Store.changed(); return; }
    Store.rewallet(ids, '', '');
    Store.onNote(L.n(ids.length, ' transaksi dipindah ke ') + name(MAIN));
  }

  /// Satu emoji (atau huruf) utuh paling akhir. Emoji bisa tersusun dari beberapa kode: warna kulit, keluarga, bendera.
  static String last(String s) {
    s = s.trim();
    var start = 0, i = 0, flags = 0, glue = false;
    for (final c in s.runes) {
      final flag = c >= 0x1F1E6 && c <= 0x1F1FF;
      final tail = c == 0x200D || c == 0x20E3 || c >= 0xFE00 && c <= 0xFE0F || c >= 0x1F3FB && c <= 0x1F3FF || c >= 0xE0020 && c <= 0xE007F || c >= 0x300 && c <= 0x36F;
      if (i > 0 && !tail && !glue && !(flag && flags.isOdd)) { start = i; flags = 0; }
      flags = flag ? flags + 1 : 0;
      glue = c == 0x200D;
      i += c > 0xFFFF ? 2 : 1;
    }
    final k = s.substring(start);
    return k.length > 32 ? '' : k;
  }
}
