"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowIcon,
  BagIcon,
  CheckCircleIcon,
  CloseIcon,
  LogoutIcon,
  MinusIcon,
  PlusIcon,
  ProductIcon,
  ReceiptIcon,
  SettingsIcon,
  SparklesIcon,
  WhatsAppIcon,
} from "@/components/icons";
import { normalizeWhatsAppNumber, peso } from "@/lib/format";
import { VITRO_CATEGORIES } from "@/lib/sample-products";
import type { Order, Product, StoreSettings } from "@/lib/types";

type Tab = "resumen" | "productos" | "pedidos" | "configuracion";
type ProductStatusFilter = "todas" | "publicadas" | "borradores" | "stock-bajo";
type OrderStatusFilter = "todos" | "pendiente" | "confirmado" | "cancelado";
type ApiError = { error?: string };

const REFERENCE_IMAGES = [
  { src: "/images/pieza-referencia-plato.png", label: "Plato de referencia" },
  { src: "/images/pieza-referencia-cuenco.png", label: "Cuenco / cenicero de referencia" },
  { src: "/images/pieza-referencia-escultura.png", label: "Pieza escultórica de referencia" },
  { src: "/images/alma-hero.png", label: "Luminaria / composición artística" },
];

const EMPTY_SETTINGS: StoreSettings = {
  whatsapp_number: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "3815729055",
  announcement_text: "Taller de vitrofusión artística · Piezas únicas horneadas a 800°C · Envíos a todo el país",
  instagram_url: "",
  shipping_note: "Envíos protegidos a todo el país · Embalaje especial antigolpes · Consultas de lunes a sábados por WhatsApp.",
};

export default function AdminPanel() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [quickBusyId, setQuickBusyId] = useState<string | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(EMPTY_SETTINGS);
  const [savingSettings, setSavingSettings] = useState(false);

  const [tab, setTab] = useState<Tab>("resumen");
  const [notice, setNotice] = useState("");
  const [dataError, setDataError] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);

  const [productSearch, setProductSearch] = useState("");
  const [productCategoryFilter, setProductCategoryFilter] = useState("Todas");
  const [productStatusFilter, setProductStatusFilter] = useState<ProductStatusFilter>("todas");

  const loadData = useCallback(async () => {
    setLoadingData(true);
    setDataError("");
    try {
      const [productResponse, orderResponse, settingsResponse] = await Promise.all([
        fetch("/api/admin/products", { cache: "no-store" }),
        fetch("/api/admin/orders", { cache: "no-store" }),
        fetch("/api/admin/settings", { cache: "no-store" }),
      ]);
      const productBody = (await productResponse.json()) as { products?: Product[] } & ApiError;
      const orderBody = (await orderResponse.json()) as { orders?: Order[] } & ApiError;
      const settingsBody = (await settingsResponse.json()) as { settings?: StoreSettings } & ApiError;

      if (productResponse.status === 401 || orderResponse.status === 401 || settingsResponse.status === 401) {
        setAuthenticated(false);
        return;
      }
      if (!productResponse.ok) throw new Error(productBody.error || "No se pudieron cargar las piezas.");
      if (!orderResponse.ok) throw new Error(orderBody.error || "No se pudieron cargar los pedidos.");

      setProducts(productBody.products ?? []);
      setOrders(orderBody.orders ?? []);
      if (settingsResponse.ok && settingsBody.settings) {
        setSettings(settingsBody.settings);
      }
    } catch (error) {
      setDataError(error instanceof Error ? error.message : "No se pudieron cargar los datos.");
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/admin/session", { cache: "no-store" })
      .then((response) => response.json())
      .then((body: { authenticated?: boolean }) => {
        const loggedIn = Boolean(body.authenticated);
        setAuthenticated(loggedIn);
        if (loggedIn) void loadData();
      })
      .catch(() => setLoginError("No pudimos revisar la sesión."))
      .finally(() => setCheckingSession(false));
  }, [loadData]);

  const activeCount = useMemo(() => products.filter((product) => product.active).length, [products]);
  const lowStockProducts = useMemo(
    () => products.filter((product) => product.active && product.stock <= 3),
    [products],
  );
  const pendingOrders = useMemo(() => orders.filter((order) => order.status === "pendiente"), [orders]);
  const confirmedRevenue = useMemo(
    () => orders.filter((order) => order.status === "confirmado").reduce((sum, order) => sum + order.total_ars, 0),
    [orders],
  );

  const productCategories = useMemo(
    () => ["Todas", ...new Set([...VITRO_CATEGORIES, ...products.map((p) => p.category).filter(Boolean)])],
    [products],
  );

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLocaleLowerCase("es-AR");
    return products.filter((product) => {
      if (productCategoryFilter !== "Todas" && product.category !== productCategoryFilter) return false;
      if (productStatusFilter === "publicadas" && !product.active) return false;
      if (productStatusFilter === "borradores" && product.active) return false;
      if (productStatusFilter === "stock-bajo" && product.stock > 3) return false;
      if (!q) return true;
      return `${product.title} ${product.subtitle ?? ""} ${product.category} ${product.description ?? ""}`
        .toLocaleLowerCase("es-AR")
        .includes(q);
    });
  }, [products, productSearch, productCategoryFilter, productStatusFilter]);

  const showSeedSuggestion =
    products.length === 0 || (products.length === 1 && /pru[ie]ba/i.test(products[0].title));

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setLoginError("");
    try {
      const response = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const body = (await response.json()) as ApiError & { authenticated?: boolean };
      if (!response.ok) throw new Error(body.error || "No pudimos iniciar sesión.");
      setAuthenticated(true);
      setPassword("");
      await loadData();
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "No pudimos iniciar sesión.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await fetch("/api/admin/session", { method: "DELETE" });
    setAuthenticated(false);
    setProducts([]);
    setOrders([]);
    setTab("resumen");
  }

  async function saveProduct(form: FormData, id?: string) {
    const response = await fetch(id ? `/api/admin/products/${id}` : "/api/admin/products", {
      method: id ? "PATCH" : "POST",
      body: form,
    });
    const body = (await response.json()) as ApiError;
    if (!response.ok) throw new Error(body.error || "No se pudo guardar la pieza.");
    setEditorOpen(false);
    setEditing(null);
    setNotice(id ? "La pieza se actualizó correctamente." : "La pieza se agregó a la colección.");
    await loadData();
  }

  async function quickPatchProduct(product: Product, patch: { active?: boolean; featured?: boolean; stock?: number }) {
    setQuickBusyId(product.id);
    setDataError("");
    try {
      const response = await fetch(`/api/admin/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const body = (await response.json()) as ApiError & { product?: Product };
      if (!response.ok || !body.product) throw new Error(body.error || "No se pudo actualizar la pieza.");
      setProducts((prev) => prev.map((item) => (item.id === product.id ? body.product! : item)));
    } catch (error) {
      setDataError(error instanceof Error ? error.message : "No se pudo actualizar la pieza.");
    } finally {
      setQuickBusyId(null);
    }
  }

  async function deleteProduct(product: Product) {
    if (!window.confirm(`¿Eliminar “${product.title}” de la colección?`)) return;
    try {
      const response = await fetch(`/api/admin/products/${product.id}`, { method: "DELETE" });
      const body = (await response.json()) as ApiError;
      if (!response.ok) throw new Error(body.error || "No se pudo eliminar la pieza.");
      setNotice(`“${product.title}” se eliminó de la colección.`);
      await loadData();
    } catch (error) {
      setDataError(error instanceof Error ? error.message : "No se pudo eliminar la pieza.");
    }
  }

  async function seedCatalog() {
    setSeeding(true);
    setDataError("");
    try {
      const response = await fetch("/api/admin/seed", { method: "POST" });
      const body = (await response.json()) as { inserted?: number } & ApiError;
      if (!response.ok) throw new Error(body.error || "No se pudieron cargar las piezas de muestra.");
      const count = body.inserted ?? 0;
      setNotice(
        count > 0
          ? `Se cargaron ${count} piezas de vitrofusión de muestra en tu base de datos. Ya podés editar sus fotos, precios y stock.`
          : "Las piezas de muestra ya estaban cargadas en la colección.",
      );
      await loadData();
    } catch (error) {
      setDataError(error instanceof Error ? error.message : "No se pudieron cargar las piezas de muestra.");
    } finally {
      setSeeding(false);
    }
  }

  async function changeOrderStatus(order: Order, status: "pendiente" | "confirmado" | "cancelado") {
    const action =
      status === "cancelado"
        ? "cancelar el pedido y devolver sus unidades al stock"
        : status === "confirmado"
          ? "marcar el pedido como confirmado"
          : "volver el pedido a estado pendiente";
    if (!window.confirm(`¿Querés ${action}?`)) return;
    try {
      const response = await fetch(`/api/admin/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const body = (await response.json()) as ApiError;
      if (!response.ok) throw new Error(body.error || "No se pudo actualizar el pedido.");
      setNotice(
        status === "cancelado"
          ? "Pedido cancelado y unidades devueltas al stock."
          : status === "confirmado"
            ? "Pedido confirmado."
            : "Pedido devuelto a pendiente.",
      );
      await loadData();
    } catch (error) {
      setDataError(error instanceof Error ? error.message : "No se pudo actualizar el pedido.");
    }
  }

  async function deleteOrder(order: Order) {
    const code = `ALMA-${order.id.slice(0, 8).toUpperCase()}`;
    const note =
      order.status !== "cancelado"
        ? " Las unidades reservadas se devolverán automáticamente al stock."
        : "";
    if (!window.confirm(`¿Eliminar definitivamente el registro del pedido ${code}?${note}`)) return;
    try {
      const response = await fetch(`/api/admin/orders/${order.id}`, { method: "DELETE" });
      const body = (await response.json()) as ApiError;
      if (!response.ok) throw new Error(body.error || "No se pudo eliminar el pedido.");
      setNotice(`Pedido ${code} eliminado.`);
      await loadData();
    } catch (error) {
      setDataError(error instanceof Error ? error.message : "No se pudo eliminar el pedido.");
    }
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingSettings(true);
    setDataError("");
    try {
      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const body = (await response.json()) as { settings?: StoreSettings } & ApiError;
      if (!response.ok || !body.settings) throw new Error(body.error || "No se pudo guardar la configuración.");
      setSettings(body.settings);
      setNotice("Configuración guardada. Los cambios ya están activos en la tienda.");
    } catch (error) {
      setDataError(error instanceof Error ? error.message : "No se pudo guardar la configuración.");
    } finally {
      setSavingSettings(false);
    }
  }

  if (checkingSession) {
    return (
      <main className="admin-page login-wrap">
        <section className="login-card" style={{ textAlign: "center" }}>
          <img src="/images/alma-logo.png?v=3" alt="ALMA" className="brand-logo-img" style={{ margin: "0 auto 16px" }} />
          <p role="status" style={{ color: "var(--muted)", fontSize: 14 }}>Cargando el panel de ALMA…</p>
        </section>
      </main>
    );
  }

  if (!authenticated) {
    return (
      <main className="admin-page login-wrap">
        <section className="login-card" aria-labelledby="login-title">
          <a className="brand brand-admin" href="/" aria-label="Volver a ALMA">
            <img src="/images/alma-logo.png?v=3" alt="ALMA - Objetos de Vidrio" className="brand-logo-img" />
          </a>
          <h1 className="login-title" id="login-title" style={{ marginTop: 22 }}>Ingresá al estudio.</h1>
          <p className="login-copy">Administrá piezas de vitrofusión, stock, pedidos y ajustes de tu tienda.</p>
          <form className="login-form" onSubmit={signIn}>
            <label className="field-label">
              Usuario
              <input className="field-input" autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} />
            </label>
            <label className="field-label">
              Contraseña
              <input className="field-input" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
            </label>
            {loginError && <p className="form-error" role="alert">{loginError}</p>}
            <button className="button button-primary" type="submit" disabled={busy}>
              {busy ? "Ingresando…" : "Ingresar al panel"}
              <ArrowIcon width="16" height="16" />
            </button>
          </form>
          <a className="text-link" href="/" style={{ display: "inline-block", marginTop: 20, fontSize: 14 }}>
            ← Volver a la tienda
          </a>
        </section>
      </main>
    );
  }

  return (
    <main className="admin-page">
      <header className="admin-topbar">
        <a className="brand brand-admin" href="/" aria-label="ALMA, ver tienda">
          <img src="/images/alma-logo.png?v=3" alt="ALMA - Objetos de Vidrio" className="brand-logo-img" />
          <span className="brand-note">panel de control</span>
        </a>
        <div className="nav-side nav-side-right">
          <a className="button button-small" href="/" target="_blank" rel="noreferrer">
            Ver tienda <ArrowIcon width="14" height="14" />
          </a>
          <button className="icon-button" type="button" aria-label="Cerrar sesión" title="Cerrar sesión" onClick={signOut}>
            <LogoutIcon />
          </button>
        </div>
      </header>

      <div className="admin-layout">
        <aside className="admin-sidebar">
          <nav className="admin-nav" aria-label="Secciones del panel">
            <AdminNavButton current={tab} value="resumen" label="Resumen" onClick={setTab}>
              <BagIcon width="18" height="18" />
            </AdminNavButton>
            <AdminNavButton current={tab} value="productos" label="Productos" badge={products.length} onClick={setTab}>
              <ProductIcon width="18" height="18" />
            </AdminNavButton>
            <AdminNavButton
              current={tab}
              value="pedidos"
              label="Pedidos"
              badge={pendingOrders.length > 0 ? pendingOrders.length : undefined}
              highlightBadge={pendingOrders.length > 0}
              onClick={setTab}
            >
              <ReceiptIcon width="18" height="18" />
            </AdminNavButton>
            <AdminNavButton current={tab} value="configuracion" label="Configuración" onClick={setTab}>
              <SettingsIcon width="18" height="18" />
            </AdminNavButton>
          </nav>
        </aside>

        <section className="admin-main">
          {notice && (
            <div className="alert-line alert-line-ok" role="status">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14 }}>
                <span>{notice}</span>
                <button className="text-link" type="button" style={{ border: 0, background: "transparent", cursor: "pointer", fontSize: 13 }} onClick={() => setNotice("")}>
                  Cerrar
                </button>
              </div>
            </div>
          )}
          {dataError && (
            <div className="alert-line" role="alert">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14 }}>
                <span>{dataError}</span>
                <button className="text-link" type="button" style={{ border: 0, background: "transparent", cursor: "pointer", fontSize: 13 }} onClick={() => setDataError("")}>
                  Cerrar
                </button>
              </div>
            </div>
          )}

          {tab === "resumen" && (
            <>
              <div className="admin-heading-row">
                <div>
                  <h1 className="admin-title">Tu taller, ALMA.</h1>
                  <p className="admin-subtitle">Resumen de piezas en tienda, stock disponible y pedidos por WhatsApp.</p>
                </div>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button className="button button-small" type="button" disabled={loadingData} onClick={() => void loadData()}>
                    {loadingData ? "Actualizando…" : "Actualizar datos"}
                  </button>
                  <button
                    className="button button-primary button-small"
                    type="button"
                    onClick={() => {
                      setEditing(null);
                      setEditorOpen(true);
                      setTab("productos");
                    }}
                  >
                    Nueva pieza <PlusIcon width="15" height="15" />
                  </button>
                </div>
              </div>

              <div className="admin-stat-grid admin-stat-grid-4">
                <Stat label="Piezas publicadas" value={activeCount} hint={`de ${products.length} cargadas`} />
                <Stat label="Stock bajo / sin stock" value={lowStockProducts.length} hint="3 unidades o menos" accent={lowStockProducts.length > 0 ? "warn" : undefined} />
                <Stat label="Pedidos pendientes" value={pendingOrders.length} hint="esperando confirmación" accent={pendingOrders.length > 0 ? "oxide" : undefined} />
                <Stat label="Ventas confirmadas" value={peso.format(confirmedRevenue)} hint={`${orders.filter((o) => o.status === "confirmado").length} pedidos confirmados`} accent="ok" />
              </div>

              {showSeedSuggestion && (
                <div className="admin-seed-banner">
                  <div>
                    <strong style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 16 }}>
                      <SparklesIcon width="18" height="18" style={{ color: "var(--oxide)" }} />
                      ¿Querés importar el catálogo inicial de vitrofusión a tu base de datos?
                    </strong>
                    <p style={{ margin: "6px 0 0", color: "var(--ink-soft)", fontSize: 14 }}>
                      Cargá con un clic 6 piezas listas (porta sahumerios, ceniceros, luminaria y bandeja) para poder editar sus fotos reales, precios y stock desde acá.
                    </p>
                  </div>
                  <button className="button button-primary button-small" type="button" disabled={seeding} onClick={() => void seedCatalog()}>
                    {seeding ? "Cargando catálogo…" : "Cargar catálogo inicial (6 piezas)"}
                  </button>
                </div>
              )}

              <div className="admin-dashboard-grid">
                <div className="admin-panel">
                  <div className="admin-panel-head">
                    <h2 className="admin-panel-title">Pedidos pendientes</h2>
                    <button className="small-action" type="button" onClick={() => setTab("pedidos")}>
                      Ver todos ({orders.length})
                    </button>
                  </div>
                  {pendingOrders.length === 0 ? (
                    <div className="admin-empty">No tenés pedidos pendientes por confirmar.</div>
                  ) : (
                    <div style={{ padding: 16, display: "grid", gap: 12 }}>
                      {pendingOrders.slice(0, 4).map((order) => {
                        const code = `ALMA-${order.id.slice(0, 8).toUpperCase()}`;
                        return (
                          <div key={order.id} style={{ padding: 14, border: "1px solid var(--line)", borderRadius: 6, background: "var(--paper)" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                              <strong>{code} · {order.customer_name}</strong>
                              <strong style={{ color: "var(--oxide)" }}>{peso.format(order.total_ars)}</strong>
                            </div>
                            <p className="order-meta">
                              {order.items.map((i) => `${i.quantity}× ${i.product_title}`).join(", ")}
                            </p>
                            <div className="table-actions" style={{ marginTop: 10 }}>
                              <button className="small-action small-action-ok" type="button" onClick={() => void changeOrderStatus(order, "confirmado")}>
                                Confirmar
                              </button>
                              <a
                                className="small-action"
                                href={`https://wa.me/${normalizeWhatsAppNumber(order.customer_phone)}?text=${encodeURIComponent(`Hola ${order.customer_name}, te escribimos por tu pedido ${code} de ALMA.`)}`}
                                target="_blank"
                                rel="noreferrer"
                              >
                                WhatsApp
                              </a>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="admin-panel">
                  <div className="admin-panel-head">
                    <h2 className="admin-panel-title">Colección reciente</h2>
                    <button className="small-action" type="button" onClick={() => setTab("productos")}>
                      Gestionar ({products.length})
                    </button>
                  </div>
                  {products.length === 0 ? (
                    <div className="admin-empty">Todavía no cargaste piezas. Agregá una para que aparezca en la tienda.</div>
                  ) : (
                    <div className="admin-table-wrap">
                      <ProductTable
                        products={products.slice(0, 5)}
                        quickBusyId={quickBusyId}
                        compact
                        onQuickPatch={quickPatchProduct}
                        onEdit={(product) => {
                          setEditing(product);
                          setEditorOpen(true);
                          setTab("productos");
                        }}
                        onDelete={(product) => void deleteProduct(product)}
                      />
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {tab === "productos" && (
            <>
              <div className="admin-heading-row">
                <div>
                  <h1 className="admin-title">Productos</h1>
                  <p className="admin-subtitle">Editá fotos, precios, categorías y stock en tiempo real.</p>
                </div>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button className="button button-small" type="button" disabled={seeding} onClick={() => void seedCatalog()}>
                    {seeding ? "Importando…" : "Importar muestra (6 piezas)"}
                  </button>
                  <button
                    className="button button-primary button-small"
                    type="button"
                    onClick={() => {
                      setEditing(null);
                      setEditorOpen(true);
                    }}
                  >
                    Agregar pieza <PlusIcon width="15" height="15" />
                  </button>
                </div>
              </div>

              <div className="admin-toolbar">
                <input
                  className="field-input"
                  type="search"
                  placeholder="Buscar por nombre, descripción o categoría…"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  style={{ maxWidth: 320 }}
                />
                <select
                  className="field-select"
                  aria-label="Filtrar por categoría"
                  value={productCategoryFilter}
                  onChange={(e) => setProductCategoryFilter(e.target.value)}
                  style={{ maxWidth: 220 }}
                >
                  {productCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat === "Todas" ? "Todas las categorías" : cat}
                    </option>
                  ))}
                </select>
                <div className="admin-filter-pills">
                  {(
                    [
                      ["todas", "Todas"],
                      ["publicadas", "Publicadas"],
                      ["borradores", "Borradores"],
                      ["stock-bajo", "Stock bajo"],
                    ] as [ProductStatusFilter, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      className={`small-action ${productStatusFilter === val ? "is-selected" : ""}`}
                      onClick={() => setProductStatusFilter(val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="admin-panel">
                <div className="admin-panel-head">
                  <h2 className="admin-panel-title">Catálogo de piezas</h2>
                  <span className="product-subtitle">
                    Mostrando {filteredProducts.length} de {products.length} {products.length === 1 ? "pieza" : "piezas"}
                  </span>
                </div>
                {filteredProducts.length === 0 ? (
                  <div className="admin-empty">
                    {products.length === 0
                      ? "La colección está vacía. Agregá una pieza o importá el catálogo de muestra para empezar."
                      : "Ninguna pieza coincide con los filtros aplicados."}
                  </div>
                ) : (
                  <div className="admin-table-wrap">
                    <ProductTable
                      products={filteredProducts}
                      quickBusyId={quickBusyId}
                      onQuickPatch={quickPatchProduct}
                      onEdit={(product) => {
                        setEditing(product);
                        setEditorOpen(true);
                      }}
                      onDelete={(product) => void deleteProduct(product)}
                    />
                  </div>
                )}
              </div>
            </>
          )}

          {tab === "pedidos" && (
            <OrdersPanel
              orders={orders}
              loading={loadingData}
              onRefresh={() => void loadData()}
              onStatus={changeOrderStatus}
              onDelete={deleteOrder}
            />
          )}

          {tab === "configuracion" && (
            <>
              <div className="admin-heading-row">
                <div>
                  <h1 className="admin-title">Configuración</h1>
                  <p className="admin-subtitle">Ajustá los datos visibles en la tienda sin editar archivos de código.</p>
                </div>
              </div>

              <form className="admin-panel" onSubmit={saveSettings}>
                <div className="admin-panel-head">
                  <h2 className="admin-panel-title">Datos de contacto y avisos de la tienda</h2>
                  <span className="status-pill status-pill-ok">Guardado en Neon DB</span>
                </div>
                <div style={{ padding: 22, display: "grid", gap: 16 }}>
                  <div className="editor-grid">
                    <label className="field-label">
                      Número de WhatsApp (sin + ni espacios)
                      <input
                        className="field-input"
                        required
                        placeholder="Ej: 3815729055"
                        value={settings.whatsapp_number}
                        onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })}
                      />
                      <span className="helper-text">
                        Enlace generado: wa.me/{normalizeWhatsAppNumber(settings.whatsapp_number) || "…"}
                      </span>
                    </label>
                    <label className="field-label">
                      Instagram (usuario o enlace completo, opcional)
                      <input
                        className="field-input"
                        placeholder="Ej: @alma.vitrofusion o https://instagram.com/..."
                        value={settings.instagram_url}
                        onChange={(e) => setSettings({ ...settings, instagram_url: e.target.value })}
                      />
                      <span className="helper-text">Si completás este campo, aparecerá el botón de Instagram en el pie de página.</span>
                    </label>
                    <label className="field-label field-span-2">
                      Barra de anuncio superior
                      <input
                        className="field-input"
                        maxLength={200}
                        value={settings.announcement_text}
                        onChange={(e) => setSettings({ ...settings, announcement_text: e.target.value })}
                      />
                    </label>
                    <label className="field-label field-span-2">
                      Información de atención y envíos (Footer)
                      <textarea
                        className="field-textarea"
                        maxLength={300}
                        value={settings.shipping_note}
                        onChange={(e) => setSettings({ ...settings, shipping_note: e.target.value })}
                      />
                    </label>
                  </div>
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button className="button button-primary button-small" type="submit" disabled={savingSettings}>
                      {savingSettings ? "Guardando cambios…" : "Guardar configuración"}
                    </button>
                  </div>
                </div>
              </form>

              <div className="admin-panel" style={{ marginTop: 20 }}>
                <div className="admin-panel-head">
                  <h2 className="admin-panel-title">Acceso y seguridad del panel</h2>
                </div>
                <div style={{ padding: 22 }}>
                  <p style={{ marginTop: 0, fontSize: 14, color: "var(--ink-soft)" }}>
                    El usuario y la contraseña de ingreso se protegen mediante variables de entorno del servidor (<code>ADMIN_USERNAME</code> y <code>ADMIN_PASSWORD</code>) en <code>.env.local</code>.
                  </p>
                  <p className="helper-text">
                    Las sesiones de administrador se firman criptográficamente con <code>ADMIN_SESSION_SECRET</code> y expiran cada 8 horas.
                  </p>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {editorOpen && (
        <ProductEditor
          key={editing?.id ?? "new-product"}
          product={editing}
          onClose={() => {
            setEditorOpen(false);
            setEditing(null);
          }}
          onSave={saveProduct}
        />
      )}
    </main>
  );
}

function AdminNavButton({
  current,
  value,
  label,
  badge,
  highlightBadge,
  onClick,
  children,
}: {
  current: Tab;
  value: Tab;
  label: string;
  badge?: number;
  highlightBadge?: boolean;
  onClick: (value: Tab) => void;
  children: React.ReactNode;
}) {
  return (
    <button
      className="admin-nav-button"
      type="button"
      aria-current={current === value ? "page" : undefined}
      onClick={() => onClick(value)}
    >
      {children}
      <span style={{ flex: 1 }}>{label}</span>
      {typeof badge === "number" && (
        <span className={`admin-nav-badge ${highlightBadge ? "is-alert" : ""}`}>{badge}</span>
      )}
    </button>
  );
}

function Stat({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: number | string;
  hint?: string;
  accent?: "ok" | "warn" | "oxide";
}) {
  return (
    <div className={`admin-stat ${accent ? `admin-stat-${accent}` : ""}`}>
      <div className="admin-stat-label">{label}</div>
      <div className="admin-stat-value">{value}</div>
      {hint && <div className="admin-stat-hint">{hint}</div>}
    </div>
  );
}

function ProductTable({
  products,
  quickBusyId,
  compact = false,
  onQuickPatch,
  onEdit,
  onDelete,
}: {
  products: Product[];
  quickBusyId: string | null;
  compact?: boolean;
  onQuickPatch: (product: Product, patch: { active?: boolean; featured?: boolean; stock?: number }) => Promise<void>;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
}) {
  return (
    <table className="admin-table">
      <thead>
        <tr>
          <th>Pieza</th>
          <th>Precio</th>
          <th>Stock</th>
          {!compact && <th>Estado</th>}
          {!compact && <th>Destacada</th>}
          <th>
            <span className="sr-only">Acciones</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {products.map((product) => {
          const isBusy = quickBusyId === product.id;
          return (
            <tr key={product.id}>
              <td>
                <div className="admin-product-cell">
                  <img
                    className="admin-thumb"
                    src={product.image_url || REFERENCE_IMAGES[0].src}
                    alt=""
                  />
                  <div>
                    <div className="admin-product-title">{product.title}</div>
                    <div className="admin-product-subtitle">
                      {product.category}
                      {product.subtitle ? ` · ${product.subtitle}` : ""}
                    </div>
                  </div>
                </div>
              </td>
              <td style={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                {product.price_ars > 0 ? peso.format(product.price_ars) : "A definir"}
              </td>
              <td>
                <div className="admin-stock-stepper">
                  <button
                    type="button"
                    aria-label={`Restar stock de ${product.title}`}
                    disabled={isBusy || product.stock <= 0}
                    onClick={() => void onQuickPatch(product, { stock: Math.max(0, product.stock - 1) })}
                  >
                    <MinusIcon width="12" height="12" />
                  </button>
                  <span className={product.stock <= 3 ? "is-low" : ""}>{product.stock}</span>
                  <button
                    type="button"
                    aria-label={`Sumar stock de ${product.title}`}
                    disabled={isBusy}
                    onClick={() => void onQuickPatch(product, { stock: product.stock + 1 })}
                  >
                    <PlusIcon width="12" height="12" />
                  </button>
                </div>
              </td>
              {!compact && (
                <td>
                  <button
                    type="button"
                    disabled={isBusy}
                    className={`status-pill status-pill-button ${product.active ? "status-pill-ok" : "status-pill-off"}`}
                    title="Clic para cambiar visibilidad en tienda"
                    onClick={() => void onQuickPatch(product, { active: !product.active })}
                  >
                    {product.active ? "Publicada" : "Borrador"}
                  </button>
                </td>
              )}
              {!compact && (
                <td>
                  <button
                    type="button"
                    disabled={isBusy}
                    className={`status-pill status-pill-button ${product.featured ? "status-pill-warn" : "status-pill-off"}`}
                    title="Clic para destacar o quitar destaque"
                    onClick={() => void onQuickPatch(product, { featured: !product.featured })}
                  >
                    {product.featured ? "★ Destacada" : "Normal"}
                  </button>
                </td>
              )}
              <td>
                <div className="table-actions">
                  <button className="small-action" type="button" onClick={() => onEdit(product)}>
                    Editar
                  </button>
                  <button className="small-action small-action-danger" type="button" onClick={() => onDelete(product)}>
                    Eliminar
                  </button>
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function ProductEditor({
  product,
  onClose,
  onSave,
}: {
  product: Product | null;
  onClose: () => void;
  onSave: (form: FormData, id?: string) => Promise<void>;
}) {
  const initialCategory = product?.category || "Porta Sahumerios";
  const isPresetCategory = (VITRO_CATEGORIES as readonly string[]).includes(initialCategory);

  const [saving, setSaving] = useState(false);
  const [processingImage, setProcessingImage] = useState(false);
  const [error, setError] = useState("");

  const [categorySelect, setCategorySelect] = useState(isPresetCategory ? initialCategory : "__custom__");
  const [customCategory, setCustomCategory] = useState(isPresetCategory ? "" : initialCategory);
  const [active, setActive] = useState(product?.active ?? true);
  const [featured, setFeatured] = useState(product?.featured ?? false);
  const [imageUrl, setImageUrl] = useState(
    product?.image_url?.startsWith("/api/images/") ? "" : product?.image_url ?? "",
  );
  const [previewUrl, setPreviewUrl] = useState(product?.image_url ?? "");
  const [removeImage, setRemoveImage] = useState(false);

  const resolvedCategory = categorySelect === "__custom__" ? customCategory.trim() || "Piezas" : categorySelect;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, saving]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const form = new FormData(event.currentTarget);
      form.set("category", resolvedCategory);
      form.set("active", String(active));
      form.set("featured", String(featured));
      form.set("remove_image", String(removeImage));
      await onSave(form, product?.id);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar la pieza.");
    } finally {
      setSaving(false);
    }
  }

  function chooseImage(src: string) {
    setImageUrl(src);
    setPreviewUrl(src);
    setRemoveImage(false);
    const fileInput = document.getElementById("product-image-file") as HTMLInputElement | null;
    if (fileInput) fileInput.value = "";
  }

  function clearPhoto() {
    setImageUrl("");
    setPreviewUrl("");
    setRemoveImage(true);
    const fileInput = document.getElementById("product-image-file") as HTMLInputElement | null;
    if (fileInput) fileInput.value = "";
  }

  async function optimizeImage(file: File) {
    const bitmap = await createImageBitmap(file);
    const maxSide = 1200;
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No pudimos preparar la imagen.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    let data = canvas.toDataURL("image/webp", 0.82);
    if (data.length > 4_000_000) data = canvas.toDataURL("image/webp", 0.68);
    if (data.length > 4_300_000) throw new Error("La imagen sigue siendo muy pesada. Elegí otra foto.");
    return data;
  }

  return (
    <div
      className="editor-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section className="editor-panel" role="dialog" aria-modal="true" aria-labelledby="editor-title">
        <div className="drawer-header">
          <div>
            <h2 className="drawer-title" id="editor-title">
              {product ? "Editar pieza" : "Agregar nueva pieza"}
            </h2>
            <p className="helper-text">Los cambios se publican al instante en tu tienda ALMA.</p>
          </div>
          <button className="icon-button" type="button" aria-label="Cerrar editor" disabled={saving} onClick={onClose}>
            <CloseIcon />
          </button>
        </div>

        <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: 1 }}>
          <div className="editor-scroll">
            <div className="editor-grid">
              <label className="field-label">
                Título de la pieza
                <input
                  className="field-input"
                  name="title"
                  maxLength={120}
                  required
                  placeholder="Ej.: Porta Sahumerio Prisma Óxido"
                  defaultValue={product?.title ?? ""}
                />
              </label>

              <label className="field-label">
                Subtítulo
                <input
                  className="field-input"
                  name="subtitle"
                  maxLength={180}
                  defaultValue={product?.subtitle ?? ""}
                  placeholder="Ej.: Doble vidrio fusionado"
                />
              </label>

              <div className="field-label">
                Categoría
                <select
                  className="field-select"
                  value={categorySelect}
                  onChange={(e) => setCategorySelect(e.target.value)}
                >
                  {VITRO_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                  <option value="__custom__">Otra categoría…</option>
                </select>
                {categorySelect === "__custom__" && (
                  <input
                    className="field-input"
                    maxLength={80}
                    required
                    placeholder="Escribí el nombre de la categoría"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    style={{ marginTop: 6 }}
                  />
                )}
              </div>

              <label className="field-label">
                Precio en pesos ($ ARS)
                <input
                  className="field-input"
                  name="price_ars"
                  type="number"
                  min="0"
                  step="1"
                  required
                  defaultValue={product?.price_ars ?? 0}
                />
              </label>

              <label className="field-label">
                Stock disponible
                <input
                  className="field-input"
                  name="stock"
                  type="number"
                  min="0"
                  max="1000000"
                  step="1"
                  required
                  defaultValue={product?.stock ?? 1}
                />
              </label>

              <div className="field-label">
                Visibilidad y destaque
                <div className="toggle-row">
                  <label className="toggle-label">
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={(e) => setActive(e.target.checked)}
                    />
                    Publicada en tienda
                  </label>
                  <label className="toggle-label">
                    <input
                      type="checkbox"
                      checked={featured}
                      onChange={(e) => setFeatured(e.target.checked)}
                    />
                    Destacada
                  </label>
                </div>
              </div>

              <label className="field-label field-span-2">
                Descripción
                <textarea
                  className="field-textarea"
                  name="description"
                  maxLength={3000}
                  defaultValue={product?.description ?? ""}
                  placeholder="Contá medidas aproximadas, colores de vidrio, uso (sahumerios en varilla/cono, cenicero resistente al fuego, etc.)."
                />
              </label>

              <div className="field-label field-span-2">
                Foto de la pieza
                <input type="hidden" name="image_url" value={imageUrl} readOnly />
                <input
                  id="product-image-file"
                  className="field-input"
                  name="image_file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  disabled={processingImage}
                  onChange={async (event) => {
                    const input = event.currentTarget;
                    const file = input.files?.[0];
                    if (!file) return;
                    setError("");
                    setProcessingImage(true);
                    try {
                      const image = await optimizeImage(file);
                      setImageUrl(image);
                      setPreviewUrl(image);
                      setRemoveImage(false);
                      input.value = "";
                    } catch (imageError) {
                      setError(imageError instanceof Error ? imageError.message : "No pudimos preparar la imagen.");
                    } finally {
                      setProcessingImage(false);
                    }
                  }}
                />
                <p className="helper-text">
                  JPG, PNG, WebP o AVIF (hasta 3 MB). Se optimiza automáticamente para cargar rápido.{processingImage ? " Preparando imagen…" : ""}
                </p>
              </div>

              <div className="field-label field-span-2">
                Imágenes de referencia del taller
                <div className="reference-picker" role="group" aria-label="Elegir imagen de referencia">
                  {REFERENCE_IMAGES.map((image) => (
                    <button
                      className="reference-choice"
                      key={image.src}
                      type="button"
                      title={image.label}
                      aria-label={image.label}
                      aria-pressed={imageUrl === image.src}
                      onClick={() => chooseImage(image.src)}
                    >
                      <img src={image.src} alt="" />
                    </button>
                  ))}
                </div>
              </div>

              {previewUrl && (
                <div className="field-span-2">
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                    <span className="helper-text" style={{ margin: 0 }}>Vista previa actual</span>
                    <button className="small-action small-action-danger" type="button" onClick={clearPhoto} style={{ minHeight: 32 }}>
                      Quitar foto
                    </button>
                  </div>
                  <img className="image-preview" src={previewUrl} alt="Vista previa de la imagen seleccionada" />
                </div>
              )}
            </div>
            {error && (
              <p className="form-error" role="alert" style={{ marginTop: 14 }}>
                {error}
              </p>
            )}
          </div>

          <div className="drawer-footer" style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button className="button button-small" type="button" disabled={saving || processingImage} onClick={onClose}>
              Cancelar
            </button>
            <button className="button button-primary button-small" type="submit" disabled={saving || processingImage}>
              {processingImage ? "Preparando imagen…" : saving ? "Guardando…" : "Guardar pieza"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function OrdersPanel({
  orders,
  loading,
  onRefresh,
  onStatus,
  onDelete,
}: {
  orders: Order[];
  loading: boolean;
  onRefresh: () => void;
  onStatus: (order: Order, status: "pendiente" | "confirmado" | "cancelado") => void;
  onDelete: (order: Order) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<OrderStatusFilter>("todos");
  const [orderQuery, setOrderQuery] = useState("");

  const pending = useMemo(() => orders.filter((order) => order.status === "pendiente").length, [orders]);
  const confirmedTotal = useMemo(
    () => orders.filter((o) => o.status === "confirmado").reduce((sum, o) => sum + o.total_ars, 0),
    [orders],
  );
  const cancelled = useMemo(() => orders.filter((order) => order.status === "cancelado").length, [orders]);

  const filteredOrders = useMemo(() => {
    const q = orderQuery.trim().toLocaleLowerCase("es-AR");
    return orders.filter((order) => {
      if (statusFilter !== "todos" && order.status !== statusFilter) return false;
      if (!q) return true;
      const code = `ALMA-${order.id.slice(0, 8).toUpperCase()}`.toLocaleLowerCase("es-AR");
      return `${code} ${order.customer_name} ${order.customer_phone} ${order.delivery_address ?? ""}`
        .toLocaleLowerCase("es-AR")
        .includes(q);
    });
  }, [orders, statusFilter, orderQuery]);

  return (
    <>
      <div className="admin-heading-row">
        <div>
          <h1 className="admin-title">Pedidos</h1>
          <p className="admin-subtitle">Pedidos iniciados desde la tienda con reserva automática de stock.</p>
        </div>
        <button className="button button-small" type="button" disabled={loading} onClick={onRefresh}>
          {loading ? "Actualizando…" : "Actualizar pedidos"}
        </button>
      </div>

      <div className="admin-stat-grid admin-stat-grid-4">
        <Stat label="Pedidos totales" value={orders.length} />
        <Stat label="Esperando confirmación" value={pending} accent={pending > 0 ? "oxide" : undefined} />
        <Stat label="Confirmados ($)" value={peso.format(confirmedTotal)} accent="ok" />
        <Stat label="Cancelados" value={cancelled} />
      </div>

      <div className="admin-toolbar">
        <input
          className="field-input"
          type="search"
          placeholder="Buscar por cliente, teléfono o código ALMA-…"
          value={orderQuery}
          onChange={(e) => setOrderQuery(e.target.value)}
          style={{ maxWidth: 340 }}
        />
        <div className="admin-filter-pills">
          {(
            [
              ["todos", "Todos"],
              ["pendiente", "Pendientes"],
              ["confirmado", "Confirmados"],
              ["cancelado", "Cancelados"],
            ] as [OrderStatusFilter, string][]
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              className={`small-action ${statusFilter === val ? "is-selected" : ""}`}
              onClick={() => setStatusFilter(val)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filteredOrders.length === 0 ? (
        <div className="admin-panel">
          <div className="admin-empty">
            {orders.length === 0 ? "Todavía no hay pedidos registrados." : "Ningún pedido coincide con ese filtro."}
          </div>
        </div>
      ) : (
        <div className="order-list">
          {filteredOrders.map((order) => {
            const code = `ALMA-${order.id.slice(0, 8).toUpperCase()}`;
            const itemSummary = order.items.map((i) => `${i.quantity}× ${i.product_title}`).join(", ");
            const message = [
              `Hola ${order.customer_name}! Te escribimos de ALMA Vitrofusión por tu pedido ${code}:`,
              itemSummary,
              `Total: ${peso.format(order.total_ars)}.`,
            ].join("\n");

            return (
              <article className="order-card" key={order.id}>
                <div className="order-card-head">
                  <div>
                    <h2 className="order-card-title">{code}</h2>
                    <p className="order-meta">
                      <strong>{order.customer_name}</strong> · {order.customer_phone} ·{" "}
                      {new Intl.DateTimeFormat("es-AR", { dateStyle: "medium", timeStyle: "short" }).format(
                        new Date(order.created_at),
                      )}
                    </p>
                  </div>
                  <span
                    className={`status-pill ${
                      order.status === "confirmado"
                        ? "status-pill-ok"
                        : order.status === "pendiente"
                          ? "status-pill-warn"
                          : "status-pill-off"
                    }`}
                  >
                    {order.status === "pendiente" ? "Pendiente" : order.status === "confirmado" ? "Confirmado" : "Cancelado"}
                  </span>
                </div>
                {order.customer_email && <p className="order-meta">Email: {order.customer_email}</p>}
                {order.delivery_address && <p className="order-meta">Entrega: {order.delivery_address}</p>}
                {order.notes && <p className="order-meta">Nota: {order.notes}</p>}

                <ul className="order-items">
                  {order.items.map((item, index) => (
                    <li key={`${item.product_id ?? item.product_title}-${index}`}>
                      <span>
                        {item.quantity} × {item.product_title}
                      </span>
                      <span>{peso.format(item.unit_price_ars * item.quantity)}</span>
                    </li>
                  ))}
                </ul>

                <div className="order-total-row">
                  <span>Total del pedido</span>
                  <span style={{ color: "var(--oxide)", fontSize: 18 }}>{peso.format(order.total_ars)}</span>
                </div>

                <div className="table-actions" style={{ flexWrap: "wrap", marginTop: 15 }}>
                  <a
                    className="small-action small-action-whatsapp"
                    href={`https://wa.me/${normalizeWhatsAppNumber(order.customer_phone)}?text=${encodeURIComponent(message)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <WhatsAppIcon width="14" height="14" /> Escribir por WhatsApp
                  </a>
                  {order.status === "pendiente" && (
                    <button className="small-action small-action-ok" type="button" onClick={() => onStatus(order, "confirmado")}>
                      <CheckCircleIcon width="14" height="14" /> Confirmar pedido
                    </button>
                  )}
                  {order.status === "confirmado" && (
                    <button className="small-action" type="button" onClick={() => onStatus(order, "pendiente")}>
                      Marcar pendiente
                    </button>
                  )}
                  {order.status !== "cancelado" && (
                    <button className="small-action small-action-danger" type="button" onClick={() => onStatus(order, "cancelado")}>
                      Cancelar y devolver stock
                    </button>
                  )}
                  <button className="small-action small-action-danger" type="button" onClick={() => onDelete(order)}>
                    Eliminar registro
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
