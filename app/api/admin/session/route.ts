import { NextRequest, NextResponse } from "next/server"
import { checkPassword, clearAdminSession, createAdminSession, isAdmin } from "@/lib/admin-auth"

export async function GET() { return NextResponse.json({ authenticated: await isAdmin() }) }

export async function POST(request: NextRequest) {
  const { email, password } = await request.json().catch(() => ({}))
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local"
  if (email !== "admin@admin.com" || typeof password !== "string" || !checkPassword(password, ip)) {
    return NextResponse.json({ error: "Credenciais inválidas" }, { status: 401 })
  }
  await createAdminSession()
  return NextResponse.json({ authenticated: true })
}

export async function DELETE() {
  await clearAdminSession()
  return NextResponse.json({ authenticated: false })
}
