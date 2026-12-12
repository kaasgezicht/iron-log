package nl.kaasgezicht.sporton;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.view.View;
import android.widget.RemoteViews;
import java.io.File;

/** Home-screen widget: shows the picture the web app draws (week grid, streak, next exercise). */
public class SportonWidget extends AppWidgetProvider {

    static File file(Context c) { return new File(c.getFilesDir(), "widget.png"); }

    static void refreshAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, SportonWidget.class));
        if (ids.length > 0) new SportonWidget().onUpdate(c, m, ids);
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        Intent open = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, 20, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Bitmap bmp = null;
        File f = file(c);
        if (f.exists()) bmp = BitmapFactory.decodeFile(f.getAbsolutePath());
        for (int id : ids) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
            if (bmp != null) {
                v.setImageViewBitmap(R.id.widget_img, bmp);
                v.setViewVisibility(R.id.widget_img, View.VISIBLE);
                v.setViewVisibility(R.id.widget_empty, View.GONE);
            }
            v.setOnClickPendingIntent(R.id.widget_root, pi);
            m.updateAppWidget(id, v);
        }
    }
}
