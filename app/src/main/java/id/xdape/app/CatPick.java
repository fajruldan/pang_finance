package id.xdape.app;

import android.text.InputType;
import android.view.Gravity;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.List;

/** Pemilih kategori: petak bergambar dengan pencarian ketik langsung. */
final class CatPick {
    interface Got { void on(String cat); }

    static List<Cats.Cat> all(boolean income) {
        ArrayList<Cats.Cat> l = new ArrayList<>(income ? Cats.IN : Cats.OUT);
        if (Store.flag("invest")) l.addAll(Cats.INV);
        return l;
    }
    static void open(final MainActivity a, final boolean income, final String cur, final Got g) {
        final Sheet s = new Sheet(a, L.t("Pilih kategori"), false);
        final EditText e = Form.input(a, L.t("Cari, misalnya bensin"), InputType.TYPE_CLASS_TEXT, 40);
        s.body.addView(e, new LinearLayout.LayoutParams(Ui.M, Ui.W));
        final LinearLayout grid = Ui.col(a);
        Ui.add(s.body, grid, 8);
        final Got pick = v -> { a.close(s); g.on(v); };
        fill(a, grid, all(income), cur, "", pick);
        Form.watch(e, () -> fill(a, grid, all(income), cur, e.getText().toString().trim().toLowerCase(), pick));
        a.open(s);
    }
    private static void fill(MainActivity a, LinearLayout g, List<Cats.Cat> l, String cur, String q, final Got pick) {
        g.removeAllViews();
        ArrayList<Cats.Cat> hit = new ArrayList<>();
        for (Cats.Cat c : l) if (q.length() == 0 || c.name.toLowerCase().contains(q) || Cats.say(c.val).toLowerCase().contains(q)) hit.add(c);
        if (q.length() > 0) for (Cats.Cat c : l) if (!hit.contains(c) && (" " + c.words).contains(" " + q)) hit.add(c);
        if (hit.isEmpty()) { Ui.add(g, Ui.center(Ui.text(a, L.t("Tidak ada kategori yang cocok"), 14, Ui.muted, 5)), 24); return; }
        LinearLayout r = null;
        for (int i = 0; i < (hit.size() + 2) / 3 * 3; i++) {
            if (i % 3 == 0) { r = Ui.row(a); Ui.add(g, r, 8); }
            LinearLayout c = Ui.col(a);
            c.setGravity(Gravity.CENTER);
            if (i < hit.size()) {
                final Cats.Cat k = hit.get(i);
                boolean on = k.val.equals(cur);
                c.setBackground(on ? Ui.tapLine(Ui.raised, 22, Ui.link) : Ui.tap(Ui.surface, 22));
                c.addView(Cats.badge(a, k.val, 42), new LinearLayout.LayoutParams(Ui.dp(42), Ui.dp(42)));
                TextView t = Ui.center(Ui.text(a, Cats.say(k.val), 13, on ? Ui.link : Ui.text, 7));
                t.setMaxLines(2);
                Ui.pad(t, 4, 0, 4, 0);
                Ui.add(c, t, 7);
                Ui.press(c, () -> pick.on(k.val));
            }
            Ui.add(r, c, 0, 102, 1, i % 3 == 0 ? 0 : 8, 0, 0, 0);
        }
    }
    private CatPick() {}
}
