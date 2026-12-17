package com.cupid.dating;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.os.SystemClock;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class CupidAlarmReceiver extends BroadcastReceiver {

    public static final String ACTION_CHECK_UNREAD = "com.cupid.dating.ACTION_CHECK_UNREAD";
    public static final String NOTIF_CHANNEL_ID = "cupid_alerts_v4";
    private static final ExecutorService executor = Executors.newCachedThreadPool();

    public static void scheduleNext(Context context, long delayMs) {
        if (context == null) return;
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;

            Intent intent = new Intent(context, CupidAlarmReceiver.class);
            intent.setAction(ACTION_CHECK_UNREAD);

            PendingIntent pi = PendingIntent.getBroadcast(
                context,
                101,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0)
            );

            long triggerAt = SystemClock.elapsedRealtime() + delayMs;

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    if (am.canScheduleExactAlarms()) {
                        am.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
                    } else {
                        am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
                    }
                } else {
                    am.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
                }
            } else {
                am.set(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
            }
        } catch (Exception e) {
            // Fallback to non-exact allowWhileIdle if exact permission restriction occurs
            try {
                AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
                if (am != null) {
                    Intent intent = new Intent(context, CupidAlarmReceiver.class);
                    intent.setAction(ACTION_CHECK_UNREAD);
                    PendingIntent pi = PendingIntent.getBroadcast(
                        context,
                        101,
                        intent,
                        PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0)
                    );
                    long triggerAt = SystemClock.elapsedRealtime() + delayMs;
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
                    } else {
                        am.set(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
                    }
                }
            } catch (Exception ignored) {}
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        final PendingResult pendingResult = goAsync();
        final Context appContext = context.getApplicationContext();

        executor.execute(() -> {
            PowerManager.WakeLock wakeLock = null;
            try {
                PowerManager pm = (PowerManager) appContext.getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "cupid:alarm_check_lock");
                    wakeLock.acquire(15000); // 15 seconds max
                }

                if (!MainActivity.isAppInForeground) {
                    checkUnreadAndNotify(appContext);
                }
            } catch (Exception ignored) {
            } finally {
                // Schedule next alarm check every 2 minutes instead of 4 seconds to protect server quota
                scheduleNext(appContext, 120000);

                if (wakeLock != null && wakeLock.isHeld()) {
                    try {
                        wakeLock.release();
                    } catch (Exception ignored) {}
                }
                try {
                    pendingResult.finish();
                } catch (Exception ignored) {}
            }
        });
    }

    private void checkUnreadAndNotify(Context context) {
        try {
            if (MainActivity.isAppInForeground) return;
            SharedPreferences prefs = context.getSharedPreferences("cupid_app_prefs", Context.MODE_PRIVATE);
            long now = System.currentTimeMillis();
            long lastCheck = prefs.getLong("last_unread_check_ts", 0L);
            if (now - lastCheck < 90000L) return;
            prefs.edit().putLong("last_unread_check_ts", now).apply();

            String userId = prefs.getString("cupid_user_id", null);

            // Fallback: check cookie if not in SharedPreferences
            if (userId == null || userId.isEmpty()) {
                String cookies = android.webkit.CookieManager.getInstance().getCookie("https://cupid-swipe.vercel.app");
                if (cookies != null) {
                    for (String c : cookies.split(";")) {
                        c = c.trim();
                        if (c.startsWith("cupid_user_id=")) {
                            userId = c.substring("cupid_user_id=".length());
                            prefs.edit().putString("cupid_user_id", userId).apply();
                            break;
                        }
                    }
                }
            }

            if (userId == null || userId.isEmpty()) return;

            URL url = new URL("https://cupid-swipe.vercel.app/api/check-unread?userId=" + userId);
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(6000);
            conn.setReadTimeout(6000);

            int responseCode = conn.getResponseCode();
            if (responseCode == 200) {
                BufferedReader in = new BufferedReader(new InputStreamReader(conn.getInputStream()));
                StringBuilder response = new StringBuilder();
                String inputLine;
                while ((inputLine = in.readLine()) != null) {
                    response.append(inputLine);
                }
                in.close();

                JSONObject json = new JSONObject(response.toString());
                if (json.optBoolean("success", false)) {
                    // 1. Process Messages (Show each message individually, never repeat)
                    JSONArray messages = json.optJSONArray("messages");
                    if (messages != null && messages.length() > 0) {
                        for (int i = 0; i < messages.length(); i++) {
                            JSONObject m = messages.getJSONObject(i);
                            String mId = m.getString("id");
                            if (!isAlreadyNotified(prefs, "notified_msg_ids", mId)) {
                                markAsNotified(prefs, "notified_msg_ids", mId);
                                String senderName = m.optString("senderName", "Someone");
                                String content = m.optString("content", "Sent you a message");
                                String matchId = m.optString("matchId", "");

                                // If app is currently OPEN in foreground, webview shows sleek in-app alert!
                                if (MainActivity.isAppInForeground) {
                                    continue;
                                }

                                // If user is currently chatting with this person, do not notify!
                                if (MainActivity.activeChatUrl != null && ("/chat/" + matchId).equals(MainActivity.activeChatUrl)) {
                                    continue;
                                }

                                postNotification(
                                    context,
                                    "Cupid • " + senderName,
                                    content,
                                    "/chat/" + matchId,
                                    Math.abs(mId.hashCode())
                                );
                            }
                        }
                    }

                    // 2. Process Likes
                    JSONArray likes = json.optJSONArray("likes");
                    if (likes != null && likes.length() > 0) {
                        for (int i = 0; i < likes.length(); i++) {
                            JSONObject l = likes.getJSONObject(i);
                            String lId = l.getString("id");
                            if (!isAlreadyNotified(prefs, "notified_like_ids", lId)) {
                                markAsNotified(prefs, "notified_like_ids", lId);
                                if (MainActivity.isAppInForeground) {
                                    continue;
                                }
                                String senderName = l.optString("senderName", "Someone");
                                postNotification(
                                    context,
                                    "Cupid • New Like",
                                    senderName + " liked your profile",
                                    "/matches?tab=likes",
                                    Math.abs(lId.hashCode())
                                );
                            }
                        }
                    }

                    // 3. Process Matches
                    JSONArray matches = json.optJSONArray("matches");
                    if (matches != null && matches.length() > 0) {
                        for (int i = 0; i < matches.length(); i++) {
                            JSONObject match = matches.getJSONObject(i);
                            String matchRowId = match.getString("id");
                            if (!isAlreadyNotified(prefs, "notified_match_ids", matchRowId)) {
                                markAsNotified(prefs, "notified_match_ids", matchRowId);
                                if (MainActivity.isAppInForeground) {
                                    continue;
                                }
                                String partnerName = match.optString("partnerName", "Someone");
                                postNotification(
                                    context,
                                    "Cupid • New Match",
                                    "You and " + partnerName + " matched",
                                    "/chat/" + matchRowId,
                                    Math.abs(matchRowId.hashCode())
                                );
                            }
                        }
                    }
                }
            }
            conn.disconnect();
        } catch (Exception ignored) {}
    }

    private boolean isAlreadyNotified(SharedPreferences prefs, String key, String id) {
        if (prefs == null) return false;
        Set<String> set = prefs.getStringSet(key, null);
        return set != null && set.contains(id);
    }

    private void markAsNotified(SharedPreferences prefs, String key, String id) {
        if (prefs == null) return;
        Set<String> set = prefs.getStringSet(key, null);
        Set<String> updated = set != null ? new HashSet<>(set) : new HashSet<>();
        updated.add(id);
        if (updated.size() > 300) {
            ArrayList<String> list = new ArrayList<>(updated);
            updated = new HashSet<>(list.subList(list.size() - 150, list.size()));
        }
        prefs.edit().putStringSet(key, updated).apply();
    }

    private void postNotification(Context context, String title, String body, String url, int notifId) {
        try {
            ensureNotificationChannel(context);

            Intent intent = new Intent(context, MainActivity.class);
            if (url != null && !url.isEmpty()) {
                intent.setData(Uri.parse(url.startsWith("http") ? url : ("https://cupid-swipe.vercel.app" + url)));
            }
            intent.setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);

            PendingIntent pendingIntent = PendingIntent.getActivity(
                context,
                notifId,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0)
            );

            NotificationCompat.Builder builder = new NotificationCompat.Builder(context, NOTIF_CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_cupid_notification)
                .setColor(0xFFFF5A36)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setAutoCancel(true)
                .setContentIntent(pendingIntent)
                .setDefaults(NotificationCompat.DEFAULT_ALL)
                .setVibrate(new long[]{0, 250, 150, 250});

            NotificationManagerCompat manager = NotificationManagerCompat.from(context);
            manager.notify(notifId, builder.build());
        } catch (Exception ignored) {}
    }

    public static void ensureNotificationChannel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = context.getSystemService(NotificationManager.class);
            if (nm != null && nm.getNotificationChannel(NOTIF_CHANNEL_ID) == null) {
                NotificationChannel channel = new NotificationChannel(
                    NOTIF_CHANNEL_ID,
                    "Cupid Messages & Matches",
                    NotificationManager.IMPORTANCE_HIGH
                );
                channel.setDescription("Direct messages, matches, and profile activity");
                channel.enableVibration(true);
                channel.setVibrationPattern(new long[]{0, 250, 150, 250});
                channel.enableLights(true);
                channel.setLightColor(0xFFFF5A36);
                channel.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
                channel.setShowBadge(true);
                channel.setBypassDnd(true);
                nm.createNotificationChannel(channel);
            }
        }
    }
}
