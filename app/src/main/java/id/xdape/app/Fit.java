package id.xdape.app;

import android.content.Context;
import android.graphics.Paint;
import android.util.TypedValue;
import android.view.View;
import android.widget.TextView;

/** Teks satu baris yang mengecil sendiri kalau tempatnya sempit, supaya angka uang tidak pernah terpotong. */
final class Fit extends TextView {
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private float want;
    int cap;                                    // lebar paling besar (px), 0 = selebar tempatnya
    Fit(Context c) { super(c); }
    void want(float px) { want = px; setTextSize(TypedValue.COMPLEX_UNIT_PX, px); }
    @Override protected void onMeasure(int w, int h) {
        float px = want;
        if (View.MeasureSpec.getMode(w) != View.MeasureSpec.UNSPECIFIED) {
            int size = View.MeasureSpec.getSize(w);
            if (cap > 0 && size > cap) w = View.MeasureSpec.makeMeasureSpec(size = cap, View.MeasureSpec.AT_MOST);
            int room = size - getPaddingLeft() - getPaddingRight() - 1;
            p.setTypeface(getTypeface());
            p.setTextSize(want);
            float need = p.measureText(getText().toString());
            if (room > 0 && need > room) px = Math.max(want * .6f, want * room / need * .985f);
        }
        if (Math.abs(px - getTextSize()) > .1f) setTextSize(TypedValue.COMPLEX_UNIT_PX, px);
        super.onMeasure(w, h);
    }
}
