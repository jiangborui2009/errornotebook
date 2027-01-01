package com.shiyi.wrongbook;

import android.content.Context;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URL;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class AssetServer {
    public static final int PORT = 47822;
    private static final int MAX_PROXY_BODY = 24 * 1024 * 1024;

    private static volatile boolean started = false;
    private static volatile String error = "";
    private static ServerSocket serverSocket;
    private static ExecutorService pool;
    private static AssetSource source;

    public interface AssetSource {
        InputStream open(String path) throws IOException;
    }

    private AssetServer() {
    }

    public static boolean start(Context context) {
        final Context appContext = context.getApplicationContext();
        return startWithSource(new AssetSource() {
            @Override
            public InputStream open(String path) throws IOException {
                return appContext.getAssets().open(path);
            }
        });
    }

    public static synchronized boolean startWithSource(AssetSource assetSource) {
        if (started) return true;
        try {
            source = assetSource;
            pool = Executors.newCachedThreadPool();
            ServerSocket socket = new ServerSocket();
            socket.setReuseAddress(true);
            socket.bind(new InetSocketAddress(InetAddress.getByName("127.0.0.1"), PORT));
            serverSocket = socket;
            started = true;
            Thread acceptor = new Thread(AssetServer::acceptLoop, "shiyi-asset-server");
            acceptor.setDaemon(true);
            acceptor.start();
            return true;
        } catch (Exception e) {
            error = String.valueOf(e.getMessage());
            return false;
        }
    }

    public static boolean isStarted() {
        return started;
    }

    public static String getError() {
        return error;
    }

    private static void acceptLoop() {
        while (started && serverSocket != null && !serverSocket.isClosed()) {
            try {
                Socket client = serverSocket.accept();
                pool.execute(() -> handle(client));
            } catch (IOException e) {
                if (started) e.printStackTrace();
            }
        }
    }

    private static void handle(Socket socket) {
        try (Socket client = socket) {
            client.setSoTimeout(30000);
            InputStream in = new BufferedInputStream(client.getInputStream());
            OutputStream out = new BufferedOutputStream(client.getOutputStream());

            String requestLine = readLine(in);
            if (requestLine == null || requestLine.isEmpty()) return;
            String[] parts = requestLine.split(" ");
            if (parts.length < 2) return;
            String method = parts[0];
            String rawPath = parts[1];

            Map<String, String> headers = new HashMap<>();
            String line;
            while ((line = readLine(in)) != null && !line.isEmpty()) {
                int index = line.indexOf(':');
                if (index > 0) {
                    headers.put(
                            line.substring(0, index).trim().toLowerCase(Locale.ROOT),
                            line.substring(index + 1).trim());
                }
            }

            String path = rawPath;
            int query = path.indexOf('?');
            if (query >= 0) path = path.substring(0, query);
            try {
                path = URLDecoder.decode(path, "UTF-8");
            } catch (Exception ignored) {
            }

            if ("POST".equalsIgnoreCase(method) && "/__ai_proxy".equals(path)) {
                handleProxy(in, out, headers);
                return;
            }
            if (!"GET".equalsIgnoreCase(method)) {
                writeError(out, 405, "Method Not Allowed");
                return;
            }
            if (path.isEmpty() || "/".equals(path)) path = "/index.html";
            if (path.contains("..")) {
                writeError(out, 400, "Bad Request");
                return;
            }

            String assetPath = path.startsWith("/") ? path.substring(1) : path;
            try {
                InputStream asset = source.open(assetPath);
                byte[] data = readAll(asset);
                asset.close();
                String head = "HTTP/1.1 200 OK\r\n" +
                        "Content-Type: " + mimeFor(path) + "\r\n" +
                        "Content-Length: " + data.length + "\r\n" +
                        "Cache-Control: " + (path.endsWith(".html") ? "no-cache" : "public, max-age=3600") + "\r\n" +
                        "Connection: close\r\n\r\n";
                out.write(head.getBytes(StandardCharsets.UTF_8));
                out.write(data);
                out.flush();
            } catch (IOException e) {
                writeError(out, 404, "Not Found");
            }
        } catch (Exception ignored) {
        }
    }

    private static void handleProxy(InputStream in, OutputStream out, Map<String, String> headers) throws IOException {
        int length = 0;
        try {
            length = Integer.parseInt(headers.getOrDefault("content-length", "0"));
        } catch (Exception ignored) {
        }
        if (length < 0 || length > MAX_PROXY_BODY) {
            writeError(out, 413, "Payload too large");
            return;
        }
        byte[] body = new byte[length];
        int offset = 0;
        while (offset < length) {
            int read = in.read(body, offset, length - offset);
            if (read < 0) break;
            offset += read;
        }

        String target = headers.get("x-shiyi-target");
        String auth = headers.get("authorization");
        String appVersion = headers.get("x-shiyi-version");
        String appPlatform = headers.get("x-shiyi-platform");
        String appDevice = headers.get("x-shiyi-device");
        String contentType = headers.getOrDefault("content-type", "application/json");
        if (target == null || target.isEmpty()) {
            writeError(out, 400, "Missing target");
            return;
        }

        HttpURLConnection connection = null;
        try {
            URL url = new URL(target);
            String protocol = url.getProtocol();
            if (!"http".equals(protocol) && !"https".equals(protocol)) {
                writeError(out, 400, "Bad protocol");
                return;
            }
            connection = (HttpURLConnection) url.openConnection();
            connection.setConnectTimeout(20000);
            connection.setReadTimeout(240000);
            connection.setRequestMethod("POST");
            connection.setDoOutput(true);
            connection.setRequestProperty("Content-Type", contentType);
            connection.setRequestProperty("Accept-Encoding", "identity");
            if (auth != null) connection.setRequestProperty("Authorization", auth);
            // 1.0.9：透传客户端版本号给 GLM-OCR 网关，旧版本会被服务端停用
            if (appVersion != null && !appVersion.isEmpty()) {
                connection.setRequestProperty("X-Shiyi-Version", appVersion);
            }
            // 1.14beta：透传匿名安装标识与平台，仅用于统计活跃设备
            if (appPlatform != null && !appPlatform.isEmpty()) {
                connection.setRequestProperty("X-Shiyi-Platform", appPlatform);
            }
            if (appDevice != null && !appDevice.isEmpty()) {
                connection.setRequestProperty("X-Shiyi-Device", appDevice);
            }
            connection.setFixedLengthStreamingMode(offset);
            OutputStream requestBody = connection.getOutputStream();
            requestBody.write(body, 0, offset);
            requestBody.flush();
            requestBody.close();

            int code = connection.getResponseCode();
            InputStream response = code >= 400 ? connection.getErrorStream() : connection.getInputStream();
            byte[] data = response == null ? new byte[0] : readAll(response);
            if (response != null) response.close();
            String responseType = connection.getContentType();
            if (responseType == null) responseType = "application/json; charset=utf-8";
            String encoding = connection.getContentEncoding();
            String head = "HTTP/1.1 " + code + " " + (code >= 400 ? "Error" : "OK") + "\r\n" +
                    "Content-Type: " + responseType + "\r\n" +
                    (encoding == null ? "" : "Content-Encoding: " + encoding + "\r\n") +
                    "Content-Length: " + data.length + "\r\n" +
                    "Cache-Control: no-store\r\n" +
                    "Access-Control-Allow-Origin: *\r\n" +
                    "Connection: close\r\n\r\n";
            out.write(head.getBytes(StandardCharsets.UTF_8));
            out.write(data);
            out.flush();
        } catch (Exception e) {
            String message = String.valueOf(e.getMessage()).replace("\\", "\\\\").replace("\"", "'");
            writeError(out, 502, "{\"error\":{\"message\":\"代理请求失败：" + message + "\"}}");
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private static String readLine(InputStream in) throws IOException {
        ByteArrayOutputStream buffer = new ByteArrayOutputStream();
        int value;
        while ((value = in.read()) != -1) {
            if (value == '\n') {
                byte[] bytes = buffer.toByteArray();
                int length = bytes.length;
                if (length > 0 && bytes[length - 1] == '\r') length -= 1;
                return new String(bytes, 0, length, StandardCharsets.UTF_8);
            }
            buffer.write(value);
            if (buffer.size() > 16384) break;
        }
        if (buffer.size() == 0) return null;
        return new String(buffer.toByteArray(), StandardCharsets.UTF_8);
    }

    private static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream buffer = new ByteArrayOutputStream();
        byte[] chunk = new byte[8192];
        int read;
        while ((read = in.read(chunk)) != -1) {
            buffer.write(chunk, 0, read);
        }
        return buffer.toByteArray();
    }

    private static void writeError(OutputStream out, int code, String message) {
        try {
            byte[] data = message.getBytes(StandardCharsets.UTF_8);
            String type = message.startsWith("{") ? "application/json; charset=utf-8" : "text/plain; charset=utf-8";
            String head = "HTTP/1.1 " + code + " Error\r\n" +
                    "Content-Type: " + type + "\r\n" +
                    "Content-Length: " + data.length + "\r\n" +
                    "Connection: close\r\n\r\n";
            out.write(head.getBytes(StandardCharsets.UTF_8));
            out.write(data);
            out.flush();
        } catch (IOException ignored) {
        }
    }

    private static String mimeFor(String path) {
        String lower = path.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".html")) return "text/html; charset=utf-8";
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "text/javascript; charset=utf-8";
        if (lower.endsWith(".css")) return "text/css; charset=utf-8";
        if (lower.endsWith(".json")) return "application/json; charset=utf-8";
        if (lower.endsWith(".webmanifest")) return "application/manifest+json; charset=utf-8";
        if (lower.endsWith(".wasm")) return "application/wasm";
        if (lower.endsWith(".gz")) return "application/gzip";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".gif")) return "image/gif";
        if (lower.endsWith(".ico")) return "image/x-icon";
        if (lower.endsWith(".woff")) return "font/woff";
        if (lower.endsWith(".woff2")) return "font/woff2";
        if (lower.endsWith(".ttf")) return "font/ttf";
        if (lower.endsWith(".map")) return "application/json; charset=utf-8";
        return "application/octet-stream";
    }
}
