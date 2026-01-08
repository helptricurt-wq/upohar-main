## Two-Step Deploy (Node + Installer)

1) `npm install`
2) `npm run start` then open `http://localhost:3001/install` (or your server URL) and finish the wizard.

The wizard writes `.env`, creates the database/table, and seeds the master admin you provide. If MySQL/MariaDB uses a password or non-local host, fill those in Step 2. For hosts where root access is restricted, export these before Step 1 so the requirement probe can ping:

```
set INSTALL_DB_HOST=localhost
set INSTALL_DB_USER=root
set INSTALL_DB_PASSWORD=yourPass
```

### Fresh install in a separate folder
- Copy the project to a new folder (e.g., `upohar-demo/`).
- Run the two steps above inside that folder; the installer handles the rest.

### Notes
- Built assets: `npm run build` (optional for production; server already serves `dist/` if present).
- Port: defaults to `3001`; override with `PORT` in `.env` after install.
- Ensure MariaDB/MySQL service is running before installation.

