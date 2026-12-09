import { NextRequest, NextResponse } from "next/server"
import { isAdmin } from "@/lib/admin-auth"
import { readSettings, validateSettings } from "@/lib/server-settings"

export async function GET() {
  if (!await isAdmin()) return NextResponse.json({ error: "Acesso negado" }, { status: 401 })
  try { return NextResponse.json(await readSettings(), { headers: { "Cache-Control": "no-store" } }) }
  catch { return NextResponse.json({ error: "Banco indisponível" }, { status: 502 }) }
}

export async function PUT(request: NextRequest) {
  if (!await isAdmin()) return NextResponse.json({ error: "Acesso negado" }, { status: 401 })
  const value = await request.json().catch(() => null)
  if (!validateSettings(value)) return NextResponse.json({ error: "Dados inválidos" }, { status: 400 })
  try { return NextResponse.json(await readSettings(value), { headers: { "Cache-Control": "no-store" } }) }
  catch { return NextResponse.json({ error: "Não foi possível salvar" }, { status: 502 }) }
}
