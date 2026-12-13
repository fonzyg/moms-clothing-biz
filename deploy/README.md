# Luna & Rose Boutique on DigitalOcean

This deployment runs the React catalog, FastAPI backend, and Caddy on one
Droplet. Only Caddy publishes ports 80 and 443. SQLite, uploaded images, and
TLS certificates use Docker volumes that survive normal rebuilds and restarts.

The storefront has no cart, checkout, variant selectors, or size filters.
Put sizes and prices directly in each product's description. WhatsApp contact
is disabled until an optional share link is configured.

## Initial setup

On the Ubuntu 24.04 Droplet, install the prerequisites if they are not installed:

```bash
apt-get update
apt-get install -y git docker.io docker-compose-v2
systemctl enable --now docker
```

In Cloudflare DNS, configure these records, initially using **DNS only**:

| Type | Name | Target |
| --- | --- | --- |
| A | `@` | The Droplet's public IPv4 |
| CNAME | `www` | `lunaandroseboutique.store` |

Allow inbound TCP 80/443 and keep SSH access available in any host or
DigitalOcean firewall. Caddy obtains and renews HTTPS certificates after DNS
points to the Droplet. If Cloudflare proxying is enabled later, use Full (strict)
TLS mode.

For a new installation from the production branch, run:

```bash
cd /opt/luna-rose
git fetch origin
git switch main
git pull --ff-only
bash scripts/setup-production.sh
```

Setup asks for the domain and an admin password. It stores only the password
hash in a server-local `.env.production` file with owner-only permissions.
This file is ignored by Git and Docker builds. Setup does not ask for or
publish a WhatsApp number or link.

The site is available at the root domain once HTTPS is ready. The owner
dashboard is at `/admin`, with username `owner` and the chosen password.
The dashboard, admin APIs, and analytics are password protected. Legacy order
creation endpoints return 404 at the public proxy.

## Verify the running site

```bash
docker compose --env-file .env.production -f compose.production.yml ps
curl --fail https://lunaandroseboutique.store/health
curl --fail https://lunaandroseboutique.store/api/products
curl -I https://lunaandroseboutique.store/admin
```

The first two HTTP checks should return 200; the unauthenticated admin check
should return 401. A domain still pointing elsewhere or blocked ports will
prevent certificate issuance. Container logs help identify startup issues:

```bash
docker compose --env-file .env.production -f compose.production.yml logs --tail=80
```

## Update the deployment

```bash
cd /opt/luna-rose
bash scripts/deploy.sh
```

The deploy script uses the current branch unless a branch is supplied, takes
a backup, validates configuration, and rebuilds the containers. It stops if
tracked server files have local changes or the update cannot fast-forward.

## GitHub automatic deployments

Automatic deployment to this store was activated and verified on December 13, 2026. Push to `main` for production updates. See [the verification report](PRODUCTION-VERIFICATION.md) for the successful runs and live upload/edit/retirement checks. The instructions below describe how its credentials are configured or replaced.

The deployment workflow runs tests and the frontend build, then deploys pushes
to `main`. This is already active for the current store. For a new installation,
complete initial setup and add these GitHub Actions repository secrets:

- `DEPLOY_HOST`: the Droplet's public IPv4.
- `DEPLOY_USER`: the SSH deployment user.
- `DEPLOY_SSH_KEY`: a separate SSH private key authorized for deployment.
- `DEPLOY_KNOWN_HOSTS`: the verified SSH host-key entry from your trusted
  connection to this Droplet.

Use a dedicated deployment key rather than your personal SSH key. The workflow
verifies the server's host key and does not bypass host-key checking. New
installations need these secrets before automatic deployment can run.

On the Droplet, `bash scripts/prepare-github-deploy.sh /path/to/deployment-key.pub`
installs the dedicated public key with `restrict` and a fixed command. It preserves
existing owner keys. The matching private key belongs only in the encrypted
`DEPLOY_SSH_KEY` Actions secret. The key accepts `check` and `deploy <verified commit>`;
it cannot open an interactive shell or forward ports.

The fixed command checks out the verified `main` commit before executing its
deployment script. A deployment lock prevents overlapping updates, older runs are
skipped when `main` has advanced, and Compose waits for service readiness. A successful
deployment records its commit in `/var/lib/luna-rose-deployed-commit`.

## Backups

Initial setup makes a backup and schedules a daily backup at 03:17 in the
server's timezone. Archives are stored under `/var/backups/luna-rose` with
owner-only access. Each includes an online-consistent SQLite snapshot and
uploaded images. Backups also run before deployments.

These backups are on the same Droplet. Copy them off-server or enable a
separate backup service for recovery after a whole-server loss. Monitor disk
usage and manage archive retention. Docker volumes persist across normal
container updates; do not use `docker compose down --volumes` on live data.

## Optional Facebook and WhatsApp links

To change the owner password from an interactive SSH session, run `python3 scripts/change-admin-password.py` in `/opt/luna-rose`. It prompts twice without echoing the password, hashes it through Caddy, updates the private server configuration, and recreates Caddy. The login name remains `owner`. Never put the plaintext password in a command argument or GitHub.

On `/admin`, enter the business links in **Facebook (opcional)** and **WhatsApp (opcional)**, then click **Guardar perfil**. Leave either field blank to hide that link. The saved profile is read from SQLite, so contact changes do not require a GitHub push or a frontend rebuild.

The Facebook link appears below the business name. The WhatsApp link appears in the contact strip. The frontend and API accept HTTPS links for the corresponding service and reject unrelated destinations. Phone-number share links include the number in the URL; use the share link you intend to make public.

For the owner's guide, see [CATALOG.md](CATALOG.md). For the engineering walkthrough, see [ENGINEERING-WALKTHROUGH.md](ENGINEERING-WALKTHROUGH.md).
