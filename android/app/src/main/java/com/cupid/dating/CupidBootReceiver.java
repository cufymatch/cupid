package com.cupid.dating;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class CupidBootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        String action = intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(action)
            || "android.intent.action.QUICKBOOT_POWERON".equals(action)
            || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            
            // Prime background alarm check safely without immediate wake storm
            CupidAlarmReceiver.scheduleNext(context.getApplicationContext(), 30000);

            // Also try starting CupidPushService
            try {
                Intent serviceIntent = new Intent(context.getApplicationContext(), CupidPushService.class);
                context.startService(serviceIntent);
            } catch (Exception ignored) {}
        }
    }
}
