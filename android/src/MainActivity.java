package vn.giadinh.toi;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Vỏ Android cho trang web gia đình: web cập nhật thì app tự mới theo, không cần cài lại. */
public class MainActivity extends Activity {
  static final String HOME = "https://giadinhtoi.vercel.app/";
  WebView web;
  ValueCallback<Uri[]> picking;

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    getWindow().setStatusBarColor(0xfffff6f0);
    getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
    web = new WebView(this);
    web.setBackgroundColor(0xfffff6f0);
    setContentView(web);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setTextZoom(100); // cỡ chữ chỉnh trong phần Cài đặt của trang
    web.addJavascriptInterface(new Bridge(), "GiaDinhApp");
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
        // Chỉ trang nhà được mở trong app (và dùng cầu nối); link khác mở bằng trình duyệt
        if (url.startsWith(HOME)) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (RuntimeException e) { /* không có app nào mở được */ }
        return true;
      }
      @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
        if (r.isForMainFrame()) v.loadDataWithBaseURL(null,
            "<meta name=viewport content='width=device-width'><body style='background:#fff6f0;color:#17233f;font:20px sans-serif;text-align:center;padding:35vh 24px'>"
            + "<p>Chưa có mạng.</p><p><a style='background:#ff9e78;color:#3a1a10;padding:16px 28px;border-radius:99px;text-decoration:none' href='" + HOME + "'>Thử lại</a></p>",
            "text/html", "utf-8", null);
      }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (picking != null) picking.onReceiveValue(null);
        picking = cb;
        Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*")
            .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
        try { startActivityForResult(i, 1); } catch (RuntimeException e) { picking = null; cb.onReceiveValue(null); }
        return true;
      }
    });
    web.loadUrl(HOME);
  }

  @Override protected void onActivityResult(int code, int result, Intent data) {
    if (code != 1 || picking == null) return;
    Uri[] out = null;
    if (result == RESULT_OK && data != null) {
      ClipData c = data.getClipData();
      if (c != null) {
        out = new Uri[c.getItemCount()];
        for (int i = 0; i < out.length; i++) out[i] = c.getItemAt(i).getUri();
      } else if (data.getData() != null) out = new Uri[] { data.getData() };
    }
    picking.onReceiveValue(out);
    picking = null;
  }

  @Override public void onBackPressed() {
    web.evaluateJavascript("!!(window.goBack && goBack())", new ValueCallback<String>() {
      @Override public void onReceiveValue(String handled) { if (!"true".equals(handled)) moveTaskToBack(true); }
    });
  }

  class Bridge {
    @JavascriptInterface public void share(final String text) {
      runOnUiThread(new Runnable() {
        @Override public void run() {
          startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), "Gửi cho người thân"));
        }
      });
    }
  }
}
