package id.xdape.app;

import android.content.Context;
import android.view.Gravity;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Satu baris transaksi; dipakai ulang oleh daftar Riwayat. */
final class TxRow extends LinearLayout {
    private final TextView ic, name, items, sub, amt;
    private final ImageView wait;
    TxRow(Context c) {
        super(c);
        setGravity(Gravity.CENTER_VERTICAL);
        setMinimumHeight(Ui.dp(66));
        Ui.pad(this, 10, 9, 12, 9);
        ic = Ui.emoji(c, "", 0xff888888, 44);
        Ui.add(this, ic, 44, 44, 0, 0, 0, 12, 0);
        LinearLayout m = Ui.col(c);
        name = Ui.one(Ui.text(c, "", 15, Ui.text, 7));
        sub = Ui.one(Ui.text(c, "", 12.5f, Ui.muted, 5));
        items = Ui.one(Ui.text(c, "", 13, Ui.sub, 5));
        m.addView(name);
        Ui.add(m, items, 4);
        Ui.add(m, sub, 5);
        Ui.grow(this, m, 0);
        amt = Ui.text(c, "", 14.5f, Ui.text, 7);
        Ui.add(this, amt, Ui.W, Ui.W, 0, 10, 0, 0, 0);
        wait = Ui.icon(c, "hourglass", Ui.amber, 13);
        wait.setContentDescription("Belum terkirim");
        Ui.add(this, wait, 14, 14, 0, 5, 0, 0, 0);
    }
    void bind(Tx t, boolean date) {
        ic.setText(t.icon.length() > 0 ? t.icon : Cats.icon(t.cat));
        ic.setBackground(Ui.box(Ui.alpha(Cats.color(t.cat), Ui.dark ? .22f : .20f), 15));
        name.setText(t.title().length() > 0 ? t.title() : "Tanpa keterangan");
        String more = t.items();
        items.setText(more);
        items.setVisibility(more.length() > 0 ? VISIBLE : GONE);
        String s = Cats.name(t.cat);
        if (t.svc.length() > 0) s = t.svc + (t.km > 0 ? ", " + Fmt.num(t.km) + " km" : "");
        if (!date && t.wallet.length() > 0 && Dompet.on() && Dompet.actives().size() > 1 && !Dompet.of(t).equals(Dompet.MAIN)) s = Dompet.label(t.wallet) + " · " + s;
        sub.setText(date ? Fmt.hariPendek(t.date) + " · " + s : (t.time.length() > 0 ? t.time + " · " : "") + s);
        boolean hide = Store.flag("hide");
        amt.setText(hide ? "••••" : (t.income ? "+" : "-") + Fmt.num(t.amount));
        amt.setTextColor(t.income ? Ui.green : Ui.red);
        wait.setVisibility(t.synced || Store.syncError.length() == 0 ? GONE : VISIBLE);
    }
}
