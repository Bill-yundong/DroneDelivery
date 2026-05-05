import * as THREE from 'three'
import { CoordinateConverter } from '../utils/coordinateConverter'
import { LatLngAlt, Vector3D } from '@/types'

export interface TrajectoryRenderConfig {
  color?: number
  opacity?: number
  lineWidth?: number
  showWaypoints?: boolean
  waypointSize?: number
  showAltitudeGradient?: boolean
  gradientColors?: { min: number; max: number }
  smooth?: boolean
  smoothSegments?: number
}

const DEFAULT_CONFIG: Required<TrajectoryRenderConfig> = {
  color: 0x2ecc71,
  opacity: 0.8,
  lineWidth: 2,
  showWaypoints: true,
  waypointSize: 0.5,
  showAltitudeGradient: true,
  gradientColors: { min: 0x3498db, max: 0xe74c3c },
  smooth: true,
  smoothSegments: 5,
}

export interface TrajectoryPoint {
  position: LatLngAlt
  timestamp?: number
  velocity?: Vector3D
  isWaypoint?: boolean
}

export class TrajectoryRenderer {
  private points: TrajectoryPoint[]
  private config: Required<TrajectoryRenderConfig>
  private coordinateConverter: CoordinateConverter
  
  public trajectoryGroup: THREE.Group
  private line?: THREE.Line
  private waypointMarkers: THREE.Mesh[] = []
  private minAltitude: number = 0
  private maxAltitude: number = 0

  constructor(
    points: TrajectoryPoint[],
    coordinateConverter: CoordinateConverter,
    config?: TrajectoryRenderConfig
  ) {
    this.points = points
    this.config = { ...DEFAULT_CONFIG, ...config }
    this.coordinateConverter = coordinateConverter
    
    this.trajectoryGroup = new THREE.Group()
    
    this.calculateAltitudeRange()
    this.createTrajectoryLine()
    
    if (this.config.showWaypoints) {
      this.createWaypointMarkers()
    }
  }

  private calculateAltitudeRange(): void {
    if (this.points.length === 0) return
    
    let min = Infinity
    let max = -Infinity
    
    this.points.forEach(point => {
      min = Math.min(min, point.position.alt)
      max = Math.max(max, point.position.alt)
    })
    
    this.minAltitude = min
    this.maxAltitude = max
  }

  private getAltitudeColor(altitude: number): THREE.Color {
    if (!this.config.showAltitudeGradient) {
      return new THREE.Color(this.config.color)
    }
    
    const range = this.maxAltitude - this.minAltitude
    if (range === 0) {
      return new THREE.Color(this.config.gradientColors.min)
    }
    
    const t = (altitude - this.minAltitude) / range
    const minColor = new THREE.Color(this.config.gradientColors.min)
    const maxColor = new THREE.Color(this.config.gradientColors.max)
    
    return minColor.lerp(maxColor, t)
  }

  private getProcessedPoints(): TrajectoryPoint[] {
    if (!this.config.smooth || this.points.length < 3) {
      return this.points
    }
    
    const result: TrajectoryPoint[] = []
    const segments = this.config.smoothSegments
    
    for (let i = 0; i < this.points.length - 1; i++) {
      const start = this.points[i]
      const end = this.points[i + 1]
      
      for (let j = 0; j <= segments; j++) {
        const t = j / segments
        
        if (t === 1 && i < this.points.length - 2) continue
        
        const interpolated: TrajectoryPoint = {
          position: {
            lat: start.position.lat + (end.position.lat - start.position.lat) * t,
            lng: start.position.lng + (end.position.lng - start.position.lng) * t,
            alt: start.position.alt + (end.position.alt - start.position.alt) * t,
          },
          isWaypoint: t === 0 || t === 1 ? start.isWaypoint || end.isWaypoint : false,
        }
        
        if (start.velocity && end.velocity) {
          interpolated.velocity = {
            x: start.velocity.x + (end.velocity.x - start.velocity.x) * t,
            y: start.velocity.y + (end.velocity.y - start.velocity.y) * t,
            z: start.velocity.z + (end.velocity.z - start.velocity.z) * t,
          }
        }
        
        if (start.timestamp && end.timestamp) {
          interpolated.timestamp = start.timestamp + (end.timestamp - start.timestamp) * t
        }
        
        result.push(interpolated)
      }
    }
    
    return result
  }

  private createTrajectoryLine(): void {
    const processedPoints = this.getProcessedPoints()
    
    if (processedPoints.length < 2) return
    
    const positions: number[] = []
    const colors: number[] = []
    
    processedPoints.forEach((point, index) => {
      const worldPos = this.coordinateConverter.latLngAltToWorld(point.position)
      positions.push(worldPos.x, worldPos.y, worldPos.z)
      
      const color = this.getAltitudeColor(point.position.alt)
      colors.push(color.r, color.g, color.b)
    })
    
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    
    const material = new THREE.LineBasicMaterial({
      color: this.config.color,
      transparent: this.config.opacity < 1,
      opacity: this.config.opacity,
      linewidth: this.config.lineWidth,
      vertexColors: this.config.showAltitudeGradient,
    })
    
    this.line = new THREE.Line(geometry, material)
    this.trajectoryGroup.add(this.line)
  }

  private createWaypointMarkers(): void {
    this.points.forEach((point, index) => {
      if (!point.isWaypoint) return
      
      const worldPos = this.coordinateConverter.latLngAltToWorld(point.position)
      
      const geometry = new THREE.SphereGeometry(this.config.waypointSize, 8, 8)
      const material = new THREE.MeshPhongMaterial({
        color: 0xf39c12,
        emissive: 0xf39c12,
        emissiveIntensity: 0.3,
      })
      
      const marker = new THREE.Mesh(geometry, material)
      marker.position.set(worldPos.x, worldPos.y, worldPos.z)
      marker.name = `waypoint_${index}`
      
      this.waypointMarkers.push(marker)
      this.trajectoryGroup.add(marker)
    })
  }

  public updatePoints(points: TrajectoryPoint[]): void {
    this.points = points
    this.calculateAltitudeRange()
    
    if (this.line) {
      this.trajectoryGroup.remove(this.line)
      this.line.geometry.dispose()
      ;(this.line.material as THREE.Material).dispose()
    }
    
    this.waypointMarkers.forEach(marker => {
      this.trajectoryGroup.remove(marker)
      marker.geometry.dispose()
      ;(marker.material as THREE.Material).dispose()
    })
    this.waypointMarkers = []
    
    this.createTrajectoryLine()
    
    if (this.config.showWaypoints) {
      this.createWaypointMarkers()
    }
  }

  public setConfig(config: Partial<TrajectoryRenderConfig>): void {
    const oldConfig = { ...this.config }
    this.config = { ...this.config, ...config }
    
    const needsRecreate = 
      config.color !== undefined ||
      config.opacity !== undefined ||
      config.showAltitudeGradient !== undefined ||
      config.gradientColors !== undefined ||
      config.smooth !== undefined ||
      config.smoothSegments !== undefined
    
    if (needsRecreate) {
      this.updatePoints(this.points)
    }
    
    if (config.showWaypoints !== undefined) {
      if (config.showWaypoints && this.waypointMarkers.length === 0) {
        this.createWaypointMarkers()
      } else if (!config.showWaypoints && this.waypointMarkers.length > 0) {
        this.waypointMarkers.forEach(marker => {
          this.trajectoryGroup.remove(marker)
          marker.geometry.dispose()
          ;(marker.material as THREE.Material).dispose()
        })
        this.waypointMarkers = []
      }
    }
    
    if (config.waypointSize !== undefined && this.waypointMarkers.length > 0) {
      this.waypointMarkers.forEach(marker => {
        marker.scale.setScalar(config.waypointSize! / oldConfig.waypointSize)
      })
    }
  }

  public getTrajectoryGroup(): THREE.Group {
    return this.trajectoryGroup
  }

  public getPointCount(): number {
    return this.points.length
  }

  public getWaypointCount(): number {
    return this.points.filter(p => p.isWaypoint).length
  }

  public getAltitudeRange(): { min: number; max: number } {
    return { min: this.minAltitude, max: this.maxAltitude }
  }

  public dispose(): void {
    if (this.line) {
      this.line.geometry.dispose()
      ;(this.line.material as THREE.Material).dispose()
    }
    
    this.waypointMarkers.forEach(marker => {
      marker.geometry.dispose()
      ;(marker.material as THREE.Material).dispose()
    })
  }
}
