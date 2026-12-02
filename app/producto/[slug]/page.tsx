import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProductDetail from "@/components/product-detail";
import { DEFAULT_STORE_SETTINGS, getDatabase, getStoreSettings } from "@/lib/db";
import { DEFAULT_VITRO_PRODUCTS } from "@/lib/sample-products";
import type { Product, StoreSettings } from "@/lib/types";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
};

async function loadProductData(slug: string): Promise<{
  product: Product | null;
  related: Product[];
  allProducts: Product[];
  settings: StoreSettings;
}> {
  let dbProducts: Product[] = [];
  let settings: StoreSettings = DEFAULT_STORE_SETTINGS;

  try {
    const sql = await getDatabase();
    const [rows, storeSettings] = await Promise.all([
      sql`
        SELECT id, slug, title, subtitle, description, category, price_ars, stock,
               CASE WHEN image_url LIKE 'data:image/%' THEN '/api/images/' || id || '?v=' || FLOOR(EXTRACT(EPOCH FROM updated_at) * 1000000)::bigint ELSE image_url END AS image_url,
               featured, active, created_at, updated_at
        FROM products
        WHERE active = TRUE
        ORDER BY featured DESC, created_at DESC
      `,
      getStoreSettings(sql),
    ]);
    dbProducts = rows as unknown as Product[];
    settings = storeSettings;
  } catch {
    // Si la DB no está disponible, resolvemos contra las piezas de muestra
  }

  const combined =
    dbProducts.length === 0
      ? DEFAULT_VITRO_PRODUCTS
      : [
          ...dbProducts,
          ...DEFAULT_VITRO_PRODUCTS.filter((sample) => !dbProducts.some((p) => p.slug === sample.slug)),
        ];

  const product = combined.find((item) => item.slug === slug) ?? null;
  if (!product) {
    return { product: null, related: [], allProducts: combined, settings };
  }

  const related = combined
    .filter((item) => item.slug !== product.slug)
    .sort((a, b) => Number(b.category === product.category) - Number(a.category === product.category))
    .slice(0, 4);

  return { product, related, allProducts: combined, settings };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const { product } = await loadProductData(slug);
  if (!product) {
    return { title: "Pieza no encontrada — ALMA Vitrofusión" };
  }
  return {
    title: `${product.title} — ALMA Vitrofusión`,
    description:
      product.description ||
      product.subtitle ||
      `${product.title}, pieza artesanal de vitrofusión horneada a 800°C.`,
  };
}

export default async function ProductPage({ params }: PageProps) {
  const { slug } = await params;
  const { product, related, allProducts, settings } = await loadProductData(slug);

  if (!product) {
    notFound();
  }

  return (
    <ProductDetail
      product={product}
      relatedProducts={related}
      allProducts={allProducts}
      settings={settings}
    />
  );
}
