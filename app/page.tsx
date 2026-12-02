import Storefront from "@/components/storefront";
import { DEFAULT_STORE_SETTINGS, dbErrorMessage, getDatabase, getStoreSettings } from "@/lib/db";
import type { Product, StoreSettings } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let products: Product[] = [];
  let settings: StoreSettings = DEFAULT_STORE_SETTINGS;
  let databaseReady = false;
  let databaseMessage = "";

  try {
    const sql = await getDatabase();
    const [productRows, storeSettings] = await Promise.all([
      sql`
        SELECT id, slug, title, subtitle, description, category, price_ars, stock,
               CASE WHEN image_url LIKE 'data:image/%' THEN '/api/images/' || id || '?v=' || FLOOR(EXTRACT(EPOCH FROM updated_at) * 1000000)::bigint ELSE image_url END AS image_url,
               featured, active, created_at, updated_at
        FROM products WHERE active = TRUE
        ORDER BY featured DESC, created_at DESC
      `,
      getStoreSettings(sql),
    ]);
    products = productRows as unknown as Product[];
    settings = storeSettings;
    databaseReady = true;
  } catch (error) {
    databaseMessage = dbErrorMessage(error);
  }

  return (
    <Storefront
      initialProducts={products}
      initialSettings={settings}
      databaseReady={databaseReady}
      databaseMessage={databaseMessage}
    />
  );
}
