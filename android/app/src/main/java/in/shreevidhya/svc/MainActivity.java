package in.shreevidhya.svc;

import android.content.Context;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        attachPrintBridge();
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
