package app.novamessage

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.Person
import androidx.core.app.NotificationCompat.CallStyle
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

class NovaMessagingService : FirebaseMessagingService() {
    override fun onNewToken(token: String) { PushTokenRegistrar.registerSavedSession(this, token) }
    override fun onMessageReceived(message: RemoteMessage) {
        if (message.data["type"] != "incoming_call") return
        val callId = message.data["callId"] ?: return
        val caller = message.data["callerName"] ?: "NovaMessage contact"
        val callType = message.data["callType"] ?: "audio"
        val notificationManager = getSystemService(NotificationManager::class.java)
        val channelId = "incoming_calls"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            notificationManager.createNotificationChannel(
                NotificationChannel(channelId, "Incoming calls", NotificationManager.IMPORTANCE_HIGH).apply {
                    description = "Incoming NovaMessage audio and video calls"
                    lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
                }
            )
        }
        val person = Person.Builder().setName(caller).setImportant(true).build()
        val answerIntent = Intent(this, CallActionReceiver::class.java).apply {
            action = "app.novamessage.CALL_ANSWER"
            putExtra("callId", callId)
            putExtra("callerName", caller)
            putExtra("callType", callType)
        }
        val declineIntent = Intent(this, CallActionReceiver::class.java).apply {
            action = "app.novamessage.CALL_DECLINE"
            putExtra("callId", callId)
            putExtra("conversationId", message.data["conversationId"])
        }
        val callActivityIntent = Intent(this, CallActivity::class.java).apply {
            putExtra("callId", callId)
            putExtra("callerName", caller)
            putExtra("callType", callType)
            putExtra("conversationId", message.data["conversationId"])
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val fullScreen = PendingIntent.getActivity(this, callId.hashCode() + 2, callActivityIntent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val answer = PendingIntent.getBroadcast(this, callId.hashCode(), answerIntent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val decline = PendingIntent.getBroadcast(this, callId.hashCode() + 1, declineIntent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val notification = NotificationCompat.Builder(this, channelId)
            .setSmallIcon(android.R.drawable.sym_call_incoming)
            .setContentTitle(if (callType == "video") "Incoming video call" else "Incoming audio call")
            .setContentText(caller)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setFullScreenIntent(fullScreen, true)
            .setStyle(CallStyle.forIncomingCall(person, decline, answer))
            .setOngoing(true)
            .build()
        notificationManager.notify(callId.hashCode(), notification)
    }
}
