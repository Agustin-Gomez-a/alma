import { NextResponse } from "next/server";
import { dbErrorMessage, getDatabase } from "@/lib/db";
import type { Product } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sql = await getDatabase();
    const products = (await sql`
      SELECT id, slug, title, subtitle, description, category, price_ars, stock,
             CASE WHEN image_url LIKE 'data:image/%' THEN '/api/images/' || id || '?v=' || FLOOR(EXTRACT(EPOCH FROM updated_at) * 1000000)::bigint ELSE image_url END AS image_url,
             featured, active, created_at, updated_at
      FROM products
      WHERE active = TRUE
      ORDER BY featured DESC, created_at DESC
    `) as unknown as Product[];
    return NextResponse.json({ products });
  } catch (error) {
    return NextResponse.json({ error: dbErrorMessage(error) }, { status: 503 });
  }
}
