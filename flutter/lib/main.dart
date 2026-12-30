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
  L.set(L.pilih(b.platformDispatcher.locales));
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
        // ikut ukuran huruf HP, dibatasi supaya tata letak tetap utuh
        builder: (c, isi) => MediaQuery.withClampedTextScaling(minScaleFactor: .9, maxScaleFactor: 1.2, child: isi!),
        home: const Inti(),
      ));
}
