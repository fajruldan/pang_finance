package id.xdape.app;

import android.content.Context;
import android.view.Gravity;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Satu baris transaksi; dipakai ulang oleh daftar Riwayat. */
final class TxRow extends LinearLayout {
    private final FrameLayout ic;
    private final TextView name, items, sub, amt;
    private final ImageView wait;
    private final android.graphics.Paint p = new android.graphics.Paint();
    private String cat;
    boolean rule = true;                          // garis pemisah di bawah baris
    TxRow(Context c) {
        super(c);
        setWillNotDraw(false);
        setGravity(Gravity.CENTER_VERTICAL);
        setMinimumHeight(Ui.dp(60));
        Ui.pad(this, 0, 8, 0, 8);
        ic = new FrameLayout(c);
        Ui.add(this, ic, 42, 42, 0, 0, 0, 12, 0);
        LinearLayout m = Ui.col(c);
        name = Ui.one(Ui.text(c, "", 16, Ui.text, 7));
        sub = Ui.one(Ui.text(c, "", 14, Ui.sub, 5));
        items = Ui.one(Ui.text(c, "", 14, Ui.text, 5));
        m.addView(name);
        Ui.add(m, items, 2);
        Ui.add(m, sub, 2);
        Ui.grow(this, m, 0);
        amt = Ui.text(c, "", 16, Ui.text, 7);
        Ui.add(this, amt, Ui.W, Ui.W, 0, 10, 0, 0, 0);
        wait = Ui.icon(c, "hourglass", Ui.amber, 13);
        wait.setContentDescription("Belum terkirim");
        Ui.add(this, wait, 14, 14, 0, 5, 0, 0, 0);
    }
    @Override protected void onDraw(android.graphics.Canvas c) {
        super.onDraw(c);
        if (!rule) return;
        p.setColor(Ui.line);
        c.drawRect(getPaddingLeft(), getHeight() - Ui.dp(1.5f), getWidth() - getPaddingRight(), getHeight(), p);
    }
    void bind(Tx t, boolean date) {
        if (!t.cat.equals(cat)) { cat = t.cat; ic.removeAllViews(); ic.addView(Cats.badge(getContext(), cat, 42), Ui.fl(42, 42, 0)); }
        name.setText(t.title().length() > 0 ? t.title() : "Tanpa keterangan");
        String more = t.items();
        items.setText(more);
        items.setVisibility(more.length() > 0 ? VISIBLE : GONE);
        String s = Cats.brief(t.cat);
        if (t.svc.length() > 0) s = t.svc + (t.km > 0 ? ", " + Fmt.num(t.km) + " km" : "");
        if (t.wallet.length() > 0 && Dompet.on() && Dompet.actives().size() > 1 && !Dompet.of(t).equals(Dompet.MAIN) && !date) s = Dompet.label(t.wallet) + " · " + s;
        String w = date ? t.date.equals(Fmt.today()) && t.time.length() > 0 ? t.time.replace(':', '.') : Fmt.hariPendek(t.date).replace("Kemarin", "kemarin").replace("Hari ini", "hari ini") : t.time.replace(':', '.');
        sub.setText(s + (w.length() > 0 ? ", " + w : ""));
        boolean hide = Store.flag("hide");
        amt.setText(hide ? "••••" : (t.income ? "+Rp " : "-Rp ") + Fmt.num(t.amount));
        amt.setTextColor(t.income ? Ui.green : Ui.red);
        wait.setVisibility(t.synced || Store.syncError.length() == 0 ? GONE : VISIBLE);
    }
}
