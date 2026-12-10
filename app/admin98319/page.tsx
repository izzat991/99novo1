"use client"

import { useCallback, useEffect, useState } from "react"

type Vehicle = { id: string; type: "moto" | "carro" | "bike"; placa: string; nome: string; cor: string }
type Settings = { profile: { name: string; phoneNumber: string; photo: string }; vehicles: Vehicle[]; updated_at?: string }

export default function AdminPage() {
  const [authenticated, setAuthenticated] = useState(false)
  const [email, setEmail] = useState("admin@admin.com")
  const [password, setPassword] = useState("")
  const [settings, setSettings] = useState<Settings | null>(null)
  const [message, setMessage] = useState("")
  const [busy, setBusy] = useState(false)
  const [loadingSettings, setLoadingSettings] = useState(false)

  const load = useCallback(async () => {
    setLoadingSettings(true)
    try {
      const response = await fetch("/api/admin/settings", { cache: "no-store" })
      if (response.status === 401) { setAuthenticated(false); setSettings(null); return }
      setAuthenticated(true)
      if (response.ok) { setSettings(await response.json()); setMessage("") }
      else { setSettings(null); setMessage("Senha aceita, mas o banco de dados está indisponível. Tente novamente quando ele estiver ativo.") }
    } catch {
      setMessage("Não foi possível conectar ao servidor. Verifique a conexão e tente novamente.")
    } finally {
      setLoadingSettings(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  async function login(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("")
    const response = await fetch("/api/admin/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) })
    setPassword(""); setBusy(false)
    if (!response.ok) { setMessage("Credenciais inválidas"); return }
    await load()
  }

  async function save() {
    if (!settings) return
    setBusy(true); setMessage("")
    const response = await fetch("/api/admin/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile: settings.profile, vehicles: settings.vehicles }) })
    if (response.ok) { setSettings(await response.json()); setMessage("Alterações salvas. Abra ou atualize o app no celular para conferir.") }
    else setMessage((await response.json()).error || "Falha ao salvar")
    setBusy(false)
  }

  async function paste(event: React.ClipboardEvent) {
    const item = Array.from(event.clipboardData.items).find(item => item.type.startsWith("image/"))
    if (!item || !settings) return
    event.preventDefault()
    const file = item.getAsFile()
    if (!file) return
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 720 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement("canvas")
    canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const photo = canvas.toDataURL("image/jpeg", 0.78)
    if (photo.length > 500000) { setMessage("Imagem muito grande. Cole uma imagem menor."); return }
    setSettings({ ...settings, profile: { ...settings.profile, photo } })
    setMessage("Foto colada. Clique em Salvar alterações.")
  }

  const field = "w-full rounded-xl border border-gray-300 bg-white px-3 py-3 text-black outline-none focus:border-yellow-500"
  return <main onPaste={paste} className="min-h-screen bg-[#f5f5f5] p-4 text-[#171717]">
    <div className="mx-auto max-w-xl rounded-2xl bg-white p-5 shadow-sm">
      <h1 className="text-2xl font-bold">Administração do perfil</h1>
      <p className="mt-1 text-sm text-gray-600">Dados compartilhados entre PC e celular.</p>
      {!authenticated ? <form onSubmit={login} className="mt-6 space-y-3">
        <label className="block text-sm font-medium">E-mail<input className={field} type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
        <label className="block text-sm font-medium">Senha<input className={field} type="password" value={password} onChange={e => setPassword(e.target.value)} required /></label>
        <button disabled={busy} className="w-full rounded-xl bg-[#ffe323] py-3 font-bold disabled:opacity-50">Entrar</button>
      </form> : settings ? <div className="mt-6 space-y-4">
        <label className="block text-sm font-medium">Nome<input className={field} value={settings.profile.name} onChange={e => setSettings({ ...settings, profile: { ...settings.profile, name: e.target.value } })} /></label>
        <label className="block text-sm font-medium">Telefone<input className={field} value={settings.profile.phoneNumber} onChange={e => setSettings({ ...settings, profile: { ...settings.profile, phoneNumber: e.target.value } })} /></label>
        <div tabIndex={0} className="rounded-xl border-2 border-dashed border-gray-300 p-4 focus:border-yellow-500" aria-label="Cole a foto de perfil aqui">
          <p className="text-sm font-medium">Foto de perfil</p>
          <p className="text-sm text-gray-500">Copie uma imagem e pressione Ctrl+V aqui.</p>
          {settings.profile.photo && <img src={settings.profile.photo} alt="Foto de perfil" className="mt-3 size-24 rounded-full object-cover" />}
        </div>
        <h2 className="pt-2 text-lg font-bold">Veículos</h2>
        {settings.vehicles.map((v, i) => <div key={v.id} className="space-y-2 rounded-xl border p-3">
          <select className={field} value={v.type} onChange={e => { const vehicles = [...settings.vehicles]; vehicles[i] = { ...v, type: e.target.value as Vehicle["type"] }; setSettings({ ...settings, vehicles }) }}><option value="moto">Moto</option><option value="carro">Carro</option><option value="bike">Bicicleta</option></select>
          {(["placa", "nome", "cor"] as const).map(key => <input key={key} className={field} placeholder={key} aria-label={key} value={v[key]} onChange={e => { const vehicles = [...settings.vehicles]; vehicles[i] = { ...v, [key]: e.target.value }; setSettings({ ...settings, vehicles }) }} />)}
          <button type="button" onClick={() => setSettings({ ...settings, vehicles: settings.vehicles.filter(x => x.id !== v.id) })} className="text-sm text-red-600">Remover veículo</button>
        </div>)}
        <button type="button" onClick={() => setSettings({ ...settings, vehicles: [...settings.vehicles, { id: crypto.randomUUID(), type: "moto", placa: "", nome: "", cor: "" }] })} className="text-sm font-semibold">+ Adicionar veículo</button>
        <button type="button" onClick={save} disabled={busy} className="w-full rounded-xl bg-[#ffe323] py-3 font-bold disabled:opacity-50">{busy ? "Salvando..." : "Salvar alterações"}</button>
        <button type="button" onClick={async () => { await fetch("/api/admin/session", { method: "DELETE" }); setAuthenticated(false); setSettings(null) }} className="w-full py-2 text-sm text-gray-600">Sair</button>
      </div> : <div className="mt-5 space-y-3">
        <p>{loadingSettings ? "Carregando dados..." : "Os dados do perfil não estão disponíveis agora."}</p>
        <button type="button" onClick={() => void load()} disabled={loadingSettings} className="w-full rounded-xl bg-[#ffe323] py-3 font-bold disabled:opacity-50">Tentar novamente</button>
        <button type="button" onClick={async () => { await fetch("/api/admin/session", { method: "DELETE" }); setAuthenticated(false); setSettings(null); setMessage("") }} className="w-full py-2 text-sm text-gray-600">Sair</button>
      </div>}
      {message && <p role="status" className="mt-4 text-sm">{message}</p>}
    </div>
  </main>
}
