package com.cupid.dating;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.ProgressBar;
import android.widget.Toast;
import android.window.SplashScreenView;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.activity.OnBackPressedCallback;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AlertDialog;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;

import android.content.pm.PackageInfo;
import android.os.Environment;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;

import java.net.HttpURLConnection;
import java.net.URL;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import org.json.JSONObject;
import org.json.JSONArray;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.Set;
import java.util.HashSet;

public class MainActivity extends AppCompatActivity {

    public static volatile boolean isAppInForeground = false;
    public static volatile String activeChatUrl = null;

    private static final String APP_URL = "https://cupidswipe.in?source=native_app";
    private static final int FILE_CHOOSER_REQUEST_CODE = 1001;
    private static final int PERMISSIONS_REQUEST_CODE = 2001;

    private WebView webView;
    private SwipeRefreshLayout swipeRefresh;
    private ProgressBar progressBar;
    private View launchOverlay;
    private ValueCallback<Uri[]> fileUploadCallback;
    private SharedPreferences prefs;

    private ScheduledExecutorService notificationScheduler;
    private final Set<String> notifiedMsgIds = new HashSet<>();
    private final Set<String> notifiedLikeIds = new HashSet<>();
    private final Set<String> notifiedMatchIds = new HashSet<>();

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        prefs = getSharedPreferences("cupid_app_prefs", MODE_PRIVATE);
        CupidAlarmReceiver.ensureNotificationChannel(this);
        CupidAlarmReceiver.scheduleNext(this, 60000);
        try {
            Intent serviceIntent = new Intent(this, CupidPushService.class);
            startService(serviceIntent);
        } catch (Exception ignored) {}

        // Remove Android 12+ system splash screen instantly so full-screen loading video plays with 0 delay
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            getSplashScreen().setOnExitAnimationListener(splashScreenView -> splashScreenView.remove());
        }

        // Customize Status Bar for seamless Cupid brand aesthetic
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            Window window = getWindow();
            window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
            window.setStatusBarColor(ContextCompat.getColor(this, R.color.cupid_bg));
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                window.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
            }
        }

        webView = findViewById(R.id.webview);
        webView.setBackgroundColor(0xFFFCFBF7);
        swipeRefresh = findViewById(R.id.swipe_refresh);
        progressBar = findViewById(R.id.progress_bar);
        launchOverlay = findViewById(R.id.cupid_launch_overlay);

        // Configure pull-to-refresh for non-browse pages (allows instant live refresh)
        swipeRefresh.setOnRefreshListener(() -> {
            webView.reload();
        });
        swipeRefresh.setEnabled(false);

        // Configure High Performance Hardware Accelerated Web Settings
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true); // Permanent login session like Hinge/Bumble
        settings.setDatabaseEnabled(true);
        settings.setSaveFormData(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        }

        // Enable and configure permanent persistent cookies
        android.webkit.CookieManager cookieManager = android.webkit.CookieManager.getInstance();
        cookieManager.setAcceptCookie(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            cookieManager.setAcceptThirdPartyCookies(webView, true);
        }
        cookieManager.setCookie("https://cupidswipe.in", "is_cupid_native_app=true; path=/; max-age=31536000");
        cookieManager.flush();

        // Sanitize User-Agent: Strip WebView markers (; wv and Version/X.X) so Google OAuth allows login without 403 disallowed_useragent
        String rawUA = settings.getUserAgentString();
        String cleanUA = rawUA.replace("; wv", "").replaceAll("Version\\/\\d+\\.\\d+\\s", "");
        settings.setUserAgentString(cleanUA);

        // Add native bridge
        webView.addJavascriptInterface(new Object() {
            @android.webkit.JavascriptInterface
            public boolean isNative() {
                return true;
            }

            @android.webkit.JavascriptInterface
            public void setUserId(String uId) {
                if (prefs != null && uId != null && !uId.isEmpty()) {
                    prefs.edit().putString("cupid_user_id", uId).apply();
                    try {
                        Intent serviceIntent = new Intent(MainActivity.this, CupidPushService.class);
                        startService(serviceIntent);
                    } catch (Exception ignored) {}
                    CupidAlarmReceiver.scheduleNext(MainActivity.this, 60000);
                }
            }

            @android.webkit.JavascriptInterface
            public void setActiveChatUrl(String url) {
                activeChatUrl = url;
            }

            @android.webkit.JavascriptInterface
            public void onLogout() {
                runOnUiThread(() -> {
                    if (prefs != null) {
                        prefs.edit().remove("last_visited_url").remove("cupid_user_id").apply();
                    }
                    android.webkit.CookieManager.getInstance().flush();
                });
            }

            @android.webkit.JavascriptInterface
            public boolean areNotificationsEnabled() {
                NotificationManagerCompat manager = NotificationManagerCompat.from(MainActivity.this);
                if (!manager.areNotificationsEnabled()) return false;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
                }
                return true;
            }

            @android.webkit.JavascriptInterface
            public void requestNotificationPermission() {
                runOnUiThread(() -> {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                        ActivityCompat.requestPermissions(MainActivity.this, new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1002);
                    }
                    NotificationManagerCompat manager = NotificationManagerCompat.from(MainActivity.this);
                    if (!manager.areNotificationsEnabled()) {
                        try {
                            Intent intent = new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                                .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, getPackageName());
                            startActivity(intent);
                        } catch (Exception ignored) {}
                    }
                });
            }

            @android.webkit.JavascriptInterface
            public boolean isForeground() {
                return isAppInForeground;
            }

            @android.webkit.JavascriptInterface
            public void showNativeNotification(String title, String body, String url) {
                if (isAppInForeground) return;
                postNativeNotification(title, body, url, null);
            }

            @android.webkit.JavascriptInterface
            public void showNativeNotification(String title, String body, String url, String tag) {
                if (isAppInForeground) return;
                postNativeNotification(title, body, url, tag);
            }
        }, "CupidNativeBridge");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                super.onPageStarted(view, url, favicon);
                if (url != null) {
                    swipeRefresh.setEnabled(!url.contains("/browse") && !url.contains("/chat/"));
                }
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                progressBar.setVisibility(View.GONE);
                swipeRefresh.setRefreshing(false);
                if (launchOverlay != null && launchOverlay.getVisibility() == View.VISIBLE) {
                    launchOverlay.animate()
                        .alpha(0f)
                        .setDuration(220)
                        .withEndAction(() -> launchOverlay.setVisibility(View.GONE))
                        .start();
                }
                android.webkit.CookieManager.getInstance().flush();

                // Save in-app location so reopening the app returns right back to this screen
                if (url != null && url.startsWith("https://cupidswipe.in")
                        && !url.contains("/login") && !url.contains("/signup")
                        && !url.contains("/terms") && !url.contains("/privacy")
                        && !url.equals("https://cupidswipe.in/")
                        && !url.equals("https://cupidswipe.in/?source=native_app")) {
                    if (prefs != null) {
                        prefs.edit().putString("last_visited_url", url).apply();
                    }
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri.getScheme();

                // Support Native UPI Payment Apps (Google Pay, PhonePe, Paytm, etc.)
                if (scheme != null && (scheme.equals("upi") || scheme.equals("phonepe") || scheme.equals("tez") || scheme.equals("paytmmp"))) {
                    try {
                        Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                        startActivity(intent);
                        return true;
                    } catch (Exception e) {
                        Toast.makeText(MainActivity.this, "No UPI payment app found on this device", Toast.LENGTH_SHORT).show();
                        return true;
                    }
                }

                // Support telephone, mailto, and whatsapp intents natively
                if (scheme != null && (scheme.equals("tel") || scheme.equals("mailto") || scheme.equals("whatsapp"))) {
                    try {
                        Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                        startActivity(intent);
                        return true;
                    } catch (Exception e) {
                        return false;
                    }
                }

                return false;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                if (newProgress < 100) {
                    progressBar.setProgress(newProgress);
                } else {
                    progressBar.setVisibility(View.GONE);
                }
            }

            // Native Camera & Mic permission for Cupid Voice Prompts
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                        request.grant(request.getResources());
                    }
                });
            }

            // Native File Chooser (Camera + Gallery) for Cupid Photo upload
            @Override
            public boolean onShowFileChooser(WebView webView, ValueCallback<Uri[]> filePathCallback, FileChooserParams fileChooserParams) {
                if (fileUploadCallback != null) {
                    fileUploadCallback.onReceiveValue(null);
                }
                fileUploadCallback = filePathCallback;

                Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("image/*");

                try {
                    startActivityForResult(Intent.createChooser(intent, "Choose Profile Photo"), FILE_CHOOSER_REQUEST_CODE);
                } catch (Exception e) {
                    fileUploadCallback = null;
                    return false;
                }
                return true;
            }
        });

        // Request runtime permissions if required
        requestAppPermissions();

        // Native Android Back Navigation
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack();
                } else {
                    finish();
                }
            }
        });

        // Restore last in-app screen (e.g. /browse, /matches) or launch APP_URL
        String lastUrl = (prefs != null) ? prefs.getString("last_visited_url", null) : null;
        String initialUrl = (lastUrl != null && !lastUrl.isEmpty() && lastUrl.startsWith("https://cupidswipe.in")) ? lastUrl : APP_URL;
        webView.loadUrl(initialUrl);

        // Check once every 4 hours for any newer native APK release without forcing manual reinstalls
        checkForNativeAppUpdate();
    }

    private static final String NOTIF_CHANNEL_ID = "cupid_alerts_v4";

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager notificationManager = getSystemService(NotificationManager.class);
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

    private void requestAppPermissions() {
        createNotificationChannel();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(this, new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1002);
            }
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            java.util.List<String> permissions = new java.util.ArrayList<>();
            permissions.add(Manifest.permission.CAMERA);
            permissions.add(Manifest.permission.RECORD_AUDIO);
            java.util.List<String> needed = new java.util.ArrayList<>();
            for (String perm : permissions) {
                if (ContextCompat.checkSelfPermission(this, perm) != PackageManager.PERMISSION_GRANTED) {
                    needed.add(perm);
                }
            }
            if (!needed.isEmpty()) {
                ActivityCompat.requestPermissions(this, needed.toArray(new String[0]), PERMISSIONS_REQUEST_CODE);
            }
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (intent != null && intent.getData() != null) {
            String url = intent.getData().toString();
            if (webView != null && url.startsWith("https://cupidswipe.in")) {
                webView.loadUrl(url);
            }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, @Nullable Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER_REQUEST_CODE) {
            if (fileUploadCallback != null) {
                Uri[] results = null;
                if (resultCode == RESULT_OK && data != null) {
                    String dataString = data.getDataString();
                    if (dataString != null) {
                        results = new Uri[]{Uri.parse(dataString)};
                    }
                }
                fileUploadCallback.onReceiveValue(results);
                fileUploadCallback = null;
            }
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        isAppInForeground = true;
        if (webView != null) {
            webView.onResume();
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        isAppInForeground = false;
        if (webView != null) {
            webView.onPause();
        }
        android.webkit.CookieManager.getInstance().flush();
    }

    @Override
    protected void onStop() {
        super.onStop();
        isAppInForeground = false;
        CupidAlarmReceiver.scheduleNext(this, 30000);
        android.webkit.CookieManager.getInstance().flush();
    }

    public void postNativeNotification(String title, String body, String url) {
        postNativeNotification(title, body, url, null);
    }

    public void postNativeNotification(String title, String body, String url, String tag) {
        // CRITICAL: NEVER show phone status bar / system notification when user is actively in the app!
        if (isAppInForeground) {
            return;
        }

        // Suppress notification if user is currently inside this active chat room
        if (activeChatUrl != null && url != null && url.equals(activeChatUrl)) {
            return;
        }

        runOnUiThread(() -> {
            try {
                createNotificationChannel();

                // On Android 13+, actively prompt if permission is not yet granted
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    if (ActivityCompat.checkSelfPermission(MainActivity.this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                        ActivityCompat.requestPermissions(MainActivity.this, new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1002);
                    }
                }

                Intent intent = new Intent(MainActivity.this, MainActivity.class);
                if (url != null && !url.isEmpty()) {
                    intent.setData(Uri.parse(url.startsWith("http") ? url : ("https://cupidswipe.in" + url)));
                }
                intent.setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);

                String safeTag = (tag != null && !tag.isEmpty()) ? tag : ("cupid_msg_" + System.currentTimeMillis());
                int notifId = Math.abs(safeTag.hashCode());

                PendingIntent pendingIntent = PendingIntent.getActivity(
                    MainActivity.this,
                    notifId,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0)
                );

                NotificationCompat.Builder builder = new NotificationCompat.Builder(MainActivity.this, NOTIF_CHANNEL_ID)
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
                    Bitmap largeIcon = android.graphics.BitmapFactory.decodeResource(getResources(), R.mipmap.ic_launcher_round);
                    if (largeIcon != null) {
                        builder.setLargeIcon(largeIcon);
                    }
                } catch (Exception ignored) {}

                NotificationManagerCompat notificationManager = NotificationManagerCompat.from(MainActivity.this);
                // Group multiple messages from the same sender by deterministic notifId
                notificationManager.notify(notifId, builder.build());
            } catch (Exception e) {
                e.printStackTrace();
            }
        });
    }

    private void startNotificationPoller() {
        if (notificationScheduler != null && !notificationScheduler.isShutdown()) {
            return;
        }
        notificationScheduler = Executors.newSingleThreadScheduledExecutor();
        notificationScheduler.scheduleWithFixedDelay(() -> {
            try {
                if (isAppInForeground) return;
                if (prefs == null) return;
                long now = System.currentTimeMillis();
                long lastCheck = prefs.getLong("last_unread_check_ts", 0L);
                if (now - lastCheck < 90000L) return;
                prefs.edit().putLong("last_unread_check_ts", now).apply();

                String userId = prefs.getString("cupid_user_id", null);

                // Fallback to cookie check if not in SharedPreferences yet
                if (userId == null || userId.isEmpty()) {
                    String cookies = android.webkit.CookieManager.getInstance().getCookie("https://cupidswipe.in");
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

                URL url = new URL("https://cupidswipe.in/api/check-unread?userId=" + userId);
                HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("GET");
                conn.setConnectTimeout(8000);
                conn.setReadTimeout(8000);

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
                        JSONArray messages = json.optJSONArray("messages");
                        JSONArray likes = json.optJSONArray("likes");
                        JSONArray matches = json.optJSONArray("matches");

                        // If app is currently OPEN in foreground, do NOT post phone status bar notifications!
                        // The in-app alert banner in the webview handles notifications when online.
                        // Mark IDs as seen so when app is later minimized, old messages don't repeat.
                        if (isAppInForeground) {
                            if (messages != null) {
                                for (int i = 0; i < messages.length(); i++) {
                                    notifiedMsgIds.add(messages.getJSONObject(i).getString("id"));
                                }
                            }
                            if (likes != null) {
                                for (int i = 0; i < likes.length(); i++) {
                                    notifiedLikeIds.add(likes.getJSONObject(i).getString("id"));
                                }
                            }
                            if (matches != null) {
                                for (int i = 0; i < matches.length(); i++) {
                                    notifiedMatchIds.add(matches.getJSONObject(i).getString("id"));
                                }
                            }
                            conn.disconnect();
                            return;
                        }

                        // App is in BACKGROUND / closed: post phone status bar notifications
                        // 1. Process Messages (Grouped by sender)
                        if (messages != null && messages.length() > 0) {
                            for (int i = 0; i < messages.length(); i++) {
                                JSONObject m = messages.getJSONObject(i);
                                String mId = m.getString("id");
                                if (!notifiedMsgIds.contains(mId)) {
                                    notifiedMsgIds.add(mId);
                                    String matchId = m.optString("matchId", "");
                                    if (activeChatUrl != null && ("/chat/" + matchId).equals(activeChatUrl)) {
                                        continue;
                                    }
                                    String senderId = m.optString("senderId", "unknown");
                                    String senderName = m.optString("senderName", "Someone");
                                    String content = m.optString("content", "Sent you a message");
                                    postNativeNotification("Cupid • " + senderName, content, "/chat/" + matchId, "sender_" + senderId);
                                }
                            }
                        }

                        // 2. Process Likes
                        if (likes != null && likes.length() > 0) {
                            for (int i = 0; i < likes.length(); i++) {
                                JSONObject l = likes.getJSONObject(i);
                                String lId = l.getString("id");
                                if (!notifiedLikeIds.contains(lId)) {
                                    notifiedLikeIds.add(lId);
                                    String senderId = l.optString("senderId", "unknown");
                                    String senderName = l.optString("senderName", "Someone");
                                    postNativeNotification("Cupid • New Like", senderName + " liked your profile", "/matches?tab=likes", "like_" + senderId);
                                }
                            }
                        }

                        // 3. Process Matches
                        if (matches != null && matches.length() > 0) {
                            for (int i = 0; i < matches.length(); i++) {
                                JSONObject match = matches.getJSONObject(i);
                                String matchRowId = match.getString("id");
                                if (!notifiedMatchIds.contains(matchRowId)) {
                                    notifiedMatchIds.add(matchRowId);
                                    String partnerId = match.optString("partnerId", "unknown");
                                    String partnerName = match.optString("partnerName", "Someone");
                                    postNativeNotification("Cupid • New Match", "You and " + partnerName + " matched", "/chat/" + matchRowId, "match_" + matchRowId);
                                }
                            }
                        }
                    }
                }
                conn.disconnect();
            } catch (Exception e) {
                // Silently handle offline/network issues
            }
        }, 15, 120, TimeUnit.SECONDS);
    }


    private void checkForNativeAppUpdate() {
        try {
            if (prefs == null) return;
            long now = System.currentTimeMillis();
            long lastCheck = prefs.getLong("last_update_check_ts", 0L);
            if (now - lastCheck < 4L * 60L * 60L * 1000L) return;
            prefs.edit().putLong("last_update_check_ts", now).apply();

            Executors.newSingleThreadExecutor().execute(() -> {
                HttpURLConnection conn = null;
                try {
                    PackageInfo pInfo = getPackageManager().getPackageInfo(getPackageName(), 0);
                    int currentCode = (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P)
                        ? (int) pInfo.getLongVersionCode()
                        : pInfo.versionCode;

                    URL url = new URL("https://cupidswipe.in/version.json?t=" + System.currentTimeMillis());
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setRequestMethod("GET");
                    conn.setConnectTimeout(6000);
                    conn.setReadTimeout(6000);

                    if (conn.getResponseCode() == 200) {
                        BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream()));
                        StringBuilder sb = new StringBuilder();
                        String line;
                        while ((line = reader.readLine()) != null) sb.append(line);
                        reader.close();

                        JSONObject json = new JSONObject(sb.toString());
                        int remoteCode = json.optInt("versionCode", currentCode);
                        String remoteName = json.optString("versionName", "");
                        String apkUrl = json.optString("apkUrl", "https://cupidswipe.in/cupid.apk");
                        boolean forceUpdate = json.optBoolean("forceUpdate", false);
                        String notes = json.optString("notes", "Bug fixes and smoother performance.");

                        if (remoteCode > currentCode && !isFinishing()) {
                            runOnUiThread(() -> {
                                if (isFinishing()) return;
                                AlertDialog.Builder builder = new AlertDialog.Builder(MainActivity.this)
                                    .setTitle("Cupid Update Available" + (remoteName.isEmpty() ? "" : " (v" + remoteName + ")"))
                                    .setMessage(notes + "\n\nTap Update to install in-place without losing your login.")
                                    .setPositiveButton("Update Now", (d, w) -> downloadAndInstallApk(apkUrl))
                                    .setCancelable(!forceUpdate);
                                if (!forceUpdate) {
                                    builder.setNegativeButton("Later", null);
                                }
                                builder.show();
                            });
                        }
                    }
                } catch (Exception ignored) {
                } finally {
                    if (conn != null) conn.disconnect();
                }
            });
        } catch (Exception ignored) {}
    }

    private void downloadAndInstallApk(String apkUrl) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !getPackageManager().canRequestPackageInstalls()) {
            Toast.makeText(this, "Please allow Cupid to install app updates, then tap Update again.", Toast.LENGTH_LONG).show();
            try {
                Intent permIntent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName()));
                startActivity(permIntent);
            } catch (Exception ignored) {}
            return;
        }

        Toast.makeText(this, "Downloading Cupid update...", Toast.LENGTH_SHORT).show();
        Executors.newSingleThreadExecutor().execute(() -> {
            HttpURLConnection conn = null;
            try {
                URL url = new URL(apkUrl);
                conn = (HttpURLConnection) url.openConnection();
                conn.setInstanceFollowRedirects(true);
                conn.setConnectTimeout(15000);
                conn.setReadTimeout(30000);

                if (conn.getResponseCode() == 200) {
                    File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                    if (dir == null) dir = getCacheDir();
                    if (!dir.exists()) dir.mkdirs();
                    File outFile = new File(dir, "cupid-update.apk");

                    try (InputStream is = conn.getInputStream(); FileOutputStream fos = new FileOutputStream(outFile)) {
                        byte[] buf = new byte[8192];
                        int len;
                        while ((len = is.read(buf)) != -1) {
                            fos.write(buf, 0, len);
                        }
                        fos.flush();
                    }
                    runOnUiThread(() -> launchApkInstaller(outFile));
                } else {
                    runOnUiThread(() -> Toast.makeText(MainActivity.this, "Update download failed. Try again later.", Toast.LENGTH_SHORT).show());
                }
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "Update download failed. Check internet.", Toast.LENGTH_SHORT).show());
            } finally {
                if (conn != null) conn.disconnect();
            }
        });
    }

    private void launchApkInstaller(File apkFile) {
        try {
            Uri apkUri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", apkFile);
            Intent installIntent = new Intent(Intent.ACTION_VIEW);
            installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
            installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(installIntent);
        } catch (Exception e) {
            Toast.makeText(this, "Could not launch installer.", Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        CupidAlarmReceiver.scheduleNext(this, 30000);
        android.webkit.CookieManager.getInstance().flush();
    }
}
