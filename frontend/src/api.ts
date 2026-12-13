import type {
  CatalogProductPayload,
  CatalogProductUpdatePayload,
  CheckoutPayload,
  ModelShot,
  ModelShotPayload,
  OrderReceipt,
  Product,
  ProductFilters,
  ProductInventory,
  StoreProfile,
  StoreProfileUpdatePayload
} from "./types";

export const catalogCategories = ["Mujer", "Hombre", "Niños"] as const;

export async function fetchOwnerProducts(): Promise<Product[]> {
  const response = await fetch(`${API_BASE_URL}/admin/products`);
  if (!response.ok) throw new Error("No se pudieron cargar las prendas. Recarga la página para iniciar sesión de nuevo.");
  return (await response.json()) as Product[];
}

export async function updateCatalogProduct(id: number, payload: CatalogProductUpdatePayload): Promise<Product> {
  const response = await fetch(`${API_BASE_URL}/admin/products/${id}`, {
    method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
  });
  if (!response.ok) throw new Error("No se pudo guardar la prenda. Revisa los datos e inténtalo de nuevo.");
  return (await response.json()) as Product;
}

export async function setProductArchived(id: number, isArchived: boolean): Promise<Product> {
  const response = await fetch(`${API_BASE_URL}/admin/products/${id}`, {
    method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ is_archived: isArchived })
  });
  if (!response.ok) throw new Error("No se pudo cambiar la publicación de la prenda. Inténtalo de nuevo.");
  return (await response.json()) as Product;
}

export async function createCatalogProduct(payload: CatalogProductPayload): Promise<Product> {
  const response = await fetch(`${API_BASE_URL}/admin/products`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    throw new Error(response.status === 413
      ? "La foto es demasiado grande. Elige una de menos de 8 MB."
      : "No se pudo publicar la prenda. Revisa los datos e inténtalo de nuevo.");
  }
  return (await response.json()) as Product;
}

const fallbackProducts: Product[] = [
  {
    id: 1,
    slug: "linen-wrap-blouse",
    name: "Blusa cruzada de lino",
    category: "Mujer",
    description: "Blusa cruzada de lino fresco, con lazo en la cintura y una caída elegante.",
    price_cents: 6400,
    image_url: "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=900&q=80",
    is_featured: true,
    total_stock: 22,
    available_sizes: ["XS", "S", "M", "L"],
    available_colors: ["Ivory", "Sage"],
    variants: [
      { id: 1, size: "XS", color: "Ivory", stock_quantity: 5 },
      { id: 2, size: "S", color: "Ivory", stock_quantity: 8 },
      { id: 3, size: "M", color: "Sage", stock_quantity: 6 },
      { id: 4, size: "L", color: "Sage", stock_quantity: 3 }
    ]
  },
  {
    id: 2,
    slug: "weekend-denim-jacket",
    name: "Chamarra de mezclilla",
    category: "Mujer",
    description: "Chamarra de mezclilla de grosor medio, con bolsillos amplios y un corte cómodo de inspiración vintage.",
    price_cents: 9800,
    image_url: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=900&q=80",
    is_featured: true,
    total_stock: 19,
    available_sizes: ["S", "M", "L"],
    available_colors: ["Washed Blue", "Dark Indigo"],
    variants: [
      { id: 5, size: "S", color: "Washed Blue", stock_quantity: 6 },
      { id: 6, size: "M", color: "Washed Blue", stock_quantity: 9 },
      { id: 7, size: "L", color: "Dark Indigo", stock_quantity: 4 }
    ]
  },
  {
    id: 3,
    slug: "soft-rib-knit-set",
    name: "Conjunto de tejido acanalado",
    category: "Mujer",
    description: "Conjunto de top sin mangas y pantalón amplio de tejido acanalado, ideal para viajar o salir.",
    price_cents: 11800,
    image_url: "https://images.unsplash.com/photo-1485230895905-ec40ba36b9bc?auto=format&fit=crop&w=900&q=80",
    is_featured: true,
    total_stock: 17,
    available_sizes: ["S", "M", "L", "XL"],
    available_colors: ["Oat", "Charcoal"],
    variants: [
      { id: 8, size: "S", color: "Oat", stock_quantity: 4 },
      { id: 9, size: "M", color: "Oat", stock_quantity: 7 },
      { id: 10, size: "L", color: "Charcoal", stock_quantity: 4 },
      { id: 11, size: "XL", color: "Charcoal", stock_quantity: 2 }
    ]
  },
  {
    id: 4,
    slug: "market-day-midi-dress",
    name: "Vestido midi estampado",
    category: "Mujer",
    description: "Vestido midi estampado, con escote cuadrado y bolsillos laterales.",
    price_cents: 8600,
    image_url: "https://images.unsplash.com/photo-1496747611176-843222e1e57c?auto=format&fit=crop&w=900&q=80",
    is_featured: false,
    total_stock: 16,
    available_sizes: ["XS", "S", "M", "L"],
    available_colors: ["Floral Navy", "Floral Clay"],
    variants: [
      { id: 12, size: "XS", color: "Floral Navy", stock_quantity: 3 },
      { id: 13, size: "S", color: "Floral Navy", stock_quantity: 5 },
      { id: 14, size: "M", color: "Floral Clay", stock_quantity: 6 },
      { id: 15, size: "L", color: "Floral Clay", stock_quantity: 2 }
    ]
  },
  {
    id: 5,
    slug: "tailored-work-trouser",
    name: "Pantalón de vestir",
    category: "Mujer",
    description: "Pantalón de vestir elástico, con frente liso y pierna ajustada para mayor comodidad durante el día.",
    price_cents: 7400,
    image_url: "https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=900&q=80",
    is_featured: false,
    total_stock: 24,
    available_sizes: ["S", "M", "L", "XL"],
    available_colors: ["Black", "Camel"],
    variants: [
      { id: 16, size: "S", color: "Black", stock_quantity: 8 },
      { id: 17, size: "M", color: "Black", stock_quantity: 8 },
      { id: 18, size: "L", color: "Camel", stock_quantity: 5 },
      { id: 19, size: "XL", color: "Camel", stock_quantity: 3 }
    ]
  },
  {
    id: 6,
    slug: "cozy-longline-cardigan",
    name: "Cárdigan largo",
    category: "Hombre",
    description: "Cárdigan de tejido con textura, ideal para combinar con vestidos, camisetas y tops.",
    price_cents: 7800,
    image_url: "https://images.unsplash.com/photo-1520975954732-35dd22299614?auto=format&fit=crop&w=900&q=80",
    is_featured: false,
    total_stock: 18,
    available_sizes: ["S", "M", "L", "XL"],
    available_colors: ["Heather Gray", "Forest"],
    variants: [
      { id: 20, size: "S", color: "Heather Gray", stock_quantity: 6 },
      { id: 21, size: "M", color: "Heather Gray", stock_quantity: 6 },
      { id: 22, size: "L", color: "Forest", stock_quantity: 4 },
      { id: 23, size: "XL", color: "Forest", stock_quantity: 2 }
    ]
  }
];

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "/api";

export const defaultStoreProfile: StoreProfile = {
  id: 1,
  business_name: "Luna & Rose Boutique",
  tagline: "Prendas seleccionadas con cariño para tu día a día.",
  contact_name: "María",
  email: "hello@momsclothingbiz.com",
  phone: "",
  city: "",
  state: "",
  facebook_url: "",
  whatsapp_url: "",
  hero_image_url: "https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=1800&q=80",
  updated_at: "Sin guardar"
};

export async function fetchProducts(filters: ProductFilters): Promise<Product[]> {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value) {
      params.set(key, value);
    }
  });

  try {
    const response = await fetch(`${API_BASE_URL}/products?${params.toString()}`);
    if (!response.ok) {
      throw new Error("No se pudieron cargar las prendas.");
    }
    const products = (await response.json()) as Product[];
    return products.map((product) => ({
      ...product,
      variants: fallbackProducts.find((fallback) => fallback.id === product.id)?.variants ?? product.variants
    }));
  } catch {
    if (import.meta.env.PROD) throw new Error("No se pudo cargar el catálogo.");
    return filterFallbackProducts(filters);
  }
}

export async function fetchFilters(): Promise<{ categories: string[]; sizes: string[] }> {
  try {
    const response = await fetch(`${API_BASE_URL}/filters`);
    if (!response.ok) {
      throw new Error("No se pudieron cargar las categorías.");
    }
    return (await response.json()) as { categories: string[]; sizes: string[] };
  } catch {
    return {
      categories: [...new Set(fallbackProducts.map((product) => product.category))].sort(),
      sizes: ["XS", "S", "M", "L", "XL"]
    };
  }
}

export async function fetchStoreProfile(admin = false): Promise<StoreProfile> {
  try {
    const response = await fetch(`${API_BASE_URL}/${admin ? "admin/" : ""}store-profile`);
    if (!response.ok) {
      throw new Error("No se pudo cargar el perfil.");
    }
    const profile = (await response.json()) as Partial<StoreProfile>;
    return {
      ...defaultStoreProfile,
      ...profile,
      contact_name: profile.contact_name ?? "",
      email: profile.email ?? "",
      phone: profile.phone ?? ""
    };
  } catch {
    if (admin) throw new Error("No se pudo cargar el perfil guardado. Inténtalo de nuevo antes de editarlo.");
    return defaultStoreProfile;
  }
}

export async function updateStoreProfile(payload: StoreProfileUpdatePayload): Promise<StoreProfile> {
  const response = await fetch(`${API_BASE_URL}/admin/store-profile`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    throw new Error("No se pudo guardar el perfil. Revisa los datos e inténtalo de nuevo.");
  }

  return (await response.json()) as StoreProfile;
}

export async function fetchProductInventory(): Promise<ProductInventory[]> {
  try {
    const response = await fetch(`${API_BASE_URL}/admin/products/inventory`);
    if (!response.ok) {
      throw new Error("No se pudo cargar el inventario.");
    }
    return (await response.json()) as ProductInventory[];
  } catch {
    return fallbackProducts.map((product) => {
      const qualityProfile =
        product.total_stock >= 20
          ? {
              quality_tier: "premium" as const,
              quality_label: "Foto de catálogo de alta calidad",
              generation_mode: "product-to-model-quality",
              notes: "Para prendas con más existencias, se utiliza una imagen de alta calidad."
            }
          : product.total_stock >= 10
            ? {
                quality_tier: "balanced" as const,
                quality_label: "Foto de catálogo de calidad equilibrada",
                generation_mode: "product-to-model-balanced",
                notes: "Para prendas con existencias moderadas, se utiliza una imagen de calidad equilibrada."
              }
            : {
                quality_tier: "draft" as const,
                quality_label: "Vista previa rápida",
                generation_mode: "product-to-model-fast",
                notes: "Para prendas con pocas existencias, se utiliza una vista previa rápida."
              };
      return {
        id: product.id,
        slug: product.slug,
        name: product.name,
        category: product.category,
        image_url: product.image_url,
        price_cents: product.price_cents,
        total_stock: product.total_stock,
        quality_profile: qualityProfile
      };
    });
  }
}

export async function fetchModelShots(): Promise<ModelShot[]> {
  try {
    const response = await fetch(`${API_BASE_URL}/admin/model-shots`);
    if (!response.ok) {
      throw new Error("No se pudieron cargar las fotos con modelo.");
    }
    return (await response.json()) as ModelShot[];
  } catch {
    return [];
  }
}

export async function createModelShot(payload: ModelShotPayload): Promise<ModelShot> {
  const response = await fetch(`${API_BASE_URL}/admin/model-shots`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    throw new Error("No se pudo generar la foto. Inténtalo de nuevo.");
  }

  return (await response.json()) as ModelShot;
}

export function resolveMediaUrl(url: string): string {
  if (!url.startsWith("/uploads")) {
    return url;
  }

  if (API_BASE_URL.startsWith("http")) {
    return new URL(url, API_BASE_URL.replace(/\/api\/?$/, "")).toString();
  }

  return url;
}

export async function submitOrder(payload: CheckoutPayload): Promise<OrderReceipt> {
  const response = await fetch(`${API_BASE_URL}/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const problem = (await response.json().catch(() => undefined)) as { detail?: string } | undefined;
    throw new Error(problem?.detail ?? "No se pudo completar el pedido.");
  }

  return (await response.json()) as OrderReceipt;
}

export function formatMoney(cents: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "USD"
  }).format(cents / 100);
}

function filterFallbackProducts(filters: ProductFilters): Product[] {
  return fallbackProducts.filter((product) => {
    const matchesCategory = !filters.category || product.category === filters.category;
    const matchesSize = !filters.size || product.available_sizes.includes(filters.size);
    const search = filters.q?.trim().toLowerCase();
    const matchesSearch =
      !search ||
      product.name.toLowerCase().includes(search) ||
      product.description.toLowerCase().includes(search);

    return matchesCategory && matchesSize && matchesSearch;
  });
}
