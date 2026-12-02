import { NextResponse, type NextRequest } from "next/server";
import { hasAdminSession } from "@/lib/auth";

export function requireAdmin(request: NextRequest) {
  if (!hasAdminSession(request)) {
    return NextResponse.json({ error: "Iniciá sesión para continuar." }, { status: 401 });
  }
  return null;
}
