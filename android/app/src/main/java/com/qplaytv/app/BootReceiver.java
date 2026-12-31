package com.qplaytv.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

// The device has just started: opens the application when its user asked for it in the settings
// ("Start with the device", off by default). The choice is kept by MainActivity (Bridge.setAutostart).
// Android 10 and later let an application in the background open a screen only when its user allowed it
// to "display over other apps": without that the start is refused, silently.
public class BootReceiver extends BroadcastReceiver {
    static final String PREFS = "qplaytv";
    static final String AUTOSTART = "autostart";

    @Override public void onReceive(Context context, Intent intent) {
        String action = intent == null ? null : intent.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(action) && !"android.intent.action.QUICKBOOT_POWERON".equals(action)) { return; }
        if (!context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(AUTOSTART, false)) { return; }
        Intent start = new Intent(context, MainActivity.class);
        start.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            context.startActivity(start);
        } catch (RuntimeException e) {
            // refused by the device: nothing to do about it here
        }
    }
}
