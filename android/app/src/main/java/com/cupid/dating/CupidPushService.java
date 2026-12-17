package com.cupid.dating;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;
import androidx.annotation.Nullable;
import androidx.core.app.ActivityCompat;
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
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

public class CupidPushService extends Service {

    public static final String NOTIF_CHANNEL_ID = "cupid_alerts_v4";
    private static ScheduledExecutorService scheduler;
    private SharedPreferences prefs;

    @Override
    public void onCreate() {
        super.onCreate();
        prefs = getSharedPreferences("cupid_app_prefs", MODE_PRIVATE);
        createNotificationChannel(this);
        startPolling();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        startPolling();
        return START_STICKY;
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        super.onTaskRemoved(rootIntent);
        CupidAlarmReceiver.scheduleNext(getApplicationContext(), 60000);
    }

    @Override
    public void onDestroy() {
        super.onDestroy();
        CupidAlarmReceiver.scheduleNext(getApplicationContext(), 60000);
    }

    public static void createNotificationChannel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager notificationManager = context.getSystemService(NotificationManager.class);
            if (notificationManager != null) {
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
                notificationManager.createNotificationChannel(channel);
            }
        }
    }

    public synchronized void startPolling() {
        if (scheduler != null && !scheduler.isShutdown()) {
            return;
        }

        scheduler = Executors.newSingleThreadScheduledExecutor();
        // Background check every 2 minutes (foreground uses in-app Supabase Realtime)
        scheduler.scheduleWithFixedDelay(this::checkUnreadNow, 15, 120, TimeUnit.SECONDS);
    }

    public void checkUnreadNow() {
        try {
            if (MainActivity.isAppInForeground) return;
            if (prefs == null) prefs = getSharedPreferences("cupid_app_prefs", MODE_PRIVATE);
            long now = System.currentTimeMillis();
            long lastCheck = prefs.getLong("last_unread_check_ts", 0L);
            if (now - lastCheck < 90000L) return;
            prefs.edit().putLong("last_unread_check_ts", now).apply();

            String userId = prefs.getString("cupid_user_id", null);

            // Fallback to cookie check if not in SharedPreferences yet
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
                    // 1. Process Messages (Show ALL messages individually, persisted to prevent repeats)
                    JSONArray messages = json.optJSONArray("messages");
                    if (messages != null && messages.length() > 0) {
                        for (int i = 0; i < messages.length(); i++) {
                            JSONObject m = messages.getJSONObject(i);
                            String mId = m.getString("id");
                            if (!isAlreadyNotified("notified_msg_ids", mId)) {
                                markAsNotified("notified_msg_ids", mId);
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

                                // Use message ID so every individual message is shown in the shade!
                                postNotification(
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
                            if (!isAlreadyNotified("notified_like_ids", lId)) {
                                markAsNotified("notified_like_ids", lId);
                                if (MainActivity.isAppInForeground) {
                                    continue;
                                }
                                String senderName = l.optString("senderName", "Someone");
                                postNotification(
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
                            if (!isAlreadyNotified("notified_match_ids", matchRowId)) {
                                markAsNotified("notified_match_ids", matchRowId);
                                if (MainActivity.isAppInForeground) {
                                    continue;
                                }
                                String partnerName = match.optString("partnerName", "Someone");
                                postNotification(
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
        } catch (Exception ignored) {
            // Silently handle offline/network issues
        }
    }

    private boolean isAlreadyNotified(String key, String id) {
        if (prefs == null) return false;
        Set<String> set = prefs.getStringSet(key, null);
        return set != null && set.contains(id);
    }

    private void markAsNotified(String key, String id) {
        if (prefs == null) return;
        Set<String> set = prefs.getStringSet(key, null);
        Set<String> updated = set != null ? new HashSet<>(set) : new HashSet<>();
        updated.add(id);
        // Cap set size to 300 to avoid unbounded growth
        if (updated.size() > 300) {
            ArrayList<String> list = new ArrayList<>(updated);
            updated = new HashSet<>(list.subList(list.size() - 150, list.size()));
        }
        prefs.edit().putStringSet(key, updated).apply();
    }

    public void postNotification(String title, String body, String url, int notifId) {
        try {
            createNotificationChannel(this);

            Intent intent = new Intent(this, MainActivity.class);
            if (url != null && !url.isEmpty()) {
                intent.setData(Uri.parse(url.startsWith("http") ? url : ("https://cupid-swipe.vercel.app" + url)));
            }
            intent.setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);

            PendingIntent pendingIntent = PendingIntent.getActivity(
                this,
                notifId,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0)
            );

            NotificationCompat.Builder builder = new NotificationCompat.Builder(this, NOTIF_CHANNEL_ID)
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

            try {
                Bitmap largeIcon = BitmapFactory.decodeResource(getResources(), R.mipmap.ic_launcher_round);
                if (largeIcon != null) {
                    builder.setLargeIcon(largeIcon);
                }
            } catch (Exception ignored) {}

            NotificationManagerCompat notificationManager = NotificationManagerCompat.from(this);
            notificationManager.notify(notifId, builder.build());
        } catch (Exception e) {
            e.printStackTrace();
        }
    }
}
