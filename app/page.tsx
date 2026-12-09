"use client"
/* eslint-disable @typescript-eslint/no-unused-vars, @next/next/no-img-element */
import { useState, useEffect, useRef, useCallback } from "react"
import { X, ChevronLeft, ChevronRight, Star, Check, Camera, Loader2, Settings, Phone, Mail, MapPin, Lock, FileText, Monitor, Target, RefreshCw, ChevronUp, BarChart3, Menu, UsersRound, Crosshair, Layers2, TriangleAlert, SlidersHorizontal, ClipboardCheck, ShieldCheck, Zap, Percent } from "lucide-react"
import Image from "next/image"
import { TokenGate } from "@/components/TokenGate"
import { DriverMap } from "@/components/DriverMap"
import { RideCard } from "@/components/RideCard"
import { createRideRequest, type RideRequest, type RideStage } from "@/lib/ride-simulation"
import { getOrCreateDeviceId } from "@/lib/deviceId"

interface Vehicle {
  id: string
  type: "moto" | "carro" | "bike"
  placa: string
  nome: string
  cor: string
}

interface UserProfile {
  name: string
  photo: string
  phoneNumber: string
}

type ConnectionState = "idle" | "loading" | "facial-intro" | "facial-scan" | "searching"

// Fixed driver location: Fortaleza - CE
const FIXED_MAP_LOCATION = {
  latitude: -3.7918,
  longitude: -38.560536,
  address: "Localização atual, Fortaleza - CE",
}

const PROFILE_CACHE_KEY = "driver_settings_9P"

function MapControl({ label, icon }: { label: string; icon: React.ReactNode }) {
  return (
    <div aria-label={label} className="w-11 h-11 rounded-full bg-white/95 shadow-[0_2px_7px_rgba(0,0,0,0.14)] flex items-center justify-center text-[#252525]">
      {icon}
    </div>
  )
}

function SettingsItem({ icon, label, value, badge }: { 
  icon: React.ReactNode
  label: string
  value?: string
  badge?: string
}) {
  return (
    <button className="flex items-center justify-between w-full py-4 border-b border-gray-50">
      <div className="flex items-center gap-4">
        {icon}
        <div className="text-left">
          <div className="flex items-center gap-2">
            <span className="text-base text-gray-900">{label}</span>
            {badge && <span className="text-sm text-red-500 font-medium">{badge}</span>}
          </div>
          {value && <div className="text-sm text-gray-500">{value}</div>}
        </div>
      </div>
      <ChevronRight className="w-5 h-5 text-gray-400" />
    </button>
  )
}

export default function HomePage() {
  const [showSplash, setShowSplash] = useState(true)
  const [splashFading, setSplashFading] = useState(false)
  const [mapReady, setMapReady] = useState(false)
  const [showBanner, setShowBanner] = useState(true)
  const [menuOpen, setMenuOpen] = useState(false)
  const [vehicleOpen, setVehicleOpen] = useState(false)
  const [vehicleLoading, setVehicleLoading] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [profileLoading, setProfileLoading] = useState(false)
  const [driverProfileOpen, setDriverProfileOpen] = useState(false)
  const [addVehicleOpen, setAddVehicleOpen] = useState(false)
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null)
  const [profile, setProfile] = useState<UserProfile>({
    name: "Yuri",
    photo: "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-RfRScspSGHgwcvwdNpPr6mhGL18tWj.png",
    phoneNumber: "(88) 9837182-3918"
  })
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [preferencesOpen, setPreferencesOpen] = useState(false)
  const [configSolicitacoesOpen, setConfigSolicitacoesOpen] = useState(false)
  const [solicitacaoToggles, setSolicitacaoToggles] = useState({
    moto: true,
    entregaMoto: false,
    entregaMotoEmpresas: false,
    entregaFood: false
  })
  const [statusTestOpen, setStatusTestOpen] = useState(false)
  const [testProgress, setTestProgress] = useState(0)
  const [testComplete, setTestComplete] = useState(false)
  const [testItems, setTestItems] = useState([
    { label: "Status de internet", status: "pending" as "pending" | "loading" | "done" },
    { label: "Localização", status: "pending" as "pending" | "loading" | "done" },
    { label: "Status do perfil", status: "pending" as "pending" | "loading" | "done" },
    { label: "Análise de documentos", status: "pending" as "pending" | "loading" | "done" },
    { label: "Status da solicitação", status: "pending" as "pending" | "loading" | "done" },
    { label: "Configurações da solicitação", status: "pending" as "pending" | "loading" | "done" },
  ])
  const [newVehicle, setNewVehicle] = useState({
    type: "moto" as "moto" | "carro" | "bike",
    placa: "",
    nome: "",
    cor: ""
  })
  const [editName, setEditName] = useState("")
  const [editPhone, setEditPhone] = useState("")
  const [connectionState, setConnectionState] = useState<ConnectionState>("idle")
  const [currentRide, setCurrentRide] = useState<RideRequest | null>(null)
  const [rideStage, setRideStage] = useState<RideStage>("offered")
  const [scanProgress, setScanProgress] = useState(0)
  const [rideCountdown, setRideCountdown] = useState(100)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const searchTimerRef = useRef<NodeJS.Timeout | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const audioBufferRef = useRef<AudioBuffer | null>(null)
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null)
  const audioRequestRef = useRef(0)
  const settingsUpdatedAtRef = useRef(0)

  const handleMapReady = useCallback(() => setMapReady(true), [])

  // Reveal the app only after the map reports its base tiles are ready.
  useEffect(() => {
    if (!mapReady) return
    setSplashFading(true)
    const hideTimer = setTimeout(() => setShowSplash(false), 600)
    return () => clearTimeout(hideTimer)
  }, [mapReady])

  // Decode the notification once; iOS can resume the context only during a user gesture.
  useEffect(() => {
    const AudioContextConstructor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioContextConstructor) return
    let context: AudioContext
    try {
      context = new AudioContextConstructor()
    } catch {
      return
    }
    audioContextRef.current = context
    let active = true
    const prepareAudio = async () => {
      try {
        const response = await fetch("/sounds/ride-notification.mp3")
        if (!response.ok) return
        const buffer = await context.decodeAudioData(await response.arrayBuffer())
        if (active) audioBufferRef.current = buffer
      } catch (error) {
        console.warn("Não foi possível preparar o som da corrida:", error)
      }
    }
    void prepareAudio()
    return () => {
      active = false
      audioSourceRef.current?.stop()
      audioSourceRef.current = null
      audioBufferRef.current = null
      audioContextRef.current = null
      void context.close()
    }
  }, [])

  const unlockRideAudio = useCallback(() => {
    const context = audioContextRef.current
    if (!context || context.state === "running") return
    // resume() must be called synchronously from the touch/click handler on iOS.
    void context.resume().catch((error) => console.warn("Áudio da corrida bloqueado:", error))
  }, [])

  useEffect(() => {
    document.addEventListener("touchstart", unlockRideAudio)
    document.addEventListener("click", unlockRideAudio)
    return () => {
      document.removeEventListener("touchstart", unlockRideAudio)
      document.removeEventListener("click", unlockRideAudio)
    }
  }, [unlockRideAudio])

  const stopRideAudio = useCallback(() => {
    audioRequestRef.current += 1
    if (audioSourceRef.current) {
      audioSourceRef.current.stop()
      audioSourceRef.current = null
    }
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
    }
  }, [])

  const playRideAudio = useCallback(() => {
    stopRideAudio()
    const requestId = audioRequestRef.current
    const context = audioContextRef.current
    const buffer = audioBufferRef.current
    if (context && buffer) {
      const startSound = () => {
        if (audioRequestRef.current !== requestId) return
        const source = context.createBufferSource()
        source.buffer = buffer
        source.loop = true
        source.connect(context.destination)
        source.start()
        audioSourceRef.current = source
      }
      if (context.state === "running") startSound()
      else void context.resume().then(startSound).catch((error) => console.warn("Áudio da corrida bloqueado:", error))
      return
    }
    if (audioRef.current) {
      audioRef.current.loop = true
      void audioRef.current.play().catch((error) => console.warn("Áudio da corrida bloqueado:", error))
    }
  }, [stopRideAudio])

  const applySharedSettings = useCallback((data: { profile: UserProfile; vehicles: Vehicle[]; updated_at?: string }) => {
    if (!data?.profile || typeof data.profile.name !== "string" || typeof data.profile.photo !== "string" || !Array.isArray(data.vehicles)) return
    const updatedAt = data.updated_at ? Date.parse(data.updated_at) || 0 : 0
    if (updatedAt < settingsUpdatedAtRef.current) return
    settingsUpdatedAtRef.current = updatedAt
    setProfile(data.profile)
    setVehicles(data.vehicles)
    try { localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(data)) } catch { /* Storage can be unavailable in private mode. */ }
  }, [])

  const refreshSharedSettings = useCallback(async () => {
    const token = localStorage.getItem("access_token_9P")
    if (!token) return
    try {
      const response = await fetch("/api/driver-settings", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, deviceId: getOrCreateDeviceId() }), cache: "no-store",
      })
      if (!response.ok) return
      applySharedSettings(await response.json())
    } catch { /* Keep the last verified settings while offline. */ }
  }, [applySharedSettings])

  useEffect(() => {
    try {
      const cached = localStorage.getItem(PROFILE_CACHE_KEY)
      if (cached && localStorage.getItem("access_token_9P")) applySharedSettings(JSON.parse(cached))
    } catch { /* Ignore damaged or unavailable local storage. */ }
    void refreshSharedSettings()
    const onVisible = () => { if (document.visibilityState === "visible") void refreshSharedSettings() }
    const onFocus = () => { void refreshSharedSettings() }
    const timer = window.setInterval(() => { void refreshSharedSettings() }, 15000)
    document.addEventListener("visibilitychange", onVisible)
    window.addEventListener("focus", onFocus)
    window.addEventListener("online", onFocus)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", onVisible)
      window.removeEventListener("focus", onFocus)
      window.removeEventListener("online", onFocus)
    }
  }, [applySharedSettings, refreshSharedSettings])

  const saveSharedSettings = async (nextProfile: UserProfile, nextVehicles: Vehicle[]) => {
    const response = await fetch("/api/admin/settings", {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile: nextProfile, vehicles: nextVehicles }),
    })
    if (response.status === 401) { window.location.href = "/admin98319"; return false }
    if (!response.ok) { window.alert("Não foi possível salvar os dados."); return false }
    const saved = await response.json()
    applySharedSettings(saved)
    return true
  }

  // Handle search timer for generating rides
  useEffect(() => {
    if (connectionState === "searching" && !currentRide) {
      searchTimerRef.current = setTimeout(() => {
        const vehicleType = vehicles[0]?.type || "moto"
        // Se for bike com entregaFood ativa, limitar preço a R$ 8,00
        const maxPriceLimit = vehicleType === "bike" && solicitacaoToggles.entregaFood ? 8 : undefined
        const ride = createRideRequest(vehicleType, maxPriceLimit)
        setCurrentRide(ride)
        setRideStage("offered")
        setRideCountdown(100)
        
        playRideAudio()
      }, 5000)
      
      return () => {
        if (searchTimerRef.current) {
          clearTimeout(searchTimerRef.current)
        }
      }
    }
  }, [connectionState, currentRide, vehicles, solicitacaoToggles, playRideAudio])

  // The offer sound stops as soon as the driver accepts or rejects it.
  useEffect(() => {
    if (!currentRide || rideStage !== "offered") stopRideAudio()
  }, [currentRide, rideStage, stopRideAudio])

  const dismissRide = useCallback(() => {
    stopRideAudio()
    setCurrentRide(null)
    setRideStage("offered")
    setRideCountdown(100)
  }, [stopRideAudio])

  // Offers expire after 20 seconds; active trips never expire.
  useEffect(() => {
    if (currentRide && rideStage === "offered") {
      const startTime = Date.now()
      const duration = 20000
      const timer = window.setInterval(() => {
        const elapsed = Date.now() - startTime
        const remaining = Math.max(0, 100 - (elapsed / duration) * 100)
        setRideCountdown(remaining)
        if (remaining === 0) dismissRide()
      }, 100)
      return () => window.clearInterval(timer)
    }
  }, [currentRide, rideStage, dismissRide])

  const handleVehicleClick = () => {
    setVehicleLoading(true)
    setTimeout(() => {
      setVehicleLoading(false)
      setVehicleOpen(true)
      setMenuOpen(false)
    }, 800)
  }

  const handleProfileClick = () => {
    setProfileLoading(true)
    setEditName(profile.name)
    setEditPhone(profile.phoneNumber)
    setTimeout(() => {
      setProfileLoading(false)
      setProfileOpen(true)
      setMenuOpen(false)
    }, 800)
  }

  const removeVehicle = async (id: string) => {
    const updated = vehicles.filter(v => v.id !== id)
    if (await saveSharedSettings(profile, updated)) setSelectedVehicleId(null)
  }

  const addVehicle = async () => {
    if (!newVehicle.placa || !newVehicle.nome || !newVehicle.cor) return
    
    const vehicle: Vehicle = {
      id: Date.now().toString(),
      type: newVehicle.type,
      placa: newVehicle.placa.toUpperCase(),
      nome: newVehicle.nome.toUpperCase(),
      cor: newVehicle.cor.toUpperCase()
    }
    
    const updated = [...vehicles, vehicle]
    if (await saveSharedSettings(profile, updated)) {
      setNewVehicle({ type: "moto" as "moto" | "carro" | "bike", placa: "", nome: "", cor: "" })
      setAddVehicleOpen(false)
    }
  }

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget
    const file = input.files?.[0]
    if (!file) return
    const objectUrl = URL.createObjectURL(file)
    try {
      const image = new window.Image()
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve()
        image.onerror = () => reject(new Error("Imagem inválida"))
        image.src = objectUrl
      })
      const scale = Math.min(1, 720 / Math.max(image.naturalWidth, image.naturalHeight))
      const canvas = document.createElement("canvas")
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
      const context = canvas.getContext("2d")
      if (!context) throw new Error("Imagem inválida")
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      let photo = canvas.toDataURL("image/jpeg", 0.78)
      if (photo.length > 500000) photo = canvas.toDataURL("image/jpeg", 0.55)
      if (photo.length > 500000) throw new Error("Imagem muito grande")
      await saveSharedSettings({ ...profile, photo }, vehicles)
    } catch {
      window.alert("Não foi possível preparar a foto. Escolha outra imagem.")
    } finally {
      URL.revokeObjectURL(objectUrl)
      input.value = ""
    }
  }

  const saveProfile = async () => {
    const newProfile = { ...profile, name: editName, phoneNumber: editPhone }
    if (await saveSharedSettings(newProfile, vehicles)) setProfileOpen(false)
  }

  const startStatusTest = () => {
    setStatusTestOpen(true)
    setTestProgress(0)
    setTestComplete(false)
    setTestItems([
      { label: "Status de internet", status: "pending" },
      { label: "Localização", status: "pending" },
      { label: "Status do perfil", status: "pending" },
      { label: "Análise de documentos", status: "pending" },
      { label: "Status da solicitação", status: "pending" },
      { label: "Configurações da solicitação", status: "pending" },
    ])
    
    // Start the test sequence
    const runTest = (index: number) => {
      if (index >= 6) {
        setTestComplete(true)
        return
      }
      
      // Set current item to loading
      setTestItems(prev => prev.map((item, i) => 
        i === index ? { ...item, status: "loading" } : item
      ))
      setTestProgress(index + 1)
      
      // After delay, mark as done and move to next
      setTimeout(() => {
        setTestItems(prev => prev.map((item, i) => 
          i === index ? { ...item, status: "done" } : item
        ))
        runTest(index + 1)
      }, 800)
    }
    
    setTimeout(() => runTest(0), 500)
  }

  const handleConnect = () => {
    unlockRideAudio()
    if (connectionState === "searching") {
      // If already searching, go back to idle
      setConnectionState("loading")
      setTimeout(() => {
        setConnectionState("idle")
        dismissRide()
      }, 1500)
      return
    }
    
    setConnectionState("loading")
    setTimeout(() => {
      setConnectionState("facial-intro")
    }, 2000)
  }

  const handleRideReject = () => {
    if (rideStage !== "offered" && !window.confirm("Cancelar esta corrida?")) return
    dismissRide()
  }

  const handleVerifyNow = () => {
    unlockRideAudio()
    setConnectionState("facial-scan")
    setScanProgress(0)
    
    // Longer scan duration - 6 seconds
    const duration = 6000
    const startTime = Date.now()
    
    const animateProgress = () => {
      const elapsed = Date.now() - startTime
      const progress = Math.min((elapsed / duration) * 100, 100)
      setScanProgress(progress)
      
      if (progress < 100) {
        requestAnimationFrame(animateProgress)
      } else {
        setTimeout(() => {
          setConnectionState("searching")
        }, 500)
      }
    }
    
    requestAnimationFrame(animateProgress)
  }

  // Get active vehicle type for menu display
  const activeVehicle = vehicles[0]
  const routeLabel = activeVehicle?.type === "carro" ? "Rota 99 Carro" : activeVehicle?.type === "bike" ? "Rota 99 Bike" : "Rota 99 Moto"

  return (
    <TokenGate appCode="9P" onAuthorized={refreshSharedSettings}>
    <div className="driver-app-shell fixed inset-0 w-full max-w-[430px] mx-auto overflow-hidden bg-white flex-none flex flex-col" style={{ "--bottom-panel-height": showBanner ? "calc(clamp(232px, 61vw, 245px) + env(safe-area-inset-bottom))" : "calc(84px + env(safe-area-inset-bottom))" } as React.CSSProperties}>
      {/* Audio element for ride notification - playsInline for iOS */}
      <audio 
        ref={audioRef} 
        src="/sounds/ride-notification.mp3" 
        preload="auto"
        playsInline
        webkit-playsinline="true"
      />

      {/* Splash Screen with fadeout */}
      {showSplash && (
        <div 
          className={`fixed inset-0 z-[100] overflow-hidden bg-[#ffb52d] transition-opacity duration-[600ms] ease-in-out ${splashFading ? 'opacity-0' : 'opacity-100'}`}
        >
          <Image src="/images/splash-screen.png" alt="99 Motorista" fill priority sizes="100vw" className="object-cover" />
        </div>
      )}

      {currentRide && (
        <div className="absolute top-0 left-0 right-0 z-30 flex items-start justify-center px-4 pt-[calc(env(safe-area-inset-top)+8px)]">
          <div className="flex h-[60px] items-center gap-1.5 rounded-full bg-[#0b2034] px-[25px] text-[21px] font-bold tracking-[-0.025em] text-white shadow-[0_3px_9px_rgba(0,0,0,0.2)]">
            R$0,00
            <ChevronRight size={13} className="rotate-90" />
          </div>
          <button type="button" onClick={handleRideReject} aria-label="Fechar corrida" className="absolute right-4 top-[calc(env(safe-area-inset-top)+14px)] grid size-12 place-items-center rounded-full bg-[#1a1a1a] text-white shadow-[0_2px_8px_rgba(0,0,0,0.25)]">
            <X size={24} />
          </button>
        </div>
      )}

      {/* Header - Hide when ride is showing */}
      {!currentRide && (
        <div className="absolute top-0 left-0 right-0 z-20 flex items-start justify-center px-4 pt-[calc(env(safe-area-inset-top)+8px)]">
          {/* Menu Button - Top Left */}
          <button 
            onClick={() => setMenuOpen(true)}
            className="absolute left-4 top-[calc(env(safe-area-inset-top)+4px)] w-14 h-14 bg-white/95 rounded-[18px] flex items-center justify-center shadow-[0_2px_7px_rgba(0,0,0,0.14)]"
            aria-label="Abrir menu"
          >
            {/* Red dot indicator - Right side */}
            <div className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-red-500 rounded-full" />
            {/* Menu Icon */}
            <Image src="/icons/app1/menu-hamburger.svg" alt="" width={24} height={24} />
          </button>

          {/* Balance - Centered */}
          <button className="flex items-center gap-1.5 bg-[#0b2034] text-white px-[25px] h-[60px] rounded-full text-[21px] font-bold tracking-[-0.025em] shadow-[0_3px_9px_rgba(0,0,0,0.2)]">
            R$0,00
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>
          <div className="absolute top-[calc(env(safe-area-inset-top)+78px)] left-1/2 -translate-x-1/2 h-8 px-2.5 rounded-full bg-[#ffe323] shadow-[0_2px_6px_rgba(0,0,0,0.16)] flex items-center gap-1 whitespace-nowrap text-[13px] font-bold text-[#202020]">
            <span className="rounded-full bg-[#ff592d] text-white w-4 h-4 flex items-center justify-center"><Percent className="w-3 h-3" /></span>
            <span>0% de Taxa</span><span className="ml-2">Ativo</span><ChevronRight className="w-3.5 h-3.5 text-[#f57b00]" />
          </div>
        </div>
      )}

      {/* The marker belongs to the address inside the map. */}
      <div className="absolute inset-0">
        <DriverMap location={FIXED_MAP_LOCATION} onReady={handleMapReady} ride={currentRide} rideStage={rideStage} />
      </div>

      {!currentRide && (
        <div className="absolute inset-0 z-10 pointer-events-none">
          <div className="absolute right-5 flex flex-col gap-1.5 items-center" style={{ bottom: "calc(var(--bottom-panel-height) + 82px)" }}>
            <MapControl label="Abastecimento" icon={<Image src="/icons/app1/fuel-pump.svg" alt="" width={26} height={26} />} />
            <MapControl label="Alertas" icon={<Image src="/icons/app1/warning.svg" alt="" width={26} height={26} />} />
          </div>
          <div className="absolute right-5" style={{ bottom: "calc(var(--bottom-panel-height) + 10px)" }}>
            <MapControl label="Camadas do mapa" icon={<Image src="/icons/app1/layers.svg" alt="" width={26} height={26} />} />
          </div>
          <div className="absolute left-4 right-20 min-h-[52px] rounded-[19px] bg-white shadow-sm flex items-center px-3 gap-2 text-[#3189ed] text-[14px] leading-[17px]" style={{ bottom: "calc(var(--bottom-panel-height) + 10px)" }}>
            <Image src="/icons/app1/security-shield.svg" alt="" width={24} height={24} className="flex-none" />
            <span className="max-w-[230px]">Olá! A segurança da 99 está com você</span>
            <ChevronRight className="w-4 h-4 flex-none ml-auto" />
          </div>
        </div>
      )}

      {currentRide && (
        <RideCard
          ride={currentRide}
          stage={rideStage}
          countdown={rideCountdown}
          onAccept={() => setRideStage("toPickup")}
          onReject={handleRideReject}
          onArrive={() => setRideStage("atPickup")}
          onStart={() => setRideStage("inTrip")}
          onFinish={() => setRideStage("completed")}
          onNext={dismissRide}
        />
      )}
      {/* Bottom Section - White background covering both banner and nav - Hide when ride is showing */}
      {!currentRide && (
        <div className="absolute bottom-0 left-0 right-0 z-20 bg-white rounded-t-[28px] pt-2 pb-[max(8px,env(safe-area-inset-bottom))] shadow-[0_-2px_12px_rgba(0,0,0,0.04)] flex flex-col overflow-hidden" style={{ height: "var(--bottom-panel-height)" }}>
          <div className="w-11 h-1 bg-[#b9b9b9] rounded-full mx-auto mb-5 flex-none" />
          {/* Promotional Banner */}
          {showBanner && (
            <div className="mx-3 relative mb-2 aspect-[821/251] rounded-[18px] overflow-hidden bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)] flex-none">
              <Image src="/images/banner-99moto.png" alt="99 Moto - Ganhe mais sem parar no ponto" fill sizes="(max-width: 430px) 100vw, 400px" className="object-contain" priority />
              <button
                onClick={() => setShowBanner(false)}
                className="absolute top-2 right-2 w-6 h-6 bg-white/85 rounded-full flex items-center justify-center z-10"
                aria-label="Fechar promoção"
              >
                <X className="w-4 h-4 text-gray-600" />
              </button>
            </div>
          )}

          {/* Bottom Navigation Bar */}
          <div className="px-4 py-1 min-h-[72px] flex-none flex items-center justify-between gap-2 mt-0">
            {/* Settings Icon */}
            <button onClick={() => setPreferencesOpen(true)} className="w-11 h-12 flex-none flex items-center justify-center relative" aria-label="Preferências">
              <Image src="/icons/app1/settings-sliders.svg" alt="" width={26} height={26} />
              <span className="absolute top-1 right-0 w-2 h-2 bg-[#f63363] rounded-full" />
            </button>

            {/* Connect/Loading/Searching Button */}
            {connectionState === "loading" ? (
              <div className="flex-1 bg-white text-gray-600 font-bold text-lg py-3 rounded-[20px] flex flex-col items-center justify-center">
                <span>Carregando...</span>
                <div className="flex gap-1.5 mt-1">
                  <div className="w-2.5 h-2.5 bg-[#ffe323] rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                  <div className="w-2.5 h-2.5 bg-[#ffe323] rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                  <div className="w-2.5 h-2.5 bg-[#ffe323] rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            ) : connectionState === "searching" ? (
              <button 
                onClick={handleConnect}
                className="w-[60%] max-w-[255px] h-[min(8vh,68px)] flex-none relative overflow-hidden bg-transparent text-[#1a1a1a] font-bold text-xl rounded-[24px]"
              >
                <div className="absolute inset-0 overflow-hidden rounded-full">
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#ffe323]/70 to-transparent animate-shimmer-wave" />
                </div>
                <span className="relative z-10">Buscando</span>
              </button>
            ) : (
              <button 
                onClick={handleConnect}
                className="w-[60%] max-w-[255px] h-[min(8vh,68px)] flex-none bg-[#ffe323] hover:bg-[#f5d800] text-[#111] font-bold text-[22px] leading-[1.1] rounded-[24px] transition-colors shadow-[0_2px_5px_rgba(0,0,0,0.1)]"
              >
                Conectar
              </button>
            )}

            {/* Message Icon */}
            <button className="w-11 h-12 flex-none flex items-center justify-center" aria-label="Solicitações">
              <Image src="/icons/app1/requests.svg" alt="" width={28} height={28} />
            </button>
          </div>
        </div>
      )}

      {/* Menu Overlay */}
      {menuOpen && (
        <div 
          className="absolute inset-0 bg-black/40 z-30"
          onClick={() => setMenuOpen(false)}
        />
      )}

      {/* Slide Menu */}
      <div className={`absolute top-0 left-0 h-full w-[85%] max-w-[340px] bg-white z-40 transition-transform duration-300 ease-out ${menuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex flex-col h-full overflow-y-auto">
          {/* Profile Section */}
          <div className="flex flex-col items-center pb-6 px-6 pt-12">
            {/* Profile Photo */}
            <div className="w-20 h-20 rounded-full bg-gray-200 overflow-hidden mb-3">
              <img
                src={profile.photo}
                alt="Profile"
                width={80}
                height={80}
                className="w-full h-full object-cover object-center"
              />
            </div>
            
            {/* Name and Rating */}
            <div className="flex items-center gap-1.5 text-lg font-bold text-black">
              <span>{profile.name}</span>
              <span>•</span>
              <span>5,00</span>
              <Star className="w-4 h-4 fill-black text-black" />
            </div>

                  {/* Rota 99 Button */}
                  <button 
                    onClick={() => setDriverProfileOpen(true)}
                    className="mt-4 flex items-center gap-1 bg-[#292444] text-white px-5 py-2.5 rounded-full text-sm font-medium"
                  >
                    {routeLabel}
                    <ChevronRight className="w-4 h-4" />
                  </button>

            {/* Stats */}
            <div className="flex w-full mt-6 border-t border-gray-100 pt-4">
              <div className="flex-1 text-center">
                <div className="text-2xl font-bold text-gray-800">0%</div>
                <div className="text-xs text-gray-500 leading-tight">Taxa de<br/>Aceitação</div>
              </div>
              <div className="flex-1 text-center">
                <div className="text-2xl font-bold text-[#cd415f]">0%</div>
                <div className="text-xs text-[#cd415f] leading-tight">Taxa de<br/>Finalização</div>
              </div>
            </div>
          </div>

          {/* Menu Items */}
          <div className="flex-1 px-6 py-2">
            <MenuItem label="Ganhos" />
            <MenuItem label="Recompensas" />
            <MenuItem label="Indique um amigo" />
            <MenuItem label="Central de Ajuda" />
            <MenuItem label="Notificações" />
            <MenuItem label="Central de Educação" hasNotification />
            <MenuItem label="Loja 99" />
            <MenuItem label="Veículos" onClick={handleVehicleClick} loading={vehicleLoading} />
            <MenuItem label="Horas Dirigidas" onClick={handleProfileClick} loading={profileLoading} />
          </div>
        </div>
      </div>

      {/* Vehicle Page */}
      <div className={`absolute top-0 left-0 h-full w-full bg-gray-50 z-50 transition-transform duration-300 ease-out ${vehicleOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center px-4 py-4 bg-white">
            <button onClick={() => setVehicleOpen(false)} className="flex items-center gap-2 text-gray-800">
              <ChevronLeft className="w-6 h-6" />
              <span className="text-lg font-medium">Veículo</span>
            </button>
          </div>

          {/* Vehicle Cards */}
          <div className="px-4 py-4 flex-1 overflow-y-auto">
            {vehicles.map((vehicle) => (
              <div key={vehicle.id} className="bg-white rounded-2xl p-4 shadow-sm mb-4">
                <div className="flex items-start justify-between mb-2">
                  <span className="text-xs font-medium text-gray-600 border border-gray-300 px-2 py-1 rounded">
                    {vehicle.type.toUpperCase()}
                  </span>
                  <span className="text-green-500 font-medium text-sm">Aprovado</span>
                </div>
                
                <button 
                  onClick={() => setSelectedVehicleId(selectedVehicleId === vehicle.id ? null : vehicle.id)}
                  className="w-full"
                >
                  <div className="flex items-center justify-between">
                    <div className="text-left">
                      <div className="text-2xl font-bold text-gray-800 tracking-wider">{vehicle.placa}</div>
                      <div className="text-xs text-gray-500 mt-1">{vehicle.nome} ({vehicle.cor})</div>
                    </div>
                    <div className="w-24 h-20 flex items-center justify-center">
                      <Image
                    src={vehicle.type === "moto" ? "/images/icon-moto.png" : vehicle.type === "bike" ? "/images/icon-bike.png" : "/images/icon-car.png"}
                    alt={vehicle.type === "moto" ? "Moto" : vehicle.type === "bike" ? "Bike" : "Carro"}
                        width={96}
                        height={80}
                        style={{ width: "auto", height: "100%" }}
                        className="object-contain"
                      />
                    </div>
                  </div>
                </button>

                <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center">
                      <Check className="w-3 h-3 text-white" />
                    </div>
                    <span className="text-sm text-gray-700">Veículo ativo</span>
                  </div>
                  {selectedVehicleId === vehicle.id && (
                    <button 
                      onClick={() => removeVehicle(vehicle.id)}
                      className="text-red-500 text-sm font-medium animate-fade-in"
                    >
                      Remover
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Add Button */}
          <div className="px-4 py-6">
            <button 
              onClick={() => setAddVehicleOpen(true)}
              className="w-full bg-[#ffe323] hover:bg-[#f5d800] text-[#1a1a1a] font-bold text-lg py-4 rounded-full transition-colors"
            >
              Adicionar
            </button>
          </div>
        </div>
      </div>

      {/* Add Vehicle Modal */}
      {addVehicleOpen && (
        <div className="absolute inset-0 bg-black/50 z-[60] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-[360px]">
            <h2 className="text-xl font-bold text-gray-800 mb-4">Adicionar Veículo</h2>
            
            {/* Type Selection */}
            <div className="flex gap-3 mb-4">
              <button
                onClick={() => setNewVehicle({ ...newVehicle, type: "moto" })}
                className={`flex-1 py-3 rounded-xl font-medium transition-colors ${
                  newVehicle.type === "moto" 
                    ? "bg-[#292444] text-white" 
                    : "bg-gray-100 text-gray-600"
                }`}
              >
                Moto
              </button>
              <button
                onClick={() => setNewVehicle({ ...newVehicle, type: "carro" })}
                className={`flex-1 py-3 rounded-xl font-medium transition-colors ${
                  newVehicle.type === "carro" 
                    ? "bg-[#292444] text-white" 
                    : "bg-gray-100 text-gray-600"
                }`}
              >
                Carro
              </button>
              <button
                onClick={() => setNewVehicle({ ...newVehicle, type: "bike" })}
                className={`flex-1 py-3 rounded-xl font-medium transition-colors ${
                  newVehicle.type === "bike" 
                    ? "bg-[#292444] text-white" 
                    : "bg-gray-100 text-gray-600"
                }`}
              >
                Bike
              </button>
            </div>

            {/* Form Fields */}
            <div className="space-y-3">
              <input
                type="text"
                placeholder="Placa (ex: ABC1234)"
                value={newVehicle.placa}
                onChange={(e) => setNewVehicle({ ...newVehicle, placa: e.target.value })}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl text-gray-800 placeholder-gray-400"
              />
              <input
                type="text"
                placeholder="Modelo (ex: Honda CB 250)"
                value={newVehicle.nome}
                onChange={(e) => setNewVehicle({ ...newVehicle, nome: e.target.value })}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl text-gray-800 placeholder-gray-400"
              />
              <input
                type="text"
                placeholder="Cor (ex: Azul)"
                value={newVehicle.cor}
                onChange={(e) => setNewVehicle({ ...newVehicle, cor: e.target.value })}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl text-gray-800 placeholder-gray-400"
              />
            </div>

            {/* Buttons */}
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setAddVehicleOpen(false)}
                className="flex-1 py-3 rounded-full border border-gray-300 text-gray-600 font-medium"
              >
                Cancelar
              </button>
              <button
                onClick={addVehicle}
                className="flex-1 py-3 rounded-full bg-[#ffe323] text-[#1a1a1a] font-bold"
              >
                Salvar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Driver Profile Page */}
      <div className={`absolute top-0 left-0 h-full w-full bg-white z-50 transition-transform duration-300 ease-out ${driverProfileOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="flex flex-col h-full overflow-y-auto">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-4 bg-white border-b border-gray-100">
            <button onClick={() => setDriverProfileOpen(false)} className="flex items-center gap-2 text-gray-800">
              <ChevronLeft className="w-6 h-6" />
              <span className="text-lg font-medium">Perfil</span>
            </button>
            <button onClick={() => setSettingsOpen(true)} className="p-2">
              <Settings className="w-6 h-6 text-gray-600" />
            </button>
          </div>

          {/* Profile Content */}
          <div className="flex flex-col items-center px-6 py-8">
            {/* Photo */}
            <div className="w-24 h-24 rounded-full bg-gray-200 overflow-hidden mb-4">
              <img
                src={profile.photo}
                alt="Profile"
                width={96}
                height={96}
                className="w-full h-full object-cover object-center"
              />
            </div>

            {/* Name */}
            <h1 className="text-xl font-bold text-gray-900 uppercase mb-3">{profile.name}</h1>

            {/* Ver perfil público */}
            <button className="px-4 py-2 border border-gray-300 rounded-full text-sm text-gray-700 mb-6">
              Ver perfil público
            </button>

            {/* Stats */}
            <div className="flex items-center gap-12 mb-8">
              <div className="text-center">
                <div className="text-xl font-bold text-gray-900">0</div>
                <div className="text-sm text-gray-500">Corridas</div>
              </div>
              <div className="text-center">
                <div className="text-xl font-bold text-gray-900">1</div>
                <div className="text-sm text-gray-500">Dia</div>
              </div>
            </div>
          </div>

          {/* Avaliação Section */}
          <div className="px-6 pb-8">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="text-xl font-bold text-gray-900">Avaliação 0.00</span>
                <Star className="w-5 h-5 fill-yellow-400 text-yellow-400" />
              </div>
              <button className="flex items-center gap-1 text-sm text-gray-500">
                Como funciona
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-gray-500 mb-6">Média das 100 últimas avaliações de corridas</p>

            {/* Rating Bars */}
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="text-sm text-gray-600 w-6">5</span>
                <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div className="h-full bg-yellow-400 rounded-full" style={{ width: '0%' }}></div>
                </div>
                <span className="text-sm text-gray-600 w-8 text-right">0</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm text-gray-600 w-6">4</span>
                <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div className="h-full bg-yellow-400 rounded-full" style={{ width: '0%' }}></div>
                </div>
                <span className="text-sm text-gray-600 w-8 text-right">0</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm text-gray-600 w-6">3</span>
                <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div className="h-full bg-yellow-400 rounded-full" style={{ width: '0%' }}></div>
                </div>
                <span className="text-sm text-gray-600 w-8 text-right">0</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm text-gray-600 w-6">2</span>
                <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div className="h-full bg-yellow-400 rounded-full" style={{ width: '0%' }}></div>
                </div>
                <span className="text-sm text-gray-600 w-8 text-right">0</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm text-gray-600 w-6">1</span>
                <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div className="h-full bg-yellow-400 rounded-full" style={{ width: '0%' }}></div>
                </div>
                <span className="text-sm text-gray-600 w-8 text-right">0</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Settings Page */}
      <div className={`absolute top-0 left-0 h-full w-full bg-white z-[55] transition-transform duration-300 ease-out ${settingsOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="flex flex-col h-full overflow-y-auto">
          {/* Header */}
          <div className="flex items-center px-4 py-4 bg-white border-b border-gray-100">
            <button onClick={() => setSettingsOpen(false)} className="flex items-center gap-2 text-gray-800">
              <ChevronLeft className="w-6 h-6" />
              <span className="text-lg font-medium">Configurações</span>
            </button>
          </div>

          {/* Settings Content */}
          <div className="px-6 py-6">
            {/* Informações pessoais */}
            <h2 className="text-base font-bold text-gray-900 mb-4">Informações pessoais</h2>
            
            <SettingsItem 
              icon={<div className="w-10 h-10 rounded-full bg-gray-200 overflow-hidden">
                <img
                  src={profile.photo}
                  alt="Profile"
                  width={40}
                  height={40}
                  className="w-full h-full object-cover object-center"
                />
              </div>}
              label="Foto de perfil"
            />
            
            <SettingsItem 
              icon={<Phone className="w-5 h-5 text-gray-600" />}
              label="Número de telefone"
              value={profile.phoneNumber}
              badge="(Confirmar Numero)"
            />
            
            <SettingsItem 
              icon={<Mail className="w-5 h-5 text-gray-600" />}
              label="maxcontas1829@gmail.com"
            />
            
            <SettingsItem 
              icon={<MapPin className="w-5 h-5 text-gray-600" />}
              label="Cidade"
              value="Fortaleza"
            />
            
            <SettingsItem 
              icon={<Lock className="w-5 h-5 text-gray-600" />}
              label="Senha"
            />

            {/* Gerenciamento de perfil */}
            <h2 className="text-base font-bold text-gray-900 mb-4 mt-8">Gerenciamento de perfil</h2>
            
            <SettingsItem 
              icon={<FileText className="w-5 h-5 text-gray-600" />}
              label="Documentos pendentes"
            />
            
            <SettingsItem 
              icon={<Monitor className="w-5 h-5 text-gray-600" />}
              label="Gestão de dispositivo"
            />
          </div>
        </div>
      </div>

      {/* Preferences Page */}
      <div className={`absolute top-0 left-0 h-full w-full bg-gray-50 z-[56] transition-transform duration-300 ease-out ${preferencesOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center px-4 py-4 bg-white border-b border-gray-100">
            <button onClick={() => setPreferencesOpen(false)} className="flex items-center gap-2 text-gray-800">
              <ChevronLeft className="w-6 h-6" />
              <span className="text-lg font-medium">Preferências de solicitações</span>
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto bg-gray-50">
            <div className="px-6 py-6">
              {/* Preferências de solicitações */}
              <h2 className="text-base font-bold text-gray-900 mb-4">Preferências de solicitações</h2>
              
              <div className="bg-white rounded-xl overflow-hidden mb-6">
                <button className="flex items-center justify-between w-full px-4 py-4 border-b border-gray-100">
                  <div className="flex items-center gap-3">
                    <Target className="w-5 h-5 text-gray-600" />
                    <span className="text-base text-gray-900">Definir meu destino</span>
                  </div>
                  <div className="w-12 h-7 bg-gray-200 rounded-full relative">
                    <div className="absolute left-1 top-1 w-5 h-5 bg-white rounded-full shadow" />
                  </div>
                </button>
                <button 
                  onClick={() => setConfigSolicitacoesOpen(true)}
                  className="flex items-center justify-between w-full px-4 py-4"
                >
                  <div className="flex items-center gap-3">
                    <Settings className="w-5 h-5 text-gray-600" />
                    <span className="text-base text-gray-900">Configurar solicitações</span>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-400" />
                </button>
              </div>

              {/* Assistente de ganhos */}
              <h2 className="text-base font-bold text-gray-900 mb-4">Assistente de ganhos</h2>
              
              <div className="bg-white rounded-xl overflow-hidden">
                <button 
                  onClick={startStatusTest}
                  className="flex items-center justify-between w-full px-4 py-4 border-b border-gray-100"
                >
                  <div className="flex items-center gap-3">
                    <RefreshCw className="w-5 h-5 text-gray-600" />
                    <span className="text-base text-gray-900">Teste de status</span>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-400" />
                </button>
                <button className="flex items-center justify-between w-full px-4 py-4">
                  <div className="flex items-center gap-3">
                    <BarChart3 className="w-5 h-5 text-gray-600" />
                    <span className="text-base text-gray-900">Eventos futuros</span>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-400" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Configurar Solicitações Page */}
      <div className={`absolute top-0 left-0 h-full w-full bg-gray-50 z-[57] transition-transform duration-300 ease-out ${configSolicitacoesOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center px-4 py-4 bg-white border-b border-gray-100">
            <button onClick={() => setConfigSolicitacoesOpen(false)} className="flex items-center gap-2 text-gray-800">
              <ChevronLeft className="w-6 h-6" />
              <span className="text-lg font-medium">Configurar solicitações</span>
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto bg-gray-50">
            <div className="px-6 py-6">
              {/* Preferências de solicitações */}
              <h2 className="text-base font-bold text-gray-900 mb-1">Preferências de solicitações</h2>
              <p className="text-sm text-gray-500 mb-4">Selecione quais tipos de solicitação você quer receber</p>
              
              <div className="bg-white rounded-xl overflow-hidden mb-6">
                {/* Moto - só aparece se não for bike */}
                {activeVehicle?.type !== "bike" && (
                  <button 
                    onClick={() => setSolicitacaoToggles(prev => ({ ...prev, moto: !prev.moto }))}
                    className="flex items-center justify-between w-full px-4 py-4 border-b border-gray-100"
                  >
                    <span className="text-base text-gray-900">Moto</span>
                    <div className={`w-12 h-7 rounded-full relative transition-colors ${solicitacaoToggles.moto ? 'bg-[#1a1a1a]' : 'bg-gray-200'}`}>
                      <div className={`absolute top-1 w-5 h-5 bg-white rounded-full shadow transition-all ${solicitacaoToggles.moto ? 'right-1' : 'left-1'}`} />
                    </div>
                  </button>
                )}

                {/* Entrega Moto - só aparece se não for bike */}
                {activeVehicle?.type !== "bike" && (
                  <button 
                    onClick={() => setSolicitacaoToggles(prev => ({ ...prev, entregaMoto: !prev.entregaMoto }))}
                    className="flex items-center justify-between w-full px-4 py-4 border-b border-gray-100"
                  >
                    <span className="text-base text-gray-900">Entrega Moto</span>
                    <div className={`w-12 h-7 rounded-full relative transition-colors ${solicitacaoToggles.entregaMoto ? 'bg-[#1a1a1a]' : 'bg-gray-200'}`}>
                      <div className={`absolute top-1 w-5 h-5 bg-white rounded-full shadow transition-all ${solicitacaoToggles.entregaMoto ? 'right-1' : 'left-1'}`} />
                    </div>
                  </button>
                )}

                {/* Entrega Moto Empresas - só aparece se não for bike */}
                {activeVehicle?.type !== "bike" && (
                  <button 
                    onClick={() => setSolicitacaoToggles(prev => ({ ...prev, entregaMotoEmpresas: !prev.entregaMotoEmpresas }))}
                    className="flex items-center justify-between w-full px-4 py-4 border-b border-gray-100"
                  >
                    <span className="text-base text-gray-900">Entrega Moto Empresas</span>
                    <div className={`w-12 h-7 rounded-full relative transition-colors ${solicitacaoToggles.entregaMotoEmpresas ? 'bg-[#1a1a1a]' : 'bg-gray-200'}`}>
                      <div className={`absolute top-1 w-5 h-5 bg-white rounded-full shadow transition-all ${solicitacaoToggles.entregaMotoEmpresas ? 'right-1' : 'left-1'}`} />
                    </div>
                  </button>
                )}

                {/* Entrega Food - sempre aparece */}
                <button 
                  onClick={() => setSolicitacaoToggles(prev => ({ ...prev, entregaFood: !prev.entregaFood }))}
                  className="flex items-center justify-between w-full px-4 py-4"
                >
                  <span className="text-base text-gray-900">Entrega Food</span>
                  <div className={`w-12 h-7 rounded-full relative transition-colors ${solicitacaoToggles.entregaFood ? 'bg-[#1a1a1a]' : 'bg-gray-200'}`}>
                    <div className={`absolute top-1 w-5 h-5 bg-white rounded-full shadow transition-all ${solicitacaoToggles.entregaFood ? 'right-1' : 'left-1'}`} />
                  </div>
                </button>
              </div>

              {/* Outras configurações */}
              <h2 className="text-base font-bold text-gray-900 mb-4">Outras configurações</h2>
              
              <div className="bg-white rounded-xl overflow-hidden">
                <button className="flex items-center justify-between w-full px-4 py-4">
                  <div className="flex items-center gap-2">
                    <span className="text-base text-gray-900">Triagem de corridas</span>
                    <div className="w-4 h-4 rounded-full bg-gray-200 flex items-center justify-center">
                      <span className="text-[10px] text-gray-500">i</span>
                    </div>
                  </div>
                  <span className="text-sm text-gray-500">Padrão: ativo</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Status Test Page */}
      <div className={`absolute top-0 left-0 h-full w-full bg-gray-50 z-[58] transition-transform duration-300 ease-out ${statusTestOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-4 bg-white border-b border-gray-100">
            <button onClick={() => setStatusTestOpen(false)} className="flex items-center gap-2 text-gray-800">
              <ChevronLeft className="w-6 h-6" />
              <span className="text-lg font-medium">Teste de status</span>
            </button>
            {testComplete && (
              <button onClick={startStatusTest} className="flex items-center gap-1 text-gray-600 text-sm">
                <RefreshCw className="w-4 h-4" />
                <span>Tentar novamente</span>
              </button>
            )}
          </div>

          {/* Progress Circle */}
          <div className="flex-1 flex flex-col items-center px-6 py-8">
            <div className="relative w-48 h-48 mb-8">
              {/* Background circle */}
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="45"
                  fill="none"
                  stroke="#e5e7eb"
                  strokeWidth="8"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="45"
                  fill="none"
                  stroke="#22c55e"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={`${(testProgress / 6) * 283} 283`}
                  className="transition-all duration-500"
                />
              </svg>
              {/* Center content */}
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                {testComplete ? (
                  <>
                    <span className="text-3xl font-bold text-[#22c55e]">Perfeito</span>
                    <span className="text-sm text-gray-500">O melhor status!</span>
                  </>
                ) : (
                  <>
                    <span className="text-4xl font-bold text-gray-900">{testProgress}/6</span>
                    <span className="text-sm text-gray-500">Testando</span>
                  </>
                )}
              </div>
            </div>

            {/* Test Items List */}
            <div className="w-full bg-white rounded-xl overflow-hidden">
              {testComplete && (
                <button className="flex items-center justify-between w-full px-4 py-3 border-b border-gray-100">
                  <span className="font-bold text-gray-900">Testes aprovados</span>
                  <ChevronUp className="w-5 h-5 text-gray-400" />
                </button>
              )}
              {testItems.map((item, index) => (
                <div key={index} className="flex items-center justify-between px-4 py-4 border-b border-gray-50 last:border-0">
                  <span className={`text-base ${item.status === "done" ? "font-medium text-gray-900" : "text-gray-500"}`}>
                    {item.label}
                  </span>
                  {item.status === "loading" ? (
                    <RefreshCw className="w-5 h-5 text-gray-400 animate-spin" />
                  ) : item.status === "done" ? (
                    <div className="w-6 h-6 rounded-full bg-[#22c55e] flex items-center justify-center">
                      <Check className="w-4 h-4 text-white" />
                    </div>
                  ) : (
                    <div className="w-6 h-6 rounded-full border-2 border-gray-300" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Profile Edit Page */}
      <div className={`absolute top-0 left-0 h-full w-full bg-gray-50 z-50 transition-transform duration-300 ease-out ${profileOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center px-4 py-4 bg-white">
            <button onClick={() => setProfileOpen(false)} className="flex items-center gap-2 text-gray-800">
              <ChevronLeft className="w-6 h-6" />
              <span className="text-lg font-medium">Horas Dirigidas</span>
            </button>
          </div>

          {/* Profile Edit */}
          <div className="flex-1 flex flex-col items-center justify-center px-6">
            {/* Photo */}
            <div className="relative mb-6">
              <div className="w-32 h-32 rounded-full bg-gray-200 overflow-hidden">
                <img
                  src={profile.photo}
                  alt="Profile"
                  width={128}
                  height={128}
                  className="w-full h-full object-cover object-center"
                />
              </div>
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="absolute bottom-0 right-0 w-10 h-10 bg-[#292444] rounded-full flex items-center justify-center"
              >
                <Camera className="w-5 h-5 text-white" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </div>

            {/* Name Input */}
            <div className="w-full max-w-[300px] mb-4">
              <label className="block text-sm font-medium text-gray-600 mb-2">Nome</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl text-gray-800 text-center text-lg font-medium"
              />
            </div>

            {/* Phone Input */}
            <div className="w-full max-w-[300px]">
              <label className="block text-sm font-medium text-gray-600 mb-2">Número de Telefone</label>
              <input
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder="(00) 00000-0000"
                className="w-full px-4 py-3 border border-gray-200 rounded-xl text-gray-800 text-center text-lg font-medium"
              />
            </div>
          </div>

          {/* Save Button */}
          <div className="px-4 py-6">
            <button 
              onClick={saveProfile}
              className="w-full bg-[#ffe323] hover:bg-[#f5d800] text-[#1a1a1a] font-bold text-lg py-4 rounded-full transition-colors"
            >
              Salvar
            </button>
          </div>
        </div>
      </div>

      {/* Facial Recognition Intro Screen */}
      {connectionState === "facial-intro" && (
        <div className="absolute inset-0 bg-white z-[70] flex flex-col">
          {/* Header */}
          <div className="flex items-center px-4 py-4 border-b border-gray-100">
            <button onClick={() => setConnectionState("idle")} className="flex items-center gap-2 text-gray-800">
              <ChevronLeft className="w-6 h-6" />
              <span className="text-lg font-medium">Reconhecimento facial</span>
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 flex flex-col items-center justify-center px-6">
            {/* Illustration - Using the new image */}
            <div className="w-72 h-72 mb-8">
              <Image
                src="/images/verify-illustration.png"
                alt="Verificação facial"
                width={288}
                height={288}
                className="w-full h-full object-contain"
              />
            </div>

            {/* Title */}
            <h2 className="text-xl font-bold text-gray-800 text-center mb-4">
              Toque em Verificar Agora para iniciar o Processo de Reconhecimento Facial.
            </h2>

            {/* Description */}
            <p className="text-sm text-gray-500 text-center mb-8 max-w-[280px]">
              Ao prosseguir, você declara a ciência sobre nossa Política de Privacidade. Você pode acessá-la em nosso site ou no aplicativo.
            </p>
          </div>

          {/* Footer */}
          <div className="px-4 py-6 border-t border-gray-100">
            <p className="text-xs text-gray-400 text-center mb-4">
              Ao tocar no botão, você concorda com nossa Política de Reconhecimento Facial de Motoristas
            </p>
            <button 
              onClick={handleVerifyNow}
              className="w-full bg-[#f59e0b] hover:bg-[#d97706] text-white font-bold text-lg py-4 rounded-xl transition-colors"
            >
              Verificar Agora
            </button>
          </div>
        </div>
      )}

      {/* Facial Recognition Scan Screen */}
      {connectionState === "facial-scan" && (
        <div className="absolute inset-0 bg-white z-[70] flex flex-col">
          {/* Header */}
          <div className="flex items-center px-4 py-4 bg-[#1a1a1a]">
            <button onClick={() => setConnectionState("idle")} className="flex items-center gap-2 text-white">
              <ChevronLeft className="w-6 h-6" />
              <span className="text-lg font-medium">Reconhecimento facial</span>
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 flex flex-col items-center justify-center px-6 bg-white">
            {/* Simple circular face frame with loading ring */}
            <div className="relative w-64 h-64 mb-8">
              {/* Progress ring (loading circle) */}
              <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 256 256">
                {/* Background circle */}
                <circle
                  cx="128"
                  cy="128"
                  r="120"
                  fill="none"
                  stroke="#e5e7eb"
                  strokeWidth="6"
                />
                {/* Progress circle */}
                <circle
                  cx="128"
                  cy="128"
                  r="120"
                  fill="none"
                  stroke="#3b82f6"
                  strokeWidth="6"
                  strokeDasharray={`${2 * Math.PI * 120}`}
                  strokeDashoffset={`${2 * Math.PI * 120 * (1 - scanProgress / 100)}`}
                  strokeLinecap="round"
                  className="transition-all duration-100"
                />
              </svg>
              
              {/* Inner circle with face */}
              <div className="absolute inset-4 rounded-full overflow-hidden border-4 border-[#93c5fd]">
                <img
                  src={profile.photo}
                  alt="Face"
                  width={224}
                  height={224}
                  className="w-full h-full object-cover"
                />
                
                {/* Scanning line descending */}
                <div 
                  className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-[#3b82f6] to-transparent"
                  style={{ 
                    top: `${(scanProgress / 100) * 100}%`,
                    boxShadow: '0 0 10px 2px rgba(59, 130, 246, 0.5)'
                  }}
                />
              </div>
            </div>

            {/* Instructions */}
            <h2 className="text-xl font-bold text-gray-800 text-center mb-2">
              Olhe diretamente para a câmera
            </h2>
            <p className="text-lg text-[#ec4899] text-center italic mb-8">
              Olhe diretamente para a câmera
            </p>

            {/* Loading Spinner */}
            <Loader2 className="w-10 h-10 text-[#3b82f6] animate-spin" />
          </div>
        </div>
      )}


    </div>
    </TokenGate>
  )
}

function MenuItem({ label, hasNotification, onClick, loading }: { 
  label: string
  hasNotification?: boolean
  onClick?: () => void
  loading?: boolean
}) {
  return (
    <button 
      onClick={onClick}
      className="flex items-center justify-between w-full py-4"
    >
      <span className="text-lg text-gray-800 font-semibold">{label}</span>
      <div className="flex items-center gap-2">
        {loading && (
          <Loader2 className="w-5 h-5 text-gray-400 animate-spin" />
        )}
        {hasNotification && (
          <div className="w-2.5 h-2.5 bg-red-500 rounded-full" />
        )}
      </div>
    </button>
  )
}
