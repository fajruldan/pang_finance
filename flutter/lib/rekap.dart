import 'package:flutter/material.dart';

import 'cats.dart';
import 'dompet.dart';
import 'fmt.dart';
import 'grafik.dart';
import 'inti.dart';
import 'l.dart';
import 'laporan.dart';
import 'riwayat.dart';
import 'store.dart';
import 'transaksi.dart';
import 'tx.dart';
import 'ui.dart';

class Rekap extends StatefulWidget {
  const Rekap();
  @override State<Rekap> createState() => _RekapState();
}
class _RekapState extends State<Rekap> {
  static int mode = 1, off = 0;                     // 0 = 7 hari, 1 = bulan, 2 = tahun; off = mundur berapa periode
  static (String, String) _rentang(int off) {
    final t = Fmt.today();
    if (mode == 0) return (Fmt.plus(t, off * 7 - 6), Fmt.plus(t, off * 7));
    if (mode == 1) { final m = Fmt.ymPlus(t.substring(0, 7), off); return ('$m-01', Fmt.ymLast(m)); }
    final y = Fmt.year(t) + off;
    return ('$y-01-01', '$y-12-31');
  }
  static String _nama((String, String) s) => mode == 1 ? Fmt.ymLabel(s.$1.substring(0, 7)) : mode == 2 ? s.$1.substring(0, 4) : '${Fmt.day(s.$1)} ${Fmt.bln[Fmt.month(s.$1)]} – ${Fmt.tgl(s.$2)}';
  /// Tahun yang punya transaksi, terbaru dulu (dan tidak lewat dari tahun ini).
  static List<int> _tahun() { final now = Fmt.year(Fmt.today()); return {for (final x in Dompet.txs()) if (Fmt.year(x.date) <= now) Fmt.year(x.date)}.toList()..sort((a, b) => b - a); }
  /// Geseran setelah tombol panah ditekan; di mode Tahun, tahun kosong dilompati. off = tidak bisa digeser lagi.
  static int _geser(int arah) {
    if (mode != 2) return arah > 0 && off == 0 || arah < 0 && _rentang(off - 1).$2.compareTo(Store.ymAwal()) < 0 ? off : off + arah;
    final now = Fmt.year(Fmt.today()), at = now + off;
    var best = at;
    for (final y in _tahun()) if (arah > 0 ? y > at && (best == at || y < best) : y < at && (best == at || y > best)) best = y;
    return best == at && arah > 0 ? 0 : best - now;
  }
  Future<void> _pilih() async {
    final t = Fmt.today(), now = Fmt.year(t), awal = Dompet.txs().fold(t, (a, x) => x.date.compareTo(a) < 0 ? x.date : a), l = <int>[];
    if (mode == 2) { l.addAll([for (final y in _tahun()) y - now]); if (l.isEmpty) l.add(0); }
    else {
      var n = mode == 1 ? (now - Fmt.year(awal)) * 12 + Fmt.month(t) - Fmt.month(awal) : (Fmt.epoch(t) - Fmt.epoch(awal)) ~/ 7;
      n = n.clamp(11, mode == 0 ? 52 : 240);
      if (n < -off) n = -off;
      for (var i = 0; i <= n && (i <= -off || _rentang(-i).$2.compareTo(Store.ymAwal()) >= 0); i++) l.add(-i);
    }
    final i = await pilihSatu(mode == 2 ? L.t('Pilih tahun') : mode == 1 ? L.t('Pilih bulan') : L.t('Pilih 7 hari'), [for (final o in l) _nama(_rentang(o))], l.indexOf(off));
    if (i != null && mounted) setState(() => off = l[i]);
  }
  static String _rp(int n, bool hide) => hide ? 'Rp ••••••' : Fmt.rp(n);

  /// Ke mana uang pergi, atau dari mana uang masuk: satu baris batang per kategori.
  List<Widget> _ke(List<Tx> l, bool income, int total, bool hide, String ym) {
    final m = <String, int>{};
    for (final t in l) if (t.income == income) m[t.cat] = (m[t.cat] ?? 0) + t.amount;
    if (m.isEmpty) return const [];
    final k = m.entries.toList()..sort((a, b) => b.value - a.value);
    return [Padding(padding: const EdgeInsets.only(top: 20, bottom: 4), child: txt(income ? L.t('Dari mana uang masuk') : L.t('Ke mana uang pergi'), 19, w.text, 8)),
      for (final e in k) Tap(on: () { Riwayat.hanya(Cats.say(e.key), mode == 1 ? ym : ''); Inti.tab(1); }, child: Container(constraints: const BoxConstraints(minHeight: 44), child: Row(children: [catBadge(e.key, 30), gx(10), SizedBox(width: 92, child: fit(Cats.brief(e.key), 15, w.text, 7)), gx(8), Expanded(child: Isi(e.value / k.first.value, catHue(e.key), 14)), gx(10),
        SizedBox(width: 100, child: Column(crossAxisAlignment: CrossAxisAlignment.end, children: [fit(_rp(e.value, hide), 15, w.text, 8, at: Alignment.centerRight), txt('${e.value * 200 < total ? '<1' : '${(e.value * 100 / (total < 1 ? 1 : total)).round()}'}%', 12.5, w.sub, 5)]))])))];
  }

  @override Widget build(BuildContext c) {
    Pantau.on(c);
    final s = _rentang(off), hide = Store.flag('hide'), l = Store.range(s.$1, s.$2); final (a, b) = Store.sum(l); final sb = _rentang(off - 1), lalu = Store.sum(Store.range(sb.$1, sb.$2)).$2, sisa = a - b, today = Fmt.today();
    Widget angka(String n, String v, Color k, bool kanan) => Expanded(child: Column(crossAxisAlignment: kanan ? CrossAxisAlignment.end : CrossAxisAlignment.start, children: [txt(n, 14, w.sub, 5), fit(v, 19, k, 9, at: kanan ? Alignment.centerRight : Alignment.centerLeft)]));
    Widget? banding;
    if (lalu > 0 && b > 0) {
      final d = ((b - lalu) * 100 / lalu).round(), p = mode == 0 ? L.t('7 hari sebelumnya') : mode == 1 ? Fmt.bulan[Fmt.month(sb.$1)] : sb.$1.substring(0, 4);
      final t = d == 0 ? '${L.t('Pengeluaran sama dengan ')}$p' : '${L.t('Pengeluaran ')}${d > 0 ? L.t('naik ') : L.t('turun ')}${d.abs()}${L.t('% dibanding ')}$p${off == 0 && mode > 0 ? L.t(' (periode ini belum selesai)') : ''}';
      banding = Padding(padding: const EdgeInsets.only(top: 12), child: Row(children: [ikon(d > 0 ? 'arrow-up' : 'arrow-down', d > 0 ? w.red : w.green, 17), gx(8), Expanded(child: baris(t, 14, w.text, 7))]));
    }
    final n = mode == 2 ? 12 : Fmt.epoch(s.$2) - Fmt.epoch(s.$1) + 1, z = Fmt.epoch(s.$1), ha = List.filled(n, 0), hb = List.filled(n, 0);
    for (final x in l) (x.income ? ha : hb)[mode == 2 ? Fmt.month(x.date) - 1 : Fmt.epoch(x.date) - z] += x.amount;
    final hari = [for (var i = 0; i < n; i++) mode == 2 ? '' : Fmt.fromEpoch(z + i)];
    var top = 0, at = -1;
    for (var i = 0; i < n; i++) { if (hb[i] > hb[top]) top = i; if (mode == 2 ? s.$1.substring(0, 4) == today.substring(0, 4) && i == Fmt.month(today) - 1 : hari[i] == today) at = i; }
    final kunci = '$mode/$off';
    return Halaman([
      judul(c, L.t('Rekap'), sub: false, kanan: Tap(label: '${L.t('Pilih periode, sekarang ')}${_nama(s)}', on: _pilih, child: Container(height: 46, padding: const EdgeInsets.fromLTRB(16, 0, 12, 0), decoration: kotak(w.raised, 23), child: Row(children: [txt(_nama(s), 15, w.text, 7), gx(4), ikon('chevron-down', w.text, 19, 2.6)])))),
      gy(10),
      Container(padding: const EdgeInsets.all(3), decoration: kotak(w.raised, 24), child: Row(children: [
        ikonBtn('back', _geser(-1) != off ? w.text : w.off, L.t('Sebelumnya'), () => setState(() => off = _geser(-1)), kotakan: 42, tebal: 2.6),
        Expanded(child: segmen([L.t('7 hari'), L.t('Bulan'), L.t('Tahun')], mode, (i) => setState(() { mode = i; off = 0; }), tinggi: 42, tepi: 0)),
        ikonBtn('chevron-right', off < 0 ? w.text : w.off, L.t('Berikutnya'), () { if (off < 0) setState(() => off = _geser(1)); }, kotakan: 42, tebal: 2.6)])),
      gy(12),
      Container(padding: const EdgeInsets.fromLTRB(18, 16, 18, 16), decoration: kotak(w.box, 30), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [txt(L.c('Recap', 'Uang masuk'), 16, w.text, 7), gy(1), fit(_rp(a, hide), 30, w.green, 9), gy(10), Bagi(a, b, key: ValueKey('b$kunci')), gy(10),
        Row(children: [angka(L.c('Recap', 'Keluar'), _rp(b, hide), w.red, false), gx(12), angka(sisa < 0 ? L.t('Kurang') : L.t('Sisa'), _rp(sisa.abs(), hide), sisa < 0 ? w.red : w.link, true)]), if (banding != null) banding])),
      if (l.isEmpty) hampa('m-rekap', L.t('Belum ada data'), L.t('Tidak ada transaksi pada periode ini.')) else ...[
        ..._ke(l, false, b, hide, s.$1.substring(0, 7)),
        if (b > 0) ...[
          gy(20),
          Row(children: [Expanded(child: fit(mode == 2 ? L.t('Keluar per bulan') : L.t('Keluar per hari'), 19, w.text, 8)), gx(10), Flexible(child: fit('${L.t('Tertinggi ')}${mode == 2 ? Fmt.bln[top + 1] : '${Fmt.day(hari[top])} ${Fmt.bln[Fmt.month(hari[top])]}'}, ${_rp(hb[top], hide)}', 14, w.sub, 5, at: Alignment.centerRight))]),
          gy(10),
          Harian(hb, [for (var i = 0; i < n; i++) mode == 2 ? Fmt.bln[i + 1] : mode == 0 ? Fmt.hr[Fmt.dow(hari[i])] : i == 0 ? '1 ${Fmt.bln[Fmt.month(hari[i])]}' : i % 7 == 0 ? '${i + 1}' : ''], at, mode == 2 ? '' : L.t('Hari ini'), key: ValueKey('h$kunci')),
        ],
        ..._ke(l, true, a, hide, s.$1.substring(0, 7)),
        gy(24),
        txt(mode == 2 ? '${L.t('Tren per bulan — ')}${s.$1.substring(0, 4)}' : mode == 1 ? '${L.t('Tren harian — ')}${Fmt.bulan[Fmt.month(s.$1)]}' : L.t('Tren harian'), 19, w.text, 8), gy(12),
        Tren(ha, hb, [for (var i = 0; i < n; i++) mode == 2 ? Fmt.bln[i + 1] : '${Fmt.hr[Fmt.dow(hari[i])]}/${Fmt.day(hari[i])}'], [for (var i = 0; i < n; i++) mode == 2 ? '${Fmt.bulan[i + 1]} ${s.$1.substring(0, 4)}' : '${Fmt.hariNama[Fmt.dow(hari[i])]}, ${Fmt.tgl(hari[i])}'], key: ValueKey('t$kunci')),
        gy(18),
        btn(L.t('Buat laporan PDF atau Excel'), false, () => Inti.buka(const LayarLaporan())),
      ],
    ]);
  }
}
