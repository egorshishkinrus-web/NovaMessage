# Provider and deployment configuration

These steps create the external application identifiers. Never commit private keys, Firebase service-account JSON or Apple .p8 keys.

## Google Sign-In

1. Create a Google Cloud project and configure the OAuth consent screen.
2. Create an OAuth client ID for a **Web application**.
3. Add the final website origins to Authorized JavaScript origins (local development origin and the eventual HTTPS site).
4. Set `GOOGLE_CLIENT_ID` in the backend environment to the Web client ID.
5. Restart the backend. The login screen reads the public client ID from `GET /api/config`; the backend verifies the Google ID token audience and signature.

## Sign in with Apple

1. Enroll in the Apple Developer Program and create/enable a primary App ID.
2. Create a **Services ID** for web sign-in and associate it with the primary App ID.
3. Configure the website domain and return URL in the Services ID configuration.
4. Set `APPLE_CLIENT_ID` to the Services ID identifier and `APPLE_REDIRECT_URI` to the exact registered return URL. Set `APPLE_TEAM_ID`, `APPLE_KEY_ID` and `APPLE_PRIVATE_KEY` from the Apple Developer key created for Sign in with Apple.
5. Restart the backend. The browser uses Sign in with Apple JS; the server exchanges the one-time authorization code using the Apple client secret, then verifies the signed identity token, audience and nonce. Keep the `.p8` private key server-side and store newlines as `\\n` if needed.

Apple web sign-in requires the Apple Developer account and domain verification. The first authorization may provide the user's name; Apple may not send it again.

## Firebase Android incoming calls

1. Register Android package ID `app.novamessage` in Firebase.
2. Put the downloaded `google-services.json` in `android/app/` locally (do not commit it).
3. Configure `FIREBASE_SERVICE_ACCOUNT_JSON` as a backend secret using the Firebase service-account JSON.
4. Set the Gradle project property `NOVAMESSAGE_URL` to the deployed HTTPS origin.
5. Android login registers its FCM token through the native bridge. The server then sends high-priority incoming-call data messages.
6. On Android 13+, grant notification permission. On supported Android versions, allow full-screen notifications for NovaMessage.

Full-screen call presentation is controlled by Android and may be restricted by user settings or device policy. The answer action opens the authenticated client, which fetches the still-ringing call and completes WebRTC setup. This is not yet a native Telecom ConnectionService.

## TURN relay

The app advertises a public STUN server by default. STUN alone does not guarantee peer-to-peer connectivity across carrier NATs, corporate networks or restrictive firewalls. Provision a TURN service and set:
- `TURN_URLS`: comma-separated `turn:` or `turns:` URLs
- `TURN_SHARED_SECRET`: long random secret shared only by the API and Coturn

The API derives time-limited TURN usernames and HMAC credentials from `TURN_SHARED_SECRET`; the shared secret stays on the server. TURN credentials are valid for one hour. The repository includes an optional Coturn service in Docker Compose; configure `TURN_SHARED_SECRET`, `TURN_PUBLIC_IP`, and `TURN_URLS`, then start it with `docker compose --profile turn up -d turn`. Open UDP/TCP 3478 and the UDP relay range 49160–49200 on the server firewall.

## GitHub Pages

GitHub Pages can provide the free project URL `https://egorshishkinrus-web.github.io/NovaMessage/`. It only hosts static files. First deploy the Node.js API, Socket.IO and PostgreSQL elsewhere with HTTPS and WebSocket support. Then:
1. Set the GitHub repository Actions secret `VITE_API_URL` to the backend origin.
2. Configure the backend `CORS_ORIGIN` to include the GitHub Pages origin.
3. Enable repository Settings → Pages → GitHub Actions.
4. Run the workflow **Publish NovaMessage web client** manually.

A custom domain is optional but must be owned and pointed at GitHub Pages with DNS records. The GitHub Pages workflow is manual-only and has not been run.

## Windows desktop

The Electron shell is configured for an NSIS installer. It must load the same deployed HTTPS app as the web client; it is not a self-contained backend. Configure the server URL in `electron/server-config.json` before producing the installer.
