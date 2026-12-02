import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { dbErrorMessage, getDatabase } from "@/lib/db";
import { parseProductForm } from "@/lib/product-input";
import type { Product } from "@/lib/types";

export async function GET(request: NextRequest) {
  const denied = requireAdmin(request);
  if (denied) return denied;
  try {
    const sql = await getDatabase();
    const products = (await sql`
      SELECT id, slug, title, subtitle, description, category, price_ars, stock,
             CASE WHEN image_url LIKE 'data:image/%' THEN '/api/images/' || id || '?v=' || FLOOR(EXTRACT(EPOCH FROM updated_at) * 1000000)::bigint ELSE image_url END AS image_url,
             featured, active, created_at, updated_at
      FROM products ORDER BY updated_at DESC
    `) as unknown as Product[];
    return NextResponse.json({ products });
  } catch (error) {
    return NextResponse.json({ error: dbErrorMessage(error) }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const denied = requireAdmin(request);
  if (denied) return denied;
  try {
    const form = await request.formData();
    const parsed = await parseProductForm(form);
    const sql = await getDatabase();
    const rows = (await sql`
      INSERT INTO products (
        id, slug, title, subtitle, description, category, price_ars,
        stock, image_url, featured, active
      ) VALUES (
        ${parsed.id}, ${parsed.slug}, ${parsed.input.title}, NULLIF(${parsed.input.subtitle}, ''),
        NULLIF(${parsed.input.description}, ''), ${parsed.input.category}, ${parsed.input.price_ars},
        ${parsed.input.stock}, NULLIF(${parsed.input.image_url}, ''), ${parsed.input.featured}, ${parsed.input.active}
      )
      RETURNING id, slug, title, subtitle, description, category, price_ars, stock,
                CASE WHEN image_url LIKE 'data:image/%' THEN '/api/images/' || id || '?v=' || FLOOR(EXTRACT(EPOCH FROM updated_at) * 1000000)::bigint ELSE image_url END AS image_url,
                featured, active, created_at, updated_at
    `) as unknown as Product[];
    return NextResponse.json({ product: rows[0] }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo guardar la pieza.";
    const status = /Escribí|precio|stock|imagen|cargada|URL|3 MB|JPG|PNG|WebP|AVIF/i.test(message) ? 400 : 503;
    return NextResponse.json({ error: status === 400 ? message : dbErrorMessage(error) }, { status });
  }
}
