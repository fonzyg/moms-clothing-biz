import { ChangeEvent, CSSProperties, FormEvent, useEffect, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import {
  Camera,
  MessageCircle,
  Save,
  Search,
  SlidersHorizontal,
  WandSparkles,
  X
} from "lucide-react";
import {
  createModelShot,
  defaultStoreProfile,
  fetchFilters,
  fetchModelShots,
  fetchProductInventory,
  fetchProducts,
  fetchStoreProfile,
  resolveMediaUrl,
  updateStoreProfile
} from "./api";
import type {
  ModelShot,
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
  const [categories, setCategories] = useState<string[]>([]);
  const [filters, setFilters] = useState<FilterState>(initialFilters);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStoreProfile(isAdmin).then((payload) => {
      setProfile(payload);
      setProfileForm(toProfilePayload(payload));
    });
  }, [isAdmin]);

  useEffect(() => {
    fetchFilters().then((payload) => {
      setCategories(payload.categories);
    });
  }, []);

  useEffect(() => {
    setLoading(true);
    const timer = window.setTimeout(() => {
      fetchProducts({
        category: filters.category || undefined,
        q: filters.q || undefined
      })
        .then(setProducts)
        .finally(() => setLoading(false));
    }, 150);

    return () => window.clearTimeout(timer);
  }, [filters]);

  const heroStyle: CSSProperties = {
    backgroundImage: `linear-gradient(90deg, rgba(248, 250, 247, 0.94), rgba(248, 250, 247, 0.72)), url("${resolveMediaUrl(
      profile.hero_image_url
    )}")`
  };

  return (
    <main>
      {isAdmin && <nav className="view-tabs"><a href="/">Back to the catalog</a></nav>}

      <header className="shop-header" style={heroStyle}>
        <div>
          <p className="eyebrow">{profile.city}, {profile.state}</p>
          <h1>{profile.business_name}</h1>
          <p className="intro">{profile.tagline}</p>
        </div>
      </header>

      {!isAdmin ? (
        <>
          <ContactStrip />
          <section className="toolbar" aria-label="Store filters">
            <label className="search-field">
              <Search aria-hidden="true" />
              <input
                value={filters.q}
                onChange={(event) => setFilters((current) => ({ ...current, q: event.target.value }))}
                placeholder="Search denim, dress, cardigan"
                type="search"
              />
            </label>

            <label>
              <SlidersHorizontal aria-hidden="true" />
              <select
                value={filters.category}
                onChange={(event) => setFilters((current) => ({ ...current, category: event.target.value }))}
                aria-label="Filter by category"
              >
                <option value="">All categories</option>
                {categories.map((category) => (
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
                  <p className="eyebrow">Available now</p>
                  <h2>{products.length} pieces</h2>
                </div>
                {(filters.category || filters.q) && (
                  <button className="ghost-button" onClick={() => setFilters(initialFilters)} type="button">
                    <X aria-hidden="true" />
                    Clear
                  </button>
                )}
              </div>

              {loading ? (
                <div className="loading-grid" aria-label="Loading products">
                  {Array.from({ length: 6 }).map((_, index) => (
                    <div className="skeleton-card" key={index} />
                  ))}
                </div>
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
        <AdminDashboard
          form={profileForm}
          profile={profile}
          setForm={setProfileForm}
          onSaved={(savedProfile) => {
            setProfile(savedProfile);
            setProfileForm(toProfilePayload(savedProfile));
          }}
        />
      )}
    </main>
  );
}

function ContactStrip() {
  const shareLink = (import.meta.env.VITE_WHATSAPP_URL ?? "").trim();
  const number = (import.meta.env.VITE_WHATSAPP_NUMBER ?? "").replace(/[\s()+-]/g, "");
  let whatsappUrl = /^[1-9]\d{7,14}$/.test(number)
    ? `https://wa.me/${number}?text=${encodeURIComponent("Hi! I'm interested in a piece from Luna & Rose Boutique.")}`
    : undefined;
  if (shareLink) {
    try {
      const url = new URL(shareLink);
      whatsappUrl = url.protocol === "https:" && ["wa.me", "api.whatsapp.com"].includes(url.hostname)
        && !url.username && !url.password ? url.href : undefined;
    } catch {
      whatsappUrl = undefined;
    }
  }
  if (!whatsappUrl) return null;

  return (
    <section className="contact-strip" aria-label="Store contact information">
      <p>See something you like? Contact us on WhatsApp to ask about it.</p>
      {whatsappUrl && (
        <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
          <MessageCircle aria-hidden="true" />
          Contact us on WhatsApp
        </a>
      )}
    </section>
  );
}

function AdminDashboard({
  form,
  profile,
  setForm,
  onSaved
}: {
  form: StoreProfileUpdatePayload;
  profile: StoreProfile;
  setForm: Dispatch<SetStateAction<StoreProfileUpdatePayload>>;
  onSaved: (profile: StoreProfile) => void;
}) {
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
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
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > 8_000_000) {
      setError("Choose an image smaller than 8 MB.");
      return;
    }

    setError("");
    setImageDataUrl(await readFileAsDataUrl(file));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
      setMessage(`Saved ${savedProfile.business_name}`);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Profile update failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="admin-dashboard" aria-label="Admin dashboard">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Admin demo</p>
          <h2>Store Profile</h2>
        </div>
        <span className="updated-at">Updated {profile.updated_at}</span>
      </div>

      <ModelShotPanel />

      <div className="admin-layout">
        <form className="admin-form" onSubmit={handleSubmit}>
          <label>
            Business name
            <input
              aria-label="Business name"
              onChange={(event) => updateField("business_name", event.target.value)}
              required
              value={form.business_name}
            />
          </label>
          <label>
            Tagline
            <textarea
              aria-label="Tagline"
              onChange={(event) => updateField("tagline", event.target.value)}
              required
              rows={3}
              value={form.tagline}
            />
          </label>
          <label>
            Contact name
            <input
              aria-label="Contact name"
              onChange={(event) => updateField("contact_name", event.target.value)}
              required
              value={form.contact_name}
            />
          </label>
          <div className="admin-form-row">
            <label>
              Email
              <input
                aria-label="Profile email"
                onChange={(event) => updateField("email", event.target.value)}
                required
                type="email"
                value={form.email}
              />
            </label>
            <label>
              Phone
              <input
                aria-label="Profile phone"
                onChange={(event) => updateField("phone", event.target.value)}
                required
                value={form.phone}
              />
            </label>
          </div>
          <div className="admin-form-row">
            <label>
              City
              <input
                aria-label="Profile city"
                onChange={(event) => updateField("city", event.target.value)}
                required
                value={form.city}
              />
            </label>
            <label>
              State
              <input
                aria-label="Profile state"
                onChange={(event) => updateField("state", event.target.value)}
                required
                value={form.state}
              />
            </label>
          </div>
          <label>
            Instagram
            <input
              aria-label="Instagram"
              onChange={(event) => updateField("instagram_url", event.target.value)}
              required
              type="url"
              value={form.instagram_url}
            />
          </label>
          <label>
            Photo URL
            <input
              aria-label="Photo URL"
              onChange={(event) => updateField("hero_image_url", event.target.value)}
              required
              value={form.hero_image_url}
            />
          </label>
          <label className="file-picker">
            <Camera aria-hidden="true" />
            Upload picture
            <input accept="image/jpeg,image/png,image/webp" aria-label="Upload picture" onChange={handleImageChange} type="file" />
          </label>

          {error && <p className="form-error">{error}</p>}
          {message && <p className="form-success">{message}</p>}

          <button className="checkout-button" disabled={saving} type="submit">
            <Save aria-hidden="true" />
            {saving ? "Saving" : "Save profile"}
          </button>
        </form>

        <aside className="profile-preview" aria-label="Store profile preview">
          <img alt={form.business_name} src={previewUrl} />
          <div>
            <p className="eyebrow">Live preview</p>
            <h3>{form.business_name}</h3>
            <p>{form.tagline}</p>
            <span>{form.contact_name}</span>
            <span>{form.phone}</span>
            <span>{form.email}</span>
          </div>
        </aside>
      </div>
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
      setError("Choose a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > 8_000_000) {
      setError("Choose an image smaller than 8 MB.");
      return;
    }

    setError("");
    setMessage("");
    setSourceImageDataUrl(await readFileAsDataUrl(file));
  }

  async function handleGenerateShot(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProduct) {
      setError("Choose a product first.");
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
      setMessage(`${generatedShot.quality_label} ready for ${generatedShot.product_name}`);
    } catch (shotError) {
      setError(shotError instanceof Error ? shotError.message : "Model shot generation failed");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <section className="model-shot-panel" aria-label="AI model shot generator">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Stock-aware AI</p>
          <h2>Model Shots</h2>
        </div>
        {qualityProfile && <span className={`quality-badge ${qualityProfile.quality_tier}`}>{qualityProfile.quality_label}</span>}
      </div>

      <div className="model-shot-grid">
        <form className="admin-form model-shot-form" onSubmit={handleGenerateShot}>
          <label>
            Product
            <select
              aria-label="Product for model shot"
              onChange={(event) => setProductId(Number(event.target.value))}
              required
              value={productId}
            >
              {inventory.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} - {item.total_stock} in stock
                </option>
              ))}
            </select>
          </label>

          <div className="stock-card">
            <span>Stock</span>
            <strong>{selectedProduct?.total_stock ?? 0}</strong>
            <span>Mode</span>
            <strong>{qualityProfile?.generation_mode ?? "pending"}</strong>
          </div>

          <label>
            Clothing photo URL
            <input
              aria-label="Clothing photo URL"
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
            Upload clothing photo
            <input
              accept="image/jpeg,image/png,image/webp"
              aria-label="Upload clothing photo"
              onChange={handleShotImageChange}
              type="file"
            />
          </label>

          {qualityProfile && <p className="quality-notes">{qualityProfile.notes}</p>}
          {error && <p className="form-error">{error}</p>}
          {message && <p className="form-success">{message}</p>}

          <button className="checkout-button" disabled={generating || !selectedProduct} type="submit">
            <WandSparkles aria-hidden="true" />
            {generating ? "Generating" : "Generate model shot"}
          </button>
        </form>

        <div className="model-shot-preview" aria-label="Model shot preview">
          <div>
            <p className="eyebrow">Source</p>
            {sourcePreview ? <img alt="Source clothing" src={resolveMediaUrl(sourcePreview)} /> : <div className="blank-preview" />}
          </div>
          <div>
            <p className="eyebrow">Generated</p>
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
        <div className="model-shot-history" aria-label="Generated model shots">
          {shots.slice(0, 4).map((shot) => (
            <article key={shot.id}>
              <img alt={shot.product_name} src={resolveMediaUrl(shot.generated_image_url)} />
              <div>
                <strong>{shot.product_name}</strong>
                <span>{shot.stock_quantity} in stock</span>
                <span>{shot.quality_label}</span>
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
        <img alt={product.name} src={product.image_url} />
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
    phone: profile.phone,
    city: profile.city,
    state: profile.state,
    instagram_url: profile.instagram_url,
    hero_image_url: profile.hero_image_url
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read image file"));
    reader.readAsDataURL(file);
  });
}
