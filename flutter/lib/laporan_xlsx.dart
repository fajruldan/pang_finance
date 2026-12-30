import 'dart:convert';
import 'dart:math';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/painting.dart';

import 'cats.dart';
import 'fmt.dart';
import 'l.dart';
import 'laporan_pdf.dart';
import 'pdf.dart';
import 'store.dart';
import 'tx.dart';
import 'zip.dart';

/// Laporan Excel, sama dengan hasil export situs: lembar Rekap (ringkasan, tabel kategori, dua grafik) dan lembar Transaksi.
/// Patokannya doExportCSV() di app.js. Kalau di sana berubah, samakan di sini.
class LaporanXlsx {
  static const _HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', _MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', _REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
      _PKG = 'http://schemas.openxmlformats.org/package/2006/', _FMT = 'application/vnd.openxmlformats-officedocument.';
  static const NAVY = 0xff1a1a2e, WHITE = 0xffffffff, RED = 0xffdc2626, GREEN = 0xff15803d, GRAY = 0xff6b7280;
  static const _cad = [0xfff87171, 0xfffb923c, 0xfffacc15, 0xff34d399, 0xfff472b6, 0xff38bdf8, 0xff6366f1, 0xffa78bfa, 0xffe879f9];

  final fonts = <String, int>{'<font><color theme="1"/><family val="2"/><sz val="11"/><name val="Calibri"/></font>': 0}, fills = <String, int>{'<fill><patternFill patternType="none"/></fill>': 0, '<fill><patternFill patternType="gray125"/></fill>': 1},
      xfs = <String, int>{'<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>': 0}, kata = <String, int>{};
  int _nKata = 0;
  static int _id(Map<String, int> m, String k) => m.putIfAbsent(k, () => m.length);
  static String _hex(int c) => c.toRadixString(16).toUpperCase().padLeft(8, '0');
  static String x(String s) => s.replaceAll(RegExp(r'[\x00-\x08\x0b-\x1f]'), '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  /// Nomor gaya sel. fill 0 = tanpa warna latar, color 0 = tanpa warna huruf, num: 0 umum, 1 "0", 3 "#,##0", 9 "0%".
  int _gaya(int size, bool bold, int color, int fill, bool garis, int num, String rata, bool bungkus, int indent) {
    final f = _id(fonts, '<font>${bold ? '<b/>' : ''}${color == 0 ? '' : '<color rgb="${_hex(color)}"/>'}<sz val="$size"/><name val="Arial"/></font>'), b = fill == 0 ? 0 : _id(fills, '<fill><patternFill patternType="solid"><fgColor rgb="${_hex(fill)}"/></patternFill></fill>');
    return _id(xfs, '<xf numFmtId="$num" fontId="$f" fillId="$b" borderId="${garis ? 1 : 0}" xfId="0"${num > 0 ? ' applyNumberFormat="1"' : ''} applyFont="1"${b > 0 ? ' applyFill="1"' : ''}${garis ? ' applyBorder="1"' : ''} applyAlignment="1"><alignment horizontal="$rata" vertical="center"${bungkus ? ' wrapText="1"' : ''}${indent > 0 ? ' indent="$indent"' : ''}/></xf>');
  }
  String _t(String ref, int st, String s) { _nKata++; return '<c r="$ref" s="$st" t="s"><v>${_id(kata, s)}</v></c>'; }
  static String _n(String ref, int st, num v) => '<c r="$ref" s="$st"><v>$v</v></c>';
  static String _e(String ref, int st) => '<c r="$ref" s="$st"/>';
  static String _baris(int r, double ht) => '<row r="$r" ht="${ht == ht.roundToDouble() ? ht.toInt() : ht}" customHeight="1">';
  /// Lebar 9 dianggap lebar bawaan dan tidak ditulis, sama seperti pustaka Excel di situs.
  static String _kolom(List<int> w) => '<cols>${[for (final (i, v) in w.indexed) if (v != 9) '<col min="${i + 1}" max="${i + 1}" width="$v" customWidth="1"/>'].join()}</cols>';
  static String _buka(bool beku) => '<worksheet xmlns="$_MAIN" xmlns:r="$_REL"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0"${beku ? '><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft"/></sheetView>' : '/>'}</sheetViews><sheetFormatPr defaultRowHeight="15"/>';
  static const _HAL = '<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>';

  static Future<Uint8List> buat(List<Tx> l, String label) => LaporanXlsx()._susun(l, label);
  Future<Uint8List> _susun(List<Tx> src, String label) async {
    final i0 = {for (var k = 0; k < src.length; k++) src[k]: k}, l = src.toList()..sort((a, b) { final c = b.date.compareTo(a.date); return c != 0 ? c : i0[a]! - i0[b]!; });
    final (inc, exp) = Store.sum(l); final cats = LaporanPdf.perKategori(l);
    // gambar grafik, ditumpuk di kanan tabel dengan jarak 12 piksel
    final ht = [36.0, 18.0, 10.0, 26.0, 26.0, 26.0, 26.0, 12.0, 22.0, for (final _ in cats) 20.0], pics = <Uint8List>[], jangkar = StringBuffer(), rels = StringBuffer();
    var atas = 0;
    for (final k in [if (cats.isNotEmpty) await _donat(cats, exp), if (inc != 0 || exp != 0) await _masukKeluar(inc, exp)]) {
      pics.add(k.$1);
      var r = 0, off = atas.toDouble();
      while (true) { final rh = (r < ht.length ? ht[r] : 15) * 4 / 3; if (off < rh) break; off -= rh; r++; }
      final no = pics.length;
      jangkar.write('<xdr:oneCellAnchor editAs="oneCell"><xdr:from><xdr:col>5</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>$r</xdr:row><xdr:rowOff>${(off * 9525).round()}</xdr:rowOff></xdr:from><xdr:ext cx="${k.$2 * 9525}" cy="${k.$3 * 9525}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="$no" name="Picture $no"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r="$_REL" r:embed="rId$no" cstate="print"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>');
      rels.write('<Relationship Id="rId$no" Type="$_REL/image" Target="../media/image$no.png"/>');
      atas += k.$3 + 12;
    }
    final satu = _rekap(l.length, inc, exp, cats, label, pics.isNotEmpty), dua = _daftar(l), z = Zip();
    void put(String nama, String s) => z.tambah(nama, utf8.encode(_HEAD + s));
    const bagian = '<Override PartName="/', lembar = 'spreadsheetml.worksheet+xml"/>';
    put('[Content_Types].xml', '<Types xmlns="${_PKG}content-types"><Default Extension="png" ContentType="image/png"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${bagian}xl/workbook.xml" ContentType="${_FMT}spreadsheetml.sheet.main+xml"/>${bagian}xl/worksheets/sheet1.xml" ContentType="$_FMT$lembar${bagian}xl/worksheets/sheet2.xml" ContentType="$_FMT$lembar${bagian}xl/styles.xml" ContentType="${_FMT}spreadsheetml.styles+xml"/>${bagian}xl/sharedStrings.xml" ContentType="${_FMT}spreadsheetml.sharedStrings+xml"/>${pics.isEmpty ? '' : '${bagian}xl/drawings/drawing1.xml" ContentType="${_FMT}drawing+xml"/>'}${bagian}docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>');
    put('_rels/.rels', '<Relationships xmlns="${_PKG}relationships"><Relationship Id="rId1" Type="$_REL/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="${_PKG}relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>');
    final now = Store.iso();
    put('docProps/core.xml', '<cp:coreProperties xmlns:cp="${_PKG}metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:creator>x-dape</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">$now</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">$now</dcterms:modified></cp:coreProperties>');
    final r1 = x(L.t('Rekap')), r2 = x(L.t('Transaksi'));
    put('xl/workbook.xml', '<workbook xmlns="$_MAIN" xmlns:r="$_REL"><sheets><sheet sheetId="1" name="$r1" r:id="rId1"/><sheet sheetId="2" name="$r2" r:id="rId2"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="1">\'$r2\'!\$1:\$1</definedName></definedNames></workbook>');
    put('xl/_rels/workbook.xml.rels', '<Relationships xmlns="${_PKG}relationships"><Relationship Id="rId1" Type="$_REL/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="$_REL/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="$_REL/styles" Target="styles.xml"/><Relationship Id="rId4" Type="$_REL/sharedStrings" Target="sharedStrings.xml"/></Relationships>');
    String semua(String tag, Map<String, int> m) => '<$tag count="${m.length}">${m.keys.join()}</$tag>';
    final tepi = [for (final s in const ['left', 'right', 'top', 'bottom']) '<$s style="thin"><color rgb="FFB8BEC8"/></$s>'].join();
    put('xl/styles.xml', '<styleSheet xmlns="$_MAIN">${semua('fonts', fonts)}${semua('fills', fills)}<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>$tepi<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>${semua('cellXfs', xfs)}<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
    put('xl/sharedStrings.xml', '<sst xmlns="$_MAIN" count="$_nKata" uniqueCount="${kata.length}">${[for (final s in kata.keys) '<si><t xml:space="preserve">${x(s)}</t></si>'].join()}</sst>');
    put('xl/worksheets/sheet1.xml', satu);
    put('xl/worksheets/sheet2.xml', dua);
    if (pics.isNotEmpty) {
      put('xl/worksheets/_rels/sheet1.xml.rels', '<Relationships xmlns="${_PKG}relationships"><Relationship Id="rId1" Type="$_REL/drawing" Target="../drawings/drawing1.xml"/></Relationships>');
      put('xl/drawings/drawing1.xml', '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">$jangkar</xdr:wsDr>');
      put('xl/drawings/_rels/drawing1.xml.rels', '<Relationships xmlns="${_PKG}relationships">$rels</Relationships>');
      for (final (i, p) in pics.indexed) z.tambah('xl/media/image${i + 1}.png', p);
    }
    return z.selesai();
  }

  // ── lembar Rekap ──
  String _rekap(int n, int inc, int exp, List<MapEntry<String, int>> cats, String label, bool gambar) {
    final s = StringBuffer(_buka(false))..write(_kolom([3, 26, 18, 14, 3]))..write('<sheetData>');
    final a = _gaya(13, true, WHITE, NAVY, false, 0, 'left', false, 1), b = _gaya(9, false, GRAY, 0, false, 0, 'left', false, 1), k = Fmt.now();
    s.write('${_baris(1, 36)}${_t('B1', a, '${L.t('x-dape \u2014 Laporan Keuangan (')}$label)')}${_e('C1', a)}${_e('D1', a)}</row>');
    s.write('${_baris(2, 18)}${_t('B2', b, '${L.t('Digenerate: ')}${k.day}/${k.month}/${k.year}, ${Fmt.two(k.hour)}.${Fmt.two(k.minute)}.${Fmt.two(k.second)}')}${_e('C2', b)}${_e('D2', b)}</row>${_baris(3, 10)}</row>');
    final plus = inc - exp >= 0;
    for (final (i, (nama, v, c, bg)) in [(L.t('Pemasukan'), inc, GREEN, 0xffd1fae5), (L.t('Pengeluaran'), exp, RED, 0xfffee2e2), (L.t('Selisih'), inc - exp, plus ? GREEN : RED, plus ? 0xffd1fae5 : 0xfffee2e2), (L.t('Jml Transaksi'), n, 0xff1d4ed8, 0xffdbeafe)].indexed) {
      final r = 4 + i, g = _gaya(10, true, c, bg, true, 0, 'left', false, 1);
      s.write('${_baris(r, 26)}${_t('B$r', g, nama)}${_e('C$r', g)}${_n('D$r', _gaya(11, true, c, bg, true, i < 3 ? 3 : 1, 'right', false, 1), v)}</row>');
    }
    s.write('${_baris(8, 12)}</row>${_baris(9, 22)}');
    s.write('${_t('B9', _gaya(10, true, WHITE, 0xff374151, true, 0, 'left', false, 1), L.t('Kategori'))}${_t('C9', _gaya(10, true, WHITE, 0xff374151, true, 0, 'right', false, 1), L.t('Jumlah'))}${_t('D9', _gaya(10, true, WHITE, 0xff374151, true, 0, 'center', false, 0), '%')}</row>');
    for (final (i, e) in cats.indexed) {
      final r = 10 + i, bg = i.isEven ? 0xfff9fafb : WHITE;
      s.write('${_baris(r, 20)}${_t('B$r', _gaya(10, false, 0, bg, true, 0, 'left', false, 1), Cats.full(e.key))}${_n('C$r', _gaya(10, true, RED, bg, true, 3, 'right', false, 1), e.value)}${_n('D$r', _gaya(10, false, 0, bg, true, 9, 'center', false, 0), exp > 0 ? e.value / exp : 0)}</row>');
    }
    s.write('</sheetData><mergeCells count="6"><mergeCell ref="B1:D1"/><mergeCell ref="B2:D2"/>${[for (var r = 4; r < 8; r++) '<mergeCell ref="B$r:C$r"/>'].join()}</mergeCells>$_HAL${gambar ? '<drawing r:id="rId1"/>' : ''}</worksheet>');
    return s.toString();
  }

  // ── lembar Transaksi ──
  static const _KAT = 30;
  String _daftar(List<Tx> l) {
    final lebar = l.fold(0.0, (a, t) => max(a, _w(t.desc))), dw = min(60, max(38, (lebar / 7).ceil() + 5));          // kolom Keterangan mengikuti isi, 38 sampai 60
    final s = StringBuffer(_buka(true))..write(_kolom([14, 9, 15, dw, _KAT, 18]))..write('<sheetData>')..write(_baris(1, 28)), h = _gaya(11, true, WHITE, NAVY, true, 0, 'center', false, 0);
    for (final (i, n) in const ['Tanggal', 'Waktu', 'Tipe', 'Keterangan', 'Kategori', 'Jumlah'].indexed) s.write(_t('${'ABCDEF'[i]}1', h, L.t(n)));
    s.write('</row>');
    for (final (i, t) in l.indexed) {
      const ink = 0xff1a1a1a;
      final r = i + 2, bg = i.isEven ? 0xfff8f9fa : WHITE, c = t.income ? GREEN : RED, mid = _gaya(10, false, ink, bg, true, 0, 'center', false, 0), txt = _gaya(10, false, ink, bg, true, 0, 'left', true, 1);
      s.write('${_baris(r, min(409, max(20, max(_nBaris(t.desc, dw), _nBaris(t.cat, _KAT)) * 13.5 + 8)))}${_t('A$r', mid, t.date)}${_t('B$r', mid, t.time)}${_t('C$r', _gaya(10, true, c, bg, true, 0, 'center', false, 0), t.income ? L.t('Pemasukan') : L.t('Pengeluaran'))}${_t('D$r', txt, L.title(t.desc))}${_t('E$r', txt, Cats.full(t.cat))}${_n('F$r', _gaya(10, true, c, bg, true, 3, 'right', false, 1), t.amount)}</row>');
    }
    s.write('</sheetData>$_HAL</worksheet>');
    return s.toString();
  }
  /// Lebar teks Arial 10pt dalam piksel.
  static double _w(String s) => Pdf.arial(s, false) * 13.333;
  /// Jumlah baris setelah dibungkus; tinggi baris ditulis langsung karena Excel di HP tidak selalu menyesuaikannya.
  static int _nBaris(String s, int huruf) {
    final maks = (huruf * 7 - 16) * .95;
    var n = 0;
    for (final par in s.split('\n')) {
      var x = 0.0;
      n++;
      for (final m in RegExp(r'[^\s-]*[\s-]|[^\s-]+').allMatches(par)) {                         // spasi atau tanda hubung ikut kata sebelumnya
        final k = m[0]!, penuh = _w(k), isi = k.trimRight().length < k.length ? _w(k.substring(0, k.length - 1)) : penuh;
        if (x > 0 && x + isi > maks) { n++; x = 0; }
        if (isi > maks) { final lagi = (isi / maks).ceil() - 1; n += lagi; x = isi - lagi * maks; } else { x += penuh; }
      }
    }
    return n;
  }

  // ── grafik, digambar 3 kali lebih besar supaya tetap tajam ──
  static String _pct(int v, int tot) { final p = tot > 0 ? v * 100 / tot : 0; return p > 0 && p < 1 ? '<1%' : '${p.round()}%'; }
  static String _polos(String c) { final m = RegExp(r'[\p{L}\p{N}]', unicode: true).firstMatch(c); return m == null ? L.t('Lainnya') : c.substring(m.start); }
  static TextPainter _tp(String s, double size, bool bold, int color) => TextPainter(text: TextSpan(text: s, style: TextStyle(fontFamily: bold ? 'J8' : 'J5', fontSize: size, color: Color(color))), textDirection: TextDirection.ltr, maxLines: 1)..layout();
  /// rata: 0 kiri, 1 tengah, 2 kanan; y = tengah huruf.
  static void _tulis(Canvas c, String s, double x, double y, double size, bool bold, int color, int rata) { final p = _tp(s, size, bold, color); p.paint(c, Offset(x - p.width * rata / 2, y - p.height / 2)); }
  static String _muat(String s, double size, double maks) { if (_tp(s, size, false, NAVY).width <= maks) return s; while (s.length > 1 && _tp('$s\u2026', size, false, NAVY).width > maks) s = s.substring(0, s.length - 1); return '$s\u2026'; }
  static Future<(Uint8List, int, int)> _kartu(int w, int h, String judul, void Function(Canvas c) isi) async {
    final r = ui.PictureRecorder(), c = Canvas(r)..scale(3);
    c.drawRect(Rect.fromLTWH(0, 0, w.toDouble(), h.toDouble()), Paint()..color = const Color(WHITE));
    c.drawRect(Rect.fromLTWH(.5, .5, w - 1, h - 1), Paint()..style = PaintingStyle.stroke..color = const Color(0xffe5e7eb));
    _tulis(c, judul, 20, 26, 15, true, NAVY, 0);
    isi(c);
    final g = await r.endRecording().toImage(w * 3, h * 3), b = await g.toByteData(format: ui.ImageByteFormat.png);
    g.dispose();
    return (b!.buffer.asUint8List(b.offsetInBytes, b.lengthInBytes), w, h);
  }
  /// Donat pengeluaran dan daftar kategori. Lebih dari 9 kategori: sisanya digabung.
  static Future<(Uint8List, int, int)> _donat(List<MapEntry<String, int>> cats, int total) {
    final n = min(9, cats.length), nama = List.filled(n, ''), v = List.filled(n, 0), col = List.filled(n, 0);
    for (final (i, e) in cats.indexed) { final k = min(i, n - 1); v[k] += e.value; nama[k] = _polos(Cats.full(e.key)); col[k] = Cats.known(e.key) != 0 ? Cats.known(e.key) : _cad[i % _cad.length]; }
    if (cats.length > 9) { nama[8] = '${cats.length - 8}${L.t(' kategori lain')}'; col[8] = 0xff9ca3af; }
    const rh = 28.0, W = 620; final H = max(270, 66 + n * 28 + 12);
    return _kartu(W, H, L.t('Pengeluaran per Kategori'), (c) {
      final o = Offset(136, 44 + (H - 56) / 2), besar = Rect.fromCircle(center: o, radius: 100), kecil = Rect.fromCircle(center: o, radius: 64);
      var a = -pi / 2;
      for (var i = 0; i < n; i++) {
        final sw = v[i] / (total < 1 ? 1 : total) * 2 * pi;
        if (n == 1) { c.drawCircle(o, 82, Paint()..style = PaintingStyle.stroke..strokeWidth = 36..color = Color(col[i])); break; }
        final q = Path()..arcTo(besar, a, sw, true)..arcTo(kecil, a + sw, -sw, false)..close();
        c.drawPath(q, Paint()..color = Color(col[i]));
        c.drawPath(q, Paint()..style = PaintingStyle.stroke..strokeWidth = 2..color = const Color(WHITE));
        a += sw;
      }
      _tulis(c, 'Total', o.dx, o.dy - 12, 12, false, GRAY, 1);
      _tulis(c, Fmt.signed(total), o.dx, o.dy + 8, total >= 1000000000 ? 12 : 15, true, NAVY, 1);
      for (var i = 0; i < n; i++) {
        final y = o.dy - (n - 1) * rh / 2 + i * rh;
        if (i > 0) c.drawLine(Offset(270, y - rh / 2), Offset(W - 20, y - rh / 2), Paint()..color = const Color(0xfff1f3f5));
        c.drawCircle(Offset(278, y), 6, Paint()..color = Color(col[i]));
        _tulis(c, _muat(nama[i], 13, 150), 294, y, 13, false, 0xff1f2937, 0);
        _tulis(c, _pct(v[i], total), 488, y, 13, false, GRAY, 2);
        _tulis(c, Fmt.signed(v[i]), W - 20, y, 13, true, 0xff1f2937, 2);
      }
    });
  }
  /// Dua batang mendatar dengan skala yang sama.
  static Future<(Uint8List, int, int)> _masukKeluar(int inc, int exp) => _kartu(620, 172, L.t('Pemasukan dan Pengeluaran'), (c) {
    const X = 124.0, W = 620 - X - 150; final maks = max(1, max(inc, exp));
    for (final (i, v) in [inc, exp].indexed) {
      final y = 66.0 + i * 36, len = v > 0 ? max(3.0, v / maks * W) : 0.0, r = Radius.circular(min(4, len));
      _tulis(c, i == 0 ? L.t('Pemasukan') : L.t('Pengeluaran'), 20, y, 13, false, 0xff1f2937, 0);
      c.drawRRect(RRect.fromLTRBAndCorners(X, y - 11, X + len, y + 11, topRight: r, bottomRight: r), Paint()..color = Color(i == 0 ? 0xff16a34a : RED));
      _tulis(c, Fmt.signed(v), X + len + 8, y, 13, true, 0xff1f2937, 0);
    }
    c.drawLine(const Offset(X - .5, 50), const Offset(X - .5, 118), Paint()..color = const Color(0xff9ca3af));
    _tulis(c, L.t('Selisih'), 20, 144, 13, false, GRAY, 0);
    _tulis(c, Fmt.signed(inc - exp), X, 144, 13, true, inc - exp >= 0 ? GREEN : RED, 0);
  });
}
