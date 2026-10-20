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
import android.content.SharedPreferences;
import androidx.activity.OnBackPressedCallback;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;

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

    private static final String APP_URL = "https://cupid-swipe.vercel.app?source=native_app";
    private static final int FILE_CHOOSER_REQUEST_CODE = 1001;
    private static final int PERMISSIONS_REQUEST_CODE = 2001;

    private WebView webView;
    private SwipeRefreshLayout swipeRefresh;
    private ProgressBar progressBar;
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
        startNotificationPoller();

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
        swipeRefresh = findViewById(R.id.swipe_refresh);
        progressBar = findViewById(R.id.progress_bar);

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
        cookieManager.setCookie("https://cupid-swipe.vercel.app", "is_cupid_native_app=true; path=/; max-age=31536000");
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
                    startNotificationPoller();
                }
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
            public void showNativeNotification(String title, String body, String url) {
                postNativeNotification(title, body, url, null);
            }

            @android.webkit.JavascriptInterface
            public void showNativeNotification(String title, String body, String url, String tag) {
                postNativeNotification(title, body, url, tag);
            }
        }, "CupidNativeBridge");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                super.onPageStarted(view, url, favicon);
                if (url != null) {
                    swipeRefresh.setEnabled(!url.contains("/browse"));
                }
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                progressBar.setVisibility(View.GONE);
                swipeRefresh.setRefreshing(false);
                android.webkit.CookieManager.getInstance().flush();

                // Save in-app location so reopening the app returns right back to this screen
                if (url != null && url.startsWith("https://cupid-swipe.vercel.app")
                        && !url.contains("/login") && !url.contains("/signup")
                        && !url.contains("/terms") && !url.contains("/privacy")
                        && !url.equals("https://cupid-swipe.vercel.app/")
                        && !url.equals("https://cupid-swipe.vercel.app/?source=native_app")) {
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
        String initialUrl = (lastUrl != null && !lastUrl.isEmpty() && lastUrl.startsWith("https://cupid-swipe.vercel.app")) ? lastUrl : APP_URL;
        webView.loadUrl(initialUrl);
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            CharSequence name = "Cupid";
            String description = "Matches, likes, and messages";
            int importance = NotificationManager.IMPORTANCE_HIGH;
            NotificationChannel channel = new NotificationChannel("cupid_notifications", name, importance);
            channel.setDescription(description);
            channel.enableVibration(true);
            NotificationManager notificationManager = getSystemService(NotificationManager.class);
            if (notificationManager != null) {
                notificationManager.createNotificationChannel(channel);
            }
        }
    }

    private void requestAppPermissions() {
        createNotificationChannel();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            java.util.List<String> permissions = new java.util.ArrayList<>();
            permissions.add(Manifest.permission.CAMERA);
            permissions.add(Manifest.permission.RECORD_AUDIO);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                permissions.add(Manifest.permission.POST_NOTIFICATIONS);
            }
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
            if (webView != null && url.startsWith("https://cupid-swipe.vercel.app")) {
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
    protected void onPause() {
        super.onPause();
        android.webkit.CookieManager.getInstance().flush();
    }

    @Override
    protected void onStop() {
        super.onStop();
        android.webkit.CookieManager.getInstance().flush();
    }

    public void postNativeNotification(String title, String body, String url) {
        postNativeNotification(title, body, url, null);
    }

    public void postNativeNotification(String title, String body, String url, String tag) {
        runOnUiThread(() -> {
            try {
                createNotificationChannel();
                Intent intent = new Intent(MainActivity.this, MainActivity.class);
                if (url != null && !url.isEmpty()) {
                    intent.setData(Uri.parse(url.startsWith("http") ? url : ("https://cupid-swipe.vercel.app" + url)));
                }
                intent.setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);

                String safeTag = (tag != null && !tag.isEmpty()) ? tag : "cupid_general";
                int notifId = Math.abs(safeTag.hashCode());

                PendingIntent pendingIntent = PendingIntent.getActivity(
                    MainActivity.this,
                    notifId,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0)
                );

                NotificationCompat.Builder builder = new NotificationCompat.Builder(MainActivity.this, "cupid_notifications")
                    .setSmallIcon(R.mipmap.ic_launcher)
                    .setContentTitle(title)
                    .setContentText(body)
                    .setPriority(NotificationCompat.PRIORITY_HIGH)
                    .setAutoCancel(true)
                    .setContentIntent(pendingIntent)
                    .setDefaults(NotificationCompat.DEFAULT_ALL);

                NotificationManagerCompat notificationManager = NotificationManagerCompat.from(MainActivity.this);
                if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || 
                    ActivityCompat.checkSelfPermission(MainActivity.this, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) {
                    // Group multiple messages from the same sender in one notification slot
                    notificationManager.notify(safeTag, notifId, builder.build());
                }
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
                if (prefs == null) return;
                String userId = prefs.getString("cupid_user_id", null);
                if (userId == null || userId.isEmpty()) return;

                URL url = new URL("https://cupid-swipe.vercel.app/api/check-unread?userId=" + userId);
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
                        // 1. Process Messages (Grouped by sender)
                        JSONArray messages = json.optJSONArray("messages");
                        if (messages != null && messages.length() > 0) {
                            for (int i = 0; i < messages.length(); i++) {
                                JSONObject m = messages.getJSONObject(i);
                                String mId = m.getString("id");
                                if (!notifiedMsgIds.contains(mId)) {
                                    notifiedMsgIds.add(mId);
                                    String senderId = m.optString("senderId", "unknown");
                                    String senderName = m.optString("senderName", "Someone");
                                    String content = m.optString("content", "Sent you a message");
                                    String matchId = m.optString("matchId", "");
                                    postNativeNotification("Cupid • " + senderName, content, "/chat/" + matchId, "sender_" + senderId);
                                }
                            }
                        }

                        // 2. Process Likes
                        JSONArray likes = json.optJSONArray("likes");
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
                        JSONArray matches = json.optJSONArray("matches");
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
        }, 2, 10, TimeUnit.SECONDS);
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (notificationScheduler != null) {
            notificationScheduler.shutdownNow();
        }
        android.webkit.CookieManager.getInstance().flush();
    }
}
