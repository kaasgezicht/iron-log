package nl.kaasgezicht.sporton;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

/**
 * Rest timer outside the app:
 *  - an ongoing, silent notification whose clock counts down by itself (lock screen too)
 *  - an exact alarm that, when the rest is over, posts a loud "Rest over" notification
 *    (sound + vibration) unless SPORTON is on screen (then the app beeps itself).
 */
public class RestTimer extends BroadcastReceiver {

    static final String EXTRA_ACTION = "sporton_action";
    static final String CH_COUNT = "rest_countdown", CH_DONE = "rest_done";
    static final int ID_COUNT = 7001, ID_DONE = 7002;
    private static final String PREFS = "sporton_rest";

    static void channels(Context c) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel count = new NotificationChannel(CH_COUNT, "Rest countdown", NotificationManager.IMPORTANCE_LOW);
        count.setDescription("The rest timer on your lock screen while you catch your breath");
        count.setShowBadge(false);
        count.setSound(null, null);
        nm.createNotificationChannel(count);
        NotificationChannel done = new NotificationChannel(CH_DONE, "Rest over", NotificationManager.IMPORTANCE_HIGH);
        done.setDescription("Sound and vibration when it's time for the next set");
        done.enableVibration(true);
        done.setVibrationPattern(new long[]{0, 300, 150, 300, 150, 600});
        done.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION),
            new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        done.setLockscreenVisibility(NotificationCompat.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(done);
    }

    private static PendingIntent openApp(Context c, String action, int req) {
        Intent i = new Intent(c, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (action != null) i.putExtra(EXTRA_ACTION, action);
        return PendingIntent.getActivity(c, req, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent alarmIntent(Context c) {
        Intent i = new Intent(c, RestTimer.class);
        return PendingIntent.getBroadcast(c, 1, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void start(Context c, long endAt, String title, String body, boolean next) {
        channels(c);
        c.getSharedPreferences(PREFS, 0).edit()
            .putString("title", title).putString("body", body).putBoolean("next", next).apply();
        NotificationManagerCompat nm = NotificationManagerCompat.from(c);
        nm.cancel(ID_DONE);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CH_COUNT)
            .setSmallIcon(R.drawable.ic_stat_sporton)
            .setColor(0xFFE8661A)
            .setContentTitle(title)
            .setContentText(body)
            .setWhen(endAt)
            .setShowWhen(true)
            .setUsesChronometer(true)
            .setChronometerCountDown(true)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setTimeoutAfter(Math.max(1000, endAt - System.currentTimeMillis() + 1000))
            .setContentIntent(openApp(c, null, 10));
        if (next) b.addAction(0, "Next set", openApp(c, "next", 11));
        try { nm.notify(ID_COUNT, b.build()); } catch (SecurityException e) { /* notifications not allowed */ }

        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        PendingIntent pi = alarmIntent(c);
        boolean exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms();
        if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endAt, pi);
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endAt, pi);
    }

    static void cancelAll(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.cancel(alarmIntent(c));
        NotificationManagerCompat nm = NotificationManagerCompat.from(c);
        nm.cancel(ID_COUNT);
        nm.cancel(ID_DONE);
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        NotificationManagerCompat nm = NotificationManagerCompat.from(c);
        nm.cancel(ID_COUNT);
        if (SportonPlugin.foreground) return;   // the app is on screen and beeps itself
        channels(c);
        SharedPreferences p = c.getSharedPreferences(PREFS, 0);
        boolean next = p.getBoolean("next", true);
        String title = p.getString("title", "Rest");
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CH_DONE)
            .setSmallIcon(R.drawable.ic_stat_sporton)
            .setColor(0xFFE8661A)
            .setContentTitle(next ? "Rest over · next set! 💪" : title + " done")
            .setContentText(next ? "Tap to log your next set." : "Tap to go back to SPORTON.")
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setVibrate(new long[]{0, 300, 150, 300, 150, 600})
            .setDefaults(NotificationCompat.DEFAULT_SOUND)
            .setAutoCancel(true)
            .setTimeoutAfter(10 * 60 * 1000)
            .setContentIntent(openApp(c, null, 12));
        if (next) b.addAction(0, "Next set", openApp(c, "next", 13));
        try { nm.notify(ID_DONE, b.build()); } catch (SecurityException e) { /* notifications not allowed */ }
    }
}
