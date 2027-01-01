package com.shiyi.wrongbook;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.os.SystemClock;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Locale;

public class MainActivity extends Activity {
    private static final int FILE_REQUEST = 4201;
    private static final String HOME_URL = "http://127.0.0.1:" + AssetServer.PORT + "/";

    private WebView webView;
    private ValueCallback<Uri[]> fileCallback;
    private Uri cameraUri;
    private volatile boolean updateDownloading = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        getWindow().setStatusBarColor(Color.parseColor("#EEF0F4"));
        getWindow().setNavigationBarColor(Color.parseColor("#EEF0F4"));
        getWindow().setBackgroundDrawable(new ColorDrawable(Color.parseColor("#EEF0F4")));
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#EEF0F4"));

        if (!AssetServer.isStarted()) {
            showServerError(AssetServer.getError());
            return;
        }

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowContentAccess(true);
        settings.setAllowFileAccess(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setSupportMultipleWindows(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);

        WebView.setWebContentsDebuggingEnabled(true);
        webView.addJavascriptInterface(new Bridge(), "ShiyiBridge");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri != null && "127.0.0.1".equals(uri.getHost())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (Exception ignored) {
                }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                view.evaluateJavascript(
                        "(function(){if(window.__shiyiPrintHooked)return;window.__shiyiPrintHooked=true;" +
                                "window.print=function(){try{window.ShiyiBridge.printPage();}catch(e){}};})();",
                        null);
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) {
                    fileCallback.onReceiveValue(null);
                    fileCallback = null;
                }
                fileCallback = callback;
                cameraUri = null;

                if (params != null && params.isCaptureEnabled()) {
                    try {
                        ContentValues values = new ContentValues();
                        values.put(MediaStore.Images.Media.DISPLAY_NAME, "shiyi_" + System.currentTimeMillis() + ".jpg");
                        values.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
                        values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Shiyi");
                        Uri output = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                        if (output != null) {
                            Intent capture = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                            capture.putExtra(MediaStore.EXTRA_OUTPUT, output);
                            capture.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                            cameraUri = output;
                            startActivityForResult(capture, FILE_REQUEST);
                            return true;
                        }
                    } catch (Exception ignored) {
                    }
                    cameraUri = null;
                }

                try {
                    Intent intent = params != null ? params.createIntent() : null;
                    if (intent == null) {
                        intent = new Intent(Intent.ACTION_GET_CONTENT);
                        intent.setType("image/*");
                    }
                    startActivityForResult(Intent.createChooser(intent, "选择题目图片"), FILE_REQUEST);
                    return true;
                } catch (Exception e) {
                    fileCallback = null;
                    return false;
                }
            }
        });

        setContentView(webView);
        webView.loadUrl(HOME_URL);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != FILE_REQUEST) return;
        Uri[] result = null;
        if (cameraUri != null) {
            if (resultCode == RESULT_OK) result = new Uri[]{cameraUri};
        } else {
            result = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
        }
        if (fileCallback != null) {
            fileCallback.onReceiveValue(result);
            fileCallback = null;
        }
        cameraUri = null;
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    private void showServerError(String detail) {
        String message = String.valueOf(detail).replace("&", "&amp;").replace("<", "&lt;");
        String html = "<!doctype html><html><head><meta name='viewport' content='width=device-width,initial-scale=1'>" +
                "<style>body{margin:0;padding:40px 24px;background:#EEF0F4;color:#0F172A;" +
                "font-family:-apple-system,'PingFang SC',sans-serif;line-height:1.7}" +
                "h1{font-size:22px;margin:0 0 12px}p{font-size:14px;color:#5d6b73}" +
                ".box{margin-top:18px;padding:14px;background:#fff;border-radius:10px;font-size:12px;color:#8a5a44;word-break:break-all}" +
                "</style></head><body><h1>本地服务启动失败</h1>" +
                "<p>请完全退出 App 后重新打开。如果仍然失败，可能是 47822 端口被占用。</p>" +
                "<div class='box'>" + message + "</div></body></html>";
        webView.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
        setContentView(webView);
    }


    private String formatUpdateProgress(int percent, long received, long total) {
        if (total > 0 && percent >= 0) {
            return String.format(
                    Locale.US,
                    "正在下载安装包 %d%%（%.1f MB / %.1f MB）",
                    percent,
                    received / 1048576.0,
                    total / 1048576.0);
        }
        return String.format(Locale.US, "正在下载安装包（已下载 %.1f MB）", received / 1048576.0);
    }

    private void emitUpdateEvent(final String phase, final int percent, final long received, final long total, final String message) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("phase", phase);
            if (percent >= 0) obj.put("percent", percent);
            obj.put("received", received);
            obj.put("total", total);
            if (message != null) obj.put("message", message);
            final String js = "window.__shiyiUpdateEvent && window.__shiyiUpdateEvent(" + obj.toString() + ")";
            runOnUiThread(() -> {
                if (webView != null) webView.evaluateJavascript(js, null);
            });
        } catch (Exception ignored) {
        }
    }

    private void downloadAndInstallApk(String urlString, String version) {
        File cacheDir = getCacheDir();
        String tag = version == null || version.isEmpty() ? "latest" : version;
        final File apkFile = new File(cacheDir, "shiyi-update-" + tag + ".apk");
        final File partFile = new File(cacheDir, apkFile.getName() + ".part");
        HttpURLConnection conn = null;
        try {
            URL url = new URL(urlString);
            conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(60000);
            conn.setInstanceFollowRedirects(true);
            conn.setRequestProperty("User-Agent", "ShiyiAndroid/" + tag);
            conn.setRequestProperty("Accept", "*/*");
            int code = conn.getResponseCode();
            if (code != HttpURLConnection.HTTP_OK) throw new IOException("HTTP " + code);
            long total = conn.getContentLengthLong();
            if (partFile.exists()) partFile.delete();
            InputStream in = new BufferedInputStream(conn.getInputStream());
            FileOutputStream out = new FileOutputStream(partFile);
            byte[] buffer = new byte[16384];
            long received = 0;
            long lastEmit = 0;
            int read;
            while ((read = in.read(buffer)) != -1) {
                out.write(buffer, 0, read);
                received += read;
                long now = SystemClock.elapsedRealtime();
                if (now - lastEmit >= 150) {
                    lastEmit = now;
                    int percent = total > 0 ? (int) Math.min(99L, received * 100L / total) : -1;
                    emitUpdateEvent("download", percent, received, total, formatUpdateProgress(percent, received, total));
                }
            }
            out.flush();
            out.close();
            in.close();
            if (total > 0 && received != total) throw new IOException("下载不完整，请重试");
            FileInputStream check = new FileInputStream(partFile);
            byte[] magic = new byte[2];
            int got = check.read(magic);
            check.close();
            if (got < 2 || magic[0] != 0x50 || magic[1] != 0x4B) throw new IOException("安装包校验失败");
            if (apkFile.exists()) apkFile.delete();
            if (!partFile.renameTo(apkFile)) throw new IOException("无法保存安装包");
            emitUpdateEvent("download", 100, received, total, "下载完成，正在准备安装…");
            final long finalReceived = received;
            final long finalTotal = total;
            runOnUiThread(() -> {
                updateDownloading = false;
                try {
                    if (!getPackageManager().canRequestPackageInstalls()) {
                        emitUpdateEvent("permission", -1, 0, 0, "请在系统设置里允许「拾遗错题本」安装未知应用，返回后再点一次「立即下载并安装」。");
                        Intent settings = new Intent(
                                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                Uri.parse("package:" + getPackageName()));
                        settings.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(settings);
                        return;
                    }
                    Uri apkUri = new Uri.Builder()
                            .scheme("content")
                            .authority(ApkProvider.AUTHORITY)
                            .appendPath(apkFile.getName())
                            .build();
                    Intent install = new Intent(Intent.ACTION_VIEW);
                    install.setDataAndType(apkUri, "application/vnd.android.package-archive");
                    install.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                    emitUpdateEvent("install", 100, finalReceived, finalTotal, "安装包已下载，正在打开系统安装程序…");
                    startActivity(install);
                } catch (Exception e) {
                    emitUpdateEvent("error", -1, 0, 0, "打开安装程序失败：" + e.getMessage());
                }
            });
        } catch (Exception e) {
            updateDownloading = false;
            try {
                if (partFile.exists()) partFile.delete();
            } catch (Exception ignored) {
            }
            String detail = e.getMessage() == null ? "请检查网络后重试" : e.getMessage();
            emitUpdateEvent("error", -1, 0, 0, "更新下载失败：" + detail);
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private class Bridge {
        @JavascriptInterface
        public void printPage() {
            runOnUiThread(() -> {
                try {
                    PrintManager manager = (PrintManager) getSystemService(PRINT_SERVICE);
                    PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter("拾遗错题本");
                    PrintAttributes attributes = new PrintAttributes.Builder()
                            .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                            .setResolution(new PrintAttributes.Resolution("pdf", "pdf", 600, 600))
                            .build();
                    manager.print("拾遗错题本", adapter, attributes);
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "打印失败：" + e.getMessage(), Toast.LENGTH_LONG).show();
                }
            });
        }

        @JavascriptInterface
        public void saveBase64(String base64, String filename, String mime) {
            new Thread(() -> {
                String message;
                try {
                    byte[] data = Base64.decode(base64, Base64.DEFAULT);
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, filename);
                    values.put(MediaStore.Downloads.MIME_TYPE,
                            mime == null || mime.isEmpty() ? "application/octet-stream" : mime);
                    values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/拾遗");
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (uri == null) throw new IllegalStateException("无法创建文件");
                    OutputStream stream = getContentResolver().openOutputStream(uri);
                    if (stream == null) throw new IllegalStateException("无法写入文件");
                    stream.write(data);
                    stream.close();
                    message = "已保存到「下载/拾遗」：" + filename;
                } catch (Exception e) {
                    message = "保存失败：" + e.getMessage();
                }
                final String finalMessage = message;
                runOnUiThread(() -> Toast.makeText(MainActivity.this, finalMessage, Toast.LENGTH_LONG).show());
            }).start();
        }

        @JavascriptInterface
        public void installUpdate(final String url, final String version) {
            if (updateDownloading) {
                emitUpdateEvent("download", -1, 0, 0, "正在下载更新，请稍候…");
                return;
            }
            if (url == null || !(url.startsWith("http://") || url.startsWith("https://"))) {
                emitUpdateEvent("error", -1, 0, 0, "更新地址无效");
                return;
            }
            updateDownloading = true;
            final String safeVersion = version == null ? "" : version.replaceAll("[^0-9A-Za-z._-]", "");
            new Thread(() -> downloadAndInstallApk(url, safeVersion)).start();
        }
    }
}
