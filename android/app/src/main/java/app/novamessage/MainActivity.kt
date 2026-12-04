package app.novamessage

import android.app.Activity
import android.os.Bundle
import android.widget.TextView

class MainActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val label = TextView(this).apply {
            text = "NovaMessage\n\nAndroid client shell. Configure Firebase and the production API before release."
            textSize = 18f
            setPadding(32, 48, 32, 32)
        }
        setContentView(label)
    }
}
