import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";
import { defaultStoreProfile } from "../api";

beforeEach(() => {
  window.history.replaceState({}, "", "/");
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.reject(new Error("API unavailable")))
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

test("renders fallback catalog when the API is offline", async () => {
  render(<App />);

  expect(await screen.findByText("Blusa cruzada de lino")).toBeInTheDocument();
  expect(screen.getByText("Chamarra de mezclilla")).toBeInTheDocument();
  expect(screen.queryByText(/Salt Lake City/)).not.toBeInTheDocument();
  expect(screen.getByRole("option", { name: "Niños" })).toBeInTheDocument();
});

test("production does not show sample inventory when the API is unavailable", async () => {
  vi.stubEnv("PROD", true);
  render(<App />);
  expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos cargar el catálogo");
  expect(screen.queryByText("Blusa cruzada de lino")).not.toBeInTheDocument();
});

test("failed owner profile load blocks saving defaults and can recover by retrying", async () => {
  const user = userEvent.setup();
  let profileAvailable = false;
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    if (String(input).includes("/store-profile")) {
      if (!profileAvailable) return new Response("Unavailable", { status: 503 });
      return jsonResponse({ ...defaultStoreProfile, business_name: "Perfil real guardado" });
    }
    return jsonResponse([]);
  });
  vi.stubGlobal("fetch", fetchMock);
  window.history.replaceState({}, "", "/admin");
  render(<App />);
  expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo cargar el perfil guardado");
  expect(screen.getByLabelText("Nombre del negocio")).toBeDisabled();
  const saveButton = screen.getByRole("button", { name: "Guardar perfil" });
  expect(saveButton).toBeDisabled();
  await user.click(saveButton);
  expect(fetchMock).not.toHaveBeenCalledWith("/api/admin/store-profile", expect.objectContaining({ method: "PUT" }));
  profileAvailable = true;
  await user.click(screen.getByRole("button", { name: "Reintentar cargar perfil" }));
  await waitFor(() => expect(screen.getByLabelText("Nombre del negocio")).toHaveValue("Perfil real guardado"));
  expect(saveButton).toBeEnabled();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("an older catalog response cannot replace a newer category selection", async () => {
  const user = userEvent.setup();
  let resolveInitial: ((response: Response) => void) | undefined;
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/products?")) {
      if (url.includes("category=Hombre")) return jsonResponse([{ id: 91, name: "Resultado actual", category: "Hombre", description: "Actual", image_url: "/uploads/actual.png" }]);
      return new Promise<Response>((resolve) => { resolveInitial = resolve; });
    }
    return jsonResponse(defaultStoreProfile);
  });
  vi.stubGlobal("fetch", fetchMock);
  render(<App />);
  await waitFor(() => expect(resolveInitial).toBeDefined());
  await user.selectOptions(screen.getByLabelText("Filtrar por categoría"), "Hombre");
  expect(await screen.findByText("Resultado actual")).toBeInTheDocument();
  await act(async () => {
    resolveInitial!(jsonResponse([{ id: 92, name: "Resultado viejo", category: "Mujer", description: "Viejo", image_url: "/uploads/viejo.png" }]));
  });
  expect(screen.getByText("Resultado actual")).toBeInTheDocument();
  expect(screen.queryByText("Resultado viejo")).not.toBeInTheDocument();
});

test("cover reading blocks saving and a file read failure is handled visibly", async () => {
  const user = userEvent.setup();
  const readerSpy = vi.spyOn(FileReader.prototype, "readAsDataURL").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) =>
    jsonResponse(String(input).includes("/store-profile") ? defaultStoreProfile : [])
  ));
  window.history.replaceState({}, "", "/admin");
  render(<App />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Guardar perfil" })).toBeEnabled());
  await user.upload(screen.getByLabelText("Subir foto de portada"), new File(["photo"], "cover.png", { type: "image/png" }));
  expect(screen.getByRole("button", { name: "Leyendo portada…" })).toBeDisabled();
  await act(async () => { (readerSpy.mock.contexts[0] as FileReader).dispatchEvent(new ProgressEvent("error")); });
  expect(screen.getByRole("alert")).toHaveTextContent("No se pudo leer la foto de portada");
  expect(screen.getByRole("button", { name: "Guardar perfil" })).toBeEnabled();
  readerSpy.mockRestore();
});

test("publishes an uploaded photo with its category and freeform description", async () => {
  const user = userEvent.setup();
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input) === "/api/admin/products" && init?.method === "POST") {
      const body = JSON.parse(String(init.body));
      return jsonResponse({ id: 7, ...body, image_url: "/uploads/catalogo.png" });
    }
    throw new Error("API unavailable");
  });
  vi.stubGlobal("fetch", fetchMock);
  window.history.replaceState({}, "", "/admin");
  render(<App />);
  await user.type(screen.getByLabelText("Nombre de la prenda"), "Playera infantil");
  await user.selectOptions(screen.getByLabelText("Categoría de la prenda"), "Niños");
  await user.type(screen.getByLabelText("Descripción de la prenda"), "Talla: 6\nPrecio: $150 MXN");
  await user.upload(screen.getByLabelText("Foto de la prenda"), new File(["photo"], "playera.png", { type: "image/png" }));
  expect(await screen.findByAltText("Vista previa de la prenda")).toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole("button", { name: "Publicar prenda" })).toBeEnabled());
  expect(screen.getByLabelText("Foto de la prenda")).toBeValid();
  await user.click(screen.getByRole("button", { name: "Publicar prenda" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Prenda publicada: Playera infantil");
  const publishCall = fetchMock.mock.calls.find(([url, init]) => String(url) === "/api/admin/products" && init?.method === "POST");
  expect(JSON.parse(String(publishCall?.[1]?.body))).toEqual({
    name: "Playera infantil", category: "Niños", description: "Talla: 6\nPrecio: $150 MXN",
    image_data_url: expect.stringMatching(/^data:image\/png;base64,/)
  });
});

test("owner edits, removes and restores an existing product without reuploading its photo", async () => {
  const user = userEvent.setup();
  let product = {
    id: 77, slug: "prenda-prueba", name: "Prenda de prueba", category: "Mujer", description: "Original",
    image_url: "/uploads/prueba.png", price_cents: 0, is_featured: false, is_archived: false,
    total_stock: 0, available_sizes: [], available_colors: []
  };
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url === "/api/admin/products") return jsonResponse([product]);
    if (url === "/api/admin/products/77") {
      product = { ...product, ...JSON.parse(String(init?.body)) };
      return jsonResponse(product);
    }
    if (url.includes("/store-profile")) throw new Error("API unavailable");
    return jsonResponse([]);
  });
  vi.stubGlobal("fetch", fetchMock);
  window.history.replaceState({}, "", "/admin");
  render(<App />);
  await user.click(await screen.findByRole("button", { name: "Editar" }));
  await user.clear(screen.getByLabelText("Descripción de la prenda"));
  await user.type(screen.getByLabelText("Descripción de la prenda"), "Talla L\nPrecio: $200 MXN");
  await user.selectOptions(screen.getByLabelText("Categoría de la prenda"), "Hombre");
  await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Prenda actualizada"));
  expect(product.image_url).toBe("/uploads/prueba.png");
  expect(product.category).toBe("Hombre");
  expect(product.description).toBe("Talla L\nPrecio: $200 MXN");
  await user.click(await screen.findByRole("button", { name: "Retirar" }));
  await user.click(await screen.findByRole("button", { name: "Volver a publicar" }));
  expect(await screen.findByRole("button", { name: "Retirar" })).toBeInTheDocument();
  expect(product.is_archived).toBe(false);
  expect(fetchMock).toHaveBeenCalledWith("/api/admin/products/77", expect.objectContaining({ method: "PATCH", body: JSON.stringify({ is_archived: true }) }));
});

test("filters the catalog without size selectors or checkout", async () => {
  const user = userEvent.setup();
  render(<App />);

  await screen.findByText("Blusa cruzada de lino");
  await user.selectOptions(screen.getByLabelText("Filtrar por categoría"), "Hombre");

  expect(await screen.findByText("Cárdigan largo")).toBeInTheDocument();
  expect(screen.queryByText("Blusa cruzada de lino")).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Filter by size")).not.toBeInTheDocument();
  expect(screen.queryByLabelText(/Choose .* variant/)).not.toBeInTheDocument();
  expect(screen.queryByTitle("Add to bag")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Place order" })).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Shopping cart")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Admin dashboard" })).not.toBeInTheDocument();
});

test("uses description text for sizes and prices", async () => {
  const description = "Soft linen blouse.\nSize: Medium\nPrice: $25";
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
    if (String(input).includes("/products?")) {
      return jsonResponse([{
        id: 50,
        name: "Linen blouse",
        description,
        image_url: "/uploads/blouse.jpg",
        is_featured: false,
        available_colors: [],
        available_sizes: [],
        price_cents: 99999
      }]);
    }
    throw new Error("API unavailable");
  }));
  render(<App />);
  expect(await screen.findByText(description, { normalizer: (value) => value })).toBeInTheDocument();
  expect(screen.getByRole("img", { name: "Linen blouse" })).toHaveAttribute("src", "/uploads/blouse.jpg");
  expect(screen.queryByText("$999.99")).not.toBeInTheDocument();
});

test("shows saved WhatsApp and Facebook links on the public page", async () => {
  stubContactProfile({ whatsapp_url: "https://wa.me/message/TESTLINK", facebook_url: "https://www.facebook.com/lunarose" });
  render(<App />);
  expect(await screen.findByRole("link", { name: "Escríbenos por WhatsApp" }))
    .toHaveAttribute("href", "https://wa.me/message/TESTLINK");
  expect(screen.getByRole("link", { name: "Síguenos en Facebook" }))
    .toHaveAttribute("href", "https://www.facebook.com/lunarose");
});

test("hides optional contact links when blank", () => {
  render(<App />);
  expect(screen.queryByRole("link", { name: "Escríbenos por WhatsApp" })).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Síguenos en Facebook" })).not.toBeInTheDocument();
});

test("does not render untrusted contact links", async () => {
  stubContactProfile({ whatsapp_url: "https://example.com/not-whatsapp", facebook_url: "javascript:alert(1)" });
  render(<App />);
  await screen.findByText("Blusa cruzada de lino");
  expect(screen.queryByRole("link", { name: "Escríbenos por WhatsApp" })).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Síguenos en Facebook" })).not.toBeInTheDocument();
});

test("owner profile uses optional contacts and file uploads without a photo URL field", () => {
  window.history.replaceState({}, "", "/admin");
  render(<App />);
  expect(screen.getByLabelText("Facebook (opcional)")).not.toBeRequired();
  expect(screen.getByLabelText("WhatsApp (opcional)")).not.toBeRequired();
  expect(screen.getByLabelText("Subir foto de portada")).toHaveAttribute("type", "file");
  expect(screen.queryByLabelText("Instagram")).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Teléfono de contacto")).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Enlace de la foto")).not.toBeInTheDocument();
});

test("admin dashboard saves contact info changes", async () => {
  const user = userEvent.setup();
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes("/admin/store-profile") && init?.method === "PUT") {
      const body = JSON.parse(String(init.body));
      return jsonResponse({
        id: 1,
        ...body,
        updated_at: "2026-05-05 09:45:00"
      });
    }
    if (url.includes("/store-profile")) {
      return jsonResponse({
        id: 1,
        business_name: "Mom's Clothing Biz",
        tagline: "Small-batch wardrobe staples picked with care.",
        contact_name: "Maria Owner",
        email: "hello@momsclothingbiz.com",
        phone: "(801) 555-0148",
        city: "Salt Lake City",
        state: "UT",
        instagram_url: "https://instagram.com/momsclothingbiz",
        hero_image_url:
          "https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=1800&q=80",
        updated_at: "2026-05-05 09:00:00"
      });
    }
    if (url.includes("/filters")) {
      return jsonResponse({ categories: ["Hombre"], sizes: ["S", "M", "L"] });
    }
    return jsonResponse([]);
  });
  vi.stubGlobal("fetch", fetchMock);
  window.history.replaceState({}, "", "/admin");
  render(<App />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Guardar perfil" })).toBeEnabled());
  await user.clear(screen.getByLabelText("Nombre del negocio"));
  await user.type(screen.getByLabelText("Nombre del negocio"), "Maria's Closet");
  await user.type(screen.getByLabelText("WhatsApp (opcional)"), "https://wa.me/message/TESTLINK");
  await user.click(screen.getByRole("button", { name: "Guardar perfil" }));

  expect(await screen.findByText("Perfil guardado: Maria's Closet")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith(
    "/api/admin/store-profile",
    expect.objectContaining({ method: "PUT" })
  );
});

test("admin generates a stock-aware model shot", async () => {
  const user = userEvent.setup();
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes("/admin/model-shots") && init?.method === "POST") {
      return jsonResponse({
        id: 1,
        product_id: 5,
        product_name: "Tailored Work Trouser",
        category: "Bottoms",
        source_image_url: "https://example.com/trouser-flatlay.jpg",
        generated_image_url: "https://example.com/trouser-on-model.jpg",
        quality_tier: "premium",
        quality_label: "Premium catalog render",
        generation_mode: "product-to-model-quality",
        stock_quantity: 24,
        status: "ready",
        notes: "High inventory supports spending more generation credits on a campaign-quality image.",
        created_at: "2026-05-05 10:00:00"
      });
    }
    if (url.includes("/admin/model-shots")) {
      return jsonResponse([]);
    }
    if (url.includes("/admin/products/inventory")) {
      return jsonResponse([
        {
          id: 5,
          slug: "tailored-work-trouser",
          name: "Tailored Work Trouser",
          category: "Bottoms",
          image_url: "https://example.com/trouser.jpg",
          price_cents: 7400,
          total_stock: 24,
          quality_profile: {
            quality_tier: "premium",
            quality_label: "Premium catalog render",
            generation_mode: "product-to-model-quality",
            notes: "High inventory supports spending more generation credits on a campaign-quality image."
          }
        }
      ]);
    }
    if (url.includes("/store-profile")) {
      return jsonResponse({
        id: 1,
        business_name: "Mom's Clothing Biz",
        tagline: "Small-batch wardrobe staples picked with care.",
        contact_name: "Maria Owner",
        email: "hello@momsclothingbiz.com",
        phone: "(801) 555-0148",
        city: "Salt Lake City",
        state: "UT",
        instagram_url: "https://instagram.com/momsclothingbiz",
        hero_image_url:
          "https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=1800&q=80",
        updated_at: "2026-05-05 09:00:00"
      });
    }
    if (url.includes("/filters")) {
      return jsonResponse({ categories: ["Bottoms"], sizes: ["S", "M", "L"] });
    }
    return jsonResponse([]);
  });
  vi.stubGlobal("fetch", fetchMock);
  window.history.replaceState({}, "", "/admin");
  render(<App />);
  expect((await screen.findAllByText("Alta calidad"))[0]).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Generar foto con modelo" }));

  expect(await screen.findByText("Foto lista: Tailored Work Trouser")).toBeInTheDocument();
});

function stubContactProfile(links: { facebook_url?: string; whatsapp_url?: string }) {
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
    if (String(input).includes("/store-profile")) return jsonResponse(links);
    throw new Error("API unavailable");
  }));
}

function jsonResponse(payload: unknown) {
  return new Response(JSON.stringify(payload), {
    headers: {
      "Content-Type": "application/json"
    },
    status: 200
  });
}
