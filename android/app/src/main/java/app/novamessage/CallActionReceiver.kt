package app.novamessage

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.app.NotificationManager

class CallActionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val callId = intent.getStringExtra("callId") ?: return
        context.getSystemService(NotificationManager::class.java).cancel(callId.hashCode())
        if (intent.action == "app.novamessage.CALL_DECLINE") {
            PushTokenRegistrar.rejectCall(context, intent.getStringExtra("conversationId"), callId)
        }
        if (intent.action == "app.novamessage.CALL_ANSWER") {
            val activity = Intent(context, MainActivity::class.java).apply {
                putExtras(intent)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            }
            context.startActivity(activity)
        }
    }
}
