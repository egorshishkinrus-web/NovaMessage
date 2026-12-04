package app.novamessage

import android.app.Activity
import android.os.Bundle
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

class CallActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val caller = intent.getStringExtra("callerName") ?: "NovaMessage"
        val type = intent.getStringExtra("callType") ?: "audio"
        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(28, 28, 28, 28)
        }
        layout.addView(TextView(this).apply {
            text = if (type == "video") "Incoming video call\n$caller" else "Incoming audio call\n$caller"
            textSize = 24f
            gravity = Gravity.CENTER
        })
        layout.addView(Button(this).apply {
            text = "Open NovaMessage to answer"
            setOnClickListener {
                startActivity(packageManager.getLaunchIntentForPackage(packageName))
                finish()
            }
        })
        layout.addView(Button(this).apply {
            text = "Decline"
            setOnClickListener { PushTokenRegistrar.rejectCall(this@CallActivity, intent.getStringExtra("conversationId"), intent.getStringExtra("callId") ?: ""); finish() }
        })
        setContentView(layout)
    }
}
