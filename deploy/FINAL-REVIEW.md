# Final engineering review - December 13, 2026

The catalog's agreed workflows are implemented: Spanish public browsing, owner publication, editing, photo replacement, reversible retirement/restoration, profile and cover updates, optional Facebook/WhatsApp links, and automatic deployment. The previous signed-in production test and cleanup are recorded in [PRODUCTION-VERIFICATION.md](PRODUCTION-VERIFICATION.md).

## Corrections from this review

- **Protect the saved profile during a load failure.** The owner profile fetch no longer silently substitutes demo/default data. The profile form stays disabled until the saved profile loads, with a visible retry control after failure. Product management remains available independently.
- **Finish reading a cover photo before saving.** Saving and further file selection are disabled during the read. File-read failures show an error instead of leaving an unhandled rejection. Selecting a new file clears the previous pending replacement.
- **Keep the latest category/search result.** Responses from an obsolete request no longer replace the newer selection or clear its loading/error state.
- **Correct deployment instructions.** The Spanish owner guide now describes active automatic deployment from main. New-installation instructions use main. The school report/PDF includes the final review and its regression tests.

Three new frontend regression tests cover these failures. All 15 frontend tests, lint, TypeScript, and the production build passed locally. The original feature release had 12 frontend and 34 backend tests; distinguish those earlier results from the current review. Automatic CI also verifies the pushed release.

## Fresh live checks before these corrections

- Public home, health, catalog, and profile routes returned 200 over HTTPS.
- The public catalog contained the six original products, with no retired items.
- Public profile data excluded the private contact name, email, and phone; optional business links remained blank.
- Anonymous owner page, owner product/profile APIs, and analytics returned 401. The order route returned 404. The www name redirected to the root HTTPS site.
- GitHub CI and automatic deployment were successful, and the server checkout matched its recorded deployed commit.
- All three containers were running; the API was healthy. API/web ports were internal, with only web traffic and SSH listening publicly.
- The data volume was attached. Seven local backup archives were present, the latest contained the SQLite database and uploads, cron was active, and its log showed a scheduled nightly backup.
- The production environment file had owner-only permissions, and the installed restricted deployment wrapper matched its repository source.
- The server had about 21 GB free disk and 500 MiB available memory at inspection, with no failed systemd services. These are point-in-time readings, not a load benchmark.
- The production frontend dependency audit reported no known advisories. This is not a complete security assessment of the operating system, containers, or all dependencies.

## Host maintenance still pending

The review found the Ubuntu host firewall inactive and an operating-system reboot pending after installed updates. SSH password authentication was already disabled, and the inspected public TCP listeners were SSH, HTTP, and HTTPS.

The owner's temporary SSH-agent unlock expired before any firewall changes or restart were performed. The attempted maintenance connection was rejected, so host settings remain unchanged. To complete maintenance, unlock the existing personal key again in a local Mac terminal. Then preserve SSH and web access, apply host rules with a timed rollback, take a fresh store backup, perform a controlled restart, and verify SSH, HTTPS, containers, cron, and persistent data afterward.

Host firewall rules do not replace Docker port controls. Published container traffic can bypass UFW, so the API must remain unpublished in Compose. See the [Docker firewall documentation](https://docs.docker.com/engine/network/packet-filtering-firewalls/) and [Ubuntu UFW documentation](https://ubuntu.com/server/docs/how-to/security/firewalls/).

## Intentional remaining scope

- Real merchandise photos and descriptions still need to replace the sample inventory when the owner is ready.
- Optional Facebook and WhatsApp links remain hidden until supplied and saved.
- AI photo generation and off-server backup copies remain deferred as requested.
- Local backup retention, external availability alerts, load testing, and stronger multi-user authentication remain future operational improvements. They are not implemented claims.
- A Java/Spring Boot backend is a documented future migration, not a current runtime change.

Each catalog entry currently supports one JPG, PNG, or WebP photo under 8 MB. HEIC conversion, galleries, payments, checkout, and a separate staging environment are outside the agreed catalog scope.
