import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api.dart';
import 'dompet.dart';
import 'fmt.dart';
import 'l.dart';
import 'tx.dart';

final _acak = Random.secure();
String uuid() {
  final b = List<int>.generate(16, (_) => _acak.nextInt(256));
  b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
  final h = b.map((x) => x.toRadixString(16).padLeft(2, '0')).join();
  return '${h.substring(0, 8)}-${h.substring(8, 12)}-${h.substring(12, 16)}-${h.substring(16, 20)}-${h.substring(20)}';
}

/// Lonceng: dibunyikan setiap data atau tampilan berubah, semua layar yang terbuka digambar ulang.
class Lonceng extends ChangeNotifier { void bunyi() => notifyListeners(); }

/// Data aplikasi. Sumber utama = database (lewat /api/data); HP menyimpan salinan supaya cepat dan bisa offline.
/// Aturannya sama dengan Store.java di aplikasi Android.
class Store {
  static const META = ['goals', 'budgets', 'recurring', 'wallets'];
  static final lonceng = Lonceng();
  static void Function(String why) onKicked = (_) {};
  static void Function(String msg) onNote = (_) {};

  static late SharedPreferences prefs;
  static late Directory dir;
  static String uid = '', user = '';
  static bool loaded = false;
  static List<Tx> txs = [];
  static List<Tx> moves = [];                         // pindah uang antar dompet: bukan pemasukan maupun pengeluaran
  static List<Json> goals = [], budgets = [], recurring = [], wallets = [];

  // catatan sinkron: isi terakhir yang diketahui ada di server
  static Map<String, int>? server;                    // null = HP ini belum pernah sinkron
  static final Map<String, String> _metaSent = {};
  static int _cursor = 0, lastSync = 0;
  static bool _walletAware = false;                   // salinan di HP sudah pernah diambil lengkap beserta dompetnya
  static List<Json> _queue = [];                      // log aktivitas yang belum terkirim

  static bool syncing = false, _allowWipe = false;
  static int hold = 0;                                // ada form terbuka: budget dkk. jangan diganti dulu
  static String syncError = '', syncWarn = '';
  static String _recurDone = '';
  static int gen = 0;                                 // naik setiap ganti akun: hasil jaringan akun lama diabaikan

  static int _ms() => DateTime.now().millisecondsSinceEpoch;

  // ── akun ──
  static const _idle = 7 * 24 * 3600 * 1000;
  static bool restoreUser() { uid = prefs.getString('uid') ?? ''; user = prefs.getString('user') ?? ''; return uid.isNotEmpty; }
  static bool get idleExpired { final last = prefs.getInt('active') ?? 0; return last > 0 && _ms() - last > _idle; }
  static void touch() => prefs.setInt('active', _ms());
  static void setUser(Json u) { uid = js(u, 'id'); user = js(u, 'username'); prefs.setString('uid', uid); prefs.setString('user', user); touch(); }

  static String pref(String k) => '${k}_$uid';
  static bool flag(String k) => prefs.getBool(pref(k)) ?? false;
  static void setFlag(String k, bool v) => prefs.setBool(pref(k), v);

  /// Kosongkan memori. Salinan di HP dihapus kecuali masih ada perubahan yang belum terkirim.
  static void signOut({bool hapus = false}) {
    final keep = !hapus && (pending() > 0 || _queue.isNotEmpty), f = file(), akhir = '_$uid';
    _tulis?.cancel(); _kirim?.cancel();
    _tulis = _kirim = null;
    gen++;
    uid = ''; user = '';
    _reset();
    prefs.remove('uid'); prefs.remove('user'); prefs.remove('active');
    if (hapus) for (final k in prefs.getKeys().toList()) if (k.endsWith(akhir)) prefs.remove(k);
    if (!keep) _antreIo(() async { if (await f.exists()) await f.delete(); });
  }
  static void _reset() {
    loaded = false; syncing = false; _allowWipe = false;
    txs = []; moves = [];
    goals = []; recurring = []; wallets = []; budgets = defaultBudgets();
    _walletAware = false;
    server = null; _metaSent.clear(); _cursor = 0; lastSync = 0; _queue = [];
    syncError = ''; syncWarn = ''; _recurDone = '';
  }
  static List<Json> defaultBudgets() => [
    for (final x in const [('Makanan', '🍔', 1500000, '#f97316'), ('Minuman', '☕', 300000, '#06b6d4'), ('Transport', '🛵', 500000, '#3b82f6'), ('Belanja', '🛒', 800000, '#ec4899'),
      ('Hiburan', '🎮', 300000, '#a855f7'), ('Digital & Subscription', '📱', 200000, '#0ea5e9'), ('Kesehatan', '💊', 400000, '#10b981'), ('Keuangan / Finansial', '💰', 500000, '#6366f1')])
      {'name': x.$1, 'icon': x.$2, 'limit': x.$3, 'color': x.$4}
  ];

  // ── simpan & baca di HP ──
  static String get _uidFile => uid.replaceAll(RegExp(r'[^A-Za-z0-9_-]'), '_');
  static File file() => File('${dir.path}/data_$_uidFile.txt');
  static File fotoFile() => File('${dir.path}/foto_$_uidFile.jpg');
  static Future<void> _io = Future.value();
  static Future<void> _antreIo(Future<void> Function() f) => _io = _io.then((_) => f()).catchError((Object e) { debugPrint('io: $e'); });
  static Future<void> get ioSelesai => _io;
  @visibleForTesting static void lupaIo() => _io = Future.value();

  static Future<bool> load() async {
    final g = ++gen;
    _reset();
    final f = file(), list = <Tx>[], mv = <Tx>[], sv = <String, int>{};
    Json h = {};
    await _io;
    try {
      final lines = const LineSplitter().convert(await f.readAsString());
      h = jsonDecode(lines.first) as Json;
      for (final line in lines.skip(1)) {
        final p = line.split('\t');
        if (p.length == 3) { sv[un(p[1])] = int.parse(p[2]); continue; }                 // sudah dihapus di HP, belum di server
        if (p.length != 14) continue;
        final t = Tx(un(p[0]), p[1] == '1', un(p[2]), un(p[3]), un(p[4]), int.parse(p[5]), p[6], p[7], int.parse(p[8]), un(p[9]), un(p[12]), un(p[13]));
        if (!Fmt.valid(t.date)) continue;
        (t.move ? mv : list).add(t);
        if (p[10] == '1') sv[t.id] = int.parse(p[11]);
      }
    } catch (e) { /* belum ada salinan */ }
    if (g != gen) return false;
    txs = list; moves = mv;
    _walletAware = h['dompet'] == true;
    if (h['known'] == true) server = sv;
    _cursor = ji(h, 'cursor');
    lastSync = ji(h, 'last');
    _recurDone = js(h, 'recur');
    _queue = _maps(h['queue']) ?? [];
    for (final k in META) {
      final a = _maps(h[k]);
      if (a != null) _setMeta(k, a);
      final s = js(h, 'sent_$k');
      if (s.isNotEmpty) _metaSent[k] = s;
    }
    _mark();
    loaded = true;
    return true;
  }
  static List<Json>? _maps(dynamic v) => v is List ? [for (final x in v) if (x is Map) Map<String, dynamic>.from(x)] : null;

  static Timer? _tulis, _kirim;
  /// Tulis ke HP di latar. Panggilan beruntun digabung.
  static void persist() { if (_tulis != null || uid.isEmpty || !loaded) return; _tulis = Timer(const Duration(milliseconds: 120), persistNow); }
  static void persistNow() {
    _tulis?.cancel(); _tulis = null;
    if (uid.isEmpty || !loaded) return;
    final f = file(), sv = server == null ? null : Map.of(server!), b = StringBuffer();
    b.writeln(jsonEncode({'known': server != null, 'cursor': _cursor, 'dompet': _walletAware, 'last': lastSync, 'recur': _recurDone, 'queue': _queue,
      for (final k in META) k: meta(k), for (final e in _metaSent.entries) 'sent_${e.key}': e.value}));
    for (final t in _both()) {
      final s = sv?.remove(t.id);
      b.writeln([esc(t.id), t.income ? '1' : '0', esc(t.desc), esc(t.cat), esc(t.icon), t.amount, t.date, t.time, t.km, esc(t.svc), s == null ? '0\t0' : '1\t$s', esc(t.wallet), esc(t.to)].join('\t'));
    }
    sv?.forEach((k, v) => b.writeln('-\t${esc(k)}\t$v'));
    final isi = b.toString();
    _antreIo(() async { final tmp = File('${f.path}.tmp'); await tmp.writeAsString(isi, flush: true); await tmp.rename(f.path); });
  }
  static String esc(String s) => s.replaceAll('\\', '\\\\').replaceAll('\t', '\\t').replaceAll('\n', '\\n').replaceAll('\r', '\\r');
  static String un(String s) => !s.contains('\\') ? s : s.replaceAllMapped(RegExp(r'\\(.)'), (m) => const {'t': '\t', 'n': '\n', 'r': '\r'}[m[1]] ?? m[1]!);

  static List<Json> meta(String k) => k == 'goals' ? goals : k == 'budgets' ? budgets : k == 'wallets' ? wallets : recurring;
  static void _setMeta(String k, List<Json> a) { if (k == 'goals') { goals = a; } else if (k == 'budgets') { budgets = a; } else if (k == 'wallets') { wallets = a; } else { recurring = a; } }
  /// Transaksi dan pindah uang: disimpan dan dikirim lewat jalur yang sama.
  static List<Tx> _both() => [...txs, ...moves];

  // ── perubahan dari pengguna ──
  /// Terbaru dulu. Urutan asli dipertahankan untuk yang tanggal dan jamnya sama (List.sort di Dart tidak menjaminnya).
  static List<Tx> urut(Iterable<Tx> l) {
    final a = l.toList(), i = {for (var k = 0; k < a.length; k++) a[k]: k};
    return a..sort((x, y) { var c = y.date.compareTo(x.date); if (c == 0) c = y.time.compareTo(x.time); return c != 0 ? c : i[x]! - i[y]!; });
  }
  static Tx? find(String id) { for (final t in txs) if (t.id == id) return t; return null; }

  static void add(Tx t, String? note) { txs = urut([t, ...txs]); _log('tx_add', t, note); changed(); }
  static void replace(Tx old, Tx now) { txs = urut([for (final x in txs) x.id == old.id ? now : x]); _log('tx_edit', now, diffNote(old, now)); changed(); }
  static void remove(Tx t) { txs = [for (final x in txs) if (x.id != t.id) x]; _log('tx_delete', t, null); changed(); }
  /// Simpan pindah uang. old = null berarti baru, now = null berarti dihapus.
  static void move(Tx? old, Tx? now) {
    moves = urut([if (now != null) now, for (final x in moves) if (old == null || x.id != old.id) x]);
    _log(now == null ? 'tx_delete' : old == null ? 'tx_add' : 'tx_edit', now ?? old!, null);
    changed();
  }
  /// Pindahkan beberapa transaksi ke dompet lain sekaligus; dicatat satu kali di log.
  static void rewallet(Set<String> ids, String from, String to) {
    var n = 0;
    final l = [for (final x in txs) ids.contains(x.id) ? (() { n++; return x.di(to); })() : x];
    if (n == 0) return;
    txs = l;
    _queue.add({'ckey': uuid(), 'kind': 'tx_edit', 'at': iso(), 'desc': '$n transaksi pindah dompet', 'date': Fmt.today(), 'note': '${from == to ? 'Semua' : Dompet.asli(from)} → ${Dompet.asli(to)}'});
    changed();
  }
  static void wipe() {
    final n = txs.length;
    _log('tx_delete', Tx('all', false, 'Semua transaksi', '', '', 0, Fmt.today(), '', 0, ''), '$n transaksi dihapus sekaligus');
    _allowWipe = true;
    txs = []; moves = [];
    changed();
  }
  /// Dipanggil setelah transaksi / budget / tabungan / terjadwal berubah.
  static void changed() {
    _mark();
    persist();
    lonceng.bunyi();
    _kirim?.cancel();
    _kirim = Timer(const Duration(milliseconds: 1200), () => sync(false));
  }
  static void _mark() { for (final t in _both()) t.synced = server?[t.id] == t.hash; }
  static int pending() {
    final all = _both();
    var n = all.where((t) => !t.synced).length;
    if (server != null) { final ids = {for (final t in all) t.id}; n += server!.keys.where((k) => !ids.contains(k)).length; }
    return n;
  }

  static String _jenis(Tx t) => t.income ? 'Pemasukan' : 'Pengeluaran';
  static String diffNote(Tx o, Tx n) {
    final d = [
      if (o.amount != n.amount) 'Jumlah: ${Fmt.rpId(o.amount)} → ${Fmt.rpId(n.amount)}',
      if (o.income != n.income) 'Jenis: ${_jenis(o)} → ${_jenis(n)}',
      if (o.cat != n.cat) 'Kategori: ${o.cat} → ${n.cat}',
      if (o.desc != n.desc) 'Keterangan: ${o.desc} → ${n.desc}',
      if (o.date != n.date) 'Tanggal: ${o.date} → ${n.date}',
      if (o.km != n.km) 'KM: ${o.km > 0 ? o.km : '-'} → ${n.km > 0 ? n.km : '-'}',
      if (Dompet.of(o) != Dompet.of(n)) 'Dompet: ${Dompet.nama(o.wallet)} → ${Dompet.nama(n.wallet)}',
    ];
    return d.isEmpty ? 'Tanpa perubahan data' : Tx.clip(d.join(' · '), 190);
  }
  static void _log(String kind, Tx t, String? note) {
    final o = <String, dynamic>{'ckey': uuid(), 'kind': kind, 'at': iso(), 'txType': t.income ? 'income' : 'expense', 'amount': t.amount, 'cat': t.cat, 'desc': t.desc, 'date': t.date, 'txId': t.id};
    if (t.move) {                                    // bukan pemasukan / pengeluaran: jumlahnya ditulis di judul
      o.remove('txType'); o.remove('amount');
      o['desc'] = 'Pindah uang ${Fmt.rpId(t.amount)}';
      o['note'] = '${Dompet.asli(t.wallet)} → ${Dompet.asli(t.to)}';
    } else if (note == null && t.wallet.isNotEmpty && Dompet.on) { o['note'] = 'Dompet: ${Dompet.asli(t.wallet)}'; }
    if (note != null) o['note'] = note;
    _queue.add(o);
  }
  static String iso() => '${DateTime.now().toUtc().toIso8601String().substring(0, 19)}Z';

  // ── sinkron ──
  static Future<void> _net = Future.value();
  static Err _gone() => Err('gone', '', 0);
  static void _cek(int g) { if (g != gen) throw _gone(); }

  /// Berurutan: tidak pernah ada dua sinkron bersamaan.
  static Future<void> sync(bool pull) => _net = _net.then((_) => _sync(pull)).catchError((Object e) { debugPrint('sinkron: $e'); });
  static Future<void> _sync(bool pull) async {
    if (uid.isEmpty || !loaded) return;
    final g = gen;
    syncing = true;
    lonceng.bunyi();
    var err = '';
    try {
      if (pull || server == null) { await _pull(g); Dompet.gather(); }
      await _flush(g);
      await _flushLog(g);
    } on Err catch (e) {
      if (e.code == 'gone' || g != gen) return;
      if (e.status == 401) { onKicked(L.t('Sesi sudah berakhir. Silakan masuk lagi.')); return; }
      err = e.offline ? L.t('Tidak ada koneksi') : e.message;
    } catch (e) {
      if (g != gen) return;
      debugPrint('sinkron: $e');
      err = L.t('Data dari server tidak terbaca');
    }
    if (g != gen) return;
    syncing = false;
    syncError = err;
    if (err.isEmpty) { lastSync = _ms(); _allowWipe = false; }
    persist();
    if (pull && err.isEmpty) runRecurring();
    lonceng.bunyi();
  }

  static Future<(List<Json>, Json?, int)> _ambil(int g, int after) async {
    final items = <Json>[];
    Json d;
    do {
      d = await Api.call('data?w=1&after=$after&limit=1000', 'GET');
      _cek(g);
      items.addAll(_maps(d['items']) ?? []);
      after = ji(d, 'rev', after);
    } while (d['hasMore'] == true);
    return (items, d['meta'] is Map ? Map<String, dynamic>.from(d['meta'] as Map) : null, after);
  }
  static Future<void> _pull(int g) async {
    final (items, meta, rev) = await _ambil(g, server == null || !_walletAware ? 0 : _cursor);
    apply(items, meta, rev);
  }

  /// Gabungkan perubahan dari server. Perubahan di HP ini yang belum terkirim menang.
  static void apply(List<Json> items, Json? m, int rev) {
    final first = server == null, sv = first ? <String, int>{} : server!, local = {for (final t in _both()) t.id: t};
    var touched = false;
    for (final o in items) {
      final id = js(o, 'id'), lt = local[id], known = sv[id];
      final mine = lt != null && !first && (known == null || known != lt.hash);
      if (o['deleted'] == true) {
        if (lt != null && !mine) { local.remove(id); touched = true; }
        if (!mine) sv.remove(id);
        continue;
      }
      final t = Tx.fromJson(o);
      if (t == null) continue;
      if (lt != null) {
        if (mine) continue;
        if (lt.hash != t.hash) { local[id] = t; touched = true; }
        sv[id] = t.hash;
      } else if (first || known == null) { local[id] = t; sv[id] = t.hash; touched = true; }      // selain itu: dihapus di HP ini, menunggu dikirim
    }
    if (touched) _split(local.values);
    if (m != null && hold == 0) for (final k in META) {
      final a = _maps(m[k]);
      if (a == null) continue;
      final here = canon(meta(k)), there = canon(a), sent = _metaSent[k];
      final pristine = k == 'budgets' ? here == canon(defaultBudgets()) : meta(k).isEmpty;
      if (sent == null ? pristine : sent == here) {
        if (there != here) { _setMeta(k, a); touched = true; }
        _metaSent[k] = there;
      }
    }
    server = sv;
    _cursor = rev;
    _walletAware = true;
    _mark();
    persist();
    if (touched) lonceng.bunyi();
  }
  static void _split(Iterable<Tx> all) { txs = urut(all.where((t) => !t.move)); moves = urut(all.where((t) => t.move)); }

  static (Json, List<Tx>, List<String>, Map<String, String>)? _nextBatch() {
    final all = _both(), ids = {for (final t in all) t.id}, sv = server!;
    final put = all.where((t) => t.valid && sv[t.id] != t.hash).take(150).toList();
    var gone = sv.keys.where((k) => !ids.contains(k)).toList();
    syncWarn = '';
    if (gone.length > 20 && gone.length > sv.length / 2 && !_allowWipe) {                          // jaga-jaga: salinan di HP rusak
      syncWarn = L.n(gone.length, ' penghapusan ditahan. Kalau keliru, buka Data lalu Pulihkan dari database.');
      gone = [];
    }
    if (gone.length > 500) gone = gone.sublist(0, 500);
    final m = <String, dynamic>{}, sent = <String, String>{};
    for (final k in META) {
      final c = canon(meta(k));
      if (k == 'wallets' && !_metaSent.containsKey(k) && wallets.isEmpty) continue;                // belum pernah dipakai di HP ini: jangan menimpa daftar di server
      if (c != _metaSent[k]) { m[k] = meta(k); sent[k] = c; }
    }
    if (put.isEmpty && gone.isEmpty && m.isEmpty) return null;
    // salinan lepas: isi asli boleh berubah selagi dikirim
    return (jsonDecode(jsonEncode({if (put.isNotEmpty) 'put': [for (final t in put) t.toJson()], if (gone.isNotEmpty) 'del': gone, if (m.isNotEmpty) 'meta': m})) as Json, put, gone, sent);
  }
  static Future<void> _flush(int g) async {
    for (var guard = 0; guard < 400; guard++) {
      final b = _nextBatch();
      if (b == null) return;
      await Api.call('data', 'POST', b.$1);
      _cek(g);
      for (final t in b.$2) server![t.id] = t.hash;
      for (final id in b.$3) server!.remove(id);
      _metaSent.addAll(b.$4);
      _mark();
      persist();
    }
  }
  static Future<void> _flushLog(int g) async {
    for (var guard = 0; guard < 20 && _queue.isNotEmpty; guard++) {
      final batch = _queue.take(50).toList();
      await Api.call('activity', 'POST', {'events': batch});
      _cek(g);
      _queue = _queue.sublist(batch.length);
      persist();
    }
  }
  static int get queued => _queue.length;

  /// Buang salinan di HP dan ambil ulang semuanya dari database.
  static Future<void> restore() async {
    final g = ++gen;                                  // hentikan sinkron yang sedang berjalan
    syncing = false; syncWarn = ''; syncError = '';
    try {
      final (items, m, rev) = await _ambil(g, 0);
      final all = [for (final o in items) if (o['deleted'] != true) Tx.fromJson(o)].whereType<Tx>().toList();
      _split(all);
      server = {for (final t in all) t.id: t.hash};
      _metaSent.clear();
      if (m != null) for (final k in META) { final a = _maps(m[k]); if (a != null) { _setMeta(k, a); _metaSent[k] = canon(a); } }
      _cursor = rev;
      _walletAware = true;
      lastSync = _ms();
      _mark(); persist();
      lonceng.bunyi();
      onNote(L.n(txs.length, ' transaksi dipulihkan'));
    } on Err catch (e) {
      if (e.code == 'gone' || g != gen) return;
      if (e.status == 401) { onKicked(L.t('Sesi sudah berakhir. Silakan masuk lagi.')); return; }
      onNote('!${e.offline ? L.t('Tidak ada koneksi internet') : L.t('Gagal memulihkan, coba lagi')}');
    }
  }

  /// JSON dengan urutan kunci tetap: database tidak menjaga urutan kunci, jadi teks mentah tidak bisa dibandingkan.
  static String canon(dynamic v) {
    if (v is List) return '[${v.map(canon).join(',')}]';
    if (v is Map) { final k = v.keys.map((x) => '$x').toList()..sort(); return '{${k.map((x) => '${jsonEncode(x)}:${canon(v[x])}').join(',')}}'; }
    if (v is num) return v == v.roundToDouble() && v.abs() < 9e15 ? '${v.toInt()}' : '$v';
    return jsonEncode(v);
  }

  // ── transaksi terjadwal ──
  static bool due(Json r, String today) {
    final last = js(r, 'lastRun');
    if (r['active'] != true || last == today) return false;
    final day = ji(r, 'day', 1), tgl = day == 0 ? 1 : day;
    final months = !Fmt.valid(last) ? -1 : (Fmt.year(today) - Fmt.year(last)) * 12 + Fmt.month(today) - Fmt.month(last);
    switch (js(r, 'freq')) {
      case 'daily': return true;
      case 'weekly': return Fmt.dow(today) == day % 7;                        // 7 = Minggu (situs menganggap 0 sebagai Senin)
      case 'monthly': return Fmt.day(today) == tgl;
      case 'custom': return Fmt.day(today) == tgl && (months < 0 || months >= max(1, ji(r, 'interval', 1)));
      case 'yearly': return months < 0 || months >= 11;
    }
    return false;
  }
  /// Hanya dijalankan setelah data terbaru diambil, supaya tidak dobel dengan yang sudah dijalankan di situs.
  static void runRecurring() {
    final today = Fmt.today();
    if (_recurDone == today) return;
    _recurDone = today;
    var n = 0;
    for (final r in recurring) if (due(r, today)) { runOne(r, today, true); n++; }
    if (n > 0) { changed(); onNote(L.n(n, ' transaksi terjadwal dicatat')); } else { persist(); }
  }
  static void runOne(Json r, String today, bool auto) {
    final id = auto ? 'rec_${js(r, 'id')}_$today' : uuid();                    // id tetap: dua HP di hari yang sama tidak dobel
    final t = Tx(id, r['type'] == 'income', js(r, 'desc'), js(r, 'cat'), js(r, 'icon', '💸'), ji(r, 'amount'), today, Fmt.nowTime(), 0, '', js(r, 'wallet'), '');
    if (find(t.id) == null) { txs = urut([t, ...txs]); _log('tx_add', t, 'Dari transaksi terjadwal'); }
    r['lastRun'] = today;
  }

  // ── hitungan ──
  static (int, int) sum(Iterable<Tx> l) { var i = 0, o = 0; for (final t in l) if (t.income) { i += t.amount; } else { o += t.amount; } return (i, o); }
  static List<Tx> range(String from, String to) => [for (final t in Dompet.txs()) if (t.date.compareTo(from) >= 0 && t.date.compareTo(to) <= 0) t];
  static List<int> budgetSpent() {
    final ym = Fmt.today().substring(0, 7), names = [for (final b in budgets) js(b, 'name')], s = List.filled(names.length, 0);
    for (final t in Dompet.txs()) { if (t.income || !t.date.startsWith(ym)) continue; for (var i = 0; i < s.length; i++) if (t.cat.contains(names[i])) s[i] += t.amount; }
    return s;
  }
  /// Budget dari yang paling menipis: (nomor, sisa, sisa dalam persen).
  static List<(int, int, int)> tipis() {
    final sp = budgetSpent();
    return [for (var i = 0; i < sp.length; i++) if (ji(budgets[i], 'limit') > 0) (i, ji(budgets[i], 'limit') - sp[i], ((ji(budgets[i], 'limit') - sp[i]) * 100 / ji(budgets[i], 'limit')).round())]..sort((x, y) => x.$3 - y.$3);
  }

  /// Tahun-bulan terakhir yang bisa dibuka: bulan ini, atau yang lebih depan kalau di sana sudah ada transaksi.
  static String ymAkhir() { var m = Fmt.today().substring(0, 7); for (final x in Dompet.txs()) if (x.date.compareTo('$m-99') > 0) m = x.date.substring(0, 7); return m; }
  /// Bulan paling awal yang bisa dibuka: catatan dimulai Januari 2026, lebih awal hanya kalau memang ada transaksinya.
  static String ymAwal() {
    var m = '2026-01';
    final now = Fmt.today().substring(0, 7);
    if (now.compareTo(m) < 0) m = now;
    for (final x in Dompet.txs()) if (x.date.compareTo(m) < 0 && Fmt.valid(x.date)) m = x.date.substring(0, 7);
    return m;
  }
}
