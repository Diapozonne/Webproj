package app.fovorit;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.InputType;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.SystemBarStyle;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

public class MainActivity extends AppCompatActivity {
    private static final String PREFS = "fovorit";
    private static final String KEY_URL = "serverUrl";
    private static final int PAPER = 0xFFF3EEE6;
    private static final int NIGHT = 0xFF14110F;

    private WebView webView;
    private View offline;
    private Boolean chromeDark;
    private ValueCallback<Uri[]> fileCallback;
    private ActivityResultLauncher<Intent> fileLauncher;
    private boolean loading;
    private boolean mainFailed;
    private int connectRetries;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this, SystemBarStyle.light(PAPER, 0xFF241C16), SystemBarStyle.light(PAPER, 0xFF241C16));
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING);
        }
        setContentView(R.layout.activity_main);
        webView = findViewById(R.id.webview);
        offline = findViewById(R.id.offline);
        applyChrome(false);
        findViewById(R.id.retry).setOnClickListener(view -> {
            connectRetries = 0;
            mainFailed = false;
            offline.setVisibility(View.GONE);
            webView.reload();
        });
        findViewById(R.id.change_server).setOnClickListener(view -> showServerDialog());
        View root = findViewById(R.id.root);
        ViewCompat.setOnApplyWindowInsetsListener(root, (view, windowInsets) -> {
            Insets bars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());
            int bottom = bars.bottom;
            if (Build.VERSION.SDK_INT >= 30) bottom = Math.max(bars.bottom, ime.bottom);
            view.setPadding(bars.left, bars.top, bars.right, bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        fileLauncher = registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), result -> {
            if (fileCallback == null) return;
            Uri[] uris = null;
            if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
                uris = WebChromeClient.FileChooserParams.parseResult(result.getResultCode(), result.getData());
            }
            fileCallback.onReceiveValue(uris);
            fileCallback = null;
        });
        configureWebView();
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (offline.getVisibility() == View.VISIBLE) {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    return;
                }
                if (webView.canGoBack()) {
                    webView.goBack();
                    return;
                }
                setEnabled(false);
                getOnBackPressedDispatcher().onBackPressed();
            }
        });
        webView.loadUrl(savedUrl());
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void configureWebView() {
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setGeolocationEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setTextZoom(100);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setUserAgentString(settings.getUserAgentString() + " FOVoritApp");
        if (Build.VERSION.SDK_INT >= 33) settings.setAlgorithmicDarkeningAllowed(false);
        else if (Build.VERSION.SDK_INT >= 29) settings.setForceDark(WebSettings.FORCE_DARK_OFF);
        webView.setBackgroundColor(PAPER);
        webView.addJavascriptInterface(new ServerBridge(this), "Fovorit");
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                loading = true;
                mainFailed = false;
                offline.setVisibility(View.GONE);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                loading = false;
                if (!mainFailed) {
                    connectRetries = 0;
                    offline.setVisibility(View.GONE);
                }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (!request.isForMainFrame() || !loading || isAbort(error)) return;
                if (isConnectionError(error) && connectRetries < 1) {
                    connectRetries++;
                    loading = false;
                    view.postDelayed(view::reload, 700);
                    return;
                }
                mainFailed = true;
                loading = false;
                offline.setVisibility(View.VISIBLE);
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                callback.invoke(origin, true, false);
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                try {
                    fileLauncher.launch(params.createIntent());
                } catch (RuntimeException error) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }
        });
    }

    @Override
    protected void onResume() {
        super.onResume();
        webView.onResume();
        if (offline.getVisibility() == View.VISIBLE) {
            connectRetries = 0;
            mainFailed = false;
            webView.reload();
        }
    }

    @Override
    protected void onPause() {
        webView.onPause();
        super.onPause();
    }

    private boolean isAbort(WebResourceError error) {
        CharSequence description = error.getDescription();
        if (description != null && description.toString().contains("ERR_ABORTED")) return true;
        return error.getErrorCode() == -3;
    }

    private boolean isConnectionError(WebResourceError error) {
        int code = error.getErrorCode();
        if (code == WebViewClient.ERROR_CONNECT
            || code == WebViewClient.ERROR_HOST_LOOKUP
            || code == WebViewClient.ERROR_TIMEOUT
            || code == WebViewClient.ERROR_IO) return true;
        CharSequence description = error.getDescription();
        if (description == null) return false;
        String text = description.toString();
        return text.contains("ERR_INTERNET_DISCONNECTED")
            || text.contains("ERR_CONNECTION_")
            || text.contains("ERR_NAME_NOT_RESOLVED")
            || text.contains("ERR_ADDRESS_UNREACHABLE")
            || text.contains("ERR_NETWORK_CHANGED");
    }

    private void showServerDialog() {
        EditText input = new EditText(this);
        input.setText(savedUrl());
        input.setSingleLine(true);
        input.setInputType(InputType.TYPE_TEXT_VARIATION_URI);
        input.setSelection(input.getText().length());
        int pad = Math.round(20 * getResources().getDisplayMetrics().density);
        FrameLayout wrap = new FrameLayout(this);
        wrap.setPadding(pad, pad / 2, pad, 0);
        wrap.addView(input, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        new AlertDialog.Builder(this)
            .setTitle("Адрес сервера")
            .setMessage("Компьютер с FOVорит должен быть включён и доступен по сети.")
            .setView(wrap)
            .setPositiveButton("Открыть", (dialog, which) -> {
                String url = input.getText().toString().trim();
                if (!url.startsWith("http://") && !url.startsWith("https://")) url = "http://" + url;
                getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString(KEY_URL, url).apply();
                offline.setVisibility(View.GONE);
                webView.loadUrl(url);
            })
            .setNegativeButton("Отмена", null)
            .show();
    }

    private String savedUrl() {
        return getSharedPreferences(PREFS, MODE_PRIVATE).getString(KEY_URL, getString(R.string.default_server));
    }

    private void applyChrome(boolean dark) {
        if (chromeDark != null && chromeDark == dark) return;
        chromeDark = dark;
        int paper = dark ? NIGHT : PAPER;
        getWindow().setStatusBarColor(paper);
        getWindow().setNavigationBarColor(paper);
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setAppearanceLightStatusBars(!dark);
        bars.setAppearanceLightNavigationBars(!dark);
        View root = findViewById(R.id.root);
        if (root != null) root.setBackgroundColor(paper);
        if (webView != null) webView.setBackgroundColor(paper);
        if (offline != null) offline.setBackgroundColor(paper);
    }

    public static class ServerBridge {
        private final MainActivity activity;

        ServerBridge(MainActivity activity) {
            this.activity = activity;
        }

        @JavascriptInterface
        public void openServerSettings() {
            activity.runOnUiThread(activity::showServerDialog);
        }

        @JavascriptInterface
        public void setChrome(String theme) {
            activity.runOnUiThread(() -> activity.applyChrome("dark".equals(theme)));
        }
    }
}
