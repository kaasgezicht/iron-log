package nl.kaasgezicht.sporton;

import android.app.AlarmManager;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;

/**
 * SPORTON's own native bits, called from js/native.js:
 *  - restStart / restStop: lock-screen countdown + an on-time "rest over" alarm
 *  - widget: the home-screen widget picture (drawn by the web app)
 *  - status / openSettings: exact alarms, battery optimisation, notifications
 * Events: "restAction" {action:"next"} when "Next set" is tapped in a notification.
 */
@CapacitorPlugin(name = "Sporton")
public class SportonPlugin extends Plugin {

    static volatile boolean foreground = false;

    @Override
    public void load() {
        foreground = true;
        handleAction(getActivity() != null ? getActivity().getIntent() : null);
    }

    @Override
    protected void handleOnResume() { foreground = true; }

    @Override
    protected void handleOnPause() { foreground = false; }

    @Override
    protected void handleOnNewIntent(Intent intent) { handleAction(intent); }

    private void handleAction(Intent intent) {
        if (intent == null) return;
        String action = intent.getStringExtra(RestTimer.EXTRA_ACTION);
        if (action == null) return;
        intent.removeExtra(RestTimer.EXTRA_ACTION);
        RestTimer.cancelAll(getContext());
        JSObject d = new JSObject();
        d.put("action", action);
        notifyListeners("restAction", d, true);
    }

    @PluginMethod
    public void restStart(PluginCall call) {
        Long endAt = call.getLong("endAt");
        if (endAt == null) { call.reject("endAt missing"); return; }
        RestTimer.start(getContext(), endAt,
            call.getString("title", "Rest"),
            call.getString("body", ""),
            call.getBoolean("next", true));
        call.resolve();
    }

    @PluginMethod
    public void restStop(PluginCall call) {
        RestTimer.cancelAll(getContext());
        call.resolve();
    }

    @PluginMethod
    public void widget(PluginCall call) {
        String png = call.getString("png");
        if (png == null) { call.reject("png missing"); return; }
        int comma = png.indexOf(',');
        if (comma >= 0) png = png.substring(comma + 1);
        try {
            byte[] bytes = Base64.decode(png, Base64.DEFAULT);
            File tmp = new File(getContext().getFilesDir(), "widget.tmp");
            try (FileOutputStream out = new FileOutputStream(tmp)) { out.write(bytes); }
            File dest = SportonWidget.file(getContext());
            if (!tmp.renameTo(dest)) { call.reject("could not save widget"); return; }
            SportonWidget.refreshAll(getContext());
            JSObject r = new JSObject();
            AppWidgetManager m = AppWidgetManager.getInstance(getContext());
            r.put("placed", m.getAppWidgetIds(new ComponentName(getContext(), SportonWidget.class)).length);
            call.resolve(r);
        } catch (Exception e) {
            call.reject("widget: " + e.getMessage());
        }
    }

    @PluginMethod
    public void status(PluginCall call) {
        Context c = getContext();
        JSObject r = new JSObject();
        boolean exact = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            exact = am == null || am.canScheduleExactAlarms();
        }
        r.put("exact", exact);
        PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
        r.put("battery", pm != null && pm.isIgnoringBatteryOptimizations(c.getPackageName()));
        r.put("notifications", androidx.core.app.NotificationManagerCompat.from(c).areNotificationsEnabled());
        r.put("sdk", Build.VERSION.SDK_INT);
        r.put("maker", Build.MANUFACTURER);
        call.resolve(r);
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        String what = call.getString("what", "app");
        Context c = getContext();
        Intent i;
        Uri pkg = Uri.parse("package:" + c.getPackageName());
        switch (what) {
            case "exact":
                i = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
                    ? new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, pkg)
                    : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg);
                break;
            case "battery":
                // asks "Let SPORTON always run in the background?" (allowed for apps outside the Play Store)
                i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, pkg);
                break;
            case "notifications":
                i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, c.getPackageName());
                break;
            default:
                i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg);
        }
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            c.startActivity(i);
        } catch (Exception e) {
            Intent f = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            c.startActivity(f);
        }
        call.resolve();
    }
}
