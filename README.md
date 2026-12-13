# Luna & Rose Boutique

A simple clothing catalog: product pictures and descriptions, with sizes and
prices written in the description. The public storefront has no cart,
checkout, size selectors, or online payments. Optional WhatsApp contact can
be enabled later; it is disabled in the initial production setup.

For the DigitalOcean Droplet, HTTPS, admin login, backups, and GitHub update
instructions, see [the production deployment guide](deploy/README.md).

For a school or portfolio review, use the [engineering case study](docs/ENGINEERING-CASE-STUDY.md)
and its [printable PDF](output/pdf/luna-rose-engineering-case-study.pdf). They cover
the project from the inherited demo to the verified production release, with
diagrams and a proposed Java/Spring Boot migration. See the [documentation index](docs/README.md)
for the source map and PDF rebuild instructions.

A full-stack clothing storefront built to fill the SWE I portfolio gaps recruiters often filter on:

- **Python:** FastAPI backend in `backend/app`.
- **Testing:** Python API/database tests plus React component tests.
- **Docker:** Separate backend/frontend Dockerfiles and `docker-compose.yml`.
- **TypeScript:** React + Vite + strict TypeScript frontend.
- **CI/CD:** GitHub Actions runs backend tests, frontend tests/build, and Docker builds.
- **Visible SQL:** SQLite schema, seed data, joins, `GROUP BY`, aggregation, and inventory updates are written directly in SQL.

## Features

- Product catalog with category and search filters.
- Product photos and freeform descriptions.
- Optional Facebook and WhatsApp links saved from the owner dashboard.
- Protected owner dashboard for publishing products, editing details, replacing photos, retiring items, and restoring them.
- Store profile editor with local cover-photo upload and private contact information.
- Automatic verified GitHub deployments from `main`, persistent database/photo storage, and local backups.

The repository also retains the demo's customer/order tables, inventory SQL,
analytics, and model-photo provider integration. Public checkout is disabled.
Real AI photo generation and off-server backup copies are deferred; they are not
part of the verified catalog workflow. See [production verification](deploy/PRODUCTION-VERIFICATION.md)
for the release evidence and current limits.

## Tech Stack

| Layer | Tools |
| --- | --- |
| Frontend | React, TypeScript, Vite, Vitest, Testing Library |
| Backend | Python, FastAPI, Pydantic, SQLite |
| Testing | Pytest, unittest, Vitest |
| DevOps | Docker, Docker Compose, GitHub Actions |

## Run Locally

Requirements:

- Python 3.10 or newer for the FastAPI backend. Python 3.12 is recommended and is the version used for local verification.
- Node.js 20 or newer for the Vite frontend.

Start the backend:

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt -r requirements-dev.txt
uvicorn app.main:app --reload
```

On macOS or Linux, use `python3.12 -m venv .venv` if your shell exposes Python 3.12 as `python3.12`.

Start the frontend in another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Then open `http://localhost:5173`.

## Run With Docker

```powershell
docker compose up --build
```

- Frontend: `http://localhost:8080`
- Backend: `http://localhost:8000`
- API docs: `http://localhost:8000/docs`

## Test Commands

Backend:

```powershell
cd backend
pytest
```

Frontend:

```powershell
cd frontend
npm test
npm run build
```

## SQL Talking Points

The SQL is intentionally visible in `backend/app/db.py` and `backend/app/sql/queries.sql`.

You can talk through:

- `JOIN` between `products`, `variants`, `orders`, `order_items`, and `customers`.
- `GROUP BY` and `SUM` in `category_sales_summary`.
- Parameterized filters for category, size, and search.
- Transactional checkout that inserts an order and decrements inventory.

## API Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Health check |
| GET | `/api/products` | Product listing with optional `category`, `size`, and `q` filters |
| GET | `/api/products/{product_id}` | Product details with variants |
| GET | `/api/filters` | Available categories and sizes |
| GET | `/api/store-profile` | Public branding, optional business links, and cover photo |
| GET | `/api/admin/store-profile` | Protected owner profile including private fields |
| PUT | `/api/admin/store-profile` | Update profile and optionally upload a cover photo |
| GET | `/api/admin/products` | Owner product list, including retired items |
| POST | `/api/admin/products` | Publish a photo catalog item |
| PUT | `/api/admin/products/{product_id}` | Edit details or replace the photo |
| PATCH | `/api/admin/products/{product_id}` | Retire or restore an item |
| GET | `/api/admin/products/inventory` | Product inventory with generation quality tiers |
| GET | `/api/admin/model-shots` | Recent generated model shots |
| POST | `/api/admin/model-shots` | Create a stock-aware on-model product image record |
| POST | `/api/orders` | Legacy checkout; blocked with 404 at the production gateway |
| GET | `/api/analytics/category-sales` | SQL aggregation by category |

## Admin AI Demo

This inherited provider workflow is deferred for the current store. It was not
included in the recorded production catalog upload test. Provider credentials
are required for real generation; a reused original photo is not AI generation.

The admin dashboard includes a stock-aware model-shot workflow:

- **20+ units in stock:** Premium catalog render.
- **10-19 units in stock:** Balanced listing render.
- **Under 10 units in stock:** Draft low-stock preview.

When `FASHN_API_KEY` is set, `/api/admin/model-shots` sends the uploaded clothing photo to FASHN's `product-to-model` model, polls the status endpoint, and stores the returned image URL. If no key is configured, the app keeps working in demo mode by saving the clothing source image and returning the product catalog image as the generated shot.

Optional backend environment variables:

```powershell
FASHN_API_KEY=your_key_here
FASHN_MODEL_IMAGE_URL=https://example.com/optional-person-reference.jpg
FASHN_TIMEOUT_SECONDS=120
FASHN_ALLOW_DEMO_FALLBACK=false
```

`FASHN_MODEL_IMAGE_URL` is optional. Leave it blank to let FASHN generate a person wearing the product, or set it when you want every product shot to use the same model/person reference.
