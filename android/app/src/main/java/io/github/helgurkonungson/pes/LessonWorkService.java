package io.github.helgurkonungson.pes;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;

/**
 * Keeps Chompbook running while a lesson is being prepared with the app in the background
 * (2.1.0). Without it Android freezes the app a few seconds after the learner switches away,
 * and the AI requests stop. A foreground service of type dataSync: it only lives while the
 * lesson's text is being downloaded from the AI, shows an ongoing "Preparing your lesson"
 * notification and stops itself when the web layer says the work is done.
 */
public class LessonWorkService extends Service {

    static final String CHANNEL = "lesson_work";
    static final int NOTIFICATION_ID = 2101;
    static final String EXTRA_TITLE = "title";
    static final String EXTRA_TEXT = "text";
    static final String EXTRA_CHANNEL_NAME = "channelName";
    static final String EXTRA_STOP_LABEL = "stopLabel";
    /** "Stop" on the notification (2.1.2): the web layer stops preparing, the service goes. */
    static final String ACTION_STOP = "io.github.helgurkonungson.pes.LESSON_WORK_STOP";
    /** No lesson takes this long; if the web layer never says "done", don't hang in the shade (2.1.1). */
    static final long MAX_RUN_MS = 20 * 60 * 1000L;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable giveUp = this::stopSelf;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            LessonWorkPlugin.emitStop();
            handler.removeCallbacks(giveUp);
            stopSelf();
            return START_NOT_STICKY;
        }
        String stopLabel = intent != null ? intent.getStringExtra(EXTRA_STOP_LABEL) : null;
        String title = intent != null ? intent.getStringExtra(EXTRA_TITLE) : null;
        String text = intent != null ? intent.getStringExtra(EXTRA_TEXT) : null;
        String channelName = intent != null ? intent.getStringExtra(EXTRA_CHANNEL_NAME) : null;
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm != null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, channelName != null ? channelName : "Lesson preparation", NotificationManager.IMPORTANCE_LOW);
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent tap = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        PendingIntent stop = PendingIntent.getService(this, 1, new Intent(this, LessonWorkService.class).setAction(ACTION_STOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_notify)
            .setContentTitle(title != null ? title : "Chompbook")
            .setContentText(text)
            .setContentIntent(tap)
            .addAction(0, stopLabel != null ? stopLabel : "Stop", stop)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setProgress(0, 0, true)
            .setCategory(NotificationCompat.CATEGORY_PROGRESS)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .build();
        try {
            ServiceCompat.startForeground(this, NOTIFICATION_ID, n, Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q ? ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC : 0);
        } catch (RuntimeException e) {
            // not allowed right now (e.g. started from the background): the lesson still resumes on return
            stopSelf();
        }
        handler.removeCallbacks(giveUp);
        handler.postDelayed(giveUp, MAX_RUN_MS);
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(giveUp);
        super.onDestroy();
    }

    /** Android 15+: dataSync has a daily time limit; a lesson never needs that long, but stop cleanly. */
    @Override
    public void onTimeout(int startId, int fgsType) {
        stopSelf();
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        // the learner swiped the app away: nothing is left to keep alive
        stopSelf();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
