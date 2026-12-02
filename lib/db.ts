import { neon } from "@neondatabase/serverless";
import type { StoreSettings } from "@/lib/types";

type Sql = ReturnType<typeof neon>;

let sqlClient: Sql | null = null;
let schemaPromise: Promise<void> | null = null;

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  whatsapp_number: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "3815729055",
  announcement_text: "Taller de vitrofusión artística · Piezas únicas horneadas a 800°C · Envíos a todo el país",
  instagram_url: "",
  shipping_note: "Envíos protegidos a todo el país · Embalaje especial antigolpes · Consultas de lunes a sábados por WhatsApp.",
};

function getSql(): Sql {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error("Falta DATABASE_URL. Completá la conexión de Neon en .env.local.");
  }

  if (!sqlClient) sqlClient = neon(connectionString);
  return sqlClient;
}

async function createSchema(sql: Sql) {
  await sql`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      subtitle TEXT,
      description TEXT,
      category TEXT NOT NULL DEFAULT 'Piezas',
      price_ars INTEGER NOT NULL DEFAULT 0 CHECK (price_ars >= 0),
      stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
      image_url TEXT,
      featured BOOLEAN NOT NULL DEFAULT FALSE,
      active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_email TEXT,
      delivery_address TEXT,
      notes TEXT,
      total_ars INTEGER NOT NULL CHECK (total_ars >= 0),
      status TEXT NOT NULL DEFAULT 'pendiente'
        CHECK (status IN ('pendiente', 'confirmado', 'cancelado')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS order_items (
      id BIGSERIAL PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
      product_title TEXT NOT NULL,
      unit_price_ars INTEGER NOT NULL CHECK (unit_price_ars >= 0),
      quantity INTEGER NOT NULL CHECK (quantity > 0)
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS store_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`CREATE INDEX IF NOT EXISTS products_public_order_idx ON products (active, featured DESC, created_at DESC)`;
  await sql`CREATE INDEX IF NOT EXISTS orders_created_at_idx ON orders (created_at DESC)`;
  await sql`CREATE INDEX IF NOT EXISTS order_items_order_idx ON order_items (order_id)`;
}

export async function getDatabase() {
  const sql = getSql();
  if (!schemaPromise) {
    schemaPromise = createSchema(sql).catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }
  await schemaPromise;
  return sql;
}

export async function getStoreSettings(sql: Sql): Promise<StoreSettings> {
  const rows = (await sql`SELECT key, value FROM store_settings`) as unknown as { key: string; value: string }[];
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    whatsapp_number: map.get("whatsapp_number") ?? DEFAULT_STORE_SETTINGS.whatsapp_number,
    announcement_text: map.get("announcement_text") ?? DEFAULT_STORE_SETTINGS.announcement_text,
    instagram_url: map.get("instagram_url") ?? DEFAULT_STORE_SETTINGS.instagram_url,
    shipping_note: map.get("shipping_note") ?? DEFAULT_STORE_SETTINGS.shipping_note,
  };
}

export function dbErrorMessage(error: unknown) {
  if (error instanceof Error && error.message.includes("Falta DATABASE_URL")) {
    return "La conexión a Neon todavía no está configurada.";
  }
  return "No se pudo conectar con la base de datos. Revisá DATABASE_URL y volvé a intentar.";
}
