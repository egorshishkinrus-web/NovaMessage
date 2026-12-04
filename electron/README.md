# Windows desktop packaging

Electron shell and NSIS packaging metadata are included. The desktop app loads the deployed NovaMessage HTTPS URL; it does not bundle PostgreSQL or the backend server.

Before packaging:
1. Deploy the API and web client to a stable HTTPS domain.
2. Set `NOVAMESSAGE_URL` to that URL in the packaging environment.
3. Run `npm run desktop:dist` on a supported build runner.

No EXE has been built yet, as requested. The desktop package must not ship pointing at localhost.
