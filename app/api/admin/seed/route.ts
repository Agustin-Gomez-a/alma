import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { dbErrorMessage, getDatabase } from "@/lib/db";
import { DEFAULT_VITRO_PRODUCTS } from "@/lib/sample-products";

export async function POST(request: NextRequest) {
  const denied = requireAdmin(request);
  if (denied) return denied;

  try {
    const sql = await getDatabase();
    let inserted = 0;

    for (const item of DEFAULT_VITRO_PRODUCTS) {
      const id = randomUUID();
      const rows = (await sql`
        INSERT INTO products (
          id, slug, title, subtitle, description, category, price_ars,
          stock, image_url, featured, active
        ) VALUES (
          ${id}, ${item.slug}, ${item.title}, ${item.subtitle},
          ${item.description}, ${item.category}, ${item.price_ars},
          ${item.stock}, ${item.image_url}, ${item.featured}, ${item.active}
        )
        ON CONFLICT (slug) DO NOTHING
        RETURNING id
      `) as unknown as { id: string }[];
      if (rows[0]) inserted++;
    }

    return NextResponse.json({ inserted });
  } catch (error) {
    return NextResponse.json({ error: dbErrorMessage(error) }, { status: 503 });
  }
}
