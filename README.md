# NovaMessage

A real-time messaging application foundation. No cryptocurrency, token or wallet features.

## Implemented
- Username/password registration and login
- Password hashing with bcrypt and signed JWT sessions
- PostgreSQL persistence for users, direct conversations and messages
- Search users by username/display name and create direct chats
- Persistent message history and basic read receipts
- Real-time message delivery through Socket.IO
- Authenticated photo/file uploads (25 MB limit) and browser voice-note recording
- WebRTC 1:1 audio/video calling with Socket.IO signaling (TURN relay recommended)
- Google Identity Services and Sign in with Apple integration points (provider IDs required)
- FCM push-token registry and incoming-call push dispatch when Firebase Admin is configured
- Responsive web client, installable PWA shell and Docker-based local deployment
- Electron Windows desktop wrapper and manual GitHub Pages publishing workflow

## Run the application locally

Requirements: Docker Desktop (or Docker Engine with Compose).

1. Clone the repository and enter its folder.
2. Copy the environment template:
   ```bash
   cp .env.example .env
   ```
3. Replace `JWT_SECRET` in `.env` with a random secret of at least 32 characters.
4. Start the database, API and web client:
   ```bash
   docker compose up --build
   ```
5. Open http://localhost:3000 and register an account.
6. Open another browser or device, register a second account, search for the first account's username and start chatting.

The PostgreSQL data is persisted in the `nova_pgdata` Docker volume. The server creates the required tables on startup.

### Development without Docker for the app
Start PostgreSQL separately, then run:
```bash
npm install
npm run dev:server
npm run dev
```
Open http://localhost:5173. The Vite development server proxies API and Socket.IO requests to localhost:3000.

## Production
- Use a managed PostgreSQL database with automated backups.
- Set a strong secret in a secret manager; never use the example secret.
- Set `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, and `NODE_ENV=production`.
- Deploy behind HTTPS with WebSocket support.
- Configure monitoring, log retention, backup restore tests and abuse protection.
- Register a domain and configure DNS/TLS with the hosting provider.

## Not implemented yet
Complete native Android/iOS messenger clients and media call integration, push-token onboarding in the native client, TURN relay service configuration, end-to-end encryption, admin/moderation tools, signed APK/EXE artifacts and production deployment. Google and Apple sign-in require provider app registrations and the matching environment variables. WebRTC calling requires HTTPS and is not guaranteed to connect across all networks without a configured TURN server.

## Security
Passwords are stored as bcrypt hashes. Access tokens are signed server-side. Message contents are stored on the server; this initial release is **not end-to-end encrypted**. Use HTTPS in production and never commit real credentials.


## Public web address (GitHub Pages)

A manual-only GitHub Pages workflow is included. GitHub can provide a free address like `https://egorshishkinrus-web.github.io/NovaMessage/`. Pages hosts only the static web client; it does not run this Node.js API, Socket.IO server or PostgreSQL. Before publishing, deploy the API to an HTTPS host, set the repository Actions secret `VITE_API_URL` to that API origin, enable GitHub Pages with GitHub Actions as the source, then manually run **Publish NovaMessage web client**. A custom domain additionally requires owning the domain and configuring its DNS records.

## OAuth and calls configuration

See [provider setup instructions](docs/PROVIDER_SETUP.md). Set `GOOGLE_CLIENT_ID` and `APPLE_CLIENT_ID` (plus `APPLE_REDIRECT_URI`) after registering the matching web applications with Google Cloud and Apple Developer. WebRTC signaling and browser media capture are implemented for one-to-one calls. For reliable connections across restrictive networks, configure a TURN provider using `TURN_URLS`, `TURN_USERNAME` and `TURN_CREDENTIAL`. The included Android project is a WebView client with microphone/camera permission handling, FCM token registration, CallStyle notifications and a lock-screen call handoff to the web client's persisted incoming-call flow. It still needs a Firebase `google-services.json`, production URL, native-device tests and a dedicated native media/Telecom integration for a fully native call UI.
