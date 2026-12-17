package vn.finora.app;

import android.app.Notification;
import android.content.Intent;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.util.Log;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONObject;
import android.app.PendingIntent;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.pm.PackageManager;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * TÍCH SẢN — BANK NOTIFICATION LISTENER SERVICE
 *
 * Requirements:
 * - Explicit user opt-in required.
 * - Filters strictly for recognized Vietnamese banking applications.
 * - Extracts amount, currency, direction (OUT), and reference ID on-device.
 * - Does not store or forward unrelated personal notifications.
 */
public class BankNotificationListenerService extends NotificationListenerService {

    private static final String TAG = "BankNotifListener";

    // Supported banking package identifiers
    private static final Set<String> SUPPORTED_BANK_PACKAGES = new HashSet<>(Arrays.asList(
        "com.vcbmobile",                // Vietcombank
        "com.mbmobile",                 // MBBank
        "vn.com.techcombank.bb.app",    // Techcombank
        "com.vietinbank.ipay",          // VietinBank
        "com.vnpay.bidv",               // BIDV
        "com.vnpay.vpbankonline",       // VPBank
        "com.tpb.mb.gprsandroid",       // TPBank
        "mobile.acb.com.vn",            // ACB
        "com.vnpay.sacombank",          // Sacombank
        "com.vib.myvib2",               // VIB
        "com.mservice.momotransfer",    // MoMo
        "vn.com.vng.zalopay",           // ZaloPay
        "xyz.be.cake",                  // Cake by VPBank
        "com.timo.bank"                 // Timo
    ));

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null) return;

        String packageName = sbn.getPackageName();
        if (packageName == null || !SUPPORTED_BANK_PACKAGES.contains(packageName)) {
            // Ignore non-banking notifications immediately
            return;
        }

        Notification notification = sbn.getNotification();
        if (notification == null) return;

        Bundle extras = notification.extras;
        if (extras == null) return;

        CharSequence titleChar = extras.getCharSequence(Notification.EXTRA_TITLE);
        CharSequence textChar = extras.getCharSequence(Notification.EXTRA_TEXT);
        CharSequence bigTextChar = extras.getCharSequence(Notification.EXTRA_BIG_TEXT);

        String title = titleChar != null ? titleChar.toString() : "";
        String text = bigTextChar != null ? bigTextChar.toString() : (textChar != null ? textChar.toString() : "");
        String combined = (title + " " + text).trim();

        if (combined.isEmpty()) return;

        // On-device parsing for debit / expense transaction
        String normalized = combined.toLowerCase();
        // Prefer explicit incoming-transfer phrases: incoming notices may also mention
        // "chuyển khoản", which must not be misclassified as an outgoing payment.
        boolean isCredit = normalized.contains("nhận tiền") || normalized.contains("cộng tiền") || normalized.contains("ghi có") || normalized.contains("tien vao") || normalized.contains("tiền vào");
        boolean isDebit = !isCredit && (combined.contains("-") || normalized.contains("trừ") || normalized.contains("thanh toán") || normalized.contains("chuyển khoản") || normalized.contains("ghi nợ") || normalized.contains("tiền ra"));
        if (!isDebit && !isCredit) {
            return;
        }

        // Extract amount using regex
        Pattern pattern = Pattern.compile("(?:[-+]?\\s*)?(?:(?:[0-9]{1,3}[.,]){1,4}[0-9]{3}|[0-9]{4,15})(?:\\s*(?:VND|vnđ|đ|d))?", Pattern.CASE_INSENSITIVE);
        Matcher matcher = pattern.matcher(combined);
        long amount = 0;
        String amountToken = null;
        String fallbackToken = null;
        while (matcher.find()) {
            String candidate = matcher.group();
            String prefix = combined.substring(Math.max(0, matcher.start() - 30), matcher.start()).toLowerCase();
            if (fallbackToken == null) fallbackToken = candidate;
            boolean preferred = candidate.matches(".*[-+].*") || candidate.toLowerCase().matches(".*(?:vnd|vnđ|đ|d)$") || prefix.matches(".*(?:gd|giao\\s*d[iị]ch|s[oố]\\s*ti[eề]n|thanh\\s*to[aá]n|amount)\\s*[:=\\-]?\\s*$");
            if (preferred) { amountToken = candidate; break; }
        }
        if (amountToken == null) amountToken = fallbackToken;
        if (amountToken != null) {
            String clean = amountToken.replaceAll("[^0-9]", "");
            try {
                amount = Long.parseLong(clean);
            } catch (NumberFormatException ignored) {}
        }

        if (amount <= 0) return;

        Log.i(TAG, "Recognized bank debit: " + packageName + ", amount=" + amount);

        long timestamp = sbn.getPostTime();
        String direction = isDebit ? "OUT" : "IN";
        // Queue a small, app-local event so the app can offer confirmation on next open.
        try {
            SharedPreferences prefs = getSharedPreferences("finora_bank_events", MODE_PRIVATE);
            JSONArray events = new JSONArray(prefs.getString("events", "[]"));
            JSONObject event = new JSONObject();
            event.put("packageName", packageName);
            event.put("amount", amount);
            event.put("direction", direction);
            event.put("timestamp", timestamp);
            event.put("notificationKey", sbn.getKey());
            event.put("title", title);
            event.put("text", text);
            events.put(event);
            while (events.length() > 50) events.remove(0);
            prefs.edit().putString("events", events.toString()).apply();
        } catch (Exception error) {
            Log.w(TAG, "Could not queue bank suggestion", error);
        }

        // Broadcast only inside Finora so the active app can show an in-app suggestion.
        Intent intent = new Intent("vn.finora.app.BANK_TRANSACTION_EVENT");
        intent.setPackage(getPackageName());
        intent.putExtra("packageName", packageName);
        intent.putExtra("amount", amount);
        intent.putExtra("direction", direction);
        intent.putExtra("timestamp", timestamp);
        intent.putExtra("notificationKey", sbn.getKey());
        intent.putExtra("title", title);
        intent.putExtra("text", text);
        sendBroadcast(intent);
        postLocalReviewNotification(timestamp);
    }

    private void postLocalReviewNotification(long timestamp) {
        if (android.os.Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        NotificationManager manager = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (manager == null) return;
        String channelId = "bank_transaction_review";
        if (android.os.Build.VERSION.SDK_INT >= 26) manager.createNotificationChannel(new NotificationChannel(channelId, "Gợi ý giao dịch ngân hàng", NotificationManager.IMPORTANCE_DEFAULT));
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pending = PendingIntent.getActivity(this, (int) timestamp, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder = android.os.Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, channelId) : new Notification.Builder(this);
        builder.setSmallIcon(getApplicationInfo().icon)
            .setContentTitle("Finora nhận diện biến động ngân hàng")
            .setContentText("Mở Finora để kiểm tra và xác nhận giao dịch.")
            .setContentIntent(pending)
            .setAutoCancel(true);
        manager.notify((int) (timestamp & 0x7fffffff), builder.build());
    }

    @Override
    public void onNotificationRemoved(StatusBarNotification sbn) {
        // No-op
    }
}
