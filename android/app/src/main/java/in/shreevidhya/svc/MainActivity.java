package in.shreevidhya.svc;

import android.content.Context;
import android.graphics.Color;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.view.View;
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
        applySafeAreaInsets();
        attachPrintBridge();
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
            int bottomInset = Math.max(sysBars.bottom, ime.bottom);

            view.setPadding(sysBars.left, sysBars.top, sysBars.right, bottomInset);
            return WindowInsetsCompat.CONSUMED;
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
