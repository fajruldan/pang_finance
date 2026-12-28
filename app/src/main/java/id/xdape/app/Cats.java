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
