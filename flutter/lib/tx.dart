import 'dompet.dart';
import 'cats.dart';
import 'fmt.dart';
import 'l.dart';

typedef Json = Map<String, dynamic>;
int ji(Json o, String k, [int d = 0]) { final v = o[k]; return v is num ? v.toInt() : v is String ? num.tryParse(v)?.toInt() ?? d : d; }
String js(Json o, String k, [String d = '']) { final v = o[k]; return v == null ? d : v is String ? v : '$v'; }

/// Satu transaksi. Tidak pernah diubah di tempat: mengedit berarti membuat objek baru dengan id yang sama.
class Tx {
  static const DESC = 1000;            // batas huruf keterangan; sama dengan api/data.js dan app.js di situs
  final String id, desc, cat, icon, date, time, svc;
  final String wallet, to;             // dompet yang dipakai (kosong = dompet utama); to terisi = pindah uang dari wallet ke to
  final bool income;
  final int amount, km;
  bool synced = false;
  int _hash = 0;

  Tx._(this.id, this.income, this.desc, this.cat, this.icon, this.amount, this.date, this.time, this.km, this.svc, this.wallet, this.to);
  factory Tx(String id, bool income, String desc, String cat, String icon, int amount, String date, String time, int km, String svc, [String wallet = '', String to = '']) {
    final t = clip(to, 40);
    return Tx._(clip(id, 64), income, clip(desc, DESC), clip(cat, 60), clip(icon, 16), amount, date, time.length >= 5 && time[2] == ':' ? time.substring(0, 5) : '',
        km > 0 && km <= 9999999 ? km : 0, clip(svc, 40), t.isEmpty && wallet == Dompet.MAIN ? '' : clip(wallet, 40), t);
  }
  static String clip(String s, int n) { s = s.replaceAll('\u0000', ''); return s.length > n ? s.substring(0, n) : s; }

  static Tx? fromJson(Json o) {
    final d = js(o, 'date');
    if (!Fmt.valid(d)) return null;
    final v = o['amount'], a = v is num ? v : num.tryParse('$v') ?? 0;
    return Tx(js(o, 'id'), o['type'] == 'income', js(o, 'desc'), js(o, 'cat'), js(o, 'icon'), a.round(), d, js(o, 'time'), ji(o, 'km'), js(o, 'svc'), js(o, 'wallet'), o['type'] == 'transfer' ? js(o, 'wallet2') : '');
  }
  Json toJson() => {'id': id, 'type': move ? 'transfer' : income ? 'income' : 'expense', 'desc': desc, 'cat': cat, 'icon': icon, 'amount': amount, 'date': date, 'time': time, 'km': km, 'svc': svc, 'wallet': wallet, if (move) 'wallet2': to};

  /// Sidik isi transaksi, untuk mengetahui apakah sudah sama dengan yang ada di server.
  int get hash {
    if (_hash == 0) {
      const p = '\u0001';
      var s = '$id$p$income$p$desc$p$cat$p$icon$p$amount$p$date$p$time$p$km$p$svc';
      if (wallet.isNotEmpty || to.isNotEmpty) s += '$p$wallet$p$to';
      var h = 0xcbf29ce484222325;
      for (final c in s.codeUnits) { h ^= c; h *= 0x100000001b3; }
      _hash = h == 0 ? 1 : h;
    }
    return _hash;
  }

  /// Salinan yang sama persis, hanya dompetnya diganti.
  Tx di(String w) => Tx(id, income, desc, cat, icon, amount, date, time, km, svc, w, '');
  bool get move => to.isNotEmpty;
  bool get valid => id.isNotEmpty && amount >= 0 && amount <= 10000000000000 && Fmt.valid(date);
  int get signed => income ? amount : -amount;

  /// Baris pertama keterangan, jadi judul di daftar.
  String get title { final i = desc.indexOf('\n'); return i < 0 ? desc : desc.substring(0, i).trim(); }
  /// Baris sisanya disambung koma: "1. kartu 3, 2. kartu x".
  String get items { final i = desc.indexOf('\n'); return i < 0 ? '' : desc.substring(i + 1).trim().replaceAll(RegExp(r'\s*\n\s*'), ', '); }

  bool matches(String q) => desc.toLowerCase().contains(q) || cat.toLowerCase().contains(q) || L.en && '${Cats.say(cat)} ${L.t(svc)}'.toLowerCase().contains(q) || svc.toLowerCase().contains(q)
      || Dompet.on && wallet.isNotEmpty && Dompet.name(wallet).toLowerCase().contains(q) || q.length > 2 && '$amount'.contains(q.replaceAll('.', '').replaceAll(',', ''));
}
