# NovaMessage — implementation roadmap

## Milestone 0 — UI prototype
- [x] Vite web shell and responsive messenger interface
- [x] Chat list and local message composition
- [x] Project documentation
- [ ] Accessibility and browser QA

## Milestone 1 — Accounts and messaging
- [ ] Backend API (Node.js + TypeScript)
- [ ] PostgreSQL schema: users, devices, conversations, members, messages, attachments
- [ ] Google OAuth and Apple Sign-In with server-side token verification
- [ ] WebSocket delivery, typing indicators, read receipts, presence
- [ ] Rate limits, abuse reporting, blocking, account deletion
- [ ] Object storage with signed uploads and malware scanning

## Milestone 2 — Voice, video and mobile notifications
- [ ] WebRTC signaling and TURN infrastructure
- [ ] One-to-one audio/video calls
- [ ] Group calls and screen sharing
- [ ] Android native incoming-call UI via FCM + ConnectionService/CallStyle
- [ ] iOS incoming-call UI via PushKit + CallKit
- [ ] Call history, ringtone settings, permissions and privacy controls
- [ ] Voice notes and short video messages

## Milestone 3 — Native clients
- [ ] Android app and signed APK/AAB
- [ ] Windows desktop app (Tauri) and signed installer/EXE
- [ ] Push notification integration and deep links
- [ ] Release signing, crash reporting and update channels

## Milestone 4 — TON and NovaCoin
- [ ] Decide token utility, supply, decimals, distribution and governance
- [ ] Threat model and independent smart-contract audit
- [ ] Jetton contract on TON testnet first
- [ ] TON Connect wallet connection
- [ ] Admin issuance with role-based access, multisig and audit log
- [ ] Mainnet only after legal, security and operational review

## Milestone 5 — Production
- [ ] Production hosting, database backups and observability
- [ ] Domain registration by project owner and HTTPS/DNS setup
- [ ] Privacy policy, terms, retention and moderation processes
- [ ] Load, security and recovery testing

## Release gates
No milestone is considered production-ready until tests pass, secrets are stored outside Git, and the feature is verified on real devices. A web page cannot guarantee full-screen incoming calls while a phone is locked; that requires native platform integrations and platform permissions.
