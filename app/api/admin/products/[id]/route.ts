import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { dbErrorMessage, getDatabase } from "@/lib/db";
import { parseProductForm } from "@/lib/product-input";
import type { Product } from "@/lib/types";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: RouteContext) {
  const denied = requireAdmin(request);
  if (denied) return denied;
  const { id } = await context.params;

  const contentType = request.headers.get("content-type") ?? "";

  try {
    const sql = await getDatabase();

    // Actualización rápida desde la tabla (estado publicada, destacada, stock)
    if (contentType.includes("application/json")) {
      const body = (await request.json()) as {
        active?: unknown;
        featured?: unknown;
        stock?: unknown;
      };
      const current = (await sql`SELECT active, featured, stock FROM products WHERE id = ${id}`) as unknown as {
        active: boolean;
        featured: boolean;
        stock: number;
      }[];
      if (!current[0]) return NextResponse.json({ error: "La pieza ya no existe." }, { status: 404 });

      const nextActive = typeof body.active === "boolean" ? body.active : current[0].active;
      const nextFeatured = typeof body.featured === "boolean" ? body.featured : current[0].featured;
      const nextStock =
        typeof body.stock === "number" && Number.isSafeInteger(body.stock) && body.stock >= 0 && body.stock <= 1_000_000
          ? body.stock
          : current[0].stock;

      const rows = (await sql`
        UPDATE products SET
          active = ${nextActive},
          featured = ${nextFeatured},
          stock = ${nextStock},
          updated_at = NOW()
        WHERE id = ${id}
        RETURNING id, slug, title, subtitle, description, category, price_ars, stock,
                  CASE WHEN image_url LIKE 'data:image/%' THEN '/api/images/' || id || '?v=' || FLOOR(EXTRACT(EPOCH FROM updated_at) * 1000000)::bigint ELSE image_url END AS image_url,
                  featured, active, created_at, updated_at
      `) as unknown as Product[];
      return NextResponse.json({ product: rows[0] });
    }

    // Edición completa vía FormData
    const form = await request.formData();
    const current = (await sql`SELECT slug, image_url FROM products WHERE id = ${id}`) as unknown as {
      slug: string;
      image_url: string | null;
    }[];
    if (!current[0]) return NextResponse.json({ error: "La pieza ya no existe." }, { status: 404 });

    const parsed = await parseProductForm(form, current[0].image_url ?? "", current[0].slug);
    const rows = (await sql`
      UPDATE products SET
        slug = ${parsed.slug},
        title = ${parsed.input.title},
        subtitle = NULLIF(${parsed.input.subtitle}, ''),
        description = NULLIF(${parsed.input.description}, ''),
        category = ${parsed.input.category},
        price_ars = ${parsed.input.price_ars},
        stock = ${parsed.input.stock},
        image_url = NULLIF(${parsed.input.image_url}, ''),
        featured = ${parsed.input.featured},
        active = ${parsed.input.active},
        updated_at = NOW()
      WHERE id = ${id}
      RETURNING id, slug, title, subtitle, description, category, price_ars, stock,
                CASE WHEN image_url LIKE 'data:image/%' THEN '/api/images/' || id || '?v=' || FLOOR(EXTRACT(EPOCH FROM updated_at) * 1000000)::bigint ELSE image_url END AS image_url,
                featured, active, created_at, updated_at
    `) as unknown as Product[];
    return NextResponse.json({ product: rows[0] });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo actualizar la pieza.";
    const status = /Escribí|precio|stock|imagen|cargada|URL|3 MB|JPG|PNG|WebP|AVIF/i.test(message) ? 400 : 503;
    return NextResponse.json({ error: status === 400 ? message : dbErrorMessage(error) }, { status });
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const denied = requireAdmin(request);
  if (denied) return denied;
  const { id } = await context.params;
  try {
    const sql = await getDatabase();
    const rows = (await sql`DELETE FROM products WHERE id = ${id} RETURNING id`) as unknown as { id: string }[];
    if (!rows[0]) return NextResponse.json({ error: "La pieza ya no existe." }, { status: 404 });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return NextResponse.json({ error: dbErrorMessage(error) }, { status: 503 });
  }
}
