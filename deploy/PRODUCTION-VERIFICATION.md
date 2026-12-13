# Production verification — December 13, 2026

The product-management release was deployed automatically from `main` and tested on the live site.

- [Public catalog](https://lunaandroseboutique.store/)
- [Owner dashboard](https://lunaandroseboutique.store/admin)
- [Successful CI: backend, frontend, and Docker builds](https://github.com/fonzyg/moms-clothing-biz/actions/runs/49131889649)
- [Successful automatic deployment](https://github.com/fonzyg/moms-clothing-biz/actions/runs/49131889571)

The tested feature commit is `fd8475af5916e2bd491736db4557a61f3f170ff8`. Its verification includes 34 backend tests, 12 frontend tests, lint checks, a production frontend build, and both Docker image builds.

## Real production test

The following actions were performed through the signed-in owner dashboard in Chrome, against the public HTTPS site:

1. Uploaded a clearly marked, non-sale PNG test image and published **Prueba técnica de carga** in **Niños**.
2. Confirmed the public catalog displayed it in that category with the description's line breaks intact.
3. Downloaded the served image and compared its SHA-256 digest with the uploaded file: the 4,005 bytes matched.
4. Edited the name to **Prueba técnica verificada**, changed its description and category to **Hombre**, and saved without uploading another photo. The public API reflected those changes and retained the existing photo address.
5. Replaced the photo through the edit form. The public photo address changed, and the served 1,551-byte replacement matched the uploaded file exactly.
6. Used **Retirar**. The item disappeared from the public listing, and its public product-detail request returned 404.
7. Used **Volver a publicar**. The edited product and replacement photo became public again.
8. Used **Retirar** again for final cleanup. The test entry remains marked **Retirada** in the owner area and is absent from the public catalog.

The public catalog ended with the original six sample products. Their fields and the public store profile were compared with a pre-deployment snapshot and were unchanged.

## Persistence and access checks

- Restarted the production API container and waited for its health check to pass.
- Confirmed the test record's retired state and uploaded photo survived the restart.
- SQLite's integrity check returned `ok`.
- Anonymous requests to the owner page, owner product list, product creation, product editing, and product-visibility endpoints returned 401.
- The legacy public order endpoint returned 404.

These checks produced 15 passing live assertions covering publication, category filtering, description formatting, image delivery, editing, replacement, removal, restoration, cleanup, data preservation, authentication, persistence, and database integrity.

## Automatic deployment activation

The four Actions secrets are configured. A separate deployment key is installed on the server with a forced command and OpenSSH restrictions. Its connection check succeeded, while an arbitrary shell command was rejected. The owner's existing SSH key remains usable.

Pushes to **main** now run verification and deploy that verified commit. The server's recorded deployment commit matched the successful workflow. Normal GitHub deployments do not depend on the owner's Mac staying awake or on its SSH agent remaining unlocked.

Product removal is reversible retirement from the catalog; records and photo files are retained for restoration. No existing product was removed or edited during the production test.

## Intentionally deferred

- AI photo generation.
- Off-server backup copies.

The store still has sample inventory. Real product photos and optional Facebook/WhatsApp links can be added through the owner dashboard when ready.
