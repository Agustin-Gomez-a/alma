import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { dbErrorMessage, getDatabase } from "@/lib/db";

type CheckoutBody = {
  customerName?: unknown;
  customerPhone?: unknown;
  customerEmail?: unknown;
  deliveryAddress?: unknown;
  notes?: unknown;
  items?: unknown;
};

function shortText(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function POST(request: Request) {
  let body: CheckoutBody;
  try {
    body = (await request.json()) as CheckoutBody;
  } catch {
    return NextResponse.json({ error: "No pudimos leer los datos del pedido." }, { status: 400 });
  }

  const customerName = shortText(body.customerName, 120);
  const customerPhone = shortText(body.customerPhone, 40);
  const customerEmail = shortText(body.customerEmail, 180);
  const deliveryAddress = shortText(body.deliveryAddress, 300);
  const notes = shortText(body.notes, 1000);

  if (customerName.length < 2) return NextResponse.json({ error: "Completá tu nombre." }, { status: 400 });
  if (customerPhone.replace(/\D/g, "").length < 8) return NextResponse.json({ error: "Completá un teléfono válido." }, { status: 400 });
  if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    return NextResponse.json({ error: "Revisá el correo electrónico." }, { status: 400 });
  }

  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 30) {
    return NextResponse.json({ error: "El carrito no tiene piezas válidas." }, { status: 400 });
  }

  const quantities = new Map<string, number>();
  for (const raw of body.items) {
    if (!raw || typeof raw !== "object") return NextResponse.json({ error: "El carrito contiene una pieza inválida." }, { status: 400 });
    const item = raw as { productId?: unknown; quantity?: unknown };
    const productId = typeof item.productId === "string" ? item.productId : "";
    const quantity = Number(item.quantity);
    if (!productId || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100) {
      return NextResponse.json({ error: "Revisá las cantidades del carrito." }, { status: 400 });
    }
    quantities.set(productId, (quantities.get(productId) ?? 0) + quantity);
  }

  const ids = [...quantities.keys()];
  const counts = [...quantities.values()];
  if (ids.length > 30 || counts.some((quantity) => quantity > 100)) {
    return NextResponse.json({ error: "La cantidad de una pieza supera el límite permitido." }, { status: 400 });
  }

  const orderId = randomUUID();
  try {
    const sql = await getDatabase();
    const rows = (await sql`
      WITH requested AS (
        SELECT * FROM UNNEST(${ids}::text[], ${counts}::int[]) AS r(product_id, quantity)
      ),
      locked AS MATERIALIZED (
        SELECT p.id, p.title, p.price_ars, p.stock, p.active, r.quantity
        FROM requested r
        JOIN products p ON p.id = r.product_id
        ORDER BY p.id
        FOR UPDATE OF p
      ),
      availability AS (
        SELECT COUNT(*) = ${ids.length}
          AND COALESCE(BOOL_AND(active AND price_ars > 0 AND stock >= quantity), FALSE) AS can_reserve
        FROM locked
      ),
      reserved AS (
        UPDATE products p
        SET stock = p.stock - l.quantity, updated_at = NOW()
        FROM locked l CROSS JOIN availability a
        WHERE p.id = l.id AND a.can_reserve AND p.stock >= l.quantity
        RETURNING p.id, p.title, p.price_ars, l.quantity
      ),
      created AS (
        INSERT INTO orders (
          id, customer_name, customer_phone, customer_email,
          delivery_address, notes, total_ars, status
        )
        SELECT ${orderId}, ${customerName}, ${customerPhone}, NULLIF(${customerEmail}, ''),
               NULLIF(${deliveryAddress}, ''), NULLIF(${notes}, ''),
               SUM(price_ars * quantity), 'pendiente'
        FROM reserved
        HAVING COUNT(*) = ${ids.length}
        RETURNING id, total_ars
      ),
      saved_items AS (
        INSERT INTO order_items (order_id, product_id, product_title, unit_price_ars, quantity)
        SELECT c.id, r.id, r.title, r.price_ars, r.quantity
        FROM created c CROSS JOIN reserved r
        RETURNING order_id
      )
      SELECT c.id, c.total_ars
      FROM created c
      WHERE EXISTS (SELECT 1 FROM saved_items)
    `) as unknown as { id: string; total_ars: number }[];

    if (!rows[0]) {
      return NextResponse.json(
        { error: "Alguna pieza no tiene precio o stock suficiente. Actualizá el carrito y probá de nuevo." },
        { status: 409 },
      );
    }

    const items = (await sql`
      SELECT product_title, unit_price_ars, quantity
      FROM order_items
      WHERE order_id = ${orderId}
      ORDER BY id
    `) as unknown as { product_title: string; unit_price_ars: number; quantity: number }[];
    return NextResponse.json({ order: { ...rows[0], items } }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: dbErrorMessage(error) }, { status: 503 });
  }
}
