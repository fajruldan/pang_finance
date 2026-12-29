package id.xdape.app;

import android.graphics.Color;

/** Tampilan yang bisa dipilih sendiri di Menu, Tampilan: warna, gaya ikon, dan bentuk menu bawah. */
final class Tema {
    static final String[] NAMA = {"Biru", "Hijau", "Toska", "Ungu", "Jingga", "Merah muda", "Kopi", "Netral", "Aurora", "Senja", "Samudra", "Beri"};
    /** Warna utama dan pasangannya; empat terakhir campuran dua warna. */
    static final int[][] WARNA = {{0xff1f66e0}, {0xff14804a}, {0xff0b7a78}, {0xff6b4fcb}, {0xffb4500b}, {0xffc22f6e}, {0xff7a5232}, {0xff3c4654},
            {0xff14804a, 0xff1f66e0}, {0xffb4500b, 0xffc22f6e}, {0xff0b7a78, 0xff2c5fd6}, {0xff6b4fcb, 0xffc22f6e}};
    static final String[] IKON = {"Vibrant", "Pastel", "Senja", "Laut", "Ikut warna tema"};
    static final String[][] BAR = {{"Penuh", "menempel di bawah"}, {"Melayang", "tombol tambah terpisah"}, {"Kapsul", "tombol tambah di tengah"}};
    static final int PENUH = 0, MELAYANG = 1, KAPSUL = 2;
    private static final int[] SENJA = {0xffd9480f, 0xffe0218a, 0xffc2410c, 0xffbe185d, 0xffb45309}, LAUT = {0xff0797b8, 0xff1877f2, 0xff0f766e, 0xff4f46e5, 0xff0369a1};

    // yang dipasang sekarang
    static int warna, ikon, bar;
    static void load() {
        android.content.SharedPreferences p = App.prefs();
        warna = Math.floorMod(p.getInt("warna", 0), WARNA.length);
        ikon = Math.floorMod(p.getInt("ikon", 0), IKON.length);
        bar = Math.floorMod(p.getInt("bar", 0), BAR.length);
    }
    static String ringkas() { int t = App.prefs().getInt("theme", 0); return NAMA[warna] + ", " + (t == 0 ? "ikut HP" : t == 1 ? "mode terang" : "mode gelap"); }

    static int mix(int x, int y, float r) {
        return Color.rgb(Math.round(Color.red(x) + (Color.red(y) - Color.red(x)) * r), Math.round(Color.green(x) + (Color.green(y) - Color.green(x)) * r), Math.round(Color.blue(x) + (Color.blue(y) - Color.blue(x)) * r));
    }

    /** Satu susunan warna lengkap. Merah dan hijau transaksi tidak ikut warna tema. */
    static final class Set {
        final int surf, ink, sub, line, hero, tint, field, card, sheet, off, a, b, a2, b2, link, green, red, amber;
        Set(int k, boolean dark) {
            int[] w = WARNA[k];
            a = w[0];
            b = w.length > 1 ? w[1] : a;
            if (dark) {
                surf = 0xff000000; green = 0xff4fdc94; red = 0xffff8a7c; amber = 0xffffc857;
                if (k < 2) {                                            // biru dan hijau: warna yang sudah dipoles di rancangan
                    boolean h = k == 1;
                    ink = h ? 0xffeefaf2 : 0xffeff6ff; sub = h ? 0xffa7c4b3 : 0xffa9bdd3; line = h ? 0xff16291e : 0xff1a2838;
                    hero = h ? 0xff0a2015 : 0xff0b1a2e; tint = h ? 0xff10291c : 0xff14243a; field = h ? 0xff0e1f16 : 0xff101c2c;
                    card = h ? 0xff122e20 : 0xff13233a; sheet = h ? 0xff0b1410 : 0xff0c1116; off = h ? 0xff53695d : 0xff556477;
                    a2 = b2 = h ? 0xff1d5e3b : 0xff1f4c8f; link = h ? 0xff7fdca6 : 0xff84b8ff;
                } else {
                    ink = 0xfff3f7fb; sub = 0xffb3bdc9; line = 0xff26303b; off = 0xff5d6876;
                    hero = mix(a, 0xff000000, .8f); tint = mix(a, 0xff0a0d12, .82f); field = mix(a, 0xff0a0d12, .88f); card = mix(a, 0xff0a0d12, .74f); sheet = mix(a, 0xff0a0d12, .94f);
                    a2 = mix(a, 0xff000000, .45f); b2 = mix(b, 0xff000000, .45f); link = mix(a, 0xffffffff, .5f);
                }
            } else {
                surf = card = sheet = 0xffffffff; green = 0xff127a45; red = 0xffcc3325; amber = 0xff8a5a00;
                if (k < 2) {
                    boolean h = k == 1;
                    ink = h ? 0xff0c2e1e : 0xff0e2a47; sub = h ? 0xff456354 : 0xff4a6480; line = h ? 0xffe0ede5 : 0xffe6eef7;
                    hero = h ? 0xffdbf2e3 : 0xffddecff; tint = h ? 0xffe4f4ea : 0xffe8f2ff; field = h ? 0xfff0f8f3 : 0xfff1f6fc; off = h ? 0xffa3b5ab : 0xffa6b4c4;
                    a2 = b2 = h ? 0xff86d3a5 : 0xff8dbeff; link = h ? 0xff0f7041 : 0xff1b5ccb;
                } else {
                    ink = mix(a, 0xff081420, .78f); sub = mix(a, 0xff4b5866, .75f); line = mix(a, 0xffffffff, .86f); off = mix(sub, 0xffffffff, .5f);
                    hero = mix(a, 0xffffffff, .84f); tint = mix(a, 0xffffffff, .9f); field = mix(a, 0xffffffff, .94f);
                    a2 = mix(a, 0xffffffff, .5f); b2 = mix(b, 0xffffffff, .5f); link = a;
                }
            }
        }
    }

    /** Alas dan garis untuk ikon berwarna: {alas, garis}. key menentukan warna mana yang didapat di gaya Senja dan Laut. */
    static int[] badge(int color, int key, int gaya, boolean dark, int accent) {
        switch (gaya) {
            case 1: return dark ? new int[]{mix(color, 0xff000000, .7f), mix(color, 0xffffffff, .45f)} : new int[]{mix(color, 0xffffffff, .8f), mix(color, 0xff000000, .2f)};
            case 2: return new int[]{SENJA[Math.floorMod(key, 5)], 0xffffffff};
            case 3: return new int[]{LAUT[Math.floorMod(key, 5)], 0xffffffff};
            case 4: return new int[]{accent, 0xffffffff};
            default: return new int[]{color, 0xffffffff};
        }
    }
    private Tema() {}
}
