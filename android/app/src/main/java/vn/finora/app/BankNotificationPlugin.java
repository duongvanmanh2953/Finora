package vn.finora.app;

import android.content.BroadcastReceiver;
import android.content.Context;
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

    @Override public void handleOnDestroy() {
        if (receiver != null) { try { getContext().unregisterReceiver(receiver); } catch (Exception ignored) {} }
        super.handleOnDestroy();
    }
}
