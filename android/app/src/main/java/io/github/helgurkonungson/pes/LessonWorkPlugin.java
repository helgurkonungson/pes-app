package io.github.helgurkonungson.pes;

import android.content.Intent;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Starts and stops LessonWorkService (src/native/background.ts). Failures are reported, never thrown. */
@CapacitorPlugin(name = "LessonWork")
public class LessonWorkPlugin extends Plugin {

    private static LessonWorkPlugin current;

    @Override
    public void load() {
        current = this;
    }

    /** "Stop" was tapped in the notification: tell the web layer (src/native/background.ts). */
    static void emitStop() {
        LessonWorkPlugin p = current;
        if (p != null) p.notifyListeners("stop", new JSObject(), true);
    }

    @PluginMethod
    public void start(PluginCall call) {
        Intent i = new Intent(getContext(), LessonWorkService.class)
            .putExtra(LessonWorkService.EXTRA_TITLE, call.getString("title"))
            .putExtra(LessonWorkService.EXTRA_TEXT, call.getString("text"))
            .putExtra(LessonWorkService.EXTRA_CHANNEL_NAME, call.getString("channelName"))
            .putExtra(LessonWorkService.EXTRA_STOP_LABEL, call.getString("stopLabel"));
        try {
            ContextCompat.startForegroundService(getContext(), i);
            call.resolve();
        } catch (RuntimeException e) {
            // Android 12+ refuses foreground services started from the background
            call.reject("Could not start: " + e.getMessage());
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getContext().stopService(new Intent(getContext(), LessonWorkService.class));
        call.resolve();
    }
}
