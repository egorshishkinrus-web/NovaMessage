# NovaMessage — roadmap (no cryptocurrency)

## Implemented foundation
- [x] Responsive web client
- [x] Username/password registration and login
- [x] Password hashing and signed sessions
- [x] PostgreSQL schema and local Docker database
- [x] User discovery and direct conversations
- [x] Persistent message history
- [x] Real-time message delivery through Socket.IO

## Next milestones
1. Add automated API integration tests and deployment configuration.
2. Add Google OAuth and Sign in with Apple (requires provider app registrations and secrets).
3. Add message delivery/read states, typing/presence, blocking and reporting.
4. Add secure file uploads, voice notes and short video messages.
5. Add WebRTC audio/video calling with TURN infrastructure.
6. Build native Android/iOS clients for reliable push and lock-screen incoming calls.
7. Package Windows desktop app and Android APK/AAB.
8. Add group chats, admin/moderation tools, backups, monitoring and security review.
9. Deploy production service and connect a domain owned by the project owner.

## Important limitations
The current release is a real account + direct-message backend foundation, not a complete Telegram replacement. It is not end-to-end encrypted. Voice/video calling, file attachments, OAuth, native apps and push notifications are not yet implemented. Full-screen incoming calls while a phone is locked require native platform integrations and cannot be guaranteed by a website alone.
