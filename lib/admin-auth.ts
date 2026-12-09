import "server-only"
import { createHmac, timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"

const cookieName = "driver_admin_session"
const duration = 12 * 60 * 60
const attempts = new Map<string, { count: number; until: number }>()

function equal(a: string, b: string) {
  const left = Buffer.from(a), right = Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left, right)
}

function signature(payload: string) {
  const secret = process.env.ADMIN_SESSION_SECRET
  if (!secret) throw new Error("Chave de sessão ausente")
  return createHmac("sha256", secret).update(payload).digest("hex")
}

export function checkPassword(password: string, ip: string) {
  const now = Date.now()
  const attempt = attempts.get(ip)
  if (attempt && attempt.until > now && attempt.count >= 5) return false
  const expected = process.env.ADMIN_PASSWORD
  const valid = !!expected && equal(password, expected)
  if (valid) attempts.delete(ip)
  else attempts.set(ip, { count: (attempt?.until ?? 0) > now ? (attempt?.count ?? 0) + 1 : 1, until: now + 15 * 60_000 })
  return valid
}

export async function createAdminSession() {
  const expiry = Math.floor(Date.now() / 1000) + duration
  const payload = String(expiry)
  ;(await cookies()).set(cookieName, `${payload}.${signature(payload)}`, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: duration,
  })
}

export async function isAdmin() {
  const token = (await cookies()).get(cookieName)?.value
  if (!token) return false
  const [payload, mac] = token.split(".")
  return !!payload && !!mac && Number(payload) > Date.now() / 1000 && equal(mac, signature(payload))
}

export async function clearAdminSession() {
  ;(await cookies()).delete(cookieName)
}
