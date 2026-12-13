# How Luna & Rose Boutique went from a repository to a live website

We started with the `fonzyg/moms-clothing-biz` GitHub repository: a working demo with English sample products, stock and size selectors, a cart, checkout code, and owner tools. A repository stores source code; it does not by itself provide a running public website.

The intended product became a simple Spanish clothing catalog: photos and descriptions, with size and price written in the description. Customers browse Mujer, Hombre, and Niños. There is no public checkout. The owner uses a separate, protected page to publish items and update the store profile.

For a printable school or portfolio report with a source map, verification evidence,
and a proposed Java/Spring Boot migration, see the [engineering case study](../docs/ENGINEERING-CASE-STUDY.md)
and its [PDF](../output/pdf/luna-rose-engineering-case-study.pdf).

## The running system

```mermaid
flowchart TD
    Browser[Customer or owner browser] -. DNS lookup .-> DNS[Cloudflare DNS]
    DNS -. Server IP reply .-> Browser
    Browser -->|Direct HTTPS connection| Caddy
    subgraph Server[DigitalOcean Droplet]
        Caddy[Caddy: HTTPS and owner login]
        Caddy --> Web[Web container: Nginx serves React files]
        Caddy --> API[API container: Python and FastAPI]
        API --> Data[Persistent volume: SQLite and uploaded photos]
        Data --> Backup[Daily backup on the same server]
    end
```

Cloudflare manages the domain registration and DNS. The DNS records were created as **DNS only**, so Cloudflare is not proxying website traffic in this setup. DigitalOcean hosts the computer running the website. They have different jobs.

The public catalog is `https://lunaandroseboutique.store/`. The owner page is `https://lunaandroseboutique.store/admin`. These are two routes in one application, on one domain. `/admin` is a path, not another domain or another server. Both views read the same saved store data.

## What we set up, and why

1. **A domain and DNS.** The root A record maps the domain to the Droplet's public address. The `www` CNAME makes that name an alias of the root domain. A CNAME does not redirect a browser by itself: Caddy performs the actual redirect from `www` to the root domain.
2. **A DigitalOcean Droplet.** This is a rented Ubuntu Linux computer. We kept it instead of switching to App Platform because the application uses a local SQLite database and local photo uploads, which need persistent storage.
3. **SSH access.** DigitalOcean received the public SSH key. The private key stays on the Mac and proves that the person connecting is allowed to access the server. We used SSH to open a remote shell. Commands in that shell run on the Droplet, not on the Mac.
4. **A server checkout of the repository.** The code lives at `/opt/luna-rose`. Cloning downloaded the repository. It did not create continuous deployment: later GitHub changes still need to be fetched and deployed.
5. **A simpler storefront.** We removed public size selectors, cart and checkout controls, and standalone price displays. We translated the interface and original sample content, removed the Salt Lake City placeholder, and added the three audience categories.
6. **An owner upload flow.** The private form accepts a photo, name, category, and freeform description. Python saves the file and its database row. Newly uploaded catalog entries do not need inventory variants or a separate numeric price to appear publicly.
7. **Production configuration.** Docker Compose runs the API, web server, and Caddy. The production browser uses `/api` on the same domain, rather than a development address such as `localhost` on the visitor's computer.
8. **HTTPS and owner protection.** Caddy obtains and renews trusted HTTPS certificates. It requires the `owner` login for the owner page and administrative API. The server stores a password hash, not the plaintext password. The configuration file is excluded from GitHub. The checkout API returns 404 through the public proxy.
9. **Persistent storage and backups.** SQLite and uploaded images live in a Docker volume. Rebuilding containers normally preserves that volume. The setup script schedules a daily database-and-photo backup and creates an initial backup. Those backups are currently on the same server; an off-server copy still needs to be arranged to survive loss of the whole Droplet.
10. **Verification.** We ran frontend and backend tests, lint checks, and a production frontend build. We checked a local browser upload through publication and category filtering. Live checks confirmed Spanish assets, public product data, search, categories, HTTPS, redirects, password protection, and blocked checkout.

## What happened when the address would not open

At first there were no DNS records pointing the domain at the server. After we added them, Cloudflare and Google resolved the address correctly, while the Mac and browsers still failed to resolve it. Later, direct DNS queries also returned the correct address locally, but the system/browser lookup still failed temporarily. We cleared Chrome's host cache and the Mac's DNS cache and provided a command to refresh the Mac DNS service. The browser eventually loaded the site.

That was an address-lookup problem, before the browser could connect to the website. Deleting website cookies would not correct that kind of failure. DNS records, cached lookups, HTTPS certificates, and application code are separate parts of a request and need separate checks.

## Code updates versus content updates

| Change | Where it is saved | How it reaches customers |
| --- | --- | --- |
| Change a layout, label, or API feature | Source files and a Git commit | Push to GitHub, then deploy on the Droplet |
| Publish a product photo and description | Uploaded file plus SQLite row | Publish from the owner page; customers see it after loading the catalog |
| Change the store name, description, or cover image | Store profile in SQLite and any uploaded file | Click **Guardar perfil** |
| Set or clear optional Facebook/WhatsApp links | Store profile in SQLite | Save the profile; blank fields hide those links |
| Change which server a domain points to | Cloudflare DNS | Update the record and allow resolver caches to refresh |

The cover-photo URL is stored internally so browsers can request the saved image. The owner uploads the file from their computer; they do not need to enter that URL manually. Product photos use the separate product-publication form.

The contact name and email remain private. Facebook and WhatsApp links are optional and become public only when the owner fills them in and saves. These controls and the simplified cover-photo upload are deployed on the live site.

## The commands you ran

| Command or action | Engineering meaning |
| --- | --- |
| SSH into the server | Authenticate to another computer and open its shell |
| Install Git, Docker, and Docker Compose | Install the tools that fetch and run the application |
| Clone the GitHub repository | Download the source code and its history |
| Switch to `codex/whatsapp-catalog` | Select the branch containing these changes |
| Run `scripts/setup-production.sh` | Create private configuration, build and start services, and configure backups |
| Run `scripts/deploy.sh codex/whatsapp-catalog` | Fetch the branch, back up data, validate configuration, rebuild, and restart services |

The first build downloaded dependencies and assembled runnable images, which takes longer on a small server. Messages about resolving build provenance are build metadata, not a request for a password or another service account.

A **Docker image** is the packaged application. A **container** is a running instance of it. A **volume** stores data outside the disposable container. Stopping or rebuilding a container is different from deleting its volume; deleting a live data volume can erase the database and uploads.

## Where we ended

- The real production test passed: publish a photo, verify it publicly, edit details, replace the photo, retire the item, restore it, and retire it again. The test record is retained in the private owner list, and the public catalog has its original six items. Data and photos survived an API-container restart. See [the production verification report](PRODUCTION-VERIFICATION.md).
- Product editing and reversible removal are implemented. **Editar** changes details or replaces the photo; **Retirar** hides the item publicly; **Volver a publicar** restores it.
- Automatic GitHub deployments are active for `main`. The Actions secrets and restricted server key are configured, and the first automated deployment succeeded. Your Mac does not need to remain awake for these GitHub-hosted deployments.
- The inherited AI model-photo panel has a provider integration, but real AI generation requires provider configuration. Without that, its legacy demo behavior reuses the original image. It is not part of the verified basic catalog flow.
- AI generation and off-server backup copies were explicitly deferred. Local nightly and pre-deployment backups remain enabled.
- The six public products are sample inventory; the owner can now publish real products without changing source code.
- Facebook and WhatsApp stay blank until you supply the business links.

The most useful distinction is between changing the program and changing the store's content: GitHub and deployment handle the program; the protected owner page and database handle everyday content.
