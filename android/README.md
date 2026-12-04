# Android incoming-call integration

This is an Android WebView client and native incoming-call bridge, not a release-ready APK. It loads the production web client URL configured with the Gradle property `NOVAMESSAGE_WEB_URL` and `NOVAMESSAGE_API_URL` (defaults to a placeholder domain).

- Uses Firebase Cloud Messaging for incoming-call data messages.
- Uses Android's CallStyle notification on API 31+ and a full-screen notification intent.
- The full-screen activity is configured to appear over the lock screen where Android policy and user settings permit it.

## Required before testing on a device

1. Create a Firebase Android app with application ID `app.novamessage`.
2. Download its `google-services.json` into `android/app/` (never commit production Firebase credentials).
3. Configure the server secret `FIREBASE_SERVICE_ACCOUNT_JSON` with the Firebase service-account JSON. The API sends high-priority data messages to tokens registered at `POST /api/devices/push-token` with `{token, platform: 'android'}`. The native login flow must register/refresh the FCM token after the user authenticates. The server sends data messages with `type=incoming_call`, `callId`, `callerName`, `callType` and conversation metadata.
4. Request notification permission on Android 13+ and guide the user to allow full-screen notifications where required.
5. The native WebView loads the HTTPS client and grants browser camera/microphone permissions only for the configured trusted host. On answer, it opens the app; the web client retrieves the persisted ringing offer and completes the WebRTC handshake. Media currently runs in WebView rather than a native Telecom ConnectionService.

Android may suppress full-screen intents based on user settings, app eligibility, device vendor policy and OS version. Test on real devices. A browser tab cannot replace this native integration.
