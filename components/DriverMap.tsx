"use client"

import { useEffect, useRef, useState } from "react"
import type { GeoJSONSource, Map as MapLibreMap, Marker } from "maplibre-gl"
import "maplibre-gl/dist/maplibre-gl.css"
import type { RideRequest, RideStage } from "@/lib/ride-simulation"

type Location = { latitude: number; longitude: number }
type DriverMapProps = { location: Location; onReady: () => void; ride?: RideRequest | null; rideStage?: RideStage }

const tileSize = 256
const baseMapStyle = "https://tiles.openfreemap.org/styles/positron"
const markerMarkup = '<svg width="36" height="36" viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="18" cy="18" r="17" fill="white" stroke="#2789ff" stroke-width="2"/><path d="M18 8 25 26 18 22 11 26Z" fill="#2789ff"/></svg>'
const demandSource = "simulated-demand"
const demandZoom = 13
const demandLabelZoom = 14
const demandGridZoom = 16
const hexRadius = 88
const columnSpacing = 1.5 * hexRadius
const rowSpacing = Math.sqrt(3) * hexRadius
const sectorSize = 3
const demandColors = ["#ffe89a", "#ffdc67", "#ffcd48", "#ffb52d", "#f69324"]
const multiplierLabels = Array.from({ length: 9 }, (_, index) => `${((index + 12) / 10).toFixed(1).replace(".", ",")}x`)

// Stable pseudo-random values from geographic grid coordinates.
function gridRandom(column: number, row: number, seed: number) {
  let hash = Math.imul(column, 0x9e3779b1) ^ Math.imul(row, 0x85ebca77) ^ seed
  hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d)
  hash = Math.imul(hash ^ (hash >>> 15), 0x846ca68b)
  return ((hash ^ (hash >>> 16)) >>> 0) / 0x100000000
}

function hexCenter(column: number, row: number) {
  return { x: column * columnSpacing, y: (row + (column & 1) / 2) * rowSpacing }
}

function createDemandZones(west: number, north: number, east: number, south: number) {
  const firstSectorX = Math.floor(west / (columnSpacing * sectorSize)) - 1
  const lastSectorX = Math.floor(east / (columnSpacing * sectorSize)) + 1
  const firstSectorY = Math.floor(north / (rowSpacing * sectorSize)) - 1
  const lastSectorY = Math.floor(south / (rowSpacing * sectorSize)) + 1
  const cells = new Map<string, { column: number; row: number; intensity: number; peak: number }>()

  for (let sectorX = firstSectorX; sectorX <= lastSectorX; sectorX++) {
    for (let sectorY = firstSectorY; sectorY <= lastSectorY; sectorY++) {
      if (gridRandom(sectorX, sectorY, 1) < 0.12) continue
      const centerColumn = sectorX * sectorSize + Math.floor(gridRandom(sectorX, sectorY, 2) * sectorSize)
      const centerRow = sectorY * sectorSize + Math.floor(gridRandom(sectorX, sectorY, 3) * sectorSize)
      const center = hexCenter(centerColumn, centerRow)
      const strength = 12 + Math.floor(gridRandom(sectorX, sectorY, 4) * multiplierLabels.length)
      const reach = rowSpacing * (0.92 + gridRandom(sectorX, sectorY, 5) * 0.59)

      for (let column = centerColumn - 2; column <= centerColumn + 2; column++) {
        for (let row = centerRow - 2; row <= centerRow + 2; row++) {
          const point = hexCenter(column, row)
          if (point.x < west - columnSpacing || point.x > east + columnSpacing ||
              point.y < north - rowSpacing || point.y > south + rowSpacing) continue
          const distance = Math.hypot(point.x - center.x, point.y - center.y)
          const edge = 0.74 + gridRandom(column, row, 6) * 0.36
          if (distance > reach * edge) continue

          const key = `${column},${row}`
          const previous = cells.get(key)
          const intensity = strength - (distance / reach) * 5
          cells.set(key, {
            column, row,
            intensity: Math.max(previous?.intensity ?? 0, intensity),
            peak: distance === 0 ? strength : previous?.peak ?? 0,
          })
        }
      }
    }
  }

  const coordinate = (x: number, y: number): [number, number] => {
    const { longitude, latitude } = unproject(x, y, demandGridZoom)
    return [longitude, latitude]
  }

  return Array.from(cells.values(), ({ column, row, intensity, peak }) => {
    const { x, y } = hexCenter(column, row)
    const outline = Array.from({ length: 6 }, (_, index) => {
      const angle = index * Math.PI / 3
      return coordinate(x + hexRadius * Math.cos(angle), y - hexRadius * Math.sin(angle))
    })
    const color = demandColors[clamp(Math.floor((intensity - 10) / 2), 0, demandColors.length - 1)]
    return {
      center: coordinate(x, y),
      outline: [...outline, outline[0]],
      multiplier: peak ? multiplierLabels[peak - 12] : null,
      color,
    }
  })
}

type DemandZones = ReturnType<typeof createDemandZones>

function updateDemandSource(map: MapLibreMap, zones: DemandZones) {
  map.getSource<GeoJSONSource>(demandSource)?.setData({
    type: "FeatureCollection",
    features: zones.flatMap(({ center, outline, color, multiplier }) => {
      const polygon = {
        type: "Feature" as const,
        geometry: { type: "Polygon" as const, coordinates: [outline] },
        properties: { color },
      }
      if (!multiplier) return [polygon]
      return [
        polygon,
        {
          type: "Feature" as const,
          geometry: { type: "Point" as const, coordinates: center },
          properties: { multiplier },
        },
      ]
    }),
  })
}

function updateVisibleDemand(map: MapLibreMap) {
  if (map.getZoom() < demandZoom) return

  const bounds = map.getBounds()
  const northwest = project({ latitude: bounds.getNorth(), longitude: bounds.getWest() }, demandGridZoom)
  const southeast = project({ latitude: bounds.getSouth(), longitude: bounds.getEast() }, demandGridZoom)
  updateDemandSource(map, createDemandZones(northwest.x, northwest.y, southeast.x, southeast.y))
}

function addDemandLayers(map: MapLibreMap) {
  map.addSource(demandSource, { type: "geojson", data: { type: "FeatureCollection", features: [] } })
  map.addLayer({
    id: "simulated-demand-fill", type: "fill", source: demandSource, minzoom: demandZoom,
    filter: ["==", ["geometry-type"], "Polygon"],
    paint: { "fill-color": ["get", "color"], "fill-opacity": 0.42 },
  })
  map.addLayer({
    id: "simulated-demand-outline", type: "line", source: demandSource, minzoom: demandZoom,
    filter: ["==", ["geometry-type"], "Polygon"],
    paint: { "line-color": "#e5a733", "line-opacity": 0.5, "line-width": 1 },
  })

  const canvas = document.createElement("canvas")
  canvas.width = 88
  canvas.height = 44
  const context = canvas.getContext("2d")
  if (!context) return

  for (const multiplier of multiplierLabels) {
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.beginPath()
    context.roundRect(1, 1, 86, 42, 21)
    context.fillStyle = "#fffaf0"
    context.fill()
    context.strokeStyle = "#f2bb61"
    context.lineWidth = 2
    context.stroke()
    context.fillStyle = "#9a390c"
    context.font = "bold 23px sans-serif"
    context.textAlign = "center"
    context.textBaseline = "middle"
    context.fillText(multiplier, 44, 23)
    map.addImage(multiplier, context.getImageData(0, 0, canvas.width, canvas.height), { pixelRatio: 2 })
  }

  map.addLayer({
    id: "simulated-demand-multipliers", type: "symbol", source: demandSource, minzoom: demandLabelZoom,
    filter: ["==", ["geometry-type"], "Point"],
    layout: { "icon-image": ["get", "multiplier"], "icon-allow-overlap": true, "icon-ignore-placement": true },
  })
}

function addRideLayers(map: MapLibreMap) {
  for (const [id, color, width] of [
    ["approach", "#2789ff", 6],
    ["trip", "#ffe323", 6],
  ] as const) {
    map.addSource(`ride-${id}`, { type: "geojson", data: { type: "FeatureCollection", features: [] } })
    map.addLayer({
      id: `ride-${id}-casing`, type: "line", source: `ride-${id}`,
      paint: { "line-color": "#ffffff", "line-width": width + 4, "line-opacity": 0.95 },
      layout: { "line-cap": "round", "line-join": "round" },
    })
    map.addLayer({
      id: `ride-${id}-line`, type: "line", source: `ride-${id}`,
      paint: { "line-color": color, "line-width": width },
      layout: { "line-cap": "round", "line-join": "round" },
    })
  }
}

function updateRideLine(map: MapLibreMap, id: "approach" | "trip", coordinates: number[][]) {
  map.getSource<GeoJSONSource>(`ride-${id}`)?.setData({
    type: "FeatureCollection",
    features: coordinates.length < 2 ? [] : [{
      type: "Feature", properties: {},
      geometry: { type: "LineString", coordinates },
    }],
  })
}

function ridePin(label: string, background: string) {
  const element = document.createElement("div")
  element.textContent = label
  element.style.cssText = `display:grid;place-items:center;width:30px;height:30px;border:3px solid white;border-radius:50%;background:${background};color:white;font:bold 13px Arial,sans-serif;box-shadow:0 2px 8px #0005;pointer-events:none`
  return element
}

export function DriverMap({ location, onReady, ride, rideStage = "offered" }: DriverMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const maplibreRef = useRef<typeof import("maplibre-gl") | null>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const markerRef = useRef<Marker | null>(null)
  const rideMarkersRef = useRef<Marker[]>([])
  const [styleReady, setStyleReady] = useState(false)
  const reportReady = onReady

  useEffect(() => {
    if (!containerRef.current) return
    const container = containerRef.current
    let disposed = false
    let mapReadyFallback: number | null = null

    async function initialize() {
      try {
        const maplibre = await import("maplibre-gl")
        maplibre.setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString())
        const { Map, Marker, AttributionControl } = maplibre
        if (disposed) return
        maplibreRef.current = maplibre

        const map = new Map({
          container,
          center: [location.longitude, location.latitude],
          zoom: 15,
          minZoom: 2,
          maxZoom: 18,
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
          attributionControl: false,
        })
        mapRef.current = map
        mapReadyFallback = window.setTimeout(() => {
          if (!disposed) reportReady()
        }, 12000)
        map.touchZoomRotate.disableRotation()
        map.addControl(new AttributionControl({ compact: true }), "top-right")

        const markerElement = document.createElement("div")
        markerElement.innerHTML = markerMarkup
        markerElement.style.cssText = "width:36px;height:36px;pointer-events:none;filter:drop-shadow(0 1px 3px rgba(0,0,0,.2))"
        markerElement.setAttribute("aria-label", "R. Gen. Clarindo de Queiroz, 47 - Centro, Fortaleza")
        markerRef.current = new Marker({ element: markerElement, anchor: "center" })
          .setLngLat([location.longitude, location.latitude])
          .addTo(map)

        map.once("style.load", () => {
          addDemandLayers(map)
          addRideLayers(map)
          updateVisibleDemand(map)
          map.on("moveend", () => updateVisibleDemand(map))
          setStyleReady(true)
          let readyReported = false
          const reportLoadedTiles = () => {
            if (disposed || readyReported || !map.isStyleLoaded() || !map.areTilesLoaded()) return
            readyReported = true
            if (mapReadyFallback !== null) window.clearTimeout(mapReadyFallback)
            map.off("render", reportLoadedTiles)
            reportReady()
          }
          map.on("render", reportLoadedTiles)
          map.once("idle", reportLoadedTiles)
        })
        map.setStyle(baseMapStyle)
      } catch (error) {
        console.error("Falha ao iniciar o mapa Positron", error)
        if (!disposed) reportReady()
      }
    }

    void initialize()

    return () => {
      disposed = true
      if (mapReadyFallback !== null) window.clearTimeout(mapReadyFallback)
      markerRef.current?.remove()
      rideMarkersRef.current.forEach((marker) => marker.remove())
      rideMarkersRef.current = []
      mapRef.current?.remove()
      markerRef.current = null
      mapRef.current = null
      maplibreRef.current = null
    }
  }, [location.latitude, location.longitude, reportReady])

  useEffect(() => {
    const map = mapRef.current
    const maplibre = maplibreRef.current
    if (!map || !maplibre || !styleReady) return
    rideMarkersRef.current.forEach((marker) => marker.remove())
    rideMarkersRef.current = []

    const showingRide = ride && rideStage !== "completed"
    const approach = showingRide && rideStage !== "inTrip" ? ride.approach.coordinates : []
    const trip = showingRide && (rideStage === "offered" || rideStage === "inTrip") ? ride.trip.coordinates : []
    updateRideLine(map, "approach", approach || [])
    updateRideLine(map, "trip", trip || [])

    if (showingRide) {
      const pickup = ride.pickup.coordinate as [number, number]
      const dropoff = ride.dropoff.coordinate as [number, number]
      rideMarkersRef.current.push(new maplibre.Marker({ element: ridePin("E", "#16a34a"), anchor: "center" }).setLngLat(pickup).addTo(map))
      if (rideStage === "offered" || rideStage === "inTrip") {
        rideMarkersRef.current.push(new maplibre.Marker({ element: ridePin("D", "#171717"), anchor: "center" }).setLngLat(dropoff).addTo(map))
      }
      const bounds = new maplibre.LngLatBounds()
      const visible = rideStage === "inTrip" ? trip : rideStage === "offered" ? [...approach, ...trip] : approach
      for (const point of visible) bounds.extend(point as [number, number])
      if (!bounds.isEmpty()) {
        map.fitBounds(bounds, {
          padding: { top: 120, right: 42, bottom: rideStage === "offered" ? 365 : 255, left: 42 },
          maxZoom: 15.5, duration: 550,
        })
      }
    } else {
      map.easeTo({ center: [location.longitude, location.latitude], zoom: 15, duration: 500 })
    }

    return () => {
      rideMarkersRef.current.forEach((marker) => marker.remove())
      rideMarkersRef.current = []
    }
  }, [ride, rideStage, styleReady, location.latitude, location.longitude])

  return (
    <div data-map-style="openfreemap-positron" className="absolute inset-0 isolate overflow-hidden bg-white">
      <div ref={containerRef} aria-label="Mapa de Fortaleza" className="h-full w-full" />
    </div>
  )
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const project = ({ latitude, longitude }: Location, zoom: number) => {
  const scale = tileSize * 2 ** zoom
  const lat = clamp(latitude, -85.0511, 85.0511) * Math.PI / 180
  return { x: ((longitude + 180) / 360) * scale, y: ((1 - Math.log(Math.tan(lat) + 1 / Math.cos(lat)) / Math.PI) / 2) * scale }
}
const unproject = (x: number, y: number, zoom: number): Location => {
  const scale = tileSize * 2 ** zoom
  return { longitude: x / scale * 360 - 180, latitude: Math.atan(Math.sinh(Math.PI * (1 - 2 * y / scale))) * 180 / Math.PI }
}

