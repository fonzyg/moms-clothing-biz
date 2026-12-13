# Luna & Rose Boutique

## Engineering case study

From a demo repository to a deployed Spanish clothing catalog

**Documentation snapshot: December 13, 2026**

This project adapted an existing React and Python storefront into a small business catalog, deployed it to a Linux server, and added protected content management and automatic delivery from GitHub. Customers browse photographs and descriptions. The owner publishes and manages products without editing source code.

The work connects product requirements, HTTP APIs, relational data, file storage, containers, DNS, HTTPS, authentication, automated testing, and deployment. It also provides a practical example of reducing a demo's scope to match the actual business need.

| Project fact | Recorded state |
| --- | --- |
| Public application | [lunaandroseboutique.store](https://lunaandroseboutique.store/) |
| Owner application | [/admin](https://lunaandroseboutique.store/admin), protected login |
| Source repository | [fonzyg/moms-clothing-biz](https://github.com/fonzyg/moms-clothing-biz) |
| Runtime | React/TypeScript, Python/FastAPI, SQLite |
| Infrastructure | DigitalOcean Droplet, Docker Compose, Caddy, Cloudflare DNS |
| Delivery | GitHub Actions deploys verified pushes to main |
| Recorded verification | 34 backend tests, 15 frontend tests, 15 live assertions |

### How to read this report

Pages 2-10 describe the implemented system and recorded release evidence. Pages 11-12 propose a future Java/Spring Boot migration; that migration has not been implemented. Page 13 provides a coursework guide, source map, and references.

This is a technical project record, not a claim of a security audit, measured production capacity, or completion of a particular academic assignment. Add the required course information and follow the institution's policy on AI-assisted work before submitting it.

<!-- pagebreak -->

## 01 / Requirements and development journey

### Starting point

The repository already contained a demo storefront with English sample data, stock and size variants, cart and checkout code, SQL examples, and an owner dashboard. The project reused that foundation. The deployment, catalog simplification, Spanish interface, owner publication flow, product management, and deployment automation were subsequent work.

### Final product requirements

| Requirement | Implemented behavior |
| --- | --- |
| Simple Spanish catalog | Mujer, Hombre, and Niños categories; category and text search |
| Pictures and descriptions | Name, photograph, and freeform description with size and price written into the text |
| No online transactions | Public cart, checkout, and variant selectors removed; public order API blocked |
| Owner content management | Publish, edit text/category, replace photo, retire, and restore products |
| Store profile | Save business name, description, cover upload, and optional Facebook/WhatsApp links |
| Protected ownership | Password-protected owner page and administrative API |
| Continuous operation | Persistent data, HTTPS, restart policies, local backups, automatic GitHub deployment |

### Sequence of work

1. Clarified the business goal and removed unnecessary shopping controls and the location placeholder.
2. Selected a persistent Linux Droplet and configured SSH access, the repository checkout, Docker, and private production configuration.
3. Built three services, connected Cloudflare DNS, enabled HTTPS, and resolved temporary DNS lookup inconsistencies.
4. Added the Spanish owner upload/profile workflow and made contact links optional.
5. Added editing, photo replacement, reversible retirement, restoration, and password rotation tooling.
6. Activated restricted-key deployment from GitHub and completed a real production test with cleanup.

### Remaining scope

The six original public products are sample inventory. The production test item is retired. Real merchandise and business contact links can be added through the owner page. AI photo generation and off-server backup copies were explicitly deferred. Legacy order, inventory, analytics, and AI-related code remains in the repository; its presence does not mean those features are part of the current public sales flow.

<!-- pagebreak -->

## 02 / Architecture and responsibilities

<!-- figure:architecture -->

```mermaid
flowchart TD
    Browser[Customer or owner browser] -. DNS lookup .-> DNS[Cloudflare DNS]
    DNS -. IP address reply .-> Browser
    Browser -->|Direct HTTPS| Caddy
    subgraph Droplet[DigitalOcean Droplet: Ubuntu Linux]
        Caddy[Caddy container: HTTPS and owner login]
        Caddy --> Web[Web container: Nginx serves React files]
        Caddy --> API[API container: Python and FastAPI]
        API --> Volume[store-data volume: SQLite file and uploads]
    end
```

Cloudflare answers the browser's DNS lookup with the server address. The browser then connects directly to the Droplet over HTTPS. The configured records are DNS only: Cloudflare is not a traffic proxy in this deployment. A www CNAME supplies an alias; Caddy performs the actual HTTP redirect to the root domain.

| Component | Responsibility |
| --- | --- |
| Caddy container | HTTPS certificates, owner authentication, redirects, request routing |
| Web container | Nginx serves compiled frontend files; React executes in the browser |
| API container | FastAPI validates requests, reads/writes SQLite, and serves uploaded files |
| Persistent volume | Database file and uploaded photos retained through container replacement |

### Images, containers, and resources

An image packages a program, runtime, and dependencies. A container is a running instance with isolated processes and a filesystem view. These three containers share the Linux kernel and the Droplet's CPU and memory. They are not three virtual machines, and they do not receive fixed resource shares by default. This configuration does not set per-container CPU or memory quotas.

SQLite runs as a library inside the Python API process. It is not a fourth container. Its database file is stored in a Docker-managed directory on the server, mounted into the API container at `/app/data`. The web and API ports are internal; Caddy publishes ports 80 and 443.

<!-- pagebreak -->

## 03 / Data model and photo storage

<!-- figure:data -->

```mermaid
flowchart LR
    subgraph Volume[store-data mounted at /app/data]
        Row[store.db: products row with image_url] -->|Reference| File[uploads/example.png: image bytes]
    end
```

### Data versus image bytes

The products table stores an `image_url` reference. The actual uploaded image is a separate file under `/app/data/uploads`. Both the database file and uploaded files are in the `store-data` volume. Some inherited sample images reference remote URLs instead of local files. The same distinction applies to the profile's cover image.

| Data structure | Purpose and important details |
| --- | --- |
| products | ID, unique slug, name, category, description, image reference, archive state |
| store_profile | One profile row; public branding and optional social links, plus private contact fields |
| schema_migrations | Tracks the applied Spanish catalog migration |
| Legacy tables | variants, customers, orders, order_items, generated_model_shots |

The application adds `is_archived` during initialization when missing. Contact migrations add blank optional fields. The Spanish catalog migration preserves product IDs and relationships while allowing a zero numeric legacy price for new catalog entries. Existing owner-written text is preserved by translating only recognized demo values. Foreign-key integrity is checked during that migration.

### Publication lifecycle

1. The owner selects a local file and writes a name, category, and description.
2. The browser sends JSON containing a base64 image data URL to the protected API through Caddy.
3. Python validates the request, saves an uploaded file, and inserts the product row with the generated photo address. A failed database write triggers cleanup of that new file.
4. A customer requests the public product list, and the browser requests each photo address separately.

Editing without a new photo preserves its address. Replacing a photo stores a new file. Retiring sets an archive flag; it does not delete the row or photo. Restoration clears the flag. Old photo files can accumulate, so future cleanup must check references before removing files.

<!-- pagebreak -->

## 04 / HTTP API and validation

The frontend communicates with `/api` on its own domain. It must not use a visitor's `localhost` as the production API address. The following contracts define the main catalog workflow; inherited routes are documented separately in the source.

| Method and route | Behavior |
| --- | --- |
| GET /health | API responds with a status object |
| GET /api/products | Active catalog; optional category and q filters |
| GET /api/products/{id} | Active product; retired or missing item returns 404 |
| GET /api/filters | Available active categories and legacy size metadata |
| GET /api/store-profile | Public branding and optional contact links |
| GET /api/admin/store-profile | Owner profile including private fields |
| PUT /api/admin/store-profile | Save profile and optional cover image data |
| GET /api/admin/products | Owner list including retired products |
| POST /api/admin/products | Create product; success returns 201 |
| PUT /api/admin/products/{id} | Edit details; optional replacement photo |
| PATCH /api/admin/products/{id} | Set is_archived to retire or restore |

### Example: retire an item

```http
PATCH /api/admin/products/7
Content-Type: application/json

{"is_archived": true}
```

The request requires owner authentication at Caddy. Anonymous administrative requests return 401. Missing products return 404; schema validation errors return 422. Malformed or unsupported image data can return 400, and oversized uploads can return 413. Successful edits and visibility changes return the updated product object.

### Contract details that matter

Catalog names are limited to 160 characters, descriptions to 5,000, and categories to the three Spanish values. Uploads use the `image_data_url` JSON field, not multipart form data. The API accepts JPEG, PNG, or WebP data URLs, with limits on encoded input and an 8,000,000-byte decoded file. Caddy also caps request bodies at 12 MB. This is not a malware-scanning pipeline.

Responses use snake_case names such as `image_url` and `is_archived`. Legacy fields such as `price_cents`, variants, and stock metadata remain in the response even though the simplified public interface does not present shopping controls.

<!-- pagebreak -->

## 05 / Security, authentication, and SSH keys

### The application boundary

Caddy encrypts browser connections with HTTPS and requires HTTP Basic authentication for `/admin`, `/api/admin`, and analytics routes. The username is `owner`. The production file contains a password hash and is excluded from Git. Owner responses receive `private, no-store` cache headers. Public profile responses omit the contact name, email, and legacy phone field.

The Python administrative handlers rely on that gateway boundary; they do not independently authenticate an owner. The API port must remain internal. Exposing it directly would bypass Caddy's access checks. Public `/api/orders` requests are blocked with 404 even though legacy checkout code still exists behind the gateway.

Optional Facebook and WhatsApp links are blank until saved. Validation requires HTTPS and recognized service hostnames, and rejects embedded credentials. A business WhatsApp link can reveal its associated number; it should use the intended business contact.

### Three different credentials

| Credential | Purpose and lifetime |
| --- | --- |
| Owner password | Sign in to the website; changed with the private password rotation script |
| Personal SSH key | Authenticate the owner's Mac to the Droplet; key file persists until removed or revoked |
| GitHub deployment SSH key | Allow Actions to invoke a restricted deployment command on the Droplet |

`ssh-add -t 1h` temporarily unlocks an existing personal key in the Mac's SSH agent. The one-hour limit applies to the in-memory unlock, not the key itself. It neither connects to the server nor activates deployment by itself. The private key is not the public key pasted into DigitalOcean.

The deployment key is separate from the personal key. Its private part is an encrypted GitHub Actions secret; its public part is authorized on the Droplet with a forced command and SSH restrictions. It can check deployment status or request deployment of a commit, not open a normal interactive shell. Local temporary copies of that deployment private key were removed after configuration. No automatic key expiry was configured.

### Operational limits

This is one owner account, without implemented role separation or owner MFA. A restricted root deployment command still has substantial authority over the application and data. Credential rotation, OS updates, dependency updates, and recovery planning remain ongoing responsibilities. Never include passwords, private keys, tokens, or the production environment file in coursework or screenshots.

<!-- pagebreak -->

## 06 / Builds and automatic deployment

<!-- figure:delivery -->

```mermaid
flowchart LR
    Push[Push main] --> Verify[Tests and frontend build]
    Verify --> SSH[Restricted SSH: exact commit]
    SSH --> Deploy[Backup, validate, build, start]
    Deploy --> Record[Wait and record deployed commit]
```

### What happens on a push to main

The deployment workflow checks out the commit, runs backend lint/tests, and runs frontend lint/tests/build. After those checks pass, an SSH connection requests deployment of that exact commit. A separate CI workflow also runs backend/frontend checks and builds both Docker images. The deploy job depends on its own verify job; it does not wait on the separate CI workflow's Docker job.

The server's forced-command wrapper validates the requested command and full commit ID, serializes deployments, and refuses arbitrary shell commands. It checks for a clean tracked checkout, fetches main, skips an outdated candidate if main has advanced, and fast-forwards the server checkout.

The deployment script then makes a local backup, validates Compose and Caddy configuration, builds and starts services, waits for the configured health conditions, and records the deployed commit. This is automated delivery with verification, not a zero-downtime deployment strategy. Container replacement on one server can cause a brief interruption.

### Source code and business content have different paths

| Change | How it reaches the public site |
| --- | --- |
| Change a page, API, or configuration | Edit code, commit, push main, automated verification and deployment |
| Publish or edit a product | Save in the owner dashboard; database and file storage update |
| Change store branding or contacts | Save the profile; no Git commit or rebuild required |
| Change the domain's server address | Edit DNS; resolver caches must refresh |

The four deployment secrets store the host, user, private deployment key, and trusted host-key data. They are not committed to the repository. Host-key checking stays enabled. GitHub-hosted deployments work when the owner's Mac is off; a live personal SSH session is unnecessary.

The API health check calls `/health` inside the container. It verifies the process can answer HTTP, not every business workflow or the external DNS/TLS path. End-to-end production checks provide additional evidence.

<!-- pagebreak -->

## 07 / Testing and production evidence

### Recorded release results

The product-management feature release was verified on December 13, 2026. Its commit was `fd8475af5916e2bd491736db4557a61f3f170ff8`. The final review added three frontend regression tests. These counts are recorded evidence, not a promise about future changes.

| Layer | Evidence |
| --- | --- |
| Backend | 34 passing tests, including catalog behavior, persistence/migrations, and password tooling |
| Frontend | 15 passing tests in the final review (12 at feature release); lint, TypeScript, and production build passed |
| Containers | Backend and frontend Docker image builds passed in CI |
| Production | 15 passing live assertions plus signed-in browser interactions |
| Automation | Successful Actions deploy and matching recorded server commit |

### Real upload, edit, retirement, and restoration

1. Published a clearly marked non-sale test product in Niños through the live owner page.
2. Confirmed its public category, multiline description, and photo. The served 4,005-byte PNG matched the uploaded file's SHA-256 digest.
3. Edited its name, category to Hombre, and description without a new photo; the original photo address remained unchanged.
4. Replaced the image. The new address served the exact 1,551-byte replacement file.
5. Retired the item: absent from the public list and 404 on public detail. Restored it and confirmed it returned with its replacement photo.
6. Retired it again for cleanup. The original six public products and public profile were unchanged against a saved baseline.

The API container was then restarted. The retired state and uploaded file survived, and SQLite's integrity check returned `ok`. Anonymous owner page and create/edit/visibility requests returned 401. The legacy order route returned 404. HTTPS and the www redirect were checked.

### Evidence links and limits

See [successful CI](https://github.com/fonzyg/moms-clothing-biz/actions/runs/49131889649), [automatic deployment](https://github.com/fonzyg/moms-clothing-biz/actions/runs/49131889571), and `deploy/PRODUCTION-VERIFICATION.md` for the detailed record. These are functional checks, not load testing, penetration testing, or proof of disaster recovery. AI photo generation was not part of this live test.

<!-- pagebreak -->

## 08 / Operations, backups, and troubleshooting

### Routine operation

Products and profile content are maintained at `/admin`. Closing the SSH terminal disconnects the remote shell; Docker continues running the site. Source updates normally arrive through main's deployment workflow. Administrative scripts should run from the server checkout at `/opt/luna-rose`, not from an unrelated local directory.

```bash
cd /opt/luna-rose
docker compose --env-file .env.production \
  -f compose.production.yml ps
docker compose --env-file .env.production \
  -f compose.production.yml logs --tail=80 api
python3 scripts/change-admin-password.py
```

The password script prompts privately, hashes the new password, updates the private configuration, and recreates Caddy. It does not print the password. Use service logs carefully when sharing diagnostics; remove private information.

### Persistence is different from a backup

The persistent volume survives ordinary container rebuilds, but not every kind of server or disk loss. A nightly cron job and each deployment create a local archive containing an online SQLite snapshot and uploaded files under `/var/backups/luna-rose`. Backups remain on the same server. Off-server copies and automated retention are deferred; local disk use needs monitoring.

SQLite's backup API provides a consistent database snapshot. Photo files are archived separately, so this is not one atomic snapshot of both resources during concurrent uploads. For a controlled recovery test, pause writes, preserve the current state, restore a chosen database-and-uploads archive to isolated storage, check integrity and references, and validate before replacing live data. Do not casually delete a data volume.

### Diagnose the layer that failed

| Symptom | First useful checks |
| --- | --- |
| Domain cannot be found | Root/www DNS records and local resolver caches; cookies do not fix DNS |
| Certificate or HTTPS error | Correct DNS, Caddy logs, inbound ports, certificate issuance |
| Page loads but catalog fails | Browser network errors, /api requests, API logs, database path |
| Owner receives 401 | Expected owner credentials and Caddy authentication configuration |
| Photo missing | Stored image reference, uploads file, mounted volume, HTTP response |
| Deployment fails | Actions verification logs, server checkout, backup/config/build/health stage |

<!-- pagebreak -->

## 09 / Engineering decisions and tradeoffs

| Decision | Reason | Consequence |
| --- | --- | --- |
| Basic catalog scope | Match picture-and-description business workflow | No public online ordering or payment processing |
| One Droplet | Keep local database and photos on persistent disk with a simple topology | Owner maintains OS, disk, recovery, and server availability |
| SQLite | Embedded relational storage with explicit SQL; no separate database service | Single-host storage and write-concurrency limits; assess before scaling |
| Separate files for photos | Database stores records and image references | Recovery must preserve both database and uploaded files |
| Reversible retirement | Remove items safely and allow restoration | Retired records and images still consume storage |
| Gateway authentication | Small protected owner workflow on one domain | API must stay internal; one shared owner identity |
| Docker Compose | Describe three services, networking, storage, and restart behavior | One-server orchestration; no cluster failover |
| Restricted SSH deployment | Automate verified updates without a general shell key | Trusted deployment code can still modify production |

### Problems resolved during the project

Development addresses were replaced with same-origin production API routing. Persistent storage separated business data from disposable containers. Upload handling was corrected before release. Spanish catalog migrations preserved existing identifiers and relationships. Owner edit and archive controls made the production test reversible. Exact-commit deployment checks and locking reduced overlapping or stale deployments. DNS lookup failures were investigated separately from browser cookies and application behavior.

The final review blocked profile saves until the saved profile loads, added retry and cover-file read handling, and prevented stale catalog responses from replacing newer filter results. Regression tests cover each failure path. The Spanish owner guide now correctly describes active automatic deployment.

### What this demonstrates as engineering work

The project links requirements to implementation and then to evidence. It shows API design, input validation, SQL and migrations, file lifecycle management, process isolation, secret handling, CI/CD, and production debugging. The important learning outcome is being able to trace one action across those boundaries and explain why each component exists.

A single small server is a reasonable starting design, not proof of unlimited capacity. This release has no recorded load benchmark, external monitoring service, high availability, off-server recovery copies, or tested Java runtime. Future investment should follow actual business needs and measured bottlenecks.

<!-- pagebreak -->

## 10 / Could the backend become Java and Spring Boot?

**Yes.** React depends on HTTP requests and JSON responses, not on the backend's programming language. A Java service can replace FastAPI while retaining the existing frontend, domain, Caddy gateway, and storage design if those observable contracts remain compatible. This is a proposed extension, not a completed migration.

<!-- figure:migration -->

```mermaid
flowchart LR
    Boundary[React, Caddy, HTTP contract and storage] --> Current[Current: Python and FastAPI]
    Boundary -. Future replacement .-> Proposed[Proposed: Java and Spring Boot]
```

### Proposed Java structure

| Current responsibility | Proposed Spring Boot component |
| --- | --- |
| FastAPI routes and request models | REST controllers, request/response DTOs, validation |
| Product/profile business rules | Application services |
| Explicit SQLite queries | Repository classes using Spring JDBC and the SQLite JDBC driver |
| Upload decoding and file delivery | Photo storage service and /uploads resource handling |
| App startup and health endpoint | Configuration, controlled migrations, compatible /health route |
| Pytest verification | Java unit/integration tests plus shared API contract fixtures |

Spring documents REST controllers for JSON services [R1] and JDBC utilities for explicit SQL [R2]. The Xerial driver supplies Java connectivity to SQLite [R3]. Keeping SQLite first would reduce the number of simultaneous changes. This is a design recommendation, not a claim that Spring Data JPA automatically supports this schema. A future PostgreSQL migration would be a separate data and infrastructure change.

### Choices to validate before implementation

Choose a supported Spring Boot/JDK combination using its system requirements [R4], then pin the Java version and build wrapper. Recheck requirements at implementation time instead of treating a version in this report as permanent. Measure the JVM alongside Nginx and Caddy on the current 1 GB host; configure memory headroom and resize only if measurements justify it.

The current Python service remains the live backend. Java offers useful coursework in controllers, dependency injection, services, repositories, and testing, but the working catalog does not require a language rewrite merely to keep operating.

<!-- pagebreak -->

## 11 / Proposed migration and acceptance plan

### Preserve the observable API

Keep URL paths, HTTP methods, JSON snake_case fields, category values, filters, response shapes, and status behavior. Preserve 201 for creation, 404 for retired public products, and the frontend's validation/error expectations, including image errors. Spring's default validation response is not automatically identical to FastAPI's 422 response; use an explicit error mapping.

Keep the JSON `image_data_url` upload contract, decoded size/type checks, generated file names, and `/uploads` addresses. A typical multipart tutorial is not a drop-in replacement. Keep optional Facebook/WhatsApp fields blank and hidden until saved, and private profile fields out of the public response. Preserve the archive flag rather than hard-deleting products.

### Staged execution

1. Capture known requests/responses and build fixtures for public catalog, profile, uploads, edits, retirement, restoration, and invalid input. Keep the Python release available for rollback.
2. Implement Java locally against a copied database and uploads directory. Preserve identifiers and schema history; enable SQLite foreign keys on connections and test transaction behavior. Do not connect an experiment to live storage.
3. Run contract comparisons and Java tests, then exercise the existing React owner workflow against Java. Compare uploaded and served image bytes, and test persistence after restart.
4. Replace the API Docker build with a Java build/runtime. Keep the internal service name `api`, port 8000, data mount, and routing, or update every dependent configuration deliberately.
5. Replace the Compose health command: it currently launches Python, which will not exist in a Java-only image. Supply a working HTTP probe. Preserve /health or explicitly update its consumers.
6. Update both GitHub workflows to install the JDK and run Maven/Gradle tests; retain frontend checks and Docker builds. Adapt scripts that execute Python inside the API container, especially the SQLite backup script. Do not assume a JRE includes Python or the sqlite3 CLI.
7. Back up live data, pause owner writes, stop the old API, and switch to the verified Java service. Run a live publish/edit/photo-replace/retire/restore test, check authentication and persistence, then resume writes. Avoid running both implementations as independent live writers during cutover.

### Release and rollback criteria

Require passing contracts, unchanged public baseline data, valid uploads, archive/restore behavior, unauthorized 401s through Caddy, blocked orders, a successful backup/recovery exercise, and measured memory headroom. If compatibility fails, stop Java and restore the previous Python image/configuration. If Java changed the schema or data incompatibly, restore a compatible database-and-uploads backup; reverting code alone may be insufficient.

<!-- pagebreak -->

## 12 / Coursework guide and references

### Suggested presentation

Explain the business requirement first, then trace one product upload from browser to Caddy to API to database and disk. Show the architecture and data diagrams, one relevant SQL query, the archive flag, and the workflow configuration. Finish with the recorded production test and a limitation you would improve. Demonstrate understanding of the existing Python implementation before proposing Java.

This project was developed with AI assistance. Distinguish the inherited demo from later changes, review the code you present, cite external materials, and disclose assistance according to course rules. Do not claim this report satisfies an unspecified rubric or that proposed Java work is already implemented.

### Repository source map

| File or directory | What to study |
| --- | --- |
| frontend/src | React views, forms, API requests, component tests |
| backend/app/main.py | Routes, validation, public/private responses, uploads |
| backend/app/db.py and sql/ | Queries, schema, migrations, retirement, sample data |
| compose.production.yml | Containers, volumes, networking, health and restart rules |
| deploy/Caddyfile | HTTPS, owner boundary, routing, www redirect |
| .github/workflows | CI and automatic deployment verification |
| scripts/ | Setup, deployment, local backup, password rotation |
| deploy/PRODUCTION-VERIFICATION.md | Detailed live-test evidence and run links |

### Primary references for the proposed Java extension

- [R1: Spring - Building a RESTful Web Service](https://spring.io/guides/gs/rest-service/)
- [R2: Spring Framework - JDBC core classes](https://docs.spring.io/spring-framework/reference/data-access/jdbc/core.html)
- [R3: Xerial - SQLite JDBC driver](https://github.com/xerial/sqlite-jdbc)
- [R4: Spring Boot - System requirements](https://docs.spring.io/spring-boot/system-requirements.html)

References checked December 13, 2026. These support Java's relevant capabilities; the migration sequence and risk assessment are project-specific engineering proposals. The implemented system is documented from repository source, configuration, and the recorded production verification.

### Useful vocabulary

**API:** HTTP interface between programs. **DNS:** name-to-address lookup. **Reverse proxy:** entry point routing requests to services. **Image:** packaged program. **Container:** running isolated processes. **Volume:** persistent mounted storage. **Migration:** controlled schema/data change. **CI:** automated checks. **CD:** automated delivery. **Contract:** behavior a caller expects. **Rollback:** return to a compatible previous release and data state.
