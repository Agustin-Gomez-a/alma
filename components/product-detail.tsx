"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { useCart } from "@/components/cart-context";
import {
  ArrowIcon,
  ArrowLeftIcon,
  BagEmptyIcon,
  BagIcon,
  CheckIcon,
  CloseIcon,
  ExpandIcon,
  FlameIcon,
  MinusIcon,
  PlusIcon,
  ShareIcon,
  ShieldIcon,
  SunIcon,
  TruckIcon,
  WhatsAppIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "@/components/icons";
import { normalizeWhatsAppNumber, peso } from "@/lib/format";
import { triggerFlyToCart } from "@/lib/fly-to-cart";
import type { Product, StoreSettings } from "@/lib/types";

type Props = {
  product: Product;
  relatedProducts: Product[];
  allProducts: Product[];
  settings: StoreSettings;
};

type CheckoutFields = {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  deliveryAddress: string;
  notes: string;
};

const EMPTY_CHECKOUT: CheckoutFields = {
  customerName: "",
  customerPhone: "",
  customerEmail: "",
  deliveryAddress: "",
  notes: "",
};

export default function ProductDetail({ product, relatedProducts, allProducts, settings }: Props) {
  const cart = useCart();
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutFields, setCheckoutFields] = useState(EMPTY_CHECKOUT);
  const [checkoutError, setCheckoutError] = useState("");
  const [checkoutBusy, setCheckoutBusy] = useState(false);

  const [qty, setQty] = useState(1);
  const [copiedLink, setCopiedLink] = useState(false);
  const [addedNotice, setAddedNotice] = useState(false);
  const [lightMode, setLightMode] = useState<"day" | "candle">("day");
  const cartButtonRef = useRef<HTMLButtonElement>(null);

  // Estado de Zoom estilo MercadoLibre (Lupa en hover + panel lateral)
  const imageWrapRef = useRef<HTMLDivElement>(null);
  const [hoverZoomActive, setHoverZoomActive] = useState(false);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });

  // Estado de Lightbox pantalla completa con zoom +/- y arrastre
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxScale, setLightboxScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  const mainImage = product.image_url || "/images/pieza-referencia-plato.png";
  const whatsappNumber = normalizeWhatsAppNumber(settings.whatsapp_number || "3815729055");

  const inCartQty = cart.items.find((i) => i.productId === product.id)?.quantity ?? 0;
  const remainingStock = Math.max(0, product.stock - inCartQty);
  const canAdd = product.price_ars > 0 && remainingStock > 0;

  useEffect(() => {
    if (qty > remainingStock && remainingStock > 0) {
      setQty(remainingStock);
    }
  }, [remainingStock, qty]);

  useEffect(() => {
    if (!lightboxOpen && !cartOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxOpen(false);
        setCartOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxOpen, cartOpen]);

  function handleMouseMove(e: MouseEvent<HTMLDivElement>) {
    const rect = imageWrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setZoomPos({ x, y });
  }

  function openLightbox() {
    setLightboxScale(1);
    setPan({ x: 0, y: 0 });
    setLightboxOpen(true);
  }

  function handleAddToCart(e: MouseEvent<HTMLButtonElement>) {
    if (!canAdd) return;
    triggerFlyToCart(e.currentTarget, cartButtonRef.current);
    const countToAdd = Math.min(qty, remainingStock);
    for (let i = 0; i < countToAdd; i++) {
      cart.add(product.id);
    }
    setAddedNotice(true);
    window.setTimeout(() => setCartOpen(true), 460);
    window.setTimeout(() => setAddedNotice(false), 2600);
  }

  async function copyShareLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      /* Clipboard may be blocked */
    }
  }

  const directWhatsAppMsg = [
    `Hola ALMA! Me interesa esta pieza de vitrofusión:`,
    `• ${qty} × ${product.title}${product.price_ars > 0 ? ` (${peso.format(product.price_ars)} c/u)` : ""}`,
    `¿Está disponible?`,
  ].join("\n");

  const cartLines = cart.items.flatMap((item) => {
    const found = allProducts.find((candidate) => candidate.id === item.productId);
    return found ? [{ product: found, quantity: item.quantity }] : [];
  });
  const cartTotal = cartLines.reduce((sum, line) => sum + line.product.price_ars * line.quantity, 0);
  const canCheckout =
    cartLines.length > 0 &&
    cartLines.every((line) => line.product.price_ars > 0 && line.product.stock >= line.quantity);

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCheckoutError("");
    setCheckoutBusy(true);
    try {
      const dbLines = cartLines.filter(({ product: p }) => !p.id.startsWith("vitro-"));
      const sampleLines = cartLines.filter(({ product: p }) => p.id.startsWith("vitro-"));

      let orderCode = "ALMA-CONSULTA";
      let totalArs = cartTotal;
      let confirmedLines = cartLines.map(({ product: p, quantity }) => ({
        product_title: p.title,
        quantity,
        unit_price_ars: p.price_ars,
      }));

      if (dbLines.length > 0) {
        const response = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...checkoutFields,
            items: dbLines.map(({ product: p, quantity }) => ({ productId: p.id, quantity })),
          }),
        });
        const body = (await response.json()) as {
          order?: { id: string; total_ars: number; items: { product_title: string; quantity: number; unit_price_ars: number }[] };
          error?: string;
        };
        if (!response.ok || !body.order) throw new Error(body.error || "No pudimos registrar el pedido.");

        orderCode = `ALMA-${body.order.id.slice(0, 8).toUpperCase()}`;
        confirmedLines = [
          ...body.order.items,
          ...sampleLines.map(({ product: p, quantity }) => ({
            product_title: `${p.title} (muestra)`,
            quantity,
            unit_price_ars: p.price_ars,
          })),
        ];
        totalArs =
          body.order.total_ars +
          sampleLines.reduce((sum, { product: p, quantity }) => sum + p.price_ars * quantity, 0);
      }

      const orderLines = confirmedLines.map(
        (item) => `• ${item.quantity} × ${item.product_title} — ${peso.format(item.unit_price_ars * item.quantity)}`
      );
      const message = [
        `Hola ALMA! Quiero confirmar el pedido ${orderCode}:`,
        "",
        ...orderLines,
        "",
        `Total: ${peso.format(totalArs)}`,
        `Nombre: ${checkoutFields.customerName}`,
        `Teléfono: ${checkoutFields.customerPhone}`,
        checkoutFields.deliveryAddress ? `Dirección de entrega: ${checkoutFields.deliveryAddress}` : "",
        checkoutFields.notes ? `Nota: ${checkoutFields.notes}` : "",
      ]
        .filter(Boolean)
        .join("\n");

      localStorage.removeItem("alma-cart-v1");
      cart.clear();
      window.location.assign(`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`);
    } catch (error) {
      setCheckoutError(error instanceof Error ? error.message : "No pudimos registrar el pedido.");
    } finally {
      setCheckoutBusy(false);
    }
  }

  return (
    <main className="page-shell">
      <div className="announcement">
        <span className="announcement-dot" aria-hidden="true" />
        <span>{settings.announcement_text}</span>
      </div>

      <header className="site-header">
        <div className="container nav-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Link className="brand" href="/" aria-label="ALMA Objetos de Vidrio, inicio">
            <img src="/images/alma-logo.png?v=3" alt="ALMA - Objetos de Vidrio" className="brand-logo-img" />
          </Link>

          <div className="nav-actions">
            <Link className="button button-small" href="/#piezas">
              <ArrowLeftIcon width="15" height="15" />
              <span>Volver al catálogo</span>
            </Link>
            <a
              className="whatsapp-nav-btn"
              href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(directWhatsAppMsg)}`}
              target="_blank"
              rel="noreferrer"
            >
              <WhatsAppIcon width="17" height="17" />
              <span>Consultar</span>
            </a>
            <button
              ref={cartButtonRef}
              className="icon-button"
              type="button"
              aria-label={`Abrir carrito, ${cart.count} piezas`}
              onClick={() => setCartOpen(true)}
            >
              <BagIcon />
              {cart.count > 0 && <span className="cart-count">{cart.count}</span>}
            </button>
          </div>
        </div>
      </header>

      <div className="container pdp-container">
        {/* Breadcrumb */}
        <nav className="pdp-breadcrumb" aria-label="Ruta de navegación">
          <Link href="/">Inicio</Link>
          <span>/</span>
          <Link href="/#piezas">Catálogo</Link>
          <span>/</span>
          <span>{product.category}</span>
          <span>/</span>
          <strong>{product.title}</strong>
        </nav>

        {/* Tarjeta principal estilo MercadoLibre */}
        <section className="pdp-main-card">
          {/* Columna izquierda: Imagen con Zoom Lupa + Botón Ampliar */}
          <div className="pdp-gallery">
            <div className="pdp-thumb-strip" aria-label="Miniaturas">
              <button type="button" className="pdp-thumb is-active" onClick={openLightbox}>
                <img src={mainImage} alt={product.title} />
              </button>
            </div>

            <div className="pdp-stage-wrap">
              <div className="pdp-light-toggle" role="group" aria-label="Simulador de iluminación">
                <button
                  type="button"
                  className={`pdp-light-btn ${lightMode === "day" ? "is-active" : ""}`}
                  onClick={() => setLightMode("day")}
                >
                  <SunIcon width="15" height="15" />
                  <span>Luz Natural (Día)</span>
                </button>
                <button
                  type="button"
                  className={`pdp-light-btn ${lightMode === "candle" ? "is-active is-candle" : ""}`}
                  onClick={() => setLightMode("candle")}
                >
                  <FlameIcon width="15" height="15" />
                  <span>Luz Cálida / Vela (Noche)</span>
                </button>
              </div>

              <div
                ref={imageWrapRef}
                className={`pdp-image-stage ${lightMode === "candle" ? "is-candle-mode" : ""}`}
                onMouseEnter={() => setHoverZoomActive(true)}
                onMouseLeave={() => setHoverZoomActive(false)}
                onMouseMove={handleMouseMove}
                onClick={openLightbox}
                role="button"
                tabIndex={0}
                aria-label="Hacer zoom o ampliar imagen"
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openLightbox();
                  }
                }}
              >
                {lightMode === "candle" && <div className="pdp-candle-halo" aria-hidden="true" />}
                <img src={mainImage} alt={`${product.title}, pieza de vitrofusión`} className="pdp-main-image" />

                {hoverZoomActive && (
                  <div
                    className="pdp-zoom-lens"
                    style={{
                      left: `${zoomPos.x}%`,
                      top: `${zoomPos.y}%`,
                    }}
                    aria-hidden="true"
                  />
                )}

                <button
                  type="button"
                  className="pdp-expand-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    openLightbox();
                  }}
                  aria-label="Ampliar imagen en pantalla completa"
                >
                  <ExpandIcon width="16" height="16" />
                  <span>Ampliar</span>
                </button>
              </div>

              <p className="pdp-zoom-hint">
                <ZoomInIcon width="14" height="14" />
                <span>Pasá el mouse para hacer zoom · Clic para pantalla completa</span>
              </p>
            </div>

            {/* Panel lateral flotante de Zoom 2.4x estilo MercadoLibre (solo escritorio) */}
            {hoverZoomActive && (
              <div
                className="pdp-zoom-preview"
                style={{
                  backgroundImage: `url("${mainImage}")`,
                  backgroundPosition: `${zoomPos.x}% ${zoomPos.y}%`,
                }}
                aria-hidden="true"
              />
            )}
          </div>

          {/* Columna derecha: Información, Precio, Cantidad y Botones */}
          <div className="pdp-buy-box">
            <div className="pdp-buy-top">
              <span className="pdp-category-pill">{product.category}</span>
              <button
                type="button"
                className="pdp-share-btn"
                onClick={copyShareLink}
                title="Copiar enlace de esta pieza"
              >
                {copiedLink ? <CheckIcon width="14" height="14" /> : <ShareIcon width="14" height="14" />}
                <span>{copiedLink ? "¡Enlace copiado!" : "Compartir"}</span>
              </button>
            </div>

            <h1 className="pdp-title">{product.title}</h1>
            {product.subtitle && <p className="pdp-subtitle">{product.subtitle}</p>}

            <div className="pdp-price-block">
              <span className="pdp-price">
                {product.price_ars > 0 ? peso.format(product.price_ars) : "Precio a consultar"}
              </span>
              <span className={`status-pill ${product.stock > 0 ? "status-pill-ok" : "status-pill-off"}`}>
                {product.stock > 3
                  ? `Stock disponible (${product.stock} u.)`
                  : product.stock > 0
                    ? `¡Últimas ${product.stock} unidades!`
                    : "Disponible por encargo"}
              </span>
            </div>

            {/* Selector de cantidad */}
            {canAdd && (
              <div className="pdp-qty-row">
                <span className="pdp-qty-label">Cantidad:</span>
                <div className="quantity-control" style={{ marginTop: 0 }}>
                  <button
                    type="button"
                    aria-label="Restar unidad"
                    disabled={qty <= 1}
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                  >
                    <MinusIcon width="14" height="14" />
                  </button>
                  <span>{qty}</span>
                  <button
                    type="button"
                    aria-label="Sumar unidad"
                    disabled={qty >= remainingStock}
                    onClick={() => setQty((q) => Math.min(remainingStock, q + 1))}
                  >
                    <PlusIcon width="14" height="14" />
                  </button>
                </div>
                <span className="stock-note">({remainingStock} disponibles)</span>
              </div>
            )}

            {/* Botones principales */}
            <div className="pdp-cta-stack">
              <button
                type="button"
                className="button button-primary"
                style={{ width: "100%" }}
                disabled={!canAdd}
                onClick={handleAddToCart}
              >
                <BagIcon width="18" height="18" />
                <span>
                  {canAdd
                    ? addedNotice
                      ? "¡Agregado al carrito!"
                      : "Agregar al carrito"
                    : product.stock <= 0
                      ? "Sin stock disponible"
                      : inCartQty >= product.stock
                        ? "Máximo en carrito alcanzado"
                        : "Precio a definir"}
                </span>
              </button>

              <a
                className="button button-whatsapp"
                style={{ width: "100%" }}
                href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(directWhatsAppMsg)}`}
                target="_blank"
                rel="noreferrer"
              >
                <WhatsAppIcon width="18" height="18" />
                <span>Comprar / Consultar por WhatsApp</span>
              </a>
            </div>

            {/* Garantías y beneficios estilo MercadoLibre */}
            <div className="pdp-trust-box">
              <div className="pdp-trust-item">
                <FlameIcon width="18" height="18" />
                <div>
                  <strong>Horneado a 800°C</strong>
                  <span>No se quema ni se mancha con la brasa o ceniza.</span>
                </div>
              </div>
              <div className="pdp-trust-item">
                <TruckIcon width="18" height="18" />
                <div>
                  <strong>Envíos protegidos a todo el país</strong>
                  <span>Embalaje reforzado antigolpes para que llegue intacto.</span>
                </div>
              </div>
              <div className="pdp-trust-item">
                <ShieldIcon width="18" height="18" />
                <div>
                  <strong>Fácil limpieza</strong>
                  <span>Vidrio no poroso: lavable con agua tibia y detergente.</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Descripción completa y Ficha Técnica */}
        <section className="pdp-details-grid">
          <div className="pdp-detail-panel">
            <h2 className="pdp-section-heading">Descripción de la pieza</h2>
            <p className="pdp-full-description">
              {product.description ||
                "Pieza artesanal elaborada en nuestro taller mediante la técnica de vitrofusión. Cada lámina de vidrio es cortada a mano y fundida a más de 800°C junto a pigmentos minerales, logrando una pieza sólida, brillante e irrepetible."}
            </p>
          </div>

          <div className="pdp-detail-panel">
            <h2 className="pdp-section-heading">Características principales</h2>
            <table className="pdp-specs-table">
              <tbody>
                <tr>
                  <th>Marca</th>
                  <td>ALMA Objetos de Vidrio</td>
                </tr>
                <tr>
                  <th>Categoría</th>
                  <td>{product.category}</td>
                </tr>
                <tr>
                  <th>Técnica</th>
                  <td>Vitrofusión artesanal</td>
                </tr>
                <tr>
                  <th>Cocción</th>
                  <td>Horno cerámico / vítreo a 800°C</td>
                </tr>
                <tr>
                  <th>Material</th>
                  <td>Vidrio fundido con pigmentos minerales</td>
                </tr>
                <tr>
                  <th>Resistencia</th>
                  <td>Apto calor directo y limpieza con agua</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Piezas relacionadas */}
        {relatedProducts.length > 0 && (
          <section className="pdp-related">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 22 }}>
              <h2 className="pdp-section-heading" style={{ margin: 0 }}>
                Otras piezas que te pueden gustar
              </h2>
              <Link className="text-link" href="/#piezas" style={{ fontSize: 14 }}>
                Ver todo el catálogo
              </Link>
            </div>

            <div className="pdp-related-grid">
              {relatedProducts.map((rel) => (
                <Link key={rel.id} href={`/producto/${rel.slug}`} className="product-card">
                  <div className="product-image-wrap">
                    <img
                      className="product-image"
                      src={rel.image_url || "/images/pieza-referencia-plato.png"}
                      alt={rel.title}
                      loading="lazy"
                    />
                    <span className="product-tag">{rel.category}</span>
                  </div>
                  <div className="product-info">
                    <div>
                      <h3 className="product-name">{rel.title}</h3>
                      {rel.subtitle && <p className="product-subtitle">{rel.subtitle}</p>}
                    </div>
                    <p className="product-price">
                      {rel.price_ars > 0 ? peso.format(rel.price_ars) : "Consultar"}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Lightbox Pantalla Completa con Zoom Interactivo */}
      {lightboxOpen && (
        <div
          className="pdp-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`Vista ampliada de ${product.title}`}
          onClick={() => setLightboxOpen(false)}
        >
          <div className="pdp-lightbox-bar" onClick={(e) => e.stopPropagation()}>
            <span className="pdp-lightbox-title">{product.title}</span>
            <div className="pdp-lightbox-controls">
              <button
                type="button"
                aria-label="Alejar"
                disabled={lightboxScale <= 1}
                onClick={() => {
                  const next = Math.max(1, Number((lightboxScale - 0.5).toFixed(1)));
                  setLightboxScale(next);
                  if (next === 1) setPan({ x: 0, y: 0 });
                }}
              >
                <ZoomOutIcon width="18" height="18" />
              </button>
              <span className="pdp-lightbox-scale">{Math.round(lightboxScale * 100)}%</span>
              <button
                type="button"
                aria-label="Acercar"
                disabled={lightboxScale >= 3.5}
                onClick={() => setLightboxScale((s) => Math.min(3.5, Number((s + 0.5).toFixed(1))))}
              >
                <ZoomInIcon width="18" height="18" />
              </button>
              <button type="button" aria-label="Cerrar vista ampliada" onClick={() => setLightboxOpen(false)}>
                <CloseIcon width="20" height="20" />
              </button>
            </div>
          </div>

          <div
            className="pdp-lightbox-stage"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => {
              if (lightboxScale <= 1) return;
              setDragging(true);
              dragStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
            }}
            onMouseMove={(e) => {
              if (!dragging) return;
              setPan({
                x: dragStartRef.current.panX + (e.clientX - dragStartRef.current.x),
                y: dragStartRef.current.panY + (e.clientY - dragStartRef.current.y),
              });
            }}
            onMouseUp={() => setDragging(false)}
            onMouseLeave={() => setDragging(false)}
          >
            <img
              src={mainImage}
              alt={product.title}
              draggable={false}
              onClick={() => {
                if (lightboxScale === 1) {
                  setLightboxScale(2.2);
                } else if (!dragging) {
                  setLightboxScale(1);
                  setPan({ x: 0, y: 0 });
                }
              }}
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${lightboxScale})`,
                cursor: lightboxScale > 1 ? (dragging ? "grabbing" : "grab") : "zoom-in",
              }}
            />
          </div>
        </div>
      )}

      {/* Drawer del Carrito (compartido vía localStorage) */}
      {cartOpen && (
        <>
          <button className="drawer-backdrop" type="button" aria-label="Cerrar carrito" onClick={() => setCartOpen(false)} />
          <section className="drawer" role="dialog" aria-modal="true" aria-labelledby="pdp-cart-title">
            <div className="drawer-header">
              <h2 className="drawer-title" id="pdp-cart-title">
                Tu carrito <span className="product-subtitle">({cart.count})</span>
              </h2>
              <button className="icon-button" type="button" aria-label="Cerrar carrito" onClick={() => setCartOpen(false)}>
                <CloseIcon />
              </button>
            </div>
            <div className="drawer-body">
              {cartLines.length === 0 ? (
                <div className="empty-cart">
                  <BagEmptyIcon />
                  <p>Tu carrito está vacío.</p>
                </div>
              ) : (
                <>
                  {cartLines.map(({ product: item, quantity }) => (
                    <article className="cart-line" key={item.id}>
                      <img
                        className="cart-line-image"
                        src={item.image_url || "/images/pieza-referencia-plato.png"}
                        alt=""
                      />
                      <div>
                        <h3 className="cart-line-title">{item.title}</h3>
                        <p className="cart-line-meta">
                          {item.price_ars > 0 ? peso.format(item.price_ars) : "Precio a consultar"}
                        </p>
                        <div className="quantity-control">
                          <button type="button" onClick={() => cart.change(item.id, -1)}>
                            <MinusIcon width="14" height="14" />
                          </button>
                          <span>{quantity}</span>
                          <button
                            type="button"
                            disabled={quantity >= item.stock}
                            onClick={() => cart.change(item.id, 1)}
                          >
                            <PlusIcon width="14" height="14" />
                          </button>
                        </div>
                        <button
                          type="button"
                          className="text-link"
                          style={{ display: "block", marginTop: 6, border: 0, background: "transparent", padding: 0, fontSize: 12, cursor: "pointer", color: "var(--oxide)" }}
                          onClick={() => cart.remove(item.id)}
                        >
                          Quitar
                        </button>
                      </div>
                    </article>
                  ))}

                  <div className="cart-total" style={{ marginTop: 18 }}>
                    <span>Total estimado</span>
                    <strong>{peso.format(cartTotal)}</strong>
                  </div>

                  <button
                    className="button button-primary"
                    style={{ width: "100%" }}
                    type="button"
                    disabled={!canCheckout}
                    onClick={() => setCheckoutOpen(true)}
                  >
                    Continuar pedido por WhatsApp <ArrowIcon width="16" height="16" />
                  </button>

                  {checkoutOpen && (
                    <form className="checkout-form" onSubmit={submitOrder}>
                      <label className="field-label">
                        Nombre y apellido
                        <input
                          className="field-input"
                          required
                          value={checkoutFields.customerName}
                          onChange={(e) => setCheckoutFields({ ...checkoutFields, customerName: e.target.value })}
                        />
                      </label>
                      <label className="field-label">
                        Teléfono WhatsApp
                        <input
                          className="field-input"
                          required
                          type="tel"
                          value={checkoutFields.customerPhone}
                          onChange={(e) => setCheckoutFields({ ...checkoutFields, customerPhone: e.target.value })}
                        />
                      </label>
                      <label className="field-label">
                        Dirección o Localidad (Opcional)
                        <input
                          className="field-input"
                          value={checkoutFields.deliveryAddress}
                          onChange={(e) => setCheckoutFields({ ...checkoutFields, deliveryAddress: e.target.value })}
                        />
                      </label>
                      {checkoutError && <p className="form-error">{checkoutError}</p>}
                      <button className="button button-whatsapp" style={{ width: "100%" }} type="submit" disabled={checkoutBusy}>
                        {checkoutBusy ? "Preparando…" : "Enviar por WhatsApp"} <WhatsAppIcon width="17" height="17" />
                      </button>
                    </form>
                  )}
                </>
              )}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
