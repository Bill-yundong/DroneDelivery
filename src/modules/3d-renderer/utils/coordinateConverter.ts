import { Vector3D, LatLngAlt } from '@/types'

const EARTH_RADIUS = 6371000
const DEG_TO_RAD = Math.PI / 180
const RAD_TO_DEG = 180 / Math.PI

export class CoordinateConverter {
  private referencePoint: LatLngAlt
  private scale: number

  constructor(referencePoint: LatLngAlt = { lat: 0, lng: 0, alt: 0 }, scale: number = 1) {
    this.referencePoint = referencePoint
    this.scale = scale
  }

  latLngAltToWorld(latLngAlt: LatLngAlt): Vector3D {
    const { lat, lng, alt } = latLngAlt
    
    const dLat = (lat - this.referencePoint.lat) * DEG_TO_RAD
    const dLng = (lng - this.referencePoint.lng) * DEG_TO_RAD
    
    const latMid = (lat + this.referencePoint.lat) * DEG_TO_RAD / 2
    const cosLat = Math.cos(latMid)
    
    const x = dLng * EARTH_RADIUS * cosLat * this.scale
    const z = dLat * EARTH_RADIUS * this.scale
    const y = (alt - this.referencePoint.alt) * this.scale
    
    return { x, y, z }
  }

  worldToLatLngAlt(world: Vector3D): LatLngAlt {
    const { x, y, z } = world
    
    const latMid = this.referencePoint.lat * DEG_TO_RAD
    const cosLat = Math.cos(latMid)
    
    const dLng = x / (EARTH_RADIUS * cosLat * this.scale)
    const dLat = z / (EARTH_RADIUS * this.scale)
    
    const lat = this.referencePoint.lat + dLat * RAD_TO_DEG
    const lng = this.referencePoint.lng + dLng * RAD_TO_DEG
    const alt = this.referencePoint.alt + y / this.scale
    
    return { lat, lng, alt }
  }

  setReferencePoint(point: LatLngAlt): void {
    this.referencePoint = point
  }

  setScale(scale: number): void {
    this.scale = scale
  }

  getScale(): number {
    return this.scale
  }

  getReferencePoint(): LatLngAlt {
    return { ...this.referencePoint }
  }

  distanceBetweenPoints(p1: LatLngAlt, p2: LatLngAlt): number {
    const dLat = (p2.lat - p1.lat) * DEG_TO_RAD
    const dLng = (p2.lng - p1.lng) * DEG_TO_RAD
    
    const latMid = (p1.lat + p2.lat) * DEG_TO_RAD / 2
    const cosLat = Math.cos(latMid)
    
    const dx = dLng * EARTH_RADIUS * cosLat
    const dz = dLat * EARTH_RADIUS
    const dy = p2.alt - p1.alt
    
    return Math.sqrt(dx * dx + dz * dz + dy * dy)
  }

  bearingTo(from: LatLngAlt, to: LatLngAlt): number {
    const dLng = (to.lng - from.lng) * DEG_TO_RAD
    const fromLat = from.lat * DEG_TO_RAD
    const toLat = to.lat * DEG_TO_RAD
    
    const y = Math.sin(dLng) * Math.cos(toLat)
    const x = Math.cos(fromLat) * Math.sin(toLat) -
              Math.sin(fromLat) * Math.cos(toLat) * Math.cos(dLng)
    
    let bearing = Math.atan2(y, x) * RAD_TO_DEG
    bearing = (bearing + 360) % 360
    
    return bearing
  }

  interpolateWaypoints(start: LatLngAlt, end: LatLngAlt, t: number): LatLngAlt {
    return {
      lat: start.lat + (end.lat - start.lat) * t,
      lng: start.lng + (end.lng - start.lng) * t,
      alt: start.alt + (end.alt - start.alt) * t,
    }
  }

  smoothPath(waypoints: LatLngAlt[], segments: number = 10): LatLngAlt[] {
    if (waypoints.length < 2) return waypoints
    
    const result: LatLngAlt[] = []
    
    for (let i = 0; i < waypoints.length - 1; i++) {
      const start = waypoints[i]
      const end = waypoints[i + 1]
      
      for (let j = 0; j <= segments; j++) {
        const t = j / segments
        if (t === 1 && i < waypoints.length - 2) continue
        result.push(this.interpolateWaypoints(start, end, t))
      }
    }
    
    return result
  }
}
