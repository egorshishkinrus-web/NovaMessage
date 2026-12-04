# NovaMessage

A real-time messaging application foundation. No cryptocurrency or token features.

## What is implemented
- Account registration and login with username + password
- Password hashing with bcrypt
- Signed JWT sessions
- PostgreSQL persistence for users, direct conversations and messages
- User discovery by username/display name
- Direct chat creation
- Real-time message delivery with Socket.IO
- Message history and basic read receipts
- Responsive web client

## Local setup

Requirements: Node.js 20+, Docker Desktop (or PostgreSQL 16).

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start PostgreSQL:
   ```bash
   docker compose up -d db
   ```
3. Copy `.env.example` to `.env`. Set a long random `JWT_SECRET` (at least 32 characters). The example DB URL matches the included local Docker database.
4. Start the API and frontend in two terminals:
   ```bash
   npm run dev:server
   npm run dev
   ```
5. Open http://localhost:5173. Register two accounts in separate browsers/devices and start a direct chat by searching for the other username.

The server creates the database tables on startup. PostgreSQL must be reachable before starting the API.

## Production deployment
- Provision a managed PostgreSQL database with backups.
- Set `DATABASE_URL`, `JWT_SECRET`, `APP_URL`, `CORS_ORIGIN`, and `NODE_ENV=production`.
- Build the web client with `npm run build`.
- Run `npm start`; in production the API serves the built `dist` directory and Socket.IO from the same origin.
- Use HTTPS, a reverse proxy/load balancer with WebSocket support, monitoring, database backups and secret management.

## Not implemented yet
Google/Apple OAuth, file uploads, voice notes, video messages, audio/video calling, native Android/iOS incoming-call screens, push notifications, group chats, end-to-end encryption, moderation/admin tools, APK/EXE packaging and custom-domain deployment. These require additional provider credentials, native clients, infrastructure and device testing. A web client alone cannot guarantee full-screen incoming calls on a locked phone.

## Security notes
Never commit production credentials, OAuth secrets, JWT secrets or private keys. Use HTTPS in production. This initial messaging release stores message content on the server and is not end-to-end encrypted.
