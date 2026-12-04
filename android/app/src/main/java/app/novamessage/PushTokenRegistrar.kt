package app.novamessage

import android.content.Context
import com.google.firebase.messaging.FirebaseMessaging
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject

object PushTokenRegistrar {
    private const val PREFS = "nova_native_session"
    private const val JWT = "jwt"
    private val client = OkHttpClient()
    private val jsonType = "application/json; charset=utf-8".toMediaType()

    fun saveSessionAndRegister(context: Context, jwt: String) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(JWT, jwt).apply()
        FirebaseMessaging.getInstance().token.addOnSuccessListener { token -> register(context, jwt, token) }
    }

    fun registerSavedSession(context: Context, token: String) {
        val jwt = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(JWT, null) ?: return
        register(context, jwt, token)
    }

    fun clearSession(context: Context) {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val jwt = prefs.getString(JWT, null)
        FirebaseMessaging.getInstance().token.addOnSuccessListener { token ->
            if (jwt != null) {
                val body = JSONObject().put("token", token).toString().toRequestBody(jsonType)
                val request = Request.Builder().url(BuildConfig.NOVA_API_URL.trimEnd('/') + "/api/devices/push-token")
                    .delete(body).header("Authorization", "Bearer $jwt").build()
                client.newCall(request).enqueue(object : okhttp3.Callback {
                    override fun onFailure(call: okhttp3.Call, e: java.io.IOException) {}
                    override fun onResponse(call: okhttp3.Call, response: okhttp3.Response) { response.close() }
                })
            }
        }
        prefs.edit().remove(JWT).apply()
    }


    fun rejectCall(context: Context, conversationId: String?, callId: String) {
        if (conversationId.isNullOrBlank()) return
        val jwt = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(JWT, null) ?: return
        val body = "{}".toRequestBody(jsonType)
        val request = Request.Builder().url(BuildConfig.NOVA_API_URL.trimEnd('/') + "/api/calls/" + callId + "/reject")
            .post(body).header("Authorization", "Bearer $jwt").build()
        client.newCall(request).enqueue(object : okhttp3.Callback {
            override fun onFailure(call: okhttp3.Call, e: java.io.IOException) {}
            override fun onResponse(call: okhttp3.Call, response: okhttp3.Response) { response.close() }
        })
    }

    private fun register(context: Context, jwt: String, token: String) {
        val body = JSONObject().put("token", token).put("platform", "android").toString().toRequestBody(jsonType)
        val request = Request.Builder().url(BuildConfig.NOVA_API_URL.trimEnd('/') + "/api/devices/push-token")
            .post(body).header("Authorization", "Bearer $jwt").build()
        client.newCall(request).enqueue(object : okhttp3.Callback {
            override fun onFailure(call: okhttp3.Call, e: java.io.IOException) {}
            override fun onResponse(call: okhttp3.Call, response: okhttp3.Response) { response.close() }
        })
    }
}
