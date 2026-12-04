# NovaMessage

NovaMessage is an early UI prototype for a cross-platform messenger.

## Current status
This repository currently contains a front-end demonstration, not a production messenger. Messages are local to the page; authentication, real-time delivery, calls, push notifications, cloud storage, TON contracts and admin authorization are not connected.

## Run locally
```bash
npm install
npm run dev
```

## Planned architecture
- Web: Vite + TypeScript frontend
- Backend: Node.js API, PostgreSQL, Redis, WebSocket
- Media: object storage + signed upload URLs
- Calls: WebRTC with TURN/STUN and signaling
- Android incoming calls: native Android ConnectionService/CallStyle + FCM
- iOS incoming calls: PushKit + CallKit (subject to Apple policies)
- Identity: Google OAuth and Sign in with Apple, server-side token verification
- TON: TON Connect and a separately audited jetton contract; no private keys stored in the app

## Security
Never commit access tokens, wallet seed phrases, private keys, OAuth client secrets or production credentials. Use environment variables and a secret manager.

## Delivery targets
- Website: deploy to a hosting provider and connect a domain owned by the project owner.
- Android APK: native wrapper/client with push and call integration.
- Windows EXE: Tauri desktop client.
