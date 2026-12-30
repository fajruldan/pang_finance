import 'l.dart';

class Cat {
  final String icon, name, words; final int color;
  const Cat(this.icon, this.name, this.color, this.words);
  String get val => '$icon $name';
}

/// Daftar kategori, sama persis dengan situs supaya data tetap cocok.
class Cats {
  static final List<Cat> keluar = [
    Cat('🍔', 'Makanan', 0xfff87171, 'makan nasi lauk warung resto restoran bakso sarapan mie ayam jajan snack'),
    Cat('☕', 'Minuman', 0xfffb923c, 'kopi teh es jus susu boba minum air galon'),
    Cat('🛵', 'Transport', 0xfffacc15, 'bensin bbm pertalite ojek grab gojek parkir tol angkot bus kereta oli servis service ban aki rem bengkel motor mobil kendaraan cuci'),
    Cat('🛒', 'Belanja', 0xff2dd4bf, 'belanja baju sepatu tas online shopee tokopedia market indomaret alfamart'),
    Cat('💊', 'Kesehatan', 0xff34d399, 'obat dokter apotek rs rumah sakit klinik vitamin bpjs'),
    Cat('🏋️', 'Olahraga', 0xff3b82f6, 'olahraga gym fitness gim futsal badminton bulutangkis renang lari jogging gowes voli basket bola tenis padel lapangan raket yoga senam'),
    Cat('💈', 'Perawatan Diri', 0xffc084fc, 'salon cukur barber skincare sabun shampo kosmetik spa'),
    Cat('🎮', 'Hiburan', 0xfff472b6, 'nonton bioskop game film konser rekreasi'),
    Cat('📱', 'Digital & Subscription', 0xff38bdf8, 'netflix spotify youtube pulsa kuota internet langganan paket data aplikasi subscription premium streaming cloud chatgpt claude ai canva top up voucher vpn domain hosting'),
    Cat('📚', 'Pendidikan', 0xfffbbf24, 'sekolah spp kursus buku kuliah les seminar'),
    Cat('🏠', 'Rumah', 0xff4ade80, 'sewa kontrakan kos kost perabot furniture renovasi tempat tinggal'),
    Cat('💡', 'Tagihan & Utilitas', 0xffa3e635, 'listrik air pln pdam wifi indihome gas token tagihan'),
    Cat('💰', 'Keuangan / Finansial', 0xff6366f1, 'cicilan pajak admin bunga bank asuransi denda finansial'),
    Cat('✈️', 'Perjalanan & Liburan', 0xff22d3ee, 'tiket hotel wisata liburan travel pesawat penginapan'),
    Cat('👨‍👩‍👧', 'Keluarga', 0xfffb7185, 'anak istri suami orang tua ortu adik kakak keluarga'),
    Cat('💸', 'Lainnya', 0xffe879f9, 'lain misc'),
  ];
  static final List<Cat> masuk = [
    Cat('💼', 'Gaji', 0xffa78bfa, 'gaji upah salary'),
    Cat('⏱️', 'Lembur', 0xff8b5cf6, 'lembur overtime'),
    Cat('🎁', 'Bonus & Tunjangan', 0xfff59e0b, 'bonus thr tunjangan insentif'),
    Cat('💻', 'Freelance & Proyek', 0xff06b6d4, 'freelance proyek project borongan'),
    Cat('🏪', 'Bisnis & Usaha', 0xff10b981, 'jualan usaha dagang bisnis omzet'),
    Cat('🎉', 'Hadiah & Pemberian', 0xffec4899, 'hadiah kado angpao pemberian'),
    Cat('💵', 'Pendapatan Lainnya', 0xff84cc16, 'pendapatan lain'),
  ];
  static final List<Cat> investasi = [
    Cat('🏦', 'Tabungan', 0xff0ea5e9, 'tabung nabung'),
    Cat('🛡️', 'Dana Darurat', 0xff14b8a6, 'darurat'),
    Cat('📊', 'Investasi', 0xff6366f1, 'saham reksadana obligasi crypto kripto'),
    Cat('🥇', 'Emas', 0xffeab308, 'emas antam logam mulia gold'),
    Cat('🎯', 'Tabungan Tujuan', 0xfff43f5e, 'target tujuan goals'),
    Cat('🏛️', 'Deposito', 0xff64748b, 'deposito berjangka'),
    Cat('📈', 'Hasil Investasi', 0xff22c55e, 'dividen profit bunga hasil cuan'),
  ];
  static const _cadangan = [0xfff87171, 0xfffb923c, 0xfffacc15, 0xffa78bfa, 0xff34d399, 0xfff472b6, 0xff38bdf8, 0xff6366f1, 0xffe879f9];
  static final Map<String, int> _warna = {for (final c in [...keluar, ...masuk, ...investasi]) c.val: c.color, '🔧 Perawatan Kendaraan': 0xff94a3b8, '🪙 Pendapatan Lainnya': 0xff84cc16};

  /// Ikon garis, warna terang, dan urutan tiap kategori di layar. Warna lama (Cat.color) tetap dipakai laporan, supaya sama dengan situs.
  static const Map<String, (String, int, int)> _art = {
    'Makanan': ('c-makan', 0xfff0560b, 0),
    'Minuman': ('c-minum', 0xffb45309, 1),
    'Transport': ('c-bensin', 0xff1877f2, 2),
    'Belanja': ('c-belanja', 0xffe0218a, 3),
    'Kesehatan': ('c-obat', 0xffe11d48, 4),
    'Olahraga': ('c-gym', 0xff0369a1, 5),
    'Perawatan Diri': ('c-cukur', 0xffa21caf, 6),
    'Hiburan': ('c-main', 0xff9333ea, 7),
    'Digital & Subscription': ('c-hp', 0xff4f46e5, 8),
    'Pendidikan': ('c-sekolah', 0xffc2410c, 9),
    'Rumah': ('c-rumah', 0xff0c9a68, 10),
    'Tagihan & Utilitas': ('c-tagihan', 0xff7c3aed, 11),
    'Keuangan / Finansial': ('c-bank', 0xff475569, 12),
    'Perjalanan & Liburan': ('c-pesawat', 0xff0284c7, 13),
    'Keluarga': ('c-keluarga', 0xffbe185d, 14),
    'Lainnya': ('c-lain', 0xff0797b8, 15),
    'Gaji': ('c-gaji', 0xff0c9a68, 16),
    'Lembur': ('c-lembur', 0xff4f46e5, 17),
    'Bonus & Tunjangan': ('c-bonus', 0xffb45309, 18),
    'Freelance & Proyek': ('c-laptop', 0xff0e7490, 19),
    'Bisnis & Usaha': ('c-toko', 0xff0f766e, 20),
    'Hadiah & Pemberian': ('c-hadiah', 0xffe0218a, 21),
    'Pendapatan Lainnya': ('c-uang', 0xff4d7c0f, 22),
    'Tabungan': ('c-celengan', 0xff0284c7, 23),
    'Dana Darurat': ('c-tameng', 0xff0f766e, 24),
    'Investasi': ('c-grafik', 0xff4f46e5, 25),
    'Emas': ('c-emas', 0xffa16207, 26),
    'Tabungan Tujuan': ('c-target', 0xffe11d48, 27),
    'Deposito': ('c-deposito', 0xff475569, 28),
    'Hasil Investasi': ('c-naik', 0xff15803d, 29),
    'Perawatan Kendaraan': ('c-kunci', 0xff64748b, 30),
  };
  static const Map<String, String> _words = {
    'Makanan': 'food eat breakfast lunch dinner rice noodle chicken snack restaurant meal bread',
    'Minuman': 'drink coffee tea milk juice water',
    'Transport': 'gas fuel petrol taxi parking toll bus train car motorcycle bike oil tire',
    'Belanja': 'shopping clothes shoes bag market grocery groceries',
    'Kesehatan': 'doctor medicine hospital clinic pharmacy vitamins',
    'Olahraga': 'sport gym running swimming badminton basketball',
    'Perawatan Diri': 'haircut barber soap shampoo cosmetics',
    'Hiburan': 'movie cinema game concert',
    'Digital & Subscription': 'internet data subscription phone credit app',
    'Pendidikan': 'school course book tuition college',
    'Rumah': 'rent house furniture',
    'Tagihan & Utilitas': 'bill electricity water wifi',
    'Keuangan / Finansial': 'tax loan bank insurance fee installment',
    'Perjalanan & Liburan': 'ticket hotel flight holiday vacation trip',
    'Keluarga': 'family kids wife husband parents child',
    'Gaji': 'salary wage paycheck',
    'Lembur': 'overtime',
    'Bonus & Tunjangan': 'bonus allowance',
    'Freelance & Proyek': 'freelance project',
    'Bisnis & Usaha': 'business sales store',
    'Hadiah & Pemberian': 'gift present',
    'Pendapatan Lainnya': 'income',
    'Tabungan': 'savings saving',
    'Dana Darurat': 'emergency',
    'Investasi': 'stock stocks crypto fund bonds',
    'Emas': 'gold',
    'Hasil Investasi': 'dividend interest return',
  };
  static const servis = ['Ganti Oli', 'Servis Rutin', 'Ganti Ban', 'Ganti Aki', 'Rem', 'Rantai / V-Belt', 'Cuci', 'Pajak / STNK', 'Lainnya'];
  static const digital = [
    ['Pulsa & Internet', 'Isi Pulsa', 'Paket Data / Kuota', 'Paket Telepon & SMS', 'Kartu Perdana / SIM', 'Voucher Data'],
    ['Streaming Video', 'YouTube Premium', 'Netflix', 'Disney+ Hotstar', 'Vidio', 'WeTV', 'iQIYI', 'Prime Video', 'HBO Max', 'Viu', 'Streaming Video Lainnya'],
    ['Musik & Audio', 'Spotify', 'YouTube Music', 'Apple Music', 'Joox', 'Podcast / Audiobook'],
    ['Cloud & Penyimpanan', 'Google One', 'iCloud', 'Dropbox', 'OneDrive'],
    ['AI & Produktivitas', 'ChatGPT', 'Claude', 'Gemini', 'Copilot', 'Canva', 'Notion', 'Microsoft 365', 'Adobe', 'CapCut Pro', 'Aplikasi Produktivitas Lain'],
    ['Game', 'Top Up Game', 'Steam / Epic', 'PlayStation / Xbox / Nintendo', 'Game Pass / PS Plus', 'Voucher Google Play / App Store', 'In-App Purchase'],
    ['Sosial & Bacaan', 'Telegram Premium', 'X Premium', 'LinkedIn Premium', 'E-Book / Kindle', 'Berita / Majalah Digital'],
    ['Keamanan & Teknis', 'VPN', 'Antivirus', 'Password Manager', 'Domain', 'Hosting / VPS'],
    ['Lainnya', 'Langganan Lainnya', 'Aplikasi Berbayar', 'Donasi / Support Kreator'],
  ];

  static bool isVehicle(String c) => c.contains('Transport') || c.contains('Perawatan Kendaraan');
  static bool isDigital(String c) => c.contains('Digital & Subscription');

  static (String, int, int)? art(String cat) => _art[name(cat)];
  static int color(String cat) => _warna[cat] ?? _cadangan[_hash(cat) % _cadangan.length];
  /// Warna kategori yang dikenal, 0 kalau tidak ada di daftar.
  static int known(String cat) => _warna[cat] ?? 0;
  static int vivid(String cat) => _art[name(cat)]?.$2 ?? color(cat);
  /// Sama dengan String.hashCode() di Java, supaya warna kategori buatan sendiri sama di kedua aplikasi.
  static int _hash(String s) { var h = 0; for (final c in s.codeUnits) h = (h * 31 + c) & 0xffffffff; return h >= 0x80000000 ? h - 0x100000000 : h; }
  static final _huruf = RegExp(r'^[\p{L}\p{N}]', unicode: true);
  static int _potong(String cat) { final i = cat.indexOf(' '); return i > 0 && !_huruf.hasMatch(cat) ? i : -1; }
  static String name(String cat) { final i = _potong(cat); return i > 0 ? cat.substring(i + 1) : cat.isEmpty ? 'Lainnya' : cat; }
  static String icon(String cat) { final i = _potong(cat); return i > 0 ? cat.substring(0, i) : '💸'; }

  /// Nama pendek untuk tempat sempit: "Digital & Subscription" jadi "Digital". Kategori tak dikenal tetap utuh.
  static String brief(String cat) {
    var n = name(cat);
    if (!_art.containsKey(n)) return n;
    n = L.t(n);
    final i = n.indexOf(' & '), j = n.indexOf(' / ');
    return i > 0 ? n.substring(0, i) : j > 0 ? n.substring(0, j) : n;
  }
  /// Nama kategori dalam bahasa aplikasi. Kategori buatan sendiri tidak diubah.
  static String say(String cat) { final n = name(cat); return _art.containsKey(n) ? L.t(n) : n; }
  /// Emoji dan namanya.
  static String full(String cat) => L.en && _art.containsKey(name(cat)) && cat != name(cat) ? '${icon(cat)} ${say(cat)}' : cat;
  /// Kata kunci untuk mencari dan menebak kategori; dalam bahasa Inggris ditambah kata Inggrisnya.
  static String words(Cat c) => L.en ? '${c.words} ${_words[c.name] ?? ''}'.trim() : c.words;
}
