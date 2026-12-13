import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";

beforeEach(() => {
  window.history.replaceState({}, "", "/");
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.reject(new Error("API unavailable")))
  );
});

afterEach(() => {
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
  const publishCall = fetchMock.mock.calls.find(([url]) => String(url) === "/api/admin/products");
  expect(JSON.parse(String(publishCall?.[1]?.body))).toEqual({
    name: "Playera infantil", category: "Niños", description: "Talla: 6\nPrecio: $150 MXN",
    image_data_url: expect.stringMatching(/^data:image\/png;base64,/)
  });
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

test("links inquiries to the configured WhatsApp number", async () => {
  vi.stubEnv("VITE_WHATSAPP_NUMBER", "+52 55 1234 5678");
  render(<App />);
  expect(screen.getByRole("link", { name: "Escríbenos por WhatsApp" }).getAttribute("href"))
    .toMatch(/^https:\/\/wa\.me\/525512345678\?text=/);
});

test("does not send inquiries to a placeholder number", () => {
  vi.stubEnv("VITE_WHATSAPP_NUMBER", "");
  render(<App />);
  expect(screen.queryByRole("link", { name: "Escríbenos por WhatsApp" })).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Información de contacto")).not.toBeInTheDocument();
});

test("uses the account's share link without adding a phone number", () => {
  vi.stubEnv("VITE_WHATSAPP_URL", "https://wa.me/message/TESTLINK");
  render(<App />);
  expect(screen.getByRole("link", { name: "Escríbenos por WhatsApp" }))
    .toHaveAttribute("href", "https://wa.me/message/TESTLINK");
});

test("rejects untrusted share links instead of falling back to a phone number", () => {
  vi.stubEnv("VITE_WHATSAPP_URL", "https://example.com/not-whatsapp");
  vi.stubEnv("VITE_WHATSAPP_NUMBER", "525512345678");
  render(<App />);
  expect(screen.queryByRole("link", { name: "Escríbenos por WhatsApp" })).not.toBeInTheDocument();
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
  await screen.findByLabelText("Nombre del negocio");
  await user.clear(screen.getByLabelText("Nombre del negocio"));
  await user.type(screen.getByLabelText("Nombre del negocio"), "Maria's Closet");
  await user.clear(screen.getByLabelText("Teléfono de contacto"));
  await user.type(screen.getByLabelText("Teléfono de contacto"), "801-555-0199");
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

function jsonResponse(payload: unknown) {
  return new Response(JSON.stringify(payload), {
    headers: {
      "Content-Type": "application/json"
    },
    status: 200
  });
}
