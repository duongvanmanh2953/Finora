package vn.finora.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.Intent;
import android.content.IntentFilter;
import android.provider.Settings;
import android.Manifest;
import android.content.pm.PackageManager;
import android.text.TextUtils;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONObject;
import android.app.AlarmManager;
import android.app.PendingIntent;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Locale;

@CapacitorPlugin(name = "BankNotification")
public class BankNotificationPlugin extends Plugin {
    private BroadcastReceiver receiver;

    @Override
    public void load() {
        receiver = new BroadcastReceiver() {
            @Override public void onReceive(Context context, Intent intent) {
                if (!"vn.finora.app.BANK_TRANSACTION_EVENT".equals(intent.getAction())) return;
                JSObject event = new JSObject();
                event.put("packageName", intent.getStringExtra("packageName"));
                event.put("amount", intent.getLongExtra("amount", 0));
                event.put("direction", intent.getStringExtra("direction"));
                event.put("timestamp", intent.getLongExtra("timestamp", System.currentTimeMillis()));
                event.put("notificationKey", intent.getStringExtra("notificationKey"));
                event.put("title", intent.getStringExtra("title"));
                event.put("text", intent.getStringExtra("text"));
                notifyListeners("transaction", event);
            }
        };
        IntentFilter filter = new IntentFilter("vn.finora.app.BANK_TRANSACTION_EVENT");
        if (android.os.Build.VERSION.SDK_INT >= 33) getContext().registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED);
        else getContext().registerReceiver(receiver, filter);
    }

    @PluginMethod public void hasAccess(PluginCall call) {
        String listeners = Settings.Secure.getString(getContext().getContentResolver(), "enabled_notification_listeners");
        boolean allowed = listeners != null && !TextUtils.isEmpty(listeners) && listeners.contains(getContext().getPackageName());
        JSObject result = new JSObject(); result.put("enabled", allowed); call.resolve(result);
    }

    @PluginMethod public void hasLocalAlertsPermission(PluginCall call) {
        boolean allowed = android.os.Build.VERSION.SDK_INT < 33 ||
            getContext().checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
        JSObject result = new JSObject(); result.put("enabled", allowed); call.resolve(result);
    }

    @PluginMethod public void openSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent); call.resolve();
    }

    @PluginMethod public void requestLocalAlerts(PluginCall call) {
        if (android.os.Build.VERSION.SDK_INT >= 33 && getContext().checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            getActivity().requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 8261);
        }
        call.resolve();
    }

    @PluginMethod public void drainPending(PluginCall call) {
        String raw = getContext().getSharedPreferences("finora_bank_events", Context.MODE_PRIVATE).getString("events", "[]");
        try {
            JSONArray source = new JSONArray(raw); JSArray events = new JSArray();
            for (int i = 0; i < source.length(); i++) events.put(source.getJSONObject(i));
            getContext().getSharedPreferences("finora_bank_events", Context.MODE_PRIVATE).edit().putString("events", "[]").apply();
            JSObject result = new JSObject(); result.put("events", events); call.resolve(result);
        } catch (Exception error) { call.reject("Could not read queued bank events", error); }
    }

    @PluginMethod public void scheduleRecurringReminders(PluginCall call) {
        JSONArray schedules = call.getArray("schedules");
        if (schedules == null) { call.reject("Missing reminder schedules"); return; }
        Context context = getContext();
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        SharedPreferences prefs = context.getSharedPreferences("finora_local_reminders", Context.MODE_PRIVATE);
        try {
            JSONArray old = new JSONArray(prefs.getString("ids", "[]"));
            for (int i=0; i<old.length(); i++) cancelReminder(alarms, context, old.optString(i));
            JSONArray ids = new JSONArray();
            for (int i=0; i<schedules.length(); i++) {
                JSONObject item = schedules.optJSONObject(i);
                if (item == null || !item.optBoolean("active", false) || !"expense".equals(item.optString("type")) || item.optInt("reminderDaysBefore", 3) == 0) continue;
                String id = item.optString("id");
                if (id.isEmpty()) continue;
                JSONObject stored = new JSONObject(prefs.getString("schedule:" + id, "{}"));
                String incomingDate = item.optString("nextDate");
                if (stored.length() > 0 && incomingDate.equals(stored.optString("sourceNextDate"))) {
                    item.put("nextDate", stored.optString("nextDate", incomingDate));
                }
                item.put("sourceNextDate", incomingDate);
                prefs.edit().putString("schedule:" + id, item.toString()).apply();
                ids.put(id);
                setReminder(alarms, context, item);
            }
            prefs.edit().putString("ids", ids.toString()).apply();
            call.resolve();
        } catch (Exception error) { call.reject("Could not schedule reminders", error); }
    }

    static void setReminder(AlarmManager alarms, Context context, JSONObject item) throws Exception {
        String id = item.getString("id");
        String dueDate = item.getString("nextDate");
        Calendar due = Calendar.getInstance();
        due.setTime(new SimpleDateFormat("yyyy-MM-dd", Locale.US).parse(dueDate));
        due.add(Calendar.DAY_OF_YEAR, -Math.max(0, item.optInt("reminderDaysBefore", 3)));
        due.set(Calendar.HOUR_OF_DAY, 9); due.set(Calendar.MINUTE, 0); due.set(Calendar.SECOND, 0); due.set(Calendar.MILLISECOND, 0);
        if (due.getTimeInMillis() <= System.currentTimeMillis()) due.setTimeInMillis(System.currentTimeMillis() + 10_000L);
        Intent intent = new Intent(context, LocalReminderReceiver.class).setAction("vn.finora.app.RECURRING_REMINDER:" + id);
        intent.putExtra("id", id); intent.putExtra("dueDate", dueDate);
        PendingIntent pending = PendingIntent.getBroadcast(context, id.hashCode(), intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, due.getTimeInMillis(), pending);
    }

    static void cancelReminder(AlarmManager alarms, Context context, String id) {
        Intent intent = new Intent(context, LocalReminderReceiver.class).setAction("vn.finora.app.RECURRING_REMINDER:" + id);
        PendingIntent pending = PendingIntent.getBroadcast(context, id.hashCode(), intent, PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
        if (pending != null) { alarms.cancel(pending); pending.cancel(); }
    }

    @Override public void handleOnDestroy() {
        if (receiver != null) { try { getContext().unregisterReceiver(receiver); } catch (Exception ignored) {} }
        super.handleOnDestroy();
    }
}
