import 'dart:io';

import 'package:flutter/material.dart';
import 'package:open_filex/open_filex.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';

import 'dompet.dart';
import 'fmt.dart';
import 'inti.dart';
import 'kabar.dart';
import 'l.dart';
import 'laporan_pdf.dart';
import 'laporan_xlsx.dart';
import 'store.dart';
import 'ui.dart';

const _periode = ['Bulan Ini', 'Bulan Lalu', '2 Minggu Terakhir', '3 Bulan Terakhir', '1 Tahun Terakhir', 'Semua Data'], _pendek = ['Bulan-Ini', 'Bulan-Lalu', '2-Minggu', '3-Bulan', '1-Tahun', 'Semua'];
(String, String) rentangLaporan(int i) {
  final t = Fmt.today(), ym = t.substring(0, 7);
  if (i == 0) return ('$ym-01', t);
  if (i == 1) { final m = Fmt.ymPlus(ym, -1); return ('$m-01', Fmt.ymLast(m)); }
  if (i == 2) return (Fmt.plus(t, -13), t);
  if (i == 5) { final l = [for (final x in Dompet.txs()) x.date]..sort(); return l.isEmpty ? (t, t) : (l.first, l.last); }
  final m = Fmt.ymPlus(ym, i == 3 ? -3 : -12), a = Fmt.day(t), b = Fmt.day(Fmt.ymLast(m)), dari = Fmt.plus('$m-${Fmt.two(a < b ? a : b)}', 1), awal = '${Store.ymAwal()}-01';
  return (dari.compareTo(awal) < 0 ? awal : dari, t);
}

class LayarLaporan extends StatelessWidget {
  const LayarLaporan();
  Future<void> _hapus() async {
    final n = Store.txs.length;
    if (n == 0) return pesan(L.t('Tidak ada transaksi untuk dihapus'), true);
    if (await yakin(L.t('Hapus semua transaksi?'), L.n(n, ' transaksi akan dihapus dari HP ini dan dari database, jadi hilang di semua perangkat. Buat laporan Excel dulu kalau masih diperlukan.\n\nBudget, tabungan, dan jadwal tidak ikut terhapus.'), L.t('Lanjutkan'), merah: true) && await yakin(L.t('Benar-benar hapus?'), L.t('Tindakan ini tidak bisa dibatalkan.'), L.t('Hapus'), merah: true, tunggu: 3)) { Store.wipe(); pesan(L.n(n, ' transaksi dihapus')); }
  }
  @override Widget build(BuildContext c) {
    Pantau.on(c);
    final p = Store.pending(), s = Store.syncing ? L.t('Menyinkronkan...') : Store.syncError.isNotEmpty ? Store.syncError : L.n(Store.txs.length, ' transaksi') + (Store.lastSync > 0 ? L.t(', sinkron ') + Fmt.waktu(Store.lastSync) : '');
    return Halaman([
      judul(c, L.t('Laporan & data')),
      bagian(L.t('Buat laporan')),
      butir('file-text', L.t('Export PDF'), L.t('Ringkasan, grafik, dan daftar transaksi'), () => bukaLembar((c) => const _Buat(true))),
      butir('file-spreadsheet', L.t('Export Excel'), L.t('Rekap, grafik, dan daftar transaksi'), () => bukaLembar((c) => const _Buat(false))),
      if (Dompet.note().isNotEmpty) Padding(padding: const EdgeInsets.fromLTRB(4, 10, 4, 0), child: baris(Dompet.note() + L.t(' Nyalakan dompet lain kalau ingin ikut masuk laporan.'), 14, w.sub)),
      bagian('Database'),
      butir('refresh-cw', L.t('Sinkronkan sekarang'), s + (p > 0 && !Store.syncing ? '. ${L.n(p, ' perubahan menunggu dikirim')}' : ''), Inti.tarik),
      if (Store.syncWarn.isNotEmpty) Container(margin: const EdgeInsets.only(top: 8), padding: const EdgeInsets.fromLTRB(14, 13, 14, 13), decoration: kotak(w.amberBg, 16), child: baris(Store.syncWarn, 15, w.amber, 7)),
      butir('cloud-download', L.t('Pulihkan dari database'), L.t('Ganti isi HP ini dengan data di database'), () async { if (await yakin(L.t('Pulihkan dari database?'), L.t('Isi di HP ini diganti dengan data di database. Perubahan yang belum terkirim akan hilang.'), L.t('Pulihkan'), merah: true)) { sibuk(L.t('Mengambil data...')); await Store.restore(); } }),
      bagian(L.t('Zona berbahaya')), gy(8), bahaya(L.t('Hapus semua transaksi'), _hapus),
    ]);
  }
}
class _Buat extends StatefulWidget { final bool pdf; const _Buat(this.pdf); @override State<_Buat> createState() => _BuatState(); }
class _BuatState extends State<_Buat> {
  static int per = 0;
  bool daftar = true, ringkas = true;
  Widget _pilihan(String j, String s, bool on, VoidCallback f) => Padding(padding: const EdgeInsets.only(top: 8), child: Tap(on: f, child: Container(padding: const EdgeInsets.fromLTRB(16, 13, 14, 13), decoration: kotak(w.surface, 16), child: Row(children: [Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [txt(j, 15, w.text, 7), gy(4), txt(s, 14, w.sub, 5)])), gx(10), Sakelar(on, f, j)]))));
  @override Widget build(BuildContext c) => Lembar(widget.pdf ? L.t('Export PDF') : L.t('Export Excel'), [
    if (widget.pdf) ...[_pilihan(L.t('Daftar transaksi'), L.t('Semua transaksi pada periode ini'), daftar, () => setState(() => daftar = !daftar)), _pilihan(L.t('Ringkasan'), L.t('Total, grafik, dan pengeluaran per kategori'), ringkas, () => setState(() => ringkas = !ringkas))],
    label(L.t('Periode')), pilih('calendar', L.t(_periode[per]), () async { final i = await pilihSatu(L.t('Periode'), L.all(_periode), per); if (i != null && mounted) setState(() => per = i); }),
  ], kaki: btn(widget.pdf ? L.t('Buat PDF') : L.t('Buat Excel'), true, () {
    if (widget.pdf && !daftar && !ringkas) return pesan(L.t('Pilih minimal satu isi laporan'), true);
    final s = rentangLaporan(per);
    if (Store.range(s.$1, s.$2).isEmpty) return pesan(L.t('Tidak ada transaksi pada periode ini'), true);
    Navigator.of(c).pop();
    _buat(widget.pdf, s, L.t(_periode[per]), L.t(_pendek[per]), ringkas, daftar);
  }));
}
/// Dari Beranda: pilih bulan, lalu laporannya langsung dibuat.
Future<void> rekapCepat(bool pdf) async {
  final l = Dompet.txs();
  if (l.isEmpty) return pesan(L.t('Belum ada transaksi untuk direkap'), true);
  List<String> unik(int n) => {for (final x in l) x.date.substring(0, n)}.toList()..sort((a, b) => b.compareTo(a));
  final s = rentangLaporan(5), o = [for (final m in unik(7)) ('$m-01', Fmt.ymLast(m), Fmt.ymLabel(m)), for (final y in unik(4)) ('$y-01-01', '$y-12-31', L.t('Tahun ') + y), (s.$1, s.$2, L.t('Semua waktu'))];
  final i = await pilihSatu(pdf ? L.t('Rekap PDF') : L.t('Rekap Excel'), [for (final x in o) x.$3], -1);
  if (i != null) await _buat(pdf, (o[i].$1, o[i].$2), o[i].$3, o[i].$3.replaceAll(' ', '-'), true, true);
}
Future<void> _buat(bool pdf, (String, String) s, String label, String bagian, bool ringkas, bool daftar) async {
  final l = Store.range(s.$1, s.$2), g = Store.gen;
  sibuk(L.t('Menyiapkan laporan...'));
  await Future<void>.delayed(const Duration(milliseconds: 60));          // pesannya sempat tampil dulu
  final nama = '${pdf ? L.t('xdape-laporan-') : 'xdape-'}$bagian-${Fmt.today()}${pdf ? '.pdf' : '.xlsx'}';
  File f;
  try {
    // di iPhone terlihat di aplikasi File, folder x-dape
    f = File('${(await getApplicationDocumentsDirectory()).path}/$nama');
    await f.writeAsBytes(pdf ? LaporanPdf.buat(l, label, s.$1, s.$2, Store.user, ringkas, daftar) : await LaporanXlsx.buat(l, label), flush: true);
  } catch (e) { debugPrint('laporan: $e'); return pesan(L.t('Laporan gagal dibuat, coba lagi'), true); }
  if (g != Store.gen) return;
  Kabar.laporan(f.path, label, l.length);
  await bukaLembar((c) => Lembar(L.t('Laporan siap'), [baris(nama, 14.5, w.sub)], kaki: duaTombol(btn(L.t('Bagikan'), false, () {
    final k = c.findRenderObject() as RenderBox?;                          // iPad menampilkan menu bagikan di dekat tombolnya
    SharePlus.instance.share(ShareParams(files: [XFile(f.path)], sharePositionOrigin: k == null ? null : k.localToGlobal(Offset.zero) & const Size(200, 60)));
  }), btn(L.t('Buka'), true, () async { Navigator.of(c).pop(); final r = await OpenFilex.open(f.path); if (r.type != ResultType.done) pesan(L.t('Belum ada aplikasi untuk membuka file ini'), true); }))));
}
