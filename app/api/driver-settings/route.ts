import { NextRequest, NextResponse } from "next/server"
import { readSettings } from "@/lib/server-settings"

export async function POST(request: NextRequest) {
  const { token, deviceId } = await request.json().catch(() => ({}))
  if (typeof token !== "string" || !token || token.length > 200 || typeof deviceId !== "string" || !deviceId || deviceId.length > 200) {
    return NextResponse.json({ error: "Acesso negado" }, { status: 401 })
  }
  try {
    const license = await fetch("https://serveapppedro.vercel.app/api/licenca", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, deviceId }), cache: "no-store",
      signal: AbortSignal.timeout(8000),
    })
    if (!license.ok || !(await license.json()).allowed) return NextResponse.json({ error: "Acesso negado" }, { status: 401 })
    return NextResponse.json(await readSettings(), { headers: { "Cache-Control": "no-store" } })
  } catch { return NextResponse.json({ error: "Serviço indisponível" }, { status: 502 }) }
}
