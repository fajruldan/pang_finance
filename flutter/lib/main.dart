import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:path_provider/path_provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api.dart';
import 'inti.dart';
import 'kabar.dart';
import 'l.dart';
import 'store.dart';
import 'tema.dart';
import 'ui.dart';

Future<void> main() async {
  final b = WidgetsFlutterBinding.ensureInitialized();
  await SystemChrome.setPreferredOrientations(const [DeviceOrientation.portraitUp]);
  SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
  Store.prefs = await SharedPreferences.getInstance();
  Store.dir = await getApplicationSupportDirectory();
  await Sesi.muat();
  L.pakai(Store.prefs.getInt('bahasa') ?? 0, b.platformDispatcher.locales);
  Tema.muat();
  pasangTema();
  await Kabar.mulai();
  runApp(const Aplikasi());
}

class Aplikasi extends StatelessWidget {
  const Aplikasi();
  @override Widget build(BuildContext c) => Pantau(child: MaterialApp(
        title: 'x-dape', debugShowCheckedModeBanner: false, navigatorKey: akar,
        theme: ThemeData(fontFamily: 'J5', splashFactory: NoSplash.splashFactory, colorSchemeSeed: const Color(0xff1f66e0)),
        localizationsDelegates: GlobalMaterialLocalizations.delegates, supportedLocales: const [Locale('id'), Locale('en')],
        builder: (c, isi) => _Ukuran(isi!),
        home: const Inti(),
      ));
}

/// Layar yang lebih sempit dari 360 digambar selebar 360 lalu dikecilkan utuh, jadi susunannya sama dengan HP biasa.
/// Huruf ikut pengaturan HP, dibatasi menurut lebar layar supaya angka uang tidak terdesak.
class _Ukuran extends StatelessWidget {
  final Widget isi; const _Ukuran(this.isi);
  static const _lebar = 360.0;
  @override Widget build(BuildContext c) {
    final m = MediaQuery.of(c), s = m.size.width > 0 && m.size.width < _lebar ? m.size.width / _lebar : 1.0, l = m.size.width / s;
    final d = m.copyWith(size: m.size / s, padding: m.padding / s, viewPadding: m.viewPadding / s, viewInsets: m.viewInsets / s, textScaler: m.textScaler.clamp(minScaleFactor: .9, maxScaleFactor: (l / 330).clamp(1.0, 1.2)));
    return FittedBox(fit: BoxFit.fill, child: SizedBox(width: d.size.width, height: d.size.height, child: MediaQuery(data: d, child: isi)));
  }
}
