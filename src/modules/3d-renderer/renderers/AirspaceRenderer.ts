import * as THREE from 'three'
import { CoordinateConverter } from '../utils/coordinateConverter'
import { AirspaceZone, NoFlyZone, GeometryType, RestrictionSeverity, LatLngAlt, Vector3D } from '@/types'

export interface AirspaceRenderConfig {
  showWireframe?: boolean
  fillOpacity?: number
  edgeOpacity?: number
  showAltitudeExtrusion?: boolean
  extrusionScale?: number
}

const DEFAULT_CONFIG: Required<AirspaceRenderConfig> = {
  showWireframe: true,
  fillOpacity: 0.3,
  edgeOpacity: 0.8,
  showAltitudeExtrusion: true,
  extrusionScale: 1,
}

const SEVERITY_COLORS: Record<RestrictionSeverity, number> = {
  [RestrictionSeverity.CRITICAL]: 0xe74c3c,
  [RestrictionSeverity.HIGH]: 0xe67e22,
  [RestrictionSeverity.MEDIUM]: 0xf39c12,
  [RestrictionSeverity.LOW]: 0x95a5a6,
}

export class AirspaceRenderer {
  private coordinateConverter: CoordinateConverter
  private config: Required<AirspaceRenderConfig>
  
  public airspaceGroup: THREE.Group
  private zoneMeshes: Map<string, THREE.Mesh> = new Map()
  private zoneEdges: Map<string, THREE.LineSegments> = new Map()
  private noFlyZoneMeshes: Map<string, THREE.Mesh> = new Map()
  private noFlyZoneEdges: Map<string, THREE.LineSegments> = new Map()

  constructor(
    coordinateConverter: CoordinateConverter,
    config?: AirspaceRenderConfig
  ) {
    this.coordinateConverter = coordinateConverter
    this.config = { ...DEFAULT_CONFIG, ...config }
    this.airspaceGroup = new THREE.Group()
    this.airspaceGroup.name = 'airspace_zones'
  }

  public addAirspaceZone(zone: AirspaceZone): void {
    if (this.zoneMeshes.has(zone.id)) return
    
    const mesh = this.createZoneMesh(zone)
    const edges = this.createZoneEdges(zone)
    
    if (mesh) {
      this.zoneMeshes.set(zone.id, mesh)
      this.airspaceGroup.add(mesh)
    }
    
    if (edges) {
      this.zoneEdges.set(zone.id, edges)
      this.airspaceGroup.add(edges)
    }
  }

  public removeAirspaceZone(zoneId: string): void {
    const mesh = this.zoneMeshes.get(zoneId)
    if (mesh) {
      this.airspaceGroup.remove(mesh)
      mesh.geometry.dispose()
      ;(mesh.material as THREE.Material).dispose()
      this.zoneMeshes.delete(zoneId)
    }
    
    const edges = this.zoneEdges.get(zoneId)
    if (edges) {
      this.airspaceGroup.remove(edges)
      edges.geometry.dispose()
      ;(edges.material as THREE.Material).dispose()
      this.zoneEdges.delete(zoneId)
    }
  }

  public addNoFlyZone(zone: NoFlyZone): void {
    if (this.noFlyZoneMeshes.has(zone.id)) return
    
    const mesh = this.createNoFlyZoneMesh(zone)
    const edges = this.createNoFlyZoneEdges(zone)
    
    if (mesh) {
      this.noFlyZoneMeshes.set(zone.id, mesh)
      this.airspaceGroup.add(mesh)
    }
    
    if (edges) {
      this.noFlyZoneEdges.set(zone.id, edges)
      this.airspaceGroup.add(edges)
    }
  }

  public removeNoFlyZone(zoneId: string): void {
    const mesh = this.noFlyZoneMeshes.get(zoneId)
    if (mesh) {
      this.airspaceGroup.remove(mesh)
      mesh.geometry.dispose()
      ;(mesh.material as THREE.Material).dispose()
      this.noFlyZoneMeshes.delete(zoneId)
    }
    
    const edges = this.noFlyZoneEdges.get(zoneId)
    if (edges) {
      this.airspaceGroup.remove(edges)
      edges.geometry.dispose()
      ;(edges.material as THREE.Material).dispose()
      this.noFlyZoneEdges.delete(zoneId)
    }
  }

  private createZoneMesh(zone: AirspaceZone): THREE.Mesh | null {
    const geometry = this.createZoneGeometry(zone)
    if (!geometry) return null
    
    const material = new THREE.MeshPhongMaterial({
      color: 0x3498db,
      transparent: true,
      opacity: this.config.fillOpacity,
      side: THREE.DoubleSide,
      wireframe: !this.config.showWireframe,
    })
    
    const mesh = new THREE.Mesh(geometry, material)
    mesh.name = `zone_${zone.id}`
    return mesh
  }

  private createZoneEdges(zone: AirspaceZone): THREE.LineSegments | null {
    if (!this.config.showWireframe) return null
    
    const geometry = this.createZoneGeometry(zone)
    if (!geometry) return null
    
    const edges = new THREE.EdgesGeometry(geometry)
    const material = new THREE.LineBasicMaterial({
      color: 0x3498db,
      transparent: true,
      opacity: this.config.edgeOpacity,
    })
    
    const lineSegments = new THREE.LineSegments(edges, material)
    lineSegments.name = `zone_edges_${zone.id}`
    return lineSegments
  }

  private createNoFlyZoneMesh(zone: NoFlyZone): THREE.Mesh | null {
    const geometry = this.createNoFlyZoneGeometry(zone)
    if (!geometry) return null
    
    const color = SEVERITY_COLORS[zone.severity]
    const material = new THREE.MeshPhongMaterial({
      color: color,
      transparent: true,
      opacity: this.config.fillOpacity,
      side: THREE.DoubleSide,
      wireframe: !this.config.showWireframe,
    })
    
    const mesh = new THREE.Mesh(geometry, material)
    mesh.name = `nofly_${zone.id}`
    return mesh
  }

  private createNoFlyZoneEdges(zone: NoFlyZone): THREE.LineSegments | null {
    if (!this.config.showWireframe) return null
    
    const geometry = this.createNoFlyZoneGeometry(zone)
    if (!geometry) return null
    
    const edges = new THREE.EdgesGeometry(geometry)
    const color = SEVERITY_COLORS[zone.severity]
    const material = new THREE.LineBasicMaterial({
      color: color,
      transparent: true,
      opacity: this.config.edgeOpacity,
    })
    
    const lineSegments = new THREE.LineSegments(edges, material)
    lineSegments.name = `nofly_edges_${zone.id}`
    return lineSegments
  }

  private createZoneGeometry(zone: AirspaceZone): THREE.BufferGeometry | null {
    const { type, coordinates } = zone.geometry
    
    if (coordinates.length < 3) return null
    
    const worldCoords = coordinates.map(c => 
      this.coordinateConverter.latLngAltToWorld(c)
    )
    
    let geometry: THREE.BufferGeometry | null = null
    
    switch (type) {
      case GeometryType.POLYGON:
        geometry = this.createPolygonGeometry(
          worldCoords,
          zone.altitudeFloor,
          zone.altitudeCeiling
        )
        break
      case GeometryType.CIRCLE:
        if (coordinates.length >= 1) {
          const center = worldCoords[0]
          const radius = this.estimateRadius(coordinates)
          geometry = this.createCylinderGeometry(
            center,
            radius,
            zone.altitudeFloor,
            zone.altitudeCeiling
          )
        }
        break
      case GeometryType.RECTANGLE:
        if (coordinates.length >= 2) {
          geometry = this.createBoxGeometry(
            worldCoords[0],
            worldCoords[1],
            zone.altitudeFloor,
            zone.altitudeCeiling
          )
        }
        break
      case GeometryType.CORRIDOR:
        geometry = this.createCorridorGeometry(
          worldCoords,
          zone.altitudeFloor,
          zone.altitudeCeiling
        )
        break
    }
    
    return geometry
  }

  private createNoFlyZoneGeometry(zone: NoFlyZone): THREE.BufferGeometry | null {
    const { type, coordinates } = zone.geometry
    
    if (coordinates.length < 3) return null
    
    const worldCoords = coordinates.map(c => 
      this.coordinateConverter.latLngAltToWorld(c)
    )
    
    let geometry: THREE.BufferGeometry | null = null
    
    switch (type) {
      case GeometryType.POLYGON:
        geometry = this.createPolygonGeometry(
          worldCoords,
          zone.altitudeConstraints.min,
          zone.altitudeConstraints.max
        )
        break
      case GeometryType.CIRCLE:
        if (coordinates.length >= 1) {
          const center = worldCoords[0]
          const radius = this.estimateRadius(coordinates)
          geometry = this.createCylinderGeometry(
            center,
            radius,
            zone.altitudeConstraints.min,
            zone.altitudeConstraints.max
          )
        }
        break
      case GeometryType.RECTANGLE:
        if (coordinates.length >= 2) {
          geometry = this.createBoxGeometry(
            worldCoords[0],
            worldCoords[1],
            zone.altitudeConstraints.min,
            zone.altitudeConstraints.max
          )
        }
        break
    }
    
    return geometry
  }

  private createPolygonGeometry(
    points: Vector3D[],
    floor: number,
    ceiling: number
  ): THREE.ExtrudeGeometry {
    const scale = this.coordinateConverter.getScale()
    const shape = new THREE.Shape()
    
    shape.moveTo(points[0].x, points[0].z)
    for (let i = 1; i < points.length; i++) {
      shape.lineTo(points[i].x, points[i].z)
    }
    shape.closePath()
    
    const extrudeSettings = {
      steps: 1,
      depth: (ceiling - floor) * scale * this.config.extrusionScale,
      bevelEnabled: false,
    }
    
    const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings)
    geometry.rotateX(-Math.PI / 2)
    geometry.translate(0, floor * scale, 0)
    
    return geometry
  }

  private createCylinderGeometry(
    center: Vector3D,
    radius: number,
    floor: number,
    ceiling: number
  ): THREE.CylinderGeometry {
    const scale = this.coordinateConverter.getScale()
    const height = (ceiling - floor) * scale * this.config.extrusionScale
    
    const geometry = new THREE.CylinderGeometry(
      radius * scale,
      radius * scale,
      height,
      32,
      1,
      false
    )
    
    geometry.translate(center.x, floor * scale + height / 2, center.z)
    return geometry
  }

  private createBoxGeometry(
    point1: Vector3D,
    point2: Vector3D,
    floor: number,
    ceiling: number
  ): THREE.BoxGeometry {
    const scale = this.coordinateConverter.getScale()
    const width = Math.abs(point2.x - point1.x)
    const depth = Math.abs(point2.z - point1.z)
    const height = (ceiling - floor) * scale * this.config.extrusionScale
    
    const geometry = new THREE.BoxGeometry(width, height, depth)
    
    const centerX = (point1.x + point2.x) / 2
    const centerZ = (point1.z + point2.z) / 2
    const centerY = floor * scale + height / 2
    
    geometry.translate(centerX, centerY, centerZ)
    return geometry
  }

  private createCorridorGeometry(
    points: Vector3D[],
    floor: number,
    ceiling: number
  ): THREE.BufferGeometry | null {
    if (points.length < 2) return null
    
    const scale = this.coordinateConverter.getScale()
    const corridorWidth = 50 * scale
    
    const positions: number[] = []
    const indices: number[] = []
    
    const height = (ceiling - floor) * scale * this.config.extrusionScale
    
    for (let i = 0; i < points.length - 1; i++) {
      const p1 = points[i]
      const p2 = points[i + 1]
      
      const dir = {
        x: p2.x - p1.x,
        z: p2.z - p1.z,
      }
      const len = Math.sqrt(dir.x * dir.x + dir.z * dir.z)
      if (len === 0) continue
      
      const normal = {
        x: -dir.z / len * corridorWidth / 2,
        z: dir.x / len * corridorWidth / 2,
      }
      
      const baseIndex = i * 8
      
      const yFloor = floor * scale
      const yCeiling = floor * scale + height
      
      positions.push(
        p1.x + normal.x, yFloor, p1.z + normal.z,
        p1.x - normal.x, yFloor, p1.z - normal.z,
        p2.x + normal.x, yFloor, p2.z + normal.z,
        p2.x - normal.x, yFloor, p2.z - normal.z,
        
        p1.x + normal.x, yCeiling, p1.z + normal.z,
        p1.x - normal.x, yCeiling, p1.z - normal.z,
        p2.x + normal.x, yCeiling, p2.z + normal.z,
        p2.x - normal.x, yCeiling, p2.z - normal.z
      )
      
      indices.push(
        baseIndex, baseIndex + 1, baseIndex + 2,
        baseIndex + 1, baseIndex + 3, baseIndex + 2,
        
        baseIndex + 4, baseIndex + 6, baseIndex + 5,
        baseIndex + 5, baseIndex + 6, baseIndex + 7,
        
        baseIndex, baseIndex + 4, baseIndex + 1,
        baseIndex + 1, baseIndex + 4, baseIndex + 5,
        
        baseIndex + 2, baseIndex + 3, baseIndex + 6,
        baseIndex + 3, baseIndex + 7, baseIndex + 6,
        
        baseIndex, baseIndex + 2, baseIndex + 4,
        baseIndex + 2, baseIndex + 6, baseIndex + 4,
        
        baseIndex + 1, baseIndex + 5, baseIndex + 3,
        baseIndex + 3, baseIndex + 5, baseIndex + 7
      )
    }
    
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    
    return geometry
  }

  private estimateRadius(coordinates: LatLngAlt[]): number {
    if (coordinates.length < 2) return 100
    
    const c1 = this.coordinateConverter.latLngAltToWorld(coordinates[0])
    const c2 = this.coordinateConverter.latLngAltToWorld(coordinates[1])
    
    const dx = c2.x - c1.x
    const dz = c2.z - c1.z
    
    return Math.sqrt(dx * dx + dz * dz)
  }

  public setConfig(config: Partial<AirspaceRenderConfig>): void {
    this.config = { ...this.config, ...config }
  }

  public getAirspaceGroup(): THREE.Group {
    return this.airspaceGroup
  }

  public clearAll(): void {
    this.zoneMeshes.forEach((mesh, id) => {
      this.airspaceGroup.remove(mesh)
      mesh.geometry.dispose()
      ;(mesh.material as THREE.Material).dispose()
    })
    this.zoneMeshes.clear()
    
    this.zoneEdges.forEach((edges, id) => {
      this.airspaceGroup.remove(edges)
      edges.geometry.dispose()
      ;(edges.material as THREE.Material).dispose()
    })
    this.zoneEdges.clear()
    
    this.noFlyZoneMeshes.forEach((mesh, id) => {
      this.airspaceGroup.remove(mesh)
      mesh.geometry.dispose()
      ;(mesh.material as THREE.Material).dispose()
    })
    this.noFlyZoneMeshes.clear()
    
    this.noFlyZoneEdges.forEach((edges, id) => {
      this.airspaceGroup.remove(edges)
      edges.geometry.dispose()
      ;(edges.material as THREE.Material).dispose()
    })
    this.noFlyZoneEdges.clear()
  }

  public dispose(): void {
    this.clearAll()
  }
}
