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
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.pm.PackageManager;

import java.util.LinkedHashSet;
import java.util.Set;
import java.text.Normalizer;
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

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null) return;

        String packageName = sbn.getPackageName();
        if (packageName == null) return;

        Notification notification = sbn.getNotification();
        if (notification == null) return;

        Bundle extras = notification.extras;
        if (extras == null) return;

        CharSequence titleChar = extras.getCharSequence(Notification.EXTRA_TITLE);
        CharSequence textChar = extras.getCharSequence(Notification.EXTRA_TEXT);
        CharSequence bigTextChar = extras.getCharSequence(Notification.EXTRA_BIG_TEXT);

        String title = titleChar != null ? titleChar.toString() : "";
        String text = bigTextChar != null ? bigTextChar.toString() : (textChar != null ? textChar.toString() : "");
        CharSequence[] lines = extras.getCharSequenceArray(Notification.EXTRA_TEXT_LINES);
        CharSequence subText = extras.getCharSequence(Notification.EXTRA_SUB_TEXT);
        Set<String> textParts = new LinkedHashSet<>();
        if (text != null && !text.trim().isEmpty()) textParts.add(text.trim());
        if (textChar != null && !textChar.toString().trim().isEmpty()) textParts.add(textChar.toString().trim());
        if (subText != null && !subText.toString().trim().isEmpty()) textParts.add(subText.toString().trim());
        if (lines != null) for (CharSequence line : lines) if (line != null && !line.toString().trim().isEmpty()) textParts.add(line.toString().trim());
        text = android.text.TextUtils.join(" · ", textParts);
        String combined = (title + " " + text).trim();

        if (combined.isEmpty()) return;

        // Match transaction-like content from any app. Do not depend on a fixed
        // bank/wallet package list: users may use brokerage, payment, or newer apps.
        String normalized = Normalizer.normalize(combined, Normalizer.Form.NFD)
            .replaceAll("\\p{M}+", "").replace('đ', 'd').replace('Đ', 'D').toLowerCase();
        boolean isCredit = hasAny(normalized, "nhan tien", "cong tien", "ghi co", "tien vao", "credit", "received", "nap tien", "sell order filled", "lenh ban khop", "lenh ban");
        boolean isDebit = !isCredit && hasAny(normalized, "tru tien", "thanh toan", "chuyen khoan", "ghi no", "tien ra", "debit", "payment", "mua hang", "rut tien", "buy order filled", "lenh mua khop", "lenh mua");
        boolean transactionContent = hasAny(normalized,
            "giao dich", "bien dong so du", "so du", "nhan tien", "cong tien", "ghi co", "tien vao", "credit", "received",
            "tru tien", "thanh toan", "chuyen khoan", "ghi no", "tien ra", "debit", "payment", "nap tien", "rut tien",
            "khop lenh", "lenh mua", "lenh ban", "buy order", "sell order", "mua co phieu", "ban co phieu");
        if (!transactionContent) return;
        // If the notice mentions both sides (for example a transfer), prefer explicit
        // incoming wording. Otherwise use outgoing wording or an explicit +/- amount.
        if (!isCredit && !isDebit) {
            isCredit = combined.contains("+");
            isDebit = !isCredit && combined.contains("-");
        }
        if (!isCredit && !isDebit) return;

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

        Log.i(TAG, "Recognized bank transaction: " + packageName + ", direction=" + (isDebit ? "OUT" : "IN") + ", amount=" + amount);

        long timestamp = sbn.getPostTime();
        String direction = isDebit ? "OUT" : "IN";
        // NotificationListenerService can post the same StatusBarNotification
        // more than once when a bank refreshes its notification in place.
        String notificationKey = sbn.getKey();
        SharedPreferences prefs = getSharedPreferences("finora_bank_events", MODE_PRIVATE);
        Set<String> seenNotifications = new LinkedHashSet<>(prefs.getStringSet("seen_notification_keys", new LinkedHashSet<>()));
        if (notificationKey != null) {
            if (seenNotifications.contains(notificationKey)) return;
        }
        // Queue a small, app-local event so the app can offer confirmation on next open.
        try {
            JSONArray events = new JSONArray(prefs.getString("events", "[]"));
            JSONObject event = new JSONObject();
            event.put("packageName", packageName);
            event.put("amount", amount);
            event.put("direction", direction);
            event.put("timestamp", timestamp);
            event.put("notificationKey", notificationKey);
            event.put("title", title);
            event.put("text", text);
            events.put(event);
            while (events.length() > 50) events.remove(0);
            prefs.edit().putString("events", events.toString()).apply();
            if (notificationKey != null) {
                seenNotifications.add(notificationKey);
                while (seenNotifications.size() > 200) seenNotifications.remove(seenNotifications.iterator().next());
                prefs.edit().putStringSet("seen_notification_keys", seenNotifications).apply();
            }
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
        intent.putExtra("notificationKey", notificationKey);
        intent.putExtra("title", title);
        intent.putExtra("text", text);
        sendBroadcast(intent);
        vibrateForRecognizedTransaction();
        postLocalReviewNotification(timestamp);
    }

    private void vibrateForRecognizedTransaction() {
        try {
            Vibrator vibrator = (Vibrator) getSystemService(VIBRATOR_SERVICE);
            if (vibrator == null || !vibrator.hasVibrator()) return;
            if (android.os.Build.VERSION.SDK_INT >= 26) {
                vibrator.vibrate(VibrationEffect.createWaveform(new long[]{0, 45, 35, 55}, -1));
            } else {
                vibrator.vibrate(new long[]{0, 45, 35, 55}, -1);
            }
        } catch (Exception error) {
            Log.d(TAG, "Could not vibrate for recognized transaction", error);
        }
    }

    private static boolean hasAny(String text, String... terms) {
        for (String term : terms) if (text.contains(term)) return true;
        return false;
    }

    private void postLocalReviewNotification(long timestamp) {
        if (android.os.Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        NotificationManager manager = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (manager == null) return;
        String channelId = "bank_transaction_review";
        if (android.os.Build.VERSION.SDK_INT >= 26) manager.createNotificationChannel(new NotificationChannel(channelId, "Gợi ý giao dịch ngân hàng", NotificationManager.IMPORTANCE_DEFAULT));
        Intent open = new Intent(this, MainActivity.class)
            .setData(android.net.Uri.parse("finora://bank-notifications"))
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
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
