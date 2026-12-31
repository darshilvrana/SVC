package in.shreevidhya.svc;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.Settings;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.EdgeToEdge;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private static final int SVC_ROYAL_INDIGO = Color.parseColor("#0B1B5B");

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        enablePersistentCookies();
        createNotificationChannels();
        applySafeAreaInsets();
        attachPrintBridge();
        attachSettingsBridge();
        attachCookieBridge();
    }

    @Override
    public void onPause() {
        flushCookiesSafely();
        super.onPause();
    }

    @Override
    public void onStop() {
        flushCookiesSafely();
        super.onStop();
    }

    @Override
    public void onDestroy() {
        flushCookiesSafely();
        super.onDestroy();
    }

    private void enablePersistentCookies() {
        try {
            CookieManager cookieManager = CookieManager.getInstance();
            cookieManager.setAcceptCookie(true);
            if (getBridge() != null && getBridge().getWebView() != null) {
                cookieManager.setAcceptThirdPartyCookies(getBridge().getWebView(), false);
            }
        } catch (Exception ignored) {
            // Non-fatal on older WebViews
        }
    }

    private void flushCookiesSafely() {
        try {
            CookieManager.getInstance().flush();
        } catch (Exception ignored) {
            // Non-fatal
        }
    }

    private void attachCookieBridge() {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        final WebView webView = getBridge().getWebView();
        webView.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void flush() {
                flushCookiesSafely();
            }
        }, "SvcAndroidCookies");
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
    }

    /**
     * Creates all 4 SVC Android 8+ notification channels natively at startup
     * so background/terminated FCM pushes always route to the right channel.
     */
    private void createNotificationChannels() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager =
                (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;

        NotificationChannel normal = new NotificationChannel(
                "svc_normal",
                "General Updates",
                NotificationManager.IMPORTANCE_DEFAULT
        );
        normal.setDescription("Announcements, study materials, schedules, and general notices.");

        NotificationChannel important = new NotificationChannel(
                "svc_important",
                "Important Notices",
                NotificationManager.IMPORTANCE_DEFAULT
        );
        important.setDescription("Exams, results, assignments, and important academic updates.");
        important.enableVibration(true);
        important.enableLights(true);
        important.setLightColor(SVC_ROYAL_INDIGO);

        NotificationChannel high = new NotificationChannel(
                "svc_high",
                "High Priority Alerts",
                NotificationManager.IMPORTANCE_HIGH
        );
        high.setDescription("Absence alerts, urgent timetable changes, and high-priority notices.");
        high.enableVibration(true);
        high.enableLights(true);
        high.setLightColor(Color.parseColor("#F4B400"));

        NotificationChannel urgent = new NotificationChannel(
                "svc_urgent",
                "Urgent Institute Alerts",
                NotificationManager.IMPORTANCE_HIGH
        );
        urgent.setDescription("Critical emergency and urgent notices from Admin/Owner.");
        urgent.enableVibration(true);
        urgent.enableLights(true);
        urgent.setLightColor(Color.parseColor("#DC2626"));

        manager.createNotificationChannel(normal);
        manager.createNotificationChannel(important);
        manager.createNotificationChannel(high);
        manager.createNotificationChannel(urgent);
    }

    private void attachSettingsBridge() {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        final WebView webView = getBridge().getWebView();
        webView.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void openNotificationSettings() {
                runOnUiThread(() -> {
                    try {
                        Intent intent = new Intent();
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                            intent.setAction(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                            intent.putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
                        } else {
                            intent.setAction(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                            intent.setData(android.net.Uri.fromParts("package", getPackageName(), null));
                        }
                        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(intent);
                    } catch (Exception ex) {
                        Toast.makeText(
                                MainActivity.this,
                                "Open Android Settings > Apps > SVC > Notifications.",
                                Toast.LENGTH_LONG
                        ).show();
                    }
                });
            }
        }, "SvcAndroidSettings");
    }

    /**
     * Ensures the entire Capacitor WebView renders strictly between the Android
     * status bar, display cutout, bottom navigation buttons/gesture bar, and IME
     * keyboard on all Android versions (including Android 15/16 edge-to-edge).
     */
    private void applySafeAreaInsets() {
        View rootView = findViewById(android.R.id.content);
        if (rootView == null) return;

        // Branded Royal Indigo backing behind system bars
        rootView.setBackgroundColor(SVC_ROYAL_INDIGO);
        getWindow().getDecorView().setBackgroundColor(SVC_ROYAL_INDIGO);

        // Crisp light (white) status bar & navigation bar icons on Royal Indigo
        WindowInsetsControllerCompat controller =
                WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.setAppearanceLightStatusBars(false);
            controller.setAppearanceLightNavigationBars(false);
        }

        ViewCompat.setOnApplyWindowInsetsListener(rootView, (view, windowInsets) -> {
            Insets sysBars = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
            );
            Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());
            boolean imeVisible = windowInsets.isVisible(WindowInsetsCompat.Type.ime());
            int bottomInset = imeVisible ? Math.max(sysBars.bottom, ime.bottom) : sysBars.bottom;

            view.setPadding(sysBars.left, sysBars.top, sysBars.right, bottomInset);

            // Zero out handled insets instead of returning WindowInsetsCompat.CONSUMED so
            // recalculation works reliably on keyboard open/close AND the WebView never
            // applies a second IME/safe-area resize on top of rootView padding.
            return new WindowInsetsCompat.Builder(windowInsets)
                    .setInsets(
                            WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout(),
                            Insets.NONE
                    )
                    .setInsets(WindowInsetsCompat.Type.ime(), Insets.NONE)
                    .setVisible(WindowInsetsCompat.Type.ime(), false)
                    .build();
        });

        ViewCompat.requestApplyInsets(rootView);
    }

    private void attachPrintBridge() {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        final WebView webView = getBridge().getWebView();
        webView.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void print(final String jobName) {
                runOnUiThread(() -> {
                    try {
                        PrintManager printManager =
                                (PrintManager) getSystemService(Context.PRINT_SERVICE);
                        if (printManager == null) {
                            Toast.makeText(
                                    MainActivity.this,
                                    "Print service is not available on this device.",
                                    Toast.LENGTH_SHORT
                            ).show();
                            return;
                        }

                        // Sanitize filename characters that can break Android Save-as-PDF
                        String raw = (jobName != null && !jobName.trim().isEmpty())
                                ? jobName.trim()
                                : "SVC_Document";
                        String safeName = raw.replaceAll("[\\\\/:*?\"<>|•]", "_").trim();
                        if (safeName.isEmpty()) safeName = "SVC_Document";
                        if (safeName.length() > 80) safeName = safeName.substring(0, 80);

                        PrintDocumentAdapter adapter =
                                webView.createPrintDocumentAdapter(safeName);

                        PrintAttributes attributes = new PrintAttributes.Builder()
                                .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                                .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                                .build();

                        printManager.print(safeName, adapter, attributes);
                    } catch (Exception ex) {
                        Toast.makeText(
                                MainActivity.this,
                                "Unable to open print dialog on this device.",
                                Toast.LENGTH_SHORT
                        ).show();
                    }
                });
            }
        }, "SvcAndroidPrint");
    }
}
