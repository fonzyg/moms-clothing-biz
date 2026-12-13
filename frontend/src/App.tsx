import { ChangeEvent, CSSProperties, FormEvent, useEffect, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import {
  Camera,
  Facebook,
  MessageCircle,
  Save,
  Search,
  SlidersHorizontal,
  WandSparkles,
  X
} from "lucide-react";
import {
  createModelShot,
  createCatalogProduct,
  catalogCategories,
  defaultStoreProfile,
  fetchModelShots,
  fetchOwnerProducts,
  fetchProductInventory,
  fetchProducts,
  fetchStoreProfile,
  resolveMediaUrl,
  setProductArchived,
  updateCatalogProduct,
  updateStoreProfile
} from "./api";
import type {
  ModelShot,
  CatalogCategory,
  Product,
  ProductInventory,
  StoreProfile,
  StoreProfileUpdatePayload
} from "./types";

type FilterState = {
  category: string;
  q: string;
};

const initialFilters: FilterState = {
  category: "",
  q: ""
};

export default function App() {
  const isAdmin = window.location.pathname === "/admin" || window.location.pathname.startsWith("/admin/");
  const [profile, setProfile] = useState<StoreProfile>(defaultStoreProfile);
  const [profileForm, setProfileForm] = useState<StoreProfileUpdatePayload>(
    toProfilePayload(defaultStoreProfile)
  );
  const [products, setProducts] = useState<Product[]>([]);
  const [filters, setFilters] = useState<FilterState>(initialFilters);
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const [catalogRevision, setCatalogRevision] = useState(0);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileLoadError, setProfileLoadError] = useState("");
  const [profileRevision, setProfileRevision] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setProfileLoading(true);
    setProfileLoadError("");
    fetchStoreProfile(isAdmin).then((payload) => {
      if (!cancelled) {
        setProfile(payload);
        setProfileForm(toProfilePayload(payload));
      }
    }).catch((problem) => {
      if (!cancelled) setProfileLoadError(problem instanceof Error ? problem.message : "No se pudo cargar el perfil.");
    }).finally(() => { if (!cancelled) setProfileLoading(false); });
    return () => { cancelled = true; };
  }, [isAdmin, profileRevision]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setCatalogError("");
    const timer = window.setTimeout(() => {
      fetchProducts({
        category: filters.category || undefined,
        q: filters.q || undefined
      })
        .then((items) => { if (!cancelled) setProducts(items); })
        .catch(() => {
          if (!cancelled) { setProducts([]); setCatalogError("No pudimos cargar el catálogo. Inténtalo de nuevo."); }
        })
        .finally(() => { if (!cancelled) setLoading(false); });
    }, 150);

    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [filters, catalogRevision]);

  const heroStyle: CSSProperties = {
    backgroundImage: `linear-gradient(90deg, rgba(248, 250, 247, 0.94), rgba(248, 250, 247, 0.72)), url("${resolveMediaUrl(
      profile.hero_image_url
    )}")`
  };

  return (
    <main>
      {isAdmin && <nav className="view-tabs"><a href="/">Volver al catálogo</a></nav>}

      <header className="shop-header" style={heroStyle}>
        <div>
          <h1>{profile.business_name}</h1>
          {contactLink(profile.facebook_url, "facebook") && (
            <a className="facebook-link" href={contactLink(profile.facebook_url, "facebook")} target="_blank" rel="noopener noreferrer">
              <Facebook aria-hidden="true" /> Síguenos en Facebook
            </a>
          )}
          <p className="intro">{profile.tagline}</p>
        </div>
      </header>

      {!isAdmin ? (
        <>
          <ContactStrip shareLink={profile.whatsapp_url} />
          <section className="toolbar" aria-label="Filtros del catálogo">
            <label className="search-field">
              <Search aria-hidden="true" />
              <input
                value={filters.q}
                onChange={(event) => setFilters((current) => ({ ...current, q: event.target.value }))}
                placeholder="Buscar prendas"
                type="search"
              />
            </label>

            <label>
              <SlidersHorizontal aria-hidden="true" />
              <select
                value={filters.category}
                onChange={(event) => setFilters((current) => ({ ...current, category: event.target.value }))}
                aria-label="Filtrar por categoría"
              >
                <option value="">Todas las categorías</option>
                {catalogCategories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </label>

          </section>

          <div className="store-layout">
            <section className="product-section" aria-live="polite">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Disponible ahora</p>
                  <h2>{products.length} {products.length === 1 ? "prenda" : "prendas"}</h2>
                </div>
                {(filters.category || filters.q) && (
                  <button className="ghost-button" onClick={() => setFilters(initialFilters)} type="button">
                    <X aria-hidden="true" />
                    Limpiar
                  </button>
                )}
              </div>

              {loading ? (
                <div className="loading-grid" aria-label="Cargando prendas">
                  {Array.from({ length: 6 }).map((_, index) => (
                    <div className="skeleton-card" key={index} />
                  ))}
                </div>
              ) : catalogError ? (
                <div role="alert"><p>{catalogError}</p><button type="button" className="ghost-button" onClick={() => setCatalogRevision((current) => current + 1)}>Intentar de nuevo</button></div>
              ) : products.length === 0 ? (
                <p className="empty-catalog">No hay prendas para mostrar. Vuelve pronto para ver las novedades.</p>
              ) : (
                <div className="product-grid">
                  {products.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>
              )}
            </section>

          </div>
        </>
      ) : (
        <>
          {profileLoading && <p role="status">Cargando perfil guardado…</p>}
          {profileLoadError && <div role="alert">
            <p>{profileLoadError}</p>
            <button className="ghost-button" type="button" onClick={() => setProfileRevision((current) => current + 1)}>Reintentar cargar perfil</button>
          </div>}
          <AdminDashboard
            form={profileForm}
            profile={profile}
            profileReady={!profileLoading && !profileLoadError}
            setForm={setProfileForm}
            onSaved={(savedProfile) => {
              setProfile(savedProfile);
              setProfileForm(toProfilePayload(savedProfile));
            }}
          />
        </>
      )}
    </main>
  );
}

function ContactStrip({ shareLink }: { shareLink: string }) {
  const whatsappUrl = contactLink(shareLink, "whatsapp");
  if (!whatsappUrl) return null;

  return (
    <section className="contact-strip" aria-label="Información de contacto">
      <p>¿Te gustó alguna prenda? Escríbenos por WhatsApp para preguntar por ella.</p>
      {whatsappUrl && (
        <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
          <MessageCircle aria-hidden="true" />
          Escríbenos por WhatsApp
        </a>
      )}
    </section>
  );
}

function AdminDashboard({
  form,
  profile,
  profileReady,
  setForm,
  onSaved
}: {
  form: StoreProfileUpdatePayload;
  profile: StoreProfile;
  profileReady: boolean;
  setForm: Dispatch<SetStateAction<StoreProfileUpdatePayload>>;
  onSaved: (profile: StoreProfile) => void;
}) {
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [readingImage, setReadingImage] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const previewUrl = imageDataUrl ?? resolveMediaUrl(form.hero_image_url);

  function updateField(field: keyof StoreProfileUpdatePayload, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setMessage("");
    setError("");
  }

  async function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    setImageDataUrl(null);
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Elige una imagen JPG, PNG o WebP.");
      return;
    }
    if (file.size > 8_000_000) {
      setError("Elige una imagen de menos de 8 MB.");
      return;
    }

    setError("");
    setReadingImage(true);
    try {
      setImageDataUrl(await readFileAsDataUrl(file));
    } catch {
      setError("No se pudo leer la foto de portada. Inténtalo de nuevo.");
    } finally {
      setReadingImage(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profileReady || readingImage || saving) return;
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const savedProfile = await updateStoreProfile({
        ...form,
        hero_image_data_url: imageDataUrl ?? undefined
      });
      onSaved(savedProfile);
      setImageDataUrl(null);
      setMessage(`Perfil guardado: ${savedProfile.business_name}`);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar el perfil.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="admin-dashboard" aria-label="Panel de administración">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Administración</p>
          <h2>Perfil de la tienda</h2>
        </div>
        <span className="updated-at">Actualizado: {profile.updated_at}</span>
      </div>

      <CatalogManager />

      <div className="admin-layout">
        <form className="admin-form" onSubmit={handleSubmit}>
          <fieldset className="profile-fields" disabled={!profileReady || saving || readingImage}>
          <label>
            Nombre del negocio
            <input
              aria-label="Nombre del negocio"
              onChange={(event) => updateField("business_name", event.target.value)}
              required
              value={form.business_name}
            />
          </label>
          <label>
            Facebook (opcional)
            <input aria-label="Facebook (opcional)" type="url" value={form.facebook_url}
              placeholder="https://www.facebook.com/tu-pagina"
              onChange={(event) => updateField("facebook_url", event.target.value)} />
            <small>Déjalo vacío para ocultar el enlace en la tienda.</small>
          </label>
          <label>
            Descripción de la tienda
            <textarea
              aria-label="Descripción de la tienda"
              onChange={(event) => updateField("tagline", event.target.value)}
              required
              rows={3}
              value={form.tagline}
            />
          </label>
          <label>
            Nombre de contacto
            <input
              aria-label="Nombre de contacto"
              onChange={(event) => updateField("contact_name", event.target.value)}
              required
              value={form.contact_name}
            />
          </label>
          <div className="admin-form-row">
            <label>
              Correo electrónico
              <input
                aria-label="Correo de contacto"
                onChange={(event) => updateField("email", event.target.value)}
                required
                type="email"
                value={form.email}
              />
            </label>
            <label>WhatsApp (opcional)
              <input aria-label="WhatsApp (opcional)" type="url" value={form.whatsapp_url}
                placeholder="https://wa.me/..."
                onChange={(event) => updateField("whatsapp_url", event.target.value)} />
              <small>Pega tu enlace de contacto de WhatsApp. Déjalo vacío para ocultarlo.</small>
            </label>
          </div>
          <label className="file-picker">
            <Camera aria-hidden="true" />
            Subir foto de portada
            <input accept="image/jpeg,image/png,image/webp" aria-label="Subir foto de portada" onChange={handleImageChange} type="file" />
          </label>
          <p>Esta imagen aparece detrás del nombre de la tienda. Al subirla, el enlace se crea automáticamente.</p>

          {error && <p className="form-error" role="alert">{error}</p>}
          {message && <p className="form-success">{message}</p>}

          <button className="checkout-button" disabled={!profileReady || saving || readingImage} type="submit">
            <Save aria-hidden="true" />
            {saving ? "Guardando…" : readingImage ? "Leyendo portada…" : "Guardar perfil"}
          </button>
          </fieldset>
        </form>

        <aside className="profile-preview" aria-label="Vista previa del perfil de la tienda">
          <img alt={form.business_name} src={previewUrl} />
          <div>
            <p className="eyebrow">Vista previa</p>
            <h3>{form.business_name}</h3>
            <p>{form.tagline}</p>
            <span>{form.contact_name}</span>
            <span>{form.email}</span>
          </div>
        </aside>
      </div>
      <ModelShotPanel />
    </section>
  );
}

function CatalogManager() {
  const [products, setProducts] = useState<Product[]>([]);
  const [editing, setEditing] = useState<Product | null>(null);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchOwnerProducts().then((items) => {
      if (!cancelled) { setProducts(items); setError(""); }
    }).catch((problem) => {
      if (!cancelled) setError(problem instanceof Error ? problem.message : "No se pudieron cargar las prendas.");
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [revision]);

  async function changeVisibility(product: Product) {
    setBusy(product.id);
    setError("");
    try {
      const saved = await setProductArchived(product.id, !product.is_archived);
      setNotice(saved.is_archived ? `Prenda retirada del catálogo: ${saved.name}` : `Prenda publicada de nuevo: ${saved.name}`);
      setRevision((current) => current + 1);
      if (editing?.id === product.id) setEditing(null);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "No se pudo cambiar la publicación.");
    } finally { setBusy(null); }
  }

  return (
    <section aria-label="Administrar prendas">
      {notice && <p className="form-success" role="status">{notice} <a href="/">Ver catálogo</a></p>}
      <CatalogUploadPanel key={editing?.id ?? "new"} product={editing} onCancel={() => setEditing(null)}
        onSaved={(saved) => {
          setNotice(editing ? `Prenda actualizada: ${saved.name}` : `Prenda publicada: ${saved.name}`);
          setEditing(null);
          setRevision((current) => current + 1);
        }} />
      <div className="owner-product-list">
        <h2>Mis prendas</h2>
        <p>Retirar oculta la prenda del catálogo. Puedes volver a publicarla después.</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        {loading && <p>Cargando prendas…</p>}
        {!loading && products.length === 0 && !error && <p>Aún no hay prendas. Publica la primera arriba.</p>}
        {products.map((product) => (
          <article className="owner-product-row" key={product.id} aria-label={`Administrar ${product.name}`}>
            <img src={resolveMediaUrl(product.image_url)} alt={product.name} />
            <div className="owner-product-details">
              <h3>{product.name}</h3><span>{product.category} · {product.is_archived ? "Retirada" : "Publicada"}</span>
              <p className="description">{product.description}</p>
            </div>
            <div className="owner-product-actions">
              <button type="button" className="ghost-button" disabled={busy !== null} onClick={() => { setEditing(product); setNotice(""); }}>Editar</button>
              <button type="button" className="ghost-button" disabled={busy !== null} onClick={() => changeVisibility(product)}>
                {busy === product.id ? "Guardando…" : product.is_archived ? "Volver a publicar" : "Retirar"}
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function CatalogUploadPanel({ product, onSaved, onCancel }: {
  product: Product | null;
  onSaved: (product: Product) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(product?.name ?? "");
  const [category, setCategory] = useState<CatalogCategory>((product?.category as CatalogCategory) ?? "Mujer");
  const [description, setDescription] = useState(product?.description ?? "");
  const [imageDataUrl, setImageDataUrl] = useState("");
  const [fileInputKey, setFileInputKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [readingImage, setReadingImage] = useState(false);
  const [error, setError] = useState("");

  async function chooseImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setImageDataUrl("");
    setError("");
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Elige una imagen JPG, PNG o WebP.");
      return;
    }
    if (file.size > 8_000_000) {
      setError("Elige una imagen de menos de 8 MB.");
      return;
    }
    setReadingImage(true);
    try {
      setImageDataUrl(await readFileAsDataUrl(file));
    } catch {
      setError("No se pudo leer la foto. Inténtalo de nuevo.");
    } finally {
      setReadingImage(false);
    }
  }

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!imageDataUrl && !product) {
      setError("Elige una foto de la prenda.");
      return;
    }
    setSaving(true);
    try {
      const details = { name: name.trim(), category, description: description.trim() };
      const saved = product
        ? await updateCatalogProduct(product.id, { ...details, image_data_url: imageDataUrl || undefined })
        : await createCatalogProduct({ ...details, image_data_url: imageDataUrl });
      setName("");
      setDescription("");
      setImageDataUrl("");
      setFileInputKey((current) => current + 1);
      onSaved(saved);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo publicar la prenda.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="catalog-upload-panel" aria-label="Publicar una prenda">
      <div className="section-heading">
        <div><p className="eyebrow">Catálogo</p><h2>{product ? "Editar prenda" : "Publicar una prenda"}</h2></div>
      </div>
      <p>{product ? "Actualiza los datos. Puedes conservar la foto o elegir otra." : "Sube una foto y escribe la talla y el precio en la descripción."}</p>
      <form className="admin-form catalog-upload-form" onSubmit={publish}>
        <label>Nombre de la prenda
          <input aria-label="Nombre de la prenda" required maxLength={160} value={name}
            onChange={(event) => setName(event.target.value)} disabled={saving} />
        </label>
        <label>Categoría
          <select aria-label="Categoría de la prenda" value={category} disabled={saving}
            onChange={(event) => setCategory(event.target.value as CatalogCategory)}>
            {catalogCategories.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label>Descripción
          <textarea aria-label="Descripción de la prenda" required maxLength={5000} rows={5}
            placeholder={"Describe la prenda.\nTalla: mediana\nPrecio: $250 MXN"}
            value={description} onChange={(event) => setDescription(event.target.value)} disabled={saving} />
        </label>
        <label className="file-picker"><Camera aria-hidden="true" />Elegir foto
          <input key={fileInputKey} aria-label="Foto de la prenda" type="file" required={!imageDataUrl && !product}
            accept="image/jpeg,image/png,image/webp" onChange={chooseImage} disabled={saving || readingImage} />
        </label>
        {(imageDataUrl || product?.image_url) && <img className="catalog-upload-preview" src={imageDataUrl || resolveMediaUrl(product?.image_url ?? "")} alt="Vista previa de la prenda" />}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="checkout-button" type="submit" disabled={saving || readingImage}>
          <Save aria-hidden="true" />{saving ? "Guardando…" : readingImage ? "Leyendo foto…" : product ? "Guardar cambios" : "Publicar prenda"}
        </button>
        {product && <button type="button" className="ghost-button" disabled={saving} onClick={onCancel}>Cancelar edición</button>}
      </form>
    </section>
  );
}

function ModelShotPanel() {
  const [inventory, setInventory] = useState<ProductInventory[]>([]);
  const [shots, setShots] = useState<ModelShot[]>([]);
  const [productId, setProductId] = useState(0);
  const [sourceImageUrl, setSourceImageUrl] = useState("");
  const [sourceImageDataUrl, setSourceImageDataUrl] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetchProductInventory().then((items) => {
      setInventory(items);
      setProductId((current) => current || items[0]?.id || 0);
    });
    fetchModelShots().then(setShots);
  }, []);

  const selectedProduct = inventory.find((item) => item.id === productId);
  const qualityProfile = selectedProduct?.quality_profile;
  const sourcePreview = sourceImageDataUrl ?? (sourceImageUrl || selectedProduct?.image_url || "");

  async function handleShotImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Elige una imagen JPG, PNG o WebP.");
      return;
    }
    if (file.size > 8_000_000) {
      setError("Elige una imagen de menos de 8 MB.");
      return;
    }

    setError("");
    setMessage("");
    setSourceImageDataUrl(await readFileAsDataUrl(file));
  }

  async function handleGenerateShot(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProduct) {
      setError("Primero elige una prenda.");
      return;
    }

    setGenerating(true);
    setError("");
    setMessage("");

    try {
      const generatedShot = await createModelShot({
        product_id: selectedProduct.id,
        source_image_url: sourceImageUrl || selectedProduct.image_url,
        source_image_data_url: sourceImageDataUrl ?? undefined
      });
      setShots((current) => [generatedShot, ...current]);
      setSourceImageDataUrl(null);
      setSourceImageUrl("");
      setMessage(`Foto lista: ${generatedShot.product_name}`);
    } catch (shotError) {
      setError(shotError instanceof Error ? shotError.message : "No se pudo generar la foto.");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <section className="model-shot-panel" aria-label="Generador de fotos con modelo">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Fotos con IA</p>
          <h2>Fotos con modelo</h2>
        </div>
        {qualityProfile && <span className={`quality-badge ${qualityProfile.quality_tier}`}>{qualityLabel(qualityProfile.quality_tier)}</span>}
      </div>

      <div className="model-shot-grid">
        <form className="admin-form model-shot-form" onSubmit={handleGenerateShot}>
          <label>
            Prenda
            <select
              aria-label="Prenda para la foto con modelo"
              onChange={(event) => setProductId(Number(event.target.value))}
              required
              value={productId}
            >
              {inventory.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} - {item.total_stock} en existencia
                </option>
              ))}
            </select>
          </label>

          <div className="stock-card">
            <span>Existencias</span>
            <strong>{selectedProduct?.total_stock ?? 0}</strong>
            <span>Calidad</span>
            <strong>{qualityProfile ? qualityLabel(qualityProfile.quality_tier) : "Pendiente"}</strong>
          </div>

          <label>
            Enlace de la foto de la prenda
            <input
              aria-label="Enlace de la foto de la prenda"
              onChange={(event) => {
                setSourceImageUrl(event.target.value);
                setSourceImageDataUrl(null);
                setMessage("");
                setError("");
              }}
              placeholder={selectedProduct?.image_url}
              value={sourceImageUrl}
            />
          </label>

          <label className="file-picker">
            <Camera aria-hidden="true" />
            Subir foto de la prenda
            <input
              accept="image/jpeg,image/png,image/webp"
              aria-label="Subir foto de la prenda"
              onChange={handleShotImageChange}
              type="file"
            />
          </label>

          {qualityProfile && <p className="quality-notes">{qualityProfile.notes}</p>}
          {error && <p className="form-error">{error}</p>}
          {message && <p className="form-success">{message}</p>}

          <button className="checkout-button" disabled={generating || !selectedProduct} type="submit">
            <WandSparkles aria-hidden="true" />
            {generating ? "Generando…" : "Generar foto con modelo"}
          </button>
        </form>

        <div className="model-shot-preview" aria-label="Vista previa de la foto con modelo">
          <div>
            <p className="eyebrow">Original</p>
            {sourcePreview ? <img alt="Prenda original" src={resolveMediaUrl(sourcePreview)} /> : <div className="blank-preview" />}
          </div>
          <div>
            <p className="eyebrow">Generada</p>
            {shots[0] ? (
              <img alt={shots[0].product_name} src={resolveMediaUrl(shots[0].generated_image_url)} />
            ) : selectedProduct ? (
              <img alt={selectedProduct.name} src={resolveMediaUrl(selectedProduct.image_url)} />
            ) : (
              <div className="blank-preview" />
            )}
          </div>
        </div>
      </div>

      {shots.length > 0 && (
        <div className="model-shot-history" aria-label="Fotos con modelo generadas">
          {shots.slice(0, 4).map((shot) => (
            <article key={shot.id}>
              <img alt={shot.product_name} src={resolveMediaUrl(shot.generated_image_url)} />
              <div>
                <strong>{shot.product_name}</strong>
                <span>{shot.stock_quantity} en existencia</span>
                <span>{qualityLabel(shot.quality_tier)}</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function ProductCard({ product }: { product: Product }) {
  return (
    <article className={product.is_featured ? "product-card featured" : "product-card"}>
      <div className="product-image">
        <img alt={product.name} src={resolveMediaUrl(product.image_url)} />
      </div>
      <div className="product-body">
        <h3>{product.name}</h3>
        <p className="description">{product.description}</p>
      </div>
    </article>
  );
}

function toProfilePayload(profile: StoreProfile): StoreProfileUpdatePayload {
  return {
    business_name: profile.business_name,
    tagline: profile.tagline,
    contact_name: profile.contact_name,
    email: profile.email,
    city: profile.city,
    state: profile.state,
    facebook_url: profile.facebook_url,
    whatsapp_url: profile.whatsapp_url,
    hero_image_url: profile.hero_image_url
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("No se pudo leer el archivo de imagen."));
    reader.readAsDataURL(file);
  });
}

function qualityLabel(tier: string): string {
  return tier === "premium" ? "Alta calidad" : tier === "balanced" ? "Calidad equilibrada" : "Vista previa rápida";
}

function contactLink(value: string, service: "facebook" | "whatsapp"): string | undefined {
  try {
    const url = new URL(value);
    const hosts = service === "facebook"
      ? ["facebook.com", "www.facebook.com", "m.facebook.com", "fb.com", "www.fb.com"]
      : ["wa.me", "api.whatsapp.com"];
    return url.protocol === "https:" && hosts.includes(url.hostname) && !url.username && !url.password
      ? url.href : undefined;
  } catch {
    return undefined;
  }
}
