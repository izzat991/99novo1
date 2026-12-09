"use client"

import { Check, Clock3, Flag, MapPin, Navigation2, Star, X } from "lucide-react"
import type { RideRequest, RideStage } from "@/lib/ride-simulation"

type RideCardProps = {
  ride: RideRequest
  stage: RideStage
  countdown: number
  onAccept: () => void
  onReject: () => void
  onArrive: () => void
  onStart: () => void
  onFinish: () => void
  onNext: () => void
}

const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })

function Stop({ kind, address, detail }: { kind: "pickup" | "dropoff"; address: string; detail: string }) {
  const pickup = kind === "pickup"
  return (
    <div className="flex items-start gap-3 py-2">
      <span className={`mt-1 grid size-7 shrink-0 place-items-center rounded-full ${pickup ? "bg-[#2789ff]" : "bg-[#ffe323]"}`}>
        {pickup ? <MapPin size={16} className="text-white" /> : <Flag size={16} className="text-[#171717]" />}
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">{pickup ? "Embarque" : "Destino"} · {detail}</p>
        <p className="truncate text-sm font-semibold text-white">{address}</p>
      </div>
    </div>
  )
}

export function RideCard({ ride, stage, countdown, onAccept, onReject, onArrive, onStart, onFinish, onNext }: RideCardProps) {
  if (stage === "offered") {
    return (
      <div data-testid="ride-offer" className="absolute inset-x-0 bottom-0 z-20 px-4 pb-[max(8px,env(safe-area-inset-bottom))]">
        <div
          role="button"
          tabIndex={0}
          aria-label="Aceitar corrida"
          onClick={onAccept}
          onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") onAccept() }}
          className="relative mx-auto max-h-[68vh] max-w-[430px] overflow-y-auto rounded-2xl bg-[#1a1a1a] p-6 pt-7 text-white shadow-[0_-6px_28px_rgba(0,0,0,.22)] active:bg-[#222] [-webkit-overflow-scrolling:touch]"
        >
          <button type="button" onClick={(event) => { event.stopPropagation(); onReject() }} aria-label="Recusar corrida" className="absolute right-3 top-3 z-10 grid size-10 place-items-center rounded-full bg-white/10 text-white">
            <X size={20} />
          </button>
          <div className="pr-8 text-center">
            <p className="text-5xl font-bold leading-none">{money(ride.price)}</p>
            <p className="mt-2 text-sm text-gray-400">{money(ride.pricePerKm)} por km</p>
          </div>
          <div className="my-3 flex justify-center">
            <span className="flex items-center gap-1.5 rounded-full bg-[#854d0e] px-3 py-1.5 text-xs text-white"><span className="text-[#fbbf24]">●</span>{money(ride.included)} incluídos</span>
          </div>
          <div className="mb-4 h-1 overflow-hidden rounded-full bg-gray-700"><div className="h-full rounded-full bg-[#ffe323]" style={{ width: `${countdown}%` }} /></div>
          <div className="mb-5 flex items-center justify-center gap-2 text-sm">
            <span className="flex items-center gap-1"><span className="text-[#22c55e]">●</span>{ride.rating.toFixed(1)}</span><span className="text-gray-500">·</span><span>{ride.totalRides} corridas</span><span className="text-gray-500">·</span><span className="rounded bg-[#3b82f6] px-2 py-0.5 text-[10px]">✓ Cartão Verif.</span>
          </div>
          <div className="flex items-start gap-3">
            <div className="mt-1.5 size-3 shrink-0 rounded-full bg-[#22c55e]" />
            <div className="min-w-0 flex-1"><div className="font-semibold">{ride.pickupTime}Min ({ride.pickupDistance.toFixed(1)}km)</div><div className="mt-1 text-sm leading-relaxed text-gray-400">{ride.pickupAddress}</div></div>
          </div>
          <div className="mt-4 flex items-start gap-3">
            <div className="mt-1.5 size-3 shrink-0 rounded-full bg-[#ef4444]" />
            <div className="min-w-0 flex-1"><div className="font-semibold">{ride.dropoffTime}Min ({ride.dropoffDistance.toFixed(1)}km)</div><div className="mt-1 text-sm leading-relaxed text-gray-400">{ride.dropoffAddress}</div></div>
          </div>
        </div>
      </div>
    )
  }

  const completed = stage === "completed"
  const inTrip = stage === "inTrip"
  const atPickup = stage === "atPickup"
  const title = completed ? "Corrida finalizada" : inTrip ? "Em viagem" : atPickup ? "No embarque" : "A caminho do embarque"
  const action = completed ? "Buscar outra corrida" : inTrip ? "Finalizar corrida" : atPickup ? "Iniciar corrida" : "Cheguei ao embarque"
  const handleAction = completed ? onNext : inTrip ? onFinish : atPickup ? onStart : onArrive

  return (
    <div data-testid="ride-active" data-ride-stage={stage} className="absolute inset-x-0 bottom-0 z-20 px-3 pb-[max(8px,env(safe-area-inset-bottom))]">
      <div className="relative mx-auto max-w-[430px] rounded-[24px] bg-white p-4 text-[#171717] shadow-[0_-6px_28px_rgba(0,0,0,.18)]">
        <button type="button" onClick={onReject} aria-label="Fechar corrida" className="absolute right-3 top-3 z-10 grid size-10 place-items-center rounded-full bg-[#171717] text-white">
          <X size={20} />
        </button>
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#ffe323]">
            {completed ? <Check size={24} /> : <Navigation2 size={23} />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-lg font-bold leading-tight">{title}</p>
            <p className="text-xs text-gray-500">{completed ? `${money(ride.price)} · ${ride.dropoffDistance.toFixed(1)} km` : inTrip ? `${ride.dropoffTime} min até o destino` : `${ride.pickupTime} min até o passageiro`}</p>
          </div>
          {!completed && <Clock3 size={19} className="text-gray-500" />}
        </div>
        {!completed && (
          <div className="mt-3 border-t border-gray-100 pt-2">
            <p className="text-[11px] font-semibold uppercase text-gray-500">{inTrip ? "Destino" : "Embarque"}</p>
            <p className="truncate text-sm font-semibold">{inTrip ? ride.dropoffAddress : ride.pickupAddress}</p>
          </div>
        )}
        <button type="button" onClick={handleAction} className="mt-4 flex min-h-12 w-full items-center justify-center rounded-[16px] bg-[#ffe323] px-3 text-base font-bold active:bg-[#f5d800]">
          {action}
        </button>
        {!completed && <button type="button" onClick={onReject} className="mt-1 min-h-11 w-full text-sm font-medium text-gray-500">Cancelar corrida</button>}
      </div>
    </div>
  )
}
