import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { dbErrorMessage, getDatabase } from "@/lib/db";

type RouteContext = { params: Promise<{ id: string }> };
const ALLOWED_STATUSES = new Set(["pendiente", "confirmado", "cancelado"]);

export async function PATCH(request: NextRequest, context: RouteContext) {
  const denied = requireAdmin(request);
  if (denied) return denied;
  const { id } = await context.params;

  let body: { status?: unknown };
  try {
    body = (await request.json()) as { status?: unknown };
  } catch {
    return NextResponse.json({ error: "Estado inválido." }, { status: 400 });
  }
  if (typeof body.status !== "string" || !ALLOWED_STATUSES.has(body.status)) {
    return NextResponse.json({ error: "Estado inválido." }, { status: 400 });
  }

  try {
    const sql = await getDatabase();
    const rows = (await sql`
      WITH target AS MATERIALIZED (
        SELECT id FROM orders WHERE id = ${id} AND status <> 'cancelado' FOR UPDATE
      ),
      updated AS (
        UPDATE orders o SET status = ${body.status}, updated_at = NOW()
        FROM target t WHERE o.id = t.id
        RETURNING o.id, o.status
      ),
      restored AS (
        UPDATE products p SET stock = p.stock + i.quantity, updated_at = NOW()
        FROM order_items i JOIN updated u ON u.id = i.order_id
        WHERE p.id = i.product_id AND ${body.status} = 'cancelado'
        RETURNING p.id
      )
      SELECT id, status FROM updated
    `) as unknown as { id: string; status: string }[];
    if (!rows[0]) return NextResponse.json({ error: "El pedido no existe o ya fue cancelado." }, { status: 404 });
    return NextResponse.json({ order: rows[0] });
  } catch (error) {
    return NextResponse.json({ error: dbErrorMessage(error) }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const denied = requireAdmin(request);
  if (denied) return denied;
  const { id } = await context.params;

  try {
    const sql = await getDatabase();
    const rows = (await sql`
      WITH target AS MATERIALIZED (
        SELECT id, status FROM orders WHERE id = ${id} FOR UPDATE
      ),
      restored AS (
        UPDATE products p SET stock = p.stock + i.quantity, updated_at = NOW()
        FROM order_items i JOIN target t ON t.id = i.order_id
        WHERE p.id = i.product_id AND t.status <> 'cancelado'
        RETURNING p.id
      ),
      deleted AS (
        DELETE FROM orders o USING target t WHERE o.id = t.id RETURNING o.id
      )
      SELECT id FROM deleted
    `) as unknown as { id: string }[];
    if (!rows[0]) return NextResponse.json({ error: "El pedido ya no existe." }, { status: 404 });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return NextResponse.json({ error: dbErrorMessage(error) }, { status: 503 });
  }
}
