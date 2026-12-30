package id.xdape.app;

import android.graphics.Color;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;

/** Daftar kategori, sama persis dengan situs supaya data tetap cocok. */
final class Cats {
    static final class Cat {
        final String icon, name, val, words; final int color;
        Cat(String i, String n, String hex, String w) { icon = i; name = n; val = i + " " + n; color = Color.parseColor(hex); words = w; }
    }
    static final List<Cat> OUT = new ArrayList<>(), IN = new ArrayList<>(), INV = new ArrayList<>();
    private static final HashMap<String, Integer> COLOR = new HashMap<>();
    static final int[] FALLBACK = {0xfff87171, 0xfffb923c, 0xfffacc15, 0xffa78bfa, 0xff34d399, 0xfff472b6, 0xff38bdf8, 0xff6366f1, 0xffe879f9};

    static {
        o("🍔", "Makanan", "#f87171", "makan nasi lauk warung resto restoran bakso sarapan mie ayam jajan snack");
        o("☕", "Minuman", "#fb923c", "kopi teh es jus susu boba minum air galon");
        o("🛵", "Transport", "#facc15", "bensin bbm pertalite ojek grab gojek parkir tol angkot bus kereta oli servis service ban aki rem bengkel motor mobil kendaraan cuci");
        o("🛒", "Belanja", "#2dd4bf", "belanja baju sepatu tas online shopee tokopedia market indomaret alfamart");
        o("💊", "Kesehatan", "#34d399", "obat dokter apotek rs rumah sakit klinik vitamin bpjs");
        o("🏋️", "Olahraga", "#3b82f6", "olahraga gym fitness gim futsal badminton bulutangkis renang lari jogging gowes voli basket bola tenis padel lapangan raket yoga senam");
        o("💈", "Perawatan Diri", "#c084fc", "salon cukur barber skincare sabun shampo kosmetik spa");
        o("🎮", "Hiburan", "#f472b6", "nonton bioskop game film konser rekreasi");
        o("📱", "Digital & Subscription", "#38bdf8", "netflix spotify youtube pulsa kuota internet langganan paket data aplikasi subscription premium streaming cloud chatgpt claude ai canva top up voucher vpn domain hosting");
        o("📚", "Pendidikan", "#fbbf24", "sekolah spp kursus buku kuliah les seminar");
        o("🏠", "Rumah", "#4ade80", "sewa kontrakan kos kost perabot furniture renovasi tempat tinggal");
        o("💡", "Tagihan & Utilitas", "#a3e635", "listrik air pln pdam wifi indihome gas token tagihan");
        o("💰", "Keuangan / Finansial", "#6366f1", "cicilan pajak admin bunga bank asuransi denda finansial");
        o("✈️", "Perjalanan & Liburan", "#22d3ee", "tiket hotel wisata liburan travel pesawat penginapan");
        o("👨‍👩‍👧", "Keluarga", "#fb7185", "anak istri suami orang tua ortu adik kakak keluarga");
        o("💸", "Lainnya", "#e879f9", "lain misc");
        i("💼", "Gaji", "#a78bfa", "gaji upah salary");
        i("⏱️", "Lembur", "#8b5cf6", "lembur overtime");
        i("🎁", "Bonus & Tunjangan", "#f59e0b", "bonus thr tunjangan insentif");
        i("💻", "Freelance & Proyek", "#06b6d4", "freelance proyek project borongan");
        i("🏪", "Bisnis & Usaha", "#10b981", "jualan usaha dagang bisnis omzet");
        i("🎉", "Hadiah & Pemberian", "#ec4899", "hadiah kado angpao pemberian");
        i("💵", "Pendapatan Lainnya", "#84cc16", "pendapatan lain");
        v("🏦", "Tabungan", "#0ea5e9", "tabung nabung");
        v("🛡️", "Dana Darurat", "#14b8a6", "darurat");
        v("📊", "Investasi", "#6366f1", "saham reksadana obligasi crypto kripto");
        v("🥇", "Emas", "#eab308", "emas antam logam mulia gold");
        v("🎯", "Tabungan Tujuan", "#f43f5e", "target tujuan goals");
        v("🏛️", "Deposito", "#64748b", "deposito berjangka");
        v("📈", "Hasil Investasi", "#22c55e", "dividen profit bunga hasil cuan");
        COLOR.put("🔧 Perawatan Kendaraan", 0xff94a3b8);
        COLOR.put("🪙 Pendapatan Lainnya", 0xff84cc16);
    }
    /** Ikon garis dan warna terang tiap kategori di layar. Warna lama (color) tetap dipakai laporan, supaya sama dengan situs. */
    private static final HashMap<String, Object[]> ART = new HashMap<>();
    static {
        Object[][] v = {{"Makanan", "c-makan", 0xfff0560b}, {"Minuman", "c-minum", 0xffb45309}, {"Transport", "c-bensin", 0xff1877f2}, {"Belanja", "c-belanja", 0xffe0218a}, {"Kesehatan", "c-obat", 0xffe11d48},
            {"Olahraga", "c-gym", 0xff0369a1}, {"Perawatan Diri", "c-cukur", 0xffa21caf}, {"Hiburan", "c-main", 0xff9333ea}, {"Digital & Subscription", "c-hp", 0xff4f46e5}, {"Pendidikan", "c-sekolah", 0xffc2410c},
            {"Rumah", "c-rumah", 0xff0c9a68}, {"Tagihan & Utilitas", "c-tagihan", 0xff7c3aed}, {"Keuangan / Finansial", "c-bank", 0xff475569}, {"Perjalanan & Liburan", "c-pesawat", 0xff0284c7}, {"Keluarga", "c-keluarga", 0xffbe185d}, {"Lainnya", "c-lain", 0xff0797b8},
            {"Gaji", "c-gaji", 0xff0c9a68}, {"Lembur", "c-lembur", 0xff4f46e5}, {"Bonus & Tunjangan", "c-bonus", 0xffb45309}, {"Freelance & Proyek", "c-laptop", 0xff0e7490}, {"Bisnis & Usaha", "c-toko", 0xff0f766e}, {"Hadiah & Pemberian", "c-hadiah", 0xffe0218a}, {"Pendapatan Lainnya", "c-uang", 0xff4d7c0f},
            {"Tabungan", "c-celengan", 0xff0284c7}, {"Dana Darurat", "c-tameng", 0xff0f766e}, {"Investasi", "c-grafik", 0xff4f46e5}, {"Emas", "c-emas", 0xffa16207}, {"Tabungan Tujuan", "c-target", 0xffe11d48}, {"Deposito", "c-deposito", 0xff475569}, {"Hasil Investasi", "c-naik", 0xff15803d}, {"Perawatan Kendaraan", "c-kunci", 0xff64748b}};
        for (int i = 0; i < v.length; i++) ART.put((String) v[i][0], new Object[]{v[i][1], v[i][2], i});
    }
    /** Warna kategori di layar; kategori yang tidak dikenal memakai warna lamanya. */
    static int vivid(String cat) { Object[] v = ART.get(name(cat)); return v == null ? color(cat) : (Integer) v[1]; }
    /** Warna batang, sama dengan alas ikonnya. */
    static int hue(String cat) { Object[] v = ART.get(name(cat)); return v == null || Tema.ikon == 1 ? vivid(cat) : Tema.badge((Integer) v[1], (Integer) v[2], Tema.ikon, Ui.dark, Ui.NOTE)[0]; }
    /** Ikon kategori berwarna. Kategori yang tidak ada di daftar tetap memakai emojinya. */
    static android.view.View badge(android.content.Context c, String cat, int size) {
        Object[] v = ART.get(name(cat));
        return v == null ? Ui.emoji(c, icon(cat), color(cat), size) : Ui.badge(c, (String) v[0], (Integer) v[1], (Integer) v[2], size);
    }
    /** Nama pendek untuk tempat sempit: "Digital & Subscription" jadi "Digital". Kategori tak dikenal tetap utuh. */
    static String brief(String cat) {
        String n = name(cat);
        if (!ART.containsKey(n)) return n;
        n = L.t(n);
        int i = n.indexOf(" & "), j = n.indexOf(" / ");
        return i > 0 ? n.substring(0, i) : j > 0 ? n.substring(0, j) : n;
    }
    /** Nama kategori dalam bahasa aplikasi. Kategori buatan sendiri tidak diubah. */
    static String say(String cat) { String n = name(cat); return ART.containsKey(n) ? L.t(n) : n; }
    /** Emoji dan namanya. */
    static String full(String cat) { return L.en && ART.containsKey(name(cat)) && !cat.equals(name(cat)) ? icon(cat) + " " + say(cat) : cat; }
    private static final String[] WORDS = {"Makanan", "food eat breakfast lunch dinner rice noodle chicken snack restaurant meal bread", "Minuman", "drink coffee tea milk juice water", "Transport", "gas fuel petrol taxi parking toll bus train car motorcycle bike oil tire",
        "Belanja", "shopping clothes shoes bag market grocery groceries", "Kesehatan", "doctor medicine hospital clinic pharmacy vitamins", "Olahraga", "sport gym running swimming badminton basketball", "Perawatan Diri", "haircut barber soap shampoo cosmetics",
        "Hiburan", "movie cinema game concert", "Digital & Subscription", "internet data subscription phone credit app", "Pendidikan", "school course book tuition college", "Rumah", "rent house furniture", "Tagihan & Utilitas", "bill electricity water wifi",
        "Keuangan / Finansial", "tax loan bank insurance fee installment", "Perjalanan & Liburan", "ticket hotel flight holiday vacation trip", "Keluarga", "family kids wife husband parents child", "Gaji", "salary wage paycheck", "Lembur", "overtime", "Bonus & Tunjangan", "bonus allowance",
        "Freelance & Proyek", "freelance project", "Bisnis & Usaha", "business sales store", "Hadiah & Pemberian", "gift present", "Pendapatan Lainnya", "income", "Tabungan", "savings saving", "Dana Darurat", "emergency", "Investasi", "stock stocks crypto fund bonds", "Emas", "gold", "Hasil Investasi", "dividend interest return"};
    /** Kata kunci untuk mencari dan menebak kategori; dalam bahasa Inggris ditambah kata Inggrisnya. */
    static String words(Cat c) {
        if (!L.en) return c.words;
        for (int i = 0; i < WORDS.length; i += 2) if (WORDS[i].equals(c.name)) return c.words + " " + WORDS[i + 1];
        return c.words;
    }
    /** Nama ikon garis, "" kalau tidak dikenal. */
    static String art(String cat) { Object[] v = ART.get(name(cat)); return v == null ? "" : (String) v[0]; }

    private static void o(String i, String n, String c, String w) { reg(OUT, i, n, c, w); }
    private static void i(String i, String n, String c, String w) { reg(IN, i, n, c, w); }
    private static void v(String i, String n, String c, String w) { reg(INV, i, n, c, w); }
    private static void reg(List<Cat> l, String i, String n, String c, String w) {
        Cat k = new Cat(i, n, c, w);
        l.add(k); COLOR.put(k.val, k.color);
    }

    static int color(String cat) {
        Integer c = COLOR.get(cat);
        return c != null ? c : FALLBACK[Math.floorMod(cat.hashCode(), FALLBACK.length)];
    }
    /** Warna kategori yang dikenal, 0 kalau tidak ada di daftar. */
    static int known(String cat) { Integer c = COLOR.get(cat); return c == null ? 0 : c; }
    static String name(String cat) {
        int i = cat.indexOf(' ');
        return i > 0 && !Character.isLetterOrDigit(cat.charAt(0)) ? cat.substring(i + 1) : cat.length() == 0 ? "Lainnya" : cat;
    }
    static String icon(String cat) {
        int i = cat.indexOf(' ');
        return i > 0 && !Character.isLetterOrDigit(cat.charAt(0)) ? cat.substring(0, i) : "💸";
    }

    static final String[] SERVIS = {"Ganti Oli", "Servis Rutin", "Ganti Ban", "Ganti Aki", "Rem", "Rantai / V-Belt", "Cuci", "Pajak / STNK", "Lainnya"};
    static final String[][] DIGITAL = {
        {"Pulsa & Internet", "Isi Pulsa", "Paket Data / Kuota", "Paket Telepon & SMS", "Kartu Perdana / SIM", "Voucher Data"},
        {"Streaming Video", "YouTube Premium", "Netflix", "Disney+ Hotstar", "Vidio", "WeTV", "iQIYI", "Prime Video", "HBO Max", "Viu", "Streaming Video Lainnya"},
        {"Musik & Audio", "Spotify", "YouTube Music", "Apple Music", "Joox", "Podcast / Audiobook"},
        {"Cloud & Penyimpanan", "Google One", "iCloud", "Dropbox", "OneDrive"},
        {"AI & Produktivitas", "ChatGPT", "Claude", "Gemini", "Copilot", "Canva", "Notion", "Microsoft 365", "Adobe", "CapCut Pro", "Aplikasi Produktivitas Lain"},
        {"Game", "Top Up Game", "Steam / Epic", "PlayStation / Xbox / Nintendo", "Game Pass / PS Plus", "Voucher Google Play / App Store", "In-App Purchase"},
        {"Sosial & Bacaan", "Telegram Premium", "X Premium", "LinkedIn Premium", "E-Book / Kindle", "Berita / Majalah Digital"},
        {"Keamanan & Teknis", "VPN", "Antivirus", "Password Manager", "Domain", "Hosting / VPS"},
        {"Lainnya", "Langganan Lainnya", "Aplikasi Berbayar", "Donasi / Support Kreator"}
    };
    static boolean isVehicle(String c) { return c.contains("Transport") || c.contains("Perawatan Kendaraan"); }
    static boolean isDigital(String c) { return c.contains("Digital & Subscription"); }
    private Cats() {}
}
