import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { dbErrorMessage, getDatabase, getStoreSettings } from "@/lib/db";

const ALLOWED_KEYS = ["whatsapp_number", "announcement_text", "instagram_url", "shipping_note"] as const;

export async function GET(request: NextRequest) {
  const denied = requireAdmin(request);
  if (denied) return denied;
  try {
    const sql = await getDatabase();
    const settings = await getStoreSettings(sql);
    return NextResponse.json({ settings });
  } catch (error) {
    return NextResponse.json({ error: dbErrorMessage(error) }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  const denied = requireAdmin(request);
  if (denied) return denied;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  try {
    const sql = await getDatabase();
    for (const key of ALLOWED_KEYS) {
      if (typeof body[key] === "string") {
        const value = body[key].trim().slice(0, 300);
        if (key === "whatsapp_number" && value.replace(/\D/g, "").length < 8) {
          return NextResponse.json({ error: "Ingresá un número de WhatsApp válido (mínimo 8 dígitos)." }, { status: 400 });
        }
        await sql`
          INSERT INTO store_settings (key, value, updated_at)
          VALUES (${key}, ${value}, NOW())
          ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
        `;
      }
    }
    const settings = await getStoreSettings(sql);
    return NextResponse.json({ settings });
  } catch (error) {
    return NextResponse.json({ error: dbErrorMessage(error) }, { status: 503 });
  }
}
