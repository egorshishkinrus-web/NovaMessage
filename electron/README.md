# Windows desktop packaging

Electron shell and NSIS packaging metadata are included. The desktop app loads the deployed NovaMessage HTTPS URL; it does not bundle PostgreSQL or the backend server.

Before packaging:
1. Deploy the API and web client to a stable HTTPS domain.
2. Replace the placeholder `serverUrl` in `electron/server-config.json` with that URL (or set `NOVAMESSAGE_URL` at runtime).
3. Run `npm run desktop:dist` on a supported build runner.

No EXE has been built yet, as requested. The desktop package must not ship pointing at localhost.
