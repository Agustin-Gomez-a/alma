import { NextRequest, NextResponse } from "next/server";
import { attachSessionCookie, clearSessionCookie, credentialsMatch, hasAdminSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  return NextResponse.json({ authenticated: hasAdminSession(request) });
}

export async function POST(request: Request) {
  let body: { username?: unknown; password?: unknown };
  try {
    body = (await request.json()) as { username?: unknown; password?: unknown };
  } catch {
    return NextResponse.json({ error: "Completá usuario y contraseña." }, { status: 400 });
  }

  if (typeof body.username !== "string" || typeof body.password !== "string") {
    return NextResponse.json({ error: "Completá usuario y contraseña." }, { status: 400 });
  }

  try {
    if (!credentialsMatch(body.username, body.password)) {
      return NextResponse.json({ error: "Usuario o contraseña incorrectos." }, { status: 401 });
    }
    return attachSessionCookie(NextResponse.json({ authenticated: true }));
  } catch {
    return NextResponse.json({ error: "Configurá el acceso de administrador en .env.local." }, { status: 503 });
  }
}

export async function DELETE() {
  return clearSessionCookie(NextResponse.json({ authenticated: false }));
}
