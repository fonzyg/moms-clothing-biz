-- Preserve existing product IDs and legacy order references while allowing photo-only entries.
CREATE TABLE products_spanish (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    price_cents INTEGER NOT NULL DEFAULT 0 CHECK (price_cents >= 0),
    image_url TEXT NOT NULL,
    is_featured INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO products_spanish SELECT * FROM products;
DROP TABLE products;
ALTER TABLE products_spanish RENAME TO products;
CREATE INDEX idx_products_category ON products(category);

-- Translate only the original sample fields, leaving owner-written content intact.
UPDATE products
SET     name = CASE WHEN name = 'Linen Wrap Blouse' THEN 'Blusa cruzada de lino' ELSE name END,
    category = CASE WHEN category = 'Tops' THEN 'Mujer' ELSE category END,
    description = CASE WHEN description = 'A breathable wrap blouse with a relaxed waist tie and polished drape.' THEN 'Blusa cruzada de lino fresco, con lazo en la cintura y una caída elegante.' ELSE description END
WHERE slug = 'linen-wrap-blouse';

UPDATE products
SET     name = CASE WHEN name = 'Weekend Denim Jacket' THEN 'Chamarra de mezclilla' ELSE name END,
    category = CASE WHEN category = 'Outerwear' THEN 'Mujer' ELSE category END,
    description = CASE WHEN description = 'Midweight denim with roomy pockets and an easy vintage-inspired fit.' THEN 'Chamarra de mezclilla de grosor medio, con bolsillos amplios y un corte cómodo de inspiración vintage.' ELSE description END
WHERE slug = 'weekend-denim-jacket';

UPDATE products
SET     name = CASE WHEN name = 'Soft Rib Knit Set' THEN 'Conjunto de tejido acanalado' ELSE name END,
    category = CASE WHEN category = 'Sets' THEN 'Mujer' ELSE category END,
    description = CASE WHEN description = 'Coordinated ribbed tank and wide-leg pant set for travel days and errands.' THEN 'Conjunto de top sin mangas y pantalón amplio de tejido acanalado, ideal para viajar o salir.' ELSE description END
WHERE slug = 'soft-rib-knit-set';

UPDATE products
SET     name = CASE WHEN name = 'Market Day Midi Dress' THEN 'Vestido midi estampado' ELSE name END,
    category = CASE WHEN category = 'Dresses' THEN 'Mujer' ELSE category END,
    description = CASE WHEN description = 'A printed midi dress with a flattering square neckline and side pockets.' THEN 'Vestido midi estampado, con escote cuadrado y bolsillos laterales.' ELSE description END
WHERE slug = 'market-day-midi-dress';

UPDATE products
SET     name = CASE WHEN name = 'Tailored Work Trouser' THEN 'Pantalón de vestir' ELSE name END,
    category = CASE WHEN category = 'Bottoms' THEN 'Mujer' ELSE category END,
    description = CASE WHEN description = 'Stretch suiting trousers with a clean front, tapered leg, and all-day comfort.' THEN 'Pantalón de vestir elástico, con frente liso y pierna ajustada para mayor comodidad durante el día.' ELSE description END
WHERE slug = 'tailored-work-trouser';

UPDATE products
SET     name = CASE WHEN name = 'Cozy Longline Cardigan' THEN 'Cárdigan largo' ELSE name END,
    category = CASE WHEN category = 'Outerwear' THEN 'Hombre' ELSE category END,
    description = CASE WHEN description = 'A textured knit cardigan made for layering over dresses, tees, and tanks.' THEN 'Cárdigan de tejido con textura, ideal para combinar con vestidos, camisetas y tops.' ELSE description END
WHERE slug = 'cozy-longline-cardigan';

UPDATE store_profile
SET tagline = 'Prendas seleccionadas con cariño para tu día a día.'
WHERE tagline = 'Small-batch wardrobe staples picked with care.';
UPDATE store_profile SET contact_name = 'María' WHERE contact_name = 'Maria Owner';
UPDATE store_profile SET city = '', state = '' WHERE city = 'Salt Lake City' AND state = 'UT';
