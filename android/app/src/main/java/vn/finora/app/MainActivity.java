package vn.finora.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BankNotificationPlugin.class);
        super.onCreate(savedInstanceState);

        // Enhance WebViewClient to robustly handle external bank apps, intent:// schemes & app stores
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().setWebViewClient(new BridgeWebViewClient(getBridge()) {
                @Override
                public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                    Uri url = request.getUrl();
                    if (url == null) return super.shouldOverrideUrlLoading(view, request);

                    String urlStr = url.toString();

                    // 1. Handle Android Intent URI (e.g. intent://#Intent;package=...;scheme=...;end;)
                    if (urlStr.startsWith("intent:")) {
                        try {
                            Intent intent = Intent.parseUri(urlStr, Intent.URI_INTENT_SCHEME);
                            if (intent != null) {
                                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                                try {
                                    view.getContext().startActivity(intent);
                                    return true;
                                } catch (ActivityNotFoundException e) {
                                    // Fallback to browser_fallback_url or Play Store if the target app is not installed
                                    String fallbackUrl = intent.getStringExtra("browser_fallback_url");
                                    if (fallbackUrl != null && !fallbackUrl.isEmpty()) {
                                        Intent fbIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(fallbackUrl));
                                        fbIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                                        view.getContext().startActivity(fbIntent);
                                        return true;
                                    }
                                    String pkg = intent.getPackage();
                                    if (pkg != null && !pkg.isEmpty()) {
                                        try {
                                            Intent marketIntent = new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + pkg));
                                            marketIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                                            view.getContext().startActivity(marketIntent);
                                        } catch (Exception ex) {
                                            Intent webMarketIntent = new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=" + pkg));
                                            webMarketIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                                            view.getContext().startActivity(webMarketIntent);
                                        }
                                        return true;
                                    }
                                }
                            }
                        } catch (Exception ex) {
                            ex.printStackTrace();
                        }
                        return true;
                    }

                    // 2. Handle non-http custom banking schemes (e.g. vcb://, mbcustom://, etc.)
                    String scheme = url.getScheme();
                    if (scheme != null && !scheme.equalsIgnoreCase("http") && !scheme.equalsIgnoreCase("https")
                            && !scheme.equalsIgnoreCase("file") && !scheme.equalsIgnoreCase("data") && !scheme.equalsIgnoreCase("blob")) {
                        try {
                            Intent customIntent = new Intent(Intent.ACTION_VIEW, url);
                            customIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                            view.getContext().startActivity(customIntent);
                            return true;
                        } catch (ActivityNotFoundException e) {
                            // Target app not installed; safely consume to prevent net::ERR_UNKNOWN_URL_SCHEME error
                            return true;
                        }
                    }

                    return super.shouldOverrideUrlLoading(view, request);
                }
            });
        }
    }
}
