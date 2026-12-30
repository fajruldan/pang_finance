package id.xdape.app;

import org.json.JSONException;
import org.json.JSONObject;

/** Satu transaksi. Tidak pernah diubah di tempat: mengedit berarti membuat objek baru dengan id yang sama. */
final class Tx {
    static final int DESC = 1000;           // batas huruf keterangan; sama dengan api/data.js dan app.js di situs
    final String id, desc, cat, icon, date, time, svc;
    final String wallet, to;                // dompet yang dipakai (kosong = dompet utama); to terisi = pindah uang dari wallet ke to
    final boolean income;
    final long amount;
    final int km;
    boolean synced;
    private long hash;

    Tx(String id, boolean income, String desc, String cat, String icon, long amount, String date, String time, int km, String svc) {
        this(id, income, desc, cat, icon, amount, date, time, km, svc, "", "");
    }
    Tx(String id, boolean income, String desc, String cat, String icon, long amount, String date, String time, int km, String svc, String wallet, String to) {
        this.id = clip(id, 64);
        this.income = income;
        this.desc = clip(desc, DESC);
        this.cat = clip(cat, 60);
        this.icon = clip(icon, 16);
        this.amount = amount;
        this.date = date;
        this.time = time != null && time.length() >= 5 && time.charAt(2) == ':' ? time.substring(0, 5) : "";
        this.km = km > 0 && km <= 9999999 ? km : 0;
        this.svc = clip(svc, 40);
        this.to = clip(to, 40);
        this.wallet = this.to.length() == 0 && Dompet.MAIN.equals(wallet) ? "" : clip(wallet, 40);
    }

    static String clip(String s, int n) {
        if (s == null) return "";
        s = s.replace("\u0000", "");
        return s.length() > n ? s.substring(0, n) : s;
    }

    static Tx fromJson(JSONObject o) {
        String d = o.optString("date", "");
        if (!Fmt.valid(d)) return null;
        return new Tx(o.optString("id"), "income".equals(o.optString("type")), o.optString("desc"), o.optString("cat"), o.optString("icon"),
                Math.round(o.optDouble("amount", 0)), d, o.optString("time"), o.optInt("km"), o.optString("svc"), o.optString("wallet"), "transfer".equals(o.optString("type")) ? o.optString("wallet2") : "");
    }

    JSONObject toJson() throws JSONException {
        JSONObject o = new JSONObject();
        o.put("id", id).put("type", move() ? "transfer" : income ? "income" : "expense").put("desc", desc).put("cat", cat).put("icon", icon)
         .put("amount", amount).put("date", date).put("time", time).put("km", km).put("svc", svc).put("wallet", wallet);
        if (move()) o.put("wallet2", to);
        return o;
    }

    /** Sidik isi transaksi, untuk mengetahui apakah sudah sama dengan yang ada di server. */
    long hash() {
        if (hash == 0) {
            long h = 0xcbf29ce484222325L;
            String s = id + '\u0001' + income + '\u0001' + desc + '\u0001' + cat + '\u0001' + icon + '\u0001' + amount + '\u0001' + date + '\u0001' + time + '\u0001' + km + '\u0001' + svc;
            if (wallet.length() > 0 || to.length() > 0) s += '\u0001' + wallet + '\u0001' + to;      // tanpa dompet: sidiknya sama dengan versi sebelumnya
            for (int i = 0; i < s.length(); i++) { h ^= s.charAt(i); h *= 0x100000001b3L; }
            hash = h == 0 ? 1 : h;
        }
        return hash;
    }

    /** Salinan yang sama persis, hanya dompetnya diganti. */
    Tx in(String w) { return new Tx(id, income, desc, cat, icon, amount, date, time, km, svc, w, ""); }
    boolean move() { return to.length() > 0; }
    boolean valid() { return id.length() > 0 && amount >= 0 && amount <= 10000000000000L && Fmt.valid(date); }
    long signed() { return income ? amount : -amount; }

    /** Baris pertama keterangan, jadi judul di daftar. */
    String title() { int i = desc.indexOf('\n'); return i < 0 ? desc : desc.substring(0, i).trim(); }
    /** Baris sisanya disambung koma: "1. kartu 3, 2. kartu x". */
    String items() { int i = desc.indexOf('\n'); return i < 0 ? "" : desc.substring(i + 1).trim().replaceAll("\\s*\\n\\s*", ", "); }

    boolean matches(String q) {
        return desc.toLowerCase().contains(q) || cat.toLowerCase().contains(q) || L.en && (Cats.say(cat) + " " + L.t(svc)).toLowerCase().contains(q) || svc.toLowerCase().contains(q) || Dompet.on() && wallet.length() > 0 && Dompet.name(wallet).toLowerCase().contains(q)
                || (q.length() > 2 && Long.toString(amount).contains(q.replace(".", "").replace(",", "")));
    }
}
