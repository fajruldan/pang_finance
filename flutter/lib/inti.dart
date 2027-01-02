import 'dart:async';

import 'package:flutter/cupertino.dart' show CupertinoPageRoute;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'air.dart';
import 'api.dart';
import 'beranda.dart';
import 'foto.dart';
import 'kabar.dart';
import 'l.dart';
import 'lain.dart';
import 'masuk.dart';
import 'rekap.dart';
import 'riwayat.dart';
import 'store.dart';
import 'tema.dart';
import 'transaksi.dart';
import 'tx.dart';
import 'ui.dart';

/// Pengatur aplikasi: masuk dan keluar, tab, halaman, menu bawah, dan jadwal sinkron.
class Inti extends StatefulWidget {
  const Inti();
  static _IntiState? _s;
  static final tanpaMenu = ValueNotifier(false);
  static void tab(int i) => _s?._tab(i);
  static void buka(Widget h) => _s?._buka(h);
  static Future<void> tarik({bool paksa = false}) async => _s?._tarik(paksa);
  static void gantiTema() { pasangTema(); Store.lonceng.bunyi(); }
  static Future<void> sudahMasuk(Json u) async => _s?._sudahMasuk(u);
  static void logout() => _s?._logout();
  static void akunHilang() => _s?._akunHilang();
  @override State<Inti> createState() => _IntiState();
}
class _IntiState extends State<Inti> with WidgetsBindingObserver {
  static const _ikon = ['c-rumah', 'm-riwayat', '', 'm-rekap', 'm-menu'], _nama = ['Beranda', 'Riwayat', '', 'Rekap', 'Menu'];
  bool masuk = false, lihat = false, siap = false, mini = false;     // lihat = yang tampil di layar; menyusul setelah tirai menutup
  String? why; Tirai? tirai;
  int kini = 0; final List<int> lalu = [];
  var _nav = GlobalKey<NavigatorState>();
  double _jarak = 0; int _kunci = 0, _kembali = 0, _sesi = 0, _foto = 0, _fotoCoba = 0; Timer? _detak;
  static int _ms() => DateTime.now().millisecondsSinceEpoch;

  @override void initState() {
    super.initState();
    Inti._s = this;
    WidgetsBinding.instance.addObserver(this);
    Store.onKicked = (s) { if (masuk) _keluar(s); };
    Store.onNote = (s) => s.startsWith('!') ? pesan(s.substring(1), true) : pesan(s);
    if (Store.restoreUser()) {
      if (Store.idleExpired) { final u = L.t('Tidak dipakai selama 7 hari'); _logoutServer(); Kabar.logout(u); Foto.lupa(); Store.signOut(); why = L.t('Anda keluar otomatis karena 7 hari tidak dipakai.'); }
      else { masuk = lihat = true; Store.touch(); _muat(); }
    }
    _jam();
  }
  @override void dispose() { WidgetsBinding.instance.removeObserver(this); _detak?.cancel(); Inti._s = null; super.dispose(); }
  void _jam() { _detak?.cancel(); _detak = Timer.periodic(const Duration(seconds: 90), (_) { if (masuk && Store.loaded) _tarik(false); }); }

  @override void didChangeAppLifecycleState(AppLifecycleState s) {
    if (s == AppLifecycleState.resumed) {
      Air.bangun = true;
      if (masuk) { if (Store.idleExpired) { _keluar(L.t('Keluar otomatis karena 7 hari tidak dipakai')); return; } Store.touch(); if (Store.loaded) _tarik(false); }
      _jam();
    } else if (s == AppLifecycleState.paused || s == AppLifecycleState.hidden) {
      Air.bangun = false;
      _detak?.cancel();
      if (masuk && s == AppLifecycleState.paused) { Store.touch(); Store.persistNow(); unawaited(Kabar.jadwalkan()); }
    }
  }
  @override void didChangePlatformBrightness() { if (Tema.mode == 0) Inti.gantiTema(); }
  @override void didChangeLocales(List<Locale>? l) { L.pakai(Store.prefs.getInt('bahasa') ?? 0, l ?? const []); Store.lonceng.bunyi(); }

  // ── data ──
  Future<void> _muat() async {
    if (!await Store.load() || !mounted) return;
    setState(() => siap = true);
    unawaited(_tarik(true));
    if (!Store.flag('notif_tanya')) {                    // yang pertama kali: minta izin sekali, lalu notifikasi langsung hidup
      Store.setFlag('notif_tanya', true);
      final g = Store.gen;
      await Future<void>.delayed(const Duration(milliseconds: 1500));
      if (g != Store.gen) return;
      if (await Kabar.izin() && g == Store.gen) { Store.setFlag('notif', true); if (!Kabar.masuk()) Kabar.halo(); }
    } else { Kabar.masuk(); }
    unawaited(Kabar.jadwalkan());
  }
  /// paksa = diminta pengguna: foto profil ikut diperiksa saat itu juga, siapa tahu diganti dari situs.
  Future<void> _tarik(bool paksa) async {
    if (paksa) _foto = 0;
    final g = Store.gen;
    if (_ms() - _sesi > 3600000) {                       // selama dipakai, sesi di server diperpanjang tiap jam
      _sesi = _ms();
      unawaited(Api.call('me', 'GET').then<void>((_) {}, onError: (Object e) { if (g != Store.gen) return; if (e is Err && e.status == 401) { Store.onKicked(L.t('Sesi sudah berakhir. Silakan masuk lagi.')); } else { _sesi = 0; } }));
    }
    unawaited(_fotoSinkron());
    await Store.sync(true);
  }
  Future<void> _fotoSinkron() async {
    if (!Store.flag('foto_kirim') && _ms() - _foto < 600000) return;
    _foto = _ms();
    final g = Store.gen, e = await Foto.sinkron();
    if (g != Store.gen) return;
    if (e.isEmpty) { _fotoCoba = 0; return; }
    _foto = 0;                                           // gagal: jangan menunggu 10 menit
    if (_fotoCoba < 3) Timer(Duration(seconds: 4 * ++_fotoCoba), () { if (masuk && g == Store.gen) _fotoSinkron(); });
  }

  // ── masuk & keluar ──
  void _ulang() { kini = 0; lalu.clear(); mini = false; _nav = GlobalKey<NavigatorState>(); _foto = 0; _fotoCoba = 0; _kunci++; }
  Future<void> _sudahMasuk(Json u) async {
    Store.setUser(u);
    Kabar.login();
    _sesi = _ms();                                       // sesi baru saja dibuat, tidak perlu diperpanjang dulu
    Beranda.per = 1;
    _putar(true, L.t('Selamat datang'), Store.user, () { _ulang(); masuk = true; siap = false; why = null; _muat(); });
  }
  void _putar(bool m, String j, String k, VoidCallback f) {
    akar.currentState?.popUntil((r) => r.isFirst);
    setState(() => tirai = Tirai(m, j, k, () { if (mounted) setState(() { f(); lihat = masuk; }); }, () { if (mounted) setState(() => tirai = null); }));
  }
  void _logoutServer() { unawaited(Api.call('logout', 'POST', {}).then<void>((_) {}, onError: (_) {}).then((_) => Store.uid.isEmpty ? Sesi.set('') : null)); }        // sesi di HP tetap dihapus
  Future<void> _logout() async {
    final n = Store.pending();
    if (await yakin(L.t('Logout'), n > 0 ? L.n(n, ' perubahan belum terkirim ke database. Data itu tetap disimpan di HP ini dan dikirim saat Anda masuk lagi.') : L.t('Data Anda aman di database dan muncul lagi saat masuk.'), L.t('Logout'), merah: true)) _keluar(null);
  }
  void _keluar(String? s) {
    masuk = false;
    Kabar.logout(s);
    Store.persistNow();
    _logoutServer();
    Foto.lupa();
    Store.signOut();
    _putar(false, L.t('Sampai jumpa'), s ?? L.t('Anda sudah logout'), () { _ulang(); siap = false; why = s; });
  }
  /// Akun sudah dihapus di server: semua jejaknya di HP ini ikut dibuang.
  void _akunHilang() {
    masuk = false;
    Kabar.bersih();
    Sesi.set('');
    Foto.lupa(true);
    Store.signOut(hapus: true);
    _putar(false, L.t('Akun sudah dihapus'), L.t('Semua datanya ikut terhapus'), () { _ulang(); siap = false; why = null; });
  }

  // ── halaman ──
  void _tab(int i) {
    _nav.currentState?.popUntil((r) => r.isFirst);
    if (i != kini) { lalu..remove(i)..remove(kini)..add(kini); }                           // tiap tab dicatat sekali saja, supaya tidak berputar-putar
    if (i == 0) lalu.clear();
    setState(() { if (i == kini) _kunci++; kini = i; mini = false; _jarak = 0; });
  }
  void _buka(Widget h) { tutupKeyboard(); setState(() { mini = false; _jarak = 0; }); _nav.currentState?.push(CupertinoPageRoute<void>(builder: (_) => h)); }
  /// Gerakan kembali di Android: sub-halaman, tab sebelumnya, lalu dua kali di Beranda untuk keluar.
  void _mundur() {
    if (!masuk) { if (!(Masuk.mundur?.call() ?? false)) SystemNavigator.pop(); return; }
    if (_nav.currentState?.canPop() ?? false) { _nav.currentState!.maybePop(); return; }
    if (kini != 0) { final i = lalu.isEmpty ? 0 : lalu.removeLast(); setState(() { kini = i; if (i == 0) lalu.clear(); mini = false; }); return; }
    if (_ms() - _kembali < 2400) { SystemNavigator.pop(); return; }
    _kembali = _ms();
    kabar(L.t('Tekan sekali lagi untuk keluar'));
  }
  /// Ke bawah: tulisan menu disembunyikan. Ke atas atau di puncak: muncul lagi.
  bool _gulir(ScrollUpdateNotification n) {
    if (n.metrics.axis != Axis.vertical || n.depth > 1) return false;
    final d = n.scrollDelta ?? 0;
    var m = mini;
    if (n.metrics.pixels <= 0) { _jarak = 0; m = false; } else { _jarak = (_jarak > 0) == (d > 0) ? _jarak + d : d; if (_jarak.abs() > 14 && n.metrics.pixels < n.metrics.maxScrollExtent) m = _jarak > 0; }
    if (m != mini) setState(() => mini = m);
    return false;
  }

  @override Widget build(BuildContext c) {
    Pantau.on(c);
    final gelap = w.dark || tirai != null, isi = !lihat ? Masuk(why, key: ValueKey('masuk$_kunci')) : !siap ? ColoredBox(color: w.bg, child: Center(child: SizedBox(width: 28, height: 28, child: CircularProgressIndicator(color: w.note, strokeWidth: 3)))) : _utama(c);
    return AnnotatedRegion<SystemUiOverlayStyle>(value: (gelap ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark).copyWith(statusBarColor: Colors.transparent, systemNavigationBarColor: Colors.transparent),
        child: PopScope(canPop: false, onPopInvokedWithResult: (s, _) { if (!s) _mundur(); }, child: Stack(children: [isi, if (tirai != null) Positioned.fill(child: Material(type: MaterialType.transparency, child: tirai!))])));
  }
  Widget _utama(BuildContext c) {
    final kb = MediaQuery.of(c).viewInsets.bottom > 0;
    return Stack(children: [
      NotificationListener<ScrollUpdateNotification>(onNotification: _gulir, child: Navigator(key: _nav, onGenerateRoute: (_) => PageRouteBuilder<void>(pageBuilder: (_, __, ___) => ValueListenableBuilder(valueListenable: _isiTab, builder: (_, __, ___) => _Tab(this))))),
      ValueListenableBuilder(valueListenable: Inti.tanpaMenu, builder: (_, t, __) => t || kb ? kosong : Positioned(left: 0, right: 0, bottom: 0, child: _menu(c))),
    ]);
  }
  final _isiTab = ValueNotifier(0);
  @override void setState(VoidCallback f) { super.setState(f); _isiTab.value++; }
  Widget _halaman(BuildContext c) => AnimatedSwitcher(duration: const Duration(milliseconds: 240), switchInCurve: OUT, switchOutCurve: const Threshold(0), layoutBuilder: (k, l) => k ?? kosong,
      transitionBuilder: (ch, a) => FadeTransition(opacity: a, child: AnimatedBuilder(animation: a, builder: (_, x) => Transform.translate(offset: Offset(0, 10 * (1 - a.value)), child: x), child: ch)),
      child: KeyedSubtree(key: ValueKey('$kini/$_kunci'), child: switch (kini) { 0 => const Beranda(), 1 => const Riwayat(), 3 => const Rekap(), _ => const LayarMenu() }));

  // ── menu bawah: Penuh, Melayang, atau Kapsul. Saat digulir ke bawah tulisannya hilang dan menunya mengecil ──
  static const _lama = Duration(milliseconds: 240);
  void _catat() => bukaForm();
  Widget _satu(int i) => Expanded(child: Tap(label: L.t(_nama[i]), pilih: kini == i, on: () => _tab(i), child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
    ikon(_ikon[i], kini == i ? w.link : w.sub, 25, 2.2), AnimatedSize(duration: _lama, curve: OUT, child: mini ? const SizedBox(width: 26) : Padding(padding: const EdgeInsets.only(top: 3), child: MediaQuery.withNoTextScaling(child: fit(L.t(_nama[i]), 13, kini == i ? w.link : w.sub, kini == i ? 8 : 7, at: Alignment.center))))])));
  Widget _menu(BuildContext c) {
    final b = MediaQuery.of(c).padding.bottom, g = Tema.bar;
    if (g == Tema.PENUH) return AnimatedContainer(duration: _lama, curve: OUT, height: (mini ? 56 : 78) + b, padding: EdgeInsets.fromLTRB(6, 0, 6, b), decoration: BoxDecoration(color: w.bg, border: Border(top: BorderSide(color: w.line, width: 1.5))), child: Row(children: [
      _satu(0), _satu(1),
      SizedBox(width: 112, child: Center(child: Tap(label: L.t('Catat transaksi'), on: _catat, child: AnimatedScale(scale: mini ? .88 : 1, duration: _lama, curve: OUT, child: Container(width: 104, height: 52, decoration: kotak(w.note, 26), child: MediaQuery.withNoTextScaling(child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [ikon('plus', putih, 21, 3.2), gx(5), Flexible(child: fit(L.t('Catat'), 17, putih, 8))]))))))),
      _satu(3), _satu(4)]));
    final bayang = [BoxShadow(color: Colors.black.withAlpha(w.dark ? 140 : 40), blurRadius: 20, offset: const Offset(0, 6))], tinggi = mini ? 54.0 : 68.0;
    Widget tambah(double d, double i) => Tap(label: L.t('Catat transaksi'), on: _catat, child: AnimatedScale(scale: mini ? .8 : 1, duration: _lama, curve: OUT, child: Container(width: d, height: d, alignment: Alignment.center, decoration: BoxDecoration(color: w.note, shape: BoxShape.circle, boxShadow: g == Tema.MELAYANG ? bayang : null), child: ikon('plus', putih, i, 3))));
    return Padding(padding: EdgeInsets.fromLTRB(16, 0, 16, b > 0 ? b + 2 : 18), child: SizedBox(height: 68, child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
      Expanded(child: AnimatedContainer(duration: _lama, curve: OUT, height: tinggi, margin: EdgeInsets.symmetric(horizontal: g == Tema.KAPSUL && mini ? 30 : 0), padding: const EdgeInsets.symmetric(horizontal: 6), decoration: BoxDecoration(color: w.card, borderRadius: BorderRadius.circular(34), boxShadow: bayang, border: w.dark ? Border.all(color: w.line) : null),
          child: Row(children: [_satu(0), _satu(1), if (g == Tema.KAPSUL) Expanded(child: Center(child: tambah(54, 26))), _satu(3), _satu(4)]))),
      if (g == Tema.MELAYANG) ...[gx(10), tambah(68, 30)]])));
  }
}
class _Tab extends StatelessWidget {
  final _IntiState s;
  const _Tab(this.s);
  @override Widget build(BuildContext c) { Pantau.on(c); return s._halaman(c); }
}
