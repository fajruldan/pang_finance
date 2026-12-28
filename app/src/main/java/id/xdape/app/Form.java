package id.xdape.app;

import android.content.Context;
import android.text.Editable;
import android.text.InputFilter;
import android.text.InputType;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Kolom isian. */
final class Form {
    interface Change { void on(); }

    static void label(LinearLayout p, String s) { Ui.add(p, Ui.text(p.getContext(), s, 13, Ui.sub, 7), Ui.M, Ui.W, 0, 2, 18, 0, 8); }

    static EditText input(Context c, String hint, int type, int max) {
        EditText e = new EditText(c);
        e.setHint(hint);
        e.setHintTextColor(Ui.muted);
        e.setTextColor(Ui.text);
        Ui.size(e, 16);
        e.setTypeface(Ui.font(5));
        e.setInputType(type);
        e.setTypeface(Ui.font(5));                 // tipe password mengganti huruf ke monospace
        e.setSingleLine((type & InputType.TYPE_TEXT_FLAG_MULTI_LINE) == 0);
        e.setBackground(Ui.box(Ui.surface, 16, Ui.line));
        e.setMinHeight(Ui.dp(54));
        Ui.pad(e, 16, 0, 16, 0);
        e.setFilters(new InputFilter[]{new InputFilter.LengthFilter(max)});
        return e;
    }
    static EditText words(LinearLayout p, String label, String hint, String val) {
        label(p, label);
        EditText e = input(p.getContext(), hint, InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES, 200);
        e.setText(val);
        p.addView(e, new LinearLayout.LayoutParams(Ui.M, Ui.W));
        return e;
    }
    static EditText money(LinearLayout p, String label, long val) {
        label(p, label);
        EditText e = input(p.getContext(), "0", InputType.TYPE_CLASS_NUMBER, 20);
        Ui.size(e, 20);
        e.setTypeface(Ui.font(7));
        thousands(e, null);
        if (val > 0) e.setText(Fmt.num(val));
        p.addView(e, new LinearLayout.LayoutParams(Ui.M, Ui.W));
        return e;
    }
    /** Titik ribuan muncul sendiri saat mengetik. */
    static void thousands(final EditText e, final Change ch) {
        e.setKeyListener(android.text.method.DigitsKeyListener.getInstance("0123456789."));
        e.setRawInputType(InputType.TYPE_CLASS_NUMBER);
        e.addTextChangedListener(new TextWatcher() {
            boolean busy;
            @Override public void beforeTextChanged(CharSequence s, int a, int b, int c) { }
            @Override public void onTextChanged(CharSequence s, int a, int b, int c) { }
            @Override public void afterTextChanged(Editable s) {
                if (busy) return;
                busy = true;
                int right = 0;                       // jumlah angka di kanan kursor, supaya kursor tidak melompat
                int cur = Math.max(0, e.getSelectionEnd());
                for (int i = cur; i < s.length(); i++) if (s.charAt(i) != '.') right++;
                long n = Fmt.digits(s);
                String f = n > 0 ? Fmt.num(n) : "";
                if (!f.contentEquals(s)) {
                    s.replace(0, s.length(), f);
                    int pos = s.length();
                    while (right > 0 && pos > 0) { pos--; if (s.charAt(pos) != '.') right--; }
                    e.setSelection(Math.min(pos, s.length()));
                }
                busy = false;
                if (ch != null) ch.on();
            }
        });
    }
    static void watch(EditText e, final Change ch) {
        e.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int a, int b, int c) { }
            @Override public void onTextChanged(CharSequence s, int a, int b, int c) { }
            @Override public void afterTextChanged(Editable s) { ch.on(); }
        });
    }

    static final int PASS = InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD;
    /** Kolom password dengan tombol mata. */
    static EditText password(LinearLayout p, String hint, int top) {
        Context c = p.getContext();
        final EditText e = input(c, hint, PASS, 200);
        e.setTransformationMethod(android.text.method.PasswordTransformationMethod.getInstance());
        Ui.pad(e, 16, 0, 54, 0);
        FrameLayout f = new FrameLayout(c);
        f.addView(e, Ui.fl(Ui.M, Ui.W, 0));
        final ImageView eye = Ui.icon(c, "eye", Ui.muted, 21);
        eye.setContentDescription("Lihat password");
        eye.setOnClickListener(v -> {
            boolean hidden = e.getTransformationMethod() != null;
            e.setTransformationMethod(hidden ? null : android.text.method.PasswordTransformationMethod.getInstance());
            eye.setImageDrawable(new Icon(hidden ? "eye-off" : "eye", hidden ? Ui.green : Ui.muted, Ui.dp(21)));
            eye.setContentDescription(hidden ? "Sembunyikan password" : "Lihat password");
            e.setSelection(e.length());
        });
        f.addView(eye, Ui.fl(52, 54, Gravity.END | Gravity.CENTER_VERTICAL));
        Ui.add(p, f, top);
        return e;
    }

    /** Baris yang membuka pilihan saat disentuh. */
    static TextView picker(LinearLayout p, String label, String icon, String val, Runnable r) {
        Context c = p.getContext();
        if (label != null) label(p, label);
        LinearLayout l = Ui.row(c);
        l.setBackground(Ui.box(Ui.surface, 16, Ui.line));
        l.setMinimumHeight(Ui.dp(54));
        Ui.pad(l, 16, 0, 12, 0);
        Ui.add(l, Ui.icon(c, icon, Ui.muted, 20), 20, 20, 0, 0, 0, 12, 0);
        TextView t = Ui.grow(l, Ui.one(Ui.text(c, val, 16, Ui.text, 5)), 0);
        Ui.add(l, Ui.icon(c, "chevron-right", Ui.muted, 18), 20, 20, 0, 6, 0, 0, 0);
        Ui.press(l, r);
        p.addView(l, new LinearLayout.LayoutParams(Ui.M, Ui.W));
        return t;
    }

    /** Dua pilihan berdampingan, mis. Pengeluaran / Pemasukan. */
    static final class Two extends LinearLayout {
        private final TextView a, b; boolean second; private final Change ch;
        Two(Context c, String x, String y, boolean second, Change ch) {
            super(c);
            this.ch = ch;
            setBackground(Ui.box(Ui.raised, 18));
            Ui.pad(this, 4, 4, 4, 4);
            a = Ui.center(Ui.fit(c, x, 14.5f, Ui.sub, 7));
            b = Ui.center(Ui.fit(c, y, 14.5f, Ui.sub, 7));
            Ui.add(this, a, 0, 44, 1, 0, 0, 0, 0);
            Ui.add(this, b, 0, 44, 1, 0, 0, 0, 0);
            a.setOnClickListener(v -> set(false));
            b.setOnClickListener(v -> set(true));
            this.second = second;
            paint();
        }
        void set(boolean s) { if (s == second) return; second = s; paint(); ch.on(); }
        private void paint() {
            a.setBackground(second ? Ui.none() : Ui.box(Ui.redBg, 14));
            b.setBackground(second ? Ui.box(Ui.greenBg, 14) : Ui.none());
            a.setTextColor(second ? Ui.muted : Ui.red);
            b.setTextColor(second ? Ui.green : Ui.muted);
        }
    }

    /** Hanya untuk sentuhan pengguna. Jangan dipanggil saat halaman atau form baru dibuka. */
    static void keyboard(final EditText e) {
        e.requestFocus();
        e.setSelection(e.length());
        e.postDelayed(() -> { InputMethodManager m = (InputMethodManager) e.getContext().getSystemService(Context.INPUT_METHOD_SERVICE); if (m != null) m.showSoftInput(e, 0); }, 260);
    }
    static void hide(View v) {
        InputMethodManager m = (InputMethodManager) v.getContext().getSystemService(Context.INPUT_METHOD_SERVICE);
        if (m != null) m.hideSoftInputFromWindow(v.getWindowToken(), 0);
        v.clearFocus();
    }
    private Form() {}
}
