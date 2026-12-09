import presets from "./ride-presets.json"

export type RideStage = "offered" | "toPickup" | "atPickup" | "inTrip" | "completed"
export type RidePoint = { address: string; coordinate: number[] }
export type RoadRoute = { distanceMeters: number; durationSeconds: number; coordinates: number[][] }

export interface RideRequest {
  id: string
  price: number
  pricePerKm: number
  included: number
  bonus: number
  rating: number
  totalRides: number
  profile: string
  pickupTime: number
  pickupDistance: number
  pickupAddress: string
  dropoffTime: number
  dropoffDistance: number
  dropoffAddress: string
  pickup: RidePoint
  dropoff: RidePoint
  approach: RoadRoute
  trip: RoadRoute
}

let previousPreset = -1

export function createRideRequest(vehicleType: "moto" | "carro" | "bike", maxPriceLimit?: number): RideRequest {
  const offset = 1 + Math.floor(Math.random() * (presets.length - 1))
  const index = previousPreset < 0 ? Math.floor(Math.random() * presets.length) : (previousPreset + offset) % presets.length
  previousPreset = index
  const preset = presets[index]
  const tripKm = preset.trip.distanceMeters / 1000
  const baseFare = vehicleType === "carro" ? 8 : vehicleType === "bike" ? 3 : 4
  const perKm = vehicleType === "carro" ? 3.4 : vehicleType === "bike" ? 1.8 : 2.5
  const price = Math.round(Math.min(maxPriceLimit ?? Infinity, baseFare + tripKm * perKm) * 100) / 100

  return {
    id: `${Date.now()}-${index}`,
    price,
    pricePerKm: Math.round(price / tripKm * 100) / 100,
    included: Math.round(price * 0.3 * 100) / 100,
    bonus: 0,
    rating: 4.8 + Math.round(Math.random() * 2) / 10,
    totalRides: 80 + Math.floor(Math.random() * 250),
    profile: "Perfil Essencial",
    pickupTime: Math.max(3, Math.ceil(preset.approach.durationSeconds / 60 * 1.4)),
    pickupDistance: Math.round(preset.approach.distanceMeters / 100) / 10,
    pickupAddress: preset.pickup.address,
    dropoffTime: Math.max(3, Math.ceil(preset.trip.durationSeconds / 60 * 1.4)),
    dropoffDistance: Math.round(tripKm * 10) / 10,
    dropoffAddress: preset.dropoff.address,
    pickup: preset.pickup,
    dropoff: preset.dropoff,
    approach: preset.approach,
    trip: preset.trip,
  }
}
