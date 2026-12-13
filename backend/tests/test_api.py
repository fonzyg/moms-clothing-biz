from __future__ import annotations

from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient


def test_owner_can_edit_remove_and_restore_a_published_product(monkeypatch, tmp_path):
    monkeypatch.setenv("STORE_DATABASE_PATH", str(tmp_path / "store.db"))
    from app.main import app, database_path, uploads_path

    database_path.cache_clear()
    uploads_path.cache_clear()
    image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII="
    with TestClient(app) as client:
        created = client.post("/api/admin/products", json={
            "name": "Nueva blusa", "category": "Mujer", "description": "Talla M, $200 MXN", "image_data_url": image,
        })
        assert created.status_code == 201
        original = created.json()
        product_id = original["id"]
        edited = client.put(f"/api/admin/products/{product_id}", json={
            "name": "Playera editada", "category": "Hombre", "description": "Talla L\nPrecio: $180 MXN",
        })
        assert edited.status_code == 200
        assert edited.json()["image_url"] == original["image_url"]
        assert edited.json()["description"] == "Talla L\nPrecio: $180 MXN"
        matches = client.get("/api/products", params={"category": "Hombre", "q": "editada"}).json()
        assert [row["id"] for row in matches] == [product_id]
        assert client.patch(f"/api/admin/products/{product_id}", json={"is_archived": True}).status_code == 200
        assert client.get(f"/api/products/{product_id}").status_code == 404
        assert client.get("/api/products", params={"q": "editada"}).json() == []
        archived = next(row for row in client.get("/api/admin/products").json() if row["id"] == product_id)
        assert archived["is_archived"] is True
        assert client.get(archived["image_url"]).status_code == 200
        assert client.patch(f"/api/admin/products/{product_id}", json={"is_archived": False}).status_code == 200
        assert client.get(f"/api/products/{product_id}").status_code == 200
        replaced = client.put(f"/api/admin/products/{product_id}", json={
            "name": "Playera editada", "category": "Niños", "description": "Foto reemplazada", "image_data_url": image,
        })
        assert replaced.status_code == 200
        assert replaced.json()["image_url"] != original["image_url"]
        assert client.get(replaced.json()["image_url"]).status_code == 200
        assert client.put("/api/admin/products/999999", json={
            "name": "Falta", "category": "Mujer", "description": "No existe",
        }).status_code == 404
        assert client.patch("/api/admin/products/999999", json={"is_archived": True}).status_code == 404

    with TestClient(app) as client:
        assert client.get(f"/api/products/{product_id}").json()["category"] == "Niños"


@pytest.mark.parametrize("category", ["Mujer", "Hombre", "Niños"])
def test_uploaded_catalog_photo_is_public_without_variants(monkeypatch, tmp_path, category):
    monkeypatch.setenv("STORE_DATABASE_PATH", str(tmp_path / "store.db"))
    from app.main import app, database_path, uploads_path

    database_path.cache_clear()
    uploads_path.cache_clear()
    image = (
        "data:image/png;base64,"
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII="
    )
    description = "Algodón suave.\nTalla: mediana\nPrecio: $250 MXN"
    with TestClient(app) as client:
        response = client.post("/api/admin/products", json={
            "name": "Prenda nueva", "category": category,
            "description": description, "image_data_url": image,
        })
        assert response.status_code == 201
        product = response.json()
        assert product["variants"] == []
        assert product["price_cents"] == 0
        photo = client.get(product["image_url"])
        assert photo.status_code == 200
        assert photo.headers["content-type"] == "image/png"
        assert len(photo.content) > 0
        catalog = client.get("/api/products", params={"category": category, "q": "Prenda nueva"})
        assert catalog.status_code == 200
        assert [item["id"] for item in catalog.json()] == [product["id"]]
        assert catalog.json()[0]["description"] == description

    # A server restart must keep the published item and its photo.
    with TestClient(app) as client:
        assert client.get(f"/api/products/{product['id']}").status_code == 200
        assert client.get(product["image_url"]).content == photo.content


def test_invalid_catalog_upload_does_not_create_a_product(monkeypatch, tmp_path):
    monkeypatch.setenv("STORE_DATABASE_PATH", str(tmp_path / "store.db"))
    from app.main import app, database_path, uploads_path

    database_path.cache_clear()
    uploads_path.cache_clear()
    with TestClient(app) as client:
        payload = {"name": "Prenda", "category": "Mujer", "description": "Descripción", "image_data_url": "data:image/png;base64,!"}
        assert client.post("/api/admin/products", json=payload).status_code == 400
        payload["category"] = "Otra"
        assert client.post("/api/admin/products", json=payload).status_code == 422
        assert len(client.get("/api/products").json()) == 6


def test_product_api_returns_seeded_catalog(monkeypatch):
    scratch_root = Path(__file__).resolve().parents[1] / ".test-data"
    scratch_root.mkdir(exist_ok=True)
    db_path = scratch_root / f"store-{uuid4().hex}.db"
    try:
        monkeypatch.setenv("STORE_DATABASE_PATH", str(db_path))

        from app.main import app, database_path, uploads_path

        database_path.cache_clear()
        uploads_path.cache_clear()
        with TestClient(app) as client:
            response = client.get("/api/products?category=Mujer")

        assert response.status_code == 200
        names = {product["name"] for product in response.json()}
        assert "Chamarra de mezclilla" in names
    finally:
        db_path.unlink(missing_ok=True)


def test_checkout_endpoint_creates_order(monkeypatch):
    scratch_root = Path(__file__).resolve().parents[1] / ".test-data"
    scratch_root.mkdir(exist_ok=True)
    db_path = scratch_root / f"store-{uuid4().hex}.db"
    try:
        monkeypatch.setenv("STORE_DATABASE_PATH", str(db_path))

        from app.main import app, database_path, uploads_path

        database_path.cache_clear()
        uploads_path.cache_clear()
        with TestClient(app) as client:
            response = client.post(
                "/api/orders",
                json={
                    "email": "shopper@example.com",
                    "full_name": "Shopper Example",
                    "city": "Ogden",
                    "state": "UT",
                    "items": [{"variant_id": 1, "quantity": 1}],
                },
            )

        assert response.status_code == 201
        assert response.json()["subtotal_cents"] == 6400
    finally:
        db_path.unlink(missing_ok=True)


def test_admin_profile_endpoint_updates_contact_info_and_picture(monkeypatch):
    scratch_root = Path(__file__).resolve().parents[1] / ".test-data"
    scratch_root.mkdir(exist_ok=True)
    db_path = scratch_root / f"store-{uuid4().hex}.db"
    try:
        monkeypatch.setenv("STORE_DATABASE_PATH", str(db_path))

        from app.main import app, database_path, uploads_path

        database_path.cache_clear()
        uploads_path.cache_clear()
        tiny_png = (
            "data:image/png;base64,"
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII="
        )
        with TestClient(app) as client:
            response = client.put(
                "/api/admin/store-profile",
                json={
                    "business_name": "Maria's Closet",
                    "tagline": "Polished outfits for weekday errands and weekend plans.",
                    "contact_name": "Maria Sanchez",
                    "email": "maria@example.com",
                    "phone": "801-555-0199",
                    "city": "Murray",
                    "state": "UT",
                    "instagram_url": "https://instagram.com/mariascloset",
                    "facebook_url": "https://www.facebook.com/mariascloset",
                    "whatsapp_url": "https://wa.me/message/TESTLINK",
                    "hero_image_url": "/uploads/old-profile.png",
                    "hero_image_data_url": tiny_png,
                },
            )
            saved = client.get("/api/admin/store-profile")
            public = client.get("/api/store-profile")

        assert response.status_code == 200
        payload = response.json()
        assert payload["business_name"] == "Maria's Closet"
        assert payload["hero_image_url"].startswith("/uploads/profile-")
        assert saved.json()["phone"] == "801-555-0199"
        assert public.status_code == 200
        assert "phone" not in public.json()
        assert "email" not in public.json()
        assert "contact_name" not in public.json()
        assert public.json()["facebook_url"] == "https://www.facebook.com/mariascloset"
        assert public.json()["whatsapp_url"] == "https://wa.me/message/TESTLINK"
    finally:
        db_path.unlink(missing_ok=True)


@pytest.mark.parametrize("field", ["facebook_url", "whatsapp_url"])
def test_contact_links_are_optional_and_reject_other_destinations(field):
    from pydantic import ValidationError

    from app.main import StoreProfileRequest

    profile = {
        "business_name": "Luna & Rose Boutique", "tagline": "Prendas seleccionadas con cariño.",
        "contact_name": "María", "email": "maria@example.com", "hero_image_url": "/uploads/portada.png",
    }
    assert getattr(StoreProfileRequest(**profile), field) == ""
    with pytest.raises(ValidationError):
        StoreProfileRequest(**profile, **{field: "https://example.com/no"})
    with pytest.raises(ValidationError):
        StoreProfileRequest(**profile, **{field: "javascript:alert(1)"})


def test_admin_model_shot_endpoint_uses_inventory_quality(monkeypatch):
    scratch_root = Path(__file__).resolve().parents[1] / ".test-data"
    scratch_root.mkdir(exist_ok=True)
    db_path = scratch_root / f"store-{uuid4().hex}.db"
    try:
        monkeypatch.setenv("STORE_DATABASE_PATH", str(db_path))
        monkeypatch.delenv("FASHN_API_KEY", raising=False)

        from app.main import app, database_path, uploads_path

        database_path.cache_clear()
        uploads_path.cache_clear()
        tiny_png = (
            "data:image/png;base64,"
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII="
        )
        with TestClient(app) as client:
            inventory = client.get("/api/admin/products/inventory")
            response = client.post(
                "/api/admin/model-shots",
                json={
                    "product_id": 5,
                    "source_image_data_url": tiny_png,
                },
            )
            shots = client.get("/api/admin/model-shots")

        assert inventory.status_code == 200
        assert inventory.json()[0]["quality_profile"]["quality_tier"] == "premium"
        assert response.status_code == 201
        payload = response.json()
        assert payload["product_name"] == "Pantalón de vestir"
        assert payload["quality_tier"] == "premium"
        assert payload["source_image_url"].startswith("/uploads/garment-")
        assert shots.json()[0]["product_name"] == "Pantalón de vestir"
    finally:
        db_path.unlink(missing_ok=True)


def test_admin_model_shot_endpoint_uses_fashn_when_configured(monkeypatch):
    scratch_root = Path(__file__).resolve().parents[1] / ".test-data"
    scratch_root.mkdir(exist_ok=True)
    db_path = scratch_root / f"store-{uuid4().hex}.db"
    try:
        monkeypatch.setenv("STORE_DATABASE_PATH", str(db_path))
        monkeypatch.setenv("FASHN_API_KEY", "test-key")

        import app.main as main_module
        from app.fashn import FashnModelShot
        from app.main import app, database_path, uploads_path

        database_path.cache_clear()
        uploads_path.cache_clear()
        tiny_png = (
            "data:image/png;base64,"
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII="
        )
        seen: dict[str, str] = {}

        def fake_generate_fashn_model_shot(
            *,
            garment_image: str,
            quality_profile: dict,
            product_category: str,
        ) -> FashnModelShot:
            seen["garment_image"] = garment_image
            seen["quality_tier"] = quality_profile["quality_tier"]
            seen["product_category"] = product_category
            return FashnModelShot(
                generated_image_url="https://cdn.example.com/model-shot.jpg",
                prediction_id="pred-123",
                model_name="product-to-model",
                generation_mode=quality_profile["generation_mode"],
            )

        monkeypatch.setattr(main_module, "generate_fashn_model_shot", fake_generate_fashn_model_shot)

        with TestClient(app) as client:
            response = client.post(
                "/api/admin/model-shots",
                json={
                    "product_id": 5,
                    "source_image_data_url": tiny_png,
                },
            )

        assert response.status_code == 201
        payload = response.json()
        assert payload["generated_image_url"] == "https://cdn.example.com/model-shot.jpg"
        assert payload["generation_mode"] == "product-to-model-quality"
        assert "FASHN product-to-model completed" in payload["notes"]
        assert seen == {
            "garment_image": tiny_png,
            "quality_tier": "premium",
            "product_category": "Mujer",
        }
    finally:
        db_path.unlink(missing_ok=True)
