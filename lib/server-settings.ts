import "server-only"

export type Vehicle = { id: string; type: "moto" | "carro" | "bike"; placa: string; nome: string; cor: string }
export type DriverSettings = { profile: { name: string; photo: string; phoneNumber: string }; vehicles: Vehicle[]; updated_at: string }

export async function readSettings(update?: Pick<DriverSettings, "profile" | "vehicles">): Promise<DriverSettings> {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_PUBLISHABLE_KEY
  const secret = process.env.SUPABASE_DRIVER_SECRET
  if (!url || !key || !secret) throw new Error("Configuração do banco ausente")
  const response = await fetch(`${url}/rest/v1/rpc/server_driver_settings`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_secret: secret, p_profile: update?.profile ?? null, p_vehicles: update?.vehicles ?? null }),
    cache: "no-store",
  })
  if (!response.ok) throw new Error(`Falha no banco: ${response.status}`)
  return response.json()
}

export function validateSettings(value: unknown): value is Pick<DriverSettings, "profile" | "vehicles"> {
  if (!value || typeof value !== "object") return false
  const { profile, vehicles } = value as Partial<DriverSettings>
  return !!profile && typeof profile.name === "string" && profile.name.trim().length > 0 && profile.name.length <= 100
    && typeof profile.phoneNumber === "string" && profile.phoneNumber.length <= 40
    && typeof profile.photo === "string" && profile.photo.length <= 500000
    && (profile.photo.startsWith("https://") || profile.photo.startsWith("data:image/"))
    && Array.isArray(vehicles) && vehicles.length <= 10
    && vehicles.every(v => v && typeof v.id === "string" && v.id.length <= 40
      && ["moto", "carro", "bike"].includes(v.type)
      && [v.placa, v.nome, v.cor].every(x => typeof x === "string" && x.length <= 100))
}
