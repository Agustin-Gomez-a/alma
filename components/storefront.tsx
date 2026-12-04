"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useCart } from "@/components/cart-context";
import {
  ArrowIcon,
  BagEmptyIcon,
  BagIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  CloseIcon,
  DiamondIcon,
  FlameIcon,
  InstagramIcon,
  LampIcon,
  LayersIcon,
  MenuIcon,
  MinusIcon,
  PaletteIcon,
  PlusIcon,
  RefreshIcon,
  ShieldIcon,
  SparklesIcon,
  SpinnerIcon,
  SunIcon,
  TruckIcon,
  WhatsAppIcon,
} from "@/components/icons";
import { normalizeWhatsAppNumber, peso } from "@/lib/format";
import { triggerFlyToCart } from "@/lib/fly-to-cart";
import { DEFAULT_VITRO_PRODUCTS } from "@/lib/sample-products";
import type { Product, StoreSettings } from "@/lib/types";

type Props = {
  initialProducts: Product[];
  initialSettings?: StoreSettings;
  databaseReady: boolean;
  databaseMessage: string;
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

const FALLBACK_SETTINGS: StoreSettings = {
  whatsapp_number: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "3815729055",
  announcement_text: "Taller de vitrofusión artística · Piezas únicas horneadas a 800°C · Envíos a todo el país",
  instagram_url: "",
  shipping_note: "Envíos protegidos a todo el país · Embalaje especial antigolpes · Consultas de lunes a sábados por WhatsApp.",
};

function mergeCatalogWithSamples(dbProducts: Product[]) {
  if (!dbProducts || dbProducts.length === 0) return DEFAULT_VITRO_PRODUCTS;
  const onlyTestItem = dbProducts.length === 1 && /pru[ie]ba/i.test(dbProducts[0].title);
  if (!onlyTestItem) return dbProducts;
  const dbSlugs = new Set(dbProducts.map((p) => p.slug));
  const supplemental = DEFAULT_VITRO_PRODUCTS.filter((p) => !dbSlugs.has(p.slug));
  return [...dbProducts, ...supplemental];
}

const SOUVENIR_PALETTES = [
  {
    id: "ambar",
    name: "Ámbar & Óxido",
    subtitle: "Cálido clásico",
    dot: "linear-gradient(135deg, #D97706 0%, #B9472A 100%)",
    glow: "radial-gradient(circle, rgba(217, 119, 6, 0.55) 0%, rgba(185, 71, 42, 0.3) 50%, transparent 75%)",
    filter: "sepia(0.18) saturate(1.28) contrast(1.04)",
  },
  {
    id: "esmeralda",
    name: "Esmeralda & Bosque",
    subtitle: "Verde profundo",
    dot: "linear-gradient(135deg, #10B981 0%, #1B4D3E 100%)",
    glow: "radial-gradient(circle, rgba(16, 185, 129, 0.5) 0%, rgba(27, 77, 62, 0.35) 50%, transparent 75%)",
    filter: "hue-rotate(115deg) saturate(1.18) brightness(0.98)",
  },
  {
    id: "cristal",
    name: "Cristal & Dorado",
    subtitle: "Ideal casamientos",
    dot: "linear-gradient(135deg, #FDE68A 0%, #C49129 100%)",
    glow: "radial-gradient(circle, rgba(253, 230, 138, 0.55) 0%, rgba(196, 145, 41, 0.32) 50%, transparent 75%)",
    filter: "saturate(0.85) brightness(1.12) contrast(1.06)",
  },
  {
    id: "turquesa",
    name: "Turquesa & Mar",
    subtitle: "Fresco y moderno",
    dot: "linear-gradient(135deg, #06B6D4 0%, #1E40AF 100%)",
    glow: "radial-gradient(circle, rgba(6, 182, 212, 0.52) 0%, rgba(30, 64, 175, 0.34) 50%, transparent 75%)",
    filter: "hue-rotate(175deg) saturate(1.22) brightness(1.02)",
  },
] as const;

const SOUVENIR_OCCASIONS = [
  "Casamiento",
  "15 Años / Bautismo",
  "Regalo Empresarial",
] as const;

const SPECIALTY_OPTIONS = [
  { name: "Porta Sahumerios", Icon: FlameIcon, desc: "Varillas, conos y palo santo con caída limpia" },
  { name: "Ceniceros", Icon: SunIcon, desc: "Resistentes al fuego y fáciles de lavar" },
  { name: "Luminarias & Fanales", Icon: LampIcon, desc: "Reflejos de luz y sombras de colores" },
  { name: "Platos & Bandejas", Icon: LayersIcon, desc: "Despojadores, centros de mesa y deco" },
  { name: "Todas", Icon: DiamondIcon, desc: "Explorar todo el catálogo de piezas" },
];

const FAQS = [
  {
    q: "¿El vidrio de vitrofusión se quema o mancha con el fuego?",
    a: "No. Nuestras piezas están fundidas en hornos especiales a más de 800°C. Resisten perfectamente la brasa de los sahumerios y las cenizas de los cigarrillos sin mancharse, opacarse ni romperse.",
  },
  {
    q: "¿Cómo se limpian los porta sahumerios y ceniceros?",
    a: "Es muy fácil: con agua tibia, una esponja suave y detergente común. La superficie de vidrio fundido no es porosa, así que la ceniza y los aceites salen al instante.",
  },
  {
    q: "¿Cómo se embalan las piezas para los envíos?",
    a: "Cada pieza se envuelve de forma individual con múltiples capas de plástico de burbujas, cartón rígido y caja reforzada rellena para amortiguar golpes. Garantizamos que llegue sana a cualquier punto del país.",
  },
  {
    q: "¿Hacen pedidos a medida o souvenirs para eventos?",
    a: "¡Sí! Realizamos souvenirs para casamientos, cumpleaños y regalos corporativos, eligiendo paletas de colores, tamaños y detalles personalizados. Consultanos por WhatsApp para coordinar cantidades y tiempos.",
  },
];

function visibleProductsCount(products: Product[], category: string, query: string) {
  const search = query.trim().toLocaleLowerCase("es-AR");
  return products.filter((product) => {
    const inCategory = category === "Todas" || product.category === category;
    const matches =
      !search ||
      `${product.title} ${product.subtitle ?? ""} ${product.description ?? ""}`
        .toLocaleLowerCase("es-AR")
        .includes(search);
    return inCategory && matches;
  }).length;
}

function ProductImage({ product }: { product: Product }) {
  const reference = "/images/pieza-referencia-plato.png";
  const image = product.image_url || reference;
  return (
    <img
      className="product-image"
      src={image}
      alt={`${product.title}, pieza de vitrofusión artesanal`}
      loading="lazy"
    />
  );
}

export default function Storefront({
  initialProducts,
  initialSettings = FALLBACK_SETTINGS,
  databaseReady,
  databaseMessage,
}: Props) {
  const mainRef = useRef<HTMLElement>(null);
  const heroFrameRef = useRef<HTMLDivElement>(null);
  const customStageRef = useRef<HTMLDivElement>(null);
  const cartButtonRef = useRef<HTMLButtonElement>(null);
  const [selectedPaletteId, setSelectedPaletteId] = useState<string>(SOUVENIR_PALETTES[0].id);
  const [selectedOccasion, setSelectedOccasion] = useState<string>(SOUVENIR_OCCASIONS[0]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Todas");
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  // Pantalla de carga "El Horno a 800°C" (3 segundos para apreciar cada etapa)
  const [isPageLoading, setIsPageLoading] = useState(true);
  const [loaderRunId, setLoaderRunId] = useState(1);
  const [loaderProgress, setLoaderProgress] = useState(0);
  const loaderDuration = 3000;

  const settings = initialSettings || FALLBACK_SETTINGS;
  const allProducts = useMemo(() => mergeCatalogWithSamples(initialProducts), [initialProducts]);

  const [products, setProducts] = useState<Product[]>(allProducts);
  const [productError, setProductError] = useState("");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutFields, setCheckoutFields] = useState(EMPTY_CHECKOUT);
  const [checkoutError, setCheckoutError] = useState("");
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const cart = useCart();

  // Temporizador de 3 segundos (3000ms) para apreciar "El Horno a 800°C"
  useEffect(() => {
    if (!isPageLoading) return;
    setLoaderProgress(0);
    const startedAt = Date.now();

    const interval = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const pct = Math.min(100, Math.round((elapsed / loaderDuration) * 100));
      setLoaderProgress(pct);
    }, 30);

    const timer = window.setTimeout(() => {
      setLoaderProgress(100);
      setIsPageLoading(false);
    }, loaderDuration);

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timer);
    };
  }, [isPageLoading, loaderRunId]);

  // Animaciones profesionales de scroll con GSAP + ScrollTrigger
  useEffect(() => {
    if (isPageLoading) return;
    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      // Barra de progreso de lectura superior
      gsap.to(".scroll-progress-bar", {
        scaleX: 1,
        ease: "none",
        scrollTrigger: {
          trigger: document.documentElement,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.25,
        },
      });

      // Coreografía de entrada del Hero
      gsap.from(".gsap-hero-item", {
        y: 28,
        opacity: 0,
        duration: 0.85,
        stagger: 0.09,
        ease: "power3.out",
        clearProps: "transform,opacity",
      });
      gsap.from(".gsap-hero-visual", {
        scale: 0.94,
        y: 24,
        opacity: 0,
        duration: 1.0,
        delay: 0.15,
        ease: "power3.out",
        clearProps: "transform,opacity",
      });

      // Parallax sutil en la imagen y badge flotante del Hero
      gsap.to(".hero-visual-frame img", {
        yPercent: 8,
        ease: "none",
        scrollTrigger: {
          trigger: ".hero-wrapper",
          start: "top top",
          end: "bottom top",
          scrub: true,
        },
      });
      gsap.to(".hero-floating-badge", {
        y: -26,
        ease: "none",
        scrollTrigger: {
          trigger: ".hero-wrapper",
          start: "top top",
          end: "bottom top",
          scrub: 0.6,
        },
      });

      // Especialidades del taller
      gsap.from(".specialty-card", {
        y: 30,
        scale: 0.95,
        opacity: 0,
        duration: 0.7,
        stagger: 0.08,
        ease: "power3.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: ".specialties-grid",
          start: "top 86%",
          once: true,
        },
      });

      // Cabeceras de sección
      gsap.utils.toArray<HTMLElement>(".gsap-section-head").forEach((head) => {
        gsap.from(head, {
          y: 28,
          opacity: 0,
          duration: 0.8,
          ease: "power3.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: head,
            start: "top 88%",
            once: true,
          },
        });
      });

      // Proceso artesanal a 800°C + Scrollytelling Térmico
      gsap.to(".process-progress-fill", {
        scaleX: 1,
        ease: "none",
        scrollTrigger: {
          trigger: "#proceso",
          start: "top 68%",
          end: "bottom 75%",
          scrub: 0.4,
        },
      });

      gsap.fromTo(
        ".process-thermal-furnace",
        { opacity: 0 },
        {
          opacity: 1,
          ease: "none",
          scrollTrigger: {
            trigger: "#proceso",
            start: "top 62%",
            end: "center 50%",
            scrub: 0.5,
          },
        }
      );

      gsap.fromTo(
        ".process-thermal-cooled",
        { opacity: 0 },
        {
          opacity: 1,
          ease: "none",
          scrollTrigger: {
            trigger: "#proceso",
            start: "center 46%",
            end: "bottom 70%",
            scrub: 0.5,
          },
        }
      );

      gsap.from(".process-card", {
        y: 36,
        opacity: 0,
        duration: 0.75,
        stagger: 0.12,
        ease: "power3.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: ".process-grid",
          start: "top 85%",
          once: true,
        },
      });

      // Banner de encargos a medida
      gsap.from(".custom-order-banner", {
        y: 34,
        scale: 0.97,
        opacity: 0,
        duration: 0.9,
        ease: "power3.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: ".custom-order-banner",
          start: "top 86%",
          once: true,
        },
      });

      // Preguntas frecuentes
      gsap.from(".faq-item", {
        y: 22,
        opacity: 0,
        duration: 0.65,
        stagger: 0.08,
        ease: "power2.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: ".faq-grid",
          start: "top 88%",
          once: true,
        },
      });
    }, mainRef);

    return () => ctx.revert();
  }, [isPageLoading, loaderRunId]);

  // Animación escalonada para tarjetas de producto al filtrar/cargar
  useEffect(() => {
    if (isPageLoading || visibleProductsCount(products, category, query) === 0) return;
    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      gsap.from(".product-card", {
        y: 32,
        scale: 0.97,
        opacity: 0,
        duration: 0.65,
        stagger: 0.08,
        ease: "power3.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: ".product-grid",
          start: "top 90%",
          once: true,
        },
      });
    }, mainRef);

    return () => ctx.revert();
  }, [products, category, query, isPageLoading]);

  function handleHeroMouseMove(event: React.MouseEvent<HTMLDivElement>) {
    if (typeof window === "undefined" || !window.matchMedia("(pointer: fine)").matches) return;
    const el = heroFrameRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const xPct = (event.clientX - rect.left) / rect.width;
    const yPct = (event.clientY - rect.top) / rect.height;
    const rotateY = (xPct - 0.5) * 10;
    const rotateX = (0.5 - yPct) * 10;
    el.style.setProperty("--tilt-x", `${rotateX.toFixed(2)}deg`);
    el.style.setProperty("--tilt-y", `${rotateY.toFixed(2)}deg`);
    el.style.setProperty("--glare-x", `${(xPct * 100).toFixed(1)}%`);
    el.style.setProperty("--glare-y", `${(yPct * 100).toFixed(1)}%`);
    el.style.setProperty("--glare-opacity", "1");
  }

  function handleHeroMouseLeave() {
    const el = heroFrameRef.current;
    if (!el) return;
    el.style.setProperty("--tilt-x", "0deg");
    el.style.setProperty("--tilt-y", "0deg");
    el.style.setProperty("--glare-opacity", "0");
  }

  function handleCustomMouseMove(event: React.MouseEvent<HTMLDivElement>) {
    if (typeof window === "undefined" || !window.matchMedia("(pointer: fine)").matches) return;
    const el = customStageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const xPct = (event.clientX - rect.left) / rect.width;
    const yPct = (event.clientY - rect.top) / rect.height;
    el.style.setProperty("--custom-tilt-x", `${((0.5 - yPct) * 11).toFixed(2)}deg`);
    el.style.setProperty("--custom-tilt-y", `${((xPct - 0.5) * 11).toFixed(2)}deg`);
  }

  function handleCustomMouseLeave() {
    const el = customStageRef.current;
    if (!el) return;
    el.style.setProperty("--custom-tilt-x", "0deg");
    el.style.setProperty("--custom-tilt-y", "0deg");
  }

  const activePalette = SOUVENIR_PALETTES.find((p) => p.id === selectedPaletteId) ?? SOUVENIR_PALETTES[0];
  const customWhatsAppMsg = `Hola ALMA! Me interesa pedir presupuesto de souvenirs/piezas en tonos ${activePalette.name} para un ${selectedOccasion}.`;

  function triggerPageLoad() {
    setMenuOpen(false);
    setCartOpen(false);
    setLoaderRunId((id) => id + 1);
    setIsPageLoading(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
    void refreshProducts();
  }

  const kilnTemp = Math.round(20 + (loaderProgress / 100) * 780);
  const kilnStageText =
    kilnTemp < 250
      ? "Cortando láminas de cristal..."
      : kilnTemp < 550
        ? "Fundiendo pigmentos y óxidos..."
        : "Alcanzando punto de fusión (800°C)...";

  useEffect(() => {
    if (!menuOpen && !cartOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setCartOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen, cartOpen]);

  const categories = useMemo(() => {
    const raw = ["Todas", ...new Set(products.map((item) => item.category).filter(Boolean))];
    return raw;
  }, [products]);

  const visibleProducts = useMemo(() => {
    const search = query.trim().toLocaleLowerCase("es-AR");
    return products.filter((product) => {
      const inCategory = category === "Todas" || product.category === category;
      const matches =
        !search ||
        `${product.title} ${product.subtitle ?? ""} ${product.description ?? ""}`
          .toLocaleLowerCase("es-AR")
          .includes(search);
      return inCategory && matches;
    });
  }, [products, category, query]);

  const cartLines = cart.items.flatMap((item) => {
    const product = products.find((candidate) => candidate.id === item.productId);
    return product ? [{ product, quantity: item.quantity }] : [];
  });

  const cartTotal = cartLines.reduce((sum, line) => sum + line.product.price_ars * line.quantity, 0);
  const canCheckout =
    cartLines.length > 0 &&
    cartLines.every((line) => line.product.price_ars > 0 && line.product.stock >= line.quantity);

  const whatsappNumber = normalizeWhatsAppNumber(settings.whatsapp_number || "3815729055");

  function handleSelectSpecialty(specName: string) {
    setCategory(specName);
    const element = document.getElementById("piezas");
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
  }

  async function refreshProducts() {
    setProductError("");
    try {
      const response = await fetch("/api/products", { cache: "no-store" });
      const body = (await response.json()) as { products?: Product[]; error?: string };
      if (!response.ok) throw new Error(body.error || "No pudimos actualizar el catálogo.");
      setProducts(mergeCatalogWithSamples(body.products ?? []));
    } catch (error) {
      setProductError(error instanceof Error ? error.message : "No pudimos actualizar el catálogo.");
    }
  }

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCheckoutError("");
    setCheckoutBusy(true);
    try {
      const dbLines = cartLines.filter(({ product }) => !product.id.startsWith("vitro-"));
      const sampleLines = cartLines.filter(({ product }) => product.id.startsWith("vitro-"));

      let orderCode = "ALMA-CONSULTA";
      let totalArs = cartTotal;
      let confirmedLines = cartLines.map(({ product, quantity }) => ({
        product_title: product.title,
        quantity,
        unit_price_ars: product.price_ars,
      }));

      if (dbLines.length > 0) {
        const response = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...checkoutFields,
            items: dbLines.map(({ product, quantity }) => ({ productId: product.id, quantity })),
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
          ...sampleLines.map(({ product, quantity }) => ({
            product_title: `${product.title} (muestra)`,
            quantity,
            unit_price_ars: product.price_ars,
          })),
        ];
        totalArs =
          body.order.total_ars +
          sampleLines.reduce((sum, { product, quantity }) => sum + product.price_ars * quantity, 0);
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
    <main className="page-shell" ref={mainRef}>
      {/* Barra de progreso de scroll GSAP */}
      <div className="scroll-progress-bar" aria-hidden="true" />

      {/* Pantalla de carga "El Horno a 800°C" */}
      <div
        className={`page-loader ${!isPageLoading ? "is-leaving" : ""}`}
        role="status"
        aria-live="polite"
        aria-hidden={!isPageLoading}
      >
        <div className="ambient-particles" aria-hidden="true">
          <span className="ambient-particle kiln-ember p1" />
          <span className="ambient-particle kiln-ember p2" />
          <span className="ambient-particle kiln-ember p3" />
          <span className="ambient-particle kiln-ember p4" />
          <span className="ambient-particle kiln-ember p5" />
          <span className="ambient-particle kiln-ember p6" />
        </div>

        <button
          type="button"
          className="page-loader-skip-corner"
          onClick={() => setIsPageLoading(false)}
        >
          Omitir
        </button>

        <div className="kiln-card">
          <div className="kiln-logo-wrap">
            <div
              className="kiln-liquid-glow"
              style={{
                opacity: 0.25 + (loaderProgress / 100) * 0.75,
                transform: `scale(${0.7 + (loaderProgress / 100) * 0.45})`,
              }}
              aria-hidden="true"
            />
            <img
              src="/images/alma-logo.png?v=3"
              alt="ALMA - Objetos de Vidrio"
              className="kiln-logo-img"
              style={{
                filter: `blur(${Math.max(0, 10 - (loaderProgress / 100) * 10).toFixed(1)}px) contrast(${(1.35 - (loaderProgress / 100) * 0.35).toFixed(2)})`,
                opacity: 0.45 + (loaderProgress / 100) * 0.55,
                transform: `scale(${(0.92 + (loaderProgress / 100) * 0.08).toFixed(3)})`,
              }}
            />
            {loaderProgress >= 95 && <div className="kiln-logo-sheen" aria-hidden="true" />}
          </div>

          <div className="kiln-temp-row">
            <FlameIcon width="18" height="18" style={{ color: "#F97316" }} />
            <span className="kiln-temp">{kilnTemp}°C</span>
          </div>

          <p className="kiln-stage-text">{kilnStageText}</p>

          <div className="kiln-bar" aria-hidden="true">
            <div
              key={loaderRunId}
              className="kiln-bar-fill"
              style={{ animationDuration: `${loaderDuration}ms` }}
            />
          </div>
        </div>
      </div>

      {/* Barra de anuncio superior animada */}
      <div className="announcement">
        <span className="announcement-dot" aria-hidden="true" />
        <span>{settings.announcement_text}</span>
      </div>

      {/* Header Sticky con efecto Glassmorphism */}
      <header className="site-header">
        <div className="container nav-row">
          {/* Logo y Marca Oficial */}
          <a className="brand" href="#inicio" aria-label="ALMA Objetos de Vidrio, inicio">
            <img
              src="/images/alma-logo.png?v=3"
              alt="ALMA - Objetos de Vidrio"
              className="brand-logo-img"
            />
          </a>

          {/* Navegación Principal de escritorio */}
          <nav className="nav-center" aria-label="Navegación principal">
            <a className="nav-link" href="#inicio">Inicio</a>
            <a className="nav-link" href="#piezas">Catálogo</a>
            <button
              type="button"
              className="nav-link has-badge"
              style={{ background: "transparent", border: 0, cursor: "pointer" }}
              onClick={() => handleSelectSpecialty("Porta Sahumerios")}
            >
              Porta Sahumerios <span className="nav-pill-badge">Popular</span>
            </button>
            <button
              type="button"
              className="nav-link"
              style={{ background: "transparent", border: 0, cursor: "pointer" }}
              onClick={() => handleSelectSpecialty("Ceniceros")}
            >
              Ceniceros
            </button>
            <a className="nav-link" href="#proceso">El Horno a 800°C</a>
            <a className="nav-link" href="#personalizados">A Medida</a>
            <a className="nav-link" href="#preguntas">Preguntas</a>
          </nav>

          {/* Acciones derecha: WhatsApp directo, Carrito y Menú móvil */}
          <div className="nav-actions">
            <a
              className="whatsapp-nav-btn"
              href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent("Hola! Vi las piezas de vitrofusión de ALMA y me gustaría hacer una consulta.")}`}
              target="_blank"
              rel="noreferrer"
              aria-label="Contactar por WhatsApp"
            >
              <WhatsAppIcon width="17" height="17" />
              <span>Consultar</span>
            </a>

            <button
              ref={cartButtonRef}
              className="icon-button"
              type="button"
              aria-label={`Abrir carrito, ${cart.count} piezas`}
              aria-expanded={cartOpen}
              onClick={() => { setCartOpen(true); setMenuOpen(false); }}
            >
              <BagIcon />
              {cart.count > 0 && <span className="cart-count" aria-hidden="true">{cart.count}</span>}
            </button>

            <button
              className="icon-button mobile-menu-btn"
              type="button"
              aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
              aria-expanded={menuOpen}
              onClick={() => { setMenuOpen(true); setCartOpen(false); }}
            >
              <MenuIcon />
            </button>
          </div>
        </div>
      </header>

      {/* =========================================================================
          HERO ENRIQUECIDO CON COLOR, LUCES Y ANIMACIONES
          ========================================================================= */}
      <section className="hero-wrapper" id="inicio">
        <div className="hero-glow-orb hero-glow-1" aria-hidden="true" />
        <div className="hero-glow-orb hero-glow-2" aria-hidden="true" />
        <div className="ambient-particles" aria-hidden="true">
          <span className="ambient-particle p1" />
          <span className="ambient-particle p2" />
          <span className="ambient-particle p3" />
          <span className="ambient-particle p4" />
          <span className="ambient-particle p5" />
          <span className="ambient-particle p6" />
        </div>

        <div className="container hero">
          <div className="hero-copy">
            <div className="hero-eyebrow gsap-hero-item">
              <FlameIcon width="15" height="15" />
              <span>Emprendimiento Artesanal de Vitrofusión</span>
            </div>

            <h1 className="hero-title gsap-hero-item">
              Vidrio fundido a <span className="hero-title-accent">800°C</span> con alma, luz y color.
            </h1>

            <p className="hero-text gsap-hero-item">
              Diseñamos porta sahumerios, ceniceros, luminarias y bandejas decorativas en vitrofusión. 
              Cada objeto pasa por el fuego para fundir capas de color irrepetibles que llenan de calidez tus espacios.
            </p>

            {/* Badges de características */}
            <div className="hero-badges-row gsap-hero-item">
              <span className="hero-feature-pill">
                <FlameIcon width="14" height="14" /> Horneado a 800°C
              </span>
              <span className="hero-feature-pill">
                <SparklesIcon width="14" height="14" /> Piezas 100% Únicas
              </span>
              <span className="hero-feature-pill">
                <ShieldIcon width="14" height="14" /> Resistente al fuego
              </span>
              <span className="hero-feature-pill">
                <TruckIcon width="14" height="14" /> Envíos seguros a todo el país
              </span>
            </div>

            <div className="hero-actions gsap-hero-item">
              <a className="button button-primary btn-shimmer" href="#piezas">
                Ver Catálogo de Piezas <ArrowIcon width="17" height="17" />
              </a>
              <a
                className="button button-whatsapp"
                href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent("Hola ALMA! Me gustaría encargar una pieza personalizada de vitrofusión.")}`}
                target="_blank"
                rel="noreferrer"
              >
                <WhatsAppIcon width="18" height="18" />
                Pedir a medida
              </a>
            </div>
          </div>

          {/* Visual Hero con marcos, Tilt 3D y reflejo de luz cálida */}
          <div className="hero-visual-wrapper gsap-hero-visual">
            <div
              ref={heroFrameRef}
              className="hero-visual-frame hero-tilt-frame"
              onMouseMove={handleHeroMouseMove}
              onMouseLeave={handleHeroMouseLeave}
            >
              <img
                src="/images/alma-hero.png"
                alt="Pieza escultórica de vitrofusión en tonos óxido, ámbar y esmeralda"
                fetchPriority="high"
              />
              <div className="hero-glare" aria-hidden="true" />
            </div>

            {/* Selector de paleta de color vitral flotante */}
            <div className="hero-color-strip">
              <span style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase" }}>Colores:</span>
              <span className="color-dot" style={{ background: "var(--oxide)" }} title="Óxido / Terracota" />
              <span className="color-dot" style={{ background: "var(--amber)" }} title="Ámbar cálido" />
              <span className="color-dot" style={{ background: "var(--green)" }} title="Verde Esmeralda" />
              <span className="color-dot" style={{ background: "var(--cobalt)" }} title="Azul Cobalto" />
            </div>

            {/* Badge flotante inferior */}
            <div className="hero-floating-badge">
              <img
                src="/images/alma-symbol.png?v=3"
                alt="ALMA Sello Artesanal"
                className="badge-symbol-img"
              />
              <div>
                <p className="badge-text-title">Taller Artesanal ALMA</p>
                <p className="badge-text-sub">Ceniceros · Porta Sahumerios · Deco</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          BARRA DE ESPECIALIDADES / CATEGORÍAS RÁPIDAS
          ========================================================================= */}
      <section className="specialties-section">
        <div className="container">
          <p className="specialties-title">Especialidades del Taller de Vitrofusión</p>
          <div className="specialties-grid">
            {SPECIALTY_OPTIONS.map((spec) => {
              const IconComp = spec.Icon;
              return (
                <button
                  key={spec.name}
                  type="button"
                  className={`specialty-card ${category === spec.name ? "is-active" : ""}`}
                  onClick={() => handleSelectSpecialty(spec.name)}
                >
                  <div className="specialty-icon-wrap" aria-hidden="true">
                    <IconComp width="21" height="21" />
                  </div>
                  <h3 className="specialty-name">{spec.name}</h3>
                  <p className="specialty-desc">{spec.desc}</p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* =========================================================================
          CATÁLOGO DE PRODUCTOS / PIEZAS
          ========================================================================= */}
      <section className="section" id="piezas">
        <div className="container">
          <div className="section-head gsap-section-head">
            <div>
              <span className="section-tag">Colección en Tienda</span>
              <h2 className="section-title">Piezas hechas con fuego, color y dedicación.</h2>
            </div>
            <p className="section-copy">
              Cada objeto es cortado, pulido y fusionado a mano. Elegí tu pieza favorita o sumala al carrito para coordinar por WhatsApp.
            </p>
          </div>

          {!databaseReady && (
            <p className="alert-line" role="status">
              {databaseMessage || "Mostrando piezas destacadas del taller."}
            </p>
          )}
          {productError && <p className="alert-line" role="alert">{productError}</p>}

          {/* Filtros de categoría y buscador */}
          <div className="catalog-tools">
            <div className="category-list" role="group" aria-label="Filtrar por categoría">
              {categories.map((item) => (
                <button
                  className="category-button"
                  key={item}
                  type="button"
                  aria-pressed={category === item}
                  onClick={() => setCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>

            <label className="sr-only" htmlFor="catalog-search">Buscar piezas</label>
            <input
              id="catalog-search"
              className="search-field"
              type="search"
              placeholder="Buscar cenicero, sahumerio..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>

          {/* Grilla de productos */}
          {visibleProducts.length > 0 ? (
            <div className="product-grid">
              {visibleProducts.map((product) => {
                const canAdd = product.price_ars > 0 && product.stock > 0;
                const quantityInCart = cart.items.find((item) => item.productId === product.id)?.quantity ?? 0;
                const hasRoom = quantityInCart < product.stock;

                return (
                  <article className="product-card" key={product.id}>
                    <Link href={`/producto/${product.slug}`} className="product-image-wrap" style={{ display: "block" }}>
                      <ProductImage product={product} />
                      <span className="product-tag">{product.category}</span>
                    </Link>

                    <div className="product-info">
                      <div>
                        <h3 className="product-name">
                          <Link href={`/producto/${product.slug}`} className="product-name-link">
                            {product.title}
                          </Link>
                        </h3>
                        {product.subtitle && <p className="product-subtitle">{product.subtitle}</p>}
                        {product.description && <p className="product-description">{product.description}</p>}
                      </div>
                      <p className="product-price">
                        {product.price_ars > 0 ? peso.format(product.price_ars) : "A consultar"}
                      </p>
                    </div>

                    <div className="product-actions">
                      <Link href={`/producto/${product.slug}`} className="text-link" style={{ fontSize: 13, fontWeight: 600 }}>
                        Ver detalle
                      </Link>
                      <button
                        className="button button-small button-primary"
                        type="button"
                        disabled={!canAdd || !hasRoom}
                        onClick={(event) => {
                          triggerFlyToCart(event.currentTarget, cartButtonRef.current);
                          cart.add(product.id);
                        }}
                      >
                        {hasRoom ? "Sumar al carrito" : "En el carrito"}
                        <PlusIcon width="15" height="15" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="empty-catalog">
              <h3>No encontramos piezas con ese criterio.</h3>
              <p>Probá buscando otra palabra o seleccioná otra categoría de arriba.</p>
              <button className="button button-small" type="button" onClick={() => { setQuery(""); setCategory("Todas"); }}>
                Ver todas las piezas
              </button>
            </div>
          )}

          <div style={{ textAlign: "center", marginTop: 36 }}>
            <button
              className="reload-page-btn"
              type="button"
              onClick={triggerPageLoad}
            >
              <RefreshIcon width="15" height="15" />
              <span>Cargar página y actualizar catálogo</span>
            </button>
          </div>
        </div>
      </section>

      {/* =========================================================================
          EL PROCESO ARTESANAL A 800°C (Timeline con animación)
          ========================================================================= */}
      <section className="section section-soft process-section-thermal" id="proceso">
        <div className="process-thermal-bg process-thermal-furnace" aria-hidden="true" />
        <div className="process-thermal-bg process-thermal-cooled" aria-hidden="true" />
        <div className="container" style={{ position: "relative", zIndex: 1 }}>
          <div className="section-head gsap-section-head">
            <div>
              <span className="section-tag">El Arte del Fuego</span>
              <h2 className="section-title">Cómo nace cada pieza de vitrofusión.</h2>
            </div>
            <p className="section-copy">
              A diferencia del vidrio industrial, cada una de nuestras piezas atraviesa un proceso manual de más de 24 horas entre corte, diseño y cocción térmica.
            </p>
          </div>

          <div className="process-grid-wrap">
            <div className="process-progress-track" aria-hidden="true">
              <div className="process-progress-fill" />
            </div>
            <div className="process-grid">
            <div className="process-card">
              <span className="process-num">01</span>
              <h3 className="process-title">Corte & Pulido</h3>
              <p className="process-desc">
                Seleccionamos láminas de vidrio puro y las cortamos a mano con puntas de diamante según el diseño del cenicero, porta sahumerio o bandeja.
              </p>
            </div>

            <div className="process-card">
              <span className="process-num">02</span>
              <h3 className="process-title">Esmaltes & Pigmentos</h3>
              <p className="process-desc">
                Aplicamos óxidos minerales, hilos de vidrio y virutas metálicas en capas intermedias. Los colores se fusionan creando efectos de luz únicos.
              </p>
            </div>

            <div className="process-card">
              <span className="process-num">03</span>
              <h3 className="process-title">El Horno a 800°C</h3>
              <p className="process-desc">
                La pieza ingresa al horno donde alcanza temperaturas de entre 780°C y 820°C. El vidrio se vuelve líquido y se une en un solo bloque indestructible.
              </p>
            </div>

            <div className="process-card">
              <span className="process-num">04</span>
              <h3 className="process-title">Recocido & Templado</h3>
              <p className="process-desc">
                El enfriamiento gradual dura más de 12 horas para eliminar tensiones internas. El resultado es una pieza sólida, brillante y eterna.
              </p>
            </div>
          </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          BANNER DE ENCARGOS PERSONALIZADOS & SOUVENIRS (2 COLUMNAS + CONFIGURADOR)
          ========================================================================= */}
      <section className="container" id="personalizados" style={{ paddingBlock: 40 }}>
        <div className="custom-order-banner">
          <div className="custom-order-grid">
            <div className="custom-order-copy">
              <span className="custom-order-tag">Pedidos a medida & Souvenirs</span>
              <h2 className="custom-order-title">
                ¿Buscás una pieza en colores específicos o souvenirs para un evento?
              </h2>
              <p className="custom-order-text">
                Realizamos porta sahumerios, ceniceros y portavelas personalizados para casamientos, cumpleaños de 15, bautismos o regalos de fin de año.
                Probá combinaciones en vivo y pedí tu presupuesto directo.
              </p>

              <div className="custom-badges-row">
                <span className="custom-glass-badge">
                  <PaletteIcon width="14" height="14" /> Colores a elección
                </span>
                <span className="custom-glass-badge">
                  <SparklesIcon width="14" height="14" /> Packaging para eventos
                </span>
                <span className="custom-glass-badge">
                  <TruckIcon width="14" height="14" /> Envíos protegidos
                </span>
              </div>
            </div>

            <div className="custom-order-configurator">
              <div className="custom-ambient-glow" style={{ background: activePalette.glow }} aria-hidden="true" />
              <div
                ref={customStageRef}
                className="custom-preview-stage"
                onMouseMove={handleCustomMouseMove}
                onMouseLeave={handleCustomMouseLeave}
              >
                <img
                  src="/images/pieza-referencia-plato.png"
                  alt={`Muestra de vitrofusión en tonos ${activePalette.name}`}
                  className="custom-preview-img"
                  style={{ filter: activePalette.filter }}
                />
                <span className="custom-preview-pill">
                  {activePalette.name} · {selectedOccasion}
                </span>
              </div>

              <div className="custom-controls-box">
                <div className="custom-control-group">
                  <span className="custom-control-label">1. Elegí una paleta de vidrio:</span>
                  <div className="custom-palette-row" role="group" aria-label="Paletas de vidrio">
                    {SOUVENIR_PALETTES.map((pal) => (
                      <button
                        key={pal.id}
                        type="button"
                        className={`custom-palette-btn ${selectedPaletteId === pal.id ? "is-active" : ""}`}
                        onClick={() => setSelectedPaletteId(pal.id)}
                        aria-pressed={selectedPaletteId === pal.id}
                        title={`${pal.name} (${pal.subtitle})`}
                      >
                        <span className="custom-palette-dot" style={{ background: pal.dot }} />
                        <span>{pal.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="custom-control-group">
                  <span className="custom-control-label">2. Ocasión del evento:</span>
                  <div className="custom-occasion-row" role="group" aria-label="Ocasión">
                    {SOUVENIR_OCCASIONS.map((occ) => (
                      <button
                        key={occ}
                        type="button"
                        className={`custom-occasion-btn ${selectedOccasion === occ ? "is-active" : ""}`}
                        onClick={() => setSelectedOccasion(occ)}
                        aria-pressed={selectedOccasion === occ}
                      >
                        {occ}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="custom-order-actions">
              <a
                className="button button-whatsapp btn-shimmer"
                href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(customWhatsAppMsg)}`}
                target="_blank"
                rel="noreferrer"
              >
                <WhatsAppIcon width="19" height="19" />
                Pedir presupuesto por WhatsApp
              </a>
              <a
                className="button"
                style={{ borderColor: "rgba(255,255,255,0.45)", color: "#FFFFFF" }}
                href="#piezas"
              >
                Ver modelos disponibles
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          PREGUNTAS FRECUENTES (FAQ Acordeón)
          ========================================================================= */}
      <section className="section" id="preguntas">
        <div className="container">
          <div className="section-head gsap-section-head" style={{ textAlign: "center", display: "block" }}>
            <span className="section-tag" style={{ margin: "0 auto 8px" }}>Dudas habituales</span>
            <h2 className="section-title" style={{ margin: "0 auto" }}>Preguntas Frecuentes</h2>
          </div>

          <div className="faq-grid">
            {FAQS.map((faq, index) => {
              const isOpen = openFaq === index;
              return (
                <div key={index} className={`faq-item ${isOpen ? "is-open" : ""}`}>
                  <button
                    type="button"
                    className="faq-question"
                    onClick={() => setOpenFaq(isOpen ? null : index)}
                    aria-expanded={isOpen}
                  >
                    <span>{faq.q}</span>
                    <span className="faq-icon" aria-hidden="true">
                      <ChevronDownIcon width="18" height="18" />
                    </span>
                  </button>
                  {isOpen && <div className="faq-answer">{faq.a}</div>}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =========================================================================
          FOOTER COMPLETO Y ENRIQUECIDO
          ========================================================================= */}
      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <img
                src="/images/alma-logo.png?v=3"
                alt="ALMA - Objetos de Vidrio"
                className="footer-logo-img"
              />
              <p className="footer-brand-bio">
                Taller artesanal de piezas de vitrofusión fundidas a 800°C. Objetos únicos para regalar y disfrutar todos los días con luz y color propio.
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                <a
                  className="whatsapp-nav-btn"
                  href={`https://wa.me/${whatsappNumber}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ fontSize: 13, padding: "6px 14px" }}
                >
                  <WhatsAppIcon width="16" height="16" /> WhatsApp Directo
                </a>
                {settings.instagram_url && (
                  <a
                    className="button button-small"
                    href={settings.instagram_url.startsWith("http") ? settings.instagram_url : `https://instagram.com/${settings.instagram_url.replace(/^@/, "")}`}
                    target="_blank"
                    rel="noreferrer"
                    style={{ minHeight: 34, padding: "6px 14px", borderRadius: 30, fontSize: 13 }}
                  >
                    <InstagramIcon width="15" height="15" />
                    Instagram
                  </a>
                )}
              </div>
            </div>

            <div>
              <h4 className="footer-col-title">Especialidades</h4>
              <ul className="footer-links">
                <li><button type="button" style={{ background: "transparent", border: 0, padding: 0, cursor: "pointer", color: "inherit", font: "inherit" }} onClick={() => handleSelectSpecialty("Porta Sahumerios")}>Porta Sahumerios</button></li>
                <li><button type="button" style={{ background: "transparent", border: 0, padding: 0, cursor: "pointer", color: "inherit", font: "inherit" }} onClick={() => handleSelectSpecialty("Ceniceros")}>Ceniceros de Diseño</button></li>
                <li><button type="button" style={{ background: "transparent", border: 0, padding: 0, cursor: "pointer", color: "inherit", font: "inherit" }} onClick={() => handleSelectSpecialty("Luminarias & Fanales")}>Fanales & Portavelas</button></li>
                <li><button type="button" style={{ background: "transparent", border: 0, padding: 0, cursor: "pointer", color: "inherit", font: "inherit" }} onClick={() => handleSelectSpecialty("Platos & Bandejas")}>Bandejas & Platos</button></li>
              </ul>
            </div>

            <div>
              <h4 className="footer-col-title">Navegación</h4>
              <ul className="footer-links">
                <li><a href="#inicio">Inicio</a></li>
                <li><a href="#piezas">Catálogo</a></li>
                <li><a href="#proceso">Proceso de fundición</a></li>
                <li><a href="#personalizados">Encargos a medida</a></li>
                <li><a href="#preguntas">Preguntas Frecuentes</a></li>
                <li><a href="/admin">Panel Administrador</a></li>
              </ul>
            </div>

            <div>
              <h4 className="footer-col-title">Atención & Envíos</h4>
              <p style={{ fontSize: 14, color: "var(--ink-soft)", margin: "0 0 10px", lineHeight: 1.55 }}>
                {settings.shipping_note}
              </p>
            </div>
          </div>

          <div className="footer-bottom-row">
            <span>© {new Date().getFullYear()} ALMA Vitrofusión. Hecho con dedicación y fuego.</span>
            <span>Piezas artesanales argentinas</span>
          </div>
        </div>
      </footer>

      {/* =========================================================================
          DRAWER MENÚ MÓVIL
          ========================================================================= */}
      {menuOpen && (
        <>
          <button className="drawer-backdrop" type="button" aria-label="Cerrar menú" onClick={() => setMenuOpen(false)} />
          <section className="drawer drawer-menu" id="main-menu" role="dialog" aria-modal="true" aria-label="Menú principal de ALMA">
            <div className="drawer-header">
              <img
                src="/images/alma-logo.png?v=3"
                alt="ALMA - Objetos de Vidrio"
                className="drawer-logo-img"
              />
              <button className="icon-button" type="button" aria-label="Cerrar menú" onClick={() => setMenuOpen(false)}>
                <CloseIcon />
              </button>
            </div>
            <nav className="drawer-body" aria-label="Menú principal">
              <a className="drawer-link" href="#inicio" onClick={() => setMenuOpen(false)}>
                Inicio <ArrowIcon width="17" height="17" />
              </a>
              <a className="drawer-link" href="#piezas" onClick={() => setMenuOpen(false)}>
                Catálogo completo <ArrowIcon width="17" height="17" />
              </a>
              <button
                type="button"
                className="drawer-link"
                style={{ width: "100%", background: "transparent", border: 0, padding: 0, textAlign: "left", cursor: "pointer" }}
                onClick={() => { setMenuOpen(false); handleSelectSpecialty("Porta Sahumerios"); }}
              >
                Porta Sahumerios <ArrowIcon width="17" height="17" />
              </button>
              <button
                type="button"
                className="drawer-link"
                style={{ width: "100%", background: "transparent", border: 0, padding: 0, textAlign: "left", cursor: "pointer" }}
                onClick={() => { setMenuOpen(false); handleSelectSpecialty("Ceniceros"); }}
              >
                Ceniceros <ArrowIcon width="17" height="17" />
              </button>
              <a className="drawer-link" href="#proceso" onClick={() => setMenuOpen(false)}>
                El Horno a 800°C <ArrowIcon width="17" height="17" />
              </a>
              <a className="drawer-link" href="#personalizados" onClick={() => setMenuOpen(false)}>
                A Medida & Souvenirs <ArrowIcon width="17" height="17" />
              </a>
              <a className="drawer-link" href="#preguntas" onClick={() => setMenuOpen(false)}>
                Preguntas Frecuentes <ArrowIcon width="17" height="17" />
              </a>
              <a className="drawer-link" href="/admin" onClick={() => setMenuOpen(false)}>
                Panel Administrador <ArrowIcon width="17" height="17" />
              </a>
            </nav>
            <div className="drawer-footer" style={{ display: "grid", gap: 10 }}>
              <button
                type="button"
                className="button button-small"
                style={{ width: "100%" }}
                onClick={triggerPageLoad}
              >
                <RefreshIcon width="16" height="16" /> Cargar página (3s)
              </button>
              <a
                className="button button-whatsapp"
                style={{ width: "100%" }}
                href={`https://wa.me/${whatsappNumber}`}
                target="_blank"
                rel="noreferrer"
              >
                <WhatsAppIcon width="18" height="18" /> Hablar por WhatsApp
              </a>
            </div>
          </section>
        </>
      )}

      {/* =========================================================================
          DRAWER CARRITO DE COMPRAS
          ========================================================================= */}
      {cartOpen && (
        <>
          <button className="drawer-backdrop" type="button" aria-label="Cerrar carrito" onClick={() => setCartOpen(false)} />
          <section className="drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title">
            <div className="drawer-header">
              <h2 className="drawer-title" id="cart-title">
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
                  <button className="button button-small" type="button" onClick={() => setCartOpen(false)}>
                    Explorar piezas de vitrofusión
                  </button>
                </div>
              ) : (
                <>
                  {cartLines.map(({ product, quantity }) => (
                    <article className="cart-line" key={product.id}>
                      {product.image_url ? (
                        <img className="cart-line-image" src={product.image_url} alt="" loading="lazy" />
                      ) : (
                        <div className="cart-line-image" />
                      )}
                      <div>
                        <h3 className="cart-line-title">{product.title}</h3>
                        <p className="cart-line-meta">
                          {product.price_ars > 0 ? peso.format(product.price_ars) : "Precio a consultar"}
                        </p>
                        <div className="quantity-control" aria-label={`Cantidad de ${product.title}`}>
                          <button
                            type="button"
                            aria-label={`Quitar una unidad de ${product.title}`}
                            onClick={() => cart.change(product.id, -1)}
                          >
                            <MinusIcon width="14" height="14" />
                          </button>
                          <span>{quantity}</span>
                          <button
                            type="button"
                            aria-label={`Agregar una unidad de ${product.title}`}
                            disabled={quantity >= product.stock}
                            onClick={() => cart.change(product.id, 1)}
                          >
                            <PlusIcon width="14" height="14" />
                          </button>
                        </div>
                        <button
                          className="text-link"
                          style={{
                            display: "block",
                            marginTop: 6,
                            border: 0,
                            background: "transparent",
                            padding: 0,
                            fontSize: 12,
                            cursor: "pointer",
                            color: "var(--oxide)",
                          }}
                          type="button"
                          onClick={() => cart.remove(product.id)}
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
                  <p className="cart-note">
                    Al confirmar, se abrirá WhatsApp con el detalle de las piezas listas para coordinar entrega y pago.
                  </p>

                  {checkoutOpen && (
                    <CheckoutForm
                      fields={checkoutFields}
                      onChange={setCheckoutFields}
                      onClose={() => setCheckoutOpen(false)}
                      onSubmit={submitOrder}
                      error={checkoutError}
                      busy={checkoutBusy}
                    />
                  )}
                </>
              )}
            </div>
            {cartLines.length > 0 && (
              <div className="drawer-footer">
                <button
                  className="text-link"
                  style={{ border: 0, background: "transparent", padding: 0, cursor: "pointer" }}
                  type="button"
                  onClick={() => cart.clear()}
                >
                  Vaciar carrito
                </button>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}

function CheckoutForm({
  fields,
  onChange,
  onClose,
  onSubmit,
  error,
  busy,
}: {
  fields: CheckoutFields;
  onChange: (fields: CheckoutFields) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  error: string;
  busy: boolean;
}) {
  function update(key: keyof CheckoutFields, value: string) {
    onChange({ ...fields, [key]: value });
  }

  return (
    <form className="checkout-form" onSubmit={onSubmit}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, paddingTop: 12, borderTop: "1px solid var(--line)" }}>
        <h3 className="cart-line-title" style={{ fontSize: 20 }}>Datos de contacto</h3>
        <button className="text-link" type="button" style={{ border: 0, background: "transparent", padding: 0, cursor: "pointer" }} onClick={onClose}>
          Volver
        </button>
      </div>
      <label className="field-label">
        Nombre y apellido
        <input className="field-input" required autoComplete="name" value={fields.customerName} onChange={(event) => update("customerName", event.target.value)} />
      </label>
      <label className="field-label">
        Teléfono WhatsApp
        <input className="field-input" required type="tel" autoComplete="tel" placeholder="Ej: 3815729055" value={fields.customerPhone} onChange={(event) => update("customerPhone", event.target.value)} />
      </label>
      <label className="field-label">
        Correo electrónico <span className="product-subtitle">Opcional</span>
        <input className="field-input" type="email" autoComplete="email" value={fields.customerEmail} onChange={(event) => update("customerEmail", event.target.value)} />
      </label>
      <label className="field-label">
        Dirección o Localidad de entrega <span className="product-subtitle">Opcional</span>
        <input className="field-input" autoComplete="street-address" value={fields.deliveryAddress} onChange={(event) => update("deliveryAddress", event.target.value)} />
      </label>
      <label className="field-label">
        Notas para el taller <span className="product-subtitle">Opcional (colores deseados, etc.)</span>
        <textarea className="field-textarea" value={fields.notes} onChange={(event) => update("notes", event.target.value)} />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button button-whatsapp" style={{ width: "100%", justifyContent: "center" }} type="submit" disabled={busy}>
        {busy ? "Preparando pedido…" : "Enviar pedido por WhatsApp"}
        <WhatsAppIcon width="17" height="17" />
      </button>
    </form>
  );
}
