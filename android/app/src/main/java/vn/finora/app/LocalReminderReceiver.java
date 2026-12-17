package vn.finora.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import org.json.JSONObject;
import org.json.JSONArray;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Locale;

public class LocalReminderReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        if (Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())) {
            restoreSchedules(context);
            return;
        }
        String id = intent.getStringExtra("id");
        if (id == null) return;
        try {
            JSONObject schedule = new JSONObject(context.getSharedPreferences("finora_local_reminders", Context.MODE_PRIVATE).getString("schedule:" + id, "{}"));
            if (schedule.length() == 0) return;
            postNotification(context, schedule, intent.getStringExtra("dueDate"));
            scheduleNext(context, schedule, intent.getStringExtra("dueDate"));
        } catch (Exception ignored) {}
    }

    private void restoreSchedules(Context context) {
        try {
            android.content.SharedPreferences prefs = context.getSharedPreferences("finora_local_reminders", Context.MODE_PRIVATE);
            JSONArray ids = new JSONArray(prefs.getString("ids", "[]"));
            AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (alarms == null) return;
            for (int i = 0; i < ids.length(); i++) {
                JSONObject item = new JSONObject(prefs.getString("schedule:" + ids.optString(i), "{}"));
                if (item.length() > 0) BankNotificationPlugin.setReminder(alarms, context, item);
            }
        } catch (Exception ignored) {}
    }

    private void postNotification(Context context, JSONObject item, String date) {
        if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        String channel = "finora_due_reminders";
        if (Build.VERSION.SDK_INT >= 26) manager.createNotificationChannel(new NotificationChannel(channel, "Nhắc khoản đến hạn", NotificationManager.IMPORTANCE_DEFAULT));
        Intent open = new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pending = PendingIntent.getActivity(context, item.optString("id").hashCode(), open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(context, channel) : new Notification.Builder(context);
        String title = item.optString("name", "Khoản định kỳ");
        String amount = item.optLong("amount") > 0 ? " · " + String.format(Locale.forLanguageTag("vi-VN"), "%,d₫", item.optLong("amount")) : "";
        builder.setSmallIcon(context.getApplicationInfo().icon).setContentTitle("Finora nhắc khoản đến hạn").setContentText(title + amount + " · " + (date == null ? "sắp đến hạn" : date)).setContentIntent(pending).setAutoCancel(true);
        manager.notify(item.optString("id").hashCode(), builder.build());
    }

    private void scheduleNext(Context context, JSONObject item, String lastDate) throws Exception {
        if (lastDate == null) return;
        Calendar next = Calendar.getInstance(); next.setTime(new SimpleDateFormat("yyyy-MM-dd", Locale.US).parse(lastDate));
        String frequency = item.optString("frequency");
        if ("daily".equals(frequency)) next.add(Calendar.DAY_OF_YEAR, 1);
        else if ("weekly".equals(frequency)) next.add(Calendar.DAY_OF_YEAR, 7);
        else if ("yearly".equals(frequency)) next.add(Calendar.YEAR, 1);
        else {
            int desiredDay = item.optInt("dayOfMonth", next.get(Calendar.DAY_OF_MONTH));
            next.add(Calendar.MONTH, 1); next.set(Calendar.DAY_OF_MONTH, Math.min(desiredDay, next.getActualMaximum(Calendar.DAY_OF_MONTH)));
        }
        String nextDate = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(next.getTime());
        item.put("nextDate", nextDate);
        Context app = context.getApplicationContext();
        app.getSharedPreferences("finora_local_reminders", Context.MODE_PRIVATE).edit().putString("schedule:" + item.getString("id"), item.toString()).apply();
        AlarmManager alarms = (AlarmManager) app.getSystemService(Context.ALARM_SERVICE);
        if (alarms != null) BankNotificationPlugin.setReminder(alarms, app, item);
    }
}
