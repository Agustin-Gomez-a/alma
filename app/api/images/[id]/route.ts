import { NextRequest, NextResponse } from "next/server";
import { getDatabase } from "@/lib/db";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  try {
    const sql = await getDatabase();
    const rows = (await sql`SELECT image_url FROM products WHERE id = ${id}`) as unknown as { image_url: string | null }[];
    const image = rows[0]?.image_url;
    const match = image?.match(/^data:(image\/(?:jpeg|png|webp|avif));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) return NextResponse.json({ error: "No se encontró la imagen." }, { status: 404 });

    const bytes = Buffer.from(match[2], "base64");
    return new NextResponse(bytes, {
      headers: {
        "Content-Type": match[1],
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "No se pudo cargar la imagen." }, { status: 503 });
  }
}
