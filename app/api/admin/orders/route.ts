import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { dbErrorMessage, getDatabase } from "@/lib/db";
import type { Order, OrderItem } from "@/lib/types";

export async function GET(request: NextRequest) {
  const denied = requireAdmin(request);
  if (denied) return denied;
  try {
    const sql = await getDatabase();
    const orders = (await sql`
      SELECT id, customer_name, customer_phone, customer_email, delivery_address,
             notes, total_ars, status, created_at
      FROM orders ORDER BY created_at DESC LIMIT 200
    `) as unknown as Omit<Order, "items">[];
    if (orders.length === 0) return NextResponse.json({ orders: [] });

    const ids = orders.map((order) => order.id);
    const items = (await sql`
      SELECT order_id, product_id, product_title, unit_price_ars, quantity
      FROM order_items WHERE order_id = ANY(${ids}::text[]) ORDER BY id
    `) as unknown as (OrderItem & { order_id: string })[];
    const itemsByOrder = new Map<string, OrderItem[]>();
    for (const item of items) {
      const list = itemsByOrder.get(item.order_id) ?? [];
      list.push({
        product_id: item.product_id,
        product_title: item.product_title,
        unit_price_ars: item.unit_price_ars,
        quantity: item.quantity,
      });
      itemsByOrder.set(item.order_id, list);
    }
    return NextResponse.json({
      orders: orders.map((order) => ({ ...order, items: itemsByOrder.get(order.id) ?? [] })),
    });
  } catch (error) {
    return NextResponse.json({ error: dbErrorMessage(error) }, { status: 503 });
  }
}
